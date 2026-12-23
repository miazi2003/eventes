import Image from "next/image";
import Link from "next/link";
import UpcomingEvents from "./upcoming-events";
import { Button } from "../components/ui/button";

export default function Home() {
  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="hero-image">
          <Image src="/images/concert-hero.jpg" alt="" fill sizes="(max-width: 2100px) 100vw, 2100px" priority />
        </div>
        <div className="hero-intro">
          <h1>Find your next<br /><span>live experience.</span></h1>
          <p>Discover events, reserve your seats, and get together for something worth going out for.</p>
          <Button asChild><Link href="/events">Browse events <span aria-hidden="true">→</span></Link></Button>
        </div>
      </section>
      <UpcomingEvents />
      <section className="booking-guide content-container">
        <h2>How booking works</h2>
        <ol>
          <li><span>1</span><div><h3>Find an event</h3><p>Search by title or browse by category.</p></div></li>
          <li><span>2</span><div><h3>Reserve your seats</h3><p>Choose your ticket quantity and check the reservation deadline.</p></div></li>
          <li><span>3</span><div><h3>Pay and get ready</h3><p>Pay through Stripe and check the confirmation in My bookings.</p></div></li>
        </ol>
      </section>
      <section className="host-invitation content-container">
        <div><h2>Hosting an event?</h2><p>Publish your listing and manage reservations from your organizer account.</p></div>
        <Button asChild variant="outline"><Link href="/organizer/events">Manage events</Link></Button>
      </section>
    </div>
  );
}
