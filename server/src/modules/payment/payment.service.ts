import Stripe from "stripe";
import mongoose from "mongoose";
import { Booking } from "../booking/booking.model.js";
import { Event } from "../event/event.model.js";
import { Payment, WebhookReceipt } from "./payment.model.js";
import { HttpError } from "../../utils/http-error.js";
import { canConfirmPayment, withinRetryWindow } from "./payment-rules.js";

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith("sk_test_"))
    throw new HttpError(503, "Stripe test mode is not configured");
  return new Stripe(key, { maxNetworkRetries: 2, timeout: 15000 });
}

export async function startCheckout(bookingId: string, attendeeId: string) {
  stripeClient();
  const payment = await mongoose.connection.transaction(async (session) => {
    const booking = await Booking.findOne({
      _id: bookingId,
      attendeeId,
    }).session(session);
    if (!booking) throw new HttpError(404, "Booking not found");
    const previous = await Payment.findOne({ bookingId }).session(session);
    if (previous) {
      if (booking.status !== 'pending' || booking.paymentStatus !== 'checkout' || booking.expiresAt <= new Date())
        throw new HttpError(409, 'This booking is no longer eligible for checkout');
      return previous;
    }
    if (
      booking.status !== "pending" ||
      booking.paymentStatus !== "unpaid" ||
      booking.expiresAt <= new Date()
    )
      throw new HttpError(
        409,
        "Only an unexpired unpaid booking can start checkout",
      );
    const event = await Event.findOne({
      _id: booking.eventId,
      deleted: false,
    }).session(session);
    if (!event || event.date.getTime() < Date.now() + 36 * 60000)
      throw new HttpError(
        409,
        "Checkout requires an event at least 36 minutes away",
      );
    const amountCents = booking.quantity * booking.unitPriceCents;
    if (
      !Number.isSafeInteger(amountCents) ||
      amountCents < 50 ||
      amountCents > 99999999
    )
      throw new HttpError(
        400,
        "Checkout total must be between USD 0.50 and 999,999.99",
      );
    const checkoutExpiresAt = new Date(
      Math.floor(Date.now() / 1000) * 1000 + 31 * 60000,
    );
    booking.expiresAt = new Date(checkoutExpiresAt.getTime() + 2 * 60000);
    booking.paymentStatus = "checkout";
    booking.checkoutStarted = true;
    await booking.save({ session });
    const [created] = await Payment.create(
      [
        {
          bookingId,
          attendeeId,
          amountCents,
          quantity: booking.quantity,
          unitPriceCents: booking.unitPriceCents,
          title: event.title,
          checkoutExpiresAt,
        },
      ],
      { session },
    );
    return created;
  });
  const checkout = await ensureCheckout(String(payment._id));
  if (checkout.status !== "open" || !checkout.url)
    throw new HttpError(
      409,
      "This checkout has ended. Check booking status; create a new booking if needed.",
    );
  return checkout.url;
}

async function ensureCheckout(paymentId: string, stripe = stripeClient()) {
  const payment = await Payment.findById(paymentId);
  if (!payment) throw new HttpError(404, "Payment not found");
  if (payment.sessionId)
    return stripe.checkout.sessions.retrieve(payment.sessionId);
  if (payment.state !== "creating")
    throw new HttpError(409, "Checkout needs operator review");
  // Never create a fresh session after its fixed deadline or the key retention window.
  if (
    payment.checkoutExpiresAt.getTime() < Date.now() + 30 * 60000 ||
    !withinRetryWindow(payment.createdAt)
  ) {
    await Payment.updateOne(
      { _id: payment._id, sessionId: { $exists: false } },
      { $set: { state: "manual_review", needsAttention: true } },
    );
    throw new HttpError(409, "Checkout recovery needs operator review");
  }
  const clientOrigin = new URL(process.env.CLIENT_URL!).origin;
  const checkout = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      allowed_payment_method_types: ["card"],
      client_reference_id: String(payment.bookingId),
      metadata: {
        paymentId: String(payment._id),
        bookingId: String(payment.bookingId),
      },
      payment_intent_data: {
        metadata: {
          paymentId: String(payment._id),
          bookingId: String(payment.bookingId),
        },
      },
      line_items: [
        {
          quantity: payment.quantity,
          price_data: {
            currency: "usd",
            unit_amount: payment.unitPriceCents,
            product_data: { name: payment.title },
          },
        },
      ],
      expires_at: Math.floor(payment.checkoutExpiresAt.getTime() / 1000),
      success_url: `${clientOrigin}/attendee/bookings/${payment.bookingId}?checkout=success`,
      cancel_url: `${clientOrigin}/attendee/bookings/${payment.bookingId}?checkout=cancelled`,
    },
    { idempotencyKey: `checkout-${payment._id}` },
  );
  if (checkout.livemode) throw new HttpError(500, "Live mode is disabled");
  await Payment.updateOne(
    { _id: payment._id, state: "creating" },
    { $set: { sessionId: checkout.id, state: "open" } },
  );
  return checkout;
}

