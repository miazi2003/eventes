"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import LoadingSkeleton from "./loading-skeleton";
export default function ProtectedPage({
  role,
  children,
}: {
  role: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const accessKey = role + ":" + pathname;
  const [access, setAccess] = useState<{ key: string; error: string }>();
  useEffect(() => {
    let active = true;
    setAccess(undefined);
    async function checkAccess() {
      try {
        const response = await fetch("/api/private/" + role, {
          cache: "no-store",
        });
        if (!active) return;
        if (response.status === 401) {
          location.replace(
            "/login?next=" + encodeURIComponent(pathname),
          );
          return;
        }
        if (!response.ok)
          throw new Error(
            response.status === 403
              ? "You do not have access to this page."
              : "Unable to check access. Please refresh.",
          );
        setAccess({ key: accessKey, error: "" });
      } catch (error) {
        if (active)
          setAccess({
            key: accessKey,
            error: error instanceof Error ? error.message : "Unable to check access",
          });
      }
    }
    void checkAccess();
    return () => {
      active = false;
    };
  }, [role, pathname, accessKey]);
  if (access?.key !== accessKey) return <LoadingSkeleton label="Checking page access" />;
  if (access.error) return <p role="alert">{access.error}</p>;
  return children;
}
