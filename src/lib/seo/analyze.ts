/**
 * Rank Math-style SEO analysis.
 *
 * Runs on both the server (to enforce the publish gate and store the score)
 * and in the browser (live score in the post editor), so it has no Node or
 * DOM dependencies.
 *
 * The checks follow Rank Math's four groups (Basic SEO, Additional, Title
 * Readability, Content Readability). A few extra rules come from the n8n
 * "Validate Rank Math Content Requirements" and "Check Keyword Density" nodes:
 * a second focus keyword, the keyword in the conclusion, no H1 in the body,
 * paragraphs of 120 words or less, and SEO title/description length limits.
 */
import { renderContent } from "../content/render";

export type CheckStatus = "pass" | "warn" | "fail";
export type CheckGroup = "basic" | "additional" | "title" | "readability";

export type SeoCheck = {
  id: string;
  group: CheckGroup;
  label: string;
  status: CheckStatus;
  /** Points earned out of `weight`. */
  points: number;
  weight: number;
  message: string;
};

export type SeoInput = {
  title: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  excerpt?: string | null;
  slug: string;
  /** Markdown body */
  content: string;
  /** Rendered HTML of `content` (with shortcodes expanded). Rendered here when left out. */
  html?: string;
  /** First entry is the primary focus keyword, the rest are secondary. */
  focusKeywords: string[];
  /** Alt text of the featured image, if it has one. */
  featuredImageAlt?: string | null;
  /** Primary focus keywords already used by other posts (any case). */
  otherKeywords?: string[];
  /** e.g. "herbalessentialspro.com"; links to this host count as internal. */
  siteHost?: string;
};

export type SeoResult = {
  score: number;
  checks: SeoCheck[];
  stats: {
    words: number;
    density: number;
    keywordCount: number;
    internalLinks: number;
    externalLinks: number;
    images: number;
    longestParagraph: number;
  };
};

export const GROUP_LABELS: Record<CheckGroup, string> = {
  basic: "Basic SEO",
  additional: "Additional",
  title: "Title Readability",
  readability: "Content Readability",
};

export const SEO_TITLE_MAX = 60;
export const SEO_DESCRIPTION_MAX = 160;
export const SEO_DESCRIPTION_MIN = 120;
export const PARAGRAPH_MAX_WORDS = 120;

const POWER_WORDS = [
  "amazing", "best", "beginner", "brilliant", "complete", "definitive", "easy", "effective", "essential",
  "expert", "proven", "simple", "ultimate", "wonderful", "powerful", "surprising", "secret", "honest",
  "truth", "truths", "guide", "quick", "natural", "healthy", "remarkable", "incredible", "practical",
  "smart", "safe", "gentle", "soothing", "calming", "boost", "instantly", "free", "new", "top",
  "must", "need", "important", "everything", "science", "backed", "real", "myths", "mistakes",
];
const SENTIMENT_WORDS = [
  // positive
  "amazing", "best", "better", "calm", "calming", "easy", "enjoy", "great", "happy", "healthy", "love",
  "perfect", "relax", "relaxing", "soothing", "wonderful", "benefits", "boost", "gentle", "fresh",
  "delicious", "comfort", "comforting", "restful", "refreshing", "brilliant", "safe", "natural",
  // negative
  "avoid", "bad", "danger", "dangerous", "mistake", "mistakes", "risk", "risks", "side effects", "warning",
  "worst", "harmful", "myths", "never", "stop", "skip", "careful", "problem", "truth", "truths",
];


/* ---------- text helpers ---------- */

const ENTITY: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
function decode(s: string) {
  return s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITY[m] ?? m);
}
function stripTags(html: string) {
  return decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}
/** Lowercase, punctuation to spaces, so "Chamomile-tea," matches "chamomile tea". */
export function normalize(s: string) {
  return ` ${s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;
}
export function wordCount(text: string) {
  const t = normalize(text).trim();
  return t ? t.split(" ").length : 0;
}
function contains(text: string, keyword: string) {
  const k = normalize(keyword);
  return k.trim().length > 0 && normalize(text).includes(k);
}
function countOccurrences(text: string, keyword: string) {
  const k = normalize(keyword);
  if (!k.trim()) return 0;
  const t = normalize(text);
  let n = 0;
  for (let i = t.indexOf(k); i !== -1; i = t.indexOf(k, i + k.length - 1)) n++;
  return n;
}
function attr(tag: string, name: string) {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, "i")) ?? tag.match(new RegExp(`\\b${name}\\s*=\\s*'([^']*)'`, "i"));
  return m ? decode(m[1]) : "";
}

