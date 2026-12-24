export type EventData = {
  _id: string;
  title: string;
  description: string;
  category: string;
  location: string;
  imageUrl?: string;
  organizerId?: string;
  date: string;
  priceCents: number;
  capacity: number;
  reservedSeats: number;
};
export type BookingData = {
  paymentStatus: string;
  _id: string;
  eventId: EventData;
  quantity: number;
  unitPriceCents: number;
  status: string;
  expiresAt: string;
};
export function countLabel(count: number, noun: "ticket" | "seat") {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function price(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}
export async function api(path: string, method = "GET", body?: unknown) {
  const response = await fetch("/api" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json();
  if (response.status === 401) {
    location.assign("/login?next=" + encodeURIComponent(location.pathname));
    throw new Error("Please log in");
  }
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}
