import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  authState: { user: null as { id: string } | null, isLoading: false },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock('@/lib/auth', () => ({
  useAuth: () => mocks.authState,
}));

import RootPage from './page';

describe('root entry routing (client-side after auth loads)', () => {
  beforeEach(() => {
    mocks.replace.mockReset();
    mocks.authState = { user: null, isLoading: false };
  });

  it('does not redirect while auth context is still loading', () => {
    mocks.authState = { user: null, isLoading: true };

    render(<RootPage />);

    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('sends signed-out visitors to Explore once auth finishes loading', async () => {
    mocks.authState = { user: null, isLoading: false };

    render(<RootPage />);

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith('/explore');
    });
  });

  it('sends signed-in travelers to Dashboard once auth finishes loading', async () => {
    mocks.authState = { user: { id: 'traveler-1' }, isLoading: false };

    render(<RootPage />);

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith('/dashboard');
    });
  });
});
