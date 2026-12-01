import { and, eq, inArray, ne } from "drizzle-orm";
import type { DB } from "@/db";
import { media, post, product, type Post } from "@/db/schema";
import { renderContent, shortcodeRefs, type RenderContext } from "../content/render";
import { SITE } from "../site";
import { analyzeSeo, type SeoResult } from "./analyze";

export function splitKeywords(s: string | null | undefined) {
  return (s ?? "").split(",").map((k) => k.trim()).filter(Boolean);
}

export const siteHost = () => SITE.url.replace(/^https?:\/\//, "").replace(/\/.*$/, "");

/** Primary focus keywords of every other post, for the "not used before" check. */
export async function otherPrimaryKeywords(db: DB, exceptId: number | null) {
  const rows = await db
    .select({ id: post.id, k: post.focusKeywords })
    .from(post)
    .where(and(ne(post.status, "trash"), eq(post.type, "post")));
  return rows.filter((r) => r.id !== exceptId).map((r) => splitKeywords(r.k)[0]).filter(Boolean) as string[];
}

export async function renderContextFor(db: DB, md: string): Promise<RenderContext> {
  const { productIds, mediaIds } = shortcodeRefs(md);
  const [products, files] = await Promise.all([
    productIds.length ? db.select().from(product).where(inArray(product.id, productIds)) : Promise.resolve([]),
    mediaIds.length ? db.select({ id: media.id, url: media.url, alt: media.alt }).from(media).where(inArray(media.id, mediaIds)) : Promise.resolve([]),
  ]);
  return {
    products: Object.fromEntries(products.map((p) => [p.id, p])),
    media: Object.fromEntries(files.map((m) => [m.id, { url: m.url, alt: m.alt }])),
  };
}

type Scorable = Pick<Post, "title" | "seoTitle" | "seoDescription" | "excerpt" | "slug" | "content" | "focusKeywords" | "coverImageAlt"> & { id: number | null };

/** Server-side score, used for the publish gate and the stored seo_score. */
export async function scorePost(db: DB, p: Scorable, others?: string[]): Promise<SeoResult> {
  const ctx = await renderContextFor(db, p.content);
  return analyzeSeo({
    title: p.title,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    excerpt: p.excerpt,
    slug: p.slug,
    content: p.content,
    html: renderContent(p.content, ctx).html,
    focusKeywords: splitKeywords(p.focusKeywords),
    featuredImageAlt: p.coverImageAlt,
    otherKeywords: others ?? (await otherPrimaryKeywords(db, p.id)),
    siteHost: siteHost(),
  });
}

/** Recomputes and stores the score of every post. Returns how many were updated. */
export async function rescoreAll(db: DB) {
  const rows = await db.select().from(post).where(ne(post.status, "trash"));
  const posts = rows.filter((r) => r.type === "post");
  for (const r of rows) {
    const others = posts.filter((o) => o.id !== r.id).map((o) => splitKeywords(o.focusKeywords)[0]).filter(Boolean) as string[];
    const { score } = await scorePost(db, r, r.type === "post" ? others : []);
    await db.update(post).set({ seoScore: score }).where(eq(post.id, r.id));
  }
  return rows.length;
}
