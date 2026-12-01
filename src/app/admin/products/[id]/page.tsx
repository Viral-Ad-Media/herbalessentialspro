import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { media, product } from "@/db/schema";
import { ProductForm } from "../../_components/product-form";
import { Notices, PageHeader, type SP } from "../../_components/ui";
import { pageGuard } from "../../_lib/guard";

export const metadata = { title: { absolute: "Edit Product ‹ Admin" } };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await pageGuard("manage_products");
  const { id } = await params;
  const isNew = id === "new";
  const [p] = isNew ? [null] : await db.select().from(product).where(eq(product.id, Number(id) || 0));
  if (!isNew && !p) notFound();
  const files = await db.select({ id: media.id, url: media.url, filename: media.filename, alt: media.alt, mimeType: media.mimeType, title: media.title }).from(media).orderBy(desc(media.createdAt));
  return (
    <>
      <PageHeader title={isNew ? "Add New Product" : `Edit Product`} action={isNew ? undefined : { href: "/admin/products/new", label: "Add New Product" }} />
      <Notices sp={await searchParams} />
      <ProductForm product={p} media={files} blobEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} />
    </>
  );
}
