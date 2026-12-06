'use client';
import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';

// Plan 128.3: report the error to Sentry (no-op without NEXT_PUBLIC_SENTRY_DSN).
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) { useEffect(() => { Sentry.captureException(error); }, [error]); return <main id="main-content" className="grid min-h-screen place-items-center bg-[#FAF9F5] px-5"><section className="max-w-lg text-center"><h1 className="text-4xl font-black text-[#582F0E]">We hit an unexpected detour.</h1><p className="mt-4 text-[#514532]">Your data is safe. Check your connection and try loading this page again.</p><button onClick={reset} className="mt-7 rounded-xl bg-[#2D6A4F] px-5 py-3 font-black text-white">Try again</button></section></main>; }
