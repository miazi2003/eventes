"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { ConfirmDialog, Dialog } from "../../../components/ui/dialog";
import { api, EventData, price } from "../../event-types";
import LoadingSkeleton from "../../loading-skeleton";
import EventForm from "./event-form";

export default function ManageEvents() {
  const [events, setEvents] = useState<EventData[]>([]);
  const [editor, setEditor] = useState<EventData | "new">();
  const [deleting, setDeleting] = useState<EventData>();
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const editId = new URLSearchParams(location.search).get("edit");
    api("/private/events")
      .then((ownedEvents: EventData[]) => {
        setEvents(ownedEvents);
        if (editId) setEditor(ownedEvents.find((event) => event._id === editId));
      })
      .catch((error) => setError(error.message))
      .finally(() => setLoading(false));
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const existing = editor === "new" ? undefined : editor;
    setBusy(true);
    setDialogError("");
    try {
      const date = new Date(String(data.get("date")));
      if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) throw new Error("Choose a future event date and time.");
      const priceText = String(data.get("price"));
      if (!/^\d+(\.\d{1,2})?$/.test(priceText)) throw new Error("Use a price with up to two decimal places.");
      const [whole, fraction = ""] = priceText.split(".");
      const saved: EventData = await api(
        "/private/events" + (existing ? "/" + existing._id : ""),
        existing ? "PUT" : "POST",
        {
          title: data.get("title"), category: data.get("category"), description: data.get("description"),
          date: date.toISOString(), location: data.get("location"), imageUrl: String(data.get("imageUrl") || "").trim(),
          priceCents: Number(whole) * 100 + Number(fraction.padEnd(2, "0")),
          capacity: Number(data.get("capacity")),
        },
      );
      setEvents((current) => existing ? current.map((item) => item._id === saved._id ? saved : item) : [saved, ...current]);
      setNotice(existing ? "Event updated." : "Event created.");
      setEditor(undefined);
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : "Could not save the event.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setDialogError("");
    try {
      await api("/private/events/" + deleting._id, "DELETE");
      setEvents((current) => current.filter((event) => event._id !== deleting._id));
      setDeleting(undefined);
      setNotice("Event deleted.");
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : "Could not delete the event.");
    } finally {
      setBusy(false);
    }
  }

  function openEditor(event: EventData | "new") {
    setDialogError("");
    setEditor(event);
  }

  return (
    <section>
      <div className="workspace-heading">
        <div><h1>My Events</h1><p>Manage your listings and track reserved seats.</p></div>
        <Button disabled={loading} onClick={() => openEditor("new")}>+ Create Event</Button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {loading && <LoadingSkeleton label="Loading your events" />}
      {!loading && !error && !events.length && <div className="empty-state"><p>You have no published events yet.</p><Button onClick={() => openEditor("new")}>Create your first event</Button></div>}
      {!!events.length && (
        <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Event</th><th>Date</th><th>Location</th><th>Price</th><th>Reserved / capacity</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{events.map((event) => (
            <tr key={event._id}>
              <td data-label="Event"><strong>{event.title}</strong><small>{event.category}</small></td>
              <td data-label="Date">{new Date(event.date).toLocaleString()}</td>
              <td data-label="Location">{event.location}</td>
              <td data-label="Price">{price(event.priceCents)}</td>
              <td data-label="Reserved / capacity"><span>{event.reservedSeats} / {event.capacity}</span><progress aria-label="Reserved seats" value={event.reservedSeats} max={event.capacity} /></td>
              <td data-label="Status"><Badge>{new Date(event.date).getTime() <= Date.now() ? "Past" : event.reservedSeats >= event.capacity ? "Sold out" : "Upcoming"}</Badge></td>
              <td data-label="Actions">
                <details className="row-menu">
                  <summary aria-label={"Actions for " + event.title}>Actions</summary>
                  <div>
                    <Link href={"/events/" + event._id}>View</Link>
                    <button onClick={(e) => { e.currentTarget.closest("details")?.removeAttribute("open"); openEditor(event); }}>Edit</button>
                    <button onClick={(e) => { e.currentTarget.closest("details")?.removeAttribute("open"); setDialogError(""); setDeleting(event); }}>Delete</button>
                  </div>
                </details>
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {editor && <Dialog title={editor === "new" ? "Create Event" : "Edit Event"} busy={busy} onClose={() => setEditor(undefined)}>
        <EventForm event={editor === "new" ? undefined : editor} busy={busy} error={dialogError} onSave={save} onCancel={() => setEditor(undefined)} />
      </Dialog>}
      {deleting && <ConfirmDialog title="Delete event?" description={`“${deleting.title}” will be removed from browsing. Events with active bookings cannot be deleted.`} action="Delete event" busy={busy} error={dialogError} onConfirm={remove} onClose={() => setDeleting(undefined)} />}
    </section>
  );
}
