import Link from "next/link";
import { scoreTone } from "@/lib/seo/analyze";

const MESSAGES: Record<string, [string, "success" | "error" | "warning" | "info"]> = {
  published: ["Post published.", "success"],
  updated: ["Post updated.", "success"],
  draft: ["Draft saved.", "success"],
  pending: ["Submitted for review. An editor will publish it.", "success"],
  trashed: ["Moved to the Trash.", "success"],
  untrashed: ["Restored from the Trash.", "success"],
  deleted: ["Permanently deleted.", "success"],
  bulk_done: ["Bulk action applied.", "success"],
  restored: ["Revision restored.", "success"],
  draft_saved: ["Draft saved.", "success"],
  saved: ["Settings saved.", "success"],
  added: ["Item added.", "success"],
  removed: ["Item deleted.", "success"],
  uploaded: ["File uploaded.", "success"],
  created: ["New user created.", "success"],
  imported: ["Import finished.", "success"],
  rescored: ["SEO scores recalculated for every post.", "success"],
};

export function Notices({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const m = typeof sp.message === "string" ? sp.message : "";
  const score = sp.score;
  if (m === "seo_blocked")
    return <Notice type="error">Not published: the SEO score is <b>{score}/100</b>, below the minimum. It was saved as a draft. Fix the red checks in the Rank Math box below, then publish.</Notice>;
  if (m === "restored_draft")
    return <Notice type="warning">Revision restored. Its SEO score is {score}/100, below the minimum, so the post was switched to a draft.</Notice>;
  if (m === "publish_skipped")
    return <Notice type="warning">{sp.skipped} post(s) were not published because their SEO score is below the minimum.</Notice>;
  if (sp.denied) return <Notice type="error">Sorry, you are not allowed to access that page.</Notice>;
  if (typeof sp.error === "string") return <Notice type="error">{sp.error}</Notice>;
  const hit = MESSAGES[m];
  return hit ? <Notice type={hit[1]}>{hit[0]}{typeof sp.detail === "string" ? ` ${sp.detail}` : ""}</Notice> : null;
}

export function Notice({ type, children }: { type: "success" | "error" | "warning" | "info"; children: React.ReactNode }) {
  return <div className={`notice notice-${type}`} role={type === "error" ? "alert" : "status"}><p>{children}</p></div>;
}

export function ScoreBadge({ score, min = 80 }: { score: number | null | undefined; min?: number }) {
  const tone = scoreTone(score, min);
  return <span className={`rank-math-score ${tone}`} title="Rank Math SEO score">{score == null ? "N/A" : `${score} / 100`}</span>;
}

export function Pagination({ total, page, perPage, href }: { total: number; page: number; perPage: number; href: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  return (
    <div className="tablenav-pages">
      <span>{total} item{total === 1 ? "" : "s"}</span>
      {pages > 1 && (
        <>
          <Link className="button" aria-disabled={page <= 1} href={href(1)}>«</Link>
          <Link className="button" aria-disabled={page <= 1} href={href(Math.max(1, page - 1))}>‹</Link>
          <span>{page} of {pages}</span>
          <Link className="button" aria-disabled={page >= pages} href={href(Math.min(pages, page + 1))}>›</Link>
          <Link className="button" aria-disabled={page >= pages} href={href(pages)}>»</Link>
        </>
      )}
    </div>
  );
}

export function PageHeader({ title, action }: { title: string; action?: { href: string; label: string } }) {
  return (
    <>
      <h1 className="wp-heading-inline">{title}</h1>
      {action && <Link href={action.href} className="page-title-action">{action.label}</Link>}
      <hr className="wp-header-end" />
    </>
  );
}

export function formatWpDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  const x = new Date(d);
  const date = x.toLocaleDateString("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/-/g, "/");
  const time = x.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
  return `${date} at ${time}`;
}

export type SP = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
