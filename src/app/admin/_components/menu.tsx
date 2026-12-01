"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon, type IconName } from "./icons";

export type MenuEntry = {
  href: string;
  label: string;
  icon: IconName;
  badge?: number;
  /** Other paths that should highlight this menu. */
  match?: string[];
  sub?: { href: string; label: string }[];
};

export function AdminMenu({ items }: { items: (MenuEntry | "separator")[] }) {
  const path = usePathname();
  const search = useSearchParams();
  const full = search.toString() ? `${path}?${search}` : path;
  const isIn = (m: MenuEntry) =>
    [m.href, ...(m.match ?? []), ...(m.sub ?? []).map((s) => s.href)].some((h) =>
      h === "/admin" ? path === "/admin" : path === h.split("?")[0] || path.startsWith(h.split("?")[0] + "/"),
    );
  return (
    <nav className="wp-menu" aria-label="Main menu">
      <ul>
        {items.map((m, i) => {
          if (m === "separator") return <li key={`sep${i}`} className="separator" />;
          const current = isIn(m);
          // Pick the most specific matching submenu entry.
          const sub = m.sub ?? [];
          const activeSub =
            sub.find((s) => s.href === full) ??
            sub
              .filter((s) => !s.href.includes("?") && (path === s.href || path.startsWith(s.href + "/")))
              .sort((a, b) => b.href.length - a.href.length)[0];
          return (
            <li key={m.href} className={`menu-top${current ? " current" : ""}`}>
              <Link href={m.href} aria-current={current ? "page" : undefined}>
                <Icon name={m.icon} />
                <span>
                  {m.label}
                  {m.badge ? <span className="count">{m.badge}</span> : null}
                </span>
              </Link>
              {current && sub.length > 0 && (
                <ul className="submenu">
                  {sub.map((s) => (
                    <li key={s.href}>
                      <Link href={s.href} className={s === activeSub ? "current" : undefined}>{s.label}</Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
