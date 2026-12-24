import test from "node:test";
import assert from "node:assert/strict";
import { integer, eventInput } from "../utils/validation.js";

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

test("event image links accept public HTTPS URLs and can be omitted or cleared", () => {
  const input = {
    title: "Example",
    description: "Description",
    category: "Music",
    location: "Dhaka",
    date: new Date(Date.now() + 86400000).toISOString(),
    priceCents: 1250,
    capacity: 10,
  };
  const original = eventInput(input);
  assert.equal(Object.hasOwn(original, "imageUrl"), false);
  assert.deepEqual(eventInput({ ...input, imageUrl: "  https://example.com/photo.jpg  " }), {
    ...original,
    imageUrl: "https://example.com/photo.jpg",
  });
  assert.deepEqual(eventInput({ ...input, imageUrl: " " }), { ...original, imageUrl: "" });
  for (const imageUrl of [
    null,
    42,
    {},
    "/photo.jpg",
    "not a URL",
    "http://example.com/photo.jpg",
    "javascript:alert(1)",
    "data:image/png;base64,abc",
    "https://user:password@example.com/photo.jpg",
    "https://example.com/" + "a".repeat(2048),
  ]) {
    assert.throws(() => eventInput({ ...input, imageUrl }));
  }
});
