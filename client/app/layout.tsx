import "./globals.css";
import Link from "next/link";
export const metadata = {
  title: "Eventee | Your next experience",
  description: "Your event journey starts here",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <Link href="/" className="brand">
            eventee<span>✳</span>
          </Link>
          <nav>
            <Link href="/events">Events</Link>
            <Link href="/login">Log in</Link>
            <Link href="/register">Join Eventee ↗</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer>Good people. Great experiences.</footer>
      </body>
    </html>
  );
}
