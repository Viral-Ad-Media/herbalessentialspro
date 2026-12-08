/**
 * Site adapter for the automation API: how herbalessentialspro.com stores articles and products.
 * The routes and rules are in ./handler.ts, which is the same in every site.
 */
import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "../../db";
import { post as postTable, product as productTable } from "../../db/schema";
import {
  iso,
  joinLines,
  type AutomationPost,
  type AutomationProduct,
  type DraftInput,
  type ProductInput,
  type SiteAdapter,
} from "./handler";

const T = postTable;
type Row = typeof T.$inferSelect;

const database = () => db;

/** Markdown bodies are stored as sent; the site renders Markdown without raw HTML. */
const clean = (body: string) => body;

function toPost(r: Row, withBody = false): AutomationPost {
  return {
    id: String(r.id),
    slug: r.slug,
    title: r.title,
    status: r.status === "publish" ? "published" : r.status === "draft" ? "draft" : "other",
    path: "/" + r.slug,
    publishedAt: iso(r.publishedAt),
    updatedAt: iso(r.updatedAt),
    excerpt: r.excerpt ?? "",
    focusKeyword: r.focusKeywords ?? "",
    ...(withBody && { body: r.content }),
  };
}

const isArticle = eq(T.type, "post");

const P = productTable;
type ProductRow = { id: number; name: string; url: string };
const toProduct = (p: ProductRow): AutomationProduct => ({ id: String(p.id), name: p.name, url: p.url, embed: `[product id="${p.id}"]` });
const productColumns = { id: P.id, name: P.name, url: P.url };
function productFields(v: Partial<ProductInput>) {
  return {
    ...(v.name !== undefined && { name: v.name }),
    ...(v.url !== undefined && { url: v.url }),
    ...(v.image !== undefined && { imageUrl: v.image }),
    ...(v.imageAlt !== undefined && { imageAlt: v.imageAlt }),
    ...(v.description !== undefined && { description: v.description }),
    ...(v.badge !== undefined && { badge: v.badge }),
    ...(v.pros !== undefined && { pros: joinLines(v.pros) }),
    ...(v.cons !== undefined && { cons: joinLines(v.cons) }),
    ...(v.buttonText !== undefined && { buttonText: v.buttonText }),
  };
}
const products: SiteAdapter["products"] = {
  embedExample: toProduct({ id: 12, name: "", url: "" }).embed,
  notes: "Put the shortcode on its own line in the Markdown body.",
  async list() {
    const rows = await database().select(productColumns).from(P).orderBy(desc(P.id));
    return rows.map(toProduct);
  },
  async create(v) {
    const [row] = await database().insert(P)
      .values({ ...productFields(v), name: v.name, url: v.url })
      .returning(productColumns);
    return toProduct(row);
  },
  async update(id, v) {
    const n = Number(id);
  if (!Number.isInteger(n) || n < 1) return null;
    const [row] = await database().update(P)
      .set({ ...productFields(v), updatedAt: new Date() })
      .where(eq(P.id, n))
      .returning(productColumns);
    return row ? toProduct(row) : null;
  },
};

export const site: SiteAdapter = {
  site: "herbalessentialspro.com",
  bodyFormat: "markdown",
  products,

  async listPosts({ status, limit, offset }) {
    const byStatus = status === "published" ? eq(T.status, "publish") : status === "draft" ? eq(T.status, "draft") : undefined;
    const rows = await database()
      .select()
      .from(T)
      .where(and(isArticle, byStatus))
      .orderBy(desc(T.publishedAt), T.slug)
      .limit(limit)
      .offset(offset);
    return rows.map((r) => toPost(r));
  },

  async getPost(slug) {
    const [row] = await database().select().from(T).where(and(isArticle, eq(T.slug, slug))).limit(1);
    return row ? toPost(row, true) : null;
  },

  async updateBody(slug, body) {
    const [row] = await database()
      .update(T)
      .set({ content: clean(body), updatedAt: new Date() })
      .where(and(isArticle, eq(T.slug, slug)))
      .returning();
    return row ? toPost(row, true) : null;
  },

  async createDraft(input: DraftInput) {
    const [row] = await database()
      .insert(T)
      .values({ slug: input.slug, title: input.title, excerpt: input.excerpt, content: clean(input.body), status: "draft", published: false })
      .returning();
    return toPost(row, true);
  },

  revalidate(path) {
    if (path) revalidatePath(path);
    revalidatePath("/", "layout");
  },
};
