'use client';

import { useEffect, useState } from 'react';
import { useParams, notFound } from 'next/navigation';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { QuestBuilder } from '@/components/quest-builder/QuestBuilder';

export default function NewQuestPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const { isReady } = useRequireAuth();

  const [spot, setSpot] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!isReady || !slug) return;
    let active = true;
    setLoading(true);
    setMissing(false);

    api
      .get(`/spots/${encodeURIComponent(slug)}`)
      .then((res) => {
        const data = res.data?.data;
        if (!data) {
          if (active) setMissing(true);
          return;
        }
        if (active) setSpot(data);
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
  }, [isReady, slug]);

  if (missing) notFound();

  if (!isReady || loading || !spot) {
    return (
      <main id="main-content" className="grid min-h-screen place-items-center bg-[#FAF9F5] p-6 text-sm text-[#514532]">
        Loading quest builder…
      </main>
    );
  }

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
