"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { api, EventData, price } from "../../event-types";
export default function EventDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [event, setEvent] = useState<EventData>();
  const [message, setMessage] = useState("Loading event...");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api("/events/" + id)
      .then((data) => {
        setEvent(data);
        setMessage("");
      })
      .catch((error) => setMessage(error.message));
  }, [id]);
  async function book(form: React.FormEvent<HTMLFormElement>) {
    form.preventDefault();
    const quantity = Number(new FormData(form.currentTarget).get("quantity"));
    setBusy(true);
    try {
      const booking = await api("/private/bookings", "POST", {
        eventId: id,
        quantity,
      });
      location.assign("/attendee/bookings/" + booking._id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Booking failed");
      setBusy(false);
    }
  }
  return (
    <section>
      <Link href="/events">Back to events</Link>
      <p role="status">{message}</p>
      {event && (
        <>
          <h1>{event.title}</h1>
          <p>{event.description}</p>
          <p>
            {event.category} · {event.location}
            <br />
            {new Date(event.date).toLocaleString()}
            <br />
            {price(event.priceCents)} per ticket ·{" "}
            {event.capacity - event.reservedSeats} seats available
          </p>
          <form onSubmit={book}>
            <label>
              Tickets
              <input
                name="quantity"
                type="number"
                min={1}
                max={Math.min(100, event.capacity - event.reservedSeats)}
                defaultValue={1}
                required
              />
            </label>
            <button
              disabled={
                busy ||
                event.capacity <= event.reservedSeats ||
                new Date(event.date) <= new Date()
              }
            >
              {busy ? "Reserving..." : "Reserve tickets"}
            </button>
          </form>
          <p>
            Attendee login required. Pending seats are held for up to 15
            minutes. No payment is collected yet.
          </p>
        </>
      )}
    </section>
  );
}
