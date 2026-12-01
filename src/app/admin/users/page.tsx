import { count, eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { post, user } from "@/db/schema";
import { ROLES, type Role } from "@/lib/auth";
import { deleteUser } from "../_actions/users";
import { Notices, PageHeader, one, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Users ‹ Admin" } };

export default async function Users({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await pageGuard("list_users");
  const sp = await searchParams;
  const role = one(sp.role);
  const s = one(sp.s);
  const all = await db.select().from(user).orderBy(user.name);
  const postCounts = await db.select({ id: post.authorId, n: count() }).from(post).where(eq(post.type, "post")).groupBy(post.authorId);
  const nPosts = Object.fromEntries(postCounts.map((c) => [c.id, c.n]));
  const rows = all.filter((u) => (!role || u.role === role) && (!s || `${u.name} ${u.email}`.toLowerCase().includes(s.toLowerCase())));
  return (
    <>
      <PageHeader title="Users" action={{ href: "/admin/users/new", label: "Add New User" }} />
      <Notices sp={sp} />
      <ul className="subsubsub">
        <li><Link href="/admin/users" className={!role ? "current" : ""}>All <span className="count">({all.length})</span></Link></li>
        {(Object.keys(ROLES) as Role[]).map((r) => {
          const n = all.filter((u) => u.role === r).length;
          return n ? <li key={r}><Link href={`/admin/users?role=${r}`} className={role === r ? "current" : ""}>{ROLES[r]} <span className="count">({n})</span></Link></li> : null;
        })}
      </ul>
      <form className="search-box" action="/admin/users"><input type="search" name="s" defaultValue={s} aria-label="Search Users" /><button className="button">Search Users</button></form>
      <div className="clear" />
      <form>
        <table className="wp-list-table" style={{ marginTop: 12 }}>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th style={{ width: 70 }}>Posts</th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="column-primary">
                  <strong><Link href={u.id === me.id ? "/admin/profile" : `/admin/users/${u.id}`}>{u.name}</Link>{u.id === me.id && <span className="post-state"> — You</span>}</strong>
                  <div className="row-actions">
                    <span><Link href={u.id === me.id ? "/admin/profile" : `/admin/users/${u.id}`}>Edit</Link></span>
                    {u.id !== me.id && <span className="delete"><button formAction={deleteUser.bind(null, u.id)}>Delete</button></span>}
                  </div>
                </td>
                <td><a href={`mailto:${u.email}`}>{u.email}</a></td>
                <td>{ROLES[u.role as Role] ?? u.role}</td>
                <td><Link href={`/admin/posts?author=${u.id === me.id ? "me" : ""}`}>{nPosts[u.id] ?? 0}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
      <p className="description" style={{ marginTop: 12 }}>Deleting a user moves their posts to you.</p>
    </>
  );
}
