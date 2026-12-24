import { Event } from "../event/event.model.js";
import { releaseExpiredBookings } from "../booking/booking.service.js";
import { HttpError } from "../../utils/http-error.js";
import type { eventInput } from "../../utils/validation.js";

export async function updateOwnedEvent(id: string, organizerId: string, input: ReturnType<typeof eventInput>) {
  await releaseExpiredBookings({ eventId: id });
  const event = await Event.findOneAndUpdate(
    {
      _id: id,
      organizerId: organizerId,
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
  return event;
}

export async function deleteOwnedEvent(id: string, organizerId: string) {
  // Soft deletion retains event information referenced by historical bookings.
  await releaseExpiredBookings({ eventId: id });
  const event = await Event.findOneAndUpdate(
    {
      _id: id,
      organizerId: organizerId,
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
}
