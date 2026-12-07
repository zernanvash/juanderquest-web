import axios from 'axios';
import { previewRequestHeaders, previewGeneration, previewEnabled } from './preview';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '/api/v1';
export const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL || 'https://admin.juanderquest.app';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let deviceId = localStorage.getItem('jdq_device_id');
    if (!deviceId) {
      deviceId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `dev-${Date.now()}`;
      localStorage.setItem('jdq_device_id', deviceId);
    }
    return deviceId;
  } catch {
    return 'fallback-device';
  }
}

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    config.headers['x-device-id'] = getOrCreateDeviceId();
    if (previewEnabled() && (config.method || 'get').toLowerCase() !== 'get' && !config.url?.startsWith('/auth/')) {
      throw new Error('Evaluator preview is read-only. Exit preview before making changes.');
    }
    if (!config.url?.includes('/qa/capabilities') && (config.method || 'get').toLowerCase() === 'get') {
      Object.assign(config.headers, previewRequestHeaders());
    }
    (config as typeof config & { jdqScope?: number }).jdqScope = previewGeneration();
  }
  return config;
});

api.interceptors.response.use((response) => {
  const scope = (response.config as typeof response.config & { jdqScope?: number }).jdqScope;
  if (scope !== undefined && scope !== previewGeneration()) throw new Error('Preview scope changed; response discarded.');
  return response;
}, (error) => {
  if (typeof window !== 'undefined' &&
      error.response?.status === 401 &&
      !error.config?.url?.startsWith('/auth/')) {
    window.dispatchEvent(new CustomEvent('jdq:session-expired'));
  }
  if (typeof window !== 'undefined' && error.config?.jdqScope === previewGeneration() && error.config?.headers?.['x-include-test'] === 'true' &&
      [401, 403, 503].includes(error.response?.status)) {
    window.dispatchEvent(new CustomEvent('jdq:preview-rejected', { detail: error.response.status }));
  }
  return Promise.reject(error);
});

export const isUnauthorizedError = (error: unknown): boolean =>
  axios.isAxiosError(error) && error.response?.status === 401;

export const uuid = (): string =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

export type ProposalVoteChoice = 'yes' | 'no';

export const buildProposalVotePayload = (choice: ProposalVoteChoice) => ({
  choice,
  idempotency_key: uuid(),
});

// ---- Normalized models (backend returns snake_case; pages consume camelCase) ----

export interface ExplorerLevelModel {
  level: number;
  title: string;
  xp: number;
  nextLevelXp: number;
  currentTierBaseXp: number;
}

export interface UserModel {
  id: string;
  seedId: string;
  displayName: string;
  email: string;
  avatarUrl: string;
  role: 'user' | 'admin' | 'qa';
  points: number; // demo_points
  handle?: string | null;
  // Plan 67: null until the traveler links a blockchain wallet (needed only for shop purchases).
  walletAddress?: string | null;
  cosmetics?: CosmeticRenderData;
  explorer?: ExplorerLevelModel | null;
  homeMunicipality?: string | null;
}

export type CosmeticRenderItem = { id:string; kind:string; asset:Record<string,unknown>; seed?:number } | null;
export type CosmeticRenderData = { banner:CosmeticRenderItem; frame:CosmeticRenderItem; title:CosmeticRenderItem; nameColor:CosmeticRenderItem };

export interface QuestModel {
  id: string;
  authorId?: string | null;
  status?: 'draft' | 'published' | 'paused' | 'archived';
  version?: number;
  steps?: Array<{
    step_order: number;
    title: string;
    description: string;
    checkpoint_type: 'location' | 'qr' | 'photo' | 'action' | 'ar';
    required: boolean;
    gps_lat?: number;
    gps_lng?: number;
    radius_meters?: number;
    hint?: string;
  }>;
  title: string;
  description: string;
  category: 'eco' | 'cultural' | 'food_trade';
  locationName: string;
  gpsLat: number;
  gpsLng: number;
  radiusMeters: number;
  baseRewardPhp?: number;
  difficultyFactor?: number;
  geoMultiplier?: number;
  rewardPoints: number;
  funding?: {
    mode: 'budget' | 'window';
    status: 'active' | 'closing';
    ends_at: string;
    reward_points: number;
    completions_left_estimate: number;
    sponsors: Array<{ name: string; logo: string | null }>;
    perk: { title: string; remaining: number } | null;
    simulated: true;
  } | null;
  markerCode?: string; // author/admin/test-only diagnostic field; travelers must use a challenge token
  markerImageUrl?: string;
  isTest?: boolean;
  stats?: {
    total_attempts: number;
    active_attempts: number;
    completed_attempts: number;
  };
}

export interface QuestAttemptModel {
  id: string;
  questId: string;
  userId: string;
  version: number;
  currentStep: number;
  totalSteps: number;
  status: 'in_progress' | 'submitted' | 'completed' | 'abandoned';
  createdAt: string;
}

export interface QuestProgressModel {
  quest_id: string;
  has_completed: boolean;
  active_attempt: QuestAttemptModel | null;
  steps?: Array<{ step_order: number; status: string }>;
}

export interface PayoutRecipient {
  user_id: string;
  display_name: string;
  role: string;
  duty: string;
  share_bps: number;
}

export interface ProposalModel {
  id: string;
  title: string;
  locationName: string;
  category: string;
  description: string;
  state: string;
  submittedBy: string;
  submittedById: string;
  recipients: PayoutRecipient[];
  organizerBondMjdq: number;
  bondStatus: string;
  eligibleVoterSnapshot: number;
  quorumRequired: number;
  yesVotes: number;
  noVotes: number;
  votes: number;
  voteFeeMjdq: number;
  escrowMjdq: number;
  votingClosesAt?: string;
  createdAt: string;
}

export interface SubmissionModel {
  id: string;
  questId: string;
  questTitle: string;
  category: string;
  rewardPoints: number;
  status: 'pending' | 'approved' | 'rejected';
  capturedLat: number;
  capturedLng: number;
  rejectionReason?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
}

export interface VoucherModel {
  id: string;
  merchantName: string;
  title: string;
  description: string;
  costPoints: number;
}

