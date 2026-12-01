import { and, count, desc, eq, gt } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { category, media, post, postTag, product, revision, tag } from "@/db/schema";
import { can } from "@/lib/auth";
import { otherPrimaryKeywords } from "@/lib/seo/score";
import { getSettings, seoPolicy } from "@/lib/settings";
import { SITE } from "@/lib/site";
import type { AdminUser } from "../_lib/guard";
import { PostEditor, type EditorPost } from "./post-editor";
import { Notices, PageHeader, type SP } from "./ui";

export async function EditScreen({ type, id, sp, me }: { type: "post" | "page"; id: string; sp: SP; me: AdminUser }) {
  const base = type === "page" ? "/admin/pages" : "/admin/posts";
  const isNew = id === "new";
  const n = Number(id);
  if (!isNew && !Number.isInteger(n)) notFound();
  const [row] = isNew ? [null] : await db.select().from(post).where(eq(post.id, n)).limit(1);
  if (!isNew && !row) notFound();
  if (row && row.type !== type) redirect(`/admin/${row.type === "page" ? "pages" : "posts"}/${row.id}`);
  if (row && row.authorId !== me.id && !can(me, "edit_others_posts")) redirect(`${base}?error=${encodeURIComponent("You can only edit your own posts.")}`);
  if (row?.status === "trash") redirect(`${base}?post_status=trash`);

  const [cats, tagsForPost, allTags, files, products, others, settings, revs, autosaves] = await Promise.all([
    db.select({ slug: category.slug, name: category.name }).from(category).orderBy(category.name),
    row ? db.select({ name: tag.name }).from(postTag).innerJoin(tag, eq(tag.slug, postTag.tagSlug)).where(eq(postTag.postId, row.id)) : Promise.resolve([]),
    db.select({ name: tag.name, n: count(postTag.postId) }).from(tag).leftJoin(postTag, eq(postTag.tagSlug, tag.slug)).groupBy(tag.slug, tag.name).orderBy(desc(count(postTag.postId))).limit(50),
    db.select({ id: media.id, url: media.url, filename: media.filename, alt: media.alt, mimeType: media.mimeType, title: media.title }).from(media).orderBy(desc(media.createdAt)),
    db.select().from(product).orderBy(product.name),
    otherPrimaryKeywords(db, row?.id ?? null),
    getSettings(),
    row ? db.select({ n: count() }).from(revision).where(and(eq(revision.postId, row.id), eq(revision.autosave, false))) : Promise.resolve([{ n: 0 }]),
    row ? db.select().from(revision).where(and(eq(revision.postId, row.id), eq(revision.autosave, true), gt(revision.createdAt, row.updatedAt))).orderBy(desc(revision.createdAt)).limit(1) : Promise.resolve([]),
  ]);
  const { min, block } = seoPolicy(settings);
  const a = autosaves[0];

  const editorPost: EditorPost = {
    id: row?.id ?? null,
    type,
    status: row?.status ?? "draft",
    title: row?.title ?? "",
    slug: row?.slug ?? "",
    content: row?.content ?? "",
    excerpt: row?.excerpt ?? "",
    categorySlug: row?.categorySlug ?? "",
    tags: tagsForPost.map((t) => t.name),
    coverImage: row?.coverImage ?? "",
    coverImageAlt: row?.coverImageAlt ?? "",
    focusKeywords: row?.focusKeywords ?? "",
    seoTitle: row?.seoTitle ?? "",
    seoDescription: row?.seoDescription ?? "",
    canonicalUrl: row?.canonicalUrl ?? "",
    noindex: row?.noindex ?? false,
    showToc: row?.showToc ?? type === "post",
    publishedAt: row?.publishedAt ? toLocalInput(row.publishedAt) : "",
    updatedAt: (row?.updatedAt ?? new Date()).toISOString(),
  };
  const noun = type === "page" ? "Page" : "Post";
  return (
    <>
      <PageHeader title={isNew ? `Add New ${noun}` : `Edit ${noun}`} action={isNew ? undefined : { href: `${base}/new`, label: `Add New ${noun}` }} />
      <Notices sp={sp} />
      {row && ["published", "updated"].includes(String(sp.message)) && (
        <p style={{ margin: "-8px 0 12px" }}><a href={`/${row.slug}`} target="_blank">View {noun.toLowerCase()} ↗</a></p>
      )}
      <PostEditor
        key={`${row?.id ?? "new"}-${row?.updatedAt.getTime() ?? 0}`}
        post={editorPost}
        categories={cats}
        popularTags={allTags.map((t) => t.name)}
        media={files}
        products={products}
        otherKeywords={others}
        siteUrl={SITE.url}
        min={min}
        block={block}
        canPublish={can(me, "publish_posts")}
        canUpload={can(me, "upload_files")}
        blobEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)}
        revisionCount={revs[0].n}
        autosave={a ? { title: a.title, content: a.content, excerpt: a.excerpt, focusKeywords: a.focusKeywords, seoTitle: a.seoTitle ?? "", seoDescription: a.seoDescription ?? "", createdAt: a.createdAt.toISOString() } : null}
      />
    </>
  );
}

function toLocalInput(d: Date) {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}
