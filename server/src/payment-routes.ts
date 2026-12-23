import express, { Router } from "express";
import mongoose from "mongoose";
import Stripe from "stripe";
import { authenticate, requireRole } from "./middleware.js";
import { startCheckout, processCheckout, stripeClient } from "./payments.js";
import { HttpError } from "./validation.js";
import { Payment } from "./payment-model.js";

export const paymentRoutes = Router();
paymentRoutes.post(
  "/private/bookings/:id/checkout",
  authenticate,
  requireRole("attendee"),
  async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id))
      throw new HttpError(400, "Invalid booking ID");
    res.json({
      url: await startCheckout(String(req.params.id), res.locals.user.id),
    });
  },
);

export const webhookRouter = Router();
webhookRouter.post(
  "/webhooks/stripe",
  express.raw({ type: "application/json", limit: "1mb" }),
  async (req, res) => {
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
      res.json({ received: true });
    } catch {
      res.status(500).json({ message: "Payment processing will be retried" });
    }
  },
);
