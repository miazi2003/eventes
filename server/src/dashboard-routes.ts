import { Router } from "express";
import mongoose from "mongoose";
import { authenticate, requireRole } from "./middleware.js";
import { Profile } from "./auth.js";
import { Event, Booking } from "./models.js";
import { Payment } from "./payment-model.js";
import { HttpError } from "./validation.js";
import { retryRefund } from "./payments.js";

export const dashboardRoutes = Router();
dashboardRoutes.use("/private", authenticate);
dashboardRoutes.get("/private/overview", async (_req, res) => {
  const { id, role } = res.locals.user;
  if (role === "attendee") {
    const bookings = await Booking.find({ attendeeId: id })
      .populate("eventId")
      .sort("-createdAt");
    res.json({
      totalBookings: bookings.length,
      pending: bookings.filter((b) => b.status === "pending").length,
      confirmed: bookings.filter((b) => b.status === "confirmed").length,
      bookings,
    });
  } else if (role === "organizer") {
    const events = await Event.find({ organizerId: id });
    const bookings = await Booking.find({
      eventId: { $in: events.map((e) => e._id) },
    })
      .populate("eventId")
      .sort("-createdAt");
    res.json({
      totalEvents: events.filter((e) => !e.deleted).length,
      totalBookings: bookings.length,
      bookings,
    });
  } else if (role === "admin") {
    res.json({
      totalUsers: await mongoose.connection
        .db!.collection("user")
        .countDocuments(),
      totalPayments: await Payment.countDocuments(),
      needsAttention: await Payment.countDocuments({ needsAttention: true }),
    });
  } else throw new HttpError(403, "Unknown role");
});
dashboardRoutes.post(
  "/private/organizer/bookings/:id/complete",
  requireRole("organizer"),
  async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id))
      throw new HttpError(400, "Invalid ID");
    await mongoose.connection.transaction(async (session) => {
      const booking = await Booking.findOne({
        _id: req.params.id,
        status: "confirmed",
        paymentStatus: "paid",
      }).session(session);
      if (!booking)
        throw new HttpError(
          409,
          "Only paid confirmed bookings can be completed",
        );
      const event = await Event.findOne({
        _id: booking.eventId,
        organizerId: res.locals.user.id,
        date: { $lte: new Date() },
      }).session(session);
      if (!event)
        throw new HttpError(
          403,
          "You must own the event and it must have started",
        );
      booking.status = "completed";
      await booking.save({ session });
    });
    res.json({ message: "Booking completed" });
  },
);
dashboardRoutes.use("/private/admin", requireRole("admin"));
dashboardRoutes.get("/private/admin/users", async (_req, res) => {
  const users = await mongoose.connection
    .db!.collection("user")
    .find({}, { projection: { name: 1, email: 1 } })
    .toArray();
  const profiles = await Profile.find();
  res.json(
    users.map((user) => {
      const profile = profiles.find((p) => p.userId === String(user._id));
      return {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: profile?.role || "attendee",
        blocked: profile?.blocked || false,
      };
    }),
  );
});
dashboardRoutes.patch("/private/admin/users/:id", async (req, res) => {
  const id = String(req.params.id);
  if (!mongoose.isObjectIdOrHexString(id))
    throw new HttpError(400, "Invalid user ID");
  const { role, blocked } = req.body || {};
  if (
    !["attendee", "organizer", "admin"].includes(role) ||
    typeof blocked !== "boolean"
  )
    throw new HttpError(400, "Choose a valid role and blocked status");
  // Admins cannot remove or block themselves. Two admins cannot demote each other
  // concurrently because each operation also writes its own active admin profile.
  if (id === res.locals.user.id && (role !== "admin" || blocked))
    throw new HttpError(409, "You cannot demote or block yourself");
  await mongoose.connection.transaction(async (session) => {
    const actor = await Profile.findOneAndUpdate(
      { userId: res.locals.user.id, role: "admin", blocked: false },
      { $inc: { adminRevision: 1 } },
      { session },
    );
    if (!actor) throw new HttpError(403, "Admin access changed; sign in again");
    if (
      !(await mongoose.connection
        .db!.collection("user")
        .findOne({ _id: new mongoose.Types.ObjectId(id) }, { session }))
    )
      throw new HttpError(404, "User not found");
    await Profile.updateOne(
      { userId: id },
      { $set: { role, blocked } },
      { upsert: true, runValidators: true, session },
    );
  });
  res.json({ message: "User updated" });
});
dashboardRoutes.get("/private/admin/payments", async (_req, res) => {
  res.json(
    await Payment.find()
      .populate({ path: "bookingId", populate: { path: "eventId" } })
      .sort("-createdAt"),
  );
});
dashboardRoutes.post(
  "/private/admin/payments/:id/retry-refund",
  async (req, res) => {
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
  },
);
