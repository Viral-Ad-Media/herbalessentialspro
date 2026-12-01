"use client";

import { useMemo, useState } from "react";
import type { Product } from "@/db/schema";
import { DEFAULT_DESIGN, parseDesign, renderProduct, type ProductDesign } from "@/lib/content/product";
import { deleteProduct, saveProduct } from "../_actions/products";
import { MediaPicker, type MediaItem } from "./media-picker";

/** Affiliate product editor: details on the left, design controls and a live preview on the right. */
export function ProductForm({ product: p, media, blobEnabled }: { product: Product | null; media: MediaItem[]; blobEnabled: boolean }) {
  const [f, setF] = useState({
    name: p?.name ?? "", url: p?.url ?? "", imageUrl: p?.imageUrl ?? "", imageAlt: p?.imageAlt ?? "", price: p?.price ?? "",
    rating: p?.rating ?? "", badge: p?.badge ?? "", description: p?.description ?? "", pros: p?.pros ?? "", cons: p?.cons ?? "",
    buttonText: p?.buttonText ?? "Check price",
  });
  const [d, setD] = useState<ProductDesign>(parseDesign(p?.design));
  const [picker, setPicker] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const setDesign = <K extends keyof ProductDesign>(k: K, v: ProductDesign[K]) => setD({ ...d, [k]: v });
  const preview = useMemo(() => renderProduct({ id: p?.id ?? 0, ...f, imageUrl: f.imageUrl || null, design: JSON.stringify(d) }), [f, d, p?.id]);

  const color = (k: keyof ProductDesign, label: string) => (
    <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "6px 0" }}>
      {label}
      <input type="color" value={String(d[k])} onChange={(e) => setDesign(k, e.target.value as never)} />
    </label>
  );
  const toggle = (k: keyof ProductDesign, label: string) => (
    <label style={{ display: "flex", gap: 6, alignItems: "center", margin: "6px 0" }}>
      <input type="checkbox" checked={Boolean(d[k])} onChange={(e) => setDesign(k, e.target.checked as never)} /> {label}
    </label>
  );

  return (
    <form action={saveProduct.bind(null, p?.id ?? null)}>
      <input type="hidden" name="design" value={JSON.stringify(d)} />
      <input type="hidden" name="imageUrl" value={f.imageUrl} />
      <div className="post-body" style={{ gridTemplateColumns: "minmax(0,1fr) 340px" }}>
        <div>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Product details</h2></div>
            <div className="inside">
              <table className="form-table" style={{ marginTop: 0 }}><tbody>
                <tr><th><label htmlFor="p-name">Product name</label></th><td><input id="p-name" name="name" type="text" className="large-text" value={f.name} onChange={set("name")} required /></td></tr>
                <tr><th><label htmlFor="p-url">Affiliate URL</label></th><td><input id="p-url" name="url" type="url" className="large-text" value={f.url} onChange={set("url")} placeholder="https://www.amazon.com/dp/…?tag=yourtag-20" required /><p className="description">The image, name and button all link here.</p></td></tr>
                <tr>
                  <th>Product image</th>
                  <td>
                    {f.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={f.imageUrl} alt="" style={{ width: 120, height: 120, objectFit: "contain", background: "#fff", border: "1px solid #dcdcde", display: "block", marginBottom: 8 }} />
                    )}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button type="button" className="button" onClick={() => setPicker(true)}>{f.imageUrl ? "Replace image" : "Choose or upload image"}</button>
                      {f.imageUrl && <button type="button" className="button-link-delete" onClick={() => setF({ ...f, imageUrl: "" })}>Remove</button>}
                    </div>
                    <p><input type="text" className="large-text" value={f.imageUrl} onChange={set("imageUrl")} placeholder="…or paste an image URL" aria-label="Image URL" /></p>
                    <p><label>Alt text <input name="imageAlt" type="text" className="large-text" value={f.imageAlt} onChange={set("imageAlt")} /></label></p>
                  </td>
                </tr>
                <tr><th><label htmlFor="p-price">Price</label></th><td><input id="p-price" name="price" type="text" value={f.price} onChange={set("price")} placeholder="$12.99" /></td></tr>
                <tr><th><label htmlFor="p-rating">Rating (0–5)</label></th><td><input id="p-rating" name="rating" type="number" min={0} max={5} step={0.1} className="small-text" value={f.rating} onChange={set("rating")} /></td></tr>
                <tr><th><label htmlFor="p-badge">Badge</label></th><td><input id="p-badge" name="badge" type="text" value={f.badge} onChange={set("badge")} placeholder="Best overall" /></td></tr>
                <tr><th><label htmlFor="p-desc">Short description</label></th><td><textarea id="p-desc" name="description" rows={3} className="large-text" value={f.description} onChange={set("description")} /></td></tr>
                <tr><th><label htmlFor="p-pros">Pros</label></th><td><textarea id="p-pros" name="pros" rows={3} className="large-text" value={f.pros} onChange={set("pros")} placeholder="One per line" /></td></tr>
                <tr><th><label htmlFor="p-cons">Cons</label></th><td><textarea id="p-cons" name="cons" rows={3} className="large-text" value={f.cons} onChange={set("cons")} placeholder="One per line" /></td></tr>
                <tr><th><label htmlFor="p-btn">Button text</label></th><td><input id="p-btn" name="buttonText" type="text" value={f.buttonText} onChange={set("buttonText")} /></td></tr>
              </tbody></table>
            </div>
          </div>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Live preview</h2></div>
            <div className="inside prose-herbal" style={{ background: "#f7f8f3", padding: 16 }} dangerouslySetInnerHTML={{ __html: preview }} />
          </div>
        </div>
        <div>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Publish</h2></div>
            <div id="major-publishing-actions">
              {p ? <button className="submitdelete" formAction={deleteProduct.bind(null, p.id)} formNoValidate>Delete</button> : <span />}
              <button className="button-primary button-large">{p ? "Update" : "Save product"}</button>
            </div>
            {p && <div className="inside">Shortcode: <code>[product id=&quot;{p.id}&quot;]</code></div>}
          </div>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Design</h2></div>
            <div className="inside">
              <p><b>Layout</b></p>
              <div style={{ display: "flex", gap: 4 }}>
                {(["horizontal", "card", "compact"] as const).map((l) => (
                  <button type="button" key={l} className={d.layout === l ? "button-primary" : "button"} onClick={() => setDesign("layout", l)}>{l[0].toUpperCase() + l.slice(1)}</button>
                ))}
              </div>
              <p><b>Image size</b>{" "}
                <select value={d.imageSize} onChange={(e) => setDesign("imageSize", e.target.value as ProductDesign["imageSize"])}>
                  <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option>
                </select>
              </p>
              <p><b>Alignment</b>{" "}
                <select value={d.align} onChange={(e) => setDesign("align", e.target.value as ProductDesign["align"])}>
                  <option value="left">Left</option><option value="center">Center</option>
                </select>
              </p>
              <p><b>Corner radius</b> {d.radius}px<br />
                <input type="range" min={0} max={40} value={d.radius} onChange={(e) => setDesign("radius", Number(e.target.value))} style={{ width: "100%" }} aria-label="Corner radius" />
              </p>
              {color("background", "Background")}
              {color("borderColor", "Border")}
              {color("accent", "Title colour")}
              {color("buttonColor", "Button colour")}
              {color("buttonTextColor", "Button text")}
              {color("badgeColor", "Badge & stars")}
              {toggle("shadow", "Drop shadow")}
              {toggle("showPrice", "Show price")}
              {toggle("showRating", "Show rating")}
              {toggle("showDescription", "Show description")}
              {toggle("showProsCons", "Show pros & cons")}
              <p><button type="button" className="button-link" onClick={() => setD(DEFAULT_DESIGN)}>Reset design</button></p>
            </div>
          </div>
        </div>
      </div>
      {picker && (
        <MediaPicker
          title="Product image" button="Use this image" media={media} blobEnabled={blobEnabled}
          onClose={() => setPicker(false)}
          onSelect={([m]) => { setF({ ...f, imageUrl: m.url, imageAlt: f.imageAlt || m.alt || f.name }); setPicker(false); }}
        />
      )}
    </form>
  );
}
