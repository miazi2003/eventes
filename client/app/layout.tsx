import "./globals.css";
import Link from "next/link";
import Navigation from "./navigation";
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
          <Navigation />
        </header>
        <main>{children}</main>
        <footer>Good people. Great experiences.</footer>
      </body>
    </html>
  );
}
