import { describe, expect, it, vi } from 'vitest';

const redirectMock = vi.fn();
vi.mock('next/navigation', () => ({
  redirect: (url: string) => redirectMock(url),
}));

import TrailPage from './page';

describe('/trail redirect', () => {
  it('redirects /trail to /trails?tab=create', () => {
    TrailPage();
    expect(redirectMock).toHaveBeenCalledWith('/trails?tab=create');
  });
});
