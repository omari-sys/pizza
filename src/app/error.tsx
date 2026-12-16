"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="closed">
      <p className="kicker">Book Ome</p>
      <h1>The desk couldn't open.</h1>
      <button type="button" className="post" onClick={() => reset()}>
        Try again
      </button>
    </main>
  );
}
