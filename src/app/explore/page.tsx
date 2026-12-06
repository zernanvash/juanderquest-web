import { ExploreClient } from './ExploreClient';
import { normalizeSpot, type SpotModel } from '@/lib/api';
import { type JuanChoiceSpotlight } from '@/lib/juanchoice';
import { getServerApiBaseUrl } from '@/lib/search';

export const dynamic = 'force-dynamic';

interface InitialFeedPayload {
  spots: SpotModel[];
  cursor: string | null;
  hasMore: boolean;
}

async function loadInitialFeed(): Promise<InitialFeedPayload> {
  const base = getServerApiBaseUrl();
  try {
    const feedRes = await fetch(`${base}/feed?limit=10`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (feedRes.ok) {
      const body = await feedRes.json();
      if (body?.success && Array.isArray(body.data?.items)) {
        return {
          spots: (body.data.items as Parameters<typeof normalizeSpot>[0][]).map(normalizeSpot),
          cursor: typeof body.data.cursor === 'string' ? body.data.cursor : null,
          hasMore: Boolean(body.data.has_more),
        };
      }
    }
  } catch {
    // Fall back to /spots if /feed is unavailable during SSR.
  }

  try {
    const spotsRes = await fetch(`${base}/spots?limit=10`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (spotsRes.ok) {
      const body = await spotsRes.json();
      if (body?.success && Array.isArray(body.data)) {
        return {
          spots: (body.data as Parameters<typeof normalizeSpot>[0][]).map(normalizeSpot),
          cursor: typeof body.meta?.next_cursor === 'string' ? body.meta.next_cursor : null,
          hasMore: Boolean(body.meta?.has_more),
        };
      }
    }
  } catch {
    // Keep client fallback ready when backend is unreachable.
  }

  return { spots: [], cursor: null, hasMore: true };
}

async function loadInitialSpotlight(): Promise<JuanChoiceSpotlight | null> {
  try {
    const res = await fetch(`${getServerApiBaseUrl()}/juanchoice/spotlight`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const body = await res.json();
    if (!body?.success || !body.data) return null;
    return body.data as JuanChoiceSpotlight;
  } catch {
    return null;
  }
}

export default async function ExplorePage() {
  const [feed, spotlight] = await Promise.all([loadInitialFeed(), loadInitialSpotlight()]);

  return (
    <ExploreClient
      initialSpots={feed.spots}
      initialCursor={feed.cursor}
      initialHasMore={feed.hasMore}
      initialSpotlight={spotlight}
    />
  );
}
