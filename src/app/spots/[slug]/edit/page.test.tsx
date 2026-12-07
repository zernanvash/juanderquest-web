import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import EditSpotPage from './page';
import { api, setSpotCoverPhoto } from '@/lib/api';

const mocks = vi.hoisted(() => ({
  user: { id: 'author-1', displayName: 'Ana', role: 'user' as const },
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'patar-white-beach' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/spots/patar-white-beach/edit',
}));

vi.mock('@/lib/auth', () => ({
  useAuth: () => ({ user: mocks.user, isLoading: false }),
}));

vi.mock('@/components/Navigation', () => ({
  Navigation: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/MiniMapPreview', () => ({
  MiniMapPreview: ({ onLocationChange }: { onLocationChange?: (lat: number, lng: number) => void }) => (
    <div>
      <button type="button" onClick={() => onLocationChange?.(16.3272, 119.7842)}>
        Move Pin 45m
      </button>
      <button type="button" onClick={() => onLocationChange?.(16.332, 119.7842)}>
        Move Pin 580m
      </button>
    </div>
  ),
}));

const AUTHORED_SPOT = {
  id: 'spot-patar',
  slug: 'patar-white-beach',
  name: 'Patar White Beach',
  description: 'Golden sand shoreline facing the West Philippine Sea.',
  category: 'nature_outdoors',
  municipality: 'Bolinao',
  address: 'Brgy. Patar, Bolinao',
  gps_lat: 16.3268,
  gps_lng: 119.7842,
  created_by: 'author-1',
};

describe('EditSpotPage relocation and cover picker (Plan 129 WP-3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows instant relocation notice for <=200m move and review notice for >200m move, and calls PATCH /spots/:id', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: AUTHORED_SPOT } } as any);
    const patchSpy = vi.spyOn(api, 'patch').mockResolvedValue({
      data: { success: true, data: AUTHORED_SPOT, meta: { relocation_pending: true } },
    } as any);

    render(<EditSpotPage />);

    expect(await screen.findByDisplayValue('Patar White Beach')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Move Pin 45m' }));
    const instantNotice = screen.getByTestId('relocation-distance-notice');
    expect(instantNotice.textContent).toMatch(/≤ 200 m/);
    expect(instantNotice.textContent).toMatch(/immediately/i);

    fireEvent.click(screen.getByRole('button', { name: 'Move Pin 580m' }));
    const reviewNotice = screen.getByTestId('relocation-distance-notice');
    expect(reviewNotice.textContent).toMatch(/> 200 m/);
    expect(reviewNotice.textContent).toMatch(/moderator review/i);

    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith(
        '/spots/spot-patar',
        expect.objectContaining({
          name: 'Patar White Beach',
          gps_lat: 16.332,
          gps_lng: 119.7842,
        }),
      );
    });
    expect(await screen.findByTestId('edit-save-result')).toBeTruthy();
    expect(screen.getByTestId('edit-save-result').textContent).toMatch(/moderator review/i);
  });

  it('calls PATCH /spots/:id/cover when choosing a cover photo', async () => {
    const patchSpy = vi.spyOn(api, 'patch').mockResolvedValueOnce({ data: { success: true } } as any);
    await setSpotCoverPhoto('spot-patar', 'asset-123');
    expect(patchSpy).toHaveBeenCalledWith('/spots/spot-patar/cover', { asset_id: 'asset-123' });
  });
});
