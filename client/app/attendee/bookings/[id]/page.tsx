"use client";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "../../../../components/ui/badge";
import { api, BookingData, countLabel, price } from "../../../event-types";
import { ConfirmDialog } from "../../../../components/ui/dialog";
import LoadingSkeleton from "../../../loading-skeleton";
export default function BookingDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [booking, setBooking] = useState<BookingData>();
  const [message, setMessage] = useState("Loading booking...");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<"POST" | "DELETE">();
  const [actionError, setActionError] = useState("");
  const canPay = booking?.status === "pending" && new Date(booking.expiresAt).getTime() > Date.now() && (
    booking.paymentStatus === "checkout" || (
      booking.paymentStatus === "unpaid" && booking.eventId && new Date(booking.eventId.date).getTime() >= Date.now() + 36 * 60_000
    )
  );
  async function load() {
    setBooking(await api("/private/bookings/" + id));
  }
  useEffect(() => {
    setLoading(true);
    setBooking(undefined);
    load()
      .then(() => {
        const result = new URLSearchParams(location.search).get("checkout");
        setMessage(
          result === "success"
            ? "Returned from Checkout. Use Check payment status if verification is still pending."
            : result === "cancelled"
              ? "You left Checkout. Check your booking status and reservation deadline below."
              : "",
        );
      })
      .catch((error) => setMessage(error.message))
      .finally(() => setLoading(false));
  }, [id]);
  async function change(method: string, quantity?: number) {
    setBusy(true);
    setActionError("");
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
      setConfirmation(undefined);
      setMessage(method === "POST" ? "Booking cancelled." : "Ticket quantity updated.");
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Update failed";
      if (confirmation) setActionError(reason);
      else setMessage(reason);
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
    <section className="booking-page">
      <Link href="/attendee/bookings">Back to bookings</Link>
      <h1>Booking details</h1>
      {loading ? <LoadingSkeleton variant="form" label="Loading booking details" /> : <p role="status">{message}</p>}
      {booking && (
        <div className="booking-summary">
          <h2>{booking.eventId?.title || "Event unavailable"}</h2>
          <p>
            {countLabel(booking.quantity, "ticket")} ·{" "}
            {price(booking.quantity * booking.unitPriceCents)}
          </p>
          {booking.eventId && <p>{new Date(booking.eventId.date).toLocaleString()}<br />{booking.eventId.location}</p>}
          <div className="reservation-total"><span>Total</span><strong>{price(booking.quantity * booking.unitPriceCents)}</strong></div>
          <div className="booking-statuses">
            <p>Booking <Badge data-status={booking.status}>{booking.status}</Badge></p>
            <p>Payment <Badge data-status={booking.paymentStatus}>{booking.paymentStatus.replaceAll("_", " ")}</Badge></p>
          </div>
          {booking.status === "pending" && <p>Complete payment before your reservation expires: <strong>{new Date(booking.expiresAt).toLocaleString()}</strong>. Availability is checked again at checkout.</p>}
          {booking.paymentStatus === "paid" && ["confirmed", "completed"].includes(booking.status) && <p className="payment-success"><span aria-hidden="true">&#10003;</span> Payment received. Your booking is {booking.status}.</p>}
          {booking.status === "expired" && <p>Your reservation has expired and these seats are no longer held. <Link href="/events">Explore events to reserve again.</Link></p>}
          <Button
            className="secondary"
            disabled={busy}
            onClick={() => load().catch((error) => setMessage(error.message))}
          >
            Check payment status
          </Button>
          {booking.status === "pending" && !canPay && <p>Checkout is unavailable. Check your booking status for updates.</p>}
          {canPay && (
              <Button disabled={busy} onClick={checkout}>
                {busy ? "Opening Checkout..." : "Pay with Stripe (test mode)"}
              </Button>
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
                    <Input
                      key={booking.quantity}
                      name="quantity"
                      type="number"
                      min="1"
                      max="100"
                      defaultValue={booking.quantity}
                      required
                    />
                  </label>
                  <Button disabled={busy}>Update quantity</Button>
                </form>
                <Button
                  className="secondary"
                  disabled={busy}
                  onClick={() => { setActionError(""); setConfirmation("POST"); }}
                >
                  Cancel booking
                </Button>
              </>
            )}
          {["cancelled", "expired"].includes(booking.status) &&
            booking.paymentStatus === "unpaid" && (
              <Button
                disabled={busy}
                onClick={() => { setActionError(""); setConfirmation("DELETE"); }}
              >
                Permanently delete booking
              </Button>
            )}
          {confirmation && <ConfirmDialog
            title={confirmation === "DELETE" ? "Delete booking?" : "Cancel booking?"}
            description={confirmation === "DELETE" ? "This permanently removes the unpaid booking from your history." : "Your reserved seats will be released. The cancelled booking will stay in your history."}
            action={confirmation === "DELETE" ? "Delete booking" : "Cancel booking"}
            busy={busy}
            error={actionError}
            onConfirm={() => change(confirmation)}
            onClose={() => setConfirmation(undefined)}
          />}
        </div>
      )}
    </section>
  );
}
