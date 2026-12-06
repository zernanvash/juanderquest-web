'use client';

import { useEffect, useState } from 'react';
import { useParams, notFound } from 'next/navigation';
import axios from 'axios';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { QuestBuilder } from '@/components/quest-builder/QuestBuilder';

interface SpotForQuest {
  id: string;
  name: string;
  slug: string;
  gps_lat: number;
  gps_lng: number;
  municipality?: string;
}

type LoadState =
  | { status: 'ready'; key: string; spot: SpotForQuest }
  | { status: 'missing'; key: string }
  | { status: 'error'; key: string; message: string };

export default function NewQuestPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const { isReady } = useRequireAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LoadState | null>(null);

  const requestKey = slug ? `${slug}:${attempt}` : null;

  useEffect(() => {
    if (!isReady || !slug || !requestKey) return;
    let active = true;

    api
      .get<{ data?: SpotForQuest }>(`/spots/${encodeURIComponent(slug)}`)
      .then((res) => {
        const data = res.data?.data;
        if (!data) {
          if (active) setState({ status: 'missing', key: requestKey });
          return;
        }
        if (active) setState({ status: 'ready', key: requestKey, spot: data });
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
          message: 'Could not load this destination right now. Please try again.',
        });
      });

    return () => {
      active = false;
    };
  }, [isReady, slug, requestKey]);

  const current = state && state.key === requestKey ? state : null;

  if (current?.status === 'missing') notFound();

  if (current?.status === 'error') {
    return (
      <main id="main-content" className="grid min-h-screen place-items-center bg-[#FAF9F5] p-6">
        <div role="alert" className="w-full max-w-md rounded-2xl border border-[#E3DFD5] bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-[#582F0E]">Could not open quest builder</h1>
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
        Loading quest builder…
      </main>
    );
  }

  const { spot } = current;

  return (
    <div className="min-h-screen bg-[#FAF9F5]">
      <QuestBuilder
        isNew={true}
        destination={{
          id: spot.id,
          name: spot.name,
          slug: spot.slug,
          lat: spot.gps_lat,
          lng: spot.gps_lng,
          municipality: spot.municipality,
        }}
      />
    </div>
  );
}
