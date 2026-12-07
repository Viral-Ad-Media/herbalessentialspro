import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CategoryChip, PostCard } from "@/components/post-card";
import type { Post } from "@/db/schema";
import { categoryTheme } from "@/lib/category-theme";
import { formatDate, readingTime } from "@/lib/format";
import { getCategories, getPublishedPosts } from "@/lib/posts";

// Rendered per request: content lives in the database, which may not be reachable at build time.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Blog",
  description: "The Herbal Journal: honest guides to herbal teas, essential oils and gentle everyday wellness.",
  alternates: { canonical: "/blog" },
};

const PAGE_SIZE = 9;

/** Quick "what do you need today?" filters. Each runs a search over title, excerpt and body. */
const MOODS = [
  { label: "Better sleep", q: "sleep", icon: "🌙" },
  { label: "Calm & stress", q: "stress", icon: "🫖" },
  { label: "Digestion", q: "digestion", icon: "🌿" },
  { label: "Immunity", q: "immune", icon: "🛡️" },
  { label: "Inflammation", q: "inflammation", icon: "🔥" },
  { label: "Weight", q: "weight", icon: "⚖️" },
];

type Props = { searchParams: Promise<{ q?: string; category?: string; page?: string }> };

function matches(p: Post, q: string) {
  const hay = `${p.title} ${p.excerpt} ${p.content}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

function href(params: { q?: string; category?: string; page?: number }) {
  const s = new URLSearchParams();
  if (params.q) s.set("q", params.q);
  if (params.category) s.set("category", params.category);
  if (params.page && params.page > 1) s.set("page", String(params.page));
  const qs = s.toString();
  return qs ? `/blog?${qs}#articles` : "/blog#articles";
}

