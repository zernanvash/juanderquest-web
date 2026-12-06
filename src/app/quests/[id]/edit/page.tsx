'use client';

import { useEffect, useState } from 'react';
import { useParams, notFound } from 'next/navigation';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/auth';
import { QuestBuilder } from '@/components/quest-builder/QuestBuilder';

export default function EditQuestPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { isReady } = useRequireAuth();

  const [quest, setQuest] = useState<any>(null);
  const [spot, setSpot] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!isReady || !id) return;
    let active = true;
    setLoading(true);
    setMissing(false);

    api
      .get(`/quests/${encodeURIComponent(id)}/edit`)
      .then(async (questRes) => {
        const loadedQuest = questRes.data?.data;
        if (!loadedQuest) {
          if (active) setMissing(true);
          return;
        }
        let loadedSpot: any = null;
        if (loadedQuest.spot_id) {
          try {
            const spotRes = await api.get(`/spots/${encodeURIComponent(loadedQuest.spot_id)}`);
            loadedSpot = spotRes.data?.data ?? null;
          } catch {
            // Destination metadata falls back to quest fields if spot lookup fails.
          }
        }
        if (active) {
          setQuest(loadedQuest);
          setSpot(loadedSpot);
        }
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

  if (!isReady || loading || !quest) {
    return (
      <main id="main-content" className="grid min-h-screen place-items-center bg-[#FAF9F5] p-6 text-sm text-[#514532]">
        Loading quest editor…
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F5]">
      <QuestBuilder
        isNew={false}
        initialQuest={quest}
        destination={{
          id: spot?.id || quest.spot_id || quest.destination_id || 'dest_1',
          name: spot?.name || quest.location_name || 'Destination',
          slug: spot?.slug || 'destination',
          lat: spot?.gps_lat || quest.gps_lat || 16.03,
          lng: spot?.gps_lng || quest.gps_lng || 120.33,
          municipality: spot?.municipality,
        }}
      />
    </div>
  );
}
