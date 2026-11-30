import { ne, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { db } from "@/db";
import { post } from "@/db/schema";
import { can } from "@/lib/auth";
import { getSettings, seoPolicy } from "@/lib/settings";
import { AdminBar } from "./_components/admin-bar";
import { AdminMenu, type MenuEntry } from "./_components/menu";
import { pageGuard } from "./_lib/guard";
import "./admin.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "Dashboard ‹ Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await pageGuard("read");
  const settings = await getSettings();
  const { min } = seoPolicy(settings);
  const [counts] = await db
    .select({
      pending: sql<number>`count(*) filter (where ${post.status} = 'pending')`.mapWith(Number),
      lowSeo: sql<number>`count(*) filter (where ${post.type} = 'post' and ${post.status} = 'publish' and coalesce(${post.seoScore}, 0) < ${min})`.mapWith(Number),
    })
    .from(post)
    .where(ne(post.status, "trash"));

  const items: (MenuEntry | "separator")[] = [
    { href: "/admin", label: "Dashboard", icon: "dashboard", sub: [{ href: "/admin", label: "Home" }] },
    "separator",
  ];
  if (can(u, "edit_posts")) {
    items.push({
      href: "/admin/posts", label: "Posts", icon: "posts", badge: can(u, "edit_others_posts") ? counts.pending : 0,
      match: ["/admin/categories", "/admin/tags"],
      sub: [
        { href: "/admin/posts", label: "All Posts" },
        { href: "/admin/posts/new", label: "Add New Post" },
        ...(can(u, "manage_categories") ? [{ href: "/admin/categories", label: "Categories" }, { href: "/admin/tags", label: "Tags" }] : []),
      ],
    });
  }
  if (can(u, "upload_files")) {
    items.push({ href: "/admin/media", label: "Media", icon: "media", sub: [{ href: "/admin/media", label: "Library" }, { href: "/admin/media/new", label: "Add New Media File" }] });
  }
  if (can(u, "edit_pages")) {
    items.push({ href: "/admin/pages", label: "Pages", icon: "pages", sub: [{ href: "/admin/pages", label: "All Pages" }, { href: "/admin/pages/new", label: "Add New Page" }] });
  }
  if (can(u, "manage_products")) {
    items.push({ href: "/admin/products", label: "Affiliate Products", icon: "tag", sub: [{ href: "/admin/products", label: "All Products" }, { href: "/admin/products/new", label: "Add New Product" }] });
  }
  items.push("separator");
  if (can(u, "edit_theme_options")) {
    items.push({ href: "/admin/menus", label: "Appearance", icon: "pages", match: ["/admin/widgets"], sub: [{ href: "/admin/menus", label: "Menus" }, { href: "/admin/widgets", label: "Widgets" }] });
  }
  items.push(
    can(u, "list_users")
      ? { href: "/admin/users", label: "Users", icon: "users", match: ["/admin/profile"], sub: [{ href: "/admin/users", label: "All Users" }, { href: "/admin/users/new", label: "Add New User" }, { href: "/admin/profile", label: "Profile" }] }
      : { href: "/admin/profile", label: "Profile", icon: "users" },
  );
  if (can(u, "import")) {
    items.push({ href: "/admin/tools", label: "Tools", icon: "settings", sub: [{ href: "/admin/tools", label: "Import" }, { href: "/admin/tools/export", label: "Export" }] });
  }
  if (can(u, "manage_options")) {
    items.push({ href: "/admin/settings", label: "Settings", icon: "settings", sub: [{ href: "/admin/settings", label: "General" }, { href: "/admin/settings/reading", label: "Reading" }] });
  }
  if (can(u, "edit_posts")) {
    items.push({
      href: "/admin/seo", label: "Rank Math SEO", icon: "seo", badge: counts.lowSeo,
      match: ["/admin/redirects"],
      sub: [
        { href: "/admin/seo", label: "SEO Analyzer" },
        ...(can(u, "manage_options") ? [{ href: "/admin/seo/settings", label: "General Settings" }] : []),
        ...(can(u, "manage_redirects") ? [{ href: "/admin/redirects", label: "Redirections" }] : []),
      ],
    });
  }

  return (
    <div className="wp">
      <AdminBar siteName={settings.blogname} userName={u.name || u.email} canPages={can(u, "edit_pages")} />
      <Suspense>
        <AdminMenu items={items} />
      </Suspense>
      <div className="wp-body">
        <div className="wp-wrap">{children}</div>
      </div>
    </div>
  );
}
