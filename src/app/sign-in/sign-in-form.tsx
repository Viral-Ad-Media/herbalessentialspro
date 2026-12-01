"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn, signUp } from "@/lib/auth-client";

export function SignInForm({ initialMode, redirectTo }: { initialMode: "in" | "up"; redirectTo: string }) {
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    const res =
      mode === "in"
        ? await signIn.email({ email, password, rememberMe: f.get("rememberme") === "on" })
        : await signUp.email({ email, password, name: String(f.get("name") || email.split("@")[0]) });
    setBusy(false);
    if (res.error) {
      return setError(mode === "in" ? "The email address or password you entered is incorrect." : (res.error.message ?? "Registration failed."));
    }
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <>
      {error && <div id="login_error"><b>Error:</b> {error}</div>}
      {mode === "up" && <p className="message">Register for this site. Only approved email addresses can create an account.</p>}
      <form onSubmit={onSubmit} name="loginform">
        {mode === "up" && (
          <p><label htmlFor="user_name">Name</label><input id="user_name" name="name" type="text" autoComplete="name" /></p>
        )}
        <p><label htmlFor="user_login">Email Address</label><input id="user_login" name="email" type="email" required autoComplete="email" /></p>
        <p>
          <label htmlFor="user_pass">Password</label>
          <input id="user_pass" name="password" type="password" required minLength={8} autoComplete={mode === "in" ? "current-password" : "new-password"} />
        </p>
        {mode === "in" && (
          <p className="forgetmenot"><input name="rememberme" type="checkbox" id="rememberme" defaultChecked /> <label htmlFor="rememberme" style={{ fontSize: 12, margin: 0 }}>Remember Me</label></p>
        )}
        <p className="submit">
          <button className="button-primary" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Log In" : "Register"}</button>
        </p>
      </form>
      <p id="nav" style={{ marginBottom: -16 }}>
        <button type="button" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(null); }} style={{ background: "none", border: 0, padding: 0, color: "#50575e", cursor: "pointer", font: "inherit" }}>
          {mode === "in" ? "Register" : "Log in"}
        </button>
      </p>
    </>
  );
}
