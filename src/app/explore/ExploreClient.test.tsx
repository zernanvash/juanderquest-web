import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ExploreClient } from './ExploreClient';
import { normalizeSpot, type SpotModel } from '@/lib/api';
import { categoryLabel } from '@/lib/category-label';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  apiGet: vi.fn(),
  fetchPublicTravelers: vi.fn(),
  getPublicJuanChoiceSpotlight: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => '/explore',
}));

vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ user: null, isLoading: false, logout: vi.fn() }),
  adminHandoffUrl: () => null,
}));

vi.mock('@/components/Navigation', () => ({
  Navigation: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/stamps/DailyStampsCard', () => ({
  DailyStampsCard: () => <div data-testid="daily-stamps-widget">Daily Check-In</div>,
}));

vi.mock('@/components/stamps/QotdCard', () => ({
  QotdCard: () => <div data-testid="qotd-widget">Question of the Day</div>,
}));

vi.mock('@/components/JuanChoiceRail', () => ({
  JuanChoiceRail: () => <div data-testid="juanchoice-rail-widget">JuanChoice Spotlight</div>,
}));

vi.mock('@/lib/social', () => ({
  fetchPublicTravelers: mocks.fetchPublicTravelers,
}));

vi.mock('@/lib/juanchoice', () => ({
  getPublicJuanChoiceSpotlight: mocks.getPublicJuanChoiceSpotlight,
  planJuanChoicePlacement: (spots: SpotModel[]) => ({ spotlight: null, ordinary: spots, insertionIndex: -1 }),
}));

vi.mock('@/lib/saved-library', () => ({
  useSavedLibrary: () => ({
    library: { spots: [], quests: [], routes: [] },
    toggle: vi.fn(),
    isSaved: () => false,
  }),
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    api: {
      ...actual.api,
      get: mocks.apiGet,
      post: vi.fn().mockResolvedValue({ data: { success: true } }),
    },
  };
});

const SAMPLE_SPOTS: SpotModel[] = [
  normalizeSpot({
    id: 'spot-1',
    slug: 'hundred-islands-national-park',
    name: 'Hundred Islands',
    description: 'Archipelago park',
    category: 'nature_outdoors',
    municipality: 'Alaminos',
    gps_lat: 16.2,
    gps_lng: 120.04,
    image_url: null,
  }),
  normalizeSpot({
    id: 'spot-2',
    slug: 'minor-basilica-of-manaoag',
    name: 'Manaoag Basilica',
    description: 'Pilgrimage church',
    category: 'culture_heritage',
    municipality: 'Manaoag',
    gps_lat: 16.04,
    gps_lng: 120.48,
    image_url: null,
  }),
];