export async function processCheckout(
  sessionId: string,
  receipt?: { id: string; type: string },
  stripe = stripeClient(),
) {
  const checkout = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent"],
  });
  if (checkout.livemode) throw new HttpError(400, "Live mode is disabled");
  let candidate = await Payment.findOne({ sessionId });
  // A webhook may beat the session-ID write after Stripe accepted creation.
  const metadataPaymentId = checkout.metadata?.paymentId;
  if (!candidate && metadataPaymentId && mongoose.isObjectIdOrHexString(metadataPaymentId)) {
    candidate = await Payment.findById(metadataPaymentId);
  }
  if (!candidate) return;
  if (
    checkout.metadata?.bookingId !== String(candidate.bookingId) ||
    checkout.metadata?.paymentId !== String(candidate._id) ||
    checkout.client_reference_id !== String(candidate.bookingId) ||
    checkout.amount_total !== candidate.amountCents ||
    checkout.currency !== candidate.currency ||
    (candidate.sessionId && candidate.sessionId !== checkout.id)
  )
    throw new HttpError(400, "Payment details do not match");
  const intent =
    typeof checkout.payment_intent === "object"
      ? checkout.payment_intent
      : null;
  const paid =
    checkout.status === "complete" && checkout.payment_status === "paid";
  if (
    paid &&
    (!intent ||
      intent.livemode ||
      intent.status !== "succeeded" ||
      intent.amount_received !== candidate.amountCents ||
      intent.currency !== candidate.currency ||
      intent.metadata.paymentId !== String(candidate._id))
  )
    throw new HttpError(400, "Payment verification failed");
  const paymentId = candidate._id;
  await mongoose.connection.transaction(async (session) => {
    if (
      receipt &&
      (await WebhookReceipt.exists({ eventId: receipt.id }).session(session))
    )
      return;
    const current = await Payment.findById(paymentId).session(session);
    if (!current) throw new HttpError(404, "Payment not found");
    const booking = await Booking.findById(current.bookingId).session(session);
    current.sessionId = checkout.id;
    current.checkedAt = new Date();
    // A known, validated session can safely recover an uncertain creation.
    if (!paid && checkout.status === 'open' && !current.intentId && ['creating', 'manual_review'].includes(current.state)) {
      current.state = 'open';
      current.needsAttention = false;
    }
    if (
      paid &&
      !["paid", "refund_required", "refund_pending", "refunded"].includes(
        current.state,
      )
    ) {
      const event = booking
        ? await Event.findById(booking.eventId).session(session)
        : null;
      current.intentId = intent!.id;
      if (
        booking &&
        event &&
        !event.deleted &&
        booking.paymentStatus === "checkout" &&
        canConfirmPayment(booking.status, booking.expiresAt, event.date)
      ) {
        booking.status = "confirmed";
        booking.paymentStatus = "paid";
        current.state = "paid";
        // Seats were already reserved. Confirmation must not reserve them again.
      } else {
        current.state = "refund_required";
        current.needsAttention = true;
        if (booking) {
          if (booking.status === "pending") {
            await Event.updateOne(
              { _id: booking.eventId },
              { $inc: { reservedSeats: -booking.quantity } },
              { session },
            );
            booking.status = "expired";
          }
          booking.paymentStatus = "refund_required";
        }
      }
    } else if (
      !paid &&
      checkout.status === "expired" &&
      ["open", "creating"].includes(current.state)
    ) {
      current.state = "expired";
      if (booking?.status === "pending") {
        booking.status = "expired";
        booking.paymentStatus = "failed";
        await Event.updateOne(
          { _id: booking.eventId },
          { $inc: { reservedSeats: -booking.quantity } },
          { session },
        );
      }
    }
    if (booking) await booking.save({ session });
    await current.save({ session });
    if (receipt)
      await WebhookReceipt.create(
        [{ eventId: receipt.id, paymentId: current._id, type: receipt.type }],
        { session },
      );
  });
  await retryRefund(String(paymentId), stripe);
}

