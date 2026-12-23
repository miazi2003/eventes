import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { EventData } from "../../event-types";

export default function EventForm({ event, busy, error, onSave, onCancel }: {
  event?: EventData;
  busy: boolean;
  error: string;
  onSave: React.FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
}) {
  const date = event ? new Date(event.date) : null;
  const localDate = date ? new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
  return (
    <form className="event-editor" onSubmit={onSave}>
      <fieldset className="form-grid" disabled={busy}>
        <legend>Event information</legend>
        <label>Title<Input name="title" defaultValue={event?.title} required maxLength={150} /></label>
        <label>Category<Input name="category" defaultValue={event?.category} required maxLength={60} /></label>
        <label className="form-wide">Description<textarea name="description" defaultValue={event?.description} required maxLength={5000} rows={3} /></label>
        <label className="form-wide">Image link (optional)<Input name="imageUrl" type="url" pattern="https://.+" defaultValue={event?.imageUrl} maxLength={2048} placeholder="https://example.com/event.jpg" /></label>
      </fieldset>
      <fieldset className="form-grid" disabled={busy}>
        <legend>Schedule and location</legend>
        <label>Date and time<Input name="date" type="datetime-local" defaultValue={localDate} required /></label>
        <label>Venue<Input name="location" defaultValue={event?.location} required maxLength={300} /></label>
      </fieldset>
      <fieldset className="form-grid" disabled={busy}>
        <legend>Tickets</legend>
        <label>Price (USD)<Input name="price" type="number" min="0" max="1000000" step="0.01" defaultValue={event ? (event.priceCents / 100).toFixed(2) : undefined} required /></label>
        <label>Capacity<Input name="capacity" type="number" min={Math.max(1, event?.reservedSeats || 0)} max="1000000" defaultValue={event?.capacity} required /></label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <div className="dialog-actions">
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button disabled={busy}>{busy ? "Saving…" : event ? "Save changes" : "Create Event"}</Button>
      </div>
    </form>
  );
}
