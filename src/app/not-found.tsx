import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page">
      <header className="page__head">
        <p className="page__kicker">Not found</p>
        <h1>That corridor leads nowhere</h1>
        <p className="page__lede">The page you asked for is not part of the facility.</p>
        <div className="actions">
          <Link href="/" className="btn btn--primary">
            Return to the facility
          </Link>
          <Link href="/directory" className="btn">
            Conventional view
          </Link>
        </div>
      </header>
    </div>
  );
}
