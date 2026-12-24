import mongoose from "mongoose";

export const Booking = mongoose.model(
  "Booking",
  new mongoose.Schema(
    {
      eventId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: "Event",
      },
      attendeeId: { type: String, required: true, index: true },
      quantity: { type: Number, required: true, min: 1, max: 100, validate: Number.isSafeInteger },
      unitPriceCents: { type: Number, required: true, min: 0, max: 100000000, validate: Number.isSafeInteger },
      paymentStatus: {
        type: String,
        enum: [
          "unpaid",
          "checkout",
          "paid",
          "refund_required",
          "refunded",
          "failed",
        ],
        default: "unpaid",
      },
      checkoutStarted: { type: Boolean, default: false },
      status: {
        type: String,
        enum: ["pending", "confirmed", "completed", "cancelled", "expired"],
        default: "pending",
      },
      expiresAt: { type: Date, required: true },
    },
    { timestamps: true },
  ),
);
Booking.schema.index({ status: 1, expiresAt: 1 });
