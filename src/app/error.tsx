'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="display text-5xl sm:text-7xl">That did not load.</h1>
      <p className="max-w-md text-muted">Something failed on our side. Your bookings and payments are not affected.</p>
      <button className="btn-primary" onClick={reset}>Try again</button>
    </main>
  );
}
