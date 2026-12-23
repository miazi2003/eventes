"use client";
import { useEffect, useState } from "react";
import { getDashboardPath } from "./redirect";
export default function AuthForm({ register = false }: { register?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function completeLogin() {
    const response = await fetch("/api/private/me");
    const user = await response.json();
    if (!response.ok) throw new Error(user.message);
    location.assign(
      getDashboardPath(
        new URLSearchParams(location.search).get("next"),
        user.role,
      ),
    );
  }
  useEffect(() => {
    const oauthError = new URLSearchParams(location.search).get("error");
    if (oauthError) {
      setError(
        oauthError === "account_not_linked"
          ? "Google is not linked. Log in with your existing email and password, then choose Link Google in your dashboard."
          : "Google sign-in or linking could not be completed. Log in with your existing method and try again.",
      );
      return;
    }
    if (new URLSearchParams(location.search).has("complete")) {
      setBusy(true);
      completeLogin().catch((e) => {
        setError(e.message);
        setBusy(false);
      });
    }
  }, []);
  async function handleEmailSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      const response = await fetch(
        "/api/auth/" + (register ? "sign-up/email" : "sign-in/email"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: data.get("name"),
            email: data.get("email"),
            password: data.get("password"),
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to sign in");
      await completeLogin();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again");
      setBusy(false);
    }
  }
  async function handleGoogleLogin() {
    setBusy(true);
    setError("");
    try {
      const next = new URLSearchParams(location.search).get("next");
      const response = await fetch("/api/auth/sign-in/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          errorCallbackURL: location.origin + "/login",
          callbackURL:
            location.origin +
            "/login?complete=1" +
            (next ? "&next=" + encodeURIComponent(next) : ""),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.url)
        throw new Error(result.message || "Google login unavailable");
      location.assign(result.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again");
      setBusy(false);
    }
  }
  return (
    <section>
      <h1>{register ? "Your next chapter starts here." : "Welcome back."}</h1>
      <p>
        {register
          ? "Create your Eventee account."
          : "Log in to your Eventee account."}
      </p>
      <form onSubmit={handleEmailSubmit}>
        {register && (
          <label>
            Name
            <input name="name" autoComplete="name" required />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={8}
            autoComplete={register ? "new-password" : "current-password"}
            required
          />
        </label>
        <button disabled={busy}>
          {busy ? "Please wait…" : register ? "Create account" : "Log in"}
        </button>
      </form>
      <button className="secondary" disabled={busy} onClick={handleGoogleLogin}>
        Continue with Google
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
