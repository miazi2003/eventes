"use client";

import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover";

const sortOptions = [
  { value: "date", label: "Date: earliest" },
  { value: "-date", label: "Date: latest" },
  { value: "priceCents", label: "Price: lowest" },
  { value: "-priceCents", label: "Price: highest" },
];

export type EventFilters = { search: string; category: string; sort: string };

export default function EventToolbar({ filters, categories, onChange }: {
  filters: EventFilters;
  categories: string[];
  onChange: (filters: EventFilters) => void;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState(filters.search);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("date");
  const input = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const sortLabel = sortOptions.find((option) => option.value === filters.sort)?.label;
  const filterCount = Number(Boolean(filters.category)) + Number(filters.sort !== "date");

  useEffect(() => {
    if (searchOpen) input.current?.focus();
  }, [searchOpen]);

  function closeSearch() {
    setSearchOpen(false);
    searchButton.current?.focus();
  }

  function clearSearch() {
    setSearchText("");
    if (filters.search) onChange({ ...filters, search: "" });
    input.current?.focus();
  }

  function changePopover(open: boolean) {
    if (open) {
      setCategory(filters.category);
      setSort(filters.sort);
    }
    setFiltersOpen(open);
  }

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onChange({ ...filters, category: category.trim(), sort });
    setFiltersOpen(false);
  }

  return (
    <>
      <div className="events-toolbar">
        <h1>Explore events</h1>
        <Button
          ref={searchButton}
          type="button"
          variant="outline"
          className="events-search-toggle"
          aria-label={searchOpen ? "Close search" : "Open search"}
          aria-expanded={searchOpen}
          aria-controls="event-search"
          onClick={() => {
            if (searchOpen) closeSearch();
            else {
              setSearchText(filters.search);
              setSearchOpen(true);
            }
          }}
        >
          {searchOpen ? <X size={18} aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
        </Button>
        <form
          id="event-search"
          role="search"
          aria-label="Search events"
          className="events-search"
          data-open={searchOpen}
          inert={!searchOpen}
          onSubmit={(event) => {
            event.preventDefault();
            onChange({ ...filters, search: searchText.trim() });
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeSearch();
            }
          }}
        >
          <div className="events-search-field">
            <Input ref={input} aria-label="Search event titles" placeholder="Search events…" maxLength={150}
              value={searchText} onChange={(event) => setSearchText(event.target.value)} />
            {searchText && <button type="button" className="events-search-clear" aria-label="Clear search" onClick={clearSearch}><X size={16} aria-hidden="true" /></button>}
          </div>
        </form>
        <Popover open={filtersOpen} onOpenChange={changePopover}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="events-filter-toggle">
              <SlidersHorizontal size={16} aria-hidden="true" />
              Filters
              {filterCount > 0 && <span className="events-filter-count" aria-label={filterCount + " active filters"}>{filterCount}</span>}
              <ChevronDown size={14} aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" collisionPadding={12} aria-label="Event filters" className="max-w-[calc(100vw-24px)]">
            <form className="gap-3" onSubmit={applyFilters}>
              <label>
                Category
                <Input list="event-categories" placeholder="All categories" maxLength={60}
                  value={category} onChange={(event) => setCategory(event.target.value)} />
                <datalist id="event-categories">{categories.map((name) => <option key={name} value={name} />)}</datalist>
              </label>
              <label>
                Sort by
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  {sortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              <div className="flex justify-between gap-2">
                <Button type="button" variant="ghost" onClick={() => { setCategory(""); setSort("date"); }}>Reset</Button>
                <Button type="submit">Apply Filters</Button>
              </div>
            </form>
          </PopoverContent>
        </Popover>
      </div>
      {!!(filters.search || filterCount) && (
        <ul className="event-filter-chips" aria-label="Active search and filters">
          {filters.search && <li><FilterChip label={'Search: ' + filters.search} onRemove={() => { setSearchText(""); onChange({ ...filters, search: "" }); }} /></li>}
          {filters.category && <li><FilterChip label={filters.category} onRemove={() => onChange({ ...filters, category: "" })} /></li>}
          {filters.sort !== "date" && <li><FilterChip label={sortLabel || filters.sort} onRemove={() => onChange({ ...filters, sort: "date" })} /></li>}
        </ul>
      )}
    </>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" className="event-filter-chip" aria-label={"Remove " + label} onClick={onRemove}>
      <span>{label}</span><X size={13} aria-hidden="true" />
    </button>
  );
}
