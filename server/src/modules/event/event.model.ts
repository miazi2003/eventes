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
