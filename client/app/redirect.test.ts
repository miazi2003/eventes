import test from "node:test";
import assert from "node:assert/strict";
import { getDashboardPath } from "./redirect.ts";

test("private destinations are preserved only for the matching role", () => {
  const booking = "/attendee/bookings/1234567890abcdef12345678";
  for (const path of ["/attendee/bookings", booking])
    assert.equal(getDashboardPath(path, "attendee"), path);
  assert.equal(
    getDashboardPath("/organizer/events", "organizer"),
    "/organizer/events",
  );
  assert.equal(getDashboardPath(booking, "organizer"), "/organizer/dashboard");
  assert.equal(
    getDashboardPath("/organizer/events", "attendee"),
    "/attendee/dashboard",
  );
  assert.equal(getDashboardPath("/admin/dashboard", "unknown"), "/");
});
test("encoded, trailing and malformed private destinations are rejected", () => {
  for (const path of [
    "/attendee/bookings/invalid",
    "/attendee/bookings/",
    "/attendee/bookings?next=//evil.invalid",
    "/attendee/bookings#fragment",
    "/%2fattendee/bookings",
    "/attendee/../admin/dashboard",
    "\\evil.invalid",
    " /attendee/bookings",
  ])
    assert.equal(getDashboardPath(path, "attendee"), "/attendee/dashboard");
});

test("every known role can return to public event details after login", () => {
  const path = "/events/1234567890abcdef12345678";
  for (const role of ["attendee", "organizer", "admin"]) {
    assert.equal(getDashboardPath(path, role), path);
  }
});
test("redirects reject external, malformed and other-role destinations", () => {
  for (const path of [
    "https://example.com",
    "//example.com",
    "/admin/dashboard",
    "/events/invalid",
    "/events/1234567890abcdef12345678?next=https://example.com",
    null,
  ]) {
    assert.equal(getDashboardPath(path, "attendee"), "/attendee/dashboard");
  }
});
