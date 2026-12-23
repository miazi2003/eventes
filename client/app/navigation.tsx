"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
export default function Navigation() {
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/private/me", { cache: "no-store" })
      .then(async (response) => {
        if (response.ok) setRole((await response.json()).role);
      })
      .catch(() => setError("Account unavailable"))
      .finally(() => setLoading(false));
  }, []);
  async function logout() {
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw new Error();
      location.assign("/login");
    } catch {
      setError("Logout failed. Try again.");
    }
  }
  return (
    <nav>
      <Link href="/events">Events</Link>
      {loading ? (
        <span>Checking account...</span>
      ) : role ? (
        <>
          <Link href={"/" + role + "/dashboard"}>Dashboard</Link>
          <button onClick={logout}>Log out</button>
        </>
      ) : (
        <>
          <Link href="/login">Log in</Link>
          <Link href="/register">Join Eventee</Link>
        </>
      )}
      {error && <span role="alert">{error}</span>}
    </nav>
  );
}