export default async function BlogPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const activeCat = sp.category ?? "";
  const [all, categories] = await Promise.all([getPublishedPosts(), getCategories()]);

  const filtering = Boolean(q || activeCat);
  const filtered = all.filter((p) => (!activeCat || p.categorySlug === activeCat) && (!q || matches(p, q)));

  // Unfiltered: the four newest posts headline the page, the grid lists the rest.
  const featured = filtering ? [] : all.slice(0, 4);
  const pool = filtering ? filtered : all.slice(featured.length);
  const pages = Math.max(1, Math.ceil(pool.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(sp.page) || 1), pages);
  const shown = pool.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const showFeatured = featured.length > 0 && page === 1;

  const counts = new Map<string, number>();
  for (const p of all) if (p.categorySlug) counts.set(p.categorySlug, (counts.get(p.categorySlug) ?? 0) + 1);
  const collage = all.slice(0, 3);

  return (
    <div className="overflow-x-clip">
      {/* ---------- Hero ---------- */}
      <section className="relative isolate">
        <div aria-hidden="true" className="absolute -left-32 -top-24 -z-10 h-96 w-96 rounded-full bg-mint/40 blur-3xl" />
        <div aria-hidden="true" className="absolute -right-20 top-40 -z-10 h-80 w-80 rounded-full bg-leaf-bright/15 blur-3xl" />
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 pb-14 pt-14 md:pt-20 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="font-script text-2xl text-leaf-bright md:text-3xl">The Herbal Journal</p>
            <h1 className="mt-2 text-4xl font-semibold leading-[1.08] tracking-tight text-ink md:text-6xl">
              Steep yourself in
              <span className="relative ml-3 inline-block text-leaf">
                something good
                <svg viewBox="0 0 300 20" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full text-mint" aria-hidden="true">
                  <path d="M2 15C60 5 140 3 298 12" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
                </svg>
              </span>
              .
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate">
              Honest guides to herbal teas and natural wellness: what each herb can really do, how to brew it well, and
              who should skip it.
            </p>
            <form action="/blog" className="mt-8 flex max-w-lg items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.25)] ring-1 ring-black/5" role="search">
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <label htmlFor="blog-search" className="sr-only">Search articles</label>
              <input
                id="blog-search"
                name="q"
                defaultValue={q}
                placeholder="Search chamomile, sleep, ginger…"
                className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted/70"
              />
              <button className="rounded-full bg-leaf px-5 py-2.5 text-sm font-medium text-white transition hover:bg-leaf-bright">Search</button>
            </form>
            <dl className="mt-8 flex gap-8 text-sm">
              <div>
                <dt className="text-muted">Articles</dt>
                <dd className="text-2xl font-semibold text-ink">{all.length}</dd>
              </div>
              <div>
                <dt className="text-muted">Topics</dt>
                <dd className="text-2xl font-semibold text-ink">{categories.length}</dd>
              </div>
              <div>
                <dt className="text-muted">Caffeine</dt>
                <dd className="text-2xl font-semibold text-ink">Mostly 0</dd>
              </div>
            </dl>
          </div>

          {/* Polaroid-style collage of the newest covers */}
          <div className="relative mx-auto hidden h-[26rem] w-full max-w-md lg:block" aria-hidden="true">
            {collage.map((p, i) => (
              <div
                key={p.id}
                className={[
                  "absolute w-60 rounded-2xl bg-white p-2.5 pb-4 shadow-[0_20px_45px_-15px_rgba(0,0,0,0.35)] ring-1 ring-black/5",
                  i === 0 && "left-2 top-10 -rotate-6",
                  i === 1 && "right-0 top-0 rotate-3",
                  i === 2 && "bottom-0 left-24 rotate-[-1deg]",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-mist">
                  {p.coverImage && <Image src={p.coverImage} alt="" fill sizes="240px" className="object-cover" priority={i === 0} />}
                </div>
                <p className="mt-2.5 line-clamp-1 px-1 font-script text-lg text-ink">{p.title.split(":")[0]}</p>
              </div>
            ))}
            <span className="absolute -right-2 bottom-16 grid h-24 w-24 rotate-12 place-items-center rounded-full bg-leaf text-center text-xs font-semibold uppercase leading-tight tracking-wider text-mint shadow-lg">
              Fresh
              <br />
              brews
            </span>
          </div>
        </div>
      </section>

      {/* ---------- Brew by need ---------- */}
      <section className="mx-auto max-w-6xl px-4">
        <div className="flex flex-col gap-4 rounded-3xl bg-leaf p-5 text-white md:flex-row md:items-center md:p-6">
          <p className="shrink-0 font-semibold md:pr-2">
            <span className="font-script text-2xl font-normal text-mint">What do you need</span>
            <span className="block text-sm text-white/70">today? Pick a cup.</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((m) => {
              const on = q.toLowerCase() === m.q;
              return (
                <Link
                  key={m.q}
                  href={on ? href({ category: activeCat }) : href({ q: m.q, category: activeCat })}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${on ? "bg-mint text-leaf" : "bg-white/10 text-white hover:bg-white/20"}`}
                >
                  <span aria-hidden="true">{m.icon}</span>
                  {m.label}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------- Featured ---------- */}
      {showFeatured && (
        <section className="mx-auto mt-16 max-w-6xl px-4">
          <SectionTitle kicker="Editor’s table" title="Start with these" />
          <div className="grid gap-6 lg:grid-cols-[1.45fr_1fr]">
            <LeadStory post={featured[0]} />
            <ol className="flex flex-col gap-4">
              {featured.slice(1).map((p, i) => (
                <li key={p.id}>
                  <Link href={`/${p.slug}`} className="group flex gap-4 rounded-3xl bg-white p-3 ring-1 ring-black/5 transition hover:ring-leaf-bright/60">
                    <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-mist sm:h-32 sm:w-36">
                      {p.coverImage && <Image src={p.coverImage} alt={p.coverImageAlt ?? ""} fill sizes="144px" className="object-cover transition duration-500 group-hover:scale-105" />}
                    </div>
                    <div className="flex min-w-0 flex-col justify-center py-1 pr-2">
                      <span className="font-mono text-xs text-leaf-bright">0{i + 2}</span>
                      <h3 className="mt-1 line-clamp-2 font-semibold leading-snug text-ink group-hover:text-leaf">{p.title}</h3>
                      <p className="mt-2 text-xs text-muted">
                        {categoryTheme(p.categorySlug).label} · {readingTime(p.content)} min read
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* ---------- All articles ---------- */}
      <section id="articles" className="mx-auto mt-16 max-w-6xl scroll-mt-24 px-4">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <SectionTitle
            kicker={filtering ? "Filtered" : "The archive"}
            title={
              q
                ? `${filtered.length} ${filtered.length === 1 ? "article" : "articles"} for “${q}”`
                : activeCat
                  ? categoryTheme(activeCat).label
                  : "Everything we’ve brewed"
            }
            className="mb-0"
          />
          {filtering && (
            <Link href="/blog#articles" className="self-start text-sm font-medium text-leaf hover:underline md:self-auto">
              Clear filters ✕
            </Link>
          )}
        </div>

        <nav aria-label="Categories" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2">
          <Tab href={href({ q })} active={!activeCat} label="All" count={all.length} />
          {categories.map((c) => (
            <Tab key={c.slug} href={href({ q, category: c.slug })} active={activeCat === c.slug} label={c.name} count={counts.get(c.slug) ?? 0} dot={categoryTheme(c.slug).dot} />
          ))}
        </nav>

        {shown.length > 0 ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shown.slice(0, 6).map((p) => <PostCard key={p.id} post={p} />)}
            {!filtering && page === 1 && <SafetyBand />}
            {shown.slice(6).map((p) => <PostCard key={p.id} post={p} />)}
          </div>
        ) : (
          <div className="mt-10 rounded-3xl bg-white p-12 text-center ring-1 ring-black/5">
            <p className="font-script text-3xl text-leaf-bright">Nothing steeping here…</p>
            <p className="mt-2 text-muted">No articles match that yet. Try another word or browse everything.</p>
            <Link href="/blog#articles" className="mt-6 inline-block rounded-full bg-leaf px-6 py-3 text-sm font-medium text-white hover:bg-leaf-bright">
              Show all articles
            </Link>
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-2">
            {page > 1 && <PageLink href={href({ q, category: activeCat, page: page - 1 })} label="← Newer" />}
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <PageLink key={n} href={href({ q, category: activeCat, page: n })} label={String(n)} active={n === page} />
            ))}
            {page < pages && <PageLink href={href({ q, category: activeCat, page: page + 1 })} label="Older →" />}
          </nav>
        )}
      </section>
    </div>
  );
}

function SectionTitle({ kicker, title, className = "mb-8" }: { kicker: string; title: string; className?: string }) {
  return (
    <div className={className}>
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-leaf-bright">
        <span className="h-px w-8 bg-leaf-bright" aria-hidden="true" />
        {kicker}
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink md:text-3xl">{title}</h2>
    </div>
  );
}

function LeadStory({ post }: { post: Post }) {
  // Image and text are kept apart: many covers have words baked into the picture.
  return (
    <Link href={`/${post.slug}`} className="group flex flex-col overflow-hidden rounded-[2rem] bg-leaf text-white">
      <div className="relative aspect-[16/9] overflow-hidden bg-mist">
        {post.coverImage && (
          <Image src={post.coverImage} alt={post.coverImageAlt ?? ""} fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
        )}
        <span className="absolute left-5 top-5 rounded-full bg-mint px-3 py-1 text-[0.7rem] font-bold uppercase tracking-wider text-leaf shadow">Latest</span>
      </div>
      <div className="relative flex flex-1 flex-col p-7 md:p-9">
        <svg viewBox="0 0 24 24" className="absolute right-6 top-6 h-16 w-16 text-white/10" fill="currentColor" aria-hidden="true">
          <path d="M4 20C4 10 10 4 21 3c-1 11-7 17-17 17Z" />
        </svg>
        <CategoryChip slug={post.categorySlug} className="self-start" />
        <h3 className="mt-4 max-w-xl text-2xl font-semibold leading-tight md:text-[1.9rem]">{post.title}</h3>
        <p className="mt-3 line-clamp-2 max-w-xl text-white/80">{post.excerpt}</p>
        <p className="mt-auto flex items-center gap-3 pt-6 text-sm text-white/70">
          {post.publishedAt && formatDate(post.publishedAt)} · {readingTime(post.content)} min read
          <span className="ml-auto hidden rounded-full bg-white px-4 py-2 text-sm font-medium text-ink transition group-hover:bg-mint sm:inline-block">
            Read the story →
          </span>
        </p>
      </div>
    </Link>
  );
}

function Tab({ href, active, label, count, dot }: { href: string; active: boolean; label: string; count: number; dot?: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${active ? "bg-ink text-white" : "bg-white text-slate ring-1 ring-black/10 hover:text-leaf hover:ring-leaf-bright"}`}
    >
      {dot && <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />}
      {label}
      <span className={`rounded-full px-1.5 text-xs ${active ? "bg-white/20" : "bg-cream text-muted"}`}>{count}</span>
    </Link>
  );
}

function PageLink({ href, label, active = false }: { href: string; label: string; active?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`grid h-10 min-w-10 place-items-center rounded-full px-4 text-sm font-medium transition ${active ? "bg-leaf text-white" : "bg-white text-slate ring-1 ring-black/10 hover:text-leaf"}`}
    >
      {label}
    </Link>
  );
}

function SafetyBand() {
  return (
    <aside className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-rose-50 to-amber-50 p-8 ring-1 ring-rose-200/60 sm:col-span-2 lg:col-span-3 md:flex md:items-center md:gap-10 md:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-rose-200/40 blur-2xl" />
      <div className="relative">
        <p className="font-script text-2xl text-rose-700">Natural isn’t always harmless</p>
        <h3 className="mt-1 text-xl font-semibold text-ink md:text-2xl">Read the safety notes before you sip</h3>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate">
          Pregnancy, blood thinners, allergies: some herbs don’t mix. Our side-effects guides spell out who should skip what.
        </p>
      </div>
      <Link
        href="/blog?category=side-effects#articles"
        className="relative mt-6 inline-flex shrink-0 items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition hover:bg-rose-700 md:ml-auto md:mt-0"
      >
        Safety first →
      </Link>
    </aside>
  );
}
