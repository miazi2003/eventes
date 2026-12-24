import mongoose from "mongoose";

// Application authorization lives separately from Better Auth's internal records.
export const Profile = mongoose.model(
  "Profile",
  new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    role: {
      type: String,
      enum: ["attendee", "organizer", "admin"],
      default: "attendee",
    },
    blocked: { type: Boolean, default: false },
    adminRevision: { type: Number, default: 0 },
  }),
);
