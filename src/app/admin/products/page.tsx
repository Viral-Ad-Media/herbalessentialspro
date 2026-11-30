import { desc } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { post, product } from "@/db/schema";
import { deleteProduct } from "../_actions/products";
import { Notices, PageHeader, formatWpDate, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Affiliate Products ‹ Admin" } };

export default async function Products({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("manage_products");
  const [items, posts] = await Promise.all([
    db.select().from(product).orderBy(desc(product.updatedAt)),
    db.select({ id: post.id, title: post.title, content: post.content }).from(post),
  ]);
  const usedIn = (id: number) => posts.filter((p) => new RegExp(`\\[product\\b[^\\]]*\\bid=["']?${id}\\b`).test(p.content));
  return (
    <>
      <PageHeader title="Affiliate Products" action={{ href: "/admin/products/new", label: "Add New Product" }} />
      <Notices sp={await searchParams} />
      <p className="description">Add a product once, then place it in any post with <code>[product id=&quot;N&quot;]</code> or the editor&apos;s <b>Add Block → Affiliate product</b>. Links get <code>rel=&quot;sponsored nofollow&quot;</code> automatically.</p>
      <form>
        <table className="wp-list-table" style={{ marginTop: 12 }}>
          <thead><tr><th style={{ width: 70 }}>Image</th><th>Name</th><th>Shortcode</th><th className="hide-sm">Price</th><th className="hide-sm">Used in</th><th className="hide-sm">Updated</th></tr></thead>
          <tbody>
            {items.length === 0 && <tr className="no-items"><td colSpan={6}>No products yet. <Link href="/admin/products/new">Add your first one</Link>.</td></tr>}
            {items.map((p) => {
              const used = usedIn(p.id);
              return (
                <tr key={p.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <td>{p.imageUrl ? <img src={p.imageUrl} alt="" style={{ width: 56, height: 56, objectFit: "contain", background: "#fff" }} /> : "—"}</td>
                  <td className="column-primary">
                    <strong><Link href={`/admin/products/${p.id}`}>{p.name}</Link></strong>
                    <div className="row-actions">
                      <span><Link href={`/admin/products/${p.id}`}>Edit</Link></span>
                      <span><a href={p.url} target="_blank" rel="noopener noreferrer">Open link</a></span>
                      <span className="delete"><button formAction={deleteProduct.bind(null, p.id)}>Delete</button></span>
                    </div>
                  </td>
                  <td><code>[product id=&quot;{p.id}&quot;]</code></td>
                  <td className="hide-sm">{p.price || "—"}</td>
                  <td className="hide-sm">{used.length ? used.map((u, i) => <span key={u.id}>{i > 0 && ", "}<Link href={`/admin/posts/${u.id}`}>{u.title}</Link></span>) : "—"}</td>
                  <td className="hide-sm">{formatWpDate(p.updatedAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </form>
    </>
  );
}
