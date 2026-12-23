import "./globals.css";
import Link from "next/link";
import localFont from "next/font/local";
import Navigation from "./navigation";
import { CurrentUserProvider } from "./current-user";

const googleSans = localFont({
  src: "./fonts/google-sans.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-google-sans",
});

export const metadata = {
  title: "Eventee | Your next experience",
  description: "Your event journey starts here",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={googleSans.variable}>
      <body>
        <CurrentUserProvider>
        <header>
          <div className="content-container header-content">
          <Link href="/" className="brand">
            eventee<span aria-hidden="true">✳</span>
          </Link>
          <Navigation />
          </div>
        </header>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <main id="main-content">{children}</main>
        <footer>
          <div className="content-container">
          <div className="footer-main">
            <div>
              <Link className="brand" href="/">
                eventee<span aria-hidden="true">✳</span>
              </Link>
              <p>Discover events and manage your reservations.</p>
            </div>
            <div className="footer-links" aria-label="Footer links">
              <Link href="/events">Explore events</Link>
              <Link href="/attendee/bookings">My bookings</Link>
              <Link href="/login">Your account</Link>
            </div>
          </div>
          <p className="footer-credit">Illustrative photography from <a href="https://www.pexels.com/">Pexels</a>.</p>
          </div>
        </footer>
        </CurrentUserProvider>
      </body>
    </html>
  );
}
