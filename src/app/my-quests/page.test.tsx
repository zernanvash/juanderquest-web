import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MyQuestsPage from './page';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
}));

vi.mock('@/lib/api', () => ({
  api: { get: mocks.get, patch: mocks.patch },
}));
vi.mock('@/lib/auth', () => ({
  useRequireAuth: () => ({ isReady: true, user: { id: 'author-1' } }),
}));
vi.mock('@/components/Navigation', () => ({
  Navigation: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('MyQuestsPage (/my-quests)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          quests: [
            {
              id: 'q-draft',
              title: 'Bolinao Lighthouse Walk',
              status: 'draft',
              category: 'cultural',
              reward_points: 75,
              step_count: 2,
              updated_at: '2026-12-01T00:00:00Z',
              spot: { id: 's-1', slug: 'bolinao-lighthouse', name: 'Bolinao Lighthouse' },
            },
            {
              id: 'q-pub',
              title: 'Coastal Reef Cleanup',
              status: 'published',
              category: 'eco',
              reward_points: 100,
              step_count: 3,
              updated_at: '2026-12-02T00:00:00Z',
              spot: { id: 's-2', slug: 'patar-beach', name: 'Patar Beach' },
            },
          ],
        },
      },
    });
    mocks.patch.mockResolvedValue({ data: { success: true } });
  });

  it('loads /me/quests, shows publish readiness checklist on drafts, and publishes', async () => {
    render(<MyQuestsPage />);

    expect(await screen.findByText('Bolinao Lighthouse Walk')).toBeTruthy();
    expect(screen.getByText('Publish Readiness Checklist')).toBeTruthy();
    expect(screen.getByText('At least 1 quest step added')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Publish/i }));
    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith('/quests/q-draft/status', { status: 'published' })
    );

    fireEvent.click(screen.getByRole('tab', { name: /Published/i }));
    expect(await screen.findByText('Coastal Reef Cleanup')).toBeTruthy();
  });
});
