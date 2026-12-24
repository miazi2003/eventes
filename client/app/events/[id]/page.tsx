"use client";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import EventImage from "../../event-image";
import LoadingSkeleton from "../../loading-skeleton";
import { api, countLabel, EventData, price } from "../../event-types";
import { Badge } from "../../../components/ui/badge";
import { useCurrentUser } from "../../current-user";
import { getEventAction } from "../../event-access";
export default function EventDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const user = useCurrentUser();
  const [event, setEvent] = useState<EventData>();
  const [message, setMessage] = useState("Loading event...");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const action = getEventAction(user, event?.organizerId);
  const seats = event ? Math.max(0, event.capacity - event.reservedSeats) : 0;
  const maxQuantity = Math.min(100, seats);
  const started = event ? new Date(event.date) <= new Date() : false;
  useEffect(() => {
    let active = true;
    setEvent(undefined);
    setLoading(true);
    setMessage("Loading event...");
    api("/events/" + id)
      .then((data) => {
        if (!active) return;
        setEvent(data);
        setMessage("");
      })
      .catch((error) => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  async function book(form: React.FormEvent<HTMLFormElement>) {
    form.preventDefault();
    if (action !== "book") return;
    setError("");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > Math.min(100, seats)) {
      setError("Choose a whole number of tickets within the available seats (up to 100).");
      return;
    }
    setBusy(true);
    try {
      const booking = await api("/private/bookings", "POST", {
        eventId: id,
        quantity,
      });
      location.assign("/attendee/bookings/" + booking._id);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Booking failed. Try again.");
      setBusy(false);
    }
  }
  return (
    <section className="event-detail">
      <Link href="/events">Back to events</Link>
      {loading ? <LoadingSkeleton variant="details" label="Loading event details" /> : <p role="status">{message}</p>}
      {event && (
        <div className={action || user === "loading" ? "event-detail-layout" : "event-detail-layout event-detail-info-only"}>
          <div className="event-description">
            <Badge>{event.category}</Badge>
            <h1>{event.title}</h1>
            <div className="event-detail-photo">
              <EventImage imageUrl={event.imageUrl} category={event.category} sizes="(max-width: 900px) 100vw, 60vw" />
            </div>
            <dl className="event-facts">
              <div><dt>When</dt><dd>{new Date(event.date).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}</dd></div>
              <div><dt>Where</dt><dd>{event.location}</dd></div>
              <div><dt>Availability</dt><dd>{countLabel(seats, "seat")} available</dd></div>
              {action !== "book" && <div><dt>Price per ticket</dt><dd>{price(event.priceCents)}</dd></div>}
            </dl>
            <h2>About this event</h2>
            <p className="event-description-copy">{event.description}</p>
          </div>
          {user === "loading" && <LoadingSkeleton variant="account" label="Checking booking access" />}
          {action === "login" && (
            <aside className="reservation-panel">
              <Button asChild><Link href={"/login?next=" + encodeURIComponent("/events/" + id)}>Log in to book</Link></Button>
            </aside>
          )}
          {action === "manage" && (
            <aside className="reservation-panel">
              <Button asChild><Link href={"/organizer/events?edit=" + encodeURIComponent(id)}>Manage Event</Link></Button>
            </aside>
          )}
          {action === "book" && <form className="reservation-panel" onSubmit={book}>
            <p className="ticket-price"><strong>{price(event.priceCents)}</strong> per ticket</p>
            <h2>Save your seat</h2>
            <p>Choose tickets, then continue to payment from your booking.</p>
            <label htmlFor="ticket-quantity">Tickets</label>
            <div className="quantity-stepper">
              <Button type="button" variant="outline" aria-label="Remove one ticket" disabled={busy || started || !seats || !quantity || quantity <= 1} onClick={() => setQuantity(Math.max(1, quantity - 1))}>&minus;</Button>
              <Input
                id="ticket-quantity"
                name="quantity"
                type="number"
                min={1}
                max={Math.max(1, Math.min(100, seats))}
                value={Number.isNaN(quantity) ? "" : quantity}
                onChange={(change) => setQuantity(change.target.valueAsNumber)}
                disabled={!seats || started || busy}
                required
              />
              <Button type="button" variant="outline" aria-label="Add one ticket" disabled={busy || started || !seats || quantity >= maxQuantity} onClick={() => setQuantity(Math.min(maxQuantity, (quantity || 0) + 1))}>+</Button>
            </div>
            <div className="reservation-total"><span>Total</span><strong>{price(event.priceCents * (Number.isFinite(quantity) && quantity > 0 ? quantity : 0))}</strong></div>
            {error && <p role="alert">{error}</p>}
            {(started || !seats) && <p role="status">{started ? "This event has already started. Explore upcoming events to find your next plan." : "This event is sold out. Explore other events for available seats."}</p>}
            <Button
              disabled={
                busy ||
                !seats || started
              }
            >
              {busy ? "Reserving..." : "Reserve tickets"}
            </Button>
            <p>
              Reservations are held for up to 15 minutes before checkout.
            </p>
          </form>}
        </div>
      )}
    </section>
  );
}
