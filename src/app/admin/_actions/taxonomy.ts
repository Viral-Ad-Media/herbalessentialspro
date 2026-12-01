"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import slugify from "slugify";
import { db } from "@/db";
import { category, tag } from "@/db/schema";
import { actionGuard } from "../_lib/guard";

type Kind = "category" | "tag";
const table = (k: Kind) => (k === "category" ? category : tag);
const base = (k: Kind) => (k === "category" ? "/admin/categories" : "/admin/tags");
const fail = (k: Kind, msg: string, extra = ""): never => redirect(`${base(k)}?error=${encodeURIComponent(msg)}${extra}`);

export async function addTerm(kind: Kind, form: FormData) {
  await actionGuard("manage_categories");
  const name = String(form.get("name") ?? "").trim();
  const slug = slugify(String(form.get("slug") || name), { lower: true, strict: true });
  const description = String(form.get("description") ?? "").trim() || null;
  if (!name || !slug) fail(kind, "A name is required.");
  const t = table(kind);
  const [exists] = await db.select({ slug: t.slug }).from(t).where(eq(t.slug, slug));
  if (exists) fail(kind, `A term with the slug “${slug}” already exists.`);
  await db.insert(t).values({ name, slug, description });
  revalidatePath("/", "layout");
  redirect(`${base(kind)}?message=added`);
}

export async function updateTerm(kind: Kind, oldSlug: string, form: FormData) {
  await actionGuard("manage_categories");
  const name = String(form.get("name") ?? "").trim();
  const slug = slugify(String(form.get("slug") || name), { lower: true, strict: true });
  const description = String(form.get("description") ?? "").trim() || null;
  if (!name || !slug) fail(kind, "A name is required.", `&edit=${oldSlug}`);
  const t = table(kind);
  if (slug !== oldSlug) {
    const [exists] = await db.select({ slug: t.slug }).from(t).where(eq(t.slug, slug));
    if (exists) fail(kind, `A term with the slug “${slug}” already exists.`, `&edit=${oldSlug}`);
  }
  // Posts follow the new slug through ON UPDATE CASCADE.
  await db.update(t).set({ name, slug, description }).where(eq(t.slug, oldSlug));
  revalidatePath("/", "layout");
  redirect(`${base(kind)}?message=saved`);
}

export async function deleteTerms(kind: Kind, form: FormData) {
  await actionGuard("manage_categories");
  const slugs = form.getAll("ids").map(String).filter(Boolean);
  const action = String(form.get("action") ?? "");
  if (action === "delete" && slugs.length) {
    const t = table(kind);
    await db.delete(t).where(inArray(t.slug, slugs));
    revalidatePath("/", "layout");
    redirect(`${base(kind)}?message=removed`);
  }
  redirect(base(kind));
}

export async function deleteTerm(kind: Kind, slug: string) {
  await actionGuard("manage_categories");
  const t = table(kind);
  await db.delete(t).where(eq(t.slug, slug));
  revalidatePath("/", "layout");
  redirect(`${base(kind)}?message=removed`);
}
