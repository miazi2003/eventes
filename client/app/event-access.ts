export type CurrentUser = "loading" | "guest" | "unavailable" | { id: string; role: string };

export function getEventAction(user: CurrentUser, organizerId?: string) {
  if (user === "guest") return "login";
  if (typeof user !== "object") return null;
  if (user.role === "attendee") return "book";
  if (user.role === "organizer" && organizerId && user.id === organizerId) return "manage";
  return null;
}
