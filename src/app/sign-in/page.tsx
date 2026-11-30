import type { Metadata } from "next";
import Link from "next/link";
import { LoginShell } from "../_login/shell";
import { emailEnabled } from "@/lib/email";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Log In", robots: { index: false } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const canReset = emailEnabled();
  return (
    <LoginShell nav={canReset ? <Link href="/lost-password">Lost your password?</Link> : null}>
      {sp.loggedout && <p className="message">You are now logged out.</p>}
      {sp.reset && <p className="message success">Your password has been reset. Log in with your new password.</p>}
      <SignInForm initialMode={sp.action === "register" ? "up" : "in"} redirectTo={sp.redirect_to?.startsWith("/") ? sp.redirect_to : "/admin"} />
    </LoginShell>
  );
}
