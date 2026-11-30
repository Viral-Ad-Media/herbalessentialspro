"use server";

import { and, asc, eq, gt, lt, desc, max } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { menuItem, widget } from "@/db/schema";
import { DEFAULT_MENUS, DEFAULT_WIDGETS } from "@/lib/nav";
import { actionGuard } from "../_lib/guard";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const LOCATIONS = ["header", "footer"];
const done = (path: string, m = "saved") => { revalidatePath("/", "layout"); redirect(`${path}?message=${m}`); };

/** The first edit copies the built-in defaults into the database, so nothing visible changes. */
async function ensureMenus() {
  const [any] = await db.select({ id: menuItem.id }).from(menuItem).limit(1);
  if (!any) for (const [location, items] of Object.entries(DEFAULT_MENUS)) {
    await db.insert(menuItem).values(items.map((i, position) => ({ ...i, location, position })));
  }
}
async function ensureWidgets() {
  const [any] = await db.select({ id: widget.id }).from(widget).limit(1);
  if (!any) await db.insert(widget).values(DEFAULT_WIDGETS.map((w, position) => ({ ...w, area: "footer", position })));
}

export async function addMenuItems(location: string, form: FormData) {
  await actionGuard("edit_theme_options");
  if (!LOCATIONS.includes(location)) redirect("/admin/menus");
  await ensureMenus();
  const [{ m }] = await db.select({ m: max(menuItem.position) }).from(menuItem).where(eq(menuItem.location, location));
  let pos = (m ?? -1) + 1;
  // Checked pages/posts/categories ("label|url"), plus an optional custom link.
  const picked = form.getAll("pick").map(String).map((v) => v.split("|"));
  const url = str(form, "url");
  const label = str(form, "label");
  if (url && label) picked.push([label, url]);
  for (const [l, u] of picked) {
    if (!l || !/^(\/|https?:\/\/|#|mailto:)/.test(u)) continue;
    await db.insert(menuItem).values({ location, label: l.slice(0, 80), url: u.slice(0, 500), position: pos++, newTab: /^https?:/.test(u) && form.get("newTab") === "on" });
  }
  done(`/admin/menus`, "added");
}

export async function updateMenuItem(id: number, form: FormData) {
  await actionGuard("edit_theme_options");
  await db.update(menuItem).set({ label: str(form, "label").slice(0, 80) || "Link", url: str(form, "url") || "/", newTab: form.get("newTab") === "on" }).where(eq(menuItem.id, id));
  done("/admin/menus");
}

export async function moveMenuItem(id: number, dir: -1 | 1) {
  await actionGuard("edit_theme_options");
  const [it] = await db.select().from(menuItem).where(eq(menuItem.id, id));
  if (!it) redirect("/admin/menus");
  const [swap] = await db.select().from(menuItem)
    .where(and(eq(menuItem.location, it.location), dir < 0 ? lt(menuItem.position, it.position) : gt(menuItem.position, it.position)))
    .orderBy(dir < 0 ? desc(menuItem.position) : asc(menuItem.position)).limit(1);
  if (swap) {
    await db.update(menuItem).set({ position: swap.position }).where(eq(menuItem.id, it.id));
    await db.update(menuItem).set({ position: it.position }).where(eq(menuItem.id, swap.id));
  }
  done("/admin/menus");
}

export async function deleteMenuItem(id: number) {
  await actionGuard("edit_theme_options");
  await db.delete(menuItem).where(eq(menuItem.id, id));
  done("/admin/menus", "removed");
}

export async function addWidget(form: FormData) {
  await actionGuard("edit_theme_options");
  await ensureWidgets();
  const type = ["text", "recent_posts", "categories", "menu"].includes(str(form, "type")) ? str(form, "type") : "text";
  const [{ m }] = await db.select({ m: max(widget.position) }).from(widget);
  await db.insert(widget).values({ type, title: str(form, "title"), content: str(form, "content"), area: "footer", position: (m ?? -1) + 1 });
  done("/admin/widgets", "added");
}

export async function updateWidget(id: number, form: FormData) {
  await actionGuard("edit_theme_options");
  await db.update(widget).set({ title: str(form, "title"), content: str(form, "content") }).where(eq(widget.id, id));
  done("/admin/widgets");
}

export async function moveWidget(id: number, dir: -1 | 1) {
  await actionGuard("edit_theme_options");
  const all = await db.select().from(widget).orderBy(asc(widget.position));
  const i = all.findIndex((w) => w.id === id);
  const j = i + dir;
  if (i >= 0 && j >= 0 && j < all.length) {
    await db.update(widget).set({ position: all[j].position }).where(eq(widget.id, all[i].id));
    await db.update(widget).set({ position: all[i].position }).where(eq(widget.id, all[j].id));
  }
  done("/admin/widgets");
}

export async function deleteWidget(id: number) {
  await actionGuard("edit_theme_options");
  await db.delete(widget).where(eq(widget.id, id));
  done("/admin/widgets", "removed");
}

