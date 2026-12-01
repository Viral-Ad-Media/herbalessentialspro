import { redirect } from "next/navigation";
import { can, getSession, roleOf, type Cap, type Role } from "@/lib/auth";

export type AdminUser = { id: string; name: string; email: string; role: Role };

export async function currentUser(): Promise<AdminUser | null> {
  const s = await getSession();
  if (!s) return null;
  return { id: s.user.id, name: s.user.name, email: s.user.email, role: roleOf(s.user) };
}

/** For admin pages: the user, or a redirect when signed out / not allowed. */
export async function pageGuard(cap: Cap = "read"): Promise<AdminUser> {
  const u = await currentUser();
  if (!u) redirect("/sign-in");
  if (!can(u, cap)) redirect("/admin?denied=1");
  return u;
}

/** For server actions: the user, or an error. */
export async function actionGuard(cap: Cap): Promise<AdminUser> {
  const u = await currentUser();
  if (!u || !can(u, cap)) throw new Error("Sorry, you are not allowed to do that.");
  return u;
}
