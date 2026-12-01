import { and, asc, count, desc, eq, ilike, inArray, lt, ne, or, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { category, post, postTag, tag, user } from "@/db/schema";
import { can } from "@/lib/auth";
import { getSettings, seoPolicy } from "@/lib/settings";
import { bulkPosts, deletePosts, trashPost, untrashPosts } from "../_actions/posts";
import type { AdminUser } from "../_lib/guard";
import { BulkActions, CheckAll } from "./bulk";
import { Notices, PageHeader, Pagination, ScoreBadge, formatWpDate, one, type SP } from "./ui";

const PER_PAGE = 20;
const STATUS_LABEL: Record<string, string> = { publish: "Published", draft: "Draft", pending: "Pending", trash: "Trash" };

export async function PostsScreen({ type, sp, me }: { type: "post" | "page"; sp: SP; me: AdminUser }) {
  const base = type === "page" ? "/admin/pages" : "/admin/posts";
  const status = one(sp.post_status);
  const s = one(sp.s);
  const cat = one(sp.cat);
  const tagSlug = one(sp.tag);
  const seo = one(sp.seo);
  const mine = one(sp.author) === "me";
  const page = Math.max(1, Number(one(sp.paged)) || 1);
  const orderby = one(sp.orderby) || "date";
  const order = one(sp.order) === "asc" ? "asc" : "desc";
  const { min } = seoPolicy(await getSettings());
  const onlyOwn = !can(me, "edit_others_posts");

  const where: SQL[] = [eq(post.type, type)];
  where.push(status ? eq(post.status, status) : ne(post.status, "trash"));
  if (s) where.push(or(ilike(post.title, `%${s}%`), ilike(post.content, `%${s}%`))!);
  if (cat) where.push(eq(post.categorySlug, cat));
  if (tagSlug) where.push(inArray(post.id, db.select({ id: postTag.postId }).from(postTag).where(eq(postTag.tagSlug, tagSlug))));
  if (seo === "low") where.push(lt(sql`coalesce(${post.seoScore}, 0)`, min));
  if (mine || onlyOwn) where.push(eq(post.authorId, me.id));

  const sortCol = orderby === "title" ? post.title : orderby === "seo" ? post.seoScore : post.publishedAt;
  const sort = order === "asc" ? asc(sortCol) : desc(sortCol);

  const [rows, [{ total }], statusCounts, cats, tags] = await Promise.all([
    db
      .select({ p: post, author: user.name })
      .from(post)
      .leftJoin(user, eq(user.id, post.authorId))
      .where(and(...where))
      .orderBy(sort, desc(post.updatedAt))
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE),
    db.select({ total: count() }).from(post).where(and(...where)),
    db
      .select({ status: post.status, n: count() })
      .from(post)
      .where(and(eq(post.type, type), onlyOwn ? eq(post.authorId, me.id) : undefined))
      .groupBy(post.status),
    db.select().from(category).orderBy(category.name),
    db.select().from(tag).orderBy(tag.name),
  ]);
  const ids = rows.map((r) => r.p.id);
  const postTags = ids.length
    ? await db.select({ postId: postTag.postId, slug: tag.slug, name: tag.name }).from(postTag).innerJoin(tag, eq(tag.slug, postTag.tagSlug)).where(inArray(postTag.postId, ids))
    : [];
  const catName = Object.fromEntries(cats.map((c) => [c.slug, c.name]));
  const byStatus = Object.fromEntries(statusCounts.map((r) => [r.status, r.n]));
  const all = statusCounts.filter((r) => r.status !== "trash").reduce((a, r) => a + r.n, 0);

  const qs = (over: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const cur = { post_status: status, s, cat, tag: tagSlug, seo, orderby: one(sp.orderby), order: one(sp.order), paged: String(page), ...over };
    for (const [k, v] of Object.entries(cur)) if (v && !(k === "paged" && v === "1")) p.set(k, String(v));
    const q = p.toString();
    return q ? `${base}?${q}` : base;
  };
  const sortLink = (key: string, label: string) => {
    const active = orderby === key;
    const next = active && order === "desc" ? "asc" : "desc";
    return <Link href={qs({ orderby: key, order: next, paged: 1 })}>{label}{active ? (order === "asc" ? " ▲" : " ▼") : ""}</Link>;
  };
  const noun = type === "page" ? "Pages" : "Posts";
  const inTrash = status === "trash";
  const back = qs({});

  return (
    <>
      <PageHeader title={noun} action={{ href: `${base}/new`, label: `Add New ${type === "page" ? "Page" : "Post"}` }} />
      <Notices sp={sp} />
      <ul className="subsubsub">
        <li><Link href={base} className={!status && !mine ? "current" : ""}>All <span className="count">({all})</span></Link></li>
        {!onlyOwn && <li><Link href={`${base}?author=me`} className={mine ? "current" : ""}>Mine</Link></li>}
        {(["publish", "draft", "pending", "trash"] as const).filter((k) => byStatus[k]).map((k) => (
          <li key={k}><Link href={`${base}?post_status=${k}`} className={status === k ? "current" : ""}>{STATUS_LABEL[k]} <span className="count">({byStatus[k]})</span></Link></li>
        ))}
        {type === "post" && <li><Link href={`${base}?seo=low`} className={seo === "low" ? "current" : ""}>SEO below {min}</Link></li>}
      </ul>
      <form className="search-box" action={base}>
        {status && <input type="hidden" name="post_status" value={status} />}
        <input type="search" name="s" defaultValue={s} aria-label={`Search ${noun}`} />
        <button className="button">Search {noun}</button>
      </form>
      {/* Filter form lives outside the bulk form (forms can't nest); its fields point at it with form="…". */}
      <form id="filter-cat" action={base} hidden />
      <form action={bulkPosts}>
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="back" value={back} />
        <div className="tablenav top">
          <div className="actions">
            <BulkActions
              actions={inTrash
                ? [{ value: "untrash", label: "Restore" }, { value: "delete", label: "Delete permanently" }]
                : [
                    ...(type === "post" ? [{ value: "edit", label: "Edit" }] : []),
                    ...(can(me, "publish_posts") ? [{ value: "publish", label: "Publish" }] : []),
                    { value: "draft", label: "Switch to draft" },
                    { value: "trash", label: "Move to Trash" },
                  ]}
              categories={type === "post" ? cats.map((c) => ({ value: c.slug, label: c.name })) : undefined}
              tags={type === "post" ? tags.map((t) => ({ value: t.slug, label: t.name })) : undefined}
            />
          </div>
          {type === "post" && (
            <div className="actions">
              <FilterSelect name="cat" value={cat} label="All Categories" options={cats.map((c) => ({ value: c.slug, label: c.name }))} />
            </div>
          )}
          <Pagination total={total} page={page} perPage={PER_PAGE} href={(n) => qs({ paged: n })} />
        </div>
        <table className="wp-list-table">
          <thead>
            <tr>
              <td className="check-column"><CheckAll /></td>
              <th style={{ width: "34%" }}>{sortLink("title", "Title")}</th>
              <th className="hide-sm">Author</th>
              {type === "post" && <th className="hide-sm">Categories</th>}
              {type === "post" && <th className="hide-sm">Tags</th>}
              <th className="hide-sm">{sortLink("date", "Date")}</th>
              <th>{sortLink("seo", "SEO Details")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr className="no-items"><td colSpan={7}>No {noun.toLowerCase()} found.</td></tr>}
            {rows.map(({ p, author }) => {
              const kws = p.focusKeywords.split(",").map((k) => k.trim()).filter(Boolean);
              const tagsFor = postTags.filter((t) => t.postId === p.id);
              return (
                <tr key={p.id}>
                  <th className="check-column"><input type="checkbox" name="ids" value={p.id} aria-label={`Select ${p.title}`} /></th>
                  <td className="column-title">
                    <strong>
                      {inTrash ? p.title : <Link className="row-title" href={`${base}/${p.id}`}>{p.title}</Link>}
                      {p.status !== "publish" && !inTrash && <span className="post-state"> — {STATUS_LABEL[p.status]}</span>}
                    </strong>
                    <div className="row-actions">
                      {inTrash ? (
                        <>
                          <span><button formAction={untrashPosts.bind(null, [p.id])}>Restore</button></span>
                          <span className="delete"><button formAction={deletePosts.bind(null, [p.id])}>Delete Permanently</button></span>
                        </>
                      ) : (
                        <>
                          <span><Link href={`${base}/${p.id}`}>Edit</Link></span>
                          <span><Link href={`${base}/${p.id}/revisions`}>Revisions</Link></span>
                          <span className="trash"><button formAction={trashPost.bind(null, p.id)}>Trash</button></span>
                          {p.status === "publish" && <span><a href={`/${p.slug}`} target="_blank">View</a></span>}
                        </>
                      )}
                    </div>
                  </td>
                  <td className="hide-sm">{author ?? "—"}</td>
                  {type === "post" && <td className="hide-sm">{p.categorySlug ? <Link href={qs({ cat: p.categorySlug, paged: 1 })}>{catName[p.categorySlug] ?? p.categorySlug}</Link> : "Uncategorized"}</td>}
                  {type === "post" && (
                    <td className="hide-sm">
                      {tagsFor.length ? tagsFor.map((t, i) => <span key={t.slug}>{i > 0 && ", "}<Link href={qs({ tag: t.slug, paged: 1 })}>{t.name}</Link></span>) : "—"}
                    </td>
                  )}
                  <td className="hide-sm">
                    {p.status === "publish" ? "Published" : "Last Modified"}
                    <br />
                    {formatWpDate(p.status === "publish" ? p.publishedAt : p.updatedAt)}
                  </td>
                  <td>
                    <ScoreBadge score={p.seoScore} min={min} />
                    <div style={{ marginTop: 4, fontSize: 12 }}>
                      <b>Keyword:</b> {kws[0] ?? <span style={{ color: "#b32d2e" }}>Not set</span>}
                      {kws.length > 1 && <span style={{ color: "#646970" }}> +{kws.length - 1}</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </form>
    </>
  );
}

function FilterSelect({ name, value, label, options }: { name: string; value: string; label: string; options: { value: string; label: string }[] }) {
  return (
    <span style={{ display: "flex", gap: 4 }}>
      <select name={name} defaultValue={value} form={`filter-${name}`} aria-label={label}>
        <option value="">{label}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <button className="button" form={`filter-${name}`}>Filter</button>
    </span>
  );
}
