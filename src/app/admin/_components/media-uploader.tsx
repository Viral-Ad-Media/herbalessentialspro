"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_SERVER_UPLOAD, uploadOne } from "./media-picker";

export function NewMediaUploader({ blobEnabled }: { blobEnabled: boolean }) {
  const router = useRouter();
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    let ok = 0;
    for (const f of Array.from(files)) {
      if (!blobEnabled && f.size > MAX_SERVER_UPLOAD) {
        setLog((l) => [...l, `✕ ${f.name}: over 3 MB. Add a Vercel Blob store (BLOB_READ_WRITE_TOKEN) to upload bigger files.`]);
        continue;
      }
      try {
        await uploadOne(f, blobEnabled);
        ok++;
        setLog((l) => [...l, `✓ ${f.name}`]);
      } catch (e) {
        setLog((l) => [...l, `✕ ${f.name}: ${e instanceof Error ? e.message : "failed"}`]);
      }
    }
    setBusy(false);
    if (ok) router.refresh();
  }

  return (
    <>
      <div className="upload-ui" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}>
        <h2>Drop files to upload</h2>
        <p>or</p>
        <label className="button button-large">
          Select Files
          <input type="file" multiple accept="image/*,application/pdf,video/mp4" hidden onChange={(e) => onFiles(e.target.files)} />
        </label>
        <p className="description" style={{ marginTop: 16 }}>Maximum upload file size: {blobEnabled ? "500 MB" : "3 MB (add Vercel Blob for larger files)"}.</p>
      </div>
      {busy && <p>Uploading…</p>}
      {log.length > 0 && (
        <div className="postbox" style={{ marginTop: 16 }}>
          <div className="inside">{log.map((l, i) => <div key={i}>{l}</div>)}</div>
          <div className="inside"><Link className="button-primary" href="/admin/media">Go to Media Library</Link></div>
        </div>
      )}
    </>
  );
}
