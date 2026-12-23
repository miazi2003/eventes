"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import BookingTable from "../../booking-table";
import { api, BookingData } from "../../event-types";
import LoadingSkeleton from "../../loading-skeleton";
export default function Bookings() {
  const [bookings, setBookings] = useState<BookingData[]>([]);
  const [message, setMessage] = useState("Loading bookings...");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api("/private/bookings")
      .then((data) => {
        setBookings(data);
        setMessage("");
      })
      .catch((error) => setMessage(error.message))
      .finally(() => setLoading(false));
  }, []);
  return (
    <section>
      <h1>Your bookings</h1>
      <p>Your plans, reservations, and payment updates in one place. <Link href="/events">Explore events</Link></p>
      {loading ? <LoadingSkeleton label="Loading bookings" /> : <p role="status">{message}</p>}
      {!loading && !message && <BookingTable bookings={bookings} action={(booking) => <Link href={"/attendee/bookings/" + booking._id}>View booking</Link>} />}
    </section>
  );
}
