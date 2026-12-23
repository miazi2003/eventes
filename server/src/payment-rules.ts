export function canConfirmPayment(
  status: string,
  expiresAt: Date,
  eventDate: Date,
  now = new Date(),
) {
  return status === "pending" && expiresAt > now && eventDate > now;
}
export function withinRetryWindow(startedAt: Date, now = new Date()) {
  // Stripe can discard idempotency keys after 24 hours. Stop uncertain retries first.
  return now.getTime() - startedAt.getTime() < 23 * 60 * 60 * 1000;
}
