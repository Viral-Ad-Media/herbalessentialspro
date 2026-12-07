"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { normalizeSource, redirectsChanged } from "@/lib/redirects";
import { redirect as go } from "next/navigation";
import { db } from "@/db";
import { redirect } from "@/db/schema";
import { actionGuard } from "../_lib/guard";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function saveRedirect(id: number | null, form: FormData) {
  await actionGuard("manage_redirects");
  const source = normalizeSource(str(form, "source"));
  const status = [301, 302, 307, 410].includes(Number(str(form, "status"))) ? Number(str(form, "status")) : 301;
  const destination = str(form, "destination");
  const fail = (m: string) => go(`/admin/redirects?error=${encodeURIComponent(m)}${id ? `&edit=${id}` : ""}`);
  if (!source || source === "/") fail("Enter the old path to redirect, like /old-post.");
  if (status !== 410 && !/^(\/|https?:\/\/)/.test(destination)) fail("The destination must start with / or https://");
  if (status !== 410 && normalizeSource(destination) === source) fail("A redirect can't point to itself.");
  const [dupe] = await db.select({ id: redirect.id }).from(redirect).where(eq(redirect.source, source));
  if (dupe && dupe.id !== id) fail(`There's already a redirect for ${source}.`);
  const values = { source, destination: status === 410 ? "" : destination, status };
  if (id) await db.update(redirect).set(values).where(eq(redirect.id, id));
  else await db.insert(redirect).values(values);
  redirectsChanged();
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/redirects");
  go("/admin/redirects?message=saved");
}

export async function deleteRedirects(form: FormData) {
  await actionGuard("manage_redirects");
  const ids = form.getAll("ids").map(Number).filter(Number.isInteger);
  if (ids.length && str(form, "action") === "delete") await db.delete(redirect).where(inArray(redirect.id, ids));
  redirectsChanged();
  revalidatePath("/sitemap.xml");
  go("/admin/redirects?message=removed");
}

export async function deleteRedirect(id: number) {
  await actionGuard("manage_redirects");
  await db.delete(redirect).where(eq(redirect.id, id));
  redirectsChanged();
  revalidatePath("/sitemap.xml");
  go("/admin/redirects?message=removed");
}
