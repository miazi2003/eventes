import { Router } from "express";
import { requireRole } from "../../middlewares/require-role.js";
import { validateId } from "../../middlewares/validate-id.js";
import {
  listBookings,
  reserveBooking,
  getBooking,
  updateBooking,
  cancelBooking,
  deleteBooking,
  completeBooking,
} from "./booking.controller.js";

export const bookingRoutes = Router();
bookingRoutes.param("id", validateId);
bookingRoutes.use("/private/bookings", requireRole("attendee"));
bookingRoutes.get("/private/bookings", listBookings);
bookingRoutes.post("/private/bookings", reserveBooking);
bookingRoutes.get("/private/bookings/:id", getBooking);
bookingRoutes.patch("/private/bookings/:id", updateBooking);
bookingRoutes.post("/private/bookings/:id/cancel", cancelBooking);
bookingRoutes.delete("/private/bookings/:id", deleteBooking);

export const organizerBookingRoutes = Router();
organizerBookingRoutes.post(
  "/private/organizer/bookings/:id/complete",
  requireRole("organizer"),
  completeBooking,
);
