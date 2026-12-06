'use client';

import { useEffect, useState } from 'react';
import { useParams, notFound } from 'next/navigation';
import axios from 'axios';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { QuestBuilder } from '@/components/quest-builder/QuestBuilder';

interface EditableQuestRecord {
  spot_id?: string;
  destination_id?: string;
  location_name?: string;
  gps_lat?: number;
  gps_lng?: number;
  [key: string]: unknown;
}

interface SpotSummaryRecord {
  id?: string;
  name?: string;
  slug?: string;
  gps_lat?: number;
  gps_lng?: number;
  municipality?: string;
}

type LoadState =
  | { status: 'ready'; key: string; quest: EditableQuestRecord; spot: SpotSummaryRecord | null }
  | { status: 'missing'; key: string }
  | { status: 'error'; key: string; message: string };

export default function EditQuestPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { isReady } = useRequireAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState | null>(null);

  const requestKey = id ? `${id}:${attempt}` : null;

  useEffect(() => {
    if (!isReady || !id || !requestKey) return;
    let active = true;

    api
      .get<{ data?: EditableQuestRecord }>(`/quests/${encodeURIComponent(id)}/edit`)
      .then(async (questRes) => {
        const loadedQuest = questRes.data?.data;
        if (!loadedQuest) {
          if (active) setState({ status: 'missing', key: requestKey });
          return;
        }
        let loadedSpot: SpotSummaryRecord | null = null;
        if (loadedQuest.spot_id) {
          try {
            const spotRes = await api.get<{ data?: SpotSummaryRecord }>(
              `/spots/${encodeURIComponent(loadedQuest.spot_id)}`,
            );
            loadedSpot = spotRes.data?.data ?? null;
          } catch {
            // Destination metadata falls back to quest fields if spot lookup fails.
          }
        }
        if (active) {
          setState({ status: 'ready', key: requestKey, quest: loadedQuest, spot: loadedSpot });
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setState({ status: 'missing', key: requestKey });
          return;
        }
        setState({
          status: 'error',
          key: requestKey,
          message: 'Could not load this quest right now. Please try again.',
        });
      });

    return () => {
      active = false;
    };
  }, [isReady, id, requestKey]);

  const current = state && state.key === requestKey ? state : null;

  if (current?.status === 'missing') notFound();

  if (current?.status === 'error') {
    return (
      <main id="main-content" className="grid min-h-screen place-items-center bg-[#FAF9F5] p-6">
        <div role="alert" className="w-full max-w-md rounded-2xl border border-[#E3DFD5] bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-[#582F0E]">Could not open quest editor</h1>
          <p className="mt-2 text-sm text-[#514532]">{current.message}</p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="mt-4 min-h-11 rounded-xl bg-[#2D6A4F] px-5 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (!isReady || current?.status !== 'ready') {
    return (
      <main id="main-content" className="grid min-h-screen place-items-center bg-[#FAF9F5] p-6 text-sm text-[#514532]">
        Loading quest editor…
      </main>
    );
  }

  const { quest, spot } = current;

  return (
    <div className="min-h-screen bg-[#FAF9F5]">
      <QuestBuilder
        isNew={false}
        initialQuest={quest}
        destination={{
          id: spot?.id || quest.spot_id || quest.destination_id || 'dest_1',
          name: spot?.name || quest.location_name || 'Destination',
          slug: spot?.slug || 'destination',
          lat: spot?.gps_lat ?? quest.gps_lat ?? 16.03,
          lng: spot?.gps_lng ?? quest.gps_lng ?? 120.33,
          municipality: spot?.municipality,
        }}
      />
    </div>
  );
}
