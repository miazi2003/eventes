"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, BookingData, price } from "./event-types";
type Overview = {
  totalBookings?: number;
  totalEvents?: number;
  totalUsers?: number;
  totalPayments?: number;
  needsAttention?: number;
  pending?: number;
  confirmed?: number;
  bookings?: BookingData[];
};
type UserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  blocked: boolean;
};
type PaymentRow = {
  _id: string;
  amountCents: number;
  state: string;
  refundStatus?: string;
  needsAttention: boolean;
  bookingId: BookingData | null;
  sessionId?: string;
  intentId?: string;
  refundId?: string;
};
export default function DashboardData({ role }: { role: string }) {
  const [overview, setOverview] = useState<Overview>();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [message, setMessage] = useState("Loading overview...");
  const [busy, setBusy] = useState(false);
  async function load() {
    setOverview(await api("/private/overview"));
    if (role === "admin") {
      setUsers(await api("/private/admin/users"));
      setPayments(await api("/private/admin/payments"));
    }
  }
  useEffect(() => {
    load()
      .then(() => setMessage(""))
      .catch((error) => setMessage(error.message));
  }, [role]);
  async function changeUser(
    user: UserRow,
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      await api("/private/admin/users/" + user.id, "PATCH", {
        role: data.get("role"),
        blocked: data.get("blocked") === "on",
      });
      await load();
      setMessage("User updated");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }
  async function complete(id: string) {
    setBusy(true);
    try {
      await api("/private/organizer/bookings/" + id + "/complete", "POST", {});
      await load();
      setMessage("Booking completed");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }
  async function retryRefund(id: string) {
    setBusy(true);
    try {
      await api("/private/admin/payments/" + id + "/retry-refund", "POST", {});
      await load();
      setMessage("Refund checked");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Retry failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <p role="status">{message}</p>
      {overview && (
        <>
          <div className="stats">
            {Object.entries(overview)
              .filter(([key]) => key !== "bookings")
              .map(([key, value]) => (
                <p key={key}>
                  <strong>{String(value)}</strong>
                  <br />
                  {key.replace(/([A-Z])/g, " $1")}
                </p>
              ))}
          </div>
          {overview.bookings && (
            <>
              <h2>
                {role === "organizer"
                  ? "Bookings for your events"
                  : "Booking history"}
              </h2>
              {!overview.bookings.length && <p>No bookings yet.</p>}
              {overview.bookings.map((booking) => (
                <article key={booking._id}>
                  <h3>{booking.eventId?.title || "Event unavailable"}</h3>
                  <p>
                    {booking.quantity} tickets ·{" "}
                    {price(booking.quantity * booking.unitPriceCents)}
                    <br />
                    {booking.status} · Payment: {booking.paymentStatus}
                  </p>
                  {role === "attendee" && (
                    <Link href={"/attendee/bookings/" + booking._id}>
                      Open booking
                    </Link>
                  )}
                  {role === "organizer" && booking.status === "confirmed" && (
                    <button
                      disabled={busy}
                      onClick={() => complete(booking._id)}
                    >
                      Mark completed (after event starts)
                    </button>
                  )}
                </article>
              ))}
            </>
          )}
          {role === "admin" && (
            <>
              <h2>Users</h2>
              {users.map((user) => (
                <article key={user.id}>
                  <h3>{user.name}</h3>
                  <p>{user.email}</p>
                  <form onSubmit={(event) => changeUser(user, event)}>
                    <label>
                      Role
                      <select name="role" defaultValue={user.role}>
                        <option>attendee</option>
                        <option>organizer</option>
                        <option>admin</option>
                      </select>
                    </label>
                    <label>
                      <span>
                        Blocked{" "}
                        <input
                          name="blocked"
                          type="checkbox"
                          defaultChecked={user.blocked}
                        />
                      </span>
                    </label>
                    <button disabled={busy}>Save user</button>
                  </form>
                </article>
              ))}
              <h2>Payments</h2>
              {!payments.length && <p>No payments yet.</p>}
              {payments.map((payment) => (
                <article key={payment._id}>
                  <h3>
                    {payment.bookingId?.eventId?.title || "Booking unavailable"}
                  </h3>
                  <p>
                    {price(payment.amountCents)} · {payment.state}
                    <br />
                    Refund: {payment.refundStatus || "none"}{" "}
                    {payment.needsAttention && "— needs attention"}
                  </p>
                  {["refund_required", "refund_pending"].includes(
                    payment.state,
                  ) && (
                    <button
                      disabled={busy}
                      onClick={() => retryRefund(payment._id)}
                    >
                      Retry/check refund
                    </button>
                  )}
                  <p className="identifier">
                    Session: {payment.sessionId || "not created"}
                    <br />
                    Payment: {payment.intentId || "not paid"}
                    <br />
                    Refund: {payment.refundId || "none"}
                  </p>
                </article>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
