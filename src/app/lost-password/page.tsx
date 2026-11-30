import type { Metadata } from "next";
import Link from "next/link";
import { LoginShell } from "../_login/shell";
import { emailEnabled } from "@/lib/email";
import { LostPasswordForm } from "./form";

export const metadata: Metadata = { title: "Lost Password", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function LostPasswordPage() {
  return (
    <LoginShell nav={<Link href="/sign-in">Log in</Link>}>
      {emailEnabled() ? (
        <>
          <p className="message">Please enter your email address. You will receive an email message with instructions on how to reset your password.</p>
          <LostPasswordForm />
        </>
      ) : (
        <div id="login_error">
          Password reset emails aren&apos;t set up on this site yet. An administrator can add a <code>RESEND_API_KEY</code>, or set a new password for you from <b>Users</b> in the dashboard.
        </div>
      )}
    </LoginShell>
  );
}
