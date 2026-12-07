'use client';

import { categoryLabel } from '@/lib/category-label';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, fetchQuestProgress, normalizeQuest, QuestModel, QuestProgressModel, startQuestAttempt, uuid } from '@/lib/api';
import { fetchWithCache } from '@/lib/cache';
import { useAuth } from '@/lib/auth';
import { Navigation } from '@/components/Navigation';
import { Skeleton } from '@/components/Skeleton';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AppBridgeCard } from '@/components/AppBridgeCard';
import {
  MapPin,
  Award,
  ArrowLeft,
  Navigation as NavIcon,
  Sparkles,
  Smartphone,
  ScanLine,
  Compass,
  CheckCircle2,
  ExternalLink,
  Camera,
  HelpCircle,
  Loader2,
  Upload,
  Clock,
  Play,
} from 'lucide-react';
import { MiniMapPreview } from '@/components/MiniMapPreview';
import { COPY, formatPoints } from '@/lib/copy';
import { QuestMarkerMedia } from '@/components/QuestMarkerMedia';

export default function QuestDetailClient() {
  const params = useParams();
  const router = useRouter();
  const questId = params.id as string;
  const { user, isLoading } = useAuth();

  const [quest, setQuest] = useState<QuestModel | null>(null);
  const [progress, setProgress] = useState<QuestProgressModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingAttempt, setStartingAttempt] = useState(false);
  const [submittingStep, setSubmittingStep] = useState<number | null>(null);
  const [completingQuest, setCompletingQuest] = useState(false);
  const [stepFiles, setStepFiles] = useState<Record<number, File | null>>({});
  const [stepNotice, setStepNotice] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [completionState, setCompletionState] = useState<{
    kind: 'pending_review' | 'approved';
    pointsAwarded?: number;
  } | null>(null);

  const loadProgress = useCallback(async () => {
    if (!questId || !user) return;
    try {
      const p = await fetchQuestProgress(questId);
      setProgress(p);
    } catch {
      // Progress may not exist yet for unstarted quests
    }
  }, [questId, user]);

  const fetchQuestDetail = useCallback(async (forceRefresh = false) => {
    if (!questId) return;
    setLoading(true);
    setError(null);
    try {
      const { data: rawQuest } = await fetchWithCache(
        `quest_detail_${questId}`,
        async () => {
          const res = await api.get(`/quests/${questId}`);
          if (!res.data?.success) throw new Error('Quest not found');
          return normalizeQuest(res.data.data);
        },
        { ttlMs: 120_000, forceRefresh }
      );
      setQuest(rawQuest);
    } catch {
      setError('Could not reach the quest server.');
    } finally {
      setLoading(false);
    }
  }, [questId]);

  useEffect(() => {
    fetchQuestDetail();
  }, [fetchQuestDetail]);

  useEffect(() => {
    if (user && questId) {
      void loadProgress();
    }
  }, [user, questId, loadProgress]);

  const handleStartAttempt = async () => {
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(`/quests/${questId}`)}`);
      return;
    }
    setStartingAttempt(true);
    setStepError(null);
    setStepNotice(null);
    try {
      await startQuestAttempt(questId);
      await loadProgress();
      setStepNotice('Quest started! Complete the steps below.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not start this quest right now.';
      setStepError(msg);
    } finally {
      setStartingAttempt(false);
    }
  };

  const handleSubmitActionStep = async (stepOrder: number) => {
    setSubmittingStep(stepOrder);
    setStepError(null);
    setStepNotice(null);
    try {
      const idempotencyKey = `web-action-${questId}-${stepOrder}-${uuid()}`;
      const res = await api.post(`/quests/${encodeURIComponent(questId)}/steps/${stepOrder}/evidence`, {
        idempotency_key: idempotencyKey,
        action_name: 'completed',
      });
      if (!res.data?.success) throw new Error(res.data?.error?.message || 'Could not complete step');
      setStepNotice(`Step ${stepOrder} completed!`);
      await loadProgress();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string } } }; message?: string };
      setStepError(apiErr?.response?.data?.error?.message || apiErr?.message || 'Could not submit step.');
    } finally {
      setSubmittingStep(null);
    }
  };

  const handleSubmitPhotoStep = async (stepOrder: number) => {
    const file = stepFiles[stepOrder];
    if (!file) {
      setStepError('Please choose a photo before submitting.');
      return;
    }
    setSubmittingStep(stepOrder);
    setStepError(null);
    setStepNotice(null);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('idempotency_key', `web-photo-${questId}-${stepOrder}-${uuid()}`);
      const res = await api.post(`/quests/${encodeURIComponent(questId)}/steps/${stepOrder}/evidence`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (!res.data?.success) throw new Error(res.data?.error?.message || 'Could not upload photo proof');
      setStepNotice(`Photo proof uploaded for Step ${stepOrder}.`);
      setStepFiles((prev) => ({ ...prev, [stepOrder]: null }));
      await loadProgress();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string } } }; message?: string };
      setStepError(apiErr?.response?.data?.error?.message || apiErr?.message || 'Could not upload photo proof.');
    } finally {
      setSubmittingStep(null);
    }
  };

  const handleCompleteQuest = async () => {
    setCompletingQuest(true);
    setStepError(null);
    setStepNotice(null);
    try {
      const res = await api.post(`/quests/${encodeURIComponent(questId)}/complete`, {
        idempotency_key: `web-complete-${questId}-${uuid()}`,
      });
      const payload = res.data?.data ?? {};
      const hasPhotoStep = Boolean(quest?.steps?.some((s) => s.checkpoint_type === 'photo'));
      const awarded = Number(payload.points_awarded ?? payload.reward_points_awarded ?? 0);
      const pendingReview =
        payload.status === 'submitted' ||
        payload.review_status === 'pending' ||
        payload.pending_review === true ||
        (hasPhotoStep && awarded <= 0);

      if (pendingReview) {
        setCompletionState({ kind: 'pending_review' });
      } else {
        setCompletionState({ kind: 'approved', pointsAwarded: awarded > 0 ? awarded : quest?.rewardPoints });
      }
      await loadProgress();
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string } } }; message?: string };
      setStepError(apiErr?.response?.data?.error?.message || apiErr?.message || 'Complete all required steps before finishing.');
    } finally {
      setCompletingQuest(false);
    }
  };

  if (isLoading) return null;

  return (
    <Navigation>
      <ErrorBoundary fallbackTitle="Unable to display Eco-Quest Details">
        <div className="space-y-6">
          {/* Breadcrumbs */}
          <div className="flex items-center justify-between">
            <Link
              href="/quests"
              className="inline-flex items-center gap-2 text-xs font-black text-[#7D5800] hover:text-[#582F0E] transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to {COPY.quest.titlePlural}</span>
            </Link>

            {quest && (
              <Link
                href={`/navigate?name=${encodeURIComponent(quest.locationName)}&lat=${quest.gpsLat}&lng=${quest.gpsLng}&address=${encodeURIComponent(quest.locationName)}`}
                className="inline-flex items-center gap-2 text-xs font-black text-[#2D6A4F] hover:underline"
              >
                <NavIcon className="w-3.5 h-3.5" />
                <span>Directions to Checkpoint</span>
              </Link>
            )}
          </div>

          {loading ? (
            <div className="bg-white rounded-3xl p-8 border border-[#E3DFD5] space-y-6 shadow-xs">
              <Skeleton className="w-full h-80 rounded-2xl" />
              <div className="space-y-3">
                <Skeleton className="w-1/3 h-6 rounded-md" />
                <Skeleton className="w-full h-4 rounded-md" />
                <Skeleton className="w-5/6 h-4 rounded-md" />
              </div>
            </div>
          ) : error || !quest ? (
            <div className="bg-white p-8 rounded-3xl border border-red-200 text-center text-xs text-[#BC4749] space-y-4 shadow-xs">
              <p className="font-bold">{error || 'Eco-Quest details not found.'}</p>
              <button
                onClick={() => fetchQuestDetail(true)}
                className="px-5 py-2.5 rounded-xl bg-[#2D6A4F] text-white text-xs font-extrabold cursor-pointer active:scale-95"
              >
                Retry
              </button>
            </div>
          ) : (
            /* Expansive 2-Column Quest Layout */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Quest Identity, Landmark Imagery, Description (7 cols) */}
              <div className="lg:col-span-7 space-y-6">
                {/* Hero Banner Header */}
                <div className="relative rounded-3xl overflow-hidden h-80 sm:h-96 shadow-sm border border-[#E3DFD5] bg-stone-100">
                  <QuestMarkerMedia
                    markerImageUrl={quest.markerImageUrl}
                    title={quest.title}
                    category={quest.category}
                    locationName={quest.locationName}
                    aspectRatio="banner"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />

                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-[#FFB703] text-[#582F0E] text-xs font-black uppercase tracking-wider shadow-md">
                      {categoryLabel(quest.category)} {COPY.quest.singular}
                    </span>
                    {quest.isTest && (
                      <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold shadow-xs">
                        Practice quest
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-6 left-6 right-6 text-white space-y-1.5">
                    <h1 className="text-2xl sm:text-3xl font-black drop-shadow-md">{quest.title}</h1>
                    <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-200 font-bold">
                      <MapPin className="w-4 h-4 text-[#48C71D]" />
                      <span>{quest.locationName}</span>
                    </div>
                  </div>
                </div>

                {/* Quest Overview & Objectives */}
                <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E3DFD5] space-y-4 shadow-xs">
                  {user?.id === quest.authorId && (
                    <Link href={`/funding?quest_id=${encodeURIComponent(quest.id)}`} className="inline-flex rounded-xl bg-[#1B4332] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#2D6A4F]">
                      Manage Eco-Quest funding
                    </Link>
                  )}
                  <h2 className="text-sm font-bold text-[#582F0E] uppercase tracking-wider">Mission Objectives:</h2>
                  <p className="text-xs sm:text-sm text-[#514532] leading-relaxed">
                    {quest.description}
                  </p>

                  {quest.funding && (
                    <aside aria-label="Quest reward funding" className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-black uppercase tracking-[.14em] text-emerald-800">Funded Eco-Quest</p>
                          <p className="mt-1 text-sm font-semibold text-[#24382D]">A reserved, simulated-points reward pool</p>
                        </div>
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950">{quest.funding.reward_points} points per completion</span>
                      </div>
                      <p className="mt-3 text-xs text-[#514532]">About {quest.funding.completions_left_estimate} funded reward{quest.funding.completions_left_estimate === 1 ? '' : 's'} remain. Round closes {new Date(quest.funding.ends_at).toLocaleDateString()}.</p>
                      {quest.funding.sponsors.length > 0 && <p className="mt-2 text-xs text-[#514532]">Supported by {quest.funding.sponsors.map(sponsor => sponsor.name).join(', ')}.</p>}
                      {quest.funding.perk && quest.funding.perk.remaining > 0 && <p className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-xs font-semibold text-emerald-900">Optional sponsor perk: {quest.funding.perk.title} · {quest.funding.perk.remaining} available</p>}
                      <p className="mt-3 text-[11px] text-[#66736A]">Prototype reward points are simulated and have no cash or blockchain value.</p>
                    </aside>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    <div className="card-alive p-3 rounded-xl bg-[#FAF9F5] border border-[#E3DFD5]">
                      <span className="text-[10px] text-gray-400 font-medium block">Reward Bounty</span>
                      <span className="text-xs font-bold text-emerald-700">
                        {formatPoints(quest.rewardPoints, { signed: true })}
                      </span>
                    </div>

                    <div className="card-alive p-3 rounded-xl bg-[#FAF9F5] border border-[#E3DFD5]">
                      <span className="text-[10px] text-gray-400 font-medium block">Base Reward (PHP)</span>
                      <span className="text-xs font-bold text-[#582F0E]">₱{quest.baseRewardPhp}</span>
                    </div>

                    <div className="card-alive p-3 rounded-xl bg-[#FAF9F5] border border-[#E3DFD5]">
                      <span className="text-[10px] text-gray-400 font-medium block">GPS Radius</span>
                      <span className="text-xs font-bold text-[#7D5800]">{quest.radiusMeters}m Geofence</span>
                    </div>

                    <div className="card-alive p-3 rounded-xl bg-[#FAF9F5] border border-[#E3DFD5]">
                      <span className="text-[10px] text-gray-400 font-medium block">Difficulty Factor</span>
                      <span className="text-xs font-bold text-[#582F0E]">{quest.difficultyFactor}x</span>
                    </div>
                  </div>
                </div>

                {/* Interactive Quest Steps (Web Execution + Mobile App Bridge) */}
                {quest.steps && quest.steps.length > 0 && (
                  <section aria-label="Quest steps" className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E3DFD5] space-y-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-sm font-bold text-[#582F0E] uppercase tracking-wider">
                          Quest Steps ({quest.steps.length})
                        </h2>
                        <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                          Complete quiz/action and photo proof steps right here on the web; GPS, QR, and AR steps continue on the Android app.
                        </p>
                      </div>
                      {!progress?.active_attempt && !progress?.has_completed && (
                        <button
                          type="button"
                          disabled={startingAttempt}
                          onClick={() => void handleStartAttempt()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] px-4 py-2 text-xs font-extrabold text-white transition cursor-pointer disabled:opacity-50"
                        >
                          {startingAttempt ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                          <span>Start Quest</span>
                        </button>
                      )}
                    </div>

                    {completionState?.kind === 'pending_review' && (
                      <div
                        role="status"
                        data-testid="pending-review-celebration"
                        className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-3"
                      >
                        <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="font-black text-sm text-[#582F0E]">
                            Quest done! Your points arrive after a reviewer checks your photo
                          </p>
                          <p className="text-amber-900">
                            Track review status anytime in{' '}
                            <Link href="/history" className="font-bold underline">
                              Submission History
                            </Link>.
                          </p>
                        </div>
                      </div>
                    )}

                    {completionState?.kind === 'approved' && (
                      <div
                        role="status"
                        data-testid="approved-celebration"
                        className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950 flex items-start gap-3"
                      >
                        <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-black text-sm text-emerald-900">
                            Quest completed!
                            {completionState.pointsAwarded ? ` ${formatPoints(completionState.pointsAwarded, { signed: true })} credited.` : ''}
                          </p>
                        </div>
                      </div>
                    )}

                    {stepError && (
                      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800">
                        {stepError}
                      </div>
                    )}
                    {stepNotice && (
                      <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                        {stepNotice}
                      </div>
                    )}

                    <ol className="space-y-3">
                      {quest.steps.map((step) => {
                        const stepState = progress?.steps?.find((s) => s.step_order === step.step_order);
                        const isDone =
                          stepState?.status === 'completed' ||
                          stepState?.status === 'verified' ||
                          stepState?.status === 'submitted';
                        const isWebStep = step.checkpoint_type === 'action' || step.checkpoint_type === 'photo';
                        const capabilityMap: Record<string, { label: string; desc: string }> = {
                          location: {
                            label: 'Live GPS',
                            desc: 'This checkpoint verifies your on-site GPS presence in the Android app.',
                          },
                          qr: {
                            label: 'QR Scanner',
                            desc: 'Scan the venue QR placard with the JuanDerQuest Android app to verify this step.',
                          },
                          ar: {
                            label: 'AR Camera',
                            desc: 'Open the 3D AR viewfinder in the JuanDerQuest Android app to complete this step.',
                          },
                        };

                        return (
                          <li
                            key={step.step_order}
                            className="rounded-2xl border border-[#E3DFD5] bg-[#FAF9F5]/70 p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#2D6A4F] text-[10px] font-black text-white">
                                    {step.step_order}
                                  </span>
                                  <h3 className="text-sm font-bold text-[#582F0E]">{step.title}</h3>
                                  <span className="rounded-full bg-white border border-stone-200 px-2 py-0.5 text-[10px] font-bold uppercase text-stone-600">
                                    {step.checkpoint_type}
                                  </span>
                                </div>
                                {step.description && (
                                  <p className="text-xs text-[#514532] leading-relaxed">{step.description}</p>
                                )}
                              </div>
                              {isDone && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800 shrink-0">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Done</span>
                                </span>
                              )}
                            </div>

                            {!isDone && isWebStep && (
                              <div className="pt-1">
                                {!progress?.active_attempt ? (
                                  <p className="text-[11px] text-[var(--color-text-muted)]">
                                    Click <strong>Start Quest</strong> above to complete this step on the web.
                                  </p>
                                ) : step.checkpoint_type === 'action' ? (
                                  <button
                                    type="button"
                                    disabled={submittingStep === step.step_order}
                                    onClick={() => void handleSubmitActionStep(step.step_order)}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                                  >
                                    {submittingStep === step.step_order ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <HelpCircle className="w-3.5 h-3.5" />
                                    )}
                                    <span>Complete Action Step</span>
                                  </button>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-700 cursor-pointer hover:bg-stone-50">
                                      <Camera className="w-3.5 h-3.5 text-[#2D6A4F]" />
                                      <span>{stepFiles[step.step_order]?.name || 'Choose photo proof'}</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        aria-label={`Photo proof for step ${step.step_order}`}
                                        className="sr-only"
                                        onChange={(e) =>
                                          setStepFiles((prev) => ({
                                            ...prev,
                                            [step.step_order]: e.target.files?.[0] ?? null,
                                          }))
                                        }
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      disabled={submittingStep === step.step_order || !stepFiles[step.step_order]}
                                      onClick={() => void handleSubmitPhotoStep(step.step_order)}
                                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer disabled:opacity-50"
                                    >
                                      {submittingStep === step.step_order ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Upload className="w-3.5 h-3.5" />
                                      )}
                                      <span>Submit Photo Proof</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}

                            {!isDone && !isWebStep && (
                              <AppBridgeCard
                                compact
                                title={`Complete Step ${step.step_order} on Android`}
                                description={
                                  capabilityMap[step.checkpoint_type]?.desc ??
                                  'This step uses mobile device sensors in the JuanDerQuest Android app.'
                                }
                                targetPath={`/quests/${quest.id}`}
                                capabilityLabel={capabilityMap[step.checkpoint_type]?.label ?? 'Android App'}
                              />
                            )}
                          </li>
                        );
                      })}
                    </ol>

                    {progress?.active_attempt && !completionState && (
                      <div className="pt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={completingQuest}
                          onClick={() => void handleCompleteQuest()}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#FFB703] hover:bg-[#F59E0B] px-5 py-2.5 text-xs font-black text-[#582F0E] shadow-xs cursor-pointer disabled:opacity-50"
                        >
                          {completingQuest ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                          <span>Finish &amp; Submit Quest</span>
                        </button>
                      </div>
                    )}
                  </section>
                )}

                {/* Target Checkpoint Interactive Mini-Map */}
                <div className="bg-white rounded-2xl p-6 sm:p-7 border border-[#E3DFD5] space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-[#582F0E] uppercase tracking-wider">
                        Checkpoint Map Preview
                      </h2>
                      <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                        Target location in {quest.locationName}. Tap the map to explore.
                      </p>
                    </div>
                    <Link
                      href={`/map?lat=${quest.gpsLat}&lng=${quest.gpsLng}&name=${encodeURIComponent(quest.title)}&quest=${quest.id}`}
                      className="inline-flex items-center gap-1 text-xs font-extrabold text-[#2D6A4F] hover:underline"
                    >
                      <span>Full Map</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                  <MiniMapPreview
                    lat={quest.gpsLat}
                    lng={quest.gpsLng}
                    name={quest.title}
                    municipality={quest.locationName}
                    questId={quest.id}
                    pinType="quest"
                    height="h-56"
                  />
                </div>
              </div>

              {/* Right Column: Play Eco-Quest / Mobile App Handoff Card (5 cols) */}
              <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
                <div className="bg-[#0D1B2A] text-white rounded-2xl p-6 sm:p-7 border border-white/20 shadow-xl space-y-6">
                  {/* Card Header */}
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center">
                        <Smartphone className="w-5 h-5 text-[#FFB703]" />
                      </div>
                      <div>
                        <span className="text-xs font-black text-amber-200 uppercase tracking-wider block">
                          Start {COPY.quest.singular}
                        </span>
                        <span className="text-[11px] text-gray-400 font-medium">Web &amp; Mobile Checkpoint Flow</span>
                      </div>
                    </div>
                  </div>

                  {/* Explanation */}
                  <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                    <div className="flex items-start gap-2.5 text-xs text-gray-200 leading-relaxed">
                      <ScanLine className="w-4 h-4 text-[#FFB703] shrink-0 mt-0.5" />
                      <span>
                        Accept this Eco-Quest on the web to review steps and complete knowledge tasks, or open the JuanDerQuest Android app on-site for AR 3D Viewfinder, QR scanning, and camera proof.
                      </span>
                    </div>
                  </div>

                  {/* Checkpoint Telemetry Specs */}
                  <div className="space-y-2.5 pt-1">
                    <span className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block">
                      Target Checkpoint Telemetry
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                        <span className="text-[10px] text-gray-400 block">Checkpoint Geofence</span>
                        <span className="font-bold text-emerald-400">Within {quest.radiusMeters}m radius</span>
                      </div>
                      <Link
                        href={`/map?lat=${quest.gpsLat}&lng=${quest.gpsLng}&name=${encodeURIComponent(quest.title)}&quest=${quest.id}`}
                        className="p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition group flex flex-col justify-center"
                      >
                        <span className="text-[10px] text-gray-400 flex items-center justify-between">
                          <span>Map Location</span>
                          <ExternalLink className="w-2.5 h-2.5 text-amber-300 opacity-60 group-hover:opacity-100" />
                        </span>
                        <span className="font-bold text-amber-300 text-[11px] truncate mt-0.5">
                          {quest.locationName}
                        </span>
                      </Link>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="space-y-3 pt-2">
                    <AppBridgeCard
                      compact
                      title="Open in Android App"
                      description="Scan this QR code or copy the link to continue GPS, QR, or AR steps on your phone."
                      targetPath={`/quests/${quest.id}`}
                      capabilityLabel="Mobile Quest Play"
                    />

                    <Link
                      href={`/navigate?name=${encodeURIComponent(quest.locationName)}&lat=${quest.gpsLat}&lng=${quest.gpsLng}&address=${encodeURIComponent(quest.locationName)}`}
                      className="btn-tactile w-full inline-flex items-center justify-center gap-2 text-xs font-bold text-gray-300 hover:text-white py-2 transition"
                    >
                      <NavIcon className="w-3.5 h-3.5 text-[#2D6A4F]" />
                      <span>Get Turn-by-Turn Route</span>
                    </Link>
                  </div>

                  {/* Real-Time Balance Sync Note */}
                  <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-[11px] text-emerald-200 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>Cross-Device Live Sync:</strong> Once verified, your earned points ({formatPoints(quest.rewardPoints, { signed: true })}) and badges sync automatically across web and mobile!
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </ErrorBoundary>
    </Navigation>
  );
}
