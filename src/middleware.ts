import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { redirect } from "@/db/schema";
import { normalizeSource, redirectsStamp } from "@/lib/redirects";

/**
 * - Redirects managed in Admin → Rank Math SEO → Redirections (cached for 30 seconds)
 * - 301 old WordPress date-based URLs (/2022/08/16/slug/) to /slug
 * - 410 Gone for paths that only ever served malware or spam on the old site,
 *   so search engines drop them quickly
 */
const GONE = [/^\/hint(\/|$)/, /^\/humanityinternational(\/|$)/, /\.php$/i, /^\/wp-(admin|content|includes|login)/];

type Rule = { id: number; destination: string; status: number };
let cache: { at: number; rules: Map<string, Rule> } | null = null;

async function rules() {
  if (cache && Date.now() - cache.at < 30_000 && cache.at > redirectsStamp()) return cache.rules;
  try {
    const rows = await db.select({ id: redirect.id, source: redirect.source, destination: redirect.destination, status: redirect.status }).from(redirect);
    cache = { at: Date.now(), rules: new Map(rows.map((r) => [r.source, r])) };
  } catch {
    cache = { at: Date.now(), rules: new Map() };
  }
  return cache.rules;
}

export async function middleware(req: NextRequest, event: NextFetchEvent) {
  const { pathname } = req.nextUrl;
  if (GONE.some((r) => r.test(pathname))) {
    return new NextResponse("Gone", { status: 410 });
  }
  const dated = pathname.match(/^\/\d{4}\/\d{2}\/\d{2}\/([^/]+)\/?$/);
  if (dated) return NextResponse.redirect(new URL(`/${dated[1]}`, req.url), 301);

  if (process.env.DATABASE_URL && !pathname.startsWith("/admin")) {
    const rule = (await rules()).get(normalizeSource(pathname));
    if (rule) {
      event.waitUntil(db.update(redirect).set({ hits: sql`${redirect.hits} + 1` }).where(eq(redirect.id, rule.id)).then(() => undefined, () => undefined));
      if (rule.status === 410) return new NextResponse("Gone", { status: 410 });
      return NextResponse.redirect(new URL(rule.destination, req.url), rule.status);
    }
  }
  return NextResponse.next();
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/|uploads/|media/|api/|favicon.ico|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|txt|xml|webmanifest)$).*)"],
};
