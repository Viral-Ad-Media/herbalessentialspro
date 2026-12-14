import { useId } from "react";

export function Logo({ className = "" }: { className?: string }) {
  const g = `logo-${useId().replace(/:/g, "")}`;
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden="true">
        <defs>
          <linearGradient id={g} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#1ba865" />
            <stop offset="1" stopColor="#236622" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="32" fill={`url(#${g})`} />
        <path d="M15.5 48.5C13.5 30 27 15.5 50 13.5C51.5 35.5 37 50 15.5 48.5Z" fill="#f7f8f3" />
        <path d="M18.5 45.5L41 23" stroke={`url(#${g})`} strokeWidth="2.8" strokeLinecap="round" />
        <path d="M11.5 52.5L17 47" stroke="#f7f8f3" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="leading-none">
        <span className="block text-lg font-semibold tracking-tight text-leaf">Herbal</span>
        <span className="block text-[0.65rem] font-medium uppercase tracking-[0.2em] text-slate">
          Essentials Pro
        </span>
      </span>
    </span>
  );
}
