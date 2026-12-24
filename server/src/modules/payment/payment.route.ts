import express, { Router } from "express";
import { requireRole } from "../../middlewares/require-role.js";
import { checkoutBooking, receiveStripeWebhook, listPayments, retryPaymentRefund, runCleanup } from "./payment.controller.js";

export const paymentRoutes = Router();
paymentRoutes.post("/private/bookings/:id/checkout", requireRole("attendee"), checkoutBooking);

export const adminPaymentRoutes = Router();
adminPaymentRoutes.get("/private/admin/payments", listPayments);
adminPaymentRoutes.post("/private/admin/payments/:id/retry-refund", retryPaymentRefund);

export const cleanupRoutes = Router();
cleanupRoutes.get("/api/cron/cleanup", runCleanup);

export const webhookRouter = Router();
webhookRouter.post(
  "/webhooks/stripe",
  express.raw({ type: "application/json", limit: "1mb" }),
  receiveStripeWebhook,
);
