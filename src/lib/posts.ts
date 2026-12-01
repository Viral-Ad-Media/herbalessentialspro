import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { category, post, postTag, tag } from "@/db/schema";

const isPublishedPost = and(eq(post.type, "post"), eq(post.published, true));

export async function getPublishedPosts(limit?: number) {
  const q = db.select().from(post).where(isPublishedPost).orderBy(desc(post.publishedAt));
  return limit ? q.limit(limit) : q;
}

export async function getPostsByCategory(slug: string) {
  return db
    .select()
    .from(post)
    .where(and(isPublishedPost, eq(post.categorySlug, slug)))
    .orderBy(desc(post.publishedAt));
}

export async function getPostsByTag(slug: string) {
  const rows = await db
    .select({ post })
    .from(post)
    .innerJoin(postTag, eq(postTag.postId, post.id))
    .where(and(isPublishedPost, eq(postTag.tagSlug, slug)))
    .orderBy(desc(post.publishedAt));
  return rows.map((r) => r.post);
}

/** A published post or page by its slug. */
export async function getPostBySlug(slug: string) {
  const rows = await db
    .select()
    .from(post)
    .where(and(eq(post.slug, slug), eq(post.published, true)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getPublishedPages() {
  return db.select().from(post).where(and(eq(post.type, "page"), eq(post.published, true)));
}

export async function getTagsForPost(id: number) {
  return db
    .select({ slug: tag.slug, name: tag.name })
    .from(postTag)
    .innerJoin(tag, eq(tag.slug, postTag.tagSlug))
    .where(eq(postTag.postId, id))
    .orderBy(tag.name);
}

export async function getCategories() {
  return db.select().from(category).orderBy(category.name);
}

export async function getCategory(slug: string) {
  const rows = await db.select().from(category).where(eq(category.slug, slug)).limit(1);
  return rows[0] ?? null;
}

export async function getTag(slug: string) {
  const rows = await db.select().from(tag).where(eq(tag.slug, slug)).limit(1);
  return rows[0] ?? null;
}
