import Image from "next/image";
import Link from "next/link";
import type { Post } from "@/db/schema";
import { categoryTheme } from "@/lib/category-theme";
import { formatDate, readingTime } from "@/lib/format";

export function CategoryChip({ slug, className = "" }: { slug: string | null; className?: string }) {
  const t = categoryTheme(slug);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.7rem] font-semibold uppercase tracking-wider ${t.chip} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} aria-hidden="true" />
      {t.label}
    </span>
  );
}

export function PostCard({ post }: { post: Post }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(35,102,34,0.35)]">
      <div className="relative aspect-[4/3] overflow-hidden bg-mist">
        {post.coverImage && (
          <Image
            src={post.coverImage}
            alt={post.coverImageAlt ?? ""}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-700 group-hover:scale-105"
          />
        )}
        <div className="absolute left-4 top-4">
          <CategoryChip slug={post.categorySlug} className="shadow-sm" />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-lg font-semibold leading-snug text-ink transition group-hover:text-leaf">
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{post.excerpt}</p>
        <div className="mt-auto flex items-center justify-between pt-5 text-xs text-muted">
          <span>
            {post.publishedAt && formatDate(post.publishedAt)}
            <span className="mx-1.5">·</span>
            {readingTime(post.content)} min read
          </span>
          <span
            aria-hidden="true"
            className="grid h-8 w-8 place-items-center rounded-full bg-cream text-leaf transition group-hover:bg-leaf group-hover:text-white"
          >
            →
          </span>
        </div>
      </div>
    </article>
  );
}
