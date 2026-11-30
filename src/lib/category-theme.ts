/** Visual identity per category: accent colours used for chips, tags and card accents. */
export type CategoryTheme = { label: string; chip: string; dot: string; soft: string };

const THEMES: Record<string, CategoryTheme> = {
  benefits: { label: "Benefits", chip: "bg-emerald-100 text-emerald-800", dot: "bg-emerald-500", soft: "from-emerald-50" },
  guides: { label: "Guides", chip: "bg-amber-100 text-amber-800", dot: "bg-amber-500", soft: "from-amber-50" },
  "side-effects": { label: "Side Effects", chip: "bg-rose-100 text-rose-800", dot: "bg-rose-500", soft: "from-rose-50" },
  wellness: { label: "Wellness", chip: "bg-violet-100 text-violet-800", dot: "bg-violet-500", soft: "from-violet-50" },
};

const FALLBACK: CategoryTheme = { label: "Article", chip: "bg-lime-100 text-lime-800", dot: "bg-lime-500", soft: "from-lime-50" };

export function categoryTheme(slug: string | null | undefined): CategoryTheme {
  if (!slug) return FALLBACK;
  return (
    THEMES[slug] ?? {
      ...FALLBACK,
      label: slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    }
  );
}
