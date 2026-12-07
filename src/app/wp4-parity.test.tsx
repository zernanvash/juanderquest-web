import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { api } from '@/lib/api';
import { HomePromoPanel } from '@/components/dashboard/HomePromoPanel';
import LaroLeaderboardsPage, { LARO_GAMES } from '@/app/laro/page';
import { buildRecapSlides } from '@/app/recap/page';
import ProfileBadgesPage from '@/app/profile/badges/page';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/Navigation', () => ({
  Navigation: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    user: { id: 'traveler-1', displayName: 'Scout Ana', handle: 'ana', points: 250, role: 'user' },
    isLoading: false,
  }),
}));

describe('Plan 129 WP-4 parity components', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('HomePromoPanel loads GET /app/version promo_panel and persists dismissal', async () => {
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          promo_panel: {
            campaign_id: 'survey-2026',
            title: 'Share Your Pangasinan Feedback',
            body: 'Help improve JuanDerQuest trails.',
            cta_label: 'Open Survey',
            url: 'https://juanderquest.app/survey',
            until: null,
          },
        },
      },
    } as any);

    render(<HomePromoPanel />);
    expect(await screen.findByText('Share Your Pangasinan Feedback')).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Dismiss announcement'));
    expect(screen.queryByTestId('home-promo-panel')).toBeNull();
    expect(localStorage.getItem('jdq_dismissed_promo_survey-2026')).toBe('1');
  });

  it('LaroLeaderboardsPage uses exact backend AR_GAMES enum and queries /ar-games/leaderboard', async () => {
    expect(LARO_GAMES.map((g) => g.id)).toEqual([
      'tumbang_preso',
      'shooting_hoop',
      'pana',
      'pabitin_palayok',
      'sipa',
    ]);

    const getSpy = vi.spyOn(api, 'get').mockResolvedValue({
      data: {
        success: true,
        data: {
          entries: [{ rank: 1, user_id: 'u1', display_name: 'Carl', handle: 'carl', score: 240 }],
          me: { rank: 1, user_id: 'u1', display_name: 'Carl', score: 240 },
          lower_is_better: false,
        },
      },
    } as any);

    render(<LaroLeaderboardsPage />);
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/ar-games/leaderboard', {
        params: { scope: 'week', game: 'tumbang_preso', limit: 20 },
      });
    });
    expect(await screen.findByText('Carl')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Pabitin Palayok' }));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/ar-games/leaderboard', {
        params: { scope: 'week', game: 'pabitin_palayok', limit: 20 },
      });
    });
  });

  it('buildRecapSlides builds 6 wrapped slides from GET /me/recap payload', () => {
    const slides = buildRecapSlides({
      period: { id: 'season:2026-S4', kind: 'season', label: 'Oct – Dec 2026' },
      quests_completed: 7,
      towns: ['Alaminos', 'Bolinao', 'Dagupan'],
      towns_total: 48,
      spots_posted: 3,
      quizzes_passed: 5,
      stamps_earned: 14,
      best_streak: 6,
      top_category: 'eco',
      persona: 'Coastal Wanderer',
      where_next: 'Dasol',
    });
    expect(slides).toHaveLength(6);
    expect(slides[0].headline).toBe('Coastal Wanderer');
    expect(slides[2].metric).toBe('3 / 48');
    expect(slides[5].headline).toContain('Dasol');
  });

  it('ProfileBadgesPage loads real achievements and updates featured badges via PUT /me/featured-badges', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/me/achievements') {
        return {
          data: {
            success: true,
            data: {
              earned: [{ id: 'aw-1', achievement_id: 'ach-first-quest', awarded_at: '2026-12-01T00:00:00Z' }],
              catalog: [
                { id: 'ach-first-quest', title: 'First Trailhead', description: 'Complete 1 quest.', badge_icon: '🧭' },
                { id: 'ach-10-towns', title: 'Town Hopper', description: 'Visit 10 towns.', badge_icon: '🗺️' },
              ],
            },
          },
        } as any;
      }
      if (url === '/me/showcase') {
        return { data: { success: true, data: { featured_badges: [] } } } as any;
      }
      if (url === '/me/chain/badges') {
        return { data: { success: true, data: { badges: [] } } } as any;
      }
      return { data: { success: true, data: {} } } as any;
    });
    const putSpy = vi.spyOn(api, 'put').mockResolvedValueOnce({
      data: { success: true, data: { featured_badges: ['ach-first-quest'] } },
    } as any);

    render(<ProfileBadgesPage />);
    expect(await screen.findByText('First Trailhead')).toBeTruthy();
    expect(screen.getByText('Town Hopper')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Feature on Profile/i }));
    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/me/featured-badges', { badge_ids: ['ach-first-quest'] });
    });
  });
});
