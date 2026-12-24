import type { RequestHandler } from "express";
import { Event } from "../event/event.model.js";
import { releaseExpiredBookings } from "../booking/booking.service.js";
import { HttpError } from "../../utils/http-error.js";
import { eventInput } from "../../utils/validation.js";
import { updateOwnedEvent, deleteOwnedEvent } from "./event.service.js";

export const listEvents: RequestHandler = async (req, res) => {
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
};

export const getEvent: RequestHandler = async (req, res) => {
  await releaseExpiredBookings({ eventId: String(req.params.id) });
  const event = await Event.findOne({ _id: req.params.id, deleted: false });
  if (!event) throw new HttpError(404, "Event not found");
  res.json(event);
};

export const listOrganizerEvents: RequestHandler = async (_req, res) => {
  res.json(
    await Event.find({ organizerId: res.locals.user.id, deleted: false }).sort(
      "-createdAt",
    ),
  );
};

export const createEvent: RequestHandler = async (req, res) => {
  const event = await Event.create({
    ...eventInput(req.body),
    organizerId: res.locals.user.id,
  });
  res.status(201).json(event);
};

export const updateEvent: RequestHandler = async (req, res) => {
  const input = eventInput(req.body);
  res.json(await updateOwnedEvent(String(req.params.id), res.locals.user.id, input));
};

export const deleteEvent: RequestHandler = async (req, res) => {
  await deleteOwnedEvent(String(req.params.id), res.locals.user.id);
  res.json({ message: "Event deleted" });
};
