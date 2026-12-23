import Link from "next/link";
export default function Home() {
  return (
    <>
      <p>A little anticipation goes a long way.</p>
      <h1>Make room for your next great experience.</h1>
      <p>
        Your place to connect with events and the people behind them. Create an
        account to get started.
      </p>
      <Link className="button" href="/register">
        Find your place ↗
      </Link>
      <p>
        Already part of Eventee? <Link href="/login">Log in</Link>
      </p>
    </>
  );
}
