"use client";
import { Button } from "../../../components/ui/button";
import Link from "next/link";
import DashboardLayout from "../../dashboard-layout";
import DashboardData from "../../dashboard-data";
import LoadingSkeleton from "../../loading-skeleton";
import { useEffect, useState, use } from "react";
export default function Dashboard({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = use(params);
  const [message, setMessage] = useState("");
  const [checkingAccess, setCheckingAccess] = useState(true);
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
    setCheckingAccess(true);
    if (!["attendee", "organizer", "admin"].includes(role)) {
      setMessage("Page not found");
      setCheckingAccess(false);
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
      })
      .finally(() => { if (!cancelled) setCheckingAccess(false); });
    return () => {
      cancelled = true;
    };
  }, [role]);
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
  if (checkingAccess) return <LoadingSkeleton variant="dashboard" label="Loading your dashboard" />;
  return (
    <DashboardLayout role={role} title="Overview">
      <div className="workspace-heading">
        <div>
          <h1>{allowed ? (role === "attendee" ? "Welcome to your bookings" : role === "organizer" ? "Your event workspace" : "Eventee overview") : "Your workspace"}</h1>
          {allowed && <p>{role === "attendee" ? "Keep track of your reservations and confirmed plans." : role === "organizer" ? "See how your events are doing and manage attendee bookings." : "Manage account access and keep an eye on payments."}</p>}
        </div>
        {allowed && role === "organizer" && <Button asChild><Link href="/organizer/events">Manage events</Link></Button>}
        {allowed && role === "attendee" && <Button asChild><Link href="/events">Browse events</Link></Button>}
      </div>
      <p role="status">{message}</p>
      {allowed && <DashboardData role={role} />}
      {allowed && (
        <section className="account-connections" aria-labelledby="connections-title">
          <h2 id="connections-title">Account connections</h2>
          {connectionError && <p role="alert">{connectionError}</p>}
          {googleConnected === null && !connectionError && (
            <LoadingSkeleton variant="account" label="Checking Google connection" />
          )}
          {googleConnected === true && <p>Google connected</p>}
          {googleConnected === false && (
            <>
              <p>
                To use Google with this account, link a verified Google account
                with the same email.
              </p>
              <Button
                className="secondary"
                disabled={linking}
                onClick={linkGoogle}
              >
                {linking ? "Opening Google..." : "Link Google"}
              </Button>
            </>
          )}
        </section>
      )}

    </DashboardLayout>
  );
}
