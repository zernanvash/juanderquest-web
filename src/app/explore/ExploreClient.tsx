'use client';

import { categoryLabel } from '@/lib/category-label';import { travelerProfileHref } from '@/lib/preview';
import { appRoutes } from '@/lib/routes';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trophy,
  Bookmark,
  Flag,
} from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { useAuth } from '@/lib/auth';
import { useRankedFeed } from '@/lib/use-ranked-feed';
import { SpotCardSkeleton } from '@/components/Skeleton';
import { useSavedLibrary } from '@/lib/saved-library';
import { JuanChoiceRail } from '@/components/JuanChoiceRail';
import { JuanChoiceSpotlightCard } from '@/components/JuanChoiceSpotlightCard';
import { getPublicJuanChoiceSpotlight, planJuanChoicePlacement, type JuanChoiceSpotlight } from '@/lib/juanchoice';
import { fetchPublicTravelers, type PublicTravelerSummary } from '@/lib/social';
import { DestinationMedia } from '@/components/DestinationMedia';
import { SpotReportModal } from '@/components/SpotReportModal';
import { PixelHeart } from '@/components/PixelIcons';
import { api, getLocalLikedSpots, toggleSpotLike, type SpotModel } from '@/lib/api';
import { UserNametag, UserBadgesRow } from '@/components/Badges';
import { getActiveNametagBadges } from '@/lib/badges';
import { DailyStampsCard } from '@/components/stamps/DailyStampsCard';
import { QotdCard } from '@/components/stamps/QotdCard';

import { SignInSheet } from '@/components/SignInSheet';
import { getCategoryIllustrationUrl } from '@/components/DestinationMedia';
import { MissionPill } from '@/components/MissionPill';
import { useMissionHighlight } from '@/lib/mission-guidance';

// Plan 126e: no badges invented from a name hash. Only the signed-in traveler's own equipped
// nametag badges are shown; other authors show none until the API sends real badges.
function getAuthorBadges(authorName: string, currentUser?: { displayName?: string }) {
  if (currentUser?.displayName && authorName.toLowerCase() === currentUser.displayName.toLowerCase()) {
    return getActiveNametagBadges();
  }
  return [];
}

interface UpcomingFestival {
  id: string;
  name: string;
  municipality: string;
  starts_on: string;
  ends_on: string;
}

const EXPLORE_CATEGORY_PILLS = [
  'eat_drink',
  'nature_outdoors',
  'culture_heritage',
  'activities_wellness',
  'shopping_local',
  'stay',
] as const;

export interface ExploreClientProps {
  initialSpots?: SpotModel[];
  initialCursor?: string | null;
  initialHasMore?: boolean;
  initialRefreshSeed?: string | null;
  initialSpotlight?: JuanChoiceSpotlight | null;
  initialCategory?: string;
  initialMunicipality?: string;
}

