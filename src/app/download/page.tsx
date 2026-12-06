import type { Metadata } from 'next';
import { DownloadClient, type VersionMeta } from './DownloadClient';
import { fetchApkReleases } from './releases';
import { getServerApiBaseUrl } from '@/lib/search';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Download JuanDerQuest for Android (Beta)',
  description:
    'Explore photographed Ilocos Region (Region I) destinations, follow turn-by-turn routes, complete check-in quests, and record Trail Vlogs on Android.',
};

async function fetchServerAppVersion(): Promise<VersionMeta | null> {
  try {
    const res = await fetch(`${getServerApiBaseUrl()}/app/version`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const body = await res.json();
    const data = body?.data;
    if (!body?.success || !data?.versionName) return null;
    return {
      versionName: String(data.versionName ?? ''),
      versionCode: typeof data.versionCode === 'number' ? data.versionCode : 0,
      fileName: String(data.fileName ?? 'juanderquest-beta.apk'),
      sizeBytes: typeof data.sizeBytes === 'number' ? data.sizeBytes : 0,
    };
  } catch {
    return null;
  }
}

export default async function DownloadPage() {
  const [releases, initialVersion] = await Promise.all([
    fetchApkReleases(),
    fetchServerAppVersion(),
  ]);
  return <DownloadClient releases={releases} initialVersion={initialVersion} />;
}
