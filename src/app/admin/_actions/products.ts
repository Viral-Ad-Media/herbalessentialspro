"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { product } from "@/db/schema";
import { parseDesign, safeUrl } from "@/lib/content/product";
import { actionGuard } from "../_lib/guard";

const str = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);

export async function saveProduct(id: number | null, form: FormData) {
  await actionGuard("manage_products");
  const url = safeUrl(str(form, "url"));
  const name = str(form, "name", 200);
  if (!name || !url) redirect(`/admin/products/${id ?? "new"}?error=${encodeURIComponent("Name and a valid product URL (https://…) are required.")}`);
  let design = {};
  try { design = parseDesign(str(form, "design", 4000)); } catch { /* defaults */ }
  const values = {
    name, url,
    imageUrl: safeUrl(str(form, "imageUrl")) || null,
    imageAlt: str(form, "imageAlt", 300),
    price: str(form, "price", 50),
    rating: str(form, "rating", 4),
    badge: str(form, "badge", 40),
    description: str(form, "description", 600),
    pros: str(form, "pros"),
    cons: str(form, "cons"),
    buttonText: str(form, "buttonText", 60) || "Check price",
    design: JSON.stringify(design),
    updatedAt: new Date(),
  };
  let pid = id;
  if (id) await db.update(product).set(values).where(eq(product.id, id));
  else [{ id: pid }] = await db.insert(product).values(values).returning({ id: product.id });
  revalidatePath("/", "layout");
  redirect(`/admin/products/${pid}?message=saved`);
}

export async function deleteProduct(id: number) {
  await actionGuard("manage_products");
  await db.delete(product).where(eq(product.id, id));
  revalidatePath("/", "layout");
  redirect("/admin/products?message=removed");
}