export function ExploreClient({
  initialSpots = [],
  initialCursor = null,
  initialHasMore = true,
  initialRefreshSeed = null,
  initialSpotlight = null,
  initialCategory = 'ALL',
  initialMunicipality = 'ALL',
}: ExploreClientProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'ALL');
  const [selectedMunicipality, setSelectedMunicipality] = useState<string>(initialMunicipality || 'ALL');
  const { spots, loading, loadingMore, error, hasMore, expired, sentinelRef, feedRef, observeCard, loadSpots, handleLoadMore } = useRankedFeed(
    user?.id || 'guest',
    { initialSpots, initialCursor, initialHasMore, initialRefreshSeed },
    { category: selectedCategory, municipality: selectedMunicipality },
  );
  const [likes, setLikes] = useState<Record<string, { isLiked: boolean }>>({});
  const [reportingSpot, setReportingSpot] = useState<{ id: string; name: string } | null>(null);
  const [signInReason, setSignInReason] = useState<string | null>(null);
  // Plan 71: the Read-a-story Daily Mission points at the first destination's story link.
  const storyMission = useMissionHighlight('read_story', { scrollElementId: 'mission-story-target', ready: !loading && spots.length > 0 });
  const { library: savedLibrary, toggle: toggleSaved, isSaved } = useSavedLibrary();
  const [scouts, setScouts] = useState<PublicTravelerSummary[]>([]);
  const [loadingScouts, setLoadingScouts] = useState(true);
  const [scoutError, setScoutError] = useState('');
  const [juanChoiceSpotlight, setJuanChoiceSpotlight] = useState<JuanChoiceSpotlight | null>(initialSpotlight);
  const [upcomingFestival, setUpcomingFestival] = useState<UpcomingFestival | null>(null);
  const [loadingFestival, setLoadingFestival] = useState(true);

  const syncFilterUrl = useCallback(
    (nextCategory: string, nextMunicipality: string) => {
      const params = new URLSearchParams();
      if (nextCategory && nextCategory !== 'ALL') params.set('category', nextCategory);
      if (nextMunicipality && nextMunicipality !== 'ALL') params.set('municipality', nextMunicipality);
      const qs = params.toString();
      router.replace(qs ? `/explore?${qs}` : '/explore', { scroll: false });
    },
    [router],
  );

  const handleCategoryChange = (nextCategory: string) => {
    setSelectedCategory(nextCategory);
    syncFilterUrl(nextCategory, selectedMunicipality);
  };

  const handleMunicipalityChange = (nextMunicipality: string) => {
    setSelectedMunicipality(nextMunicipality);
    syncFilterUrl(selectedCategory, nextMunicipality);
  };

  const handleResetFilters = () => {
    setSelectedCategory('ALL');
    setSelectedMunicipality('ALL');
    syncFilterUrl('ALL', 'ALL');
  };

  // Restore liked spots from localStorage on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const localLikes = getLocalLikedSpots();
      const initialMap: Record<string, { isLiked: boolean }> = {};
      Object.keys(localLikes).forEach((id) => {
        if (localLikes[id]) initialMap[id] = { isLiked: true };
      });
      setLikes((prev) => ({ ...initialMap, ...prev }));
    } catch {}
  }, []);

  // Merge server liked status when spots feed loads
  useEffect(() => {
    if (!spots.length) return;
    setLikes((prev) => {
      let changed = false;
      const next = { ...prev };
      spots.forEach((s) => {
        if (s.liked && !next[s.id]?.isLiked) {
          next[s.id] = { isLiked: true };
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [spots]);

  useEffect(() => {
    const controller = new AbortController();
    void getPublicJuanChoiceSpotlight(controller.signal).then(value => {
      if (!controller.signal.aborted) setJuanChoiceSpotlight(value);
    }).catch(() => { if (!controller.signal.aborted) setJuanChoiceSpotlight(null); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let mounted = true;
    fetchPublicTravelers(3).then((items) => {
      if (mounted) {
        setScouts(items);
        setLoadingScouts(false);
      }
    }).catch((error) => {
      if (mounted) { setScoutError(error.message); setLoadingScouts(false); }
    });

    const today = new Date();
    const todayIso = today.toISOString().slice(0, 10);
    api
      .get('/calendar/festivals', { params: { year: today.getFullYear() } })
      .then((res) => {
        if (!mounted) return;
        const rows = Array.isArray(res.data?.data) ? (res.data.data as UpcomingFestival[]) : [];
        const next = rows.find((f) => f.ends_on >= todayIso) ?? rows[0] ?? null;
        setUpcomingFestival(next);
      })
      .catch(() => {
        if (mounted) setUpcomingFestival(null);
      })
      .finally(() => {
        if (mounted) setLoadingFestival(false);
      });

    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }

    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleLike = async (spotId: string) => {
    if (!user) {
      setSignInReason('Sign in to like destinations and save your favorites across devices.');
      return;
    }
    const current = likes[spotId]?.isLiked ?? Boolean(spots.find((s) => s.id === spotId)?.liked);
    const nextLiked = !current;
    
    // Instant UI reaction
    setLikes((prev) => ({
      ...prev,
      [spotId]: {
        isLiked: nextLiked,
      },
    }));

    // Persist in localStorage and sync with server
    await toggleSpotLike(spotId, nextLiked);
  };

  const toggleSave = (spotId: string) => {
    toggleSaved('spots', spotId);
  };

  const savedSpotHighlights = spots.filter((s) => savedLibrary.spots.includes(s.id)).slice(0, 3);

  const { spotlight: featuredChoice, ordinary: allOrdinarySpots, insertionIndex: choiceInsertionIndex } = planJuanChoicePlacement(spots, juanChoiceSpotlight);

  const categories = Array.from(
    new Set([
      ...EXPLORE_CATEGORY_PILLS,
      ...(selectedCategory !== 'ALL' ? [selectedCategory] : []),
    ]),
  );
  const municipalities = Array.from(
    new Set([
      ...allOrdinarySpots.map((s) => s.municipality).filter(Boolean),
      ...(selectedMunicipality !== 'ALL' ? [selectedMunicipality] : []),
    ]),
  ).sort((a, b) => a.localeCompare(b));

  const visibleSpots = allOrdinarySpots.filter((s) => {
    const matchesCat = selectedCategory === 'ALL' || s.category === selectedCategory;
    const matchesMuni = selectedMunicipality === 'ALL' || s.municipality === selectedMunicipality;
    return matchesCat && matchesMuni;
  });

  // Spotlight recommendations (only show photo hero when a photo exists)
  const topHeroSpot = allOrdinarySpots.find((s) => Boolean(s.imageUrl && s.imageUrl.trim())) || null;

  const exploreSidePanel = (
    <div className="space-y-4">
      {/* Daily Check-In & Question of the Day (Plan 129 WP-3 right rail) */}
      <DailyStampsCard />
      <QotdCard />

      {/* Upcoming Festival Widget */}
      <div className="rounded-2xl bg-white border border-[var(--color-border-default)] p-3.5 shadow-2xs space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-[var(--color-brand-primary)]" />
            <h3 className="text-xs font-black text-[var(--color-brand-brown)] uppercase tracking-wider">
              Upcoming Festival
            </h3>
          </div>
          <Link href="/dashboard" className="text-xs font-bold text-[var(--color-brand-primary)] hover:underline">
            Calendar →
          </Link>
        </div>
        {loadingFestival ? (
          <p className="text-xs text-[var(--color-text-muted)]">Checking festival calendar…</p>
        ) : upcomingFestival ? (
          <div className="rounded-xl bg-[#FAF9F5] border border-[#E3DFD5] p-2.5 space-y-1">
            <p className="text-xs font-extrabold text-[#2C221E]">{upcomingFestival.name}</p>
            <p className="text-xs text-[var(--color-text-muted)] flex items-center gap-1">
              <MapPin className="w-3 h-3 text-[#2D6A4F] shrink-0" />
              <span>{upcomingFestival.municipality}</span>
            </p>
            <p className="text-[11px] font-semibold text-[#582F0E]">
              {upcomingFestival.starts_on === upcomingFestival.ends_on
                ? upcomingFestival.starts_on
                : `${upcomingFestival.starts_on} – ${upcomingFestival.ends_on}`}
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--color-text-muted)]">
            No upcoming festivals listed yet. Check back soon for town fiestas.
          </p>
        )}
      </div>

      {/* Featured Destination Spotlight Card (only when photo exists) */}
      {topHeroSpot && (
        <div className="p-3 space-y-2.5 rounded-2xl bg-[#FAF9F5] border border-[#E3DFD5]">
          <div className="flex items-center gap-1.5 text-xs font-black text-[#582F0E]">
            <Sparkles className="w-4 h-4 text-[#FFB703]" />
            <span>Featured Destination</span>
          </div>
          <Link href={appRoutes.spot(topHeroSpot.id)} className="block space-y-1">
            <h4 className="text-xs font-bold text-[#2C221E]">{topHeroSpot.name}</h4>
            <p className="text-xs text-[var(--color-text-muted)]">{topHeroSpot.municipality}</p>
          </Link>
        </div>
      )}

      {/* JuanChoice Spotlight Rail */}
      <JuanChoiceRail className="bg-white border border-[var(--color-border-default)] rounded-2xl p-3.5 shadow-2xs space-y-3" />

      {/* Community Scouts Discovery */}
      <div className="p-3 space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[#E8E5DE]">
          <div>
            <h3 className="text-xs font-black text-[#582F0E] uppercase tracking-wider">
              Community Scouts
            </h3>
            <span className="text-xs font-bold text-[var(--color-text-muted)]">Public Travelers</span>
          </div>
        </div>

        {loadingScouts ? (
          <div className="py-4 text-center">
            <span className="text-xs text-[var(--color-text-muted)]">Loading scouts…</span>
          </div>
        ) : scoutError ? (
          <p role="alert" className="py-3 text-xs text-red-800">{scoutError}</p>
        ) : scouts.length === 0 ? (
          <div className="py-3 text-center px-2 space-y-1">
            <p className="text-xs font-bold text-[#582F0E]">No public scouts yet</p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Enable your public profile in settings to appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {scouts.map((profile) => {
              const initials = profile.display_name
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0].toUpperCase())
                .join('');

              return (
                <Link
                  key={profile.id}
                  href={travelerProfileHref(profile.id)}
                  className="flex items-center justify-between gap-2.5 rounded-xl p-2.5 hover:bg-[#FAF9F5] transition group min-h-[44px]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2D6A4F] to-[#1B4332] text-[11px] font-black text-white shadow-2xs group-hover:ring-2 group-hover:ring-[#FFB703]/50 transition overflow-hidden">
                      {profile.avatar_url ? (
                        <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span>{initials || 'TR'}</span>
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="truncate text-xs font-bold text-[#2C221E] group-hover:text-[#2D6A4F] transition">
                          {profile.display_name}
                        </span>
                        <UserBadgesRow
                          userIdOrName={profile.id || profile.display_name}
                          size="xs"
                          enablePreviewModal={false}
                        />
                        {profile.is_test && <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-900">Fictional</span>}
                      </div>
                      <span className="block truncate text-xs text-[var(--color-text-muted)]">
                        {profile.handle ? `@${profile.handle} · ` : ''}
                        {profile.scout_reputation ?? 0} Rep
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#2D6A4F] group-hover:translate-x-0.5 transition-transform">
                    →
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Saved Places Highlights */}
      {savedSpotHighlights.length > 0 && (
        <div className="p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#B45309]">
                Itinerary Planning
              </span>
              <h4 className="text-xs font-black text-[#582F0E]">Saved</h4>
            </div>
            <Link href="/saved" className="text-xs font-bold text-[#2D6A4F] hover:underline">
              Library ({savedLibrary.spots.length}) →
            </Link>
          </div>

          <div className="space-y-1.5 pt-1">
            {savedSpotHighlights.map((spot) => (
              <Link
                key={spot.id}
                href={appRoutes.spot(spot.id)}
                className="flex items-center gap-2.5 rounded-xl bg-white/90 p-2 text-xs transition hover:shadow-2xs group"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100/70 text-[#B45309]">
                  <Bookmark className="h-4 w-4 fill-current text-[#B45309]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-black text-[#2C221E] group-hover:text-[#2D6A4F] transition">
                    {spot.name}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                    <MapPin className="h-2.5 w-2.5 text-[#2D6A4F]" />
                    {spot.municipality}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <Navigation sidePanel={exploreSidePanel} sidePanelTitle="Explorer Highlights">
      <div className="space-y-4 lg:space-y-0 lg:h-full lg:max-h-full lg:min-h-0">
        {/* Structured 2-Column Post Stream (Desktop: Feed main, Right spotlight & scouts)
            Mobile: Single column feed leads first */}
        <div className="explore-columns grid grid-cols-1 gap-3 items-start lg:items-stretch lg:h-full lg:max-h-full lg:min-h-0">
          
          {/* Main Feed Column */}
          <div
            role="region"
            aria-label="Destination feed"
            ref={feedRef}
            tabIndex={0}
            className="order-1 lg:order-1 explore-scroll space-y-4 min-w-0"
          >
            {/* Header & Category / Municipality Filter Chips */}
            <div className="bg-white rounded-2xl p-4 border border-[var(--color-border-default)] shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h1 className="text-lg sm:text-xl font-black text-[var(--color-brand-brown)] tracking-tight">
                  Explore the Ilocos Region
                </h1>
                <button
                  type="button"
                  onClick={() => loadSpots()}
                  disabled={loading}
                  className="px-2.5 py-1 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-bold text-[var(--color-brand-brown)] hover:bg-white transition cursor-pointer disabled:opacity-50"
                >
                  Refresh
                </button>
              </div>

              {/* Separate Category Pills (scrollable row on mobile <768px, wrap on md+) & Municipality Combobox */}
              <div className="space-y-2.5">
                <div
                  className="flex flex-nowrap overflow-x-auto scrollbar-none pb-0.5 md:flex-wrap md:overflow-visible items-center gap-1.5"
                  role="group"
                  aria-label="Filter by category"
                >
                  <button
                    type="button"
                    onClick={() => handleCategoryChange('ALL')}
                    className={`shrink-0 px-3 py-1.5 min-h-[36px] rounded-full text-xs font-bold transition cursor-pointer ${
                      selectedCategory === 'ALL'
                        ? 'bg-[var(--color-brand-primary)] text-white'
                        : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)] hover:bg-white'
                    }`}
                  >
                    All categories
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={`cat-${cat}`}
                      type="button"
                      onClick={() => handleCategoryChange(selectedCategory === cat ? 'ALL' : cat)}
                      className={`shrink-0 px-3 py-1.5 min-h-[36px] rounded-full text-xs font-bold transition cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-[var(--color-brand-primary)] text-white'
                          : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)] hover:bg-white'
                      }`}
                    >
                      {categoryLabel(cat)}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--color-border-default)]/60">
                  <label
                    htmlFor="explore-municipality-select"
                    className="text-xs font-bold text-[var(--color-brand-brown)] flex items-center gap-1 shrink-0"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[var(--color-brand-primary)]" />
                    <span>Municipality</span>
                  </label>
                  <select
                    id="explore-municipality-select"
                    aria-label="Filter by municipality"
                    value={selectedMunicipality}
                    onChange={(e) => handleMunicipalityChange(e.target.value)}
                    className="h-9 min-w-[180px] rounded-xl border border-[var(--color-border-default)] bg-[#FAF9F5] px-3 text-xs font-semibold text-[#2C221E] focus:outline-none focus:border-[var(--color-brand-primary)]"
                  >
                    <option value="ALL">All municipalities</option>
                    {municipalities.map((muni) => (
                      <option key={muni} value={muni}>
                        {muni}
                      </option>
                    ))}
                  </select>
                  {(selectedCategory !== 'ALL' || selectedMunicipality !== 'ALL') && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="text-xs font-bold text-[var(--color-brand-primary)] hover:underline cursor-pointer"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Post Feed List */}
            {loading && spots.length === 0 ? (
              <div className="space-y-4" aria-busy="true" aria-label="Loading destinations">
                <SpotCardSkeleton />
                <SpotCardSkeleton />
                <SpotCardSkeleton />
              </div>
            ) : error && spots.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 border border-red-200 text-center space-y-3 shadow-xs">
                <p className="text-xs text-[#BC4749] font-bold">{error}</p>
                <button
                  type="button"
                  onClick={() => loadSpots()}
                  className="px-4 py-2 rounded-xl bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary-hover)] text-white text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                >
                  Retry Loading
                </button>
              </div>
            ) : visibleSpots.length === 0 && !featuredChoice ? (
              <div className="bg-white rounded-3xl p-12 border border-[var(--color-border-default)] text-center space-y-3 shadow-xs">
                <Compass className="w-10 h-10 text-[var(--color-border-default)] mx-auto" />
                <h3 className="font-bold text-sm text-[var(--color-brand-brown)]">No destinations found in feed</h3>
                <p className="text-xs text-[var(--color-text-muted)]">The community feed could not find active destinations matching your filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    handleResetFilters();
                    loadSpots();
                  }}
                  className="px-4 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-xs font-bold text-[var(--color-brand-brown)] hover:bg-white transition cursor-pointer"
                >
                  Reset &amp; refresh feed
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {visibleSpots.map((spot, index) => {
                  const likeState = likes[spot.id] ?? { isLiked: Boolean(spot.liked) };
                  const isFeaturedHero = index === 0;
                  const hasPhoto = Boolean(spot.imageUrl && spot.imageUrl.trim());

                  // Extract concise icon tags for title (max 2)
                  const iconTags: string[] = [];
                  if (spot.crowdStatus === 'quiet') {
                    iconTags.push('🌿');
                  } else if (spot.crowdStatus === 'estimated_busy') {
                    iconTags.push('⚠️');
                  }
                  if (spot.category) {
                    const cat = spot.category.toLowerCase();
                    if (cat.includes('beach') || cat.includes('water') || cat.includes('sea')) iconTags.push('🌊');
                    else if (cat.includes('nature') || cat.includes('park') || cat.includes('outdoor')) iconTags.push('🌴');
                    else if (cat.includes('heritage') || cat.includes('historic') || cat.includes('shrine') || cat.includes('church')) iconTags.push('🏛️');
                    else if (cat.includes('eat') || cat.includes('food') || cat.includes('restaurant')) iconTags.push('🍲');
                    else if (cat.includes('mountain') || cat.includes('hill')) iconTags.push('⛰️');
                  }
                  const displayIconTags = iconTags.slice(0, 2);

                  const displayAuthorName = spot.sourceName?.trim()
                    ? spot.sourceName
                    : 'Local Tourism';
                  const topRecommendationReason = spot.recommendationReasons?.[0] ?? null;

                  const storyTarget = index === 0 && storyMission.isHighlighted;
                  return (<React.Fragment key={spot.id}>
                    {featuredChoice && choiceInsertionIndex === index && <JuanChoiceSpotlightCard spotlight={featuredChoice} />}
                    <article
                      ref={observeCard(spot.id)}
                      data-spot-id={spot.id}
                      className={`${storyTarget ? 'mission-guidance-highlight ' : ''}bg-white rounded-2xl border border-[var(--color-border-default)] hover:border-[var(--color-brand-primary)]/40 shadow-xs hover:shadow-md transition-all duration-300 ease-out overflow-hidden`}
                    >
                      {storyTarget && (
                        <div className="px-4 pt-3 sm:px-5 flex flex-wrap items-center gap-2">
                          <MissionPill>Daily Mission · Read a destination story</MissionPill>
                          <Link
                            id="mission-story-target"
                            href={appRoutes.spot(spot.id)}
                            onClick={storyMission.dismiss}
                            className="text-[11px] font-black text-[var(--color-brand-primary)] hover:underline"
                          >
                            Read {spot.name}&apos;s story →
                          </Link>
                        </div>
                      )}
                      {/* Compact Post Header & Caption Area */}
                      <div className="px-4 pt-3.5 pb-2.5 sm:px-5 sm:pt-4 sm:pb-3 space-y-2">
                        {isFeaturedHero && (
                          <div className="flex flex-wrap items-center gap-2 border-b border-amber-100 pb-2">
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-100 px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-[var(--color-brand-primary)]">
                              <Sparkles className="h-3 w-3 text-[#FFB703]" />
                              Featured Destination
                            </span>
                          </div>
                        )}

                        {/* Meta Header */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-[var(--color-text-muted)] leading-none">
                          <span className="font-bold text-[var(--color-brand-primary)] flex items-center gap-1">
                            <MapPin className="w-4 h-4" />
                            {spot.municipality}
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 flex-wrap">
                            <span>Shared by</span>
                            <UserNametag
                              displayName={displayAuthorName}
                              badges={getAuthorBadges(displayAuthorName, user ?? undefined)}
                              size="md"
                            />
                          </span>

                          {/* Provenance Badge & Report */}
                          <div className="ml-auto flex items-center gap-1.5 flex-wrap">
                            {spot.trustLevel === 'lgu_verified' && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[11px] border border-blue-200">
                                <ShieldCheck className="w-3 h-3" />
                                <span>LGU Verified</span>
                              </span>
                            )}

                            {/* Report Inaccurate Info / Hazard / Content */}
                            <button
                              type="button"
                              onClick={() => setReportingSpot({ id: spot.id, name: spot.name })}
                              className="inline-flex items-center justify-center p-1 rounded text-[var(--color-text-muted)] hover:text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200 transition cursor-pointer"
                              title="Report inaccurate info, hazard, or inappropriate post"
                              aria-label={`Report post for ${spot.name}`}
                            >
                              <Flag className="w-5 h-5" />
                            </button>
                          </div>
                        </div>

                        {/* Title with Inlined Icon Tags & Micro Active Quest Indicator */}
                        <div className="flex items-start justify-between gap-2.5">
                          <Link href={appRoutes.spot(spot.id)} className="min-w-0 flex-1 group">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h2 className="text-base sm:text-lg font-bold text-[var(--color-brand-brown)] group-hover:text-[var(--color-brand-primary)] transition leading-snug">
                                {spot.name}
                                {displayIconTags.length > 0 && (
                                  <span className="ml-1.5 text-sm font-normal select-none">
                                    {displayIconTags.join(' ')}
                                  </span>
                                )}
                              </h2>
                              {spot.isTest && (
                                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                  Alpha
                                </span>
                              )}
                            </div>
                          </Link>
                          {/* Active Quest Indicator where the badges were */}
                          {spot.questId && (
                            <Link
                              href={appRoutes.quest(spot.questId)}
                              className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-[11px] border border-amber-200 shadow-2xs transition"
                              title="Active Eco-Quest available for this destination"
                            >
                              <Trophy className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>Eco-Quest</span>
                            </Link>
                          )}
                        </div>

                        {/* Recommendation Reason (at most 1 truthful signal per card) */}
                        {topRecommendationReason && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5" aria-label="Recommendation signals">
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF9F5] text-xs font-bold text-[#6C584C] border border-[#E8E5DE]"
                            >
                              <Sparkles className="w-2.5 h-2.5 text-[#D4A373] shrink-0" />
                              <span>{topRecommendationReason}</span>
                            </span>
                          </div>
                        )}

                        {/* Description Text */}
                        <p className="text-xs text-[#514532] leading-relaxed line-clamp-3">
                          {spot.description}
                        </p>
                      </div>

                      {/* Destination Media: full card when photo exists, 64px category illustration strip when no photo */}
                      {hasPhoto ? (
                        <DestinationMedia
                          key={spot.imageUrl}
                          src={spot.imageUrl}
                          alt={spot.name}
                          destinationName={spot.name}
                          municipality={spot.municipality}
                          priority={index === 0}
                          aspectRatio="card"
                          hideUnavailable
                          href={appRoutes.spot(spot.id)}
                          className="border-y border-[#E3DFD5]"
                        />
                      ) : (
                        <Link
                          href={appRoutes.spot(spot.id)}
                          className="block relative h-16 w-full overflow-hidden border-y border-[#E3DFD5] bg-[#FAF9F5]"
                        >
                          <img
                            src={getCategoryIllustrationUrl(spot.category)}
                            alt=""
                            aria-hidden="true"
                            className="w-full h-full object-cover opacity-85"
                          />
                          <span className="absolute right-3 bottom-1.5 px-2 py-0.5 rounded-full bg-stone-950/65 text-white text-xs font-bold">
                            {categoryLabel(spot.category)} · Explore →
                          </span>
                        </Link>
                      )}

                      {/* Interactive Engagement Action Row (Like, Bookmark, and Destination Badges aligned right) */}
                      <div className="px-3.5 py-2.5 sm:px-5 sm:py-3 bg-white flex items-center justify-between gap-2 border-t border-[#E8E5DE]/80">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          {/* Instagram-style Heart Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleLike(spot.id)}
                            className={`btn-tactile flex items-center justify-center w-10 h-10 rounded-xl transition duration-150 cursor-pointer ${
                              likeState.isLiked
                                ? 'bg-rose-50 text-rose-600 font-bold border border-rose-200 shadow-2xs'
                                : 'hover:bg-[#FAF9F5] text-[#582F0E] border border-transparent'
                            }`}
                            aria-label={likeState.isLiked ? `Liked ${spot.name}` : `Like ${spot.name}`}
                            title={likeState.isLiked ? 'Liked' : 'Like'}
                          >
                            <PixelHeart isLiked={likeState.isLiked} size="md" />
                          </button>

                          {/* Bookmark / Save */}
                          <button
                            type="button"
                            onClick={() => toggleSave(spot.id)}
                            className={`btn-tactile flex items-center justify-center w-10 h-10 rounded-xl transition active:scale-95 cursor-pointer ${
                              isSaved('spots', spot.id)
                                ? 'bg-amber-100/80 text-[#7D5800] font-bold border border-amber-300/80 shadow-2xs'
                                : 'hover:bg-[#FAF9F5] text-[#582F0E] border border-transparent'
                            }`}
                            aria-label={isSaved('spots', spot.id) ? 'Remove bookmark' : 'Save to device'}
                            title={isSaved('spots', spot.id) ? 'Saved' : 'Save'}
                          >
                            <Bookmark
                              className={`w-5 h-5 ${
                                isSaved('spots', spot.id)
                                  ? 'fill-current text-[#B45309]'
                                  : 'text-[var(--color-text-muted)]'
                              }`}
                            />
                          </button>
                        </div>

                      </div>
                    </article>
                    </React.Fragment>
                  );
                })}
                {featuredChoice && choiceInsertionIndex === visibleSpots.length && <JuanChoiceSpotlightCard spotlight={featuredChoice} />}

                {/* Automatically observed inside the independent feed scroll pane. */}
                  <div ref={sentinelRef} className="pt-2 text-center" aria-live="polite">
                    {error && <p className="text-sm text-[#BC4749] mb-2">{error}</p>}
                    {!hasMore && !error && !loadingMore && <p className="text-sm text-[var(--color-text-muted)] mb-2">You&apos;re caught up. Checking for new posts…</p>}
                    {(hasMore || error || loadingMore) && <button
                      type="button"
                      onClick={handleLoadMore}
                      disabled={loadingMore}
                      className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-white hover:bg-[#FAF9F5] border border-[#E3DFD5] hover:border-[#2D6A4F] text-xs font-extrabold text-[#582F0E] transition shadow-2xs cursor-pointer min-h-[44px]"
                    >
                      {loadingMore
                        ? 'Loading more destinations…'
                        : expired ? 'Refresh feed' : error ? 'Try again' : 'Load more posts'}
                    </button>}
                  </div>
              </div>
            )}
          </div>

          {/* Desktop Right Rail (Plan 129 WP-3: Daily Check-In/QOTD, Upcoming Festival, JuanChoice, Suggested Scouts) */}
          <aside
            aria-label="Explorer highlights"
            data-testid="explore-side-slot"
            className="hidden lg:block lg:order-2 explore-scroll pr-1 pb-6"
          >
            {exploreSidePanel}
          </aside>
        </div>
      </div>

      {/* Tourism Moderation & Flag Report Modal */}
      {reportingSpot && (
        <SpotReportModal
          isOpen={Boolean(reportingSpot)}
          spotId={reportingSpot.id}
          spotName={reportingSpot.name}
          onClose={() => setReportingSpot(null)}
        />
      )}

      <SignInSheet
        open={Boolean(signInReason)}
        reason={signInReason ?? undefined}
        onClose={() => setSignInReason(null)}
      />
    </Navigation>
  );
}
