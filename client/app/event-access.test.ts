import test from "node:test";
import assert from "node:assert/strict";
import { getEventAction } from "./event-access.ts";

test("public event details show only the action allowed for the current user", () => {
  const owner = "event-owner";
  assert.equal(getEventAction("loading", owner), null);
  assert.equal(getEventAction("unavailable", owner), null);
  assert.equal(getEventAction("guest", owner), "login");
  assert.equal(getEventAction({ id: "visitor", role: "attendee" }, owner), "book");
  assert.equal(getEventAction({ id: owner, role: "organizer" }, owner), "manage");
  assert.equal(getEventAction({ id: "visitor", role: "organizer" }, owner), null);
  assert.equal(getEventAction({ id: owner, role: "organizer" }), null);
  assert.equal(getEventAction({ id: owner, role: "admin" }, owner), null);
});
