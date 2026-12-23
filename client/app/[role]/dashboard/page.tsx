"use client";
import Link from "next/link";
import DashboardData from "../../dashboard-data";
import { useEffect, useState, use } from "react";
export default function Dashboard({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = use(params);
  const [message, setMessage] = useState("Loading your dashboard…");
  const [allowed, setAllowed] = useState(false);
  const [googleConnected, setGoogleConnected] = useState<boolean | null>(null);
  const [connectionError, setConnectionError] = useState("");
  const [linking, setLinking] = useState(false);
  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    setGoogleConnected(null);
    setConnectionError("");
    async function loadConnections() {
      try {
        const response = await fetch("/api/private/connections", {
          cache: "no-store",
        });
        if (!response.ok)
          throw new Error(
            "Unable to check Google connection. Please refresh to try again.",
          );
        const data = await response.json();
        if (!cancelled) setGoogleConnected(data.googleConnected);
      } catch (error) {
        if (!cancelled)
          setConnectionError(
            error instanceof Error ? error.message : "Connection check failed",
          );
      }
    }
    void loadConnections();
    return () => {
      cancelled = true;
    };
  }, [allowed, role]);
  useEffect(() => {
    setAllowed(false);
    if (!["attendee", "organizer", "admin"].includes(role)) {
      setMessage("Page not found");
      return;
    }
    let cancelled = false;
    fetch("/api/private/" + role)
      .then(async (response) => {
        const data = await response.json();
        if (cancelled) return;
        if (response.status === 401) {
          location.replace(
            "/login?next=" + encodeURIComponent("/" + role + "/dashboard"),
          );
          return;
        }
        setAllowed(response.ok);
        setMessage(data.message);
      })
      .catch(() => {
        if (!cancelled)
          setMessage("Unable to load. Please refresh to try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [role]);
  async function logout() {
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (response.ok) location.assign("/login");
      else setMessage("Logout failed. Please try again.");
    } catch {
      setMessage("Server unavailable. Please try logging out again.");
    }
  }
  async function linkGoogle() {
    setLinking(true);
    try {
      const response = await fetch("/api/auth/link-social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "google",
          callbackURL: location.origin + "/" + role + "/dashboard?linked=1",
          errorCallbackURL: location.origin + "/login",
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.url)
        throw new Error(
          "Unable to link Google. Log in again, then retry with the same email address.",
        );
      location.assign(data.url);
    } catch (error) {
      setConnectionError(
        error instanceof Error ? error.message : "Linking failed",
      );
      setLinking(false);
    }
  }
  return (
    <section>
      <h1>{allowed ? `${role} dashboard` : "Your workspace"}</h1>
      <p role="status">{message}</p>
      {allowed && (
        <>
          {connectionError && <p role="alert">{connectionError}</p>}
          {googleConnected === null && !connectionError && (
            <p role="status">Checking Google connection...</p>
          )}
          {googleConnected === true && <p>Google connected</p>}
          {googleConnected === false && (
            <>
              <p>
                To use Google with this account, link a verified Google account
                with the same email.
              </p>
              <button
                className="secondary"
                disabled={linking}
                onClick={linkGoogle}
              >
                {linking ? "Opening Google..." : "Link Google"}
              </button>
            </>
          )}
        </>
      )}
      {allowed && role === "organizer" && (
        <p>
          <Link href="/organizer/events">Manage your events</Link>
        </p>
      )}
      {allowed && role === "attendee" && (
        <p>
          <Link href="/attendee/bookings">Your bookings</Link>
        </p>
      )}
      {allowed && <DashboardData role={role} />}
      <button onClick={logout}>Log out</button>
    </section>
  );
}
