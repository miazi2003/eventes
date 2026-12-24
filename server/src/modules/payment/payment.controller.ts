import type { RequestHandler } from "express";
import mongoose from "mongoose";
import type Stripe from "stripe";
import { HttpError } from "../../utils/http-error.js";
import { Payment } from "./payment.model.js";
import { startCheckout, processStripeEvent, stripeClient, retryRefund, recoverPayments } from "./payment.service.js";
import { releaseExpiredBookings } from "../booking/booking.service.js";

export const checkoutBooking: RequestHandler = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id))
    throw new HttpError(400, "Invalid booking ID");
  res.json({
    url: await startCheckout(String(req.params.id), res.locals.user.id),
  });
};

export const receiveStripeWebhook: RequestHandler = async (req, res) => {
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    res.status(503).json({ message: "Webhook not configured" });
    return;
  }
  let event: Stripe.Event;
  try {
    event = stripeClient().webhooks.constructEvent(
      req.body,
      req.get("stripe-signature") || "",
      process.env.STRIPE_WEBHOOK_SECRET,
    );
    if (event.livemode) throw new Error("Live mode disabled");
  } catch {
    res.status(400).json({ message: "Invalid webhook signature or mode" });
    return;
  }
  try {
    await processStripeEvent(event);
    res.json({ received: true });
  } catch {
    res.status(500).json({ message: "Payment processing will be retried" });
  }
};

export const listPayments: RequestHandler = async (_req, res) => {
  res.json(
    await Payment.find()
      .populate({ path: "bookingId", populate: { path: "eventId" } })
      .sort("-createdAt"),
  );
};

export const retryPaymentRefund: RequestHandler = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id))
    throw new HttpError(400, "Invalid payment ID");
  const payment = await Payment.findById(req.params.id);
  if (
    !payment ||
    !["refund_required", "refund_pending"].includes(payment.state)
  )
    throw new HttpError(
      409,
      "This refund requires manual inspection or has already finished",
    );
  await retryRefund(String(payment._id));
  res.json({
    message: "Refund checked; refresh payment records for its current state",
  });
};

export const runCleanup: RequestHandler = async (req, res) => {
  res.set("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret || req.get("authorization") !== `Bearer ${secret}`) {
    res.sendStatus(401);
    return;
  }
  await releaseExpiredBookings();
  await recoverPayments();
  res.json({ ok: true });
};
