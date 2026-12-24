import mongoose from "mongoose";
import { Booking } from "./booking.model.js";
import { Event } from "../event/event.model.js";
import { HttpError } from "../../utils/http-error.js";

// The status change and seat release commit together; repeated cleanup is safe.
export async function releaseExpiredBookings(scope: { _id?: string; eventId?: string; attendeeId?: string } = {}) {
  const expired = await Booking.find({
    ...scope,
    status: "pending",
    expiresAt: { $lte: new Date() },
  })
    .sort({ expiresAt: 1 })
    .select("_id")
    .limit(50);
  for (const row of expired) {
    await mongoose.connection.transaction(async (session) => {
      const booking = await Booking.findOneAndUpdate(
        { _id: row._id, status: "pending", expiresAt: { $lte: new Date() } },
        { $set: { status: "expired" } },
        { returnDocument: "after", session },
      );
      if (booking)
        await Event.updateOne(
          { _id: booking.eventId },
          { $inc: { reservedSeats: -booking.quantity } },
          { session },
        );
    });
  }
}

export async function createBooking(
  eventId: string,
  attendeeId: string,
  quantity: number,
) {
  return mongoose.connection.transaction(async (session) => {
    // Competing transactions write the same event: only available capacity can win.
    const event = await Event.findOneAndUpdate(
      {
        _id: eventId,
        deleted: false,
        date: { $gt: new Date() },
        $expr: { $lte: [{ $add: ["$reservedSeats", quantity] }, "$capacity"] },
      },
      { $inc: { reservedSeats: quantity } },
      { returnDocument: "after", session },
    );
    if (!event)
      throw new HttpError(409, "Event unavailable or not enough seats");
    const expiresAt = new Date(
      Math.min(Date.now() + 15 * 60 * 1000, event.date.getTime()),
    );
    const [booking] = await Booking.create(
      [
        {
          eventId,
          attendeeId,
          quantity,
          unitPriceCents: event.priceCents,
          expiresAt,
        },
      ],
      { session },
    );
    return booking;
  });
}

export async function changeBooking(
  id: string,
  attendeeId: string,
  quantity?: number,
) {
  if (quantity !== undefined) {
    const booking = await Booking.findOne({ _id: id, attendeeId }).select("eventId");
    if (!booking) throw new HttpError(404, "Booking not found");
    await releaseExpiredBookings({ eventId: String(booking.eventId) });
  }
  return mongoose.connection.transaction(async (session) => {
    const booking = await Booking.findOne({ _id: id, attendeeId }).session(
      session,
    );
    if (!booking) throw new HttpError(404, "Booking not found");
    if (
      booking.status !== "pending" ||
      booking.paymentStatus !== "unpaid" ||
      booking.expiresAt.getTime() <= Date.now()
    )
      throw new HttpError(409, "Only unexpired pending bookings can change");
    const difference =
      quantity === undefined ? -booking.quantity : quantity - booking.quantity;
    const event = await Event.findOneAndUpdate(
      {
        _id: booking.eventId,
        deleted: false,
        date: { $gt: new Date() },
        $expr: {
          $lte: [{ $add: ["$reservedSeats", difference] }, "$capacity"],
        },
      },
      { $inc: { reservedSeats: difference } },
      { returnDocument: "after", session },
    );
    if (!event)
      throw new HttpError(409, "Event unavailable or not enough seats");
    if (quantity === undefined) booking.status = "cancelled";
    else booking.quantity = quantity;
    await booking.save({ session });
    return booking;
  });
}

export async function completePaidBooking(id: string, organizerId: string) {
  await mongoose.connection.transaction(async (session) => {
    const booking = await Booking.findOne({
      _id: id,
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
      organizerId: organizerId,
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
}
