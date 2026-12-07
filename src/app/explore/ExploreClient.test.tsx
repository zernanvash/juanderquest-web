import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ExploreClient } from './ExploreClient';
import { normalizeSpot, type SpotModel } from '@/lib/api';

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
    category: 'heritage_culture',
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

  it('syncs separate category pills and municipality combobox to URL and backend /spots query', async () => {
    render(<ExploreClient initialSpots={SAMPLE_SPOTS} initialHasMore={false} />);

    fireEvent.click(screen.getByRole('button', { name: /Nature/i }));
    expect(mocks.replace).toHaveBeenCalledWith('/explore?category=nature_outdoors', { scroll: false });

    await waitFor(() => {
      expect(mocks.apiGet).toHaveBeenCalledWith(
        '/spots',
        expect.objectContaining({
          params: expect.objectContaining({ categories: 'nature_outdoors' }),
        }),
      );
    });

    const select = screen.getByLabelText('Filter by municipality');
    fireEvent.change(select, { target: { value: 'Alaminos' } });
    expect(mocks.replace).toHaveBeenCalledWith(
      '/explore?category=nature_outdoors&municipality=Alaminos',
      { scroll: false },
    );

    await waitFor(() => {
      expect(mocks.apiGet).toHaveBeenCalledWith(
        '/spots',
        expect.objectContaining({
          params: expect.objectContaining({
            categories: 'nature_outdoors',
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
});
