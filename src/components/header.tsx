import Link from "next/link";
import { getMenu } from "@/lib/nav";
import { Logo } from "./logo";

export async function Header() {
  const nav = await getMenu("header");
  return (
    <header className="sticky top-0 z-30 border-b border-mist bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" aria-label="Herbal Essentials Pro home">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 overflow-x-auto text-sm font-medium">
          {nav.map((n) => (
            <Link
              key={`${n.url}-${n.label}`}
              href={n.url}
              target={n.newTab ? "_blank" : undefined}
              className="whitespace-nowrap rounded-full px-3 py-2 text-slate transition hover:bg-mist hover:text-leaf"
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
