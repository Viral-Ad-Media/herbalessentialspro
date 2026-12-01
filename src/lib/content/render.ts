/**
 * Post content renderer: Markdown plus WordPress-style shortcodes.
 * Runs on the server (public pages, SEO checks) and in the browser (editor preview).
 *
 *   [product id="3" layout="card"]          affiliate product box
 *   [gallery ids="4,5,6" columns="3"]       media library images (or urls="…")
 *   [columns] [column]…[/column] [column]…[/column] [/columns]
 *   [button url="/blog" style="primary|outline" align="left|center"]Label[/button]
 *   [toc]                                   table of contents at this spot
 *   [embed url="https://youtu.be/…"]        YouTube / Vimeo
 *
 * Raw HTML in the Markdown is escaped, never rendered.
 */
import { Marked, type Tokens } from "marked";
import { esc, renderProduct, safeUrl, type ProductData, type ProductDesign } from "./product";

export type Heading = { id: string; text: string; level: number };
export type MediaRef = { url: string; alt: string };
export type RenderContext = {
  products?: Record<number, ProductData>;
  media?: Record<number, MediaRef>;
};

const ATTR = /([a-zA-Z_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+))/g;
function attrs(s: string) {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(ATTR)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return out;
}
export function slugifyHeading(s: string) {
  return s.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
}

/** Product and media ids referenced by shortcodes, so the caller can load them. */
export function shortcodeRefs(md: string) {
  const productIds = new Set<number>();
  const mediaIds = new Set<number>();
  for (const m of (md ?? "").matchAll(/\[product\b([^\]]*)\]/gi)) {
    const id = Number(attrs(m[1]).id);
    if (Number.isInteger(id)) productIds.add(id);
  }
  for (const m of (md ?? "").matchAll(/\[gallery\b([^\]]*)\]/gi)) {
    for (const id of (attrs(m[1]).ids ?? "").split(",").map((x) => Number(x.trim()))) if (Number.isInteger(id) && id > 0) mediaIds.add(id);
  }
  return { productIds: [...productIds], mediaIds: [...mediaIds] };
}

function embedHtml(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `<div class="hp-embed"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="YouTube video" loading="lazy" allowfullscreen allow="accelerometer; encrypted-media; picture-in-picture"></iframe></div>`;
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return `<div class="hp-embed"><iframe src="https://player.vimeo.com/video/${vm[1]}" title="Vimeo video" loading="lazy" allowfullscreen></iframe></div>`;
  const safe = safeUrl(url);
  return safe ? `<p><a href="${esc(safe)}" rel="noopener" target="_blank">${esc(safe)}</a></p>` : "";
}

export function tocHtml(headings: Heading[]) {
  const items = headings.filter((h) => h.level === 2 || h.level === 3);
  if (items.length < 2) return "";
  return `<nav class="hp-toc" aria-label="Table of contents"><p class="hp-toc-title">Table of Contents</p><ol>${items
    .map((h) => `<li class="hp-toc-l${h.level}"><a href="#${h.id}">${esc(h.text)}</a></li>`)
    .join("")}</ol></nav>`;
}

