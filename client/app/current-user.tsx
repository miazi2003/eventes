"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { CurrentUser } from "./event-access";

const CurrentUserContext = createContext<CurrentUser>("loading");

export function CurrentUserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<CurrentUser>("loading");

  useEffect(() => {
    let active = true;
    async function loadUser() {
      try {
        const response = await fetch("/api/private/me", { cache: "no-store" });
        if (response.status === 401) {
          if (active) setUser("guest");
          return;
        }
        if (!response.ok) throw new Error("Account unavailable");
        const user = await response.json();
        if (active) setUser({ id: user.id, role: user.role });
      } catch {
        if (active) setUser("unavailable");
      }
    }

    void loadUser();
    return () => { active = false; };
  }, []);

  return <CurrentUserContext.Provider value={user}>{children}</CurrentUserContext.Provider>;
}

export function useCurrentUser() {
  return useContext(CurrentUserContext);
}

export async function signOut() {
  const response = await fetch("/api/auth/sign-out", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (!response.ok) throw new Error("Log out failed. Try again.");
  location.assign("/login");
}
