export function getDashboardPath(value: string | null, role: string) {
  const home = ["attendee", "organizer", "admin"].includes(role)
    ? `/${role}/dashboard`
    : "/";
  if (value === home) return value;
  if (
    role === "attendee" &&
    value &&
    /^\/attendee\/bookings(?:\/[a-f0-9]{24})?$/.test(value)
  )
    return value;
  if (role === "organizer" && value === "/organizer/events") return value;
  if (home !== "/" && value && /^\/events\/[a-f0-9]{24}$/.test(value))
    return value;
  return home;
}
