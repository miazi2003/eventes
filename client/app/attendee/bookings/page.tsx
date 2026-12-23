"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, BookingData, price } from "../../event-types";
export default function Bookings() {
  const [bookings, setBookings] = useState<BookingData[]>([]);
  const [message, setMessage] = useState("Loading bookings...");
  useEffect(() => {
    api("/private/bookings")
      .then((data) => {
        setBookings(data);
        setMessage(data.length ? "" : "No bookings yet.");
      })
      .catch((error) => setMessage(error.message));
  }, []);
  return (
    <section>
      <h1>Your bookings</h1>
      <p role="status">{message}</p>
      {bookings.map((booking) => (
        <article key={booking._id}>
          <h2>
            <Link href={"/attendee/bookings/" + booking._id}>
              {booking.eventId.title}
            </Link>
          </h2>
          <p>
            {booking.quantity} tickets ·{" "}
            {price(booking.quantity * booking.unitPriceCents)} ·{" "}
            {booking.status} ? Payment: {booking.paymentStatus}
          </p>
        </article>
      ))}
    </section>
  );
}
