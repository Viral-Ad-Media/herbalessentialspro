import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostCard } from "@/components/post-card";
import { formatDate, readingTime } from "@/lib/format";
import { loadRenderContext } from "@/lib/content/context";
import { renderContent, tocHtml } from "@/lib/content/render";
import { getPostBySlug, getPostsByCategory, getTagsForPost } from "@/lib/posts";
import { SITE } from "@/lib/site";
import { getSettings } from "@/lib/settings";

// Rendered per request: content lives in the database, which may not be reachable at build time.
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPostBySlug((await params).slug);
  if (!p) return {};
  const title = p.seoTitle?.trim() || p.title;
  const description = p.seoDescription?.trim() || p.excerpt;
  return {
    // A custom SEO title is used exactly as written, like Rank Math does.
    title: p.seoTitle?.trim() ? { absolute: title } : title,
    description,
    alternates: { canonical: p.canonicalUrl?.trim() || `/${p.slug}` },
    robots: p.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: p.type === "page" ? "website" : "article",
      title,
      description,
      images: p.coverImage ? [{ url: p.coverImage, alt: p.coverImageAlt ?? "" }] : [],
      publishedTime: p.publishedAt?.toISOString(),
      modifiedTime: p.updatedAt.toISOString(),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const p = await getPostBySlug(slug);
  if (!p) notFound();
  const isPage = p.type === "page";
  const [related, tags, settings, ctx] = await Promise.all([
    p.categorySlug && !isPage
      ? getPostsByCategory(p.categorySlug).then((rows) => rows.filter((r) => r.id !== p.id).slice(0, 3))
      : Promise.resolve([]),
    getTagsForPost(p.id),
    getSettings(),
    loadRenderContext(p.content),
  ]);
  const body = renderContent(p.content, ctx);
  // Automatic table of contents (per-post switch), unless the post placed one with [toc].
  const toc = p.showToc && !/\[toc\]/i.test(p.content) ? tocHtml(body.headings) : "";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": isPage ? "WebPage" : "BlogPosting",
    headline: p.title,
    description: p.seoDescription?.trim() || p.excerpt,
    image: p.coverImage ? [new URL(p.coverImage, SITE.url).toString()] : undefined,
    datePublished: p.publishedAt?.toISOString(),
    dateModified: p.updatedAt.toISOString(),
    mainEntityOfPage: `${SITE.url}/${p.slug}`,
    keywords: p.focusKeywords || undefined,
    publisher: { "@type": "Organization", name: settings.blogname, url: SITE.url },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article className="mx-auto max-w-3xl px-4 pt-12">
        {!isPage && p.categorySlug && (
          <Link href={`/category/${p.categorySlug}`} className="text-xs font-semibold uppercase tracking-wider text-leaf-bright">
            {p.categorySlug.replace("-", " ")}
          </Link>
        )}
        <h1 className="mt-2 text-3xl font-semibold leading-tight md:text-[2.6rem]">{p.title}</h1>
        <p className="mt-4 text-lg text-muted">{p.excerpt}</p>
        {!isPage && (
          <p className="mt-4 text-sm text-muted">
            {p.publishedAt && formatDate(p.publishedAt)} · {readingTime(p.content)} min read
          </p>
        )}
        {p.coverImage && (
          <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-2xl bg-mist">
            <Image src={p.coverImage} alt={p.coverImageAlt ?? ""} fill priority sizes="(min-width: 768px) 768px, 100vw" className="object-cover" />
          </div>
        )}
        {toc && <div className="mt-8" dangerouslySetInnerHTML={{ __html: toc }} />}
        <div className="prose-herbal mt-8" dangerouslySetInnerHTML={{ __html: body.html }} />
        {tags.length > 0 && (
          <div className="mt-10 flex flex-wrap gap-2 border-t border-mist pt-6">
            {tags.map((t) => (
              <Link key={t.slug} href={`/tag/${t.slug}`} className="rounded-full bg-white px-3 py-1 text-xs text-slate ring-1 ring-black/10 hover:text-leaf">
                #{t.name}
              </Link>
            ))}
          </div>
        )}
      </article>
      {related.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-16">
          <h2 className="mb-6 text-2xl font-semibold">Keep reading</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => <PostCard key={r.id} post={r} />)}
          </div>
        </section>
      )}
    </>
  );
}
