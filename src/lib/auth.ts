import { betterAuth } from "better-auth";
import { isNull } from "drizzle-orm";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { emailEnabled, resetPasswordEmail, sendEmail } from "@/lib/email";
import { SITE } from "@/lib/site";

const adminEmails = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

// On Vercel, fall back to the URLs it provides when BETTER_AUTH_URL isn't set.
const vercelUrl = (host?: string) => (host ? `https://${host}` : undefined);
const baseURL =
  process.env.BETTER_AUTH_URL ?? vercelUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL);
const trustedOrigins = [
  process.env.BETTER_AUTH_URL,
  SITE.url,
  vercelUrl(process.env.VERCEL_PROJECT_PRODUCTION_URL),
  vercelUrl(process.env.VERCEL_URL),
  vercelUrl(process.env.VERCEL_BRANCH_URL),
].filter((o): o is string => Boolean(o));

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL,
  trustedOrigins,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    // Public sign-up is off by default; only emails in ADMIN_EMAILS may register.
    disableSignUp: process.env.ALLOW_SIGNUP !== "true" && adminEmails.length === 0,
    // "Lost your password?" works only when an email service is configured.
    ...(emailEnabled()
      ? {
          resetPasswordTokenExpiresIn: 3600,
          revokeSessionsOnPasswordReset: true,
          sendResetPassword: async ({ user, url }: { user: { email: string; name: string }; url: string }) => {
            await sendEmail({ to: user.email, ...resetPasswordEmail(user.name || user.email, url) });
          },
        }
      : {}),
  },
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "reader", input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (u) => {
          const isAdmin = adminEmails.includes(u.email.toLowerCase());
          if (!isAdmin && process.env.ALLOW_SIGNUP !== "true") {
            throw new Error("Sign-up is restricted");
          }
          return { data: { ...u, role: isAdmin ? "admin" : "reader" } };
        },
        // The first administrator becomes the author of starter posts that have none.
        after: async (u) => {
          if ((u as { role?: string }).role !== "admin") return;
          await db.update(schema.post).set({ authorId: u.id }).where(isNull(schema.post.authorId));
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/** WordPress-style roles. "reader" is WordPress's Subscriber. */
export const ROLES = {
  admin: "Administrator",
  editor: "Editor",
  author: "Author",
  contributor: "Contributor",
  reader: "Subscriber",
} as const;
export type Role = keyof typeof ROLES;
const RANK: Record<Role, number> = { reader: 0, contributor: 1, author: 2, editor: 3, admin: 4 };

/** WordPress capabilities, mapped to the lowest role that has them. */
export const CAPS = {
  read: "reader",
  edit_posts: "contributor",
  publish_posts: "author",
  upload_files: "author",
  edit_others_posts: "editor",
  edit_pages: "editor",
  manage_categories: "editor",
  manage_products: "editor",
  manage_redirects: "editor",
  edit_theme_options: "admin",
  list_users: "admin",
  manage_options: "admin",
  import: "admin",
} as const satisfies Record<string, Role>;
export type Cap = keyof typeof CAPS;
export function can(u: unknown, cap: Cap) {
  return hasRole(u, CAPS[cap]);
}

export function roleOf(u: unknown): Role {
  const r = (u as { role?: string } | undefined)?.role;
  return r && r in ROLES ? (r as Role) : "reader";
}
export function hasRole(u: unknown, min: Role) {
  return RANK[roleOf(u)] >= RANK[min];
}

/** The signed-in user if they have at least `min` role, else null. */
export async function requireRole(min: Role) {
  const s = await getSession();
  if (!s || !hasRole(s.user, min)) return null;
  return { ...s, role: roleOf(s.user) };
}

export async function requireAdmin() {
  return requireRole("admin");
}