/* ---------- content parsing ---------- */

export function parseContent(html: string, siteHost = "") {
  const text = stripTags(html);
  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
    level: Number(m[1]),
    text: stripTags(m[2]),
  }));
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => stripTags(m[1]));
  const images = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => ({ src: attr(m[0], "src"), alt: attr(m[0], "alt") }));
  const host = siteHost.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").toLowerCase();
  const links = [...html.matchAll(/<a\b[^>]*>/gi)].map((m) => {
    const href = attr(m[0], "href");
    const rel = attr(m[0], "rel").toLowerCase();
    const external = /^https?:\/\//i.test(href) && !(host && href.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").startsWith(host));
    const internal = !external && (href.startsWith("/") || /^https?:\/\//i.test(href));
    return { href, external, internal, nofollow: /\b(nofollow|sponsored)\b/.test(rel) };
  });
  return { html, text, headings, paragraphs, images, links };
}

/* ---------- scoring ---------- */

type Draft = Omit<SeoCheck, "points"> & { ratio?: number };

function check(id: string, group: CheckGroup, weight: number, label: string, status: CheckStatus, message: string, ratio?: number): Draft {
  return { id, group, weight, label, status, message, ratio };
}

export function effectiveSeoTitle(input: Pick<SeoInput, "title" | "seoTitle">) {
  return (input.seoTitle?.trim() || input.title || "").trim();
}
export function effectiveSeoDescription(input: Pick<SeoInput, "seoDescription" | "excerpt">) {
  return (input.seoDescription?.trim() || input.excerpt?.trim() || "").trim();
}

