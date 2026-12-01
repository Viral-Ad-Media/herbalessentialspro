import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { post, revision, user } from "@/db/schema";
import { restoreRevision } from "../_actions/posts";
import { formatWpDate, one, type SP } from "./ui";

/** Line diff (longest common subsequence), good enough for article-sized text. */
function diffLines(a: string, b: string) {
  const x = a.split("\n"), y = b.split("\n");
  const m = x.length, n = y.length;
  if (m * n > 4_000_000) return [{ t: "same" as const, s: "(Too large to compare)" }];
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: { t: "same" | "del" | "add"; s: string }[] = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (x[i] === y[j]) { out.push({ t: "same", s: x[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: "del", s: x[i++] });
    else out.push({ t: "add", s: y[j++] });
  }
  while (i < m) out.push({ t: "del", s: x[i++] });
  while (j < n) out.push({ t: "add", s: y[j++] });
  return out;
}

export async function RevisionsScreen({ type, id, sp }: { type: "post" | "page"; id: string; sp: SP }) {
  const n = Number(id);
  const [p] = Number.isInteger(n) ? await db.select().from(post).where(and(eq(post.id, n), eq(post.type, type))) : [];
  if (!p) notFound();
  const revs = await db
    .select({ r: revision, author: user.name })
    .from(revision)
    .leftJoin(user, eq(user.id, revision.authorId))
    .where(eq(revision.postId, p.id))
    .orderBy(desc(revision.createdAt))
    .limit(100);
  const selId = Number(one(sp.rev)) || revs[1]?.r.id || revs[0]?.r.id;
  const sel = revs.find((x) => x.r.id === selId);
  const base = `/admin/${type === "page" ? "pages" : "posts"}/${p.id}`;
  const diff = sel ? diffLines(`# ${sel.r.title}\n\n${sel.r.content}`, `# ${p.title}\n\n${p.content}`) : [];

  return (
    <>
      <h1 className="wp-heading-inline">Compare Revisions of “<Link href={base}>{p.title}</Link>”</h1>
      <p><Link href={base}>← Go to editor</Link></p>
      <hr className="wp-header-end" />
      {revs.length === 0 ? (
        <div className="notice notice-info"><p>No revisions yet. One is saved every time you save or publish.</p></div>
      ) : (
        <div className="post-body" style={{ gridTemplateColumns: "280px minmax(0,1fr)" }}>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Revisions</h2></div>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: "70vh", overflow: "auto" }}>
              {revs.map(({ r, author }) => (
                <li key={r.id} style={{ borderBottom: "1px solid #f0f0f1", background: r.id === selId ? "#f0f6fc" : undefined }}>
                  <Link href={`?rev=${r.id}`} style={{ display: "block", padding: "8px 12px", textDecoration: "none" }}>
                    <b>{author ?? "Unknown"}</b>{r.autosave && <span style={{ color: "#b32d2e" }}> (Autosave)</span>}
                    <br /><span style={{ color: "#646970" }}>{formatWpDate(r.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            {sel && (
              <div className="postbox">
                <div className="postbox-header">
                  <h2 className="hndle">{formatWpDate(sel.r.createdAt)} (left) compared with the current version (right)</h2>
                  <form action={restoreRevision.bind(null, sel.r.id)} style={{ padding: 8 }}>
                    <button className="button-primary">Restore This Revision</button>
                  </form>
                </div>
                <div className="inside" style={{ fontFamily: "Consolas, Monaco, monospace", fontSize: 13, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                  {diff.map((d, i) => (
                    <div key={i} style={{ background: d.t === "add" ? "#e6ffec" : d.t === "del" ? "#ffebe9" : undefined, padding: "1px 6px" }}>
                      <span style={{ color: "#646970", userSelect: "none" }}>{d.t === "add" ? "+ " : d.t === "del" ? "− " : "  "}</span>{d.s || " "}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
