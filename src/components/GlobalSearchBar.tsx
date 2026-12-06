'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X, MapPin, Users, Zap, Compass, Loader2 } from 'lucide-react';
import { useSearchPreview } from '@/lib/use-search-preview';
import { normalizeSearchQuery } from '@/lib/search';

export function GlobalSearchBar({ className = '' }: { className?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { flatItems, loading, error } = useSearchPreview(query, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeSearchQuery(query);
    setIsOpen(false);
    router.push(cleaned ? `/search?q=${encodeURIComponent(cleaned)}` : '/search');
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <form role="search" aria-label="Search JuanDerQuest" onSubmit={handleSubmit} className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-text-muted)]"
        />
        <input
          type="search"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          placeholder="Search spots, quests, people…"
          aria-label="Search spots, quests, and people"
          className="w-full h-9 rounded-full border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] pl-9 pr-8 text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-border-focus)] focus-visible:bg-white transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </form>

      {isOpen && query.trim().length >= 2 && (
        <div
          role="region"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-2xl border border-[var(--color-border-default)] bg-white shadow-2xl overflow-hidden overscroll-contain"
        >
          <div className="max-h-80 overflow-y-auto p-1.5 divide-y divide-[var(--color-border-subtle)]">
            {loading && (
              <div className="flex items-center gap-2 px-3 py-3 text-xs text-[var(--color-text-muted)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--color-brand-primary)]" />
                <span>Searching…</span>
              </div>
            )}

            {!loading && error && (
              <p className="px-3 py-3 text-xs text-[var(--color-text-muted)]">{error}</p>
            )}

            {!loading && !error && flatItems.length === 0 && (
              <p className="px-3 py-3 text-xs text-[var(--color-text-muted)]">
                No quick matches yet. Press Enter to view all results.
              </p>
            )}

            {!loading &&
              flatItems.slice(0, 8).map((entry) => {
                const key = `${entry.groupType}-${entry.item.id}`;
                const title =
                  entry.groupType === 'places'
                    ? entry.item.name
                    : entry.groupType === 'people'
                    ? entry.item.display_name
                    : entry.groupType === 'quests'
                    ? entry.item.title
                    : entry.item.name;
                const subtitle =
                  entry.groupType === 'places'
                    ? entry.item.municipality
                    : entry.groupType === 'people'
                    ? entry.item.handle
                      ? `@${entry.item.handle.replace(/^@/, '')}`
                      : entry.item.bio || 'Traveler'
                    : entry.groupType === 'quests'
                    ? entry.item.location_name
                    : entry.item.subtitle;
                return (
                  <Link
                    key={key}
                    href={entry.href}
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--color-bg-subtle)] transition-colors"
                  >
                    <span className="w-7 h-7 rounded-lg bg-[var(--color-bg-subtle)] text-[var(--color-brand-primary)] flex items-center justify-center shrink-0">
                      {entry.groupType === 'places' && <MapPin className="h-3.5 w-3.5" />}
                      {entry.groupType === 'people' && <Users className="h-3.5 w-3.5" />}
                      {entry.groupType === 'quests' && <Zap className="h-3.5 w-3.5" />}
                      {entry.groupType === 'areas' && <Compass className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[var(--color-text-primary)] truncate">{title}</p>
                      {subtitle && (
                        <p className="text-[11px] text-[var(--color-text-muted)] truncate">{subtitle}</p>
                      )}
                    </div>
                  </Link>
                );
              })}
          </div>

          <div className="border-t border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]/60 px-3 py-2">
            <Link
              href={`/search?q=${encodeURIComponent(normalizeSearchQuery(query))}`}
              onClick={() => setIsOpen(false)}
              className="text-xs font-bold text-[var(--color-brand-primary)] hover:underline"
            >
              See all results for &ldquo;{query.trim()}&rdquo; →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
