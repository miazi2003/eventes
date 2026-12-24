import Link from "next/link";
import { Badge } from "../components/ui/badge";
import { BookingData, price } from "./event-types";

export default function BookingTable({ bookings, action }: {
  bookings: BookingData[];
  action: (booking: BookingData) => React.ReactNode;
}) {
  if (!bookings.length) return <div className="empty-state"><p>No bookings yet.</p><Link href="/events">Browse events</Link></div>;
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead><tr><th>Event</th><th>Date</th><th>Tickets</th><th>Total</th><th>Booking</th><th>Payment</th><th>Action</th></tr></thead>
        <tbody>
          {bookings.map((booking) => (
            <tr key={booking._id}>
              <td data-label="Event"><strong>{booking.eventId?.title || "Event unavailable"}</strong></td>
              <td data-label="Date">{booking.eventId ? new Date(booking.eventId.date).toLocaleDateString() : "Unavailable"}</td>
              <td data-label="Tickets">{booking.quantity}</td>
              <td data-label="Total">{price(booking.quantity * booking.unitPriceCents)}</td>
              <td data-label="Booking"><Badge data-status={booking.status}>{booking.status}</Badge></td>
              <td data-label="Payment"><Badge data-status={booking.paymentStatus}>{booking.paymentStatus.replaceAll("_", " ")}</Badge></td>
              <td data-label="Action">{action(booking)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
