import { Router } from "express";
import { requireRole } from "../../middlewares/require-role.js";
import { validateId } from "../../middlewares/validate-id.js";
import { listEvents, getEvent, listOrganizerEvents, createEvent, updateEvent, deleteEvent } from "./event.controller.js";

export const eventRoutes = Router();
eventRoutes.param("id", validateId);
eventRoutes.get("/events", listEvents);
eventRoutes.get("/events/:id", getEvent);
eventRoutes.get("/private/events", requireRole("organizer"), listOrganizerEvents);
eventRoutes.post("/private/events", requireRole("organizer"), createEvent);
eventRoutes.put("/private/events/:id", requireRole("organizer"), updateEvent);
eventRoutes.delete("/private/events/:id", requireRole("organizer"), deleteEvent);
