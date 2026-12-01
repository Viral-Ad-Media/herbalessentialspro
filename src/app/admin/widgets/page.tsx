import { asc } from "drizzle-orm";
import { db } from "@/db";
import { widget } from "@/db/schema";
import { DEFAULT_WIDGETS } from "@/lib/nav";
import { addWidget, deleteWidget, moveWidget, updateWidget } from "../_actions/appearance";
import { Notices, PageHeader, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Widgets ‹ Admin" } };
const TYPES: Record<string, { label: string; help: string }> = {
  text: { label: "Text", help: "Plain text. Leave a blank line between paragraphs." },
  menu: { label: "Navigation Menu", help: "Which menu to show: header or footer." },
  recent_posts: { label: "Recent Posts", help: "How many posts to show (1–10)." },
  categories: { label: "Categories", help: "Lists every category. No settings." },
};

export default async function Widgets({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("edit_theme_options");
  const saved = await db.select().from(widget).orderBy(asc(widget.position));
  const usingDefaults = saved.length === 0;
  return (
    <>
      <PageHeader title="Widgets" />
      <Notices sp={await searchParams} />
      <p>The footer shows these widgets in columns, in this order.</p>
      <div className="col-wrap-grid" style={{ gridTemplateColumns: "300px 1fr" }}>
        <form action={addWidget} className="postbox">
          <div className="postbox-header"><h2 className="hndle">Add a widget</h2></div>
          <div className="inside">
            <p><label>Type<br /><select name="type" defaultValue="text">{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label></p>
            <p><label>Title<br /><input name="title" type="text" style={{ width: "100%" }} /></label></p>
            <p><label>Content / setting<br /><textarea name="content" rows={4} style={{ width: "100%" }} /></label></p>
            <p className="description">{Object.values(TYPES).map((t) => `${t.label}: ${t.help}`).join(" ")}</p>
            <button className="button-primary">Add Widget</button>
          </div>
        </form>
        <div>
          <h2 style={{ marginTop: 0 }}>Footer</h2>
          {usingDefaults && <div className="notice notice-info"><p>These are the built-in widgets. Adding a widget saves them so you can edit each one.</p></div>}
          {usingDefaults && DEFAULT_WIDGETS.map((w, i) => (
            <div key={i} className="postbox"><div className="postbox-header"><h2 className="hndle">{TYPES[w.type].label}{w.title ? `: ${w.title}` : ""}</h2></div><div className="inside">{w.content}</div></div>
          ))}
          {saved.map((w, i) => (
            <form key={w.id} action={updateWidget.bind(null, w.id)} className="postbox">
              <div className="postbox-header"><h2 className="hndle">{TYPES[w.type]?.label ?? w.type}{w.title ? `: ${w.title}` : ""}</h2></div>
              <div className="inside">
                <p><label>Title<br /><input name="title" defaultValue={w.title} style={{ width: "100%" }} /></label></p>
                {w.type !== "categories" && <p><label>{TYPES[w.type]?.help}<br /><textarea name="content" rows={w.type === "text" ? 4 : 1} defaultValue={w.content} style={{ width: "100%" }} /></label></p>}
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <button className="button-primary button-small">Save</button>
                  <button className="button button-small" formAction={moveWidget.bind(null, w.id, -1)} disabled={i === 0}>↑ Move up</button>
                  <button className="button button-small" formAction={moveWidget.bind(null, w.id, 1)} disabled={i === saved.length - 1}>↓ Move down</button>
                  <button className="submitdelete" formAction={deleteWidget.bind(null, w.id)}>Delete</button>
                </div>
              </div>
            </form>
          ))}
        </div>
      </div>
    </>
  );
}
