"use server";

import { generateId } from "better-auth";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { account, post, session, user } from "@/db/schema";
import { ROLES, type Role } from "@/lib/auth";
import { actionGuard, currentUser } from "../_lib/guard";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const asRole = (r: string): Role => (r in ROLES ? (r as Role) : "reader");

async function setPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  const [acc] = await db.select({ id: account.id }).from(account).where(and(eq(account.userId, userId), eq(account.providerId, "credential")));
  if (acc) await db.update(account).set({ password: hash, updatedAt: new Date() }).where(eq(account.id, acc.id));
  else await db.insert(account).values({ id: generateId(), accountId: userId, providerId: "credential", userId, password: hash });
}

export async function createUser(form: FormData) {
  await actionGuard("list_users");
  const email = str(form, "email").toLowerCase();
  const name = str(form, "name") || email.split("@")[0];
  const password = str(form, "password");
  const role = asRole(str(form, "role"));
  const back = (msg: string) => redirect(`/admin/users/new?error=${encodeURIComponent(msg)}`);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) back("Please enter a valid email address.");
  if (password.length < 8) back("The password must be at least 8 characters.");
  const [exists] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  if (exists) back("That email address is already registered.");
  const id = generateId();
  await db.insert(user).values({ id, name, email, role, emailVerified: true });
  await setPassword(id, password);
  revalidatePath("/admin/users");
  redirect("/admin/users?message=created");
}

export async function updateUser(id: string, form: FormData) {
  const me = await actionGuard("list_users");
  const role = asRole(str(form, "role"));
  if (id === me.id && role !== "admin") redirect(`/admin/users/${id}?error=${encodeURIComponent("You can't remove your own Administrator role.")}`);
  await db.update(user).set({ name: str(form, "name") || "User", role, updatedAt: new Date() }).where(eq(user.id, id));
  const pw = str(form, "password");
  if (pw) {
    if (pw.length < 8) redirect(`/admin/users/${id}?error=${encodeURIComponent("The password must be at least 8 characters.")}`);
    await setPassword(id, pw);
    await db.delete(session).where(eq(session.userId, id));
  }
  revalidatePath("/admin/users");
  redirect(`/admin/users/${id}?message=saved`);
}

export async function deleteUser(id: string) {
  const me = await actionGuard("list_users");
  if (id === me.id) redirect(`/admin/users?error=${encodeURIComponent("You can't delete your own account.")}`);
  // Like WordPress's "Attribute all content to": their posts move to you.
  await db.update(post).set({ authorId: me.id }).where(eq(post.authorId, id));
  await db.delete(user).where(eq(user.id, id));
  revalidatePath("/admin/users");
  redirect("/admin/users?message=removed");
}

export async function updateProfile(form: FormData) {
  const me = await currentUser();
  if (!me) redirect("/sign-in");
  await db.update(user).set({ name: str(form, "name") || me.name, updatedAt: new Date() }).where(eq(user.id, me.id));
  const pw = str(form, "password");
  if (pw) {
    if (pw.length < 8 || pw !== str(form, "password2")) redirect(`/admin/profile?error=${encodeURIComponent("Passwords must match and be at least 8 characters.")}`);
    await setPassword(me.id, pw);
  }
  redirect("/admin/profile?message=saved");
}
