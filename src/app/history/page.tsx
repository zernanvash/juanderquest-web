'use client';
import { categoryLabel } from '@/lib/category-label';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { api, normalizeSubmission, SubmissionModel } from '@/lib/api';
import { fetchWithCache } from '@/lib/cache';
import { useRequireAuth } from '@/lib/auth';
import { Navigation } from '@/components/Navigation';
import { Skeleton } from '@/components/Skeleton';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { History, CheckCircle2, XCircle, Clock, MapPin, Flag, Loader2 } from 'lucide-react';

interface EconomyReservation {
  id: string;
  quest_id: string;
  submission_id: string | null;
  status: string;
  appeal_until: string | null;
}

export default function HistoryPage() {
  const { isReady } = useRequireAuth();
  const [submissions, setSubmissions] = useState<SubmissionModel[]>([]);
  const [reservations, setReservations] = useState<EconomyReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appealingSubId, setAppealingSubId] = useState<string | null>(null);
  const [appealReason, setAppealReason] = useState('');
  const [appealBusy, setAppealBusy] = useState(false);
  const [appealError, setAppealError] = useState<string | null>(null);
  const [appealedIds, setAppealedIds] = useState<Record<string, boolean>>({});

  const fetchSubmissions = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const [{ data: rawSubmissions }, reservationsRes] = await Promise.all([
        fetchWithCache(
          'user_submissions',
          async () => {
            const res = await api.get('/submissions');
            if (!res.data?.success) throw new Error('Submissions unavailable');
            return (res.data.data as Parameters<typeof normalizeSubmission>[0][]).map(normalizeSubmission);
          },
          { ttlMs: 60_000, forceRefresh }
        ),
        api
          .get<{ success: boolean; data?: { items?: EconomyReservation[] } }>('/economy/me/reservations')
          .then((r) => (r.data?.success ? r.data.data?.items ?? [] : []))
          .catch(() => [] as EconomyReservation[]),
      ]);
      setSubmissions(rawSubmissions);
      setReservations(reservationsRes);
    } catch {
      setError('Could not reach the quest server.');
    } finally {
      setLoading(false);
    }
  }, []);

  const findReservationForSubmission = (sub: SubmissionModel): EconomyReservation | undefined =>
    reservations.find(
      (r) =>
        r.submission_id === sub.id ||
        (r.quest_id === sub.questId && (r.status === 'rejected' || r.status === 'appealed'))
    );

  const handleSubmitAppeal = async (subId: string, reservationId: string) => {
    const trimmed = appealReason.trim();
    if (trimmed.length < 10) {
      setAppealError('Please explain why this proof should be reviewed again (at least 10 characters).');
      return;
    }
    setAppealBusy(true);
    setAppealError(null);
    try {
      await api.post(`/economy/reservations/${encodeURIComponent(reservationId)}/appeal`, { reason: trimmed });
      setAppealedIds((prev) => ({ ...prev, [subId]: true }));
      setAppealingSubId(null);
      setAppealReason('');
      await fetchSubmissions(true);
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string } } } };
      setAppealError(apiErr?.response?.data?.error?.message || 'Could not submit appeal right now.');
    } finally {
      setAppealBusy(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, [fetchSubmissions]);

  if (!isReady) return null;

  return (
    <Navigation>
      <ErrorBoundary fallbackTitle="Unable to display Submission History">
        <div className="space-y-6 w-full max-w-5xl 2xl:max-w-6xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-[var(--color-brand-brown)]">Submissions &amp; Proof History</h1>
              <p className="text-xs text-[var(--color-text-secondary)]">Track the status of your quest proofs.</p>
            </div>
            <button
              onClick={() => fetchSubmissions(true)}
              className="theme-btn-primary"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading submissions">
              <Skeleton className="w-full h-28 rounded-2xl" />
              <Skeleton className="w-full h-28 rounded-2xl" />
              <Skeleton className="w-full h-28 rounded-2xl" />
            </div>
          ) : error ? (
            <div className="theme-card p-8 border-red-200 text-center text-xs text-[#BC4749] space-y-4 shadow-xs">
              <p className="font-bold">{error}</p>
              <button
                onClick={() => fetchSubmissions(true)}
                className="theme-btn-primary"
              >
                Retry
              </button>
            </div>
          ) : submissions.length === 0 ? (
            <div className="theme-card p-8 text-center text-xs text-[var(--color-text-muted)] shadow-xs">
              No proof submissions found. Complete a quest to earn reward points.
            </div>
          ) : (
          <div className="space-y-4">
            {submissions.map((sub) => {
              const isApproved = sub.status === 'approved';
              const isRejected = sub.status === 'rejected';

              return (
                <div
                  key={sub.id}
                  className="theme-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[var(--color-text-muted)]" title={sub.id}>Ref {sub.id.slice(-6).toUpperCase()}</span>
                      <span
                        className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                          isApproved
                            ? 'bg-emerald-100 text-[var(--color-brand-primary)]'
                            : isRejected
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-[var(--color-brand-accent-dark)]'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[var(--color-brand-brown)]">
                      {sub.questTitle}
                    </h3>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-secondary)]">
                      <Link
                        href={`/map?lat=${sub.capturedLat}&lng=${sub.capturedLng}&name=${encodeURIComponent(sub.questTitle)}`}
                        className="flex items-center gap-1 font-bold text-[var(--color-brand-primary)] hover:underline"
                        title="View verified checkpoint in map"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>On-Site Checkpoint</span>
                      </Link>
                      <span>•</span>
                      <span>{categoryLabel(sub.category)}</span>
                      {/* Points are only earned once a submission is approved. */}
                      {isApproved && sub.rewardPoints > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-[var(--color-brand-accent-dark)] font-bold">+{sub.rewardPoints} points</span>
                        </>
                      )}
                    </div>

                    {sub.rejectionReason && (
                      <div className="text-xs text-red-600 font-medium">Reason: {sub.rejectionReason}</div>
                    )}

                    {isRejected && (() => {
                      const reservation = findReservationForSubmission(sub);
                      const alreadyAppealed = appealedIds[sub.id] || reservation?.status === 'appealed';
                      const appealOpen =
                        Boolean(reservation) &&
                        !alreadyAppealed &&
                        (!reservation?.appeal_until || new Date(reservation.appeal_until).getTime() > Date.now());

                      if (alreadyAppealed) {
                        return (
                          <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-bold text-amber-900">
                            <Flag className="w-3.5 h-3.5" />
                            <span>Appeal submitted — awaiting re-review</span>
                          </div>
                        );
                      }

                      if (!appealOpen || !reservation) return null;

                      return appealingSubId === sub.id ? (
                        <div className="mt-2 space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3 max-w-lg">
                          <label className="block text-xs font-bold text-[var(--color-brand-brown)]">
                            Appeal rejection
                            <textarea
                              rows={3}
                              maxLength={2000}
                              value={appealReason}
                              onChange={(e) => setAppealReason(e.target.value)}
                              placeholder="Explain why your proof meets the quest requirements (min. 10 characters)…"
                              className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white p-2 text-xs text-stone-800 focus:border-[var(--color-brand-primary)] focus:outline-none"
                            />
                          </label>
                          {appealError && (
                            <p role="alert" className="text-xs font-semibold text-red-700">
                              {appealError}
                            </p>
                          )}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={appealBusy}
                              onClick={() => void handleSubmitAppeal(sub.id, reservation.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand-primary)] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                            >
                              {appealBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              <span>Submit appeal</span>
                            </button>
                            <button
                              type="button"
                              disabled={appealBusy}
                              onClick={() => {
                                setAppealingSubId(null);
                                setAppealReason('');
                                setAppealError(null);
                              }}
                              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setAppealingSubId(sub.id);
                            setAppealReason('');
                            setAppealError(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-800 hover:bg-red-100 transition cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>Appeal rejection</span>
                        </button>
                      );
                    })()}
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <div className="text-xs text-[var(--color-text-muted)] flex items-center gap-1 justify-end">
                      <Clock className="w-3 h-3" />
                      {new Date(sub.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    {sub.reviewedAt && (
                      <div className="text-[10px] text-[var(--color-text-muted)]/70">
                        reviewed {new Date(sub.reviewedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      </ErrorBoundary>
    </Navigation>
  );
}
