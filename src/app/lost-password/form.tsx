"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LostPasswordForm() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const email = String(new FormData(e.currentTarget).get("email"));
    const res = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setBusy(false);
    if (res.error) return setError(res.error.message ?? "Couldn't send the email. Try again.");
    setSent(true);
  }

  if (sent) return <p className="message success">If that address belongs to an account, a reset link is on its way. Check your email for the confirmation link.</p>;
  return (
    <>
      {error && <div id="login_error"><b>Error:</b> {error}</div>}
      <form onSubmit={onSubmit} name="lostpasswordform">
        <p><label htmlFor="user_login">Email Address</label><input id="user_login" name="email" type="email" required autoComplete="email" /></p>
        <p className="submit"><button className="button-primary" disabled={busy}>{busy ? "Sending…" : "Get New Password"}</button></p>
      </form>
    </>
  );
}
