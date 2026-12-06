'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Download, X } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';

const BANNER_DISMISSED_KEY = 'jdq_mobile_banner_dismissed_v1';
const VERSION_CACHE_KEY = 'jdq_app_version_cache_v1';

export const MobileGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isDismissed, setIsDismissed] = useState(true);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [versionName, setVersionName] = useState<string | null>(null);

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem(BANNER_DISMISSED_KEY);
      if (!dismissed) {
        setIsDismissed(false);
      }
    } catch {
      setIsDismissed(false);
    }

    const ua = navigator.userAgent || '';
    const android = /Android/i.test(ua);
    const ios = /iPhone|iPad|iPod/i.test(ua);
    setIsAndroid(android);
    setIsIOS(ios);

    if (!android && !ios) return;

    try {
      const cached = sessionStorage.getItem(VERSION_CACHE_KEY);
      if (cached) {
        setVersionName(cached);
        return;
      }
    } catch {
      // ignore storage errors
    }

    fetch(`${API_BASE_URL}/app/version`)
      .then((res) => res.json())
      .then((res) => {
        if (res?.success && res?.data?.versionName) {
          const clean = `v${String(res.data.versionName).replace(/^v/i, '')}`;
          setVersionName(clean);
          try {
            sessionStorage.setItem(VERSION_CACHE_KEY, clean);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleDismiss = useCallback(() => {
    setIsDismissed(true);
    try {
      localStorage.setItem(BANNER_DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const pathname = usePathname();
  const showBanner = !isDismissed && (isAndroid || isIOS) && pathname !== '/download';

  return (
    <>
      {showBanner && (
        <aside
          role="region"
          aria-label="JuanDerQuest mobile app notice"
          className="relative z-30 bg-[#2D6A4F] text-white px-3 sm:px-4 py-2 text-xs flex items-center justify-between gap-2 shadow-xs border-b border-[#1B4332]"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-7 h-7 rounded-lg bg-white/15 p-1 shrink-0 flex items-center justify-center">
              <Image
                src="/logo.png"
                alt="JuanDerQuest"
                width={20}
                height={20}
                className="w-5 h-5 object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-white text-xs truncate">
                  JuanDerQuest App
                </span>
                {versionName && (
                  <span className="bg-[#FFB703] text-[#582F0E] text-[11px] font-black px-1.5 py-0.5 rounded-full shrink-0 leading-none">
                    {versionName}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#D8F3DC] truncate">
                {isAndroid
                  ? 'Use the Android app for AR & live GPS navigation'
                  : 'Full web app active · iOS app coming later'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isAndroid ? (
              <a
                href="/download"
                className="inline-flex items-center gap-1 bg-[#FFB703] hover:bg-[#F59E0B] text-[#582F0E] font-black text-xs px-2.5 py-1.5 rounded-lg shadow-2xs transition active:scale-95 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Get App</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss app banner"
              className="p-1.5 rounded-md text-[#D8F3DC] hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      {children}
    </>
  );
};
