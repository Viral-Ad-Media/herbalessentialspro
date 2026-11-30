import type { Metadata } from "next";
import Link from "next/link";
import { LoginShell } from "../_login/shell";
import { ResetPasswordForm } from "./form";

export const metadata: Metadata = { title: "Reset Password", robots: { index: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token, error } = await searchParams;
  const valid = token && !error;
  return (
    <LoginShell nav={<><Link href="/sign-in">Log in</Link>{" | "}<Link href="/lost-password">Request a new link</Link></>}>
      {valid ? (
        <>
          <p className="message">Enter your new password below.</p>
          <ResetPasswordForm token={token} />
        </>
      ) : (
        <div id="login_error">Your password reset link appears to be invalid or has expired. Please request a new link below.</div>
      )}
    </LoginShell>
  );
}
