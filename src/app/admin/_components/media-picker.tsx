"use client";

import { upload } from "@vercel/blob/client";
import { useMemo, useState } from "react";
import { registerBlobMedia, updateMediaMeta, uploadMedia } from "../_actions/media";

export type MediaItem = { id: number; url: string; filename: string; alt: string; mimeType: string; title: string };

/** Uploads one file: straight to Vercel Blob when it's configured (no size cap), else through the server (3 MB cap). */
export async function uploadOne(file: File, blobEnabled: boolean): Promise<MediaItem> {
  if (blobEnabled) {
    const blob = await upload(`uploads/${Date.now()}-${file.name}`, file, { access: "public", handleUploadUrl: "/api/admin/blob-upload" });
    return registerBlobMedia({ url: blob.url, filename: file.name, mimeType: file.type || "application/octet-stream", size: file.size });
  }
  const fd = new FormData();
  fd.append("file", file);
  return uploadMedia(fd);
}

export const MAX_SERVER_UPLOAD = 3 * 1024 * 1024;

type Props = {
  title: string;
  button: string;
  media: MediaItem[];
  blobEnabled: boolean;
  multiple?: boolean;
  canUpload?: boolean;
  onClose: () => void;
  onSelect: (items: MediaItem[]) => void;
  onUploaded?: (item: MediaItem) => void;
};

/** WordPress-style media modal: Upload files / Media Library tabs, details sidebar, select button. */
export function MediaPicker({ title, button, media, blobEnabled, multiple, canUpload = true, onClose, onSelect, onUploaded }: Props) {
  const [tab, setTab] = useState<"upload" | "library">("library");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [items, setItems] = useState(media);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const shown = useMemo(
    () => items.filter((m) => m.mimeType.startsWith("image/") && (!q || `${m.filename} ${m.alt} ${m.title}`.toLowerCase().includes(q.toLowerCase()))),
    [items, q],
  );
  const current = items.find((m) => m.id === selected[selected.length - 1]);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    for (const f of Array.from(files)) {
      if (!blobEnabled && f.size > MAX_SERVER_UPLOAD) {
        setError(`${f.name} is over 3 MB. Connect Vercel Blob (BLOB_READ_WRITE_TOKEN) for larger uploads.`);
        continue;
      }
      setBusy(`Uploading ${f.name}…`);
      try {
        const item = await uploadOne(f, blobEnabled);
        setItems((xs) => [item, ...xs]);
        setSelected((s) => (multiple ? [...s, item.id] : [item.id]));
        onUploaded?.(item);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed");
      }
    }
    setBusy("");
    setTab("library");
  }

  function toggle(id: number) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : multiple ? [...s, id] : [id]));
  }

  async function saveAlt(alt: string) {
    if (!current) return;
    setItems((xs) => xs.map((m) => (m.id === current.id ? { ...m, alt } : m)));
    await updateMediaMeta(current.id, { alt });
  }

  return (
    <>
      <div className="media-modal-backdrop" onClick={onClose} />
      <div className="media-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="media-modal-header">
          <h1>{title}</h1>
          <button type="button" className="media-modal-close" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        <div className="media-router">
          {canUpload && <button type="button" className={tab === "upload" ? "active" : ""} onClick={() => setTab("upload")}>Upload files</button>}
          <button type="button" className={tab === "library" ? "active" : ""} onClick={() => setTab("library")}>Media Library</button>
        </div>
        <div className="media-frame-content">
          {tab === "upload" ? (
            <div className="attachments-browser" style={{ gridColumn: "1 / -1", display: "grid", placeItems: "center" }}>
              <div
                className="upload-ui"
                style={{ width: "100%" }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}
              >
                <h2>Drop files to upload</h2>
                <p>or</p>
                <label className="button button-large" style={{ marginTop: 8 }}>
                  Select Files
                  <input type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
                </label>
                <p className="description" style={{ marginTop: 16 }}>
                  Maximum upload file size: {blobEnabled ? "500 MB" : "3 MB"}.
                </p>
                {busy && <p>{busy}</p>}
                {error && <p style={{ color: "#d63638" }}>{error}</p>}
              </div>
            </div>
          ) : (
            <>
              <div className="attachments-browser">
                <div style={{ display: "flex", justifyContent: "flex-end", padding: "12px 0 0" }}>
                  <input type="search" placeholder="Search media" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search media" />
                </div>
                {error && <p style={{ color: "#d63638" }}>{error}</p>}
                <div className="attachments">
                  {shown.map((m) => (
                    <button type="button" key={m.id} className={`attachment${selected.includes(m.id) ? " selected" : ""}`} onClick={() => toggle(m.id)} aria-pressed={selected.includes(m.id)} title={m.filename}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.url} alt={m.alt} loading="lazy" />
                    </button>
                  ))}
                </div>
                {shown.length === 0 && <p>No media items found.</p>}
              </div>
              <aside className="media-sidebar">
                {current ? (
                  <>
                    <h2>Attachment details</h2>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={current.url} alt="" style={{ width: "100%", maxHeight: 160, objectFit: "contain", background: "#fff" }} />
                    <p style={{ wordBreak: "break-all" }}><b>{current.filename}</b></p>
                    <label htmlFor="picker-alt">Alt Text</label>
                    <textarea id="picker-alt" rows={2} key={current.id} defaultValue={current.alt} onBlur={(e) => saveAlt(e.target.value)} />
                    <p className="description">Describe the image. Include the focus keyword where it fits naturally (Rank Math checks this).</p>
                  </>
                ) : (
                  <p style={{ marginTop: 24, color: "#646970" }}>Select an image to see its details.</p>
                )}
              </aside>
            </>
          )}
        </div>
        <div className="media-frame-toolbar">
          <button
            type="button"
            className="button-primary button-large"
            disabled={!selected.length}
            onClick={() => onSelect(selected.map((id) => items.find((m) => m.id === id)!).filter(Boolean))}
          >
            {button}{multiple && selected.length > 1 ? ` (${selected.length})` : ""}
          </button>
        </div>
      </div>
    </>
  );
}