describe('ExploreClient (Plan 129 WP-3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchPublicTravelers.mockResolvedValue([
      { id: 'u1', display_name: 'Scout Ana', handle: 'ana', scout_reputation: 42 },
    ]);
    mocks.getPublicJuanChoiceSpotlight.mockResolvedValue(null);
    mocks.apiGet.mockImplementation(async (url: string) => {
      if (url === '/calendar/festivals') {
        return {
          data: {
            success: true,
            data: [
              {
                id: 'fest-1',
                name: 'Bangus Festival',
                municipality: 'Dagupan',
                starts_on: '2026-12-20',
                ends_on: '2026-12-30',
              },
            ],
          },
        };
      }
      if (url === '/spots') {
        return {
          data: {
            success: true,
            data: [
              {
                id: 'spot-1',
                slug: 'hundred-islands-national-park',
                name: 'Hundred Islands',
                description: 'Archipelago park',
                category: 'nature_outdoors',
                municipality: 'Alaminos',
                gps_lat: 16.2,
                gps_lng: 120.04,
                image_url: null,
              },
            ],
            meta: { next_cursor: null },
          },
        };
      }
      return { data: { success: true, data: { items: [], cursor: null, has_more: false } } };
    });
  });

  it('strips hardcoded Unsplash fallbacks from normalizeSpot when image_url is absent', () => {
    expect(SAMPLE_SPOTS[0].imageUrl).toBe('');
    expect(SAMPLE_SPOTS[0].photos).toEqual([]);
  });

  it('renders exactly the 6 backend category enum pills via categoryLabel with no duplicates and syncs filters to URL and /spots', async () => {
    render(<ExploreClient initialSpots={SAMPLE_SPOTS} initialHasMore={false} />);

    const group = screen.getByRole('group', { name: 'Filter by category' });
    const pillButtons = Array.from(group.querySelectorAll('button')).map((b) => b.textContent);
    const expectedEnumKeys = [
      'eat_drink',
      'nature_outdoors',
      'culture_heritage',
      'activities_wellness',
      'shopping_local',
      'stay',
    ];
    expect(pillButtons).toEqual(['All categories', ...expectedEnumKeys.map(categoryLabel)]);
    expect(new Set(pillButtons).size).toBe(pillButtons.length);

    fireEvent.click(screen.getByRole('button', { name: categoryLabel('culture_heritage') }));
    expect(mocks.replace).toHaveBeenCalledWith('/explore?category=culture_heritage', { scroll: false });

    await waitFor(() => {
      expect(mocks.apiGet).toHaveBeenCalledWith(
        '/spots',
        expect.objectContaining({
          params: expect.objectContaining({ categories: 'culture_heritage' }),
        }),
      );
    });

    const select = screen.getByLabelText('Filter by municipality');
    fireEvent.change(select, { target: { value: 'Alaminos' } });
    expect(mocks.replace).toHaveBeenCalledWith(
      '/explore?category=culture_heritage&municipality=Alaminos',
      { scroll: false },
    );

    await waitFor(() => {
      expect(mocks.apiGet).toHaveBeenCalledWith(
        '/spots',
        expect.objectContaining({
          params: expect.objectContaining({
            categories: 'culture_heritage',
            municipality: 'Alaminos',
          }),
        }),
      );
    });
  });

  it('renders populated desktop Right Rail with Daily Check-In, QOTD, JuanChoice, Scouts, and Upcoming Festival', async () => {
    render(<ExploreClient initialSpots={SAMPLE_SPOTS} initialHasMore={false} />);

    const rail = screen.getByTestId('explore-side-slot');
    expect(rail.getAttribute('aria-hidden')).toBeNull();
    expect(screen.getByTestId('daily-stamps-widget')).toBeTruthy();
    expect(screen.getByTestId('qotd-widget')).toBeTruthy();
    expect(screen.getByTestId('juanchoice-rail-widget')).toBeTruthy();
    expect(await screen.findByText('Bangus Festival')).toBeTruthy();
    expect(await screen.findByText('Scout Ana')).toBeTruthy();
  });

  it('Plan 136: shows one Featured Hidden Gem spotlight and leaves its spot out of the feed', async () => {
    const base = mocks.apiGet.getMockImplementation()!;
    mocks.apiGet.mockImplementation(async (url: string, config?: unknown) => {
      if (url === '/spots/highlights') {
        return {
          data: {
            success: true,
            data: [
              {
                id: 'spot-1',
                slug: 'hundred-islands-national-park',
                name: 'Hundred Islands',
                municipality: 'Alaminos',
                crowd_status: 'estimated_quiet',
                is_hidden_gem: true,
                badge_label: 'FEATURED · HIDDEN GEM',
                reason: '4.2 km away · Quiet right now',
                distance_km: 4.2,
                has_active_quest: true,
              },
            ],
            meta: { algorithm: 'featured_hidden_gem_v2', estimated_not_live: true, location_source: 'gps' },
          },
        };
      }
      return base(url, config);
    });
    const { container } = render(<ExploreClient initialSpots={SAMPLE_SPOTS} initialHasMore={false} />);

    expect(await screen.findByText('FEATURED · HIDDEN GEM')).toBeTruthy();
    expect(screen.getByText('4.2 km away · Quiet right now')).toBeTruthy();
    expect(screen.getByText("4.2 km away ·")).toBeTruthy();
    expect(screen.getByText('Active quest')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Explore this place/ }).getAttribute('href')).toBe(
      '/spots/hundred-islands-national-park',
    );
    await waitFor(() => expect(container.querySelector('[data-spot-id="spot-1"]')).toBeNull());
    expect(container.querySelector('[data-spot-id="spot-2"]')).not.toBeNull();
    expect(screen.queryByText('Featured Destination')).toBeNull();
  });
});
