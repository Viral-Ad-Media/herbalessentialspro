import { asc, eq } from "drizzle-orm";
import TurndownService from "turndown";
import type { DB } from "@/db";
import { category, media, menuItem, post, postTag, product, redirect, setting, tag, widget } from "@/db/schema";

export const EXPORT_VERSION = 1;

function omit<T extends object, K extends keyof T>(o: T, ...keys: K[]): Omit<T, K> {
  const out = { ...o };
  for (const k of keys) delete out[k];
  return out;
}

/** Everything except users and uploaded file bytes (media is exported as URLs and metadata). */
export async function exportSite(db: DB, what: "all" | "posts" | "pages" = "all") {
  const posts = await db.select().from(post).orderBy(asc(post.id));
  const pt = await db.select().from(postTag);
  const pick = posts.filter((p) => what === "all" || (what === "posts" ? p.type === "post" : p.type === "page"));
  return {
    generator: "herbalessentialspro-admin",
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    posts: pick.map(({ id, ...p }) => ({ ...omit(p, "authorId"), tags: pt.filter((x) => x.postId === id).map((x) => x.tagSlug) })),
    ...(what === "all"
      ? {
          categories: await db.select().from(category),
          tags: await db.select().from(tag),
          products: (await db.select().from(product)).map((p) => omit(p, "createdAt", "updatedAt")),
          redirects: (await db.select().from(redirect)).map((r) => omit(r, "id", "hits", "createdAt")),
          menus: (await db.select().from(menuItem)).map((m) => omit(m, "id")),
          widgets: (await db.select().from(widget)).map((w) => omit(w, "id")),
          settings: await db.select().from(setting),
          media: await db.select({ url: media.url, filename: media.filename, mimeType: media.mimeType, size: media.size, title: media.title, alt: media.alt, caption: media.caption }).from(media),
        }
      : {}),
  };
}

export type ImportedPost = {
  type: "post" | "page";
  slug: string;
  title: string;
  content: string;
  excerpt: string;
  status: string;
  publishedAt: Date | null;
  coverImage?: string | null;
  categories: { slug: string; name: string }[];
  tags: { slug: string; name: string }[];
  focusKeywords: string;
  seoTitle: string | null;
  seoDescription: string | null;
};

const cdata = (s: string) => s.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1").trim();
function tagText(xml: string, name: string) {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? cdata(m[1]) : "";
}
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");

/** Converts WordPress post HTML (classic or block editor) to Markdown. */
export function htmlToMarkdown(html: string) {
  const td = new TurndownService({ headingStyle: "atx", bulletListMarker: "-", codeBlockStyle: "fenced", emDelimiter: "*" });
  td.remove(["script", "style", "iframe", "noscript", "form"]);
  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, "") // block editor comments
    .replace(/\[\/?(?:vc_|et_pb_|fusion_)[^\]]*\]/g, ""); // page-builder shortcodes
  // WordPress stores paragraphs without <p> in the classic editor (wpautop).
  const withP = /<p[\s>]/i.test(cleaned) ? cleaned : cleaned.split(/\n\s*\n/).map((p) => (/^\s*<(h\d|ul|ol|table|blockquote|figure|div)/i.test(p) ? p : `<p>${p}</p>`)).join("\n");
  return td.turndown(withP).replace(/\n{3,}/g, "\n\n").trim();
}

/** Parses a WordPress export file (WXR, Tools → Export in WordPress). */
export function parseWxr(xml: string): ImportedPost[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  const out: ImportedPost[] = [];
  for (const it of items) {
    const type = tagText(it, "wp:post_type");
    if (type !== "post" && type !== "page") continue;
    const meta: Record<string, string> = {};
    for (const m of it.matchAll(/<wp:postmeta>[\s\S]*?<wp:meta_key>([\s\S]*?)<\/wp:meta_key>[\s\S]*?<wp:meta_value>([\s\S]*?)<\/wp:meta_value>[\s\S]*?<\/wp:postmeta>/g)) {
      meta[cdata(m[1])] = cdata(m[2]);
    }
    const terms = (domain: string) =>
      [...it.matchAll(new RegExp(`<category domain="${domain}" nicename="([^"]+)">([\\s\\S]*?)</category>`, "g"))].map((m) => ({ slug: m[1], name: decode(cdata(m[2])) }));
    const date = tagText(it, "wp:post_date_gmt") || tagText(it, "wp:post_date");
    const status = tagText(it, "wp:status");
    const title = decode(tagText(it, "title"));
    out.push({
      type,
      slug: tagText(it, "wp:post_name") || title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      title: title || "(no title)",
      content: htmlToMarkdown(tagText(it, "content:encoded")),
      excerpt: decode(tagText(it, "excerpt:encoded")).replace(/<[^>]+>/g, "").trim(),
      status: status === "publish" ? "publish" : status === "pending" ? "pending" : "draft",
      publishedAt: date && !date.startsWith("0000") ? new Date(`${date.replace(" ", "T")}Z`) : null,
      categories: terms("category").filter((c) => c.slug !== "uncategorized"),
      tags: terms("post_tag"),
      focusKeywords: meta.rank_math_focus_keyword ?? meta._yoast_wpseo_focuskw ?? "",
      seoTitle: (meta.rank_math_title ?? meta._yoast_wpseo_title ?? "").replace(/%[a-z_]+%/g, "").trim() || null,
      seoDescription: (meta.rank_math_description ?? meta._yoast_wpseo_metadesc ?? "").replace(/%[a-z_]+%/g, "").trim() || null,
    });
  }
  return out.filter((p) => p.slug && !["trash", "auto-draft"].includes(p.status));
}

export async function postBySlug(db: DB, slug: string) {
  const [p] = await db.select({ id: post.id }).from(post).where(eq(post.slug, slug));
  return p ?? null;
}
