import { api } from '@/lib/api';

export type UserBadgeType = 'nft' | 'achievement' | 'civic' | 'scout';
export type BadgeRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface UserBadge {
  id: string;
  name: string;
  type: UserBadgeType;
  icon: string;
  description: string;
  howToEarn?: string;
  criteria?: string[];
  rarity: BadgeRarity;
  isNft: boolean;
  tokenId?: string;
  network?: string;
  themeColor: {
    bg: string;
    text: string;
    border: string;
    glow?: string;
  };
  unlockedAt?: string;
  txUrl?: string | null;
  tokenUrl?: string | null;
}

export type DestinationBadgeCategory = 'official' | 'nature' | 'culture' | 'atmosphere' | 'web3';

export interface DestinationBadge {
  id: string;
  name: string;
  category: DestinationBadgeCategory;
  icon: string;
  shortLabel?: string;
  description: string;
  howToEarn?: string;
  criteria?: string[];
  themeColor: {
    bg: string;
    text: string;
    border: string;
  };
}

export interface ShowcaseBadge {
  id: string;
  title: string;
  description: string;
  badge_icon: string | null;
  awarded_at: string;
}

export interface ShowcaseJourneyStop {
  quest_id: string;
  title: string;
  municipality: string | null;
  at: string;
}

export interface ShowcaseData {
  bio: string | null;
  home_municipality: string | null;
  featured_badges: ShowcaseBadge[];
  favorite_spot: {
    id: string;
    slug: string;
    name: string;
    municipality: string;
    image_url: string | null;
  } | null;
  stats: {
    quests_completed: number;
    spots_posted: number;
    trails_completed: number;
    best_weekly_rank: number | null;
    badges_earned: number;
  };
  pasaporte: { visited: string[]; total: number };
  latest_journey: ShowcaseJourneyStop[];
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  badge_icon: string | null;
  track?: string | null;
  category?: string | null;
  threshold?: number | null;
}

export interface AchievementAward {
  id: string;
  achievement_id: string;
  title?: string;
  description?: string;
  badge_icon?: string | null;
  awarded_at: string;
}

export interface MyAchievementsResponse {
  earned: AchievementAward[];
  catalog: AchievementDefinition[];
}

export interface ChainBadgeItem {
  awardId: string;
  achievementId: string;
  title: string;
  description: string;
  icon: string | null;
  track: string | null;
  category: string | null;
  awardedAt: string;
  state: 'off_chain' | 'queued' | 'pending' | 'on_chain' | 'failed' | 'revoked';
  tokenId: string | null;
  recipient: string | null;
  txHash: string | null;
  txUrl: string | null;
  tokenUrl: string | null;
}

export interface MyChainBadgesResponse {
  walletAddress: string | null;
  mintingEnabled: boolean;
  chain: {
    id: number;
    name: string;
    explorer: string;
    badgeContract: string | null;
  };
  badges: ChainBadgeItem[];
}

export function showcaseBadgeToUserBadge(b: ShowcaseBadge): UserBadge {
  return {
    id: b.id,
    name: b.title,
    description: b.description || 'Earned traveler achievement.',
    icon: b.badge_icon || '🏅',
    type: 'achievement',
    rarity: 'rare',
    isNft: false,
    themeColor: {
      bg: 'bg-emerald-50',
      text: 'text-[#1B4332]',
      border: 'border-emerald-200',
    },
    unlockedAt: b.awarded_at,
  };
}

export async function fetchMyShowcase(): Promise<ShowcaseData | null> {
  const res = await api.get('/me/showcase');
  return (res.data?.data as ShowcaseData) ?? null;
}

export async function fetchPublicShowcase(handle: string): Promise<ShowcaseData | null> {
  const clean = handle.replace(/^@/, '').trim();
  const res = await api.get(`/users/${encodeURIComponent(clean)}/showcase`);
  return (res.data?.data as ShowcaseData) ?? null;
}

export async function fetchMyAchievements(): Promise<MyAchievementsResponse> {
  const res = await api.get('/me/achievements');
  const data = res.data?.data ?? {};
  return {
    earned: Array.isArray(data.earned) ? data.earned : [],
    catalog: Array.isArray(data.catalog) ? data.catalog : [],
  };
}

export async function fetchPublicAchievements(userId: string): Promise<AchievementAward[]> {
  const res = await api.get(`/users/${encodeURIComponent(userId)}/achievements`);
  const data = res.data?.data;
  if (Array.isArray(data)) return data as AchievementAward[];
  if (Array.isArray(data?.badges)) return data.badges as AchievementAward[];
  if (Array.isArray(data?.earned)) return data.earned as AchievementAward[];
  return [];
}

export async function updateFeaturedBadges(badgeIds: string[]): Promise<string[]> {
  const res = await api.put('/me/featured-badges', { badge_ids: badgeIds.slice(0, 3) });
  return Array.isArray(res.data?.data?.featured_badges) ? res.data.data.featured_badges : badgeIds.slice(0, 3);
}

export async function fetchMyChainBadges(): Promise<MyChainBadgesResponse | null> {
  const res = await api.get('/me/chain/badges');
  return (res.data?.data as MyChainBadgesResponse) ?? null;
}
