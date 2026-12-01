import { and, eq, ne } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { post } from "@/db/schema";
import { can } from "@/lib/auth";
import { scorePost, splitKeywords } from "@/lib/seo/score";
import { getSettings, seoPolicy } from "@/lib/settings";
import { rescore } from "../_actions/settings";
import { Notices, PageHeader, ScoreBadge, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "SEO Analyzer ‹ Admin" } };

export default async function SeoAnalyzer({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await pageGuard("edit_posts");
  const { min, block } = seoPolicy(await getSettings());
  const rows = await db.select().from(post).where(and(eq(post.type, "post"), ne(post.status, "trash"))).orderBy(post.seoScore);
  const others = rows.map((r) => ({ id: r.id, k: splitKeywords(r.focusKeywords)[0] }));
  const results = await Promise.all(rows.map(async (r) => ({ r, res: await scorePost(db, r, others.filter((o) => o.id !== r.id && o.k).map((o) => o.k!)) })));
  const passing = results.filter((x) => x.res.score >= min).length;
  return (
    <>
      <PageHeader title="Rank Math SEO Analyzer" />
      <Notices sp={await searchParams} />
      <div className="postbox">
        <div className="inside" style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
          <div><b style={{ fontSize: 28 }}>{passing}/{rows.length}</b><br />posts at {min}+</div>
          <div style={{ flex: 1, minWidth: 240 }}>
            Publishing below {min} is <b>{block ? "blocked" : "allowed with a warning"}</b>.{" "}
            {can(me, "manage_options") && <Link href="/admin/seo/settings">Change</Link>}
          </div>
          {can(me, "edit_others_posts") && <form action={rescore}><button className="button">Recalculate all scores</button></form>}
        </div>
      </div>
      <table className="wp-list-table">
        <thead><tr><th>Post</th><th>Focus keyword</th><th style={{ width: 110 }}>Score</th><th className="hide-sm">Top issues</th></tr></thead>
        <tbody>
          {results.map(({ r, res }) => (
            <tr key={r.id}>
              <td className="column-primary"><strong><Link href={`/admin/posts/${r.id}`}>{r.title}</Link></strong>{r.status !== "publish" && <span className="post-state"> — {r.status}</span>}</td>
              <td>{splitKeywords(r.focusKeywords).join(", ") || <span style={{ color: "#b32d2e" }}>Not set</span>}</td>
              <td><ScoreBadge score={res.score} min={min} /></td>
              <td className="hide-sm">{res.checks.filter((c) => c.status !== "pass").sort((a, b) => b.weight - b.points - (a.weight - a.points)).slice(0, 3).map((c) => c.label).join(" · ") || "None"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
