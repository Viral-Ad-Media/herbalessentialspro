/**
 * Table-of-contents helpers for the post page.
 *
 * `withHeadingIds` adds ids to the h2/h3 tags of already-rendered HTML and returns
 * the heading list, so the TOC works without changing the markdown renderer.
 * When the renderer emits its own heading ids, existing ids are kept as they are.
 */
export type TocHeading = { id: string; text: string; level: 2 | 3 };

function slug(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/&[a-z#0-9]+;/g, "")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-") || "section"
  );
}

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function withHeadingIds(html: string): { html: string; headings: TocHeading[] } {
  const seen = new Map<string, number>();
  const headings: TocHeading[] = [];
  const out = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/g, (_m, lvl: string, attrs: string, inner: string) => {
    const text = decode(inner.replace(/<[^>]+>/g, "")).trim();
    const existing = /\sid="([^"]+)"/.exec(attrs)?.[1];
    let id = existing;
    if (!id) {
      const base = slug(text);
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      id = n === 0 ? base : `${base}-${n}`;
    }
    headings.push({ id, text, level: Number(lvl) as 2 | 3 });
    return existing ? _m : `<h${lvl} id="${id}"${attrs}>${inner}</h${lvl}>`;
  });
  return { html: out, headings };
}
