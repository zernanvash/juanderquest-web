// Plan 128.3: shared Sentry options for the browser, server and edge runtimes.
// Sentry starts only when the build sets NEXT_PUBLIC_SENTRY_DSN (production release builds).
// Privacy: no user identity, cookies or request bodies; no Session Replay.
export const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || undefined;

export const sentryOptions = {
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT?.trim() || process.env.NODE_ENV,
  release: process.env.NEXT_PUBLIC_SENTRY_RELEASE?.trim() || undefined,
  // Owner 2026-12-06: errors plus a 10% sample of timings in production.
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
  dataCollection: { userInfo: false, cookies: false, httpBodies: [] as never[] },
};
