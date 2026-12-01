import { pgTable, text, timestamp, boolean, integer, index, primaryKey } from "drizzle-orm/pg-core";

/* ---------- Better Auth tables ---------- */
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("reader"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/* ---------- Site content ---------- */
export const category = pgTable("category", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
});

/** Posts and pages (WordPress keeps both in one table too; `type` tells them apart). */
export const post = pgTable(
  "post",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    type: text("type").notNull().default("post"), // "post" | "page"
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    /** Markdown body */
    content: text("content").notNull().default(""),
    coverImage: text("cover_image"),
    coverImageAlt: text("cover_image_alt"),
    categorySlug: text("category_slug").references(() => category.slug, { onDelete: "set null", onUpdate: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    /** "publish" | "draft" | "pending" | "trash". `published` mirrors status === "publish". */
    status: text("status").notNull().default("draft"),
    published: boolean("published").notNull().default(false),
    publishedAt: timestamp("published_at"),
    /* Rank Math fields */
    focusKeywords: text("focus_keywords").notNull().default(""), // comma-separated, first is primary
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    canonicalUrl: text("canonical_url"),
    noindex: boolean("noindex").notNull().default(false),
    seoScore: integer("seo_score"),
    /** Show an automatic table of contents built from the H2/H3 headings. */
    showToc: boolean("show_toc").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("post_published_idx").on(t.published, t.publishedAt),
    index("post_type_status_idx").on(t.type, t.status),
  ],
);

export const tag = pgTable("tag", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
});

export const postTag = pgTable(
  "post_tag",
  {
    postId: integer("post_id").notNull().references(() => post.id, { onDelete: "cascade" }),
    tagSlug: text("tag_slug").notNull().references(() => tag.slug, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.tagSlug] })],
);

/**
 * Media library. Files uploaded from /admin are stored base64-encoded in `data`
 * and served from /media/<id>/<filename>; images that ship in public/uploads
 * are listed with `data` left empty.
 */
export const media = pgTable("media", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  url: text("url").notNull().unique(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull().default(0),
  title: text("title").notNull().default(""),
  alt: text("alt").notNull().default(""),
  caption: text("caption").notNull().default(""),
  data: text("data"),
  uploadedBy: text("uploaded_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Saved versions of a post. `autosave` rows are overwritten by the editor's autosave. */
export const revision = pgTable(
  "revision",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    postId: integer("post_id").notNull().references(() => post.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    autosave: boolean("autosave").notNull().default(false),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    content: text("content").notNull().default(""),
    focusKeywords: text("focus_keywords").notNull().default(""),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("revision_post_idx").on(t.postId, t.createdAt)],
);

/** Affiliate products, placed in content with [product id="N"]. `design` is JSON (see lib/content/product.ts). */
export const product = pgTable("product", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  imageUrl: text("image_url"),
  imageAlt: text("image_alt").notNull().default(""),
  price: text("price").notNull().default(""),
  rating: text("rating").notNull().default(""),
  badge: text("badge").notNull().default(""),
  description: text("description").notNull().default(""),
  pros: text("pros").notNull().default(""),
  cons: text("cons").notNull().default(""),
  buttonText: text("button_text").notNull().default("Check price"),
  design: text("design").notNull().default("{}"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const redirect = pgTable("redirect", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  source: text("source").notNull().unique(),
  destination: text("destination").notNull().default(""),
  /** 301, 302, 307 or 410 (Gone) */
  status: integer("status").notNull().default(301),
  hits: integer("hits").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Navigation menus: location is "header" or "footer". */
export const menuItem = pgTable("menu_item", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  location: text("location").notNull(),
  label: text("label").notNull(),
  url: text("url").notNull(),
  position: integer("position").notNull().default(0),
  newTab: boolean("new_tab").notNull().default(false),
});

/** Footer widgets. type: "text" | "recent_posts" | "categories" | "menu" */
export const widget = pgTable("widget", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  area: text("area").notNull().default("footer"),
  type: text("type").notNull(),
  title: text("title").notNull().default(""),
  content: text("content").notNull().default(""),
  position: integer("position").notNull().default(0),
});

/** Key/value site options, like wp_options. */
export const setting = pgTable("setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Post = typeof post.$inferSelect;
export type Category = typeof category.$inferSelect;
export type Tag = typeof tag.$inferSelect;
export type Media = typeof media.$inferSelect;
export type User = typeof user.$inferSelect;
export type Revision = typeof revision.$inferSelect;
export type Product = typeof product.$inferSelect;
export type Redirect = typeof redirect.$inferSelect;
export type MenuItem = typeof menuItem.$inferSelect;
export type Widget = typeof widget.$inferSelect;
