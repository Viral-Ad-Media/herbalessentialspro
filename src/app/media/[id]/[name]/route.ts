import { eq } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";

/** Serves files uploaded to the media library (stored in the database). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const [m] = await db.select({ data: media.data, mimeType: media.mimeType }).from(media).where(eq(media.id, id));
  if (!m?.data) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(m.data, "base64"), {
    headers: {
      "Content-Type": m.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
