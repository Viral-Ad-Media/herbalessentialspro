import { db } from "@/db";
import { renderContextFor } from "../seo/score";
import type { RenderContext } from "./render";

/** Loads the products and media a piece of content refers to. */
export function loadRenderContext(md: string): Promise<RenderContext> {
  return renderContextFor(db, md);
}
