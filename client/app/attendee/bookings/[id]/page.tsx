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
      .then(() => {
        const result = new URLSearchParams(location.search).get('checkout');
        setMessage(result === 'success' ? 'Returned from Checkout. The booking and payment status below come from the server; refresh if verification is still pending.' : result === 'cancelled' ? 'Checkout was cancelled. No confirmation is assumed; your reservation stays held until its deadline.' : '');
      })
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
      if (method === "DELETE") {
        location.assign("/attendee/bookings");
        return;
      }
      await load();
      setMessage("Booking updated");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }
  async function checkout() {
    setBusy(true);
    try {
      const data = await api(
        "/private/bookings/" + id + "/checkout",
        "POST",
        {},
      );
      location.assign(data.url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Checkout failed");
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
          <p>Payment: {booking.paymentStatus}</p>
          <p>
            Returning from Stripe does not confirm payment. Refresh to see the
            verified status. If you cancelled Checkout, your seats remain held
            until its deadline.
          </p>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => load().catch((error) => setMessage(error.message))}
          >
            Refresh status
          </button>
          {booking.status === "pending" &&
            ["unpaid", "checkout"].includes(booking.paymentStatus) && (
              <button disabled={busy} onClick={checkout}>
                {busy ? "Opening Checkout..." : "Pay with Stripe (test mode)"}
              </button>
            )}
          {booking.status === "pending" &&
            booking.paymentStatus === "unpaid" && (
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
          {["cancelled", "expired"].includes(booking.status) &&
            booking.paymentStatus === "unpaid" && (
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm("Permanently delete this unpaid booking?"))
                    void change("DELETE");
                }}
              >
                Permanently delete booking
              </button>
            )}
          <p>
            Cancellation preserves history. Confirmed bookings cannot be changed
            here.
          </p>
        </>
      )}
    </section>
  );
}
