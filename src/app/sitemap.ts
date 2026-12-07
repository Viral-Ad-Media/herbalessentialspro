import type { MetadataRoute } from "next";
import { db } from "@/db";
import { redirect } from "@/db/schema";
import { getCategories, getPublishedPages, getPublishedPosts } from "@/lib/posts";
import { normalizeSource } from "@/lib/redirects";
import { absoluteUrl, canonicalFor } from "@/lib/site";

// Regenerated at most once an hour instead of on every request.
export const revalidate = 3600;

/** Paths that Admin → Redirections sends elsewhere (or marks Gone): they never answer 200. */
async function redirectedPaths() {
  try {
    const rows = await db.select({ source: redirect.source }).from(redirect);
    return new Set(rows.map((r) => normalizeSource(r.source)));
  } catch {
    return new Set<string>();
  }
}

/**
 * Only final, indexable URLs on the canonical host: nothing that redirects, nothing marked
 * noindex, and nothing whose canonical points at another URL.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, pages, cats, redirected] = await Promise.all([
    getPublishedPosts(), getPublishedPages(), getCategories(), redirectedPaths(),
  ]);

  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/blog"), changeFrequency: "weekly" },
    { url: absoluteUrl("/about") },
    ...cats.map((c) => ({ url: absoluteUrl(`/category/${c.slug}`) })),
  ];
  const seen = new Set(entries.map((e) => e.url));
  for (const p of [...posts, ...pages]) {
    if (p.noindex) continue;
    const url = absoluteUrl(`/${p.slug}`);
    if (seen.has(url) || canonicalFor(p.canonicalUrl, `/${p.slug}`) !== url) continue;
    seen.add(url);
    entries.push({ url, lastModified: p.updatedAt });
  }

  return entries.filter((e) => !redirected.has(normalizeSource(new URL(e.url).pathname)));
}
