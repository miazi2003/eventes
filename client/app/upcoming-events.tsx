"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import EventCard from "./event-card";
import { api, EventData } from "./event-types";
import LoadingSkeleton from "./loading-skeleton";
export default function UpcomingEvents() {
  const [events, setEvents] = useState<EventData[]>([]);
  const [message, setMessage] = useState("Finding your next experience...");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        // Existing API sorts all events, including past ones. Walk pages until
        // six future events are found; never substitute invented event data.
        const upcoming: EventData[] = [];
        let page = 1;
        let pages = 1;
        do {
          const data = await api("/events?sort=date&page=" + page);
          if (!active) return;
          upcoming.push(
            ...data.events.filter(
              (event: EventData) => new Date(event.date) > new Date(),
            ),
          );
          pages = data.pages;
          page++;
        } while (page <= pages && upcoming.length < 6);
        setEvents(upcoming.slice(0, 6));
        setMessage(
          upcoming.length
            ? ""
            : "New experiences are on their way. Check back soon for upcoming events.",
        );
      } catch {
        if (active) {
          setError(true);
          setMessage(
            "We could not load events. Refresh the page to try again.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);
  return (
    <section className="upcoming content-container">
      <div className="section-heading">
        <div>
          <h2>Upcoming events</h2>
          <p>Your next great plan could be right here.</p>
        </div>
        <Link className="text-link" href="/events">
          View all events <span aria-hidden="true">↗</span>
        </Link>
      </div>
      {loading && <LoadingSkeleton variant="cards" label="Loading upcoming events" />}
      {!loading && message && (
        <div
          className="empty-state"
          role={error ? "alert" : "status"}
          aria-busy={loading}
        >
          {message}
        </div>
      )}
      {!!events.length && <nav className="category-links" aria-label="Browse event categories">
        {[...new Set(events.map((event) => event.category))].map((category) => (
          <Link key={category} href={"/events?category=" + encodeURIComponent(category)}>{category}</Link>
        ))}
      </nav>}
      <div className="event-grid">
        {events.map((event) => (
          <EventCard key={event._id} event={event} />
        ))}
      </div>
    </section>
  );
}