export function analyzeSeo(input: SeoInput): SeoResult {
  const keywords = input.focusKeywords.map((k) => k.trim()).filter(Boolean);
  const kw = keywords[0] ?? "";
  const secondary = keywords.slice(1);
  const seoTitle = effectiveSeoTitle(input);
  const description = effectiveSeoDescription(input);
  const html = input.html ?? renderContent(input.content).html;
  const { text, headings, paragraphs, images, links } = parseContent(html, input.siteHost);
  const words = wordCount(text);
  const kwCount = kw ? countOccurrences(text, kw) : 0;
  const density = words ? Number(((kwCount / words) * 100).toFixed(2)) : 0;
  const subheadings = headings.filter((h) => h.level >= 2);
  const internal = links.filter((l) => l.internal);
  const external = links.filter((l) => l.external);
  const longestParagraph = paragraphs.reduce((m, p) => Math.max(m, wordCount(p)), 0);
  const stats = {
    words, density, keywordCount: kwCount, internalLinks: internal.length, externalLinks: external.length,
    images: images.length, longestParagraph,
  };

  if (!kw) {
    return {
      score: 0,
      stats,
      checks: [{
        id: "focusKeyword", group: "basic", label: "Focus keyword", status: "fail", points: 0, weight: 100,
        message: "Add a focus keyword to start the SEO analysis.",
      }],
    };
  }

  const drafts: Draft[] = [];
  const add = (d: Draft) => drafts.push(d);
  const q = `"${kw}"`;

  /* Basic SEO */
  add(check("kwInTitle", "basic", 8, "Focus keyword in SEO title",
    contains(seoTitle, kw) ? "pass" : "fail",
    contains(seoTitle, kw) ? "Hurray! You're using the focus keyword in the SEO title." : `Add ${q} to the SEO title.`));
  add(check("kwInDescription", "basic", 6, "Focus keyword in meta description",
    contains(description, kw) ? "pass" : "fail",
    contains(description, kw) ? "Focus keyword used inside the SEO meta description." : `Add ${q} to the meta description.`));
  const slugText = input.slug.replace(/-/g, " ");
  add(check("kwInUrl", "basic", 5, "Focus keyword in URL",
    contains(slugText, kw) ? "pass" : "fail",
    contains(slugText, kw) ? "Focus keyword used in the URL." : `Use ${q} in the URL (slug).`));
  const intro = text.slice(0, Math.max(200, Math.ceil(text.length * 0.1)));
  add(check("kwInIntro", "basic", 6, "Focus keyword at the beginning of the content",
    contains(intro, kw) ? "pass" : "fail",
    contains(intro, kw) ? "Focus keyword appears in the first 10% of the content." : `Use ${q} in the first paragraph (first 10% of the content).`));
  add(check("kwInContent", "basic", 4, "Focus keyword in the content",
    kwCount > 0 ? "pass" : "fail",
    kwCount > 0 ? "Focus keyword found in the content." : `${q} doesn't appear in the content.`));
  add(words >= 1500
    ? check("contentLength", "basic", 6, "Content length", "pass", `Content is ${words} words long. Good job!`)
    : words >= 600
      ? check("contentLength", "basic", 6, "Content length", "warn", `Content is ${words} words long. Aim for 1,500+ words for full marks.`, 0.6)
      : check("contentLength", "basic", 6, "Content length", "fail", `Content is ${words} words long. Consider using at least 600 words.`));

  /* Additional */
  const kwSub = subheadings.some((h) => contains(h.text, kw));
  add(check("kwInSubheading", "additional", 5, "Focus keyword in subheadings",
    kwSub ? "pass" : "fail",
    kwSub ? "Focus keyword found in the subheading(s)." : `Use ${q} in at least one H2 or H3 subheading.`));
  const alts = [...images.map((i) => i.alt), input.featuredImageAlt ?? ""];
  const kwAlt = alts.some((a) => contains(a, kw));
  add(check("kwInImageAlt", "additional", 5, "Focus keyword in image alt text",
    kwAlt ? "pass" : "fail",
    kwAlt ? "Focus keyword found in image alt attribute(s)." : `Add an image with ${q} in its alt text.`));
  add(density > 2.5
    ? check("density", "additional", 7, "Keyword density", "fail", `Keyword density is ${density}% (${kwCount} times). That's above 2.5% and looks like keyword stuffing.`)
    : density >= 1
      ? check("density", "additional", 7, "Keyword density", "pass", `Keyword density is ${density}% (${kwCount} times). Your n8n pipeline targets 1.7–2.2%.`)
      : density >= 0.5
        ? check("density", "additional", 7, "Keyword density", "warn", `Keyword density is ${density}% (${kwCount} times). Aim for at least 1%.`, 0.5)
        : check("density", "additional", 7, "Keyword density", "fail", `Keyword density is ${density}% (${kwCount} times). Aim for around 1–2%.`));
  const urlLen = `/${input.slug}`.length;
  add(check("urlLength", "additional", 2, "URL length",
    urlLen <= 75 ? "pass" : "fail",
    urlLen <= 75 ? `URL is ${urlLen} characters long. Kudos!` : `URL is ${urlLen} characters long. Keep it under 75.`));
  add(check("externalLinks", "additional", 4, "Linking to external resources",
    external.length ? "pass" : "fail",
    external.length ? `You're linking to ${external.length} external resource(s).` : "Link out to at least one trustworthy external source."));
  const dofollow = external.some((l) => !l.nofollow);
  add(check("externalDofollow", "additional", 2, "External DoFollow link",
    dofollow ? "pass" : "fail",
    dofollow ? "At least one external link is DoFollow." : "Add at least one external link without nofollow."));
  add(check("internalLinks", "additional", 5, "Internal links",
    internal.length ? "pass" : "fail",
    internal.length ? `You're linking to ${internal.length} other page(s) on this site.` : "Add internal links to related posts on this site."));
  const used = (input.otherKeywords ?? []).some((o) => normalize(o) === normalize(kw));
  add(check("kwUnique", "additional", 3, "Focus keyword not used before",
    used ? "fail" : "pass",
    used ? `${q} is already the focus keyword of another post.` : "You haven't used this focus keyword before."));
  if (!secondary.length) {
    add(check("secondaryKeyword", "additional", 3, "Secondary focus keyword", "fail",
      "Add a second focus keyword (your Rank Math workflow uses two)."));
  } else {
    const n = countOccurrences(text, secondary[0]);
    add(n >= 2
      ? check("secondaryKeyword", "additional", 3, "Secondary focus keyword", "pass", `"${secondary[0]}" appears ${n} times in the content.`)
      : check("secondaryKeyword", "additional", 3, "Secondary focus keyword", n ? "warn" : "fail",
        `Use "${secondary[0]}" at least twice in the content (found ${n}).`, n ? 0.5 : 0));
  }
  const tail = text.slice(-Math.max(400, Math.ceil(text.length * 0.15)));
  add(check("kwInConclusion", "additional", 2, "Focus keyword in the conclusion",
    contains(tail, kw) ? "pass" : "fail",
    contains(tail, kw) ? "Focus keyword appears in the closing section." : `Mention ${q} in the conclusion.`));
  const h1 = headings.some((h) => h.level === 1);
  add(check("noH1", "additional", 1, "No extra H1 in content",
    h1 ? "fail" : "pass",
    h1 ? "The post title is already the H1. Change H1s in the content to H2." : "No duplicate H1 headings in the content."));

  /* Title readability */
  const titleNorm = normalize(seoTitle);
  const pos = titleNorm.indexOf(normalize(kw));
  const early = pos !== -1 && pos <= titleNorm.length / 2;
  add(check("kwAtTitleStart", "title", 4, "Focus keyword at the beginning of the SEO title",
    early ? "pass" : "fail",
    early ? "Focus keyword used at the beginning of the SEO title." : `Move ${q} closer to the start of the SEO title.`));
  const sentiment = SENTIMENT_WORDS.some((w) => contains(seoTitle, w));
  add(check("sentiment", "title", 2, "Title has a positive or negative sentiment",
    sentiment ? "pass" : "fail",
    sentiment ? "Your title has a positive or a negative sentiment." : "Add an emotional word (e.g. \"soothing\", \"avoid\") to the title."));
  const power = POWER_WORDS.some((w) => contains(seoTitle, w));
  add(check("powerWord", "title", 3, "Title has a power word",
    power ? "pass" : "fail",
    power ? "Your title contains a power word. Good job!" : "Add a power word (e.g. \"essential\", \"proven\", \"guide\") to the title."));
  const num = /\d/.test(seoTitle);
  add(check("number", "title", 3, "Title has a number",
    num ? "pass" : "fail",
    num ? "You're using a number in your SEO title." : "Add a number to the SEO title (e.g. \"7 benefits\")."));

  /* Content readability */
  add(check("paragraphs", "readability", 4, "Short paragraphs",
    longestParagraph <= PARAGRAPH_MAX_WORDS ? "pass" : "fail",
    longestParagraph <= PARAGRAPH_MAX_WORDS
      ? "You are using short paragraphs."
      : `At least one paragraph is ${longestParagraph} words. Keep paragraphs under ${PARAGRAPH_MAX_WORDS} words.`));
  add(check("media", "readability", 4, "Content has images or video",
    images.length ? "pass" : "fail",
    images.length ? `Your content contains ${images.length} image(s).` : "Add at least one image to the content."));
  const tl = seoTitle.length;
  add(tl > SEO_TITLE_MAX
    ? check("titleLength", "readability", 3, "SEO title length", "fail", `SEO title is ${tl} characters. Keep it to ${SEO_TITLE_MAX} or less so Google doesn't cut it off.`)
    : tl < 30
      ? check("titleLength", "readability", 3, "SEO title length", "warn", `SEO title is only ${tl} characters. Aim for 30–${SEO_TITLE_MAX}.`, 0.5)
      : check("titleLength", "readability", 3, "SEO title length", "pass", `SEO title is ${tl} characters.`));
  const dl = description.length;
  add(dl > SEO_DESCRIPTION_MAX
    ? check("descriptionLength", "readability", 3, "Meta description length", "fail", `Meta description is ${dl} characters. Keep it to ${SEO_DESCRIPTION_MAX} or less.`)
    : dl < SEO_DESCRIPTION_MIN
      ? check("descriptionLength", "readability", 3, "Meta description length", dl ? "warn" : "fail", `Meta description is ${dl} characters. Aim for ${SEO_DESCRIPTION_MIN}–${SEO_DESCRIPTION_MAX}.`, dl ? 0.5 : 0)
      : check("descriptionLength", "readability", 3, "Meta description length", "pass", `Meta description is ${dl} characters.`));

  const checks: SeoCheck[] = drafts.map(({ ratio, ...d }) => ({
    ...d,
    points: d.status === "pass" ? d.weight : d.status === "warn" ? d.weight * (ratio ?? 0.5) : 0,
  }));
  const total = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.reduce((s, c) => s + c.points, 0);
  return { score: Math.round((earned / total) * 100), checks, stats };
}

export function scoreTone(score: number | null | undefined, min = 80) {
  if (score == null) return "none" as const;
  if (score >= min) return "good" as const;
  if (score >= 50) return "ok" as const;
  return "bad" as const;
}
