"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, EventData, price } from "../event-types";
export default function Events() {
  const [events, setEvents] = useState<EventData[]>([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [message, setMessage] = useState("Loading events...");
  useEffect(() => {
    let active = true;
    setMessage("Loading events...");
    api("/events?" + query + "&page=" + page)
      .then((data) => {
        if (!active) return;
        setEvents(data.events);
        setPages(data.pages);
        setMessage(data.events.length ? "" : "No events match your search.");
      })
      .catch((error) => {
        if (active) {
          setEvents([]);
          setMessage(error.message);
        }
      });
    return () => {
      active = false;
    };
  }, [query, page]);
  return (
    <section>
      <h1>Find your next event</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setQuery(
            new URLSearchParams({
              search: String(data.get("search")),
              category: String(data.get("category")),
              sort: String(data.get("sort")),
            }).toString(),
          );
          setPage(1);
        }}
      >
        <label>
          Search title
          <input name="search" maxLength={150} />
        </label>
        <label>
          Category
          <input name="category" maxLength={60} />
        </label>
        <label>
          Sort
          <select name="sort">
            <option value="date">Date: earliest</option>
            <option value="-date">Date: latest</option>
            <option value="priceCents">Price: lowest</option>
            <option value="-priceCents">Price: highest</option>
          </select>
        </label>
        <button>Search events</button>
      </form>
      <p role="status">{message}</p>
      {events.map((event) => (
        <article key={event._id}>
          <h2>
            <Link href={"/events/" + event._id}>{event.title}</Link>
          </h2>
          <p>
            {new Date(event.date).toLocaleString()} · {event.location}
            <br />
            {event.category} · {price(event.priceCents)} ·{" "}
            {event.capacity - event.reservedSeats} seats available
          </p>
        </article>
      ))}
      <div className="actions">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span>
          Page {page} of {Math.max(1, pages)}
        </span>
        <button disabled={page >= pages} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
    </section>
  );
}
