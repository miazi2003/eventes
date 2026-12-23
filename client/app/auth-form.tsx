"use client";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { useEffect, useState } from "react";
import { getDashboardPath } from "./redirect";
import LoadingSkeleton from "./loading-skeleton";
export default function AuthForm({ register = false }: { register?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [next, setNext] = useState("");
  const [completingLogin, setCompletingLogin] = useState(false);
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
    setNext(new URLSearchParams(location.search).get("next") || "");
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
      setCompletingLogin(true);
      completeLogin().catch((e) => {
        setError(e.message);
        setBusy(false);
        setCompletingLogin(false);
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
  if (completingLogin) return <LoadingSkeleton variant="form" label="Completing sign-in" />;
  return (
    <section className="auth-layout">
    <div className="auth-panel">
      <h1>{register ? "Create an account" : "Log in to Eventee"}</h1>
      <p>
        {register
          ? "Create your Eventee account."
          : "Log in to your Eventee account."}
      </p>
      <form onSubmit={handleEmailSubmit}>
        {register && (
          <label>
            Name
            <Input name="name" autoComplete="name" required />
          </label>
        )}
        <label>
          Email
          <Input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <span className="password-field">
          <Input
            name="password"
            type={showPassword ? "text" : "password"}
            minLength={8}
            autoComplete={register ? "new-password" : "current-password"}
            required
          />
          <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button>
          </span>
        </label>
        <Button disabled={busy}>
          {busy ? "Please wait…" : register ? "Create account" : "Log in"}
        </Button>
      </form>
      <Button className="secondary" disabled={busy} onClick={handleGoogleLogin}>
        Continue with Google
      </Button>
      <p className="auth-switch">
        {register ? "Already have an account?" : "New to Eventee?"}{" "}
        <a href={(register ? "/login" : "/register") + (next ? "?next=" + encodeURIComponent(next) : "")}>
          {register ? "Log in" : "Create an account"}
        </a>
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
    <div className="auth-image" aria-hidden="true" />
    </section>
  );
}
