import { count, desc, eq, ilike, or } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { media, user } from "@/db/schema";
import { deleteMedia, updateMediaForm } from "../_actions/media";
import { Notices, PageHeader, Pagination, formatWpDate, one, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Media Library ‹ Admin" } };
const PER_PAGE = 60;
const fmtSize = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n ? `${Math.round(n / 1024)} KB` : "—");

export default async function MediaLibrary({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("upload_files");
  const sp = await searchParams;
  const s = one(sp.s);
  const page = Math.max(1, Number(one(sp.paged)) || 1);
  const itemId = Number(one(sp.item)) || null;
  const where = s ? or(ilike(media.filename, `%${s}%`), ilike(media.title, `%${s}%`), ilike(media.alt, `%${s}%`)) : undefined;
  const cols = { id: media.id, url: media.url, filename: media.filename, alt: media.alt, title: media.title, caption: media.caption, mimeType: media.mimeType, size: media.size, createdAt: media.createdAt };
  const [items, [{ total }], selected] = await Promise.all([
    db.select(cols).from(media).where(where).orderBy(desc(media.createdAt), desc(media.id)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    db.select({ total: count() }).from(media).where(where),
    itemId ? db.select({ ...cols, by: user.name }).from(media).leftJoin(user, eq(user.id, media.uploadedBy)).where(eq(media.id, itemId)) : Promise.resolve([]),
  ]);
  const sel = selected[0];
  const missingAlt = items.filter((m) => m.mimeType.startsWith("image/") && !m.alt).length;

  return (
    <>
      <PageHeader title="Media Library" action={{ href: "/admin/media/new", label: "Add New Media File" }} />
      <Notices sp={sp} />
      {sel && (
        <div className="attachment-details" style={{ marginBottom: 20 }}>
          <div>
            {sel.mimeType.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sel.url} alt={sel.alt} />
            ) : (
              <p><a href={sel.url} target="_blank">{sel.filename}</a></p>
            )}
            {sel.mimeType.startsWith("image/") && <p style={{ textAlign: "center" }}><Link className="button" href={`/admin/media/${sel.id}/edit`}>Edit Image (crop, rotate, flip, scale)</Link></p>}
          </div>
          <div className="attachment-info">
            <dl>
              <dt>Uploaded on:</dt><dd>{formatWpDate(sel.createdAt)}</dd>
              <dt>Uploaded by:</dt><dd>{sel.by ?? "—"}</dd>
              <dt>File name:</dt><dd>{sel.filename}</dd>
              <dt>File type:</dt><dd>{sel.mimeType}</dd>
              <dt>File size:</dt><dd>{fmtSize(sel.size)}</dd>
              <dt>File URL:</dt><dd><input type="text" readOnly value={sel.url} style={{ width: "100%" }} aria-label="File URL" /></dd>
            </dl>
            <form action={updateMediaForm.bind(null, sel.id)}>
              <p><label htmlFor="alt"><b>Alternative Text</b></label><br /><textarea id="alt" name="alt" rows={2} defaultValue={sel.alt} style={{ width: "100%" }} /></p>
              <p className="description">Describe the purpose of the image. Leave empty if it’s purely decorative.</p>
              <p><label htmlFor="mtitle"><b>Title</b></label><br /><input id="mtitle" name="title" type="text" defaultValue={sel.title} style={{ width: "100%" }} /></p>
              <p><label htmlFor="caption"><b>Caption</b></label><br /><textarea id="caption" name="caption" rows={2} defaultValue={sel.caption} style={{ width: "100%" }} /></p>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <button className="button-primary">Update</button>
                <button className="submitdelete" formAction={deleteMedia.bind(null, sel.id)}>Delete permanently</button>
                <Link href="/admin/media">Close</Link>
              </div>
            </form>
          </div>
        </div>
      )}
      <div className="tablenav top">
        <form className="actions" action="/admin/media">
          <input type="search" name="s" defaultValue={s} placeholder="Search media" aria-label="Search media" />
          <button className="button">Search</button>
        </form>
        {missingAlt > 0 && <span style={{ color: "#b32d2e" }}>{missingAlt} image(s) on this page have no alt text</span>}
        <Pagination total={total} page={page} perPage={PER_PAGE} href={(n) => `/admin/media?paged=${n}${s ? `&s=${encodeURIComponent(s)}` : ""}`} />
      </div>
      <div className="attachments">
        {items.map((m) => (
          <Link key={m.id} href={`/admin/media?item=${m.id}${page > 1 ? `&paged=${page}` : ""}`} className={`attachment${m.id === itemId ? " selected" : ""}`} title={m.filename}>
            {m.mimeType.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.url} alt={m.alt} loading="lazy" />
            ) : (
              <span className="filename" style={{ top: 0, display: "grid", placeItems: "center" }}>{m.filename}</span>
            )}
            {!m.alt && m.mimeType.startsWith("image/") && <span className="filename" style={{ color: "#b32d2e" }}>No alt text</span>}
          </Link>
        ))}
      </div>
      {items.length === 0 && <p>No media files found.</p>}
    </>
  );
}
