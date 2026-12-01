import { and, avg, count, desc, eq, ne, sql } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { category, media, post, product, tag } from "@/db/schema";
import { can } from "@/lib/auth";
import { getSettings, seoPolicy } from "@/lib/settings";
import { quickDraft } from "./_actions/posts";
import { Icon } from "./_components/icons";
import { Notices, ScoreBadge, formatWpDate, type SP } from "./_components/ui";
import { pageGuard } from "./_lib/guard";

export default async function Dashboard({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await pageGuard("read");
  const sp = await searchParams;
  const { min, block } = seoPolicy(await getSettings());
  const live = and(eq(post.type, "post"), ne(post.status, "trash"));
  const [[counts], [cats], [tags], [files], [prods], recent, drafts, [seo], low] = await Promise.all([
    db.select({
      posts: sql<number>`count(*) filter (where ${post.type} = 'post' and ${post.status} = 'publish')`.mapWith(Number),
      pages: sql<number>`count(*) filter (where ${post.type} = 'page' and ${post.status} = 'publish')`.mapWith(Number),
      drafts: sql<number>`count(*) filter (where ${post.status} = 'draft')`.mapWith(Number),
      pending: sql<number>`count(*) filter (where ${post.status} = 'pending')`.mapWith(Number),
    }).from(post),
    db.select({ n: count() }).from(category),
    db.select({ n: count() }).from(tag),
    db.select({ n: count() }).from(media),
    db.select({ n: count() }).from(product),
    db.select().from(post).where(and(eq(post.type, "post"), eq(post.status, "publish"))).orderBy(desc(post.publishedAt)).limit(5),
    db.select().from(post).where(and(eq(post.authorId, me.id), eq(post.status, "draft"))).orderBy(desc(post.updatedAt)).limit(4),
    db.select({
      avg: avg(post.seoScore).mapWith(Number),
      good: sql<number>`count(*) filter (where ${post.seoScore} >= ${min})`.mapWith(Number),
      ok: sql<number>`count(*) filter (where ${post.seoScore} >= 50 and ${post.seoScore} < ${min})`.mapWith(Number),
      bad: sql<number>`count(*) filter (where coalesce(${post.seoScore}, 0) < 50)`.mapWith(Number),
    }).from(post).where(live),
    db.select().from(post).where(and(live, sql`coalesce(${post.seoScore}, 0) < ${min}`)).orderBy(post.seoScore).limit(6),
  ]);
  const total = seo.good + seo.ok + seo.bad;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  return (
    <>
      <h1 className="wp-heading-inline">Dashboard</h1>
      <hr className="wp-header-end" />
      <Notices sp={sp} />
      <div className="welcome-panel">
        <div className="welcome-panel-content">
          <h2>Welcome to your dashboard!</h2>
          <p>Write, optimise and publish. Every post needs a Rank Math score of {min}+{block ? " before it goes live" : ""}.</p>
        </div>
        <div className="welcome-panel-columns">
          <div>
            <h3>Author rich content</h3>
            <Link href="/admin/posts/new">Write your first blog post</Link>
            {can(me, "edit_pages") && <Link href="/admin/pages/new">Add an About or Contact page</Link>}
            <Link href="/" target="_blank">View your site</Link>
          </div>
          <div>
            <h3>Earn from your content</h3>
            {can(me, "manage_products") && <Link href="/admin/products/new">Add an affiliate product</Link>}
            <Link href="/admin/seo">Check SEO scores</Link>
            {can(me, "manage_redirects") && <Link href="/admin/redirects">Manage redirects</Link>}
          </div>
          <div>
            <h3>Customise your site</h3>
            {can(me, "edit_theme_options") && <Link href="/admin/menus">Manage menus</Link>}
            {can(me, "edit_theme_options") && <Link href="/admin/widgets">Edit footer widgets</Link>}
            {can(me, "manage_options") && <Link href="/admin/settings">Site title and tagline</Link>}
          </div>
        </div>
      </div>

      <div className="dashboard-widgets">
        <div>
          <div className="postbox at-a-glance">
            <div className="postbox-header"><h2 className="hndle">At a Glance</h2></div>
            <div className="inside">
              <ul>
                <li><Link href="/admin/posts"><Icon name="posts" />{counts.posts} Posts</Link></li>
                <li><Link href="/admin/pages"><Icon name="pages" />{counts.pages} Pages</Link></li>
                <li><Link href="/admin/categories"><Icon name="tag" />{cats.n} Categories</Link></li>
                <li><Link href="/admin/tags"><Icon name="tag" />{tags.n} Tags</Link></li>
                <li><Link href="/admin/media"><Icon name="media" />{files.n} Media items</Link></li>
                <li><Link href="/admin/products"><Icon name="tag" />{prods.n} Affiliate products</Link></li>
                <li><Link href="/admin/posts?post_status=draft"><Icon name="pages" />{counts.drafts} Drafts</Link></li>
                <li><Link href="/admin/posts?post_status=pending"><Icon name="comments" />{counts.pending} Pending review</Link></li>
              </ul>
            </div>
          </div>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Activity</h2></div>
            <div className="inside">
              <div className="activity-block">
                <h3>Recently Published</h3>
                <ul>
                  {recent.map((p) => (
                    <li key={p.id}><span>{formatWpDate(p.publishedAt)}</span><Link href={`/admin/posts/${p.id}`}>{p.title}</Link></li>
                  ))}
                  {recent.length === 0 && <li>Nothing published yet.</li>}
                </ul>
              </div>
            </div>
          </div>
        </div>
        <div>
          {can(me, "edit_posts") && (
            <div className="postbox">
              <div className="postbox-header"><h2 className="hndle">Quick Draft</h2></div>
              <div className="inside">
                <form action={quickDraft}>
                  <p><label htmlFor="qd-title" style={{ display: "block", marginBottom: 4 }}>Title</label><input id="qd-title" name="title" type="text" style={{ width: "100%" }} /></p>
                  <p><label htmlFor="qd-content" style={{ display: "block", marginBottom: 4 }}>Content</label><textarea id="qd-content" name="content" rows={3} placeholder="What's on your mind?" style={{ width: "100%" }} /></p>
                  <button className="button-primary">Save Draft</button>
                </form>
                {drafts.length > 0 && (
                  <div className="activity-block" style={{ marginTop: 16, borderTop: "1px solid #f0f0f1", paddingTop: 8 }}>
                    <h3>Your Recent Drafts</h3>
                    <ul>{drafts.map((d) => <li key={d.id}><span>{formatWpDate(d.updatedAt)}</span><Link href={`/admin/posts/${d.id}`}>{d.title}</Link></li>)}</ul>
                  </div>
                )}
              </div>
            </div>
          )}
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Rank Math Overview</h2></div>
            <div className="inside">
              <div className="rm-gauge">
                <div className="ring" style={{ background: `conic-gradient(#10ac84 0 ${pct(seo.good)}%, #ff9f43 0 ${pct(seo.good) + pct(seo.ok)}%, #ee5353 0 100%)` }}>
                  <span style={{ background: "#fff", borderRadius: "50%", width: 48, height: 48, display: "grid", placeItems: "center", fontSize: 15 }}>{Math.round(seo.avg || 0)}</span>
                </div>
                <div>
                  <b>Average SEO score</b> across {total} posts<br />
                  <span style={{ color: "#10ac84" }}>● {seo.good} good ({min}+)</span>{" · "}
                  <span style={{ color: "#ff9f43" }}>● {seo.ok} fair</span>{" · "}
                  <span style={{ color: "#ee5353" }}>● {seo.bad} poor</span>
                </div>
              </div>
              {low.length > 0 ? (
                <>
                  <p style={{ margin: "8px 0 4px" }}><b>Needs work</b></p>
                  <table className="wp-list-table"><tbody>
                    {low.map((p) => (
                      <tr key={p.id}><td><Link href={`/admin/posts/${p.id}`}>{p.title}</Link></td><td style={{ width: 90 }}><ScoreBadge score={p.seoScore} min={min} /></td></tr>
                    ))}
                  </tbody></table>
                </>
              ) : (
                <p>Every post scores {min} or higher. 🎉</p>
              )}
              <p><Link href="/admin/seo">Open the SEO Analyzer →</Link></p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
