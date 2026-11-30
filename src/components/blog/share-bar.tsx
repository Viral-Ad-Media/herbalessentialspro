"use client";

import { useState } from "react";

const icons = {
  x: "M4 4l16 16M20 4L4 20",
  facebook: "M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z",
  pinterest: "M12 3a9 9 0 0 0-3.3 17.4c-.1-.8 0-1.9.2-2.7l1.3-5.4s-.3-.7-.3-1.6c0-1.5.9-2.7 2-2.7.9 0 1.4.7 1.4 1.6 0 1-.6 2.4-.9 3.7-.3 1.1.6 2 1.7 2 2 0 3.5-2.1 3.5-5.2 0-2.7-2-4.6-4.8-4.6-3.3 0-5.2 2.5-5.2 5 0 1 .4 2 .9 2.6",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
};

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Share links. `vertical` is the sticky rail beside the article on desktop. */
export function ShareBar({ url, title, image, vertical = false }: { url: string; title: string; image?: string | null; vertical?: boolean }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { label: "Share on X", href: `https://x.com/intent/post?url=${u}&text=${t}`, d: icons.x },
    { label: "Share on Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, d: icons.facebook },
    {
      label: "Save to Pinterest",
      href: `https://pinterest.com/pin/create/button/?url=${u}&description=${t}${image ? `&media=${encodeURIComponent(image)}` : ""}`,
      d: icons.pinterest,
    },
  ];
  const btn = "grid h-10 w-10 place-items-center rounded-full bg-white text-slate ring-1 ring-black/10 transition hover:bg-leaf hover:text-white hover:ring-leaf";
  return (
    <div className={`flex items-center gap-2 ${vertical ? "flex-col" : ""}`}>
      <span className={`text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-muted ${vertical ? "mb-1 [writing-mode:vertical-rl] rotate-180" : "mr-1"}`}>
        Share
      </span>
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.label} title={l.label} className={btn}>
          <Icon d={l.d} />
        </a>
      ))}
      <button
        type="button"
        className={btn}
        aria-label="Copy link"
        title={copied ? "Copied" : "Copy link"}
        onClick={() => {
          navigator.clipboard?.writeText(url).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          });
        }}
      >
        {copied ? <span className="text-xs font-bold">✓</span> : <Icon d={icons.link} />}
      </button>
    </div>
  );
}
