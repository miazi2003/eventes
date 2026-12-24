"use client";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, BookingData, price } from "./event-types";
import BookingTable from "./booking-table";
import { Dialog } from "../components/ui/dialog";
import { Badge } from "../components/ui/badge";
import LoadingSkeleton from "./loading-skeleton";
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

function refundLabel(payment: PaymentRow) {
  const status = payment.refundStatus?.trim();
  if (status) return status.replaceAll("_", " ");
  if (payment.state === "refund_required") return "Required";
  if (payment.state === "refund_pending") return "Pending";
  if (payment.state === "refunded") return "Refunded";
  return "No refund recorded";
}
export default function DashboardData({ role }: { role: string }) {
  const [overview, setOverview] = useState<Overview>();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [message, setMessage] = useState("Loading overview...");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<UserRow>();
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [editError, setEditError] = useState("");
  const [userRole, setUserRole] = useState("");
  const [blocked, setBlocked] = useState(false);
  async function load() {
    const nextOverview = await api("/private/overview");
    if (role === "admin") {
      const [nextUsers, nextPayments] = await Promise.all([api("/private/admin/users"), api("/private/admin/payments")]);
      setUsers(nextUsers);
      setPayments(nextPayments);
    }
    setOverview(nextOverview);
  }
  useEffect(() => {
    setLoading(true);
    load()
      .then(() => setMessage(""))
      .catch((error) => setMessage(error.message))
      .finally(() => setLoading(false));
  }, [role]);
  async function changeUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || busy) return;
    if (blocked && !editing.blocked && !confirmBlock) {
      setConfirmBlock(true);
      return;
    }
    setBusy(true);
    setEditError("");
    try {
      await api("/private/admin/users/" + editing.id, "PATCH", { role: userRole, blocked });
      setUsers((current) => current.map((user) => user.id === editing.id ? { ...user, role: userRole, blocked } : user));
      setEditing(undefined);
      setMessage("User updated.");
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "Update failed");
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
  if (loading) return <LoadingSkeleton variant="dashboard" label="Loading dashboard data" />;
  return (
    <div>
      <p role="status">{message}</p>
      {editing && <Dialog title={confirmBlock ? "Block this user?" : "Edit User"} variant={confirmBlock ? "alert" : "dialog"} busy={busy} onClose={() => setEditing(undefined)}>
        <form className="event-editor" onSubmit={changeUser}>
          {confirmBlock ? <p>{editing.email} will lose access to their account.</p> : <>
            <p>{editing.name} <br />{editing.email}</p>
            <label>Role<select value={userRole} onChange={(event) => setUserRole(event.target.value)} disabled={busy}><option>attendee</option><option>organizer</option><option>admin</option></select></label>
            <label className="checkbox-label"><Input type="checkbox" checked={blocked} onChange={(event) => setBlocked(event.target.checked)} disabled={busy} /> Block account</label>
          </>}
          {editError && <p role="alert">{editError}</p>}
          <div className="dialog-actions"><Button type="button" variant="outline" disabled={busy} onClick={() => confirmBlock ? setConfirmBlock(false) : setEditing(undefined)}>{confirmBlock ? "Back" : "Cancel"}</Button><Button disabled={busy} variant={confirmBlock ? "destructive" : "default"}>{busy ? "Saving…" : confirmBlock ? "Block user" : "Save changes"}</Button></div>
        </form>
      </Dialog>}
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
                  : "Recent bookings"}
              </h2>
              <BookingTable
                bookings={role === "attendee" ? overview.bookings.slice(0, 5) : overview.bookings}
                action={(booking) => {
                  if (role === "attendee") return <Link href={"/attendee/bookings/" + booking._id}>View booking</Link>;
                  if (booking.status !== "confirmed" || booking.paymentStatus !== "paid") return "No action";
                  if (!booking.eventId) return "Event unavailable";
                  const started = new Date(booking.eventId.date).getTime() <= Date.now();
                  return (
                    <>
                      <Button variant="outline" disabled={busy || !started} onClick={() => complete(booking._id)}>Mark completed</Button>
                      {!started && <small>Available after the event starts</small>}
                    </>
                  );
                }}
              />
              {role === "attendee" && <Link className="text-link" href="/attendee/bookings">View booking history</Link>}
            </>
          )}
          {role === "admin" && (
            <>
              <section className="workspace-section" id="users">
                <h2>Users</h2>
                {users.length ? <div className="table-wrap"><table className="data-table">
                  <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
                  <tbody>{users.map((user) => <tr key={user.id}>
                    <td data-label="Name"><strong>{user.name}</strong></td>
                    <td data-label="Email">{user.email}</td>
                    <td data-label="Role"><Badge>{user.role}</Badge></td>
                    <td data-label="Status"><Badge data-status={user.blocked ? "cancelled" : "confirmed"}>{user.blocked ? "Blocked" : "Active"}</Badge></td>
                    <td data-label="Action"><Button variant="outline" onClick={() => {
                      setUserRole(user.role); setBlocked(user.blocked); setEditError(""); setConfirmBlock(false); setEditing(user);
                    }}>Edit user</Button></td>
                  </tr>)}</tbody>
                </table></div> : <p>No users to display.</p>}
              </section>
              <section className="workspace-section" id="payments">
                <h2>Payments</h2>
                {payments.length ? <div className="table-wrap"><table className="data-table">
                  <thead><tr><th>Event</th><th>Amount</th><th>Payment</th><th>Refund</th><th>Details</th></tr></thead>
                  <tbody>{payments.map((payment) => <tr key={payment._id}>
                    <td data-label="Event"><strong>{payment.bookingId?.eventId?.title || "Booking unavailable"}</strong></td>
                    <td data-label="Amount">{price(payment.amountCents)}</td>
                    <td data-label="Payment"><Badge data-status={payment.state}>{payment.state.replaceAll("_", " ")}</Badge>{payment.needsAttention && <small>Needs attention</small>}</td>
                    <td data-label="Refund">{refundLabel(payment)}</td>
                    <td data-label="Details">
                      <details><summary>References</summary><small>Session: {payment.sessionId || "Not recorded"}<br />Payment: {payment.intentId || "Not recorded"}<br />Refund: {payment.refundId || "Not recorded"}</small></details>
                      {["refund_required", "refund_pending"].includes(payment.state) && <Button variant="outline" disabled={busy} onClick={() => retryRefund(payment._id)}>Check refund</Button>}
                    </td>
                  </tr>)}</tbody>
                </table></div> : <p>No payments to display.</p>}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
