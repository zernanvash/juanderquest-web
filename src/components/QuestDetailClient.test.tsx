import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import QuestDetailClient from './QuestDetailClient';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  fetchQuestProgress: vi.fn(),
  startQuestAttempt: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'quest-photo-1' }),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ user: { id: 'traveler-1' }, isLoading: false }),
}));
vi.mock('@/lib/cache', () => ({
  fetchWithCache: async (_key: string, fetcher: () => Promise<unknown>) => ({ data: await fetcher() }),
}));
vi.mock('@/components/Navigation', () => ({
  Navigation: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/MiniMapPreview', () => ({
  MiniMapPreview: () => <div data-testid="mini-map" />,
}));
vi.mock('@/components/QuestMarkerMedia', () => ({
  QuestMarkerMedia: () => <div data-testid="quest-media" />,
}));
vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    api: { get: mocks.get, post: mocks.post },
    fetchQuestProgress: mocks.fetchQuestProgress,
    startQuestAttempt: mocks.startQuestAttempt,
  };
});

describe('QuestDetailClient web execution & AppBridgeCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          id: 'quest-photo-1',
          title: 'Heritage Photo & Quiz Walk',
          description: 'Complete a photo proof and an AR scan.',
          category: 'cultural',
          location_name: 'Vigan Plaza',
          gps_lat: 17.5747,
          gps_lng: 120.3869,
          radius_meters: 100,
          reward_points: 75,
          steps: [
            { step_order: 1, title: 'Answer trivia', description: 'Quick check', checkpoint_type: 'action', required: true },
            { step_order: 2, title: 'Upload plaza photo', description: 'Snap a photo', checkpoint_type: 'photo', required: true },
            { step_order: 3, title: 'Scan AR marker', description: 'Use AR camera', checkpoint_type: 'ar', required: true },
          ],
        },
      },
    });
    mocks.fetchQuestProgress.mockResolvedValue({
      quest_id: 'quest-photo-1',
      has_completed: false,
      active_attempt: { id: 'att-1', questId: 'quest-photo-1', userId: 'traveler-1', version: 1, currentStep: 1, totalSteps: 3, status: 'in_progress', createdAt: '2026-12-01T00:00:00Z' },
      steps: [],
    });
    mocks.post.mockImplementation((url: string) => {
      if (url.endsWith('/complete')) {
        return Promise.resolve({
          data: { success: true, data: { status: 'submitted', reward_awarded: false, awarded_points: 0 } },
        });
      }
      return Promise.resolve({ data: { success: true, data: {} } });
    });
  });

  it('renders AppBridgeCard on AR steps and shows pending-review celebration without unpaid +N points', async () => {
    render(<QuestDetailClient />);

    expect(await screen.findByText('Heritage Photo & Quiz Walk')).toBeTruthy();
    expect(screen.getByText('Complete Step 3 on Android')).toBeTruthy();
    expect(screen.getByText('AR Camera')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Complete Action Step/i }));
    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith(
        '/quests/quest-photo-1/steps/1/evidence',
        expect.objectContaining({ action_name: 'completed' })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: /Finish & Submit Quest/i }));
    const celebration = await screen.findByTestId('pending-review-celebration');
    expect(celebration.textContent).toContain('Quest done! Your points arrive after a reviewer checks your photo');
    expect(celebration.textContent).not.toContain('+75');
  });
  it('shows the credited amount from awarded_points when the reward is instant', async () => {
    mocks.post.mockImplementation((url: string) =>
      Promise.resolve({
        data: url.endsWith('/complete')
          ? { success: true, data: { status: 'completed', reward_awarded: true, awarded_points: 40 } }
          : { success: true, data: {} },
      })
    );
    render(<QuestDetailClient />);
    expect(await screen.findByText('Heritage Photo & Quiz Walk')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Finish & Submit Quest/i }));
    const done = await screen.findByTestId('approved-celebration');
    expect(done.textContent).toContain('+40');
    expect(done.textContent).not.toContain('+75');
    expect(screen.queryByTestId('pending-review-celebration')).toBeNull();
  });
});
