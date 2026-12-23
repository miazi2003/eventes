import mongoose from "mongoose";

// One attempt per booking keeps session creation and recovery easy to explain.
export const Payment = mongoose.model(
  "Payment",
  new mongoose.Schema(
    {
      bookingId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Booking",
        required: true,
        unique: true,
      },
      attendeeId: { type: String, required: true },
      amountCents: { type: Number, required: true },
      quantity: { type: Number, required: true },
      unitPriceCents: { type: Number, required: true },
      currency: { type: String, default: "usd" },
      title: { type: String, required: true },
      checkoutExpiresAt: { type: Date, required: true },
      sessionId: { type: String, unique: true, sparse: true },
      intentId: String,
      state: {
        type: String,
        enum: [
          "creating",
          "open",
          "paid",
          "expired",
          "failed",
          "refund_required",
          "refund_pending",
          "refunded",
          "manual_review",
        ],
        default: "creating",
      },
      refundId: String,
      refundStartedAt: Date,
      refundStatus: String,
      lastPaymentFailed: { type: Boolean, default: false },
      needsAttention: { type: Boolean, default: false },
      checkedAt: { type: Date, default: () => new Date(0) },
    },
    { timestamps: true },
  ),
);

// Successful webhook receipts are inserted in the same transaction as fulfillment.
export const WebhookReceipt = mongoose.model(
  "WebhookReceipt",
  new mongoose.Schema(
    {
      eventId: { type: String, required: true, unique: true },
      paymentId: { type: mongoose.Schema.Types.ObjectId, required: true },
      type: String,
    },
    { timestamps: true },
  ),
);
