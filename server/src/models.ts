import mongoose from "mongoose";

export const Event = mongoose.model(
  "Event",
  new mongoose.Schema(
    {
      title: { type: String, required: true, maxlength: 150 },
      description: { type: String, required: true, maxlength: 5000 },
      category: { type: String, required: true, maxlength: 60 },
      location: { type: String, required: true, maxlength: 300 },
      imageUrl: { type: String, trim: true, maxlength: 2048, default: "" },
      date: { type: Date, required: true },
      priceCents: { type: Number, required: true, min: 0, max: 100000000, validate: Number.isSafeInteger },
      capacity: { type: Number, required: true, min: 1, max: 1000000, validate: Number.isSafeInteger },
      reservedSeats: { type: Number, default: 0, min: 0, max: 1000000, validate: Number.isSafeInteger },
      organizerId: { type: String, required: true, index: true },
      deleted: { type: Boolean, default: false },
    },
    { timestamps: true },
  ),
);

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