export interface RedemptionModel {
  id: string;
  code: string;
  costPoints: number;
  voucherTitle: string;
  merchantName: string;
}

export interface GovernanceConfigModel {
  proposalVoteFeeMjdq: number;
  feedbackVoteFeeMjdq: number;
  burnBps: number;
  organizerBondMjdq: number;
  quorumFloor: number;
  quorumPercent: number;
  settlement: string;
}

export interface WalletModel {
  settlement: string;
  unit: string;
  balanceMjdq: number;
  balanceJdq: number;
}

export type SpotMarkerKind = 'spot' | 'merchant' | 'quest' | 'quest_done';

export interface ServerMapCluster {
  id: string;
  lat: number;
  lng: number;
  count: number;
  categories?: Record<string, number>;
}

export interface SpotsMapViewportResponse {
  markers: SpotModel[];
  clusters: ServerMapCluster[];
  total: number;
}

export async function fetchSpotsMapViewport(params: {
  bbox: string;
  zoom: number;
  categories?: string[];
  tier?: 'featured' | 'standard' | 'review';
  signal?: AbortSignal;
}): Promise<SpotsMapViewportResponse> {
  const res = await api.get('/spots/map', {
    params: {
      bbox: params.bbox,
      zoom: Math.max(0, Math.min(22, Math.round(params.zoom))),
      categories: params.categories?.length ? params.categories.join(',') : undefined,
      tier: params.tier,
    },
    signal: params.signal,
  });
  const payload = res.data?.data ?? {};
  const rawMarkers = Array.isArray(payload.markers) ? payload.markers : [];
  const rawClusters = Array.isArray(payload.clusters) ? payload.clusters : [];
  return {
    markers: rawMarkers.map(normalizeSpot),
    clusters: rawClusters.map((c: any, idx: number) => ({
      id: String(c.id ?? `cluster-${idx}-${c.lat}-${c.lng}`),
      lat: Number(c.lat ?? c.gps_lat ?? 0),
      lng: Number(c.lng ?? c.gps_lng ?? 0),
      count: Number(c.count ?? 0),
      categories: c.categories,
    })),
    total: Number(res.data?.meta?.total ?? rawMarkers.length),
  };
}

export async function searchSpotsTypeahead(
  q: string,
  limit = 10,
  signal?: AbortSignal,
): Promise<SpotModel[]> {
  const trimmed = q.trim();
  if (trimmed.length < 2) return [];
  const res = await api.get('/spots/search', {
    params: { q: trimmed, limit },
    signal,
  });
  const rows = Array.isArray(res.data?.data) ? res.data.data : [];
  return rows.map(normalizeSpot);
}

export interface SpotLocalPartner {
  merchantId: string;
  name: string;
  category: string;
  logoUrl: string | null;
  isPublished: boolean;
}

export interface SpotModel {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  subcategory: string;
  tags: string[];
  municipality: string;
  address: string;
  gpsLat: number;
  gpsLng: number;
  priceLevel: number | null;
  goodFor?: string[];
  bestTime?: string[];
  hours: Record<string, string>;
  amenities: string[];
  imageUrl: string;
  photos?: string[];
  assetIds?: string[];
  attachedAssets?: Array<{ id: string; url: string; mediaType?: string; isPrimary?: boolean }>;
  sourceType: string;
  sourceName: string;
  sourceUrl?: string;
  trustLevel: string;
  questId?: string;
  createdBy?: string;
  distanceKm?: number;
  recommendationScore?: number;
  recommendationReasons: string[];
  saved: boolean;
  liked: boolean;
  trendScore: number;
  crowdStatus: 'quiet' | 'moderate' | 'estimated_busy' | 'unknown';
  crowdConfidence: string;
  crowdUpdatedAt?: string;
  isTest?: boolean;
  markerKind?: SpotMarkerKind;
  isLocalPartner?: boolean;
  merchantId?: string | null;
  merchantName?: string | null;
  localPartner?: SpotLocalPartner | null;
  activeQuestCount?: number;
  activeQuestIds?: string[];
}

export interface UploadedAssetModel {
  asset_id: string;
  url: string;
  mime_type: string;
  media_type: 'image' | 'video';
  width: number;
  height: number;
  size_bytes: number;
}

export function isVideoMedia(url?: string, mimeType?: string, mediaType?: string): boolean {
  if (mediaType === 'video') return true;
  if (mimeType && mimeType.startsWith('video/')) return true;
  if (!url) return false;
  const cleanUrl = url.toLowerCase().split('?')[0];
  return (
    cleanUrl.endsWith('.mp4') ||
    cleanUrl.endsWith('.webm') ||
    cleanUrl.endsWith('.mov') ||
    cleanUrl.endsWith('.m4v') ||
    cleanUrl.includes('spot_video')
  );
}

