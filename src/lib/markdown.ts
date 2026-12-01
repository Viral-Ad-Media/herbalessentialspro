import { renderContent, type RenderContext } from "./content/render";

/** Markdown (with shortcodes) -> HTML. Raw HTML in the source is escaped, not rendered. */
export function renderMarkdown(src: string, ctx?: RenderContext) {
  return renderContent(src, ctx).html;
}
