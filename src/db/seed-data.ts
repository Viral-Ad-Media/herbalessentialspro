import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { eq, inArray, sql } from "drizzle-orm";
import type { DB } from "./index";
import { category, media, post, postTag, revision, setting, tag } from "./schema";
import { rescoreAll } from "../lib/seo/score";

export const CATEGORIES = [
  { slug: "benefits", name: "Benefits", description: "What each herbal tea can (and can't) do for you." },
  { slug: "guides", name: "Guides", description: "Brewing, storing and choosing herbs." },
  { slug: "side-effects", name: "Side Effects", description: "Safety notes, interactions and who should skip what." },
  { slug: "wellness", name: "Wellness", description: "Sleep, stress, digestion and everyday routines." },
];

/** Bumped when content/posts gets a rewrite that existing databases should pick up once. */
const CONTENT_VERSION = "2026-11-30-rank-math";

const tagSlug = (name: string) => name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const str = (v: unknown) => (v == null || v === "" ? null : String(v));

export function readPosts() {
  const dir = path.join(process.cwd(), "content/posts");
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir, f), "utf8"));
      const published = data.published !== false;
      return {
        row: {
          slug: f.replace(/\.md$/, ""),
          title: String(data.title),
          excerpt: String(data.excerpt ?? ""),
          content: content.trim(),
          coverImage: str(data.cover),
          coverImageAlt: str(data.cover_alt),
          categorySlug: str(data.category),
          status: published ? "publish" : "draft",
          published,
          publishedAt: data.date ? new Date(data.date) : new Date(),
          focusKeywords: String(data.focus_keywords ?? ""),
          seoTitle: str(data.seo_title),
          seoDescription: str(data.seo_description),
          showToc: data.toc !== false,
        },
        tags: (Array.isArray(data.tags) ? data.tags : []).map(String),
      };
    });
}

async function setTags(db: DB, postId: number, names: string[]) {
  const tags = names.map((name) => ({ slug: tagSlug(name), name })).filter((t) => t.slug);
  if (tags.length) await db.insert(tag).values(tags).onConflictDoNothing();
  await db.delete(postTag).where(eq(postTag.postId, postId));
  if (tags.length) await db.insert(postTag).values(tags.map((t) => ({ postId, tagSlug: t.slug }))).onConflictDoNothing();
}

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif",
};

/** Adds every image in public/uploads to the Media Library (as URL-only items). */
export async function indexUploads(db: DB, alts: Record<string, string> = {}) {
  const root = path.join(process.cwd(), "public");
  const dir = path.join(root, "uploads");
  if (!fs.existsSync(dir)) return 0;
  const rows: (typeof media.$inferInsert)[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (MIME[path.extname(e.name).toLowerCase()]) {
        const url = "/" + path.relative(root, p).split(path.sep).join("/");
        rows.push({
          url, filename: e.name, mimeType: MIME[path.extname(e.name).toLowerCase()], size: fs.statSync(p).size,
          title: e.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "), alt: alts[url] ?? "",
          createdAt: new Date(fs.statSync(p).mtime),
        });
      }
    }
  };
  walk(dir);
  for (let i = 0; i < rows.length; i += 100) await db.insert(media).values(rows.slice(i, i + 100)).onConflictDoNothing();
  return rows.length;
}

/** Image alt text from the posts: cover_alt and ![alt](src) in the bodies. */
function altsFrom(posts: ReturnType<typeof readPosts>) {
  const alts: Record<string, string> = {};
  for (const { row } of posts) {
    if (row.coverImage && row.coverImageAlt) alts[row.coverImage] = row.coverImageAlt;
    for (const m of row.content.matchAll(/!\[([^\]]*)\]\(([^)\s]+)/g)) alts[m[2]] ??= m[1];
  }
  return alts;
}

/**
 * Loads categories, tags, the posts in content/posts and the media library, then scores every post.
 * `overwrite: true` replaces posts with the same slug (manual `npm run db:seed`);
 * `false` only inserts missing ones, so edits made in /admin are kept.
 */
export async function seed(db: DB, { overwrite }: { overwrite: boolean }) {
  await db.insert(category).values(CATEGORIES).onConflictDoNothing();
  const posts = readPosts();
  for (const { row, tags } of posts) {
    const q = db.insert(post).values(row);
    const [saved] = await (overwrite
      ? q.onConflictDoUpdate({ target: post.slug, set: { ...row, updatedAt: sql`now()` } }).returning({ id: post.id })
      : q.onConflictDoNothing().returning({ id: post.id }));
    if (saved) await setTags(db, saved.id, tags);
  }
  await indexUploads(db, altsFrom(posts));
  await db.insert(setting).values({ key: "content_version", value: CONTENT_VERSION })
    .onConflictDoUpdate({ target: setting.key, set: { value: CONTENT_VERSION } });
  await rescoreAll(db);
  return posts.length;
}

/**
 * One-time upgrade for databases seeded before the Rank Math rewrite: posts that still have no
 * focus keyword get the new content/posts version. The old text is kept as a revision, so it can
 * be restored from Posts > Revisions. Posts someone has already optimised are left alone.
 */
export async function refreshContent(db: DB) {
  const [done] = await db.select().from(setting).where(eq(setting.key, "content_version"));
  if (done?.value === CONTENT_VERSION) return { refreshed: 0, skipped: true };
  const posts = readPosts();
  await db.insert(category).values(CATEGORIES).onConflictDoNothing();
  const existing = await db.select().from(post).where(inArray(post.slug, posts.map((p) => p.row.slug)));
  let refreshed = 0;
  for (const { row, tags } of posts) {
    const cur = existing.find((e) => e.slug === row.slug);
    if (!cur) {
      const [saved] = await db.insert(post).values(row).onConflictDoNothing().returning({ id: post.id });
      if (saved) await setTags(db, saved.id, tags);
      continue;
    }
    if (cur.focusKeywords.trim() || cur.type !== "post") continue;
    await db.insert(revision).values({
      postId: cur.id, authorId: cur.authorId, title: cur.title, excerpt: cur.excerpt, content: cur.content,
      focusKeywords: cur.focusKeywords, seoTitle: cur.seoTitle, seoDescription: cur.seoDescription,
    });
    // Keep the post's own status, date and category; take the new text and SEO fields.
    await db.update(post).set({
      title: row.title, excerpt: row.excerpt, content: row.content, coverImage: cur.coverImage ?? row.coverImage,
      coverImageAlt: row.coverImageAlt, focusKeywords: row.focusKeywords, seoTitle: row.seoTitle,
      seoDescription: row.seoDescription, updatedAt: sql`now()`,
    }).where(eq(post.id, cur.id));
    await setTags(db, cur.id, tags);
    refreshed++;
  }
  await indexUploads(db, altsFrom(posts));
  await db.insert(setting).values({ key: "content_version", value: CONTENT_VERSION })
    .onConflictDoUpdate({ target: setting.key, set: { value: CONTENT_VERSION } });
  await rescoreAll(db);
  return { refreshed, skipped: false };
}
