"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { saveEditedImage } from "../_actions/media";

type Rect = { x: number; y: number; w: number; h: number };

/** WordPress's "Edit Image": rotate, flip, crop (drag on the image) and scale. Saves a new copy. */
export function ImageEditor({ id, url, mimeType }: { id: number; url: string; mimeType: string }) {
  const router = useRouter();
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [aspect, setAspect] = useState("free");
  const [scale, setScale] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => setImg(i);
    i.onerror = () => setError("Couldn't load this image for editing.");
    i.src = url;
  }, [url]);

  /** The rotated + flipped full image. */
  function transformed(): HTMLCanvasElement | null {
    if (!img) return null;
    const c = document.createElement("canvas");
    const side = rotate % 180 !== 0;
    c.width = side ? img.naturalHeight : img.naturalWidth;
    c.height = side ? img.naturalWidth : img.naturalHeight;
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((rotate * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    return c;
  }

  // Draw preview with crop overlay.
  useEffect(() => {
    const t = transformed();
    const view = canvas.current;
    if (!t || !view) return;
    const maxW = Math.min(900, view.parentElement?.clientWidth ?? 900);
    const k = Math.min(1, maxW / t.width, 560 / t.height);
    view.width = Math.round(t.width * k);
    view.height = Math.round(t.height * k);
    const ctx = view.getContext("2d")!;
    ctx.drawImage(t, 0, 0, view.width, view.height);
    if (crop) {
      ctx.fillStyle = "rgba(0,0,0,.5)";
      const r = { x: crop.x * k, y: crop.y * k, w: crop.w * k, h: crop.h * k };
      ctx.fillRect(0, 0, view.width, r.y);
      ctx.fillRect(0, r.y + r.h, view.width, view.height - r.y - r.h);
      ctx.fillRect(0, r.y, r.x, r.h);
      ctx.fillRect(r.x + r.w, r.y, view.width - r.x - r.w, r.h);
      ctx.strokeStyle = "#fff";
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w, r.h);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, rotate, flipH, flipV, crop]);

  function toImageCoords(e: React.PointerEvent<HTMLCanvasElement>) {
    const view = canvas.current!;
    const t = transformed()!;
    const rect = view.getBoundingClientRect();
    const k = t.width / rect.width;
    return { x: Math.max(0, Math.min(t.width, (e.clientX - rect.left) * k)), y: Math.max(0, Math.min(t.height, (e.clientY - rect.top) * k)) };
  }
  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    const p = toImageCoords(e);
    const w = p.x - drag.current.x;
    let h = p.y - drag.current.y;
    if (aspect !== "free") {
      const [a, b] = aspect.split(":").map(Number);
      h = Math.sign(h || 1) * Math.abs(w) * (b / a);
    }
    setCrop({ x: Math.min(drag.current.x, drag.current.x + w), y: Math.min(drag.current.y, drag.current.y + h), w: Math.abs(w), h: Math.abs(h) });
  }

  async function save() {
    const t = transformed();
    if (!t) return;
    setBusy(true);
    setError("");
    try {
      const c = crop && crop.w > 4 && crop.h > 4 ? crop : { x: 0, y: 0, w: t.width, h: t.height };
      const out = document.createElement("canvas");
      out.width = Math.max(1, Math.round((c.w * scale) / 100));
      out.height = Math.max(1, Math.round((c.h * scale) / 100));
      out.getContext("2d")!.drawImage(t, c.x, c.y, c.w, c.h, 0, 0, out.width, out.height);
      const type = mimeType === "image/png" ? "image/png" : mimeType === "image/webp" ? "image/webp" : "image/jpeg";
      const blob = await new Promise<Blob | null>((r) => out.toBlob(r, type, 0.9));
      if (!blob) throw new Error("Couldn't export the image.");
      const fd = new FormData();
      fd.append("file", new File([blob], `edited.${type.split("/")[1]}`, { type }));
      const res = await saveEditedImage(id, fd);
      router.push(`/admin/media?item=${res.id}&message=saved`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed. Images stored on another domain can't be edited in the browser.");
      setBusy(false);
    }
  }

  const t = img ? { w: rotate % 180 ? img.naturalHeight : img.naturalWidth, h: rotate % 180 ? img.naturalWidth : img.naturalHeight } : null;
  const outW = Math.round(((crop?.w || t?.w || 0) * scale) / 100);
  const outH = Math.round(((crop?.h || t?.h || 0) * scale) / 100);

  return (
    <div className="post-body">
      <div className="postbox">
        <div className="quicktags-toolbar" style={{ padding: 8 }}>
          <button type="button" onClick={() => setRotate((r) => (r + 270) % 360)}>⟲ Rotate left</button>
          <button type="button" onClick={() => setRotate((r) => (r + 90) % 360)}>⟳ Rotate right</button>
          <button type="button" onClick={() => setFlipH((f) => !f)}>⇋ Flip horizontal</button>
          <button type="button" onClick={() => setFlipV((f) => !f)}>⇵ Flip vertical</button>
          <button type="button" onClick={() => setCrop(null)} disabled={!crop}>Clear crop</button>
        </div>
        <div className="inside" style={{ textAlign: "center" }}>
          {!img && !error && <p>Loading…</p>}
          <canvas
            ref={canvas}
            style={{ maxWidth: "100%", cursor: "crosshair", touchAction: "none" }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = toImageCoords(e); setCrop(null); }}
            onPointerMove={onMove}
            onPointerUp={() => { drag.current = null; }}
          />
          <p className="description">Drag on the image to select an area to crop.</p>
        </div>
      </div>
      <div>
        <div className="postbox">
          <div className="postbox-header"><h2 className="hndle">Image Crop</h2></div>
          <div className="inside">
            <label>Aspect ratio{" "}
              <select value={aspect} onChange={(e) => setAspect(e.target.value)}>
                <option value="free">Free</option><option value="1:1">1:1 (square)</option><option value="16:9">16:9</option><option value="4:3">4:3</option><option value="3:2">3:2</option>
              </select>
            </label>
            {crop && <p>Selection: {Math.round(crop.w)} × {Math.round(crop.h)}</p>}
          </div>
        </div>
        <div className="postbox">
          <div className="postbox-header"><h2 className="hndle">Scale Image</h2></div>
          <div className="inside">
            <input type="range" min={10} max={100} value={scale} onChange={(e) => setScale(Number(e.target.value))} aria-label="Scale percent" style={{ width: "100%" }} />
            <p>{scale}% · output {outW} × {outH}px</p>
          </div>
        </div>
        {error && <div className="notice notice-error"><p>{error}</p></div>}
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="button-primary button-large" onClick={save} disabled={busy || !img}>{busy ? "Saving…" : "Save as new image"}</button>
          <a className="button button-large" href={`/admin/media?item=${id}`}>Cancel</a>
        </div>
      </div>
    </div>
  );
}
