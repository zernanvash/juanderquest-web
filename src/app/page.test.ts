import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ cookies: vi.fn(), redirect: vi.fn() }));

vi.mock('next/headers', () => ({ cookies: mocks.cookies }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));

import RootPage from './page';

describe('root entry routing (Plan 129 WP-2)', () => {
  beforeEach(() => {
    mocks.cookies.mockReset();
    mocks.redirect.mockReset();
  });

  it('sends signed-out visitors on any device directly to Explore', async () => {
    mocks.cookies.mockResolvedValue({ get: () => undefined });

    await RootPage();

    expect(mocks.redirect).toHaveBeenCalledWith('/explore');
  });

  it('sends signed-in travelers with a session cookie directly to Dashboard', async () => {
    mocks.cookies.mockResolvedValue({
      get: (name: string) => (name === '__Host-jdq_session' ? { value: 'jwt-token' } : undefined),
    });

    await RootPage();

    expect(mocks.redirect).toHaveBeenCalledWith('/dashboard');
  });
});
