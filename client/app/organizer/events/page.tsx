"use client";
import { useEffect, useState } from "react";
import { api, EventData, price } from "../../event-types";
export default function ManageEvents() {
  const [events, setEvents] = useState<EventData[]>([]);
  const [editing, setEditing] = useState<EventData>();
  const [message, setMessage] = useState("Loading...");
  const [busy, setBusy] = useState(false);
  async function load() {
    const data = await api("/private/events");
    setEvents(data);
  }
  useEffect(() => {
    load()
      .then(() => setMessage(""))
      .catch((error) => setMessage(error.message));
  }, []);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    try {
      const eventDate = new Date(String(data.get('date')));
      if (!Number.isFinite(eventDate.getTime()) || eventDate.getTime() <= Date.now()) throw new Error('Choose a future event date and time.');
      const priceText = String(data.get("price"));
      if (!/^\d+(\.\d{1,2})?$/.test(priceText))
        throw new Error("Price must have at most two decimal places");
      const [whole, fraction = ""] = priceText.split(".");
      const input = {
        title: data.get("title"),
        description: data.get("description"),
        category: data.get("category"),
        location: data.get("location"),
        date: new Date(String(data.get("date"))).toISOString(),
        priceCents: Number(whole) * 100 + Number(fraction.padEnd(2, "0")),
        capacity: Number(data.get("capacity")),
      };
      await api(
        "/private/events" + (editing ? "/" + editing._id : ""),
        editing ? "PUT" : "POST",
        input,
      );
      setEditing(undefined);
      form.reset();
      await load();
      setMessage("Event saved");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    if (
      !confirm(
        "Delete this event? Events with active bookings cannot be deleted.",
      )
    )
      return;
    try {
      await api("/private/events/" + id, "DELETE");
      await load();
      setMessage("Event deleted");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Delete failed");
    }
  }
  return (
    <section>
      <h1>Your events</h1>
      <p role="status">{message}</p>
      <h2>{editing ? "Edit event" : "Create event"}</h2>
      <form key={editing?._id || "new"} onSubmit={save}>
        {(["title", "description", "category", "location"] as const).map(
          (field) => (
            <label key={field}>
              {field}
              <input
                name={field}
                required
                maxLength={
                  field === "description"
                    ? 5000
                    : field === "location"
                      ? 300
                      : field === "category"
                        ? 60
                        : 150
                }
                defaultValue={editing?.[field]}
              />
            </label>
          ),
        )}
        <label>
          Date and time
          <input
            name="date"
            type="datetime-local"
            required
            defaultValue={
              editing
                ? new Date(
                    new Date(editing.date).getTime() -
                      new Date(editing.date).getTimezoneOffset() * 60000,
                  )
                    .toISOString()
                    .slice(0, 16)
                : ""
            }
          />
        </label>
        <label>
          Ticket price (USD)
          <input
            name="price"
            type="number"
            min="0"
            max="1000000"
            step="0.01"
            required
            defaultValue={editing ? (editing.priceCents / 100).toFixed(2) : ""}
          />
        </label>
        <label>
          Capacity
          <input
            name="capacity"
            type="number"
            min="1"
            max="1000000"
            required
            defaultValue={editing?.capacity}
          />
        </label>
        <button disabled={busy}>Save event</button>
        {editing && (
          <button
            type="button"
            className="secondary"
            onClick={() => setEditing(undefined)}
          >
            Cancel edit
          </button>
        )}
      </form>
      {!events.length && <p>No events yet.</p>}
      {events.map((event) => (
        <article key={event._id}>
          <h2>{event.title}</h2>
          <p>
            {price(event.priceCents)} · {event.reservedSeats}/{event.capacity}{" "}
            seats reserved
          </p>
          <div className="actions">
            <button onClick={() => setEditing(event)}>Edit</button>
            <button onClick={() => remove(event._id)}>Delete</button>
          </div>
        </article>
      ))}
    </section>
  );
}
