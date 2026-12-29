"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page page-plain">
      <h1>This page didn’t load</h1>
      <p>Check your connection, then try again. If it keeps happening, sign out and back in.</p>
      <button className="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
