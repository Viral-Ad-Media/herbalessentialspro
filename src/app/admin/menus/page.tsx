import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { category, menuItem, post } from "@/db/schema";
import { getMenu } from "@/lib/nav";
import { addMenuItems, deleteMenuItem, moveMenuItem, updateMenuItem } from "../_actions/appearance";
import { Notices, PageHeader, one, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Menus ‹ Admin" } };

export default async function Menus({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("edit_theme_options");
  const sp = await searchParams;
  const location = one(sp.menu) === "footer" ? "footer" : "header";
  const [saved, pages, posts, cats] = await Promise.all([
    db.select().from(menuItem).where(eq(menuItem.location, location)).orderBy(asc(menuItem.position)),
    db.select({ title: post.title, slug: post.slug }).from(post).where(and(eq(post.type, "page"), eq(post.status, "publish"))),
    db.select({ title: post.title, slug: post.slug }).from(post).where(and(eq(post.type, "post"), eq(post.status, "publish"))).orderBy(post.title),
    db.select().from(category).orderBy(category.name),
  ]);
  const [any] = await db.select({ id: menuItem.id }).from(menuItem).limit(1);
  const defaults = any ? [] : await getMenu(location);
  const pick = (label: string, url: string) => (
    <label key={url} style={{ display: "block", margin: "4px 0" }}><input type="checkbox" name="pick" value={`${label}|${url}`} /> {label}</label>
  );
  return (
    <>
      <PageHeader title="Menus" />
      <Notices sp={sp} />
      <p>
        Select a menu to edit:{" "}
        <Link className={location === "header" ? "button-primary" : "button"} href="/admin/menus?menu=header">Primary (header)</Link>{" "}
        <Link className={location === "footer" ? "button-primary" : "button"} href="/admin/menus?menu=footer">Footer (Explore links)</Link>
      </p>
      <div className="col-wrap-grid" style={{ gridTemplateColumns: "300px 1fr" }}>
        <form action={addMenuItems.bind(null, location)}>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Add menu items</h2></div>
            <div className="inside">
              <details open><summary><b>Pages</b></summary>{pick("Home", "/")}{pick("Blog", "/blog")}{pick("About", "/about")}{pages.map((p) => pick(p.title, `/${p.slug}`))}</details>
              <details><summary><b>Posts</b></summary><div style={{ maxHeight: 200, overflow: "auto" }}>{posts.map((p) => pick(p.title, `/${p.slug}`))}</div></details>
              <details><summary><b>Categories</b></summary>{cats.map((c) => pick(c.name, `/category/${c.slug}`))}</details>
              <details><summary><b>Custom Links</b></summary>
                <p><label>URL<br /><input name="url" type="text" placeholder="https://" style={{ width: "100%" }} /></label></p>
                <p><label>Link Text<br /><input name="label" type="text" style={{ width: "100%" }} /></label></p>
                <label><input type="checkbox" name="newTab" /> Open in new tab</label>
              </details>
              <p><button className="button">Add to Menu</button></p>
            </div>
          </div>
        </form>
        <div className="postbox">
          <div className="postbox-header"><h2 className="hndle">Menu structure: {location === "header" ? "Primary" : "Footer"}</h2></div>
          <div className="inside">
            {defaults.length > 0 && <div className="notice notice-info"><p>These are the built-in links. Adding or editing anything saves them as your menu.</p></div>}
            {defaults.map((d) => <div key={d.url} className="postbox" style={{ padding: "8px 12px", marginBottom: 8, minWidth: 0 }}><b>{d.label}</b> <span style={{ color: "#646970" }}>{d.url}</span></div>)}
            {saved.length === 0 && defaults.length === 0 && <p>This menu is empty. Add items from the left.</p>}
            {saved.map((m, i) => (
              <form key={m.id} action={updateMenuItem.bind(null, m.id)} className="postbox" style={{ padding: "8px 12px", marginBottom: 8, minWidth: 0 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <input name="label" defaultValue={m.label} aria-label="Navigation label" style={{ flex: "1 1 160px" }} />
                  <input name="url" defaultValue={m.url} aria-label="URL" style={{ flex: "2 1 220px" }} />
                  <label><input type="checkbox" name="newTab" defaultChecked={m.newTab} /> New tab</label>
                  <button className="button button-small">Save</button>
                  <button className="button button-small" formAction={moveMenuItem.bind(null, m.id, -1)} disabled={i === 0} aria-label="Move up">↑</button>
                  <button className="button button-small" formAction={moveMenuItem.bind(null, m.id, 1)} disabled={i === saved.length - 1} aria-label="Move down">↓</button>
                  <button className="submitdelete" formAction={deleteMenuItem.bind(null, m.id)}>Remove</button>
                </div>
              </form>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
