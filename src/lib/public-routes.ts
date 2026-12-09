/**
 * Exact paths and path prefixes that may be browsed without a signed-in session.
 *
 * Protected routes (require login):
 * - /quests/create
 * - /quests/:id/play
 * - /profile (exact self profile)
 * - /settings
 * - /creator
 * - /economy-lab
 */

const EXACT_PUBLIC_PATHS = new Set([
  '/',
  '/explore',
  '/map',
  '/quests',
  '/plaza',
  '/leaderboard',
  '/choice',
  // Plan 67: anyone may browse the shop; purchases ask for sign-in and a wallet.
  '/shop',
  '/suki',
  '/campaigns',
  '/trail',
  '/trails',
  '/quiz',
  '/quizzes',
  '/merchants',
  '/almanac',
  '/laro',
  '/arcade',
  '/about',
  '/search',
  '/login',
  '/forgot-password',
  '/download',
  // Owner 2026-11-19: anyone can report a bug, signed in or not.
  '/report-bug',
  '/affiliate',
  '/privacy',
  // Plan 133: Play Store account-deletion URL, must open without signing in.
  '/delete-account',
  '/terms',
  '/thank-you',
]);

const PUBLIC_PREFIXES = [
  '/suki/',
  '/choice/',
  '/trails/',
  '/campaigns/',
  '/quizzes/',
  '/quiz/',
  '/merchants/',
];

const PROTECTED_EXACT_OR_PREFIXES = [
  '/quests/create',
  '/profile/edit',
  '/settings',
  '/creator',
  '/economy-lab',
];

export function isPublicPage(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized = pathname.trim() || '/';

  if (EXACT_PUBLIC_PATHS.has(normalized)) {
    return true;
  }

  for (const protectedPrefix of PROTECTED_EXACT_OR_PREFIXES) {
    if (normalized === protectedPrefix || normalized.startsWith(`${protectedPrefix}/`)) {
      return false;
    }
  }

  // /spots/:slug is public, except /spots/:slug/quests/new (author quest builder)
  if (normalized.startsWith('/spots/')) {
    if (/\/quests\/new(\/|$)/.test(normalized)) {
      return false;
    }
    return true;
  }

  // /quests/:id is public, except /quests/:id/play, /quests/:id/edit, /quests/:id/qr-sheet, or /quests/create
  if (normalized.startsWith('/quests/')) {
    if (/^\/quests\/[^/]+\/(play|edit|qr-sheet)(\/|$)/.test(normalized)) {
      return false;
    }
    return true;
  }

  for (const prefix of PUBLIC_PREFIXES) {
    if (normalized.startsWith(prefix)) {
      return true;
    }
  }

  // Public traveler profiles (/users/:handle or /profile/:handle, but not bare /profile)
  if (normalized.startsWith('/users/') || normalized.startsWith('/profile/')) {
    return true;
  }

  return false;
}