export function renderContent(md: string, ctx: RenderContext = {}): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const used = new Map<string, number>();
  const blocks: string[] = [];
  const hold = (html: string) => `\n\nHPBLOCK${blocks.push(html) - 1}X\n\n`;

  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      html({ text }) {
        return esc(text);
      },
      heading({ tokens, depth }: Tokens.Heading) {
        const inner = this.parser.parseInline(tokens);
        const text = inner.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
        let id = slugifyHeading(text);
        const n = used.get(id) ?? 0;
        used.set(id, n + 1);
        if (n) id = `${id}-${n + 1}`;
        headings.push({ id, text, level: depth });
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
      },
      // External links are DoFollow (Rank Math checks for one). Mark a link with the title
      // "nofollow" or "sponsored" to change that: [text](https://… "sponsored")
      link({ href, title, tokens }: Tokens.Link) {
        const text = this.parser.parseInline(tokens);
        const safe = /^(https?:|\/|#|mailto:)/i.test(href) ? href : "#";
        const ext = /^https?:/i.test(safe);
        const t = (title ?? "").toLowerCase();
        const rel = t.includes("sponsored") ? "sponsored nofollow noopener" : t.includes("nofollow") ? "nofollow noopener" : "noopener";
        return `<a href="${esc(safe)}"${ext ? ` rel="${rel}" target="_blank"` : ""}>${text}</a>`;
      },
      image({ href, text }: Tokens.Image) {
        const safe = safeUrl(href);
        return `<img src="${esc(safe)}" alt="${esc(text)}" loading="lazy" />`;
      },
    },
  });
  const inner = (src: string) => marked.parse(src, { async: false }) as string;

  let src = md ?? "";
  // Enclosing shortcodes first, innermost content rendered as Markdown.
  src = src.replace(/\[columns\b([^\]]*)\]([\s\S]*?)\[\/columns\]/gi, (_, a: string, body: string) => {
    const cols = [...body.matchAll(/\[column\b[^\]]*\]([\s\S]*?)\[\/column\]/gi)].map((m) => m[1].trim());
    const list = cols.length ? cols : [body.trim()];
    const gap = attrs(a).gap === "small" ? " hp-columns--tight" : "";
    return hold(`<div class="hp-columns hp-columns--${Math.min(4, list.length)}${gap}">${list.map((c) => `<div class="hp-column">${inner(c)}</div>`).join("")}</div>`);
  });
  src = src.replace(/\[button\b([^\]]*)\]([\s\S]*?)\[\/button\]/gi, (_, a: string, label: string) => {
    const o = attrs(a);
    const url = safeUrl(o.url) || "#";
    const ext = /^https?:/i.test(url);
    const rel = o.rel === "sponsored" ? "sponsored nofollow noopener" : "noopener";
    const color = /^#[0-9a-f]{3,8}$/i.test(o.color ?? "") ? ` style="--hp-btn:${o.color}"` : "";
    return hold(`<p class="hp-button-wrap" style="text-align:${o.align === "center" ? "center" : o.align === "right" ? "right" : "left"}"><a class="hp-btn hp-btn--${o.style === "outline" ? "outline" : "primary"}" href="${esc(url)}"${ext ? ` rel="${rel}" target="_blank"` : ""}${color}>${esc(label.trim())}</a></p>`);
  });
  src = src.replace(/\[product\b([^\]]*)\]/gi, (_, a: string) => {
    const o = attrs(a);
    const p = ctx.products?.[Number(o.id)];
    if (!p) return hold(`<p class="hp-missing">[Product ${esc(o.id ?? "?")} not found]</p>`);
    const { id: _id, ...overrides } = o;
    void _id;
    return hold(renderProduct(p, overrides as Partial<Record<keyof ProductDesign, string>>));
  });
  src = src.replace(/\[gallery\b([^\]]*)\]/gi, (_, a: string) => {
    const o = attrs(a);
    const fromIds = (o.ids ?? "").split(",").map((x) => ctx.media?.[Number(x.trim())]).filter((m): m is MediaRef => Boolean(m));
    const fromUrls = (o.urls ?? "").split(",").map((u) => ({ url: safeUrl(u), alt: "" })).filter((m) => m.url);
    const imgs = [...fromIds, ...fromUrls];
    if (!imgs.length) return "";
    const cols = Math.min(5, Math.max(1, Number(o.columns) || 3));
    return hold(`<div class="hp-gallery hp-gallery--${cols}">${imgs.map((m) => `<figure><img src="${esc(m.url)}" alt="${esc(m.alt)}" loading="lazy" /></figure>`).join("")}</div>`);
  });
  src = src.replace(/\[embed\b([^\]]*)\]/gi, (_, a: string) => hold(embedHtml(attrs(a).url ?? "")));
  let tocAt = -1;
  src = src.replace(/\[toc\]/gi, () => {
    if (tocAt !== -1) return "";
    tocAt = blocks.length;
    return hold("");
  });

  let html = inner(src);
  if (tocAt !== -1) blocks[tocAt] = tocHtml(headings);
  html = html.replace(/<p>HPBLOCK(\d+)X<\/p>\n?|HPBLOCK(\d+)X/g, (_, a, b) => blocks[Number(a ?? b)] ?? "");
  return { html, headings };
}
