// Real test-mode Stripe session; locally signed delivery, not CLI forwarding.
import 'dotenv/config';
import mongoose from 'mongoose';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { Event } from './dist/modules/event/event.model.js';
import { Booking } from './dist/modules/booking/booking.model.js';
import { Payment, WebhookReceipt } from './dist/modules/payment/payment.model.js';
import { stripeClient, startCheckout } from './dist/modules/payment/payment.service.js';
import { changeBooking } from './dist/modules/booking/booking.service.js';
const base = 'http://localhost:4198';
const marker = 'local-stripe-' + Date.now();
let child, event, booking, payment, sessionId;
let safeToRemove = true;
async function deliver(payload, signature) {
  return fetch(base + '/webhooks/stripe', { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': signature }, body: payload });
}
try {
  if (!process.env.STRIPE_WEBHOOK_SECRET) throw new Error();
  const stripe = stripeClient();
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await Payment.init(); await WebhookReceipt.init();
  child = spawn(process.execPath, ['dist/local.js'], { env: { ...process.env, PORT: '4198', BETTER_AUTH_URL: base }, stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(base + '/health')).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  assert.ok(ready);
  assert.equal((await deliver('{}', 'invalid')).status, 400);
  console.log('PASS: real HTTP webhook endpoint rejects invalid signature');
  event = await Event.create({ title: marker, description: marker, category: marker, location: 'Test', organizerId: marker, date: new Date(Date.now() + 86400000), capacity: 1, reservedSeats: 1, priceCents: 100 });
  booking = await Booking.create({ eventId: event._id, attendeeId: marker, quantity: 1, unitPriceCents: 100, expiresAt: new Date(Date.now() + 900000) });
  await assert.rejects(startCheckout(String(booking._id), marker + '-other'), error => error.status === 404);
  console.log('PASS: another user cannot start Checkout');
  // An uncertain response may still mean Stripe created a session. Retain fixtures
  // unless its expiration can be established, rather than losing recovery data.
  safeToRemove = false;
  await startCheckout(String(booking._id), marker);
  payment = await Payment.findOne({ bookingId: booking._id });
  sessionId = payment.sessionId;
  safeToRemove = false;
  const checkout = await stripe.checkout.sessions.retrieve(sessionId);
  assert.equal(checkout.livemode, false); assert.equal(checkout.amount_total, 100); assert.equal(checkout.status, 'open');
  await startCheckout(String(booking._id), marker);
  assert.equal((await Payment.findById(payment._id)).sessionId, sessionId);
  await assert.rejects(changeBooking(String(booking._id), marker, 2));
  await assert.rejects(changeBooking(String(booking._id), marker));
  assert.equal(await Booking.findOneAndDelete({ _id: booking._id, status: { $in: ['cancelled','expired'] }, paymentStatus: 'unpaid', checkoutStarted: { $ne: true } }), null);
  console.log('PASS: real Checkout created; repeated start reuses session; edit/cancel/delete remain locked');
  await stripe.checkout.sessions.expire(sessionId);
  safeToRemove = true;
  const payload = JSON.stringify({ id: marker + '-event', object: 'event', type: 'checkout.session.expired', livemode: false, data: { object: { id: sessionId } } });
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET });
  assert.equal((await deliver(payload, signature)).status, 200);
  assert.equal((await deliver(payload, signature)).status, 200);
  assert.equal((await Booking.findById(booking._id)).status, 'expired');
  assert.equal((await Event.findById(event._id)).reservedSeats, 0);
  assert.equal(await WebhookReceipt.countDocuments({ eventId: marker + '-event' }), 1);
  assert.equal(await Payment.countDocuments({ bookingId: booking._id }), 1);
  console.log('PASS: locally signed real-session expiry and replay release seats once');
  console.log('NOT TESTED: Stripe-forwarded paid webhook, card decline/cancel UI, real refund, browser reload/redirect');
} catch { console.log('FAIL: local Stripe check stopped (sensitive details suppressed)'); process.exitCode = 1; }
finally {
  if (child && child.exitCode === null) await new Promise(resolve => { child.once('exit', resolve); child.kill(); });
  if (mongoose.connection.readyState === 1) {
    if (!safeToRemove && sessionId) {
      try { await stripeClient().checkout.sessions.expire(sessionId); safeToRemove = true; } catch {}
    }
    if (safeToRemove) {
      if (payment) await WebhookReceipt.deleteMany({ paymentId: payment._id });
      if (booking) { await Payment.deleteMany({ bookingId: booking._id }); await Booking.deleteOne({ _id: booking._id }); }
      if (event) await Event.deleteOne({ _id: event._id });
      console.log('Tracked disposable MongoDB fixtures cleaned; Stripe test session retained expired.');
    } else console.log('Fixtures retained for operator review because session expiry could not be confirmed.');
    await mongoose.disconnect();
  }
}
