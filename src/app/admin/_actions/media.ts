"use server";

import { del } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { media } from "@/db/schema";
import { actionGuard } from "../_lib/guard";

const MAX_DB_BYTES = 3 * 1024 * 1024;
/** File types the library accepts, checked against the file's first bytes, not its name. SVG is refused (it can carry scripts). */
const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/gif", ext: "gif", test: (b) => b.subarray(0, 4).toString("latin1") === "GIF8" },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" },
  { mime: "image/avif", ext: "avif", test: (b) => b.subarray(4, 12).toString("latin1").startsWith("ftypavi") },
  { mime: "application/pdf", ext: "pdf", test: (b) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
];

function sniff(buf: Buffer) {
  return SIGNATURES.find((s) => s.test(buf));
}
function cleanName(name: string, ext: string) {
  const base = name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "file";
  return `${base}.${ext}`;
}
const titleFrom = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
const item = (m: typeof media.$inferSelect) => ({ id: m.id, url: m.url, filename: m.filename, alt: m.alt, mimeType: m.mimeType, title: m.title });

async function storeInDb(buf: Buffer, originalName: string, userId: string) {
  if (buf.length > MAX_DB_BYTES) throw new Error("File is larger than 3 MB. Add a Vercel Blob store (BLOB_READ_WRITE_TOKEN) to upload bigger files.");
  const sig = sniff(buf);
  if (!sig) throw new Error("Sorry, this file type is not permitted. Use JPG, PNG, GIF, WebP, AVIF or PDF.");
  const filename = cleanName(originalName, sig.ext);
  const placeholder = `/media/pending-${crypto.randomUUID()}`;
  const [row] = await db
    .insert(media)
    .values({ url: placeholder, filename, mimeType: sig.mime, size: buf.length, title: titleFrom(originalName), data: buf.toString("base64"), uploadedBy: userId })
    .returning();
  const url = `/media/${row.id}/${filename}`;
  await db.update(media).set({ url }).where(eq(media.id, row.id));
  return { ...row, url };
}

export async function uploadMedia(form: FormData) {
  const u = await actionGuard("upload_files");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new Error("No file received.");
  const row = await storeInDb(Buffer.from(await file.arrayBuffer()), file.name, u.id);
  revalidatePath("/admin/media");
  return item(row);
}

/** Form version for the Media > Add New screen (several files, then back to the library). */
export async function uploadMediaForm(form: FormData) {
  const u = await actionGuard("upload_files");
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  try {
    for (const f of files) await storeInDb(Buffer.from(await f.arrayBuffer()), f.name, u.id);
  } catch (e) {
    redirect(`/admin/media/new?error=${encodeURIComponent(e instanceof Error ? e.message : "Upload failed")}`);
  }
  redirect("/admin/media?message=uploaded");
}

/** Called after the browser uploaded a file straight to Vercel Blob. */
export async function registerBlobMedia(f: { url: string; filename: string; mimeType: string; size: number }) {
  const u = await actionGuard("upload_files");
  if (!/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(f.url)) throw new Error("Unexpected upload URL.");
  const [row] = await db
    .insert(media)
    .values({ url: f.url, filename: f.filename.slice(0, 120), mimeType: f.mimeType, size: f.size, title: titleFrom(f.filename), uploadedBy: u.id })
    .onConflictDoNothing()
    .returning();
  revalidatePath("/admin/media");
  return item(row);
}

export async function updateMediaMeta(id: number, meta: { alt?: string; title?: string; caption?: string }) {
  await actionGuard("upload_files");
  const set = Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v).slice(0, 500)]));
  if (Object.keys(set).length) await db.update(media).set(set).where(eq(media.id, id));
  revalidatePath("/admin/media");
}

export async function updateMediaForm(id: number, form: FormData) {
  await updateMediaMeta(id, { alt: String(form.get("alt") ?? ""), title: String(form.get("title") ?? ""), caption: String(form.get("caption") ?? "") });
  redirect(`/admin/media?item=${id}&message=saved`);
}

export async function deleteMedia(id: number) {
  await actionGuard("upload_files");
  const [m] = await db.select({ url: media.url }).from(media).where(eq(media.id, id));
  if (m && /blob\.vercel-storage\.com/.test(m.url) && process.env.BLOB_READ_WRITE_TOKEN) await del(m.url).catch(() => {});
  await db.delete(media).where(eq(media.id, id));
  revalidatePath("/admin/media");
  redirect("/admin/media?message=removed");
}

/** Saves an image edited in the browser (crop, rotate, flip, scale) as a new library item, like WordPress does. */
export async function saveEditedImage(sourceId: number, form: FormData) {
  const u = await actionGuard("upload_files");
  const [src] = await db.select().from(media).where(eq(media.id, sourceId));
  if (!src) throw new Error("Original image not found.");
  const file = form.get("file");
  if (!(file instanceof File)) throw new Error("No image received.");
  const name = src.filename.replace(/(\.[^.]+)?$/, "-edited$1");
  let row;
  if (process.env.BLOB_READ_WRITE_TOKEN && file.size > MAX_DB_BYTES) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`uploads/${Date.now()}-${name}`, file, { access: "public" });
    [row] = await db.insert(media).values({ url: blob.url, filename: name, mimeType: file.type, size: file.size, title: `${src.title} (edited)`, alt: src.alt, uploadedBy: u.id }).returning();
  } else {
    row = await storeInDb(Buffer.from(await file.arrayBuffer()), name, u.id);
    await db.update(media).set({ alt: src.alt, title: `${src.title} (edited)` }).where(eq(media.id, row.id));
  }
  revalidatePath("/admin/media");
  return { id: row.id };
}
