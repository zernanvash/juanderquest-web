'use client';

import { useEffect, useState } from 'react';
import { useParams, notFound } from 'next/navigation';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { QrSheet, QrSheetData } from '@/components/quest-builder/QrSheet';

export default function QrSheetPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { isReady } = useRequireAuth();

  const [sheetData, setSheetData] = useState<QrSheetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!isReady || !id) return;
    let active = true;
    setLoading(true);
    setMissing(false);

    api
      .get(`/quests/${encodeURIComponent(id)}/qr-sheet`)
      .then((res) => {
        const data = res.data?.data as QrSheetData | undefined;
        if (!data) {
          if (active) setMissing(true);
          return;
        }
        if (active) setSheetData(data);
      })
      .catch(() => {
        if (active) setMissing(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isReady, id]);

  if (missing) notFound();

  if (!isReady || loading || !sheetData) {
    return (
      <main id="main-content" className="grid min-h-screen place-items-center bg-[#FAF9F5] p-6 text-sm text-[#514532]">
        Loading printable QR sheet…
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F5]">
      <QrSheet data={sheetData} />
    </div>
  );
}