export async function uploadSpotMedia(file: File): Promise<UploadedAssetModel> {
  const formData = new FormData();
  formData.append('media', file);
  const res = await api.post('/spot-media', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

export const uploadSpotPhoto = uploadSpotMedia;

export async function submitSpotPhoto(spotId: string, assetId: string, caption?: string) {
  const res = await api.post(`/spots/${encodeURIComponent(spotId)}/photos`, {
    asset_id: assetId,
    ...(caption?.trim() ? { caption: caption.trim() } : {}),
  });
  return res.data;
}

export async function setSpotCoverPhoto(spotId: string, assetId: string) {
  const res = await api.patch(`/spots/${encodeURIComponent(spotId)}/cover`, {
    asset_id: assetId,
  });
  return res.data;
}

export async function updateSpotDetails(
  spotId: string,
  payload: {
    name?: string;
    description?: string;
    category?: string;
    municipality?: string;
    address?: string;
    gps_lat?: number;
    gps_lng?: number;
  },
) {
  const res = await api.patch(`/spots/${encodeURIComponent(spotId)}`, payload);
  return res.data;
}

export async function linkMerchantLocation(spotId: string) {
  const res = await api.put('/merchant/location', { spot_id: spotId });
  return res.data;
}

export async function claimMerchantLocation(spotId: string, note?: string) {
  const res = await api.post('/merchant/location/claim', {
    spot_id: spotId,
    ...(note?.trim() ? { note: note.trim() } : {}),
  });
  return res.data;
}


export function normalizeSpot(raw: any): SpotModel {
  const rawPartner = raw.local_partner ?? raw.localPartner ?? null;
  const localPartner: SpotLocalPartner | null =
    rawPartner && typeof rawPartner === 'object' && (rawPartner.merchant_id || rawPartner.merchantId)
      ? {
          merchantId: String(rawPartner.merchant_id ?? rawPartner.merchantId),
          name: String(rawPartner.name ?? ''),
          category: String(rawPartner.category ?? ''),
          logoUrl: rawPartner.logo_url ?? rawPartner.logoUrl ?? null,
          isPublished: Boolean(rawPartner.is_published ?? rawPartner.isPublished),
        }
      : null;

  const activeQuestIds: string[] = Array.isArray(raw.active_quest_ids)
    ? raw.active_quest_ids.map(String)
    : Array.isArray(raw.activeQuestIds)
      ? raw.activeQuestIds.map(String)
      : raw.quest_id
        ? [String(raw.quest_id)]
        : [];

  const activeQuestCount =
    raw.active_quest_count != null
      ? Number(raw.active_quest_count)
      : raw.activeQuestCount != null
        ? Number(raw.activeQuestCount)
        : activeQuestIds.length;

  const explicitMarkerKind = raw.marker_kind ?? raw.markerKind;
  const markerKind: SpotMarkerKind =
    explicitMarkerKind === 'quest' ||
    explicitMarkerKind === 'quest_done' ||
    explicitMarkerKind === 'merchant' ||
    explicitMarkerKind === 'spot'
      ? explicitMarkerKind
      : explicitMarkerKind === undefined && raw.markerKind === undefined
        ? (activeQuestCount > 0 ? 'quest' : 'spot')
        : 'spot';

  const isLocalPartner =
    typeof raw.is_local_partner === 'boolean'
      ? raw.is_local_partner
      : typeof raw.isLocalPartner === 'boolean'
        ? raw.isLocalPartner
        : Boolean(localPartner || markerKind === 'merchant');

  const merchantId =
    raw.merchant_id != null
      ? String(raw.merchant_id)
      : raw.merchantId != null
        ? String(raw.merchantId)
        : localPartner?.merchantId ?? null;

  const merchantName =
    raw.merchant_name != null
      ? String(raw.merchant_name)
      : raw.merchantName != null
        ? String(raw.merchantName)
        : localPartner?.name || null;

  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    description: raw.description,
    category: raw.category,
    subcategory: raw.subcategory,
    tags: raw.tags || [],
    municipality: raw.municipality,
    address: raw.address,
    gpsLat: Number(raw.gps_lat),
    gpsLng: Number(raw.gps_lng),
    priceLevel: raw.price_level === null || raw.price_level === undefined ? null : Number(raw.price_level),
    goodFor: Array.isArray(raw.good_for) ? raw.good_for : [],
    bestTime: Array.isArray(raw.best_time) ? raw.best_time : [],
    hours: raw.hours || {},
    amenities: raw.amenities || [],
    imageUrl: raw.image_url || '',
    photos: [
      raw.image_url,
      ...(Array.isArray(raw.attached_assets) ? raw.attached_assets.map((a: { url?: string }) => a?.url).filter(Boolean) : []),
      ...(Array.isArray(raw.photos) ? raw.photos : []),
    ].filter(Boolean).filter((url, idx, arr) => arr.indexOf(url) === idx) as string[],
    assetIds: raw.asset_ids || [],
    attachedAssets: Array.isArray(raw.attached_assets)
      ? raw.attached_assets
          .filter((a: any) => a && a.id && a.url)
          .map((a: any) => ({
            id: String(a.id),
            url: String(a.url),
            mediaType: a.media_type ?? a.mediaType,
            isPrimary: Boolean(a.is_primary ?? a.isPrimary),
          }))
      : [],
    sourceType: raw.source_type,
    sourceName: raw.source_name,
    sourceUrl: raw.source_url || undefined,
    trustLevel: raw.trust_level,
    questId: raw.quest_id,
    createdBy: raw.created_by || raw.createdBy,
    distanceKm: raw.distance_km === undefined ? undefined : Number(raw.distance_km),
    recommendationScore: Number(raw.recommendation_score) || 0,
    recommendationReasons: raw.recommendation_reasons || [],
    saved: !!raw.saved,
    liked: Boolean(raw.liked),
    trendScore: Number(raw.trend_score) || 0,
    crowdStatus: raw.crowd_status || 'unknown',
    crowdConfidence: raw.crowd_confidence || 'none',
    crowdUpdatedAt: raw.crowd_updated_at || undefined,
    isTest: Boolean(raw.is_test),
    markerKind,
    isLocalPartner,
    merchantId,
    merchantName,
    localPartner,
    activeQuestCount,
    activeQuestIds,
  };
}

// ---- Mappers ----

type BackendUser = {
  id: string;
  seed_id: string;
  display_name: string;
  email: string;
  avatar_url: string;
  role: 'user' | 'admin';
  demo_points: number;
  handle?: string | null;
  wallet_address?: string | null;
  cosmetics?: CosmeticRenderData;
  home_municipality?: string | null;
  explorer?: {
    level: number;
    title: string;
    xp: number;
    next_level_xp: number;
    current_tier_base_xp: number;
  } | null;
};

export function normalizeUser(raw: BackendUser): UserModel {
  const explorer = raw.explorer
    ? {
        level: Number(raw.explorer.level) || 1,
        title: String(raw.explorer.title || 'Explorer'),
        xp: Number(raw.explorer.xp) || 0,
        nextLevelXp: Number(raw.explorer.next_level_xp) || 100,
        currentTierBaseXp: Number(raw.explorer.current_tier_base_xp) || 0,
      }
    : null;
  return {
    id: raw.id,
    seedId: raw.seed_id,
    displayName: raw.display_name,
    email: raw.email,
    avatarUrl: raw.avatar_url || '',
    role: raw.role,
    points: Number(raw.demo_points) || 0,
    handle: raw.handle || null,
    walletAddress: raw.wallet_address ?? null,
    cosmetics: raw.cosmetics,
    explorer,
    homeMunicipality: raw.home_municipality ?? null,
  };
}

type BackendQuest = {
  id: string;
  title: string;
  description: string;
  category: QuestModel['category'];
  location_name: string;
  gps_lat: number;
  gps_lng: number;
  radius_meters: number;
  base_reward_php?: number;
  difficulty_factor?: number;
  geo_multiplier?: number;
  reward_points: number;
  funding?: QuestModel['funding'];
  marker_code?: string;
  marker_image_url?: string;
  is_test?: boolean;
  author_id?: string | null;
  status?: 'draft' | 'published' | 'paused' | 'archived';
  version?: number;
  steps?: any[];
  stats?: {
    total_attempts: number;
    active_attempts: number;
    completed_attempts: number;
  };
};

export function normalizeQuest(raw: BackendQuest): QuestModel {
  return {
    id: raw.id,
    authorId: raw.author_id ?? null,
    status: raw.status ?? 'published',
    version: raw.version ?? 1,
    steps: Array.isArray(raw.steps) ? raw.steps : [],
    title: raw.title,
    description: raw.description,
    category: raw.category,
    locationName: raw.location_name,
    gpsLat: Number(raw.gps_lat),
    gpsLng: Number(raw.gps_lng),
    radiusMeters: Number(raw.radius_meters),
    baseRewardPhp: raw.base_reward_php ? Number(raw.base_reward_php) : 25.0,
    difficultyFactor: raw.difficulty_factor ? Number(raw.difficulty_factor) : 1.0,
    geoMultiplier: raw.geo_multiplier ? Number(raw.geo_multiplier) : 2.0,
    rewardPoints: Number(raw.reward_points),
    funding: raw.funding ?? null,
    markerCode: raw.marker_code,
    markerImageUrl: raw.marker_image_url || '',
    isTest: Boolean(raw.is_test),
    stats: raw.stats,
  };
}

export interface CreateAuthorQuestInput {
  title: string;
  description: string;
  category: 'eco' | 'cultural' | 'food_trade';
  radius_meters?: number;
  reward_points?: number;
  status?: 'draft' | 'published';
  steps?: Array<{
    step_order: number;
    title: string;
    description: string;
    checkpoint_type: 'location' | 'qr' | 'photo' | 'action' | 'ar';
    required?: boolean;
    gps_lat?: number;
    gps_lng?: number;
    radius_meters?: number;
    hint?: string;
  }>;
}

export async function createAuthorQuest(spotId: string, input: CreateAuthorQuestInput): Promise<QuestModel> {
  const res = await api.post(`/spots/${spotId}/quests`, input);
  if (!res.data?.success) {
    throw new Error(res.data?.error?.message || 'Failed to create quest for destination');
  }
  return normalizeQuest(res.data.data);
}

export async function startQuestAttempt(questId: string): Promise<QuestAttemptModel> {
  const res = await api.post(`/quests/${questId}/attempts`);
  if (!res.data?.success) {
    throw new Error(res.data?.error?.message || 'Failed to start quest attempt');
  }
  const raw = res.data.data;
  return {
    id: raw.id,
    questId: raw.quest_id,
    userId: raw.user_id,
    version: raw.version,
    currentStep: raw.current_step,
    totalSteps: raw.total_steps,
    status: raw.status,
    createdAt: raw.created_at,
  };
}

export async function fetchQuestProgress(questId: string): Promise<QuestProgressModel> {
  const res = await api.get(`/quests/${questId}/progress`);
  if (!res.data?.success) {
    throw new Error(res.data?.error?.message || 'Failed to fetch quest progress');
  }
  return res.data.data;
}

export async function updateQuestStatus(questId: string, status: 'draft' | 'published' | 'paused' | 'archived'): Promise<QuestModel> {
  const res = await api.patch(`/quests/${questId}/status`, { status });
  if (!res.data?.success) {
    throw new Error(res.data?.error?.message || 'Failed to update quest status');
  }
  return normalizeQuest(res.data.data);
}

export async function fetchQuests(params?: { category?: string }): Promise<QuestModel[]> {
  const res = await api.get('/quests', { params });
  if (!res.data?.success) {
    throw new Error(res.data?.error?.message || 'Failed to fetch quests');
  }
  return (res.data.data as Parameters<typeof normalizeQuest>[0][]).map(normalizeQuest);
}

export async function fetchSubmissions(): Promise<SubmissionModel[]> {
  const res = await api.get('/submissions');
  if (!res.data?.success) {
    throw new Error(res.data?.error?.message || 'Failed to fetch submissions');
  }
  return (res.data.data as Parameters<typeof normalizeSubmission>[0][]).map(normalizeSubmission);
}

type BackendProposal = {
  id: string;
  title: string;
  location_name: string;
  category: string;
  description: string;
  state: string;
  submitted_by: string;
  submitted_by_id: string;
  recipients: PayoutRecipient[];
  organizer_bond_mjdq: number;
  bond_status: string;
  eligible_voter_snapshot: number;
  quorum_required: number;
  yes_votes: number;
  no_votes: number;
  votes: number;
  vote_fee_mjdq: number;
  escrow_mjdq: number;
  voting_closes_at?: string;
  created_at: string;
};

export function normalizeProposal(raw: BackendProposal): ProposalModel {
  return {
    id: raw.id,
    title: raw.title,
    locationName: raw.location_name,
    category: raw.category,
    description: raw.description,
    state: raw.state,
    submittedBy: raw.submitted_by,
    submittedById: raw.submitted_by_id,
    recipients: raw.recipients || [],
    organizerBondMjdq: Number(raw.organizer_bond_mjdq) || 0,
    bondStatus: raw.bond_status,
    eligibleVoterSnapshot: Number(raw.eligible_voter_snapshot) || 0,
    quorumRequired: Number(raw.quorum_required) || 0,
    yesVotes: Number(raw.yes_votes) || 0,
    noVotes: Number(raw.no_votes) || 0,
    votes: Number(raw.votes) || 0,
    voteFeeMjdq: Number(raw.vote_fee_mjdq) || 0,
    escrowMjdq: Number(raw.escrow_mjdq) || 0,
    votingClosesAt: raw.voting_closes_at,
    createdAt: raw.created_at,
  };
}

type BackendSubmission = {
  id: string;
  quest_id: string;
  quest_title?: string;
  category?: string;
  reward_points?: number;
  status: SubmissionModel['status'];
  captured_lat: number;
  captured_lng: number;
  rejection_reason?: string | null;
  reviewed_at?: string | null;
  created_at: string;
};

export function normalizeSubmission(raw: BackendSubmission): SubmissionModel {
  return {
    id: raw.id,
    questId: raw.quest_id,
    questTitle: raw.quest_title || 'Unknown Quest',
    category: raw.category || 'eco',
    rewardPoints: Number(raw.reward_points) || 0,
    status: raw.status,
    capturedLat: Number(raw.captured_lat),
    capturedLng: Number(raw.captured_lng),
    rejectionReason: raw.rejection_reason ?? null,
    reviewedAt: raw.reviewed_at ?? null,
    createdAt: raw.created_at,
  };
}

type BackendVoucher = {
  id: string;
  merchant_name?: string;
  title: string;
  description: string;
  cost_points: number;
};

export function normalizeVoucher(raw: BackendVoucher): VoucherModel {
  return {
    id: raw.id,
    merchantName: raw.merchant_name || '',
    title: raw.title,
    description: raw.description,
    costPoints: Number(raw.cost_points),
  };
}

type BackendRedemption = {
  id: string;
  code: string;
  cost_points: number;
  voucher_title?: string;
  merchant_name?: string;
};

export function normalizeRedemption(raw: BackendRedemption): RedemptionModel {
  return {
    id: raw.id,
    code: raw.code,
    costPoints: Number(raw.cost_points),
    voucherTitle: raw.voucher_title || '',
    merchantName: raw.merchant_name || '',
  };
}

type BackendGovernanceConfig = {
  proposal_vote_fee_mjdq: number;
  feedback_vote_fee_mjdq: number;
  burn_bps: number;
  organizer_bond_mjdq: number;
  quorum_floor: number;
  quorum_percent: number;
  settlement: string;
};

export function normalizeGovernanceConfig(raw: BackendGovernanceConfig): GovernanceConfigModel {
  return {
    proposalVoteFeeMjdq: Number(raw.proposal_vote_fee_mjdq) || 0,
    feedbackVoteFeeMjdq: Number(raw.feedback_vote_fee_mjdq) || 0,
    burnBps: Number(raw.burn_bps) || 0,
    organizerBondMjdq: Number(raw.organizer_bond_mjdq) || 0,
    quorumFloor: Number(raw.quorum_floor) || 0,
    quorumPercent: Number(raw.quorum_percent) || 0,
    settlement: raw.settlement,
  };
}

type BackendWallet = {
  settlement: string;
  unit: string;
  balance_mjdq: number;
  balance_jdq: number;
};

export function normalizeWallet(raw: BackendWallet): WalletModel {
  return {
    settlement: raw.settlement,
    unit: raw.unit,
    balanceMjdq: Number(raw.balance_mjdq) || 0,
    balanceJdq: Number(raw.balance_jdq) || 0,
  };
}

// Fee split derived from the authoritative /proposals/config values.
export function computeVoteFeeSplit(config: Pick<GovernanceConfigModel, 'proposalVoteFeeMjdq' | 'burnBps'>) {
  const fee = config.proposalVoteFeeMjdq;
  const burn = Math.floor((fee * config.burnBps) / 10000);
  return { fee, burn, escrow: fee - burn, feeJdq: fee / 1000 };
}

export function buildSubmissionPayload(
  quest: Pick<QuestModel, 'id'> & { challengeToken?: string },
  position: { lat: number; lng: number; accuracy: number }
) {
  if (!quest.challengeToken) {
    throw new Error(
      'A server challenge token is required before submitting quest proof. Call POST /quests/:id/challenge first.'
    );
  }
  return {
    idempotency_key: uuid(),
    quest_id: quest.id,
    challenge_token: quest.challengeToken,
    captured_lat: position.lat,
    captured_lng: position.lng,
    captured_accuracy: position.accuracy,
  };
}

export interface RouteManeuver {
  instruction: string;
  streetName?: string;
  distanceMeters: number;
  timeSeconds: number;
}

export interface RouteModel {
  degraded?: boolean;
  navigationMode?: 'turn_by_turn' | 'straight_line_estimate';
  warning?: { code: 'STRAIGHT_LINE_FALLBACK' | 'OUTSIDE_ROUTING_COVERAGE'; message: string; coverageLabel?: string };
  summary: {
    distanceKm: number;
    durationSeconds: number;
    durationFormatted: string;
    costing: 'auto' | 'pedestrian' | 'bicycle' | 'motorcycle';
    hasCrowdDiversion: boolean;
    engine: 'valhalla' | 'fallback_straight_line';
  };
  coordinates: [number, number][];
  maneuvers: RouteManeuver[];
}

export const isStraightLineFallback = (route: RouteModel) =>
  route.degraded === true || route.navigationMode === 'straight_line_estimate' || route.warning?.code === 'STRAIGHT_LINE_FALLBACK' || route.warning?.code === 'OUTSIDE_ROUTING_COVERAGE';

export const externalRouteUrls = (lat: number, lng: number) => ({
  googleMaps: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`,
  waze: `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`,
});

export async function fetchRoute(params: {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  costing?: 'auto' | 'pedestrian' | 'bicycle' | 'motorcycle';
  avoidCongested?: boolean;
  /** Trail navigation: stops to pass through, in order. */
  via?: { lat: number; lng: number }[];
}): Promise<RouteModel> {
  const res = await api.post('/routes', {
    ...(params.via?.length ? { via: params.via } : {}),
    start: { lat: params.startLat, lng: params.startLng },
    end: { lat: params.endLat, lng: params.endLng },
    costing: params.costing || 'auto',
    avoid_congested: params.avoidCongested !== false,
  });
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to calculate route');
  return res.data.data;
}

// ---- Campaign & Pre-Event / Pre-Quest Types & Helpers ----

export interface CampaignModel {
  id: string;
  hostId: string;
  hostName: string;
  title: string;
  category: 'eco' | 'cultural' | 'food_trade' | 'sports_adventure';
  locationName: string;
  municipality: string;
  bannerImageUrl: string;
  description: string;
  eventDate: string;
  startDate: string;
  endDate: string;
  totalBudgetMjdq: number;
  rewardPerParticipantMjdq: number;
  referralBountyMjdq: number;
  maxParticipants: number;
  reservedParticipants: number;
  completedParticipants: number;
  preQuestRequirements: string[];
  gpsLat?: number;
  gpsLng?: number;
  gpsRadiusMeters?: number;
  status: 'active' | 'completed' | 'cancelled';
  createdAt: string;
}

export function normalizeCampaign(raw: any): CampaignModel {
  return {
    id: raw.id,
    hostId: raw.host_id,
    hostName: raw.host_name,
    title: raw.title,
    category: raw.category,
    locationName: raw.location_name,
    municipality: raw.municipality || raw.location_name.split(',')[0].trim(),
    bannerImageUrl: raw.banner_image_url || '',
    description: raw.description,
    eventDate: raw.event_date || raw.created_at,
    startDate: raw.start_date || raw.event_date || raw.created_at,
    endDate: raw.end_date || raw.event_date || raw.created_at,
    totalBudgetMjdq: Number(raw.total_budget_mjdq) || 0,
    rewardPerParticipantMjdq: Number(raw.reward_per_participant_mjdq) || 0,
    referralBountyMjdq: Number(raw.referral_bounty_mjdq) || 0,
    maxParticipants: Number(raw.max_participants) || 0,
    reservedParticipants: Number(raw.reserved_participants) || 0,
    completedParticipants: Number(raw.completed_participants) || 0,
    preQuestRequirements: raw.pre_quest_requirements || [],
    gpsLat: raw.gps_lat ? Number(raw.gps_lat) : undefined,
    gpsLng: raw.gps_lng ? Number(raw.gps_lng) : undefined,
    gpsRadiusMeters: raw.gps_radius_meters ? Number(raw.gps_radius_meters) : undefined,
    status: raw.status || 'active',
    createdAt: raw.created_at,
  };
}

export interface CampaignReservationModel {
  id: string;
  campaignId: string;
  userId: string;
  userDisplayName: string;
  referredByUserId?: string | null;
  referredByName?: string | null;
  ticketCode: string;
  status: 'reserved' | 'completed' | 'cancelled';
  createdAt: string;
  completedAt?: string | null;
}

export interface CampaignUserStatusModel {
  isRegistered: boolean;
  isCompleted: boolean;
  ticketCode: string | null;
  reservation?: CampaignReservationModel | null;
}

export interface CampaignReferralStatsModel {
  campaignId: string;
  userId: string;
  referralCode: string;
  referralBountyPerAttendeeMjdq: number;
  totalInvited: number;
  totalAttended: number;
  totalEarnedMjdq: number;
  referredFriends: Array<{
    userName: string;
    status: string;
    reservedAt: string;
    bountyAwarded: boolean;
  }>;
}

export async function fetchCampaigns(): Promise<CampaignModel[]> {
  const res = await api.get('/campaigns');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch campaigns');
  return (res.data.data || []).map(normalizeCampaign);
}

export async function fetchCampaignById(id: string): Promise<CampaignModel> {
  const res = await api.get(`/campaigns/${id}`);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Campaign not found');
  return normalizeCampaign(res.data.data);
}

export async function fetchMyCampaignStatus(campaignId: string): Promise<CampaignUserStatusModel> {
  const res = await api.get(`/campaigns/${campaignId}/my-status`);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch status');
  return {
    isRegistered: res.data.data.is_registered,
    isCompleted: res.data.data.is_completed,
    ticketCode: res.data.data.ticket_code,
    reservation: res.data.data.reservation ? {
      id: res.data.data.reservation.id,
      campaignId: res.data.data.reservation.campaign_id,
      userId: res.data.data.reservation.user_id,
      userDisplayName: res.data.data.reservation.user_display_name,
      referredByUserId: res.data.data.reservation.referred_by_user_id,
      referredByName: res.data.data.reservation.referred_by_name,
      ticketCode: res.data.data.reservation.ticket_code,
      status: res.data.data.reservation.status,
      createdAt: res.data.data.reservation.created_at,
      completedAt: res.data.data.reservation.completed_at,
    } : null,
  };
}

export async function fetchCampaignReferralStats(campaignId: string): Promise<CampaignReferralStatsModel> {
  const res = await api.get(`/campaigns/${campaignId}/referral-stats`);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch referral stats');
  const d = res.data.data;
  return {
    campaignId: d.campaign_id,
    userId: d.user_id,
    referralCode: d.referral_code,
    referralBountyPerAttendeeMjdq: d.referral_bounty_per_attendee_mjdq,
    totalInvited: d.total_invited,
    totalAttended: d.total_attended,
    totalEarnedMjdq: d.total_earned_mjdq,
    referredFriends: (d.referred_friends || []).map((r: any) => ({
      userName: r.user_name,
      status: r.status,
      reservedAt: r.reserved_at,
      bountyAwarded: r.bounty_awarded,
    })),
  };
}

export async function reserveCampaignSlot(campaignId: string, ref?: string): Promise<{ ticketCode: string; message?: string; reservation: any }> {
  const res = await api.post(`/campaigns/${campaignId}/reserve`, { ref });
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to reserve slot');
  return {
    ticketCode: res.data.data.ticket_code,
    message: res.data.data.message,
    reservation: res.data.data.reservation,
  };
}

export async function claimCampaignArrivalReward(campaignId: string, lat?: number, lng?: number): Promise<any> {
  const res = await api.post(`/campaigns/${campaignId}/claim`, { lat, lng });
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to claim reward');
  return res.data.data;
}

const LIKED_SPOTS_STORAGE_KEY = 'jdq_liked_spots';

export function getLocalLikedSpots(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LIKED_SPOTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function setLocalSpotLiked(spotId: string, liked: boolean): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const current = getLocalLikedSpots();
    if (liked) {
      current[spotId] = true;
    } else {
      delete current[spotId];
    }
    localStorage.setItem(LIKED_SPOTS_STORAGE_KEY, JSON.stringify(current));
    return current;
  } catch {
    return {};
  }
}

export async function toggleSpotLike(spotId: string, shouldLike: boolean): Promise<{ liked: boolean; spot_id: string }> {
  // Always update local cache immediately
  setLocalSpotLiked(spotId, shouldLike);
  try {
    const method = shouldLike ? api.put : api.delete;
    const res = await method(`/spots/${spotId}/like`);
    return res.data?.data || { liked: shouldLike, spot_id: spotId };
  } catch (err) {
    // Return optimistic state if network encounters an issue
    return { liked: shouldLike, spot_id: spotId };
  }
}

export type AffiliateStatus = 'received' | 'in_review' | 'approved' | 'rejected' | 'needs_changes';

export interface AffiliateApplicationPayload {
  business_name: string;
  category: string;
  municipality: string;
  business_address?: string;
  business_province?: string;
  gps_lat?: number | null;
  gps_lng?: number | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  preferred_contact_method?: 'email' | 'phone' | 'sms';
  sponsorship_goals: string[];
  proposal_details?: string;
  declaration_version?: string;
}

export interface AffiliateApplicationModel {
  id: string;
  user_id: string;
  business_name: string;
  category: string;
  municipality: string;
  business_address?: string;
  business_province?: string;
  gps_lat?: number | null;
  gps_lng?: number | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  preferred_contact_method?: string;
  sponsorship_goals: string[];
  proposal_details: string;
  status: AffiliateStatus;
  version?: number;
  reviewer_id?: string | null;
  reviewer_notes?: string | null;
  applicant_feedback?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AffiliateDraftModel {
  user_id: string;
  draft_data: Record<string, any>;
  current_step: number;
  revision: number;
  updated_at: string;
}

export interface AffiliateOptionsModel {
  categories: Array<{ id: string; label: string; description: string }>;
  municipalities: string[];
  sponsorship_goals: Array<{ id: string; label: string; description: string }>;
  declaration_version: string;
  terms_summary: string;
}

export async function fetchAffiliateOptions(): Promise<AffiliateOptionsModel> {
  const res = await api.get('/affiliate/options');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch affiliate options');
  return res.data.data;
}

export async function fetchAffiliateDraft(): Promise<AffiliateDraftModel | null> {
  const res = await api.get('/affiliate/application-draft');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch draft');
  return res.data.data;
}

export async function saveAffiliateDraft(payload: {
  draft_data: Record<string, any>;
  current_step: number;
  expected_revision?: number;
}): Promise<AffiliateDraftModel> {
  const res = await api.put('/affiliate/application-draft', payload);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to save draft');
  return res.data.data;
}

export async function deleteAffiliateDraft(): Promise<void> {
  await api.delete('/affiliate/application-draft');
}

export async function submitAffiliateApplication(payload: AffiliateApplicationPayload): Promise<AffiliateApplicationModel> {
  const res = await api.post('/affiliate/applications', payload);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to submit affiliate application');
  return res.data.data;
}

export async function resubmitAffiliateApplication(
  id: string,
  payload: Partial<AffiliateApplicationPayload>
): Promise<AffiliateApplicationModel> {
  const res = await api.post(`/affiliate/applications/${id}/resubmit`, payload);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to resubmit application');
  return res.data.data;
}

export async function fetchMyAffiliateApplication(): Promise<{
  data: AffiliateApplicationModel | null;
  merchant: { id: string; name: string; role: string; is_published: boolean } | null;
}> {
  const res = await api.get('/affiliate/applications/me');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch application');
  return {
    data: res.data.data,
    merchant: res.data.merchant || null,
  };
}

// ---- Merchant Workspace Models & Functions ----

export interface MerchantMeModel {
  has_merchant: boolean;
  merchant: {
    id: string;
    name: string;
    category?: string;
    municipality?: string;
    location: string;
    description: string;
    status: string;
    is_published: boolean;
    contact_email?: string;
    contact_phone?: string;
    logo_url?: string | null;
    banner_url?: string | null;
  } | null;
  membership: {
    role: 'owner' | 'staff';
    status: 'active' | 'suspended';
    created_at: string;
  } | null;
}

export interface MerchantDashboardModel {
  merchant: {
    id: string;
    name: string;
    category?: string;
    municipality?: string;
    location: string;
    is_published: boolean;
    status: string;
  };
  counts: {
    active_products: number;
    archived_products: number;
  };
  checklist: {
    items: Array<{ id: string; title: string; completed: boolean }>;
    completed_count: number;
    total_count: number;
    ready_to_publish: boolean;
  };
  truthful_notice: {
    mode: string;
    statement: string;
  };
}

export interface MerchantProductModel {
  id: string;
  merchant_id: string;
  name: string;
  description: string;
  price?: number | null;
  currency: string;
  image_url?: string | null;
  is_published: boolean;
  is_archived: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export async function fetchMerchantMe(): Promise<MerchantMeModel> {
  const res = await api.get('/merchant/me');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch merchant identity');
  return res.data.data;
}

export async function fetchMerchantDashboard(): Promise<MerchantDashboardModel> {
  const res = await api.get('/merchant/dashboard');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch merchant dashboard');
  return res.data.data;
}

export async function fetchMerchantProfile(): Promise<any> {
  const res = await api.get('/merchant/profile');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch merchant profile');
  return res.data.data;
}

export async function updateMerchantProfile(payload: {
  name?: string;
  description?: string;
  location?: string;
  municipality?: string;
  contact_email?: string;
  contact_phone?: string;
  logo_url?: string | null;
  banner_url?: string | null;
}): Promise<any> {
  const res = await api.patch('/merchant/profile', payload);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to update merchant profile');
  return res.data.data;
}

export async function publishMerchantProfile(): Promise<any> {
  const res = await api.post('/merchant/profile/publish');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to publish profile');
  return res.data.data;
}

export async function unpublishMerchantProfile(): Promise<any> {
  const res = await api.post('/merchant/profile/unpublish');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to unpublish profile');
  return res.data.data;
}

export async function listMerchantProducts(includeArchived = false): Promise<MerchantProductModel[]> {
  const res = await api.get('/merchant/products', { params: { include_archived: includeArchived } });
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch merchant products');
  return res.data.data;
}

export async function createMerchantProduct(payload: {
  name: string;
  description?: string;
  price?: number | null;
  currency?: string;
  image_url?: string | null;
  is_published?: boolean;
}): Promise<MerchantProductModel> {
  const res = await api.post('/merchant/products', payload);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to create product');
  return res.data.data;
}

export async function updateMerchantProduct(
  id: string,
  payload: Partial<MerchantProductModel>
): Promise<MerchantProductModel> {
  const res = await api.patch(`/merchant/products/${id}`, payload);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to update product');
  return res.data.data;
}

export async function archiveMerchantProduct(id: string): Promise<void> {
  const res = await api.delete(`/merchant/products/${id}`);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to archive product');
}

export interface TrailCandidateStop {
  spot_id: string;
  name: string;
  category: string;
  municipality?: string;
  gps_lat: number;
  gps_lng: number;
  detour_km: number;
  distance_from_start_km: number;
  crowd_status: 'quiet' | 'moderate' | 'estimated_busy' | 'unknown';
  score: number;
  reason_codes: string[];
  recommendation_label: 'Curated' | 'Suggested';
}

export interface TrailPlanPayload {
  start: { lat: number; lng: number; name?: string };
  end: { lat: number; lng: number; name?: string };
  costing?: 'auto' | 'pedestrian' | 'bicycle' | 'motorcycle';
  max_stops?: number;
  max_detour_km?: number;
  preferred_categories?: string[];
  avoid_congested?: boolean;
}

export interface TrailServiceArea {
  id: string;
  name: string;
  bbox: {
    min_lat: number;
    max_lat: number;
    min_lng: number;
    max_lng: number;
  };
  supported_modes: string[];
  road_graph_engine: 'valhalla' | 'fallback_straight_line';
  license: string;
  data_sources: string[];
}

export interface TrailPlanModel {
  service_area: TrailServiceArea;
  is_within_primary_service_area: boolean;
  baseline_route: {
    degraded: boolean;
    navigationMode: string;
    warning?: { code: string; message: string };
    summary: {
      distanceKm: number;
      durationSeconds: number;
      durationFormatted: string;
      costing: string;
      hasCrowdDiversion: boolean;
      engine: string;
    };
    coordinates: [number, number][];
    maneuvers: any[];
  };
  suggested_stops: TrailCandidateStop[];
  total_candidates_evaluated: number;
  disclaimer: string;
}

export async function fetchTrailServiceArea(): Promise<TrailServiceArea> {
  const res = await api.get('/trail/service-area');
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch trail service area');
  return res.data.data;
}

export async function planTrailRoute(payload: TrailPlanPayload): Promise<TrailPlanModel> {
  const res = await api.post('/trail/plan', payload);
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to plan trail corridor route');
  return res.data.data;
}

export interface LeaderboardRankModel {
  rank: number;
  user_id: string;
  display_name: string;
  handle: string | null;
  avatar_url: string;
  scout_reputation: number;
  approved_quests: number;
  points_earned: number;
  badge: string;
  primary_town: string;
  is_self?: boolean;
}

export interface MunicipalityAggregateModel {
  name: string;
  quests_completed: number;
  active_scouts: number;
  share_percentage: number;
}

export interface LeaderboardModel {
  timeframe: 'weekly' | 'all_time';
  metric: 'scout_reputation' | 'quests_completed' | 'points';
  total_active_scouts: number;
  is_sparse_pilot: boolean;
  provenance_note: string;
  top_scouts: LeaderboardRankModel[];
  top_municipalities: MunicipalityAggregateModel[];
  my_rank?: LeaderboardRankModel | null;
}

export async function fetchLeaderboard(params?: {
  timeframe?: 'weekly' | 'all_time';
  metric?: 'scout_reputation' | 'quests_completed' | 'points';
  limit?: number;
}): Promise<LeaderboardModel> {
  const res = await api.get('/leaderboard', { params });
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch leaderboard');
  return res.data.data;
}

export interface AdminAreaModel {
  id: string;
  level: 'province' | 'town' | 'barangay';
  name: string;
  display_name: string;
  label_lat: number;
  label_lng: number;
  has_boundary: boolean;
  bbox: [number, number, number, number];
  parent_id?: string | null;
  published_spot_count: number;
}

export interface AdminAreaDetailModel extends AdminAreaModel {
  psgc_code?: number;
  parents: { id: string; name: string; level: string }[];
}

export async function fetchAdminAreas(params?: {
  bbox?: string;
  zoom?: number;
}): Promise<AdminAreaModel[]> {
  const res = await api.get('/areas', { params });
  if (!res.data?.success) throw new Error(res.data?.error?.message || 'Failed to fetch areas');
  return res.data.data;
}

export async function fetchAdminAreaDetail(id: string): Promise<AdminAreaDetailModel> {
  const res = await api.get(`/areas/${encodeURIComponent(id)}`);
  if (!res.data?.success) throw new Error(res.data?.error?.message || `Failed to fetch area ${id}`);
  return res.data.data;
}

export async function fetchAdminAreaShape(id: string): Promise<any> {
  const res = await api.get(`/areas/${encodeURIComponent(id)}/shape`);
  return res.data;
}

export async function fetchAdminAreaSpots(id: string, params?: {
  page?: number;
  limit?: number;
}): Promise<{ spots: SpotModel[]; total: number }> {
  const res = await api.get(`/areas/${encodeURIComponent(id)}/spots`, { params });
  if (!res.data?.success) throw new Error(res.data?.error?.message || `Failed to fetch spots for area ${id}`);
  const rawList = res.data.data || [];
  return {
    spots: rawList.map(normalizeSpot),
    total: res.data.meta?.total || rawList.length,
  };
}


