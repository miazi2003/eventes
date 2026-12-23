"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { api, BookingData, price } from "../../../event-types";
export default function BookingDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [booking, setBooking] = useState<BookingData>();
  const [message, setMessage] = useState("Loading booking...");
  const [busy, setBusy] = useState(false);
  async function load() {
    setBooking(await api("/private/bookings/" + id));
  }
  useEffect(() => {
    load()
      .then(() => setMessage(""))
      .catch((error) => setMessage(error.message));
  }, [id]);
  async function change(method: string, quantity?: number) {
    setBusy(true);
    try {
      await api(
        "/private/bookings/" + id + (method === "POST" ? "/cancel" : ""),
        method,
        quantity === undefined ? undefined : { quantity },
      );
      if (method === "DELETE") { location.assign("/attendee/bookings"); return; }
      await load();
      setMessage("Booking updated");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <Link href="/attendee/bookings">Back to bookings</Link>
      <h1>Booking details</h1>
      <p role="status">{message}</p>
      {booking && (
        <>
          <h2>{booking.eventId.title}</h2>
          <p>
            {booking.quantity} tickets ·{" "}
            {price(booking.quantity * booking.unitPriceCents)} ·{" "}
            {booking.status}
            <br />
            Reservation deadline: {new Date(booking.expiresAt).toLocaleString()}
          </p>
          {booking.status === "pending" && (
            <>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void change(
                    "PATCH",
                    Number(new FormData(event.currentTarget).get("quantity")),
                  );
                }}
              >
                <label>
                  Tickets
                  <input
                    key={booking.quantity}
                    name="quantity"
                    type="number"
                    min="1"
                    max="100"
                    defaultValue={booking.quantity}
                    required
                  />
                </label>
                <button disabled={busy}>Update quantity</button>
              </form>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => change("POST")}
              >
                Cancel booking
              </button>
            </>
          )}
          {['cancelled', 'expired'].includes(booking.status) && booking.paymentStatus === 'unpaid' && <button disabled={busy} onClick={() => { if (confirm('Permanently delete this unpaid booking?')) void change('DELETE'); }}>Permanently delete booking</button>}
          <p>
            Cancellation preserves history. Confirmed bookings cannot be changed
            here.
          </p>
        </>
      )}
    </section>
  );
}
