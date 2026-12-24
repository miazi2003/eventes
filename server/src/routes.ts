import { Router } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "./auth.js";
import mongoose from "mongoose";
import { requireRole } from "./middleware.js";
import { Event, Booking } from "./models.js";
import { HttpError, integer, eventInput } from "./validation.js";
import { recoverPayments } from "./payments.js";
import {
  createBooking,
  changeBooking,
  releaseExpiredBookings,
} from "./bookings.js";
export const routes = Router();
routes.param("id", (_req, _res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id))
    return next(new HttpError(400, "Invalid ID"));
  next();
});
routes.get("/events", async (req, res) => {
  await releaseExpiredBookings();
  const { search = "", category = "", sort = "date", page = "1" } = req.query;
  if ([search, category, sort, page].some((value) => typeof value !== "string"))
    throw new HttpError(400, "Invalid query parameters");
  if (
    String(search).length > 150 ||
    String(category).length > 60 ||
    !["date", "-date", "priceCents", "-priceCents"].includes(String(sort)) ||
    !/^[1-9]\d{0,4}$/.test(String(page))
  )
    throw new HttpError(400, "Invalid search, sort or page");
  const filter: Record<string, unknown> = { deleted: false };
  if (search)
    filter.title = {
      $regex: String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
  if (category) filter.category = category;
  const total = await Event.countDocuments(filter);
  const events = await Event.find(filter)
    .sort(`${sort} _id`)
    .skip((Number(page) - 1) * 10)
    .limit(10);
  res.json({ events, total, page: Number(page), pages: Math.ceil(total / 10) });
});
routes.get("/events/:id", async (req, res) => {
  await releaseExpiredBookings({ eventId: String(req.params.id) });
  const event = await Event.findOne({ _id: req.params.id, deleted: false });
  if (!event) throw new HttpError(404, "Event not found");
  res.json(event);
});
routes.get("/private/connections", async (req, res) => {
  const accounts = await auth.api.listUserAccounts({
    headers: fromNodeHeaders(req.headers),
  });
  // Only expose connection status, not provider account details.
  res.set("Cache-Control", "no-store");
  res.json({
    googleConnected: accounts.some(
      (account) => account.providerId === "google",
    ),
  });
});
routes.get("/private/events", requireRole("organizer"), async (_req, res) =>
  res.json(
    await Event.find({ organizerId: res.locals.user.id, deleted: false }).sort(
      "-createdAt",
    ),
  ),
);
routes.post("/private/events", requireRole("organizer"), async (req, res) => {
  const event = await Event.create({
    ...eventInput(req.body),
    organizerId: res.locals.user.id,
  });
  res.status(201).json(event);
});
routes.put(
  "/private/events/:id",
  requireRole("organizer"),
  async (req, res) => {
    const input = eventInput(req.body);
    await releaseExpiredBookings({ eventId: String(req.params.id) });
    const event = await Event.findOneAndUpdate(
      {
        _id: req.params.id,
        organizerId: res.locals.user.id,
        deleted: false,
        reservedSeats: { $lte: input.capacity },
      },
      { $set: input },
      { returnDocument: "after", runValidators: true },
    );
    if (!event)
      throw new HttpError(
        409,
        "Event not owned by you, unavailable, or capacity below reserved seats",
      );
    res.json(event);
  },
);
routes.delete(
  "/private/events/:id",
  requireRole("organizer"),
  async (req, res) => {
    // Soft deletion retains event information referenced by historical bookings.
    await releaseExpiredBookings({ eventId: String(req.params.id) });
    const event = await Event.findOneAndUpdate(
      {
        _id: req.params.id,
        organizerId: res.locals.user.id,
        deleted: false,
        reservedSeats: 0,
      },
      { $set: { deleted: true } },
    );
    if (!event)
      throw new HttpError(
        409,
        "Event not owned by you, unavailable, or has active bookings",
      );
    res.json({ message: "Event deleted" });
  },
);
routes.use("/private/bookings", requireRole("attendee"));
routes.get("/private/bookings", async (_req, res) => {
  await releaseExpiredBookings({ attendeeId: res.locals.user.id });
  res.json(
    await Booking.find({ attendeeId: res.locals.user.id })
      .populate("eventId")
      .sort("-createdAt"),
  );
});
routes.post("/private/bookings", async (req, res) => {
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
});
routes.get("/private/bookings/:id", async (req, res) => {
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
});
routes.patch("/private/bookings/:id", async (req, res) =>
  res.json(
    await changeBooking(
      String(req.params.id),
      res.locals.user.id,
      integer(req.body?.quantity, "Quantity", 1, 100),
    ),
  ),
);
routes.post("/private/bookings/:id/cancel", async (req, res) =>
  res.json(await changeBooking(String(req.params.id), res.locals.user.id)),
);

routes.delete("/private/bookings/:id", async (req, res) => {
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
});
