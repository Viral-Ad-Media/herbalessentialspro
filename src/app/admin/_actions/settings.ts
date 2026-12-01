"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { rescoreAll } from "@/lib/seo/score";
import { saveSettings, type Settings } from "@/lib/settings";
import { actionGuard } from "../_lib/guard";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function saveGeneral(form: FormData) {
  await actionGuard("manage_options");
  await saveSettings({ blogname: str(form, "blogname") || "My Site", blogdescription: str(form, "blogdescription") });
  revalidatePath("/", "layout");
  redirect("/admin/settings?message=saved");
}

export async function saveReading(form: FormData) {
  await actionGuard("manage_options");
  const n = Math.min(100, Math.max(1, Number(str(form, "posts_per_page")) || 12));
  await saveSettings({ posts_per_page: String(n) });
  revalidatePath("/", "layout");
  redirect("/admin/settings/reading?message=saved");
}

export async function saveSeoSettings(form: FormData) {
  await actionGuard("manage_options");
  const min = Math.min(100, Math.max(0, Number(str(form, "seo_min_score")) || 80));
  const values: Partial<Settings> = { seo_min_score: String(min), seo_enforcement: str(form, "seo_enforcement") === "warn" ? "warn" : "block" };
  await saveSettings(values);
  redirect("/admin/seo/settings?message=saved");
}

export async function rescore() {
  await actionGuard("edit_others_posts");
  await rescoreAll(db);
  revalidatePath("/admin", "layout");
  redirect("/admin/seo?message=rescored");
}
