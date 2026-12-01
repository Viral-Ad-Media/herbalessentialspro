import { and, asc, desc, eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { category, menuItem, post, widget } from "@/db/schema";

export type NavLink = { label: string; url: string; newTab: boolean };

/** What the header and footer showed before menus were editable. Used until someone edits them in Appearance. */
export const DEFAULT_MENUS: Record<string, { label: string; url: string }[]> = {
  header: [
    { label: "Blog", url: "/blog" },
    { label: "Benefits", url: "/category/benefits" },
    { label: "Wellness", url: "/category/wellness" },
    { label: "Guides", url: "/category/guides" },
    { label: "About", url: "/about" },
  ],
  footer: [
    { label: "All articles", url: "/blog" },
    { label: "Tea benefits", url: "/category/benefits" },
    { label: "Side effects & safety", url: "/category/side-effects" },
    { label: "About us", url: "/about" },
  ],
};

export const DEFAULT_WIDGETS = [
  { type: "text", title: "", content: "Practical, evidence-aware guides to herbal teas and natural wellness." },
  { type: "menu", title: "Explore", content: "footer" },
  {
    type: "text",
    title: "Health disclaimer",
    content: "Content on this site is for general information only and is not a substitute for professional medical advice. Talk to your doctor or pharmacist before using herbs if you are pregnant, breastfeeding, or taking medication.",
  },
];

export const getMenu = cache(async (location: string): Promise<NavLink[]> => {
  const fallback = (DEFAULT_MENUS[location] ?? []).map((l) => ({ ...l, newTab: false }));
  if (!process.env.DATABASE_URL) return fallback;
  try {
    const all = await db.select().from(menuItem).orderBy(asc(menuItem.position));
    if (!all.length) return fallback;
    return all.filter((i) => i.location === location).map((i) => ({ label: i.label, url: i.url, newTab: i.newTab }));
  } catch {
    return fallback;
  }
});

export type FooterWidget =
  | { type: "text"; title: string; content: string }
  | { type: "menu"; title: string; links: NavLink[] }
  | { type: "links"; title: string; links: NavLink[] };

export const getFooterWidgets = cache(async (): Promise<FooterWidget[]> => {
  let rows: { type: string; title: string; content: string }[] = DEFAULT_WIDGETS;
  if (process.env.DATABASE_URL) {
    try {
      const saved = await db.select().from(widget).orderBy(asc(widget.position));
      if (saved.length) rows = saved;
    } catch { /* defaults */ }
  }
  const out: FooterWidget[] = [];
  for (const w of rows) {
    if (w.type === "menu") out.push({ type: "menu", title: w.title, links: await getMenu(w.content || "footer") });
    else if (w.type === "recent_posts") {
      const n = Math.min(10, Math.max(1, Number(w.content) || 5));
      const posts = await db.select({ title: post.title, slug: post.slug }).from(post).where(and(eq(post.status, "publish"), eq(post.type, "post"))).orderBy(desc(post.publishedAt)).limit(n).catch(() => []);
      out.push({ type: "links", title: w.title || "Recent Posts", links: posts.filter(Boolean).map((p) => ({ label: p.title, url: `/${p.slug}`, newTab: false })) });
    } else if (w.type === "categories") {
      const cats = await db.select().from(category).orderBy(category.name).catch(() => []);
      out.push({ type: "links", title: w.title || "Categories", links: cats.map((c) => ({ label: c.name, url: `/category/${c.slug}`, newTab: false })) });
    } else out.push({ type: "text", title: w.title, content: w.content });
  }
  return out;
});
