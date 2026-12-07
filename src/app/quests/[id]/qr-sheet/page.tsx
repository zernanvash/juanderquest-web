'use client';

import { useEffect, useState } from 'react';
import { useParams, notFound } from 'next/navigation';
import axios from 'axios';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { QrSheet, QrSheetData } from '@/components/quest-builder/QrSheet';

type LoadState =
  | { status: 'ready'; key: string; data: QrSheetData }
  | { status: 'missing'; key: string }
  | { status: 'error'; key: string; message: string };

export default function QrSheetPage() {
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
      .get<{ data?: QrSheetData }>(`/quests/${encodeURIComponent(id)}/qr-sheet`)
      .then((res) => {
        const data = res.data?.data;
        if (!data) {
          if (active) setState({ status: 'missing', key: requestKey });
          return;
        }
        if (active) setState({ status: 'ready', key: requestKey, data });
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
          message: 'Could not load this QR sheet right now. Please try again.',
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
          <h1 className="text-lg font-bold text-[#582F0E]">Could not open QR sheet</h1>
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
        Loading printable QR sheet…
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F5] print:min-h-0 print:bg-white">
      <QrSheet data={current.data} />
    </div>
  );
}
