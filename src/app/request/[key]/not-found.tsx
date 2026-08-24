import Link from "next/link";

/**
 * Reached by typing a reference number that doesn't exist. The person most
 * likely to land here is someone who mistyped the one thing they were told to
 * keep, so the copy has to help rather than just report a 404.
 */
export default function RequestNotFound() {
  return (
    <main className="shell">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            <Link href="/">Home</Link> / Find my request
          </p>
          <h1>No request with that number</h1>
          <p>
            Reference numbers look like <span className="mono">REQ-30498</span> for a
            support request or <span className="mono">PRJ-1181</span> for a project. If you
            have the number right, it may belong to a different persona — this demo shows
            each person only their own.
          </p>
        </div>
      </header>
      <div className="row">
        <Link href="/my-requests" className="btn btn-primary">See all of my requests</Link>
        <Link href="/submit" className="btn btn-quiet">Submit a new one</Link>
      </div>
    </main>
  );
}
