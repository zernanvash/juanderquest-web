'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { SettingsSubpage } from '@/components/settings/SettingsSubpage';

export default function BadgesSettingsPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/profile/badges');
  }, [router]);

  return (
    <SettingsSubpage
      title="Nametag Badges"
      description="Manage your earned and featured badges in your Profile Badge Case."
    >
      <div className="rounded-2xl border border-[var(--color-border-default)] bg-white p-6 text-center space-y-3">
        <p className="text-sm font-bold text-[var(--color-brand-brown)]">
          Redirecting to your real Badge Case…
        </p>
        <Link
          href="/profile/badges"
          className="inline-flex items-center justify-center rounded-xl bg-[var(--color-brand-primary)] px-4 py-2 text-xs font-bold text-white"
        >
          Open Badge Case
        </Link>
      </div>
    </SettingsSubpage>
  );
}
