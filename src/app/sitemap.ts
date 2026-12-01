import type { MetadataRoute } from "next";
import { getCategories, getPublishedPages, getPublishedPosts } from "@/lib/posts";
import { SITE } from "@/lib/site";

// Regenerated at most once an hour instead of on every request.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, pages, cats] = await Promise.all([getPublishedPosts(), getPublishedPages(), getCategories()]);
  const indexable = [...posts, ...pages].filter((p) => !p.noindex);
  return [
    { url: SITE.url, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE.url}/blog`, changeFrequency: "weekly" },
    { url: `${SITE.url}/about` },
    ...cats.map((c) => ({ url: `${SITE.url}/category/${c.slug}` })),
    ...indexable.map((p) => ({ url: `${SITE.url}/${p.slug}`, lastModified: p.updatedAt })),
  ];
}
