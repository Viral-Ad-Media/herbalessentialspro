import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReadingProgress } from "@/components/blog/reading-progress";
import { ShareBar } from "@/components/blog/share-bar";
import { TableOfContents } from "@/components/blog/toc";
import { CategoryChip, PostCard } from "@/components/post-card";
import { categoryTheme } from "@/lib/category-theme";
import { formatDate, readingTime } from "@/lib/format";
import { loadRenderContext } from "@/lib/content/context";
import { renderContent } from "@/lib/content/render";
import { getCategories, getPostBySlug, getPublishedPosts, getTagsForPost } from "@/lib/posts";
import { getSettings } from "@/lib/settings";
import { DEFAULT_SHARE_IMAGE, SITE, canonicalFor } from "@/lib/site";
import type { TocHeading } from "@/lib/toc";

// Cached, and regenerated at most once a day. Saving anything in the admin refreshes it at once.
export const revalidate = 86400;

// Nothing is built ahead of time, so the build never needs the database: each page is
// rendered on its first visit, then cached (see revalidate above).
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPostBySlug((await params).slug);
  if (!p) return {};
  const title = p.seoTitle?.trim() || p.title;
  const description = p.seoDescription?.trim() || p.excerpt;
  const canonical = canonicalFor(p.canonicalUrl, `/${p.slug}`);
  const images = p.coverImage ? [{ url: p.coverImage, alt: p.coverImageAlt ?? "" }] : [DEFAULT_SHARE_IMAGE];
  return {
    // A custom SEO title is used exactly as written, like Rank Math does.
    title: p.seoTitle?.trim() ? { absolute: title } : title,
    description,
    alternates: { canonical },
    robots: p.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: p.type === "page" ? "website" : "article",
      url: canonical,
      title,
      description,
      images,
      publishedTime: p.publishedAt?.toISOString(),
      modifiedTime: p.updatedAt.toISOString(),
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const p = await getPostBySlug(slug);
  if (!p) notFound();
  const isPage = p.type === "page";
  const [all, categories, tags, settings, ctx] = await Promise.all([
    getPublishedPosts(), getCategories(), getTagsForPost(p.id), getSettings(), loadRenderContext(p.content),
  ]);

  const idx = all.findIndex((x) => x.id === p.id);
  const newer = idx > 0 ? all[idx - 1] : null;
  const older = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null;
  const sameCat = all.filter((r) => r.id !== p.id && p.categorySlug && r.categorySlug === p.categorySlug);
  const related = isPage ? [] : [...sameCat, ...all.filter((r) => r.id !== p.id && !sameCat.includes(r))].slice(0, 3);

  const body = renderContent(p.content, ctx);
  const html = body.html;
  // Table of contents: per-post switch, and skipped when the post placed its own with [toc].
  const headings: TocHeading[] = p.showToc && !/\[toc\]/i.test(p.content)
    ? body.headings.filter((h) => h.level === 2 || h.level === 3).map((h) => ({ id: h.id, text: h.text, level: h.level as 2 | 3 }))
    : [];
  const theme = categoryTheme(p.categorySlug);
  const url = canonicalFor(p.canonicalUrl, `/${p.slug}`);
  const cover = p.coverImage ? new URL(p.coverImage, SITE.url).toString() : null;
  const minutes = readingTime(p.content);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": isPage ? "WebPage" : "BlogPosting",
    headline: p.title,
    description: p.seoDescription?.trim() || p.excerpt,
    image: cover ? [cover] : undefined,
    datePublished: p.publishedAt?.toISOString(),
    dateModified: p.updatedAt.toISOString(),
    mainEntityOfPage: url,
    keywords: p.focusKeywords || undefined,
    publisher: { "@type": "Organization", name: settings.blogname, url: SITE.url },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ReadingProgress targetId="post-body" />

      {/* ---------- Header ---------- */}
      <header className={`relative isolate bg-gradient-to-b ${theme.soft} to-cream`}>
        <div aria-hidden="true" className="absolute right-0 top-0 -z-10 h-72 w-72 rounded-full bg-mint/30 blur-3xl" />
        <div className="mx-auto max-w-4xl px-4 pb-10 pt-10 text-center md:pt-14">
          <nav aria-label="Breadcrumb" className="flex items-center justify-center gap-2 text-xs text-muted">
            <Link href="/" className="hover:text-leaf">Home</Link>
            <span aria-hidden="true">/</span>
            <Link href="/blog" className="hover:text-leaf">Blog</Link>
            {p.categorySlug && (
              <>
                <span aria-hidden="true">/</span>
                <Link href={`/category/${p.categorySlug}`} className="hover:text-leaf">{theme.label}</Link>
              </>
            )}
          </nav>
          <div className="mt-6 flex justify-center">
            {p.categorySlug ? (
              <Link href={`/category/${p.categorySlug}`}><CategoryChip slug={p.categorySlug} /></Link>
            ) : (
              <CategoryChip slug={null} />
            )}
          </div>
          <h1 className="mx-auto mt-5 max-w-3xl text-balance text-3xl font-semibold leading-[1.12] tracking-tight text-ink md:text-5xl">
            {p.title}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-balance text-lg leading-relaxed text-slate">{p.excerpt}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-muted">
            <span className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-leaf text-xs font-semibold text-mint" aria-hidden="true">HE</span>
              <span className="font-medium text-ink">{SITE.name}</span>
            </span>
            {p.publishedAt && <span>{formatDate(p.publishedAt)}</span>}
            <span className="flex items-center gap-1.5">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" strokeLinecap="round" />
              </svg>
              {minutes} min read
            </span>
          </div>
        </div>
        {p.coverImage && (
          <div className="mx-auto max-w-6xl px-4">
            <div className="relative aspect-[16/9] overflow-hidden rounded-[2rem] bg-mist shadow-[0_30px_60px_-30px_rgba(0,0,0,0.45)] md:aspect-[21/9]">
              <Image src={p.coverImage} alt={p.coverImageAlt ?? ""} fill priority sizes="(min-width: 1152px) 1152px, 100vw" className="object-cover" />
            </div>
          </div>
        )}
      </header>

      {/* ---------- Body: share rail | article | sidebar ---------- */}
      <div className="mx-auto mt-12 grid max-w-6xl gap-10 px-4 lg:grid-cols-[3rem_minmax(0,1fr)_18rem] xl:gap-14">
        <div className="hidden lg:block">
          <div className="sticky top-28">
            <ShareBar url={url} title={p.title} image={cover} vertical />
          </div>
        </div>

        <article id="post-body" className="min-w-0">
          {/* Table of contents on small screens. Hide alongside the sidebar copy when a post turns it off. */}
          {headings.length > 1 && (
            <div className="mb-8 lg:hidden">
              <TableOfContents headings={headings} variant="collapsible" />
            </div>
          )}
          <div className="prose-herbal" dangerouslySetInnerHTML={{ __html: html }} />

          {tags.length > 0 && (
            <div className="mt-10 flex flex-wrap gap-2 border-t border-mist pt-6">
              {tags.map((t) => (
                <Link key={t.slug} href={`/tag/${t.slug}`} className="rounded-full bg-white px-3 py-1 text-xs text-slate ring-1 ring-black/10 hover:text-leaf">
                  #{t.name}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-12 flex flex-col gap-4 rounded-3xl bg-white p-6 ring-1 ring-black/5 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-semibold text-ink">
              Found this helpful?
              <span className="block text-sm font-normal text-muted">Share it with someone who loves a good cup.</span>
            </p>
            <ShareBar url={url} title={p.title} image={cover} />
          </div>

          {(newer || older) && (
            <nav aria-label="More articles" className="mt-8 grid gap-4 sm:grid-cols-2">
              {older ? <Neighbour post={older} dir="prev" /> : <span />}
              {newer && <Neighbour post={newer} dir="next" />}
            </nav>
          )}
        </article>

        {/* Sidebar: table of contents first, then room for widgets such as affiliate product boxes. */}
        <aside className="hidden lg:block" aria-label="Article sidebar">
          <div className="sticky top-28 flex flex-col gap-6">
            {headings.length > 1 && <TableOfContents headings={headings} />}
            <div className="rounded-3xl bg-leaf p-6 text-white">
              <p className="font-script text-2xl text-mint">Keep exploring</p>
              <ul className="mt-3 space-y-1">
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/category/${c.slug}`} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-white/85 transition hover:bg-white/10 hover:text-white">
                      <span className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${categoryTheme(c.slug).dot}`} aria-hidden="true" />
                        {c.name}
                      </span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mx-auto mt-20 max-w-6xl px-4">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-leaf-bright">
                <span className="h-px w-8 bg-leaf-bright" aria-hidden="true" />
                Brew another
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">You might also like</h2>
            </div>
            <Link href="/blog" className="shrink-0 text-sm font-medium text-leaf hover:underline">All articles →</Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => <PostCard key={r.id} post={r} />)}
          </div>
        </section>
      )}
    </>
  );
}

function Neighbour({ post, dir }: { post: { slug: string; title: string; coverImage: string | null; coverImageAlt: string | null }; dir: "prev" | "next" }) {
  return (
    <Link
      href={`/${post.slug}`}
      className={`group flex items-center gap-4 rounded-3xl bg-white p-3 ring-1 ring-black/5 transition hover:ring-leaf-bright/60 ${dir === "next" ? "flex-row-reverse text-right" : ""}`}
    >
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-mist">
        {post.coverImage && <Image src={post.coverImage} alt={post.coverImageAlt ?? ""} fill sizes="80px" className="object-cover" />}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{dir === "prev" ? "← Previous" : "Next →"}</p>
        <p className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-ink group-hover:text-leaf">{post.title}</p>
      </div>
    </Link>
  );
}
