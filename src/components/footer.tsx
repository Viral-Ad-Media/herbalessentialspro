import Link from "next/link";
import { getFooterWidgets } from "@/lib/nav";
import { getSettings } from "@/lib/settings";
import { Logo } from "./logo";

export async function Footer() {
  const [widgets, settings] = await Promise.all([getFooterWidgets(), getSettings()]);
  return (
    <footer className="mt-20 bg-ink text-white/80">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-3">
        {widgets.map((w, i) => (
          <div key={i} className="text-sm leading-relaxed">
            {i === 0 && (
              <div className="mb-4 inline-block rounded-xl bg-white p-3">
                <Logo />
              </div>
            )}
            {w.title && <h3 className="mb-3 font-semibold text-white">{w.title}</h3>}
            {w.type === "text" ? (
              w.content.split(/\n{2,}/).map((p, j) => <p key={j} className={j ? "mt-3" : ""}>{p}</p>)
            ) : (
              <ul className="space-y-2">
                {w.links.map((l) => (
                  <li key={`${l.url}-${l.label}`}>
                    <Link className="hover:text-mint" href={l.url} target={l.newTab ? "_blank" : undefined}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">
        © {new Date().getFullYear()} {settings.blogname}
      </div>
    </footer>
  );
}
