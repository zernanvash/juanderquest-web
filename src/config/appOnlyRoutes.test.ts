import { describe, expect, it } from 'vitest';
import { appOnlyFeatureFor, appOnlyLabel, appOnlyRedirects } from './appOnlyRoutes';

describe('appOnlyRoutes (Plan 129 WP-2 full-parity web)', () => {
  it('keeps all traveler and merchant routes open on the web', () => {
    for (const path of [
      '/',
      '/dashboard',
      '/download',
      '/explore',
      '/spots/hundred-islands',
      '/map',
      '/map/add-spot',
      '/quests',
      '/quests/q-1/edit',
      '/trails',
      '/choice/c-1/candidates/x',
      '/plaza',
      '/shop',
      '/profile',
      '/settings/wallet',
      '/login',
      '/about',
      '/privacy',
      '/terms',
      '/merchant',
      '/merchant/funding',
    ]) {
      expect(appOnlyFeatureFor(path), path).toBeNull();
    }
  });

  it('still resolves legacy ?feature= labels safely', () => {
    expect(appOnlyLabel('quests')).toBe('Quests');
    expect(appOnlyLabel('<script>')).toBeNull();
    expect(appOnlyLabel('toString')).toBeNull();
    expect(appOnlyLabel(null)).toBeNull();
  });

  it('returns only canonical alias redirects with no /download traps', () => {
    const redirects = appOnlyRedirects();
    expect(redirects).toContainEqual({ source: '/leaderboard', destination: '/plaza', permanent: true });
    expect(redirects).toContainEqual({ source: '/spots/new', destination: '/map/add-spot', permanent: true });
    expect(redirects.some((r) => r.destination.startsWith('/download'))).toBe(false);
  });
});
