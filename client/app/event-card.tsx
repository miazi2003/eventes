import Link from "next/link";
import { countLabel, EventData, price } from "./event-types";
import EventImage from "./event-image";
import { Card, CardContent } from "../components/ui/card";
import { Badge } from "../components/ui/badge";

export default function EventCard({ event }: { event: EventData }) {
  const date = new Date(event.date);
  const seats = Math.max(0, event.capacity - event.reservedSeats);

  return (
    <Link className="event-card-link" href={"/events/" + event._id}>
      <Card className="event-card">
        <div className="event-poster">
          <EventImage
            imageUrl={event.imageUrl}
            category={event.category}
            sizes="(max-width: 600px) 100vw, (max-width: 900px) 50vw, 33vw"
          />
          <Badge>{event.category}</Badge>
        </div>
        <CardContent>
          <h3>{event.title}</h3>
          <p className="event-meta">
            <time dateTime={event.date}>{date.toLocaleDateString("en-US", {
              weekday: "short", month: "short", day: "numeric", year: "numeric",
            })}</time>
            <span>{event.location}</span>
          </p>
          <p className="seat-count">{seats ? countLabel(seats, "seat") + " available" : "Sold out"}</p>
          <div className="card-bottom">
            <div><small>Per ticket</small><strong>{price(event.priceCents)}</strong></div>
            <span className="card-action">View event <span aria-hidden="true">↗</span></span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
