import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import HistoryPage from './page';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    api: { get: mocks.get, post: mocks.post },
  };
});
vi.mock('@/lib/cache', () => ({
  fetchWithCache: async (_key: string, fetcher: () => Promise<unknown>) => ({ data: await fetcher() }),
}));
vi.mock('@/lib/auth', () => ({
  useRequireAuth: () => ({ isReady: true, user: { id: 'traveler-1' } }),
}));
vi.mock('@/components/Navigation', () => ({
  Navigation: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('HistoryPage rejection appeals (/history)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.get.mockImplementation((url: string) => {
      if (url === '/submissions') {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              {
                id: 'sub-100',
                quest_id: 'q-1',
                quest_title: 'Sunset Pier Proof',
                category: 'eco',
                status: 'rejected',
                rejection_reason: 'Photo was slightly blurry',
                captured_lat: 16.02,
                captured_lng: 120.23,
                reward_points: 50,
                created_at: '2026-12-01T10:00:00Z',
              },
            ],
          },
        });
      }
      if (url === '/economy/me/reservations') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              items: [
                {
                  id: 'res-999',
                  quest_id: 'q-1',
                  submission_id: 'sub-100',
                  status: 'rejected',
                  appeal_until: '2099-01-01T00:00:00Z',
                },
              ],
            },
          },
        });
      }
      return Promise.resolve({ data: { success: true, data: [] } });
    });
    mocks.post.mockResolvedValue({ data: { success: true, data: { id: 'appeal-1' } } });
  });

  it('validates and submits a rejection appeal to POST /economy/reservations/:id/appeal', async () => {
    render(<HistoryPage />);

    const appealBtn = await screen.findByRole('button', { name: /Appeal rejection/i });
    fireEvent.click(appealBtn);

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Too short' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit appeal/i }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(mocks.post).not.toHaveBeenCalled();

    fireEvent.change(textarea, { target: { value: 'The pier sign is clearly visible in the top right corner of my photo.' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit appeal/i }));

    await waitFor(() =>
      expect(mocks.post).toHaveBeenCalledWith('/economy/reservations/res-999/appeal', {
        reason: 'The pier sign is clearly visible in the top right corner of my photo.',
      })
    );
  });
});
