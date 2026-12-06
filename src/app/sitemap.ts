import type { MetadataRoute } from 'next';
import { appRoutes, isResourceId } from '@/lib/routes';
import { getServerApiBaseUrl } from '@/lib/search';

export const dynamic = 'force-dynamic';

interface SitemapSpotRow {
  id?: string;
  is_test?: boolean;
  updated_at?: string;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const isPresentation =
    process.env.NEXT_PUBLIC_JDQ_PRESENTATION_MODE === 'true' ||
    process.env.NEXT_DIST_DIR === '.next-presentation';
  if (isPresentation) {
    return [];
  }

  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://juanderquest.app';
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${base}/explore`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/map`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/download`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/report-bug`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${base}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
  ];

  // The public API is the source of truth; QA and unpublished records are omitted there.
  const spotRoutes: MetadataRoute.Sitemap = [];
  const seenIds = new Set<string>();
  const apiBase = getServerApiBaseUrl();
  let cursor: string | null = null;

  try {
    for (let page = 0; page < 20; page++) {
      const url = new URL(`${apiBase}/spots`);
      url.searchParams.set('limit', '100');
      if (cursor) url.searchParams.set('cursor', cursor);

      const response = await fetch(url.toString(), {
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) break;
      const body = await response.json();
      if (!body?.success || !Array.isArray(body.data) || body.data.length === 0) break;

      for (const spot of body.data as SitemapSpotRow[]) {
        if (
          typeof spot.id === 'string' &&
          isResourceId(spot.id) &&
          !spot.is_test &&
          !seenIds.has(spot.id)
        ) {
          seenIds.add(spot.id);
          spotRoutes.push({
            url: `${base}${appRoutes.spot(spot.id)}`,
            lastModified: spot.updated_at ? new Date(spot.updated_at) : now,
            changeFrequency: 'weekly',
            priority: 0.85,
          });
        }
      }

      const nextCursor = typeof body.meta?.next_cursor === 'string' ? body.meta.next_cursor : null;
      if (!body.meta?.has_more || !nextCursor || nextCursor === cursor) break;
      cursor = nextCursor;
    }
  } catch {
    // Keep whatever routes were collected before a backend outage.
  }

  return [...staticRoutes, ...spotRoutes];
}
