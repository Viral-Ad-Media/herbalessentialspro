"use client";

import { useEffect, useState } from "react";
import type { TocHeading } from "@/lib/toc";

/**
 * "In this article" list. Highlights the section in view.
 * Render it only when the post has the table of contents enabled.
 */
export function TableOfContents({ headings, variant = "card" }: { headings: TocHeading[]; variant?: "card" | "collapsible" }) {
  const [active, setActive] = useState<string | null>(headings[0]?.id ?? null);

  useEffect(() => {
    const els = headings.map((h) => document.getElementById(h.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [headings]);

  if (headings.length === 0) return null;

  const list = (
    <ol className="space-y-1 text-sm">
      {headings.map((h, i) => {
        const on = active === h.id;
        return (
          <li key={h.id} className={h.level === 3 ? "pl-7" : ""}>
            <a
              href={`#${h.id}`}
              className={`group flex items-start gap-3 rounded-xl px-3 py-2 transition ${on ? "bg-leaf/10 font-medium text-leaf" : "text-slate hover:bg-cream hover:text-leaf"}`}
            >
              {h.level === 2 && (
                <span className={`mt-0.5 font-mono text-[0.7rem] ${on ? "text-leaf-bright" : "text-muted/70"}`}>
                  {String(headings.filter((x, j) => x.level === 2 && j <= i).length).padStart(2, "0")}
                </span>
              )}
              <span className="leading-snug">{h.text}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );

  if (variant === "collapsible") {
    return (
      <details className="group rounded-2xl bg-white ring-1 ring-black/5 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer items-center justify-between px-5 py-4 font-semibold text-ink">
          <span className="flex items-center gap-2">
            <LeafIcon /> In this article
          </span>
          <span className="text-muted transition group-open:rotate-180" aria-hidden="true">⌄</span>
        </summary>
        <div className="px-2 pb-3">{list}</div>
      </details>
    );
  }

  return (
    <nav aria-label="Table of contents" className="rounded-3xl bg-white p-5 ring-1 ring-black/5">
      <p className="mb-3 flex items-center gap-2 px-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted">
        <LeafIcon /> In this article
      </p>
      {list}
    </nav>
  );
}

function LeafIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 text-leaf-bright" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15M5 19l8-8" />
    </svg>
  );
}
