import mongoose from "mongoose";
import { Booking } from "../booking/booking.model.js";
import { Event } from "../event/event.model.js";
import { Payment } from "../payment/payment.model.js";
import { HttpError } from "../../utils/http-error.js";

export async function getOverview(id: string, role: string) {
  if (role === "attendee") {
    const bookings = await Booking.find({ attendeeId: id })
      .populate("eventId")
      .sort("-createdAt");
    return {
      totalBookings: bookings.length,
      pending: bookings.filter((b) => b.status === "pending").length,
      confirmed: bookings.filter((b) => b.status === "confirmed").length,
      bookings,
    };
  } else if (role === "organizer") {
    const events = await Event.find({ organizerId: id });
    const bookings = await Booking.find({
      eventId: { $in: events.map((e) => e._id) },
    })
      .populate("eventId")
      .sort("-createdAt");
    return {
      totalEvents: events.filter((e) => !e.deleted).length,
      totalBookings: bookings.length,
      bookings,
    };
  } else if (role === "admin") {
    return {
      totalUsers: await mongoose.connection
        .db!.collection("user")
        .countDocuments(),
      totalPayments: await Payment.countDocuments(),
      needsAttention: await Payment.countDocuments({ needsAttention: true }),
    };
  } else throw new HttpError(403, "Unknown role");
}
