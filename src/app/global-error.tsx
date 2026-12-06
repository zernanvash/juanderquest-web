"use client";
// Plan 128.3: report errors that break the root layout, then show the plain fallback page.
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);
  return (
    <html lang="en">
      <body>
        <main style={{ display: "grid", minHeight: "100vh", placeItems: "center", padding: 20, fontFamily: "sans-serif" }}>
          <section style={{ maxWidth: 480, textAlign: "center" }}>
            <h1>We hit an unexpected detour.</h1>
            <p>Your data is safe. Check your connection and try loading this page again.</p>
            <button onClick={reset}>Try again</button>
          </section>
        </main>
      </body>
    </html>
  );
}
