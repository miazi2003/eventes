export function getDashboardPath(value: string | null, role: string) {
  // Only the current role dashboard is allowed; external URLs are never used.
  const home = `/${role}/dashboard`;
  if (value === home) return value;
  if (role === "attendee" && value && /^\/events\/[a-f0-9]{24}$/.test(value))
    return value;
  return home;
}
