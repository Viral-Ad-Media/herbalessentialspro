import { count, eq, ilike, or } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { category, post, postTag, tag } from "@/db/schema";
import { addTerm, deleteTerm, deleteTerms, updateTerm } from "../_actions/taxonomy";
import { CheckAll } from "./bulk";
import { Notices, PageHeader, one, type SP } from "./ui";

export async function TaxonomyScreen({ kind, sp }: { kind: "category" | "tag"; sp: SP }) {
  const t = kind === "category" ? category : tag;
  const plural = kind === "category" ? "Categories" : "Tags";
  const single = kind === "category" ? "Category" : "Tag";
  const base = kind === "category" ? "/admin/categories" : "/admin/tags";
  const s = one(sp.s);
  const editing = one(sp.edit);
  const terms = await db.select().from(t).where(s ? or(ilike(t.name, `%${s}%`), ilike(t.slug, `%${s}%`)) : undefined).orderBy(t.name);
  const counts = kind === "category"
    ? await db.select({ slug: post.categorySlug, n: count() }).from(post).where(eq(post.type, "post")).groupBy(post.categorySlug)
    : await db.select({ slug: postTag.tagSlug, n: count() }).from(postTag).groupBy(postTag.tagSlug);
  const countOf = Object.fromEntries(counts.map((c) => [c.slug, c.n]));
  const current = editing ? terms.find((x) => x.slug === editing) ?? (await db.select().from(t).where(eq(t.slug, editing)))[0] : null;

  if (current) {
    return (
      <>
        <PageHeader title={`Edit ${single}`} />
        <Notices sp={sp} />
        <form action={updateTerm.bind(null, kind, current.slug)}>
          <table className="form-table"><tbody>
            <tr><th><label htmlFor="name">Name</label></th><td><input id="name" name="name" type="text" defaultValue={current.name} className="regular-text" required /><p className="description">The name is how it appears on your site.</p></td></tr>
            <tr><th><label htmlFor="slug">Slug</label></th><td><input id="slug" name="slug" type="text" defaultValue={current.slug} className="regular-text" /><p className="description">The “slug” is the URL-friendly version of the name. Changing it keeps every post attached.</p></td></tr>
            <tr><th><label htmlFor="description">Description</label></th><td><textarea id="description" name="description" rows={5} defaultValue={current.description ?? ""} className="large-text" /><p className="description">Shown on the {single.toLowerCase()} archive page and used as its meta description.</p></td></tr>
          </tbody></table>
          <div className="submit" style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <button className="button-primary">Update</button>
            <button className="submitdelete" formAction={deleteTerm.bind(null, kind, current.slug)}>Delete</button>
            <Link href={base}>Back to {plural}</Link>
          </div>
        </form>
      </>
    );
  }

  return (
    <>
      <PageHeader title={plural} />
      <Notices sp={sp} />
      <form className="search-box" action={base}>
        <input type="search" name="s" defaultValue={s} aria-label={`Search ${plural}`} />
        <button className="button">Search {plural}</button>
      </form>
      <div className="clear" />
      <div className="col-wrap-grid">
        <div className="col-wrap">
          <h2>Add New {single}</h2>
          <form action={addTerm.bind(null, kind)}>
            <div className="form-field"><label htmlFor="tag-name">Name</label><input id="tag-name" name="name" type="text" required /><p>The name is how it appears on your site.</p></div>
            <div className="form-field"><label htmlFor="tag-slug">Slug</label><input id="tag-slug" name="slug" type="text" /><p>The “slug” is the URL-friendly version of the name. It is usually all lowercase and contains only letters, numbers, and hyphens.</p></div>
            <div className="form-field"><label htmlFor="tag-description">Description</label><textarea id="tag-description" name="description" rows={5} /><p>The description is not prominent by default; however, some themes may show it.</p></div>
            <button className="button-primary">Add New {single}</button>
          </form>
        </div>
        <div className="col-wrap">
          <form action={deleteTerms.bind(null, kind)}>
            <div className="tablenav top">
              <div className="actions">
                <select name="action" defaultValue="" aria-label="Bulk actions"><option value="">Bulk actions</option><option value="delete">Delete</option></select>
                <button className="button">Apply</button>
              </div>
              <span className="tablenav-pages">{terms.length} items</span>
            </div>
            <table className="wp-list-table">
              <thead><tr><td className="check-column"><CheckAll /></td><th>Name</th><th className="hide-sm">Description</th><th>Slug</th><th style={{ width: 70 }}>Count</th></tr></thead>
              <tbody>
                {terms.length === 0 && <tr className="no-items"><td colSpan={5}>No {plural.toLowerCase()} found.</td></tr>}
                {terms.map((x) => (
                  <tr key={x.slug}>
                    <th className="check-column"><input type="checkbox" name="ids" value={x.slug} aria-label={`Select ${x.name}`} /></th>
                    <td className="column-primary">
                      <strong><Link href={`${base}?edit=${x.slug}`}>{x.name}</Link></strong>
                      <div className="row-actions">
                        <span><Link href={`${base}?edit=${x.slug}`}>Edit</Link></span>
                        <span className="delete"><button formAction={deleteTerm.bind(null, kind, x.slug)}>Delete</button></span>
                        <span><a href={`/${kind}/${x.slug}`} target="_blank">View</a></span>
                      </div>
                    </td>
                    <td className="hide-sm">{x.description || "—"}</td>
                    <td>{x.slug}</td>
                    <td><Link href={`/admin/posts?${kind === "category" ? "cat" : "tag"}=${x.slug}`}>{countOf[x.slug] ?? 0}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </form>
          {kind === "category" && <p className="description" style={{ marginTop: 12 }}>Deleting a category doesn’t delete its posts. They become Uncategorized.</p>}
        </div>
      </div>
    </>
  );
}
