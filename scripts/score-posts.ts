/** Scores content/posts/*.md with the Rank Math analyzer. `npx tsx scripts/score-posts.ts [-v]` */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { analyzeSeo } from "../src/lib/seo/analyze";
import { siteHost } from "../src/lib/seo/score";

const verbose = process.argv.includes("-v");
const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const dir = path.join(process.cwd(), "content/posts");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
const all = files.map((f) => ({ f, ...matter(fs.readFileSync(path.join(dir, f), "utf8")) }));
const primaries = all.map((p) => String(p.data.focus_keywords ?? "").split(",")[0].trim().toLowerCase());
let low = 0;
for (const [i, p] of all.entries()) {
  const slug = p.f.replace(/\.md$/, "");
  if (only.length && !only.includes(slug)) continue;
  const kws = String(p.data.focus_keywords ?? "").split(",").map((k) => k.trim()).filter(Boolean);
  const r = analyzeSeo({
    title: String(p.data.title), seoTitle: p.data.seo_title ?? "", seoDescription: p.data.seo_description ?? "",
    excerpt: String(p.data.excerpt ?? ""), slug, content: p.content, focusKeywords: kws,
    featuredImageAlt: p.data.cover_alt ?? "", otherKeywords: primaries.filter((_, j) => j !== i), siteHost: siteHost(),
  });
  if (r.score < 80) low++;
  console.log(`${String(r.score).padStart(3)}  ${String(r.stats.words).padStart(5)}w  ${r.stats.density}%  ${slug}`);
  if (verbose) for (const c of r.checks.filter((c) => c.status !== "pass")) console.log(`      ${c.status}: ${c.message}`);
}
console.log(low ? `${low} post(s) below 80` : "All posts score 80+");
