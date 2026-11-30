"use client";

import { useEffect, useState } from "react";

/** Thin bar under the header that fills as the reader moves through the article. */
export function ReadingProgress({ targetId }: { targetId: string }) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const done = Math.min(Math.max(-r.top / (total > 0 ? total : 1), 0), 1);
      setPct(done * 100);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [targetId]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 bg-transparent" aria-hidden="true">
      <div className="h-full bg-gradient-to-r from-leaf to-leaf-bright transition-[width] duration-150" style={{ width: `${pct}%` }} />
    </div>
  );
}
