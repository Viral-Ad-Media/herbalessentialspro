import { cache } from "react";
import { db } from "@/db";
import { setting } from "@/db/schema";
import { SITE } from "./site";

/** Site options with their defaults (like wp_options). */
export const DEFAULT_SETTINGS = {
  blogname: SITE.name,
  blogdescription: SITE.tagline,
  posts_per_page: "12",
  /** Rank Math gate: posts need at least this score to be published. */
  seo_min_score: "80",
  /** "block" refuses to publish below the minimum; "warn" only shows a warning. */
  seo_enforcement: "block",
};
export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;

/** Reads every option once per request. Falls back to defaults when the DB isn't reachable (e.g. at build time). */
export const getSettings = cache(async (): Promise<Settings> => {
  if (!process.env.DATABASE_URL) return { ...DEFAULT_SETTINGS };
  try {
    const rows = await db.select().from(setting);
    const out = { ...DEFAULT_SETTINGS };
    for (const r of rows) if (r.key in out) out[r.key as SettingKey] = r.value;
    return out;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
});

export async function saveSettings(values: Partial<Settings>) {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) continue;
    await db.insert(setting).values({ key, value }).onConflictDoUpdate({ target: setting.key, set: { value } });
  }
}

export function seoPolicy(s: Settings) {
  const min = Math.min(100, Math.max(0, Number(s.seo_min_score) || 80));
  return { min, block: s.seo_enforcement !== "warn" };
}
