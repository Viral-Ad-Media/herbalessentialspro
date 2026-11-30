"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const newPassword = String(f.get("pass1"));
    if (newPassword !== String(f.get("pass2"))) return setError("The passwords do not match.");
    setBusy(true);
    setError("");
    const res = await authClient.resetPassword({ newPassword, token });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "This link is invalid or has expired.");
    router.push("/sign-in?reset=1");
  }

  return (
    <>
      {error && <div id="login_error"><b>Error:</b> {error}</div>}
      <form onSubmit={onSubmit} name="resetpassform">
        <p><label htmlFor="pass1">New password</label><input id="pass1" name="pass1" type="password" required minLength={8} autoComplete="new-password" /></p>
        <p className="description">Use at least 8 characters. Mix upper and lower case letters, numbers and symbols for a strong password.</p>
        <p><label htmlFor="pass2">Confirm new password</label><input id="pass2" name="pass2" type="password" required minLength={8} autoComplete="new-password" /></p>
        <p className="submit"><button className="button-primary" disabled={busy}>{busy ? "Saving…" : "Save Password"}</button></p>
      </form>
    </>
  );
}
