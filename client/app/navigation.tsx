"use client";
import { Button } from "../components/ui/button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import LoadingSkeleton from "./loading-skeleton";
import { useCurrentUser } from "./current-user";
export default function Navigation() {
  const path = usePathname();
  const user = useCurrentUser();
  const role = typeof user === "object" ? user.role : "";
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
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
    <div className="navigation">
      <button className="menu-toggle" type="button" aria-expanded={open} aria-controls="main-navigation" onClick={() => setOpen(!open)}>
        {open ? "Close menu" : "Menu"}
      </button>
      <nav id="main-navigation" className={open ? "is-open" : ""} aria-label="Main navigation" onClick={(event) => { if ((event.target as HTMLElement).closest("a")) setOpen(false); }}>
        <Link href="/" aria-current={path === "/" ? "page" : undefined}>Home</Link>
        <Link href="/events" aria-current={path.startsWith("/events") ? "page" : undefined}>Events</Link>
        {user === "loading" ? (
          <LoadingSkeleton variant="account" label="Checking account" />
        ) : role ? (
          <details className="account-menu"><summary>Account</summary><div>
            <Link href={"/" + role + "/dashboard"}>Dashboard</Link>
            {role === "attendee" && (
              <Link href="/attendee/bookings">My bookings</Link>
            )}
            {role === "organizer" && (
              <Link href="/organizer/events">Manage events</Link>
            )}
            <Button variant="outline" onClick={logout}>
              Log out
            </Button>
          </div></details>
        ) : user === "guest" ? (
          <>
            <Link href="/login">Log in</Link>
            <Button asChild><Link href="/register">Join Eventee</Link></Button>
          </>
        ) : null}
        {user === "unavailable" && <small>Account unavailable</small>}
        {error && <span role="alert">{error}</span>}
      </nav>
    </div>
  );
}
