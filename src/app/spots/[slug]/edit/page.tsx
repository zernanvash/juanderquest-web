'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2, MapPin, Save } from 'lucide-react';
import { Navigation } from '@/components/Navigation';
import { MiniMapPreview } from '@/components/MiniMapPreview';
import { api, normalizeSpot, updateSpotDetails, type SpotModel } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { metersBetween } from '@/lib/exif-gps';
import { SPOT_POSTING_CATEGORIES } from '@/lib/spot-posting';
import { appRoutes } from '@/lib/routes';

export const RELOCATION_INSTANT_MAX_M = 200;

export default function EditSpotPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === 'string' ? params.slug : '';
  const { user, isLoading: authLoading } = useAuth();

  const [spot, setSpot] = useState<SpotModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('nature_outdoors');
  const [municipality, setMunicipality] = useState('');
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveResult, setSaveResult] = useState<{ message: string; relocationPending: boolean } | null>(null);

  useEffect(() => {
    if (!slug) return;
    let mounted = true;
    setLoading(true);
    setLoadError('');
    api
      .get(`/spots/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!mounted) return;
        const raw = res.data?.data;
        if (!raw) {
          setLoadError('Destination not found.');
          return;
        }
        const normalized = normalizeSpot(raw);
        setSpot(normalized);
        setName(normalized.name);
        setDescription(normalized.description || '');
        setCategory(normalized.category || 'nature_outdoors');
        setMunicipality(normalized.municipality || '');
        setAddress(normalized.address || '');
        setPin({ lat: normalized.gpsLat, lng: normalized.gpsLng });
      })
      .catch(() => {
        if (mounted) setLoadError('Could not load destination details.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [slug]);

  const moveDistanceM =
    spot && pin ? Math.round(metersBetween({ lat: spot.gpsLat, lng: spot.gpsLng }, pin)) : 0;
  const exceedsInstantRelocation = moveDistanceM > RELOCATION_INSTANT_MAX_M;
  const isAuthor = Boolean(user?.id && spot?.createdBy && user.id === spot.createdBy);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spot || !pin || saving) return;
    setSaving(true);
    setSaveError('');
    setSaveResult(null);
    try {
      const payload: Parameters<typeof updateSpotDetails>[1] = {
        name: name.trim(),
        description: description.trim(),
        category,
        municipality: municipality.trim(),
        address: address.trim(),
      };
      if (moveDistanceM > 0) {
        payload.gps_lat = Number(pin.lat.toFixed(6));
        payload.gps_lng = Number(pin.lng.toFixed(6));
      }
      const res = await updateSpotDetails(spot.id, payload);
      const relocationPending = Boolean(res?.meta?.relocation_pending || exceedsInstantRelocation);
      if (res?.data) {
        setSpot(normalizeSpot(res.data));
      }
      setSaveResult({
        relocationPending,
        message: relocationPending
          ? `Changes saved. Pin move (${moveDistanceM} m, over ${RELOCATION_INSTANT_MAX_M} m) was submitted for moderator review.`
          : moveDistanceM > 0
            ? `Changes saved and pin relocated immediately (${moveDistanceM} m ≤ ${RELOCATION_INSTANT_MAX_M} m).`
            : 'Destination changes saved.',
      });
    } catch (err: any) {
      setSaveError(err?.response?.data?.error?.message || 'Could not save destination changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Navigation>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={spot ? appRoutes.spot(spot.slug || spot.id) : '/explore'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DFD5] bg-white px-3 py-2 text-xs font-bold text-[#582F0E] hover:bg-[#FAF9F5]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to destination</span>
          </Link>
          <span className="text-xs font-black uppercase tracking-wider text-[#2D6A4F]">Author Edit</span>
        </div>

        {loading || authLoading ? (
          <div className="flex items-center justify-center gap-2 rounded-3xl border border-[#E3DFD5] bg-white p-10 text-xs font-bold text-[var(--color-text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin text-[#2D6A4F]" />
            <span>Loading destination…</span>
          </div>
        ) : loadError || !spot ? (
          <div className="rounded-3xl border border-red-200 bg-white p-8 text-center space-y-3">
            <p className="text-sm font-bold text-red-700">{loadError || 'Destination not found.'}</p>
            <Link href="/explore" className="text-xs font-bold text-[#2D6A4F] hover:underline">
              Return to Explore
            </Link>
          </div>
        ) : !isAuthor ? (
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 space-y-2">
            <p className="text-sm font-bold text-amber-900">Only the author of this destination can edit it.</p>
            <Link href={appRoutes.spot(spot.slug || spot.id)} className="text-xs font-bold text-[#2D6A4F] hover:underline">
              View destination page →
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 rounded-3xl border border-[#E3DFD5] bg-white p-5 sm:p-6 shadow-xs">
            <div>
              <h1 className="text-lg font-black text-[#582F0E]">Edit {spot.name}</h1>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                Text updates apply immediately. Pin moves up to {RELOCATION_INSTANT_MAX_M} m update instantly; larger moves go to moderator review.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-bold text-[#582F0E] sm:col-span-2">
                Destination name
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={200}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E3DFD5] bg-[#FAF9F5] px-3 py-2 text-sm font-normal outline-none focus:border-[#2D6A4F]"
                />
              </label>

              <label className="block text-xs font-bold text-[#582F0E]">
                Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E3DFD5] bg-[#FAF9F5] px-3 py-2 text-sm font-normal outline-none focus:border-[#2D6A4F]"
                >
                  {SPOT_POSTING_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-bold text-[#582F0E]">
                Municipality / city
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E3DFD5] bg-[#FAF9F5] px-3 py-2 text-sm font-normal outline-none focus:border-[#2D6A4F]"
                />
              </label>

              <label className="block text-xs font-bold text-[#582F0E] sm:col-span-2">
                Address / landmark
                <input
                  type="text"
                  maxLength={300}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E3DFD5] bg-[#FAF9F5] px-3 py-2 text-sm font-normal outline-none focus:border-[#2D6A4F]"
                />
              </label>

              <label className="block text-xs font-bold text-[#582F0E] sm:col-span-2">
                Description
                <textarea
                  required
                  rows={4}
                  minLength={20}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E3DFD5] bg-[#FAF9F5] px-3 py-2 text-sm font-normal outline-none focus:border-[#2D6A4F]"
                />
              </label>
            </div>

            {pin && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#582F0E]">
                    <MapPin className="h-3.5 w-3.5 text-[#2D6A4F]" />
                    Pin location ({pin.lat.toFixed(5)}, {pin.lng.toFixed(5)})
                  </span>
                  {moveDistanceM > 0 && (
                    <button
                      type="button"
                      onClick={() => setPin({ lat: spot.gpsLat, lng: spot.gpsLng })}
                      className="text-xs font-bold text-[#2D6A4F] hover:underline cursor-pointer"
                    >
                      Reset pin
                    </button>
                  )}
                </div>

                <MiniMapPreview
                  lat={pin.lat}
                  lng={pin.lng}
                  zoom={16}
                  interactive
                  reticleMode
                  satelliteToggle
                  height="h-56"
                  hideBadge
                  onLocationChange={(lat, lng) => setPin({ lat, lng })}
                />

                {moveDistanceM > 0 && (
                  <div
                    role="status"
                    data-testid="relocation-distance-notice"
                    className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-bold ${
                      exceedsInstantRelocation
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-emerald-200 bg-emerald-50 text-[#1B4332]'
                    }`}
                  >
                    {exceedsInstantRelocation ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D6A4F] mt-0.5" />
                    )}
                    <span>
                      {exceedsInstantRelocation
                        ? `Pin moved ${moveDistanceM} m (> ${RELOCATION_INSTANT_MAX_M} m) — text edits save immediately, while the pin relocation will be sent for moderator review.`
                        : `Pin moved ${moveDistanceM} m (≤ ${RELOCATION_INSTANT_MAX_M} m) — pin relocation applies immediately.`}
                    </span>
                  </div>
                )}
              </div>
            )}

            {saveError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">
                {saveError}
              </p>
            )}

            {saveResult && (
              <div
                role="status"
                data-testid="edit-save-result"
                className={`rounded-xl border p-3 text-xs font-bold ${
                  saveResult.relocationPending
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-emerald-200 bg-emerald-50 text-[#1B4332]'
                }`}
              >
                {saveResult.message}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E8E5DE]">
              <Link
                href={appRoutes.spot(spot.slug || spot.id)}
                className="rounded-xl border border-[#E3DFD5] px-4 py-2.5 text-xs font-bold text-[#582F0E] hover:bg-[#FAF9F5]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] px-5 py-2.5 text-xs font-black text-white transition cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>{saving ? 'Saving…' : 'Save changes'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </Navigation>
  );
}
