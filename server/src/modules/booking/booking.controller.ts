import type { RequestHandler } from "express";
import mongoose from "mongoose";
import { Booking } from "./booking.model.js";
import { createBooking, changeBooking, releaseExpiredBookings, completePaidBooking } from "./booking.service.js";
import { recoverPayments } from "../payment/payment.service.js";
import { HttpError } from "../../utils/http-error.js";
import { integer } from "../../utils/validation.js";

export const listBookings: RequestHandler = async (_req, res) => {
  await releaseExpiredBookings({ attendeeId: res.locals.user.id });
  res.json(
    await Booking.find({ attendeeId: res.locals.user.id })
      .populate("eventId")
      .sort("-createdAt"),
  );
};

export const reserveBooking: RequestHandler = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.body?.eventId))
    throw new HttpError(400, "Invalid event ID");
  await releaseExpiredBookings({ eventId: req.body.eventId });
  res
    .status(201)
    .json(
      await createBooking(
        req.body?.eventId,
        res.locals.user.id,
        integer(req.body?.quantity, "Quantity", 1, 100),
      ),
    );
};

export const getBooking: RequestHandler = async (req, res) => {
  const ownedBooking = {
    _id: String(req.params.id),
    attendeeId: res.locals.user.id,
  };
  if (!(await Booking.exists(ownedBooking))) throw new HttpError(404, "Booking not found");
  await recoverPayments(ownedBooking._id);
  await releaseExpiredBookings(ownedBooking);
  const booking = await Booking.findOne(ownedBooking).populate("eventId");
  if (!booking) throw new HttpError(404, "Booking not found");
  res.json(booking);
};

export const updateBooking: RequestHandler = async (req, res) => {
  res.json(
    await changeBooking(
      String(req.params.id),
      res.locals.user.id,
      integer(req.body?.quantity, "Quantity", 1, 100),
    ),
  );
};

export const cancelBooking: RequestHandler = async (req, res) => {
  res.json(await changeBooking(String(req.params.id), res.locals.user.id));
};

export const deleteBooking: RequestHandler = async (req, res) => {
  // Only terminal, unpaid records can be removed; active seats are never affected.
  const booking = await Booking.findOneAndDelete({
    _id: req.params.id,
    attendeeId: res.locals.user.id,
    status: { $in: ["cancelled", "expired"] },
    paymentStatus: "unpaid",
    checkoutStarted: { $ne: true },
  });
  if (!booking)
    throw new HttpError(
      409,
      "Only your cancelled or expired unpaid bookings can be permanently deleted",
    );
  res.json({ message: "Booking permanently deleted" });
};

export const completeBooking: RequestHandler = async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id))
    throw new HttpError(400, "Invalid ID");
  await completePaidBooking(String(req.params.id), res.locals.user.id);
  res.json({ message: "Booking completed" });
};
