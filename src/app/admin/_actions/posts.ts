"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { redirectsChanged } from "@/lib/redirects";
import slugify from "slugify";
import { db } from "@/db";
import { post, postTag, redirect as redirectTable, revision, tag } from "@/db/schema";
import { can } from "@/lib/auth";
import { scorePost } from "@/lib/seo/score";
import { getSettings, seoPolicy } from "@/lib/settings";
import { actionGuard, type AdminUser } from "../_lib/guard";

export type SaveState = { error?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const toSlug = (s: string) => slugify(s, { lower: true, strict: true }).slice(0, 120);

function refreshSite(slug?: string) {
  revalidatePath("/", "layout");
  if (slug) revalidatePath(`/${slug}`);
}

async function uniqueSlug(base: string, id: number | null) {
  let slug = base || "post";
  for (let n = 2; ; n++) {
    const [hit] = await db.select({ id: post.id }).from(post).where(eq(post.slug, slug)).limit(1);
    if (!hit || hit.id === id) return slug;
    slug = `${base}-${n}`;
  }
}

async function loadEditable(u: AdminUser, id: number) {
  const [p] = await db.select().from(post).where(eq(post.id, id)).limit(1);
  if (!p) throw new Error("This item no longer exists.");
  if (p.type === "page" && !can(u, "edit_pages")) throw new Error("Sorry, you are not allowed to edit pages.");
  if (p.authorId !== u.id && !can(u, "edit_others_posts")) throw new Error("Sorry, you can only edit your own posts.");
  return p;
}

export async function setPostTags(postId: number, names: string[]) {
  const clean = [...new Map(names.map((n) => n.trim()).filter(Boolean).map((n) => [toSlug(n), n])).entries()].filter(([s]) => s);
  if (clean.length) await db.insert(tag).values(clean.map(([slug, name]) => ({ slug, name }))).onConflictDoNothing();
  await db.delete(postTag).where(eq(postTag.postId, postId));
  if (clean.length) await db.insert(postTag).values(clean.map(([slug]) => ({ postId, tagSlug: slug }))).onConflictDoNothing();
}

/** The editor's Save Draft / Publish / Update / Submit for Review buttons. */
export async function savePost(_prev: SaveState, form: FormData): Promise<SaveState> {
  const type = str(form, "type") === "page" ? "page" : "post";
  const u = await actionGuard(type === "page" ? "edit_pages" : "edit_posts");
  const id = Number(form.get("id")) || null;
  const existing = id ? await loadEditable(u, id) : null;
  const intent = str(form, "intent"); // draft | publish | pending

  const title = str(form, "title") || "(no title)";
  const data = {
    type,
    title,
    slug: await uniqueSlug(toSlug(str(form, "slug") || title), id),
    content: String(form.get("content") ?? ""),
    excerpt: str(form, "excerpt").slice(0, 500),
    coverImage: str(form, "coverImage") || null,
    coverImageAlt: str(form, "coverImageAlt") || null,
    categorySlug: type === "post" ? str(form, "categorySlug") || null : null,
    focusKeywords: str(form, "focusKeywords"),
    seoTitle: str(form, "seoTitle") || null,
    seoDescription: str(form, "seoDescription") || null,
    canonicalUrl: str(form, "canonicalUrl") || null,
    noindex: form.get("noindex") === "on",
    showToc: form.get("showToc") === "on",
  };

  let status: string =
    intent === "publish" ? (can(u, "publish_posts") ? "publish" : "pending") : intent === "pending" ? "pending" : "draft";
  // Contributors can't change a live post's status.
  if (existing?.status === "publish" && !can(u, "publish_posts")) status = "publish";

  const { score, checks } = await scorePost(db, { ...data, id });
  const { min, block } = seoPolicy(await getSettings());
  let blocked = false;
  if (type === "post" && status === "publish" && score < min && block) {
    if (existing?.status === "publish") {
      const failing = checks.filter((c) => c.status !== "pass").slice(0, 4).map((c) => c.label).join(", ");
      return { error: `Update blocked: the SEO score would drop to ${score}/100, below the required ${min}. Fix: ${failing}. Your changes are still in the editor and haven't been saved. Switch to draft first if you want to save them anyway.` };
    }
    status = "draft";
    blocked = true;
  }

  const dateInput = str(form, "publishedAt");
  const publishedAt =
    status === "publish"
      ? dateInput ? new Date(dateInput) : existing?.publishedAt ?? new Date()
      : dateInput ? new Date(dateInput) : existing?.publishedAt ?? null;

  const values = { ...data, status, published: status === "publish", publishedAt, seoScore: score, updatedAt: new Date() };
  let postId = id;
  if (existing) {
    await db.update(post).set(values).where(eq(post.id, existing.id));
  } else {
    const [row] = await db.insert(post).values({ ...values, authorId: u.id }).returning({ id: post.id });
    postId = row.id;
  }
  if (type === "post") await setPostTags(postId!, str(form, "tags").split(","));

  await db.insert(revision).values({
    postId: postId!, authorId: u.id, autosave: false, title: data.title, excerpt: data.excerpt, content: data.content,
    focusKeywords: data.focusKeywords, seoTitle: data.seoTitle, seoDescription: data.seoDescription,
  });
  await db.delete(revision).where(and(eq(revision.postId, postId!), eq(revision.autosave, true)));

  refreshSite(data.slug);
  if (existing && existing.slug !== data.slug) {
    refreshSite(existing.slug);
    // Like Rank Math: when a published URL changes, send the old one to the new one.
    if (existing.status === "publish") {
      await db.insert(redirectTable).values({ source: `/${existing.slug}`, destination: `/${data.slug}`, status: 301 })
        .onConflictDoUpdate({ target: redirectTable.source, set: { destination: `/${data.slug}`, status: 301 } });
      await db.delete(redirectTable).where(eq(redirectTable.source, `/${data.slug}`));
      redirectsChanged();
    }
  }
  const message = blocked ? `seo_blocked&score=${score}` : status === "publish" ? (existing?.status === "publish" ? "updated" : "published") : status;
  redirect(`/admin/${type === "page" ? "pages" : "posts"}/${postId}?message=${message}`);
}

/** Autosave from the editor (every 60 seconds while there are unsaved changes). */
export async function autosavePost(id: number, fields: { title: string; content: string; excerpt: string; focusKeywords: string; seoTitle: string; seoDescription: string }) {
  const u = await actionGuard("edit_posts");
  await loadEditable(u, id);
  await db.delete(revision).where(and(eq(revision.postId, id), eq(revision.autosave, true)));
  await db.insert(revision).values({ postId: id, authorId: u.id, autosave: true, ...fields, seoTitle: fields.seoTitle || null, seoDescription: fields.seoDescription || null });
  return { savedAt: new Date().toISOString() };
}

export async function restoreRevision(revisionId: number) {
  const u = await actionGuard("edit_posts");
  const [r] = await db.select().from(revision).where(eq(revision.id, revisionId)).limit(1);
  if (!r) throw new Error("Revision not found.");
  const p = await loadEditable(u, r.postId);
  // Keep the current version as a revision first, so a restore can itself be undone.
  await db.insert(revision).values({
    postId: p.id, authorId: u.id, title: p.title, excerpt: p.excerpt, content: p.content,
    focusKeywords: p.focusKeywords, seoTitle: p.seoTitle, seoDescription: p.seoDescription,
  });
  const restored = { ...p, title: r.title, excerpt: r.excerpt, content: r.content, focusKeywords: r.focusKeywords, seoTitle: r.seoTitle, seoDescription: r.seoDescription };
  const { score } = await scorePost(db, restored);
  const { min, block } = seoPolicy(await getSettings());
  const unpublish = p.type === "post" && p.status === "publish" && score < min && block;
  await db.update(post).set({
    title: r.title, excerpt: r.excerpt, content: r.content, focusKeywords: r.focusKeywords, seoTitle: r.seoTitle,
    seoDescription: r.seoDescription, seoScore: score, updatedAt: new Date(),
    ...(unpublish ? { status: "draft", published: false } : {}),
  }).where(eq(post.id, p.id));
  refreshSite(p.slug);
  redirect(`/admin/${p.type === "page" ? "pages" : "posts"}/${p.id}?message=${unpublish ? `restored_draft&score=${score}` : "restored"}`);
}

async function setStatus(u: AdminUser, ids: number[], status: "trash" | "draft") {
  for (const id of ids) {
    const p = await loadEditable(u, id);
    await db.update(post).set({ status, published: false, updatedAt: new Date() }).where(eq(post.id, id));
    refreshSite(p.slug);
  }
}

export async function trashPost(id: number) {
  const u = await actionGuard("edit_posts");
  const [p] = await db.select({ type: post.type }).from(post).where(eq(post.id, id));
  await setStatus(u, [id], "trash");
  redirect(`/admin/${p?.type === "page" ? "pages" : "posts"}?message=trashed&ids=${id}`);
}

export async function untrashPosts(ids: number[]) {
  const u = await actionGuard("edit_posts");
  await setStatus(u, ids, "draft");
}

export async function deletePosts(ids: number[]) {
  const u = await actionGuard("edit_posts");
  for (const id of ids) {
    await loadEditable(u, id);
    await db.delete(post).where(eq(post.id, id));
  }
  refreshSite();
}

/** Bulk actions on the Posts / Pages list. */
export async function bulkPosts(form: FormData) {
  const type = str(form, "type") === "page" ? "page" : "post";
  const u = await actionGuard(type === "page" ? "edit_pages" : "edit_posts");
  const ids = form.getAll("ids").map(Number).filter(Number.isInteger);
  const action = str(form, "action") || str(form, "action2");
  const back = str(form, "back") || `/admin/${type === "page" ? "pages" : "posts"}`;
  const sep = back.includes("?") ? "&" : "?";
  if (!ids.length || !action) redirect(back);
  let message = "bulk_done";
  if (action === "trash") { await setStatus(u, ids, "trash"); message = "trashed"; }
  else if (action === "untrash") { await setStatus(u, ids, "draft"); message = "untrashed"; }
  else if (action === "delete") { await deletePosts(ids); message = "deleted"; }
  else if (action === "draft") { await setStatus(u, ids, "draft"); }
  else if (action === "edit") {
    // Bulk Edit: category, tags to add, status.
    const cat = str(form, "bulk_category");
    const addTags = str(form, "bulk_tags").split(",").map((t) => t.trim()).filter(Boolean);
    const removeTag = str(form, "bulk_remove_tag");
    for (const id of ids) {
      const p = await loadEditable(u, id);
      if (cat && p.type === "post") await db.update(post).set({ categorySlug: cat === "__none" ? null : cat, updatedAt: new Date() }).where(eq(post.id, id));
      if (addTags.length && p.type === "post") {
        const current = await db.select({ name: tag.name }).from(postTag).innerJoin(tag, eq(tag.slug, postTag.tagSlug)).where(eq(postTag.postId, id));
        await setPostTags(id, [...current.map((c) => c.name), ...addTags]);
      }
      if (removeTag) await db.delete(postTag).where(and(eq(postTag.postId, id), eq(postTag.tagSlug, removeTag)));
    }
    refreshSite();
  } else if (action === "publish") {
    if (!can(u, "publish_posts")) throw new Error("Sorry, you are not allowed to publish.");
    const { min, block } = seoPolicy(await getSettings());
    let skipped = 0;
    for (const id of ids) {
      const p = await loadEditable(u, id);
      const { score } = await scorePost(db, p);
      if (p.type === "post" && score < min && block) { skipped++; continue; }
      await db.update(post).set({ status: "publish", published: true, publishedAt: p.publishedAt ?? new Date(), seoScore: score }).where(eq(post.id, id));
    }
    refreshSite();
    message = skipped ? `publish_skipped&skipped=${skipped}` : "bulk_done";
  }
  redirect(`${back}${sep}message=${message}`);
}

export async function quickDraft(form: FormData) {
  const u = await actionGuard("edit_posts");
  const title = str(form, "title") || "(no title)";
  const content = String(form.get("content") ?? "");
  const p = { title, content, slug: await uniqueSlug(toSlug(title), null), excerpt: "", seoTitle: null, seoDescription: null, focusKeywords: "", coverImageAlt: null };
  const { score } = await scorePost(db, { ...p, id: null });
  await db.insert(post).values({ ...p, type: "post", status: "draft", authorId: u.id, seoScore: score });
  revalidatePath("/admin");
  redirect("/admin?message=draft_saved");
}
