'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export type SavedKind = 'spots' | 'quests';

export interface SavedLibrarySnapshot {
  spots: string[];
  quests: string[];
}

const STORAGE_KEY = 'jdq_saved_library_v1';
const CHANGE_EVENT = 'jdq:saved-library-change';
const EMPTY_LIBRARY: SavedLibrarySnapshot = { spots: [], quests: [] };

export function normalizeSavedLibrary(value: unknown): SavedLibrarySnapshot {
  if (!value || typeof value !== 'object') return EMPTY_LIBRARY;
  const candidate = value as Partial<SavedLibrarySnapshot>;
  return {
    spots: Array.isArray(candidate.spots) ? candidate.spots.filter((id): id is string => typeof id === 'string') : [],
    quests: Array.isArray(candidate.quests) ? candidate.quests.filter((id): id is string => typeof id === 'string') : [],
  };
}

export function readSavedLibrary(): SavedLibrarySnapshot {
  if (typeof window === 'undefined') return EMPTY_LIBRARY;
  try {
    return normalizeSavedLibrary(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null'));
  } catch {
    return EMPTY_LIBRARY;
  }
}

function writeSavedLibrary(next: SavedLibrarySnapshot) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
}

export function toggleSavedSnapshot(current: SavedLibrarySnapshot, kind: SavedKind, id: string): SavedLibrarySnapshot {
  const ids = new Set(current[kind]);
  if (ids.has(id)) ids.delete(id);
  else ids.add(id);
  return { ...current, [kind]: [...ids] };
}

export async function syncSpotSaveToServer(spotId: string, saved: boolean): Promise<boolean> {
  const encoded = encodeURIComponent(spotId);
  if (saved) {
    const res = await api.put(`/spots/${encoded}/save`, {});
    return Boolean(res.data?.data?.saved ?? true);
  }
  const res = await api.delete(`/spots/${encoded}/save`);
  return Boolean(res.data?.data?.saved ?? false);
}

export async function fetchServerSavedSpotIds(signal?: AbortSignal): Promise<string[]> {
  const res = await api.get('/spots', { params: { limit: 200 }, signal });
  const rows = Array.isArray(res.data?.data) ? res.data.data : [];
  return rows
    .filter((row: { id?: unknown; saved?: unknown }) => Boolean(row?.saved) && typeof row?.id === 'string')
    .map((row: { id: string }) => row.id);
}

export function useSavedLibrary() {
  let userId: string | null = null;
  try {
    userId = useAuth()?.user?.id ?? null;
  } catch {
    userId = null;
  }
  const [library, setLibrary] = useState<SavedLibrarySnapshot>(EMPTY_LIBRARY);
  const [syncedWithServer, setSyncedWithServer] = useState(false);
  const syncedUserRef = useRef<string | null>(null);

  useEffect(() => {
    const sync = () => setLibrary(readSavedLibrary());
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener(CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(CHANGE_EVENT, sync);
    };
  }, []);

  // Plan 129 WP-3: merge local & server bookmarks on sign-in and keep them synced.
  useEffect(() => {
    if (!userId) {
      syncedUserRef.current = null;
      setSyncedWithServer(false);
      return;
    }
    if (syncedUserRef.current === userId) return;
    syncedUserRef.current = userId;
    const controller = new AbortController();

    void fetchServerSavedSpotIds(controller.signal)
      .then((serverIds) => {
        if (controller.signal.aborted) return;
        const local = readSavedLibrary();
        const serverSet = new Set(serverIds);
        const localOnly = local.spots.filter((id) => !serverSet.has(id));
        const mergedSpots = Array.from(new Set([...serverIds, ...local.spots]));
        const next: SavedLibrarySnapshot = { ...local, spots: mergedSpots };
        writeSavedLibrary(next);
        setLibrary(next);
        setSyncedWithServer(true);
        for (const spotId of localOnly) {
          void syncSpotSaveToServer(spotId, true).catch(() => {});
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setSyncedWithServer(false);
      });

    return () => controller.abort();
  }, [userId]);

  const toggle = useCallback(
    (kind: SavedKind, id: string) => {
      const current = readSavedLibrary();
      const next = toggleSavedSnapshot(current, kind, id);
      const isNowSaved = next[kind].includes(id);
      writeSavedLibrary(next);
      if (kind === 'spots' && userId) {
        void syncSpotSaveToServer(id, isNowSaved).catch(() => {});
      }
      return isNowSaved;
    },
    [userId],
  );

  const isSaved = useCallback((kind: SavedKind, id: string) => library[kind].includes(id), [library]);

  return useMemo(
    () => ({ library, toggle, isSaved, syncedWithServer }),
    [library, toggle, isSaved, syncedWithServer],
  );
}
