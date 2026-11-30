import type { Product } from "@/db/schema";

/** How an affiliate product box looks. Stored as JSON in product.design. */
export type ProductDesign = {
  layout: "card" | "horizontal" | "compact";
  imageSize: "small" | "medium" | "large";
  align: "left" | "center";
  background: string;
  borderColor: string;
  accent: string;
  buttonColor: string;
  buttonTextColor: string;
  badgeColor: string;
  radius: number;
  shadow: boolean;
  showPrice: boolean;
  showRating: boolean;
  showProsCons: boolean;
  showDescription: boolean;
};

export const DEFAULT_DESIGN: ProductDesign = {
  layout: "horizontal",
  imageSize: "medium",
  align: "left",
  background: "#ffffff",
  borderColor: "#e3e7df",
  accent: "#236622",
  buttonColor: "#1ba865",
  buttonTextColor: "#ffffff",
  badgeColor: "#f59f00",
  radius: 16,
  shadow: true,
  showPrice: true,
  showRating: true,
  showProsCons: true,
  showDescription: true,
};

const HEX = /^#[0-9a-f]{3,8}$/i;

export function parseDesign(json: string | null | undefined, overrides: Partial<Record<keyof ProductDesign, string>> = {}): ProductDesign {
  let raw: Record<string, unknown> = {};
  try { raw = JSON.parse(json || "{}"); } catch { /* keep defaults */ }
  const merged: Record<string, unknown> = { ...DEFAULT_DESIGN, ...raw, ...overrides };
  const d = { ...DEFAULT_DESIGN };
  for (const k of Object.keys(DEFAULT_DESIGN) as (keyof ProductDesign)[]) {
    const v = merged[k];
    const def = DEFAULT_DESIGN[k];
    if (typeof def === "boolean") (d as Record<string, unknown>)[k] = v === true || v === "true" || v === "1";
    else if (typeof def === "number") (d as Record<string, unknown>)[k] = Math.min(40, Math.max(0, Number(v) || 0));
    else if (k === "layout") d.layout = ["card", "horizontal", "compact"].includes(String(v)) ? (v as ProductDesign["layout"]) : def as ProductDesign["layout"];
    else if (k === "imageSize") d.imageSize = ["small", "medium", "large"].includes(String(v)) ? (v as ProductDesign["imageSize"]) : "medium";
    else if (k === "align") d.align = v === "center" ? "center" : "left";
    else (d as Record<string, unknown>)[k] = HEX.test(String(v)) ? v : def;
  }
  return d;
}

export const esc = (s: string) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const safeUrl = (u: string | null | undefined) => (u && /^(https?:\/\/|\/)/i.test(u.trim()) ? u.trim() : "");

const IMG_W = { small: 120, medium: 200, large: 300 };

export type ProductData = Pick<Product, "id" | "name" | "url" | "imageUrl" | "imageAlt" | "price" | "rating" | "badge" | "description" | "pros" | "cons" | "buttonText" | "design">;

/** HTML for one affiliate product box. Links are rel="sponsored nofollow", as Google asks for affiliate links. */
export function renderProduct(p: ProductData, overrides: Partial<Record<keyof ProductDesign, string>> = {}) {
  const d = parseDesign(p.design, overrides);
  const url = safeUrl(p.url);
  const img = safeUrl(p.imageUrl);
  const rel = 'rel="sponsored nofollow noopener" target="_blank"';
  const rating = Math.max(0, Math.min(5, Number(p.rating) || 0));
  const stars = rating ? `<span class="hp-stars" style="color:${d.badgeColor}" aria-label="Rated ${rating} out of 5">${"★".repeat(Math.round(rating))}${"☆".repeat(5 - Math.round(rating))}</span> <span class="hp-rating-num">${rating}/5</span>` : "";
  const list = (s: string, cls: string, title: string) => {
    const items = s.split("\n").map((x) => x.trim()).filter(Boolean);
    return items.length ? `<div class="${cls}"><strong>${title}</strong><ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>` : "";
  };
  const style = [
    `--hp-accent:${d.accent}`, `--hp-btn:${d.buttonColor}`, `--hp-btn-text:${d.buttonTextColor}`,
    `background:${d.background}`, `border-color:${d.borderColor}`, `border-radius:${d.radius}px`,
    `text-align:${d.align}`, `--hp-img:${IMG_W[d.imageSize]}px`,
  ].join(";");
  const image = img
    ? `<a class="hp-product-image" href="${esc(url)}" ${rel}><img src="${esc(img)}" alt="${esc(p.imageAlt || p.name)}" loading="lazy" /></a>`
    : "";
  const body = [
    p.badge ? `<span class="hp-badge" style="background:${d.badgeColor}">${esc(p.badge)}</span>` : "",
    `<p class="hp-product-name"><a href="${esc(url)}" ${rel}>${esc(p.name)}</a></p>`,
    d.showRating && stars ? `<p class="hp-product-rating">${stars}</p>` : "",
    d.showDescription && p.description ? `<p class="hp-product-desc">${esc(p.description)}</p>` : "",
    d.showProsCons && d.layout !== "compact" ? `<div class="hp-proscons">${list(p.pros, "hp-pros", "Pros")}${list(p.cons, "hp-cons", "Cons")}</div>` : "",
    `<div class="hp-product-cta">${d.showPrice && p.price ? `<span class="hp-price">${esc(p.price)}</span>` : ""}<a class="hp-btn" href="${esc(url)}" ${rel}>${esc(p.buttonText || "Check price")}</a></div>`,
  ].join("");
  return `<div class="hp-product hp-product--${d.layout}${d.shadow ? " hp-shadow" : ""}" style="${style}">${image}<div class="hp-product-body">${body}</div></div>`;
}
