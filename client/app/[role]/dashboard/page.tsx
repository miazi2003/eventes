"use client";
import { useEffect, useState, use } from "react";
export default function Dashboard({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = use(params);
  const [message, setMessage] = useState("Loading your dashboard…");
  const [allowed, setAllowed] = useState(false);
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
  return (
    <section>
      <h1>{allowed ? `${role} dashboard` : "Your workspace"}</h1>
      <p role="status">{message}</p>
      <button onClick={logout}>Log out</button>
    </section>
  );
}
