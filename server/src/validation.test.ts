import test from "node:test";
import assert from "node:assert/strict";
import { integer, eventInput } from "./validation.js";

test("ticket quantities reject fractions, strings and unsafe values", () => {
  for (const value of [0, -1, 1.5, "2", NaN, Infinity, 101]) {
    assert.throws(() => integer(value, "Quantity", 1, 100));
  }
  assert.equal(integer(1, "Quantity", 1, 100), 1);
});

test("event validation requires future dates and integer cent prices", () => {
  const input = {
    title: " Example ",
    description: "Description",
    category: "Music",
    location: "Dhaka",
    date: new Date(Date.now() + 86400000).toISOString(),
    priceCents: 1250,
    capacity: 10,
  };
  assert.equal(eventInput(input).priceCents, 1250);
  assert.throws(() => eventInput({ ...input, priceCents: 12.5 }));
  assert.throws(() => eventInput({ ...input, capacity: 0 }));
  assert.throws(() => eventInput({ ...input, date: "invalid" }));
  assert.throws(() => eventInput({ ...input, date: "2000-01-01" }));
});
