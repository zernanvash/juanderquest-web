import { ExploreClient } from './ExploreClient';
import { normalizeSpot, type SpotModel } from '@/lib/api';
import { type JuanChoiceSpotlight } from '@/lib/juanchoice';
import { getServerApiBaseUrl } from '@/lib/search';

export const dynamic = 'force-dynamic';

function makeServerRefreshSeed(): string {
  return `rs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

interface InitialFeedPayload {
  spots: SpotModel[];
  cursor: string | null;
  hasMore: boolean;
  refreshSeed: string | null;
}

async function loadInitialFeed(category?: string, municipality?: string): Promise<InitialFeedPayload> {
  const base = getServerApiBaseUrl();
  const activeCategory = category && category !== 'ALL' ? category : '';
  const activeMunicipality = municipality && municipality !== 'ALL' ? municipality : '';
  const hasFilters = Boolean(activeCategory || activeMunicipality);

  if (hasFilters) {
    try {
      const params = new URLSearchParams({ limit: '10' });
      if (activeCategory) params.set('categories', activeCategory);
      if (activeMunicipality) params.set('municipality', activeMunicipality);
      const spotsRes = await fetch(`${base}/spots?${params.toString()}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (spotsRes.ok) {
        const body = await spotsRes.json();
        if (body?.success && Array.isArray(body.data)) {
          const nextCursor = typeof body.meta?.next_cursor === 'string' ? body.meta.next_cursor : null;
          return {
            spots: (body.data as Parameters<typeof normalizeSpot>[0][]).map(normalizeSpot),
            cursor: nextCursor,
            hasMore: Boolean(nextCursor),
            refreshSeed: null,
          };
        }
      }
    } catch {
      // Keep client fallback ready when backend is unreachable.
    }
    return { spots: [], cursor: null, hasMore: false, refreshSeed: null };
  }

  const refreshSeed = makeServerRefreshSeed();
  try {
    const feedRes = await fetch(
      `${base}/feed?limit=10&refresh_seed=${encodeURIComponent(refreshSeed)}`,
      {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      },
    );
    if (feedRes.ok) {
      const body = await feedRes.json();
      if (body?.success && Array.isArray(body.data?.items)) {
        return {
          spots: (body.data.items as Parameters<typeof normalizeSpot>[0][]).map(normalizeSpot),
          cursor: typeof body.data.cursor === 'string' ? body.data.cursor : null,
          hasMore: Boolean(body.data.has_more),
          refreshSeed,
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
          cursor: null,
          hasMore: true,
          refreshSeed: null,
        };
      }
    }
  } catch {
    // Keep client fallback ready when backend is unreachable.
  }

  return { spots: [], cursor: null, hasMore: true, refreshSeed: null };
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

export default async function ExplorePage({
  searchParams,
}: {
  searchParams?: Promise<{ category?: string; municipality?: string }>;
}) {
  const resolved = searchParams ? await searchParams : {};
  const initialCategory = typeof resolved.category === 'string' && resolved.category.trim() ? resolved.category.trim() : 'ALL';
  const initialMunicipality =
    typeof resolved.municipality === 'string' && resolved.municipality.trim() ? resolved.municipality.trim() : 'ALL';

  const [feed, spotlight] = await Promise.all([
    loadInitialFeed(initialCategory, initialMunicipality),
    loadInitialSpotlight(),
  ]);

  return (
    <ExploreClient
      initialSpots={feed.spots}
      initialCursor={feed.cursor}
      initialHasMore={feed.hasMore}
      initialRefreshSeed={feed.refreshSeed}
      initialSpotlight={spotlight}
      initialCategory={initialCategory}
      initialMunicipality={initialMunicipality}
    />
  );
}
