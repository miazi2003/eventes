"use client";
import { Button } from "../../components/ui/button";
import EventToolbar, { type EventFilters } from "./event-toolbar";
import { useEffect, useState } from "react";
import EventCard from "../event-card";
import { api, EventData } from "../event-types";
import LoadingSkeleton from "../loading-skeleton";
export default function Events() {
  const [events, setEvents] = useState<EventData[]>([]);
  const [query, setQuery] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [message, setMessage] = useState("Loading events...");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    api("/events?sort=date&page=1").then((data) => {
      setCategories([...new Set<string>(data.events.map((event: EventData) => event.category))].sort());
    }).catch(() => {});
    // Only read the filters this page supports; pagination stays local.
    setQuery(new URLSearchParams({
      search: params.get("search") || "",
      category: params.get("category") || "",
      sort: params.get("sort") || "date",
    }).toString());
  }, []);
  useEffect(() => {
    if (query === null) return;
    let active = true;
    setMessage("Loading events...");
    setLoading(true);
    setFailed(false);
    setEvents([]);
    api("/events?" + query + "&page=" + page)
      .then((data) => {
        if (!active) return;
        setEvents(data.events);
        setPages(data.pages);
        setTotal(data.total);
        setMessage(data.events.length ? "" : "No events match these filters. Try another search or clear your filters.");
      })
      .catch((error) => {
        if (active) {
          setEvents([]);
          setPages(0);
          setFailed(true);
          setMessage(error.message);
        }
      }).finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
    };
  }, [query, page]);
  const params = new URLSearchParams(query || "");
  const filters = {
    search: params.get("search") || "",
    category: params.get("category") || "",
    sort: params.get("sort") || "date",
  };

  function updateFilters(nextFilters: EventFilters) {
    const nextQuery = new URLSearchParams(nextFilters);
    if (nextQuery.toString() === query) return;
    setQuery(nextQuery.toString());
    setPage(1);

    const address = new URLSearchParams();
    if (nextFilters.search) address.set("search", nextFilters.search);
    if (nextFilters.category) address.set("category", nextFilters.category);
    if (nextFilters.sort !== "date") address.set("sort", nextFilters.sort);
    history.replaceState(null, "", "/events" + (address.size ? "?" + address : ""));
  }

  return (
    <section className="events-page">
      <EventToolbar filters={filters} categories={categories} onChange={updateFilters} />
      {!loading && <p role={failed ? "alert" : "status"}>{message}</p>}
      {loading && <LoadingSkeleton variant="cards" label="Loading events" />}
      {!loading && !failed && <p className="results-count">{total} {total === 1 ? "event" : "events"} found. </p>}
      <div className="event-grid" aria-busy={loading}>
        {events.map((event) => (
          <EventCard key={event._id} event={event} />
        ))}
      </div>
      <div className="actions" aria-label="Event pagination">
        <Button variant="outline" disabled={loading || page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </Button>
        <span>
          Page {page} of {Math.max(1, pages)}
        </span>
        <Button variant="outline" disabled={loading || page >= pages} onClick={() => setPage(page + 1)}>
          Next
        </Button>
      </div>
    </section>
  );
}
