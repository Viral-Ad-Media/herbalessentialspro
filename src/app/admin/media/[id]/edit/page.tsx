import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { media } from "@/db/schema";
import { ImageEditor } from "../../../_components/image-editor";
import { PageHeader } from "../../../_components/ui";
import { pageGuard } from "../../../_lib/guard";

export const metadata = { title: { absolute: "Edit Image ‹ Admin" } };

export default async function EditImage({ params }: { params: Promise<{ id: string }> }) {
  await pageGuard("upload_files");
  const id = Number((await params).id);
  const [m] = Number.isInteger(id) ? await db.select({ id: media.id, url: media.url, filename: media.filename, mimeType: media.mimeType }).from(media).where(eq(media.id, id)) : [];
  if (!m || !m.mimeType.startsWith("image/")) notFound();
  return (
    <>
      <PageHeader title={`Edit Image: ${m.filename}`} />
      <ImageEditor id={m.id} url={m.url} mimeType={m.mimeType} />
    </>
  );
}
