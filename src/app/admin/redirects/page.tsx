import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { redirect } from "@/db/schema";
import { deleteRedirect, deleteRedirects, saveRedirect } from "../_actions/redirects";
import { CheckAll } from "../_components/bulk";
import { Notices, PageHeader, formatWpDate, one, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Redirections ‹ Admin" } };
const TYPES: Record<number, string> = { 301: "301 Permanent Move", 302: "302 Temporary Move", 307: "307 Temporary Redirect", 410: "410 Content Deleted" };

export default async function Redirects({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("manage_redirects");
  const sp = await searchParams;
  const editId = Number(one(sp.edit)) || null;
  const rows = await db.select().from(redirect).orderBy(desc(redirect.createdAt));
  const [editing] = editId ? await db.select().from(redirect).where(eq(redirect.id, editId)) : [];
  return (
    <>
      <PageHeader title="Redirections" />
      <Notices sp={sp} />
      <div className="postbox">
        <div className="postbox-header"><h2 className="hndle">{editing ? "Edit redirect" : "Add New"}</h2></div>
        <div className="inside">
          <form action={saveRedirect.bind(null, editing?.id ?? null)}>
            <table className="form-table" style={{ marginTop: 0 }}><tbody>
              <tr><th><label htmlFor="source">Source URL</label></th><td><input id="source" name="source" type="text" className="regular-text" defaultValue={editing?.source} placeholder="/old-post-slug" required /><p className="description">The old path. Query strings and trailing slashes are ignored.</p></td></tr>
              <tr><th><label htmlFor="destination">Destination URL</label></th><td><input id="destination" name="destination" type="text" className="regular-text" defaultValue={editing?.destination} placeholder="/new-post-slug or https://…" /></td></tr>
              <tr><th><label htmlFor="status">Redirection Type</label></th><td>
                <select id="status" name="status" defaultValue={editing?.status ?? 301}>
                  {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </td></tr>
            </tbody></table>
            <p style={{ display: "flex", gap: 12 }}>
              <button className="button-primary">{editing ? "Update Redirection" : "Add Redirection"}</button>
              {editing && <Link className="button" href="/admin/redirects">Cancel</Link>}
            </p>
          </form>
        </div>
      </div>
      <form action={deleteRedirects}>
        <div className="tablenav top">
          <div className="actions">
            <select name="action" defaultValue="" aria-label="Bulk actions"><option value="">Bulk actions</option><option value="delete">Delete</option></select>
            <button className="button">Apply</button>
          </div>
          <span className="tablenav-pages">{rows.length} items</span>
        </div>
        <table className="wp-list-table">
          <thead><tr><td className="check-column"><CheckAll /></td><th>From</th><th>To</th><th>Type</th><th style={{ width: 60 }}>Hits</th><th className="hide-sm">Created</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr className="no-items"><td colSpan={6}>No redirections yet. Changing a published post&apos;s URL adds one automatically.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <th className="check-column"><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.source}`} /></th>
                <td className="column-primary">
                  <strong><Link href={`/admin/redirects?edit=${r.id}`}>{r.source}</Link></strong>
                  <div className="row-actions">
                    <span><Link href={`/admin/redirects?edit=${r.id}`}>Edit</Link></span>
                    <span className="delete"><button formAction={deleteRedirect.bind(null, r.id)}>Delete</button></span>
                  </div>
                </td>
                <td>{r.status === 410 ? "—" : r.destination}</td>
                <td>{TYPES[r.status] ?? r.status}</td>
                <td>{r.hits}</td>
                <td className="hide-sm">{formatWpDate(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </>
  );
}
