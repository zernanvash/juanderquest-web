'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';

export default function RootPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    // Plan 129 WP-2/WP-3: __Host-jdq_session belongs to api.juanderquest.app, so
    // the web server never sees it. Redirect client-side once auth finishes loading.
    router.replace(user ? '/dashboard' : '/explore');
  }, [isLoading, router, user]);

  return (
    <main className="min-h-dvh flex items-center justify-center bg-[var(--color-bg-base)] text-[var(--color-text-muted)] text-sm font-medium">
      Loading JuanDerQuest…
    </main>
  );
}
