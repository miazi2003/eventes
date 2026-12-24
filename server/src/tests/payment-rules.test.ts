import test from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { canConfirmPayment, withinRetryWindow } from "../modules/payment/payment-rules.js";
test("confirmation rejects expired, cancelled and already confirmed bookings", () => {
  const now = new Date();
  const future = new Date(now.getTime() + 60000);
  const past = new Date(now.getTime() - 1);
  assert.equal(canConfirmPayment("pending", future, future, now), true);
  assert.equal(canConfirmPayment("pending", past, future, now), false);
  assert.equal(canConfirmPayment("expired", future, future, now), false);
  assert.equal(canConfirmPayment("confirmed", future, future, now), false);
  assert.equal(canConfirmPayment("pending", future, past, now), false);
});
test("uncertain external actions stop before Stripe forgets idempotency keys", () => {
  const now = new Date();
  assert.equal(
    withinRetryWindow(new Date(now.getTime() - 22 * 3600000), now),
    true,
  );
  assert.equal(
    withinRetryWindow(new Date(now.getTime() - 24 * 3600000), now),
    false,
  );
});
test("official Stripe verifier rejects invalid webhook signatures", () => {
  const stripe = new Stripe("sk_test_placeholder");
  assert.throws(() =>
    stripe.webhooks.constructEvent("{}", "invalid", "whsec_placeholder"),
  );
  const payload = JSON.stringify({
    id: "evt_fixture",
    type: "checkout.session.completed",
    data: { object: {} },
  });
  const header = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: "whsec_placeholder",
  });
  assert.equal(
    stripe.webhooks.constructEvent(payload, header, "whsec_placeholder").id,
    "evt_fixture",
  );
  assert.throws(() =>
    stripe.webhooks.constructEvent(payload + " ", header, "whsec_placeholder"),
  );
});
