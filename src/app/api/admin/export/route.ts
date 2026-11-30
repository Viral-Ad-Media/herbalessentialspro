import { db } from "@/db";
import { can, getSession } from "@/lib/auth";
import { exportSite } from "@/lib/transfer";

export async function GET(req: Request) {
  const s = await getSession();
  if (!s || !can(s.user, "import")) return new Response("Forbidden", { status: 403 });
  const what = new URL(req.url).searchParams.get("content");
  const data = await exportSite(db, what === "posts" || what === "pages" ? what : "all");
  const date = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="herbalessentialspro-${what ?? "all"}-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
