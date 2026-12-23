"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "../components/ui/button";
import { Dialog } from "../components/ui/dialog";

export default function DashboardLayout({ role, title, children }: {
  role: string;
  title: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState("");
  useEffect(() => {
    const updateSection = () => setSection(location.hash);
    updateSection();
    window.addEventListener("hashchange", updateSection);
    return () => window.removeEventListener("hashchange", updateSection);
  }, [path]);
  const overview = "/" + role + "/dashboard";
  const links = [{ href: overview, label: "Overview" }];
  if (role === "attendee") links.push({ href: "/attendee/bookings", label: "My bookings" });
  if (role === "organizer") links.push({ href: "/organizer/events", label: "My events" });
  if (role === "admin") links.push({ href: overview + "#users", label: "Users" }, { href: overview + "#payments", label: "Payments" });
  links.push({ href: "/events", label: "Browse events" });

  async function logout() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw new Error();
      location.assign("/login");
    } catch {
      setError("Log out failed. Try again.");
      setBusy(false);
    }
  }

  const navigation = (
    <nav className="workspace-nav" aria-label="Workspace">
      {links.map(({ href, label }) => {
        const active = href === (role === "admin" && ["#users", "#payments"].includes(section) ? path + section : path)
          || (href === "/attendee/bookings" && path.startsWith(href + "/"));
        return <Link key={href} href={href} aria-current={active ? "page" : undefined} onClick={() => { setSection(href.includes("#") ? href.slice(href.indexOf("#")) : ""); setMenu(false); }}>{label}</Link>;
      })}
    </nav>
  );

  return (
    <div className="dashboard-shell">
      <aside className="workspace-sidebar">
        <strong className="workspace-role">{role} workspace</strong>
        {navigation}
      </aside>
      <div className="workspace-content">
        <div className="workspace-top">
          <Button className="workspace-menu" variant="outline" onClick={() => setMenu(true)}>Menu</Button>
          <strong>{title}</strong>
          <details className="account-menu">
            <summary>Account</summary>
            <div><Link href={overview + "#connections-title"}>Account connections</Link><button disabled={busy} onClick={logout}>Log out</button></div>
          </details>
        </div>
        {error && <p role="alert">{error}</p>}
        {children}
      </div>
      {menu && <Dialog variant="sheet" title="Workspace menu" onClose={() => setMenu(false)}>{navigation}</Dialog>}
    </div>
  );
}
