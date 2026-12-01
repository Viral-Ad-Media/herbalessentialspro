"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect as go } from "next/navigation";
import slugify from "slugify";
import { db } from "@/db";
import { category, media, menuItem, post, product, redirect, setting, tag, widget } from "@/db/schema";
import { scorePost } from "@/lib/seo/score";
import { getSettings, seoPolicy } from "@/lib/settings";
import { parseWxr, type ImportedPost } from "@/lib/transfer";
import { actionGuard } from "../_lib/guard";
import { setPostTags } from "./posts";

const MAX = 20 * 1024 * 1024;

/** Imports a WordPress export (.xml) or this site's own export (.json). */
export async function importFile(form: FormData) {
  const me = await actionGuard("import");
  const file = form.get("file");
  const mode = String(form.get("existing") ?? "skip"); // skip | overwrite
  const keepStatus = form.get("keepStatus") === "on";
  if (!(file instanceof File) || !file.size) go("/admin/tools?error=Choose+a+file+to+import.");
  if (file.size > MAX) go("/admin/tools?error=File+is+larger+than+20+MB.");
  const text = await file.text();
  const { min, block } = seoPolicy(await getSettings());

  let posts: ImportedPost[] = [];
  let extras = 0;
  try {
    if (text.trimStart().startsWith("{")) {
      const data = JSON.parse(text);
      if (data.generator !== "herbalessentialspro-admin") throw new Error("This JSON file wasn't made by this site's Export tool.");
      for (const c of data.categories ?? []) await db.insert(category).values({ slug: c.slug, name: c.name, description: c.description }).onConflictDoNothing();
      for (const t of data.tags ?? []) await db.insert(tag).values({ slug: t.slug, name: t.name, description: t.description }).onConflictDoNothing();
      for (const p of data.products ?? []) {
        const { id, ...rest } = p;
        const [hit] = id ? await db.select({ id: product.id }).from(product).where(eq(product.id, id)) : [];
        if (hit && mode === "overwrite") await db.update(product).set(rest).where(eq(product.id, id));
        else if (!hit) await db.insert(product).values(rest);
        extras++;
      }
      for (const r of data.redirects ?? []) { await db.insert(redirect).values(r).onConflictDoNothing(); extras++; }
      for (const m of data.media ?? []) await db.insert(media).values({ ...m, data: null }).onConflictDoNothing();
      if (mode === "overwrite") {
        if (data.menus?.length) { await db.delete(menuItem); await db.insert(menuItem).values(data.menus); }
        if (data.widgets?.length) { await db.delete(widget); await db.insert(widget).values(data.widgets); }
        for (const s of data.settings ?? []) await db.insert(setting).values(s).onConflictDoUpdate({ target: setting.key, set: { value: s.value } });
      }
      const tagNames = Object.fromEntries((data.tags ?? []).map((t: { slug: string; name: string }) => [t.slug, t.name]));
      posts = (data.posts ?? []).map((p: Record<string, unknown>) => ({
        ...p,
        publishedAt: p.publishedAt ? new Date(String(p.publishedAt)) : null,
        categories: p.categorySlug ? [{ slug: String(p.categorySlug), name: String(p.categorySlug) }] : [],
        tags: ((p.tags as string[]) ?? []).map((s) => ({ slug: s, name: tagNames[s] ?? s })),
      }));
    } else if (/<rss[\s>]/.test(text) && text.includes("wordpress.org/export")) {
      posts = parseWxr(text);
    } else {
      throw new Error("Unrecognised file. Upload a WordPress export (.xml) or a file from this site's Export tool (.json).");
    }
  } catch (e) {
    go(`/admin/tools?error=${encodeURIComponent(e instanceof Error ? e.message : "Import failed")}`);
  }

  let created = 0, updated = 0, skipped = 0, demoted = 0;
  for (const p of posts) {
    const slug = slugify(p.slug, { lower: true, strict: true }).slice(0, 120) || `imported-${Date.now()}`;
    const [existing] = await db.select({ id: post.id }).from(post).where(eq(post.slug, slug));
    if (existing && mode !== "overwrite") { skipped++; continue; }
    for (const c of p.categories) await db.insert(category).values({ slug: c.slug, name: c.name }).onConflictDoNothing();
    const values = {
      type: p.type === "page" ? "page" : "post",
      slug, title: p.title, content: p.content, excerpt: p.excerpt ?? "",
      coverImage: p.coverImage ?? null,
      categorySlug: p.type === "page" ? null : p.categories[0]?.slug ?? null,
      focusKeywords: p.focusKeywords ?? "", seoTitle: p.seoTitle ?? null, seoDescription: p.seoDescription ?? null,
      publishedAt: p.publishedAt,
    };
    const { score } = await scorePost(db, { ...values, coverImageAlt: null, id: existing?.id ?? null });
    let status = keepStatus ? p.status : "draft";
    if (status === "publish" && values.type === "post" && block && score < min) { status = "draft"; demoted++; }
    const row = { ...values, status, published: status === "publish", seoScore: score, updatedAt: new Date() };
    let id = existing?.id;
    if (existing) { await db.update(post).set(row).where(eq(post.id, existing.id)); updated++; }
    else { [{ id }] = await db.insert(post).values({ ...row, authorId: me.id }).returning({ id: post.id }); created++; }
    if (values.type === "post") await setPostTags(id!, p.tags.map((t) => t.name));
  }
  revalidatePath("/", "layout");
  const detail = `${created} created, ${updated} updated, ${skipped} skipped (already existed)${extras ? `, ${extras} products/redirects` : ""}${demoted ? `. ${demoted} kept as drafts because their SEO score is below ${min}` : ""}.`;
  go(`/admin/tools?message=imported&detail=${encodeURIComponent(detail)}`);
}