export async function retryRefund(id: string, stripe = stripeClient()) {
  const payment = await Payment.findById(id);
  if (
    !payment ||
    !["refund_required", "refund_pending"].includes(payment.state) ||
    !payment.intentId
  )
    return;
  if (!payment.refundStartedAt) {
    await Payment.updateOne(
      { _id: id, refundStartedAt: { $exists: false } },
      { $set: { refundStartedAt: new Date() } },
    );
    return retryRefund(id, stripe);
  }
  if (!payment.refundId && !withinRetryWindow(payment.refundStartedAt)) {
    await Payment.updateOne(
      { _id: id, state: { $in: ["refund_required", "refund_pending"] }, refundId: null },
      { $set: { state: "manual_review", needsAttention: true } },
    );
    return;
  }
  try {
    const refund = payment.refundId
      ? await stripe.refunds.retrieve(payment.refundId)
      : await stripe.refunds.create(
          {
            payment_intent: payment.intentId,
            amount: payment.amountCents,
            metadata: { paymentId: id },
          },
          { idempotencyKey: `refund-${id}` },
        );
    await mongoose.connection.transaction(async (session) => {
      const succeeded = refund.status === "succeeded";
      const failed = refund.status === "failed" || refund.status === "canceled";
      await Payment.updateOne(
        { _id: id, state: { $ne: "refunded" } },
        {
          $set: {
            refundId: refund.id,
            refundStatus: refund.status,
            state: succeeded
              ? "refunded"
              : failed
                ? "manual_review"
                : "refund_pending",
            needsAttention: !succeeded,
            checkedAt: new Date(),
          },
        },
        { session },
      );
      if (succeeded)
        await Booking.updateOne(
          { _id: payment.bookingId },
          { $set: { paymentStatus: "refunded" } },
          { session },
        );
    });
  } catch {
    await Payment.updateOne(
      { _id: id },
      { $set: { needsAttention: true, checkedAt: new Date() } },
    );
  }
}

const recoverableStates = ["creating", "open", "refund_required", "refund_pending"] as const;

export async function recoverPayments(bookingId?: string, stripe?: Stripe) {
  if (!stripe && !process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_")) return;

  const now = new Date();
  const filter = {
    state: { $in: recoverableStates },
    checkedAt: { $lte: new Date(now.getTime() - 30_000) },
    ...(bookingId ? { bookingId } : {}),
  };
  const candidates = await Payment.find(filter)
    .sort("checkedAt")
    .select("_id")
    .limit(bookingId ? 1 : 4);
  if (!candidates.length) return;
  const client = stripe ?? stripeClient();

  await Promise.all(candidates.map(async ({ _id }) => {
    // Claim a polling slot in MongoDB so simultaneous requests do not all hit Stripe.
    const payment = await Payment.findOneAndUpdate(
      { _id, ...filter },
      { $set: { checkedAt: now } },
      { returnDocument: "after" },
    );
    if (!payment) return;

    try {
      if (["refund_required", "refund_pending"].includes(payment.state)) {
        await retryRefund(String(payment._id), client);
      } else if (payment.sessionId) {
        await processCheckout(payment.sessionId, undefined, client);
      } else {
        const checkout = await ensureCheckout(String(payment._id), client);
        await processCheckout(checkout.id, undefined, client);
      }
    } catch {
      await Payment.updateOne(
        { _id, state: { $in: recoverableStates } },
        { $set: { needsAttention: true } },
      );
    }
  }));
}

export async function processStripeEvent(event: Stripe.Event) {
  if (
    [
      "checkout.session.completed",
      "checkout.session.expired",
      "checkout.session.async_payment_succeeded",
      "checkout.session.async_payment_failed",
    ].includes(event.type)
  ) {
    await processCheckout(
      (event.data.object as Stripe.Checkout.Session).id,
      { id: event.id, type: event.type },
    );
  }
  if (event.type === "payment_intent.payment_failed") {
    const intent = event.data.object as Stripe.PaymentIntent;
    if (mongoose.isObjectIdOrHexString(intent.metadata.paymentId)) {
      const payment = await Payment.findById(intent.metadata.paymentId);
      if (payment?.sessionId) {
        // Re-fetch Stripe state; an old failed attempt must not undo later success.
        await processCheckout(payment.sessionId);
        await Payment.updateOne(
          { _id: payment._id, state: "open" },
          { $set: { lastPaymentFailed: true } },
        );
      }
    }
  }
}
