import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { api } from '@/lib/api';
import { useSavedLibrary } from './saved-library';

const mocks = vi.hoisted(() => ({
  auth: { user: { id: 'traveler-1' } } as { user: { id: string } | null } | null,
}));

vi.mock('@/lib/auth', () => ({
  useAuth: () => mocks.auth,
}));

function SavedHarness() {
  const { library, toggle, isSaved, syncedWithServer } = useSavedLibrary();
  return (
    <div>
      <span data-testid="synced">{syncedWithServer ? 'yes' : 'no'}</span>
      <span data-testid="spot-list">{library.spots.join(',')}</span>
      <button type="button" onClick={() => toggle('spots', 'spot-b')}>
        {isSaved('spots', 'spot-b') ? 'Unsave B' : 'Save B'}
      </button>
    </div>
  );
}

describe('useSavedLibrary server sync (Plan 129 WP-3)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    mocks.auth = { user: { id: 'traveler-1' } };
  });

  it('merges server-saved spots with local saves on sign-in and syncs PUT/DELETE /spots/:id/save', async () => {
    localStorage.setItem('jdq_saved_library_v1', JSON.stringify({ spots: ['spot-local'], quests: [] }));
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        data: [
          { id: 'spot-server', saved: true },
          { id: 'spot-other', saved: false },
        ],
      },
    } as any);
    const putSpy = vi.spyOn(api, 'put').mockResolvedValue({ data: { success: true, data: { saved: true } } } as any);
    const deleteSpy = vi.spyOn(api, 'delete').mockResolvedValue({ data: { success: true, data: { saved: false } } } as any);

    render(<SavedHarness />);

    await waitFor(() => expect(screen.getByTestId('synced').textContent).toBe('yes'));
    expect(screen.getByTestId('spot-list').textContent).toContain('spot-server');
    expect(screen.getByTestId('spot-list').textContent).toContain('spot-local');
    expect(putSpy).toHaveBeenCalledWith('/spots/spot-local/save', {});

    fireEvent.click(screen.getByRole('button', { name: 'Save B' }));
    await waitFor(() => expect(putSpy).toHaveBeenCalledWith('/spots/spot-b/save', {}));

    fireEvent.click(screen.getByRole('button', { name: 'Unsave B' }));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('/spots/spot-b/save'));
  });
});
