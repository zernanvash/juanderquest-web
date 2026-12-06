// Plan 129 WP-2: full-parity web app ("facebook.com to the mobile app").
// Every traveler and merchant route now runs natively on the web instead of
// bouncing visitors to /download. Keep APP_ONLY_FEATURES / appOnlyLabel only so
// old bookmarked `/download?feature=...` URLs still show a friendly label.

export const APP_ONLY_FEATURES = {
  home: { label: 'Your traveler home', paths: ['/dashboard'] },
  quests: { label: 'Quests', paths: ['/quests', '/campaigns', '/funding'] },
  trails: { label: 'Trails', paths: ['/trail', '/trails'] },
  choice: { label: 'JuanChoice voting', paths: ['/choice', '/vote', '/community-choice'] },
  quizzes: { label: 'Cultural quizzes', paths: ['/quiz', '/quizzes'] },
  plaza: { label: 'The Plaza', paths: ['/plaza', '/leaderboard'] },
  shop: { label: 'The shop and vouchers', paths: ['/shop', '/wallet'] },
  profile: { label: 'Traveler profiles and stamps', paths: ['/profile', '/users', '/history', '/stamps', '/saved'] },
  settings: { label: 'Account settings', paths: ['/settings', '/onboarding'] },
  navigate: { label: 'Turn-by-turn navigation', paths: ['/navigate'] },
  search: { label: 'Search', paths: ['/search'] },
  contribute: { label: 'Adding spots and quests', paths: ['/map/add-spot', '/spots/new', '/thank-you'] },
  affiliate: { label: 'Merchant affiliate applications', paths: ['/affiliate'] },
} as const;

export type AppOnlyFeature = keyof typeof APP_ONLY_FEATURES;

/** Plan 129 WP-2: no web pages are gated to /download anymore. */
export function appOnlyFeatureFor(_pathname: string): AppOnlyFeature | null {
  void _pathname;
  return null;
}

/** The label for a legacy ?feature= value on /download, or null if unknown. */
export function appOnlyLabel(value: string | null): string | null {
  return value && Object.prototype.hasOwnProperty.call(APP_ONLY_FEATURES, value)
    ? APP_ONLY_FEATURES[value as AppOnlyFeature].label
    : null;
}

/** Canonical alias redirects mounted in next.config.ts (zero /download traps). */
export function appOnlyRedirects() {
  return [
    { source: '/leaderboard', destination: '/plaza', permanent: true },
    { source: '/spots/new', destination: '/map/add-spot', permanent: true },
    { source: '/community-choice/leaderboard', destination: '/choice', permanent: true },
    { source: '/users/:id', destination: '/profile/:id', permanent: true },
    { source: '/quests/campaigns/:id', destination: '/campaigns/:id', permanent: true },
  ];
}
