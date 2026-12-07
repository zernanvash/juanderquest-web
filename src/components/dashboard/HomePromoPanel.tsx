'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Megaphone, X } from 'lucide-react';
import { api } from '@/lib/api';

export interface AppPromoPanel {
  campaign_id: string;
  title: string;
  body: string;
  cta_label: string;
  url: string;
  until: string | null;
}

const DISMISS_PREFIX = 'jdq_dismissed_promo_';

export function HomePromoPanel() {
  const [promo, setPromo] = useState<AppPromoPanel | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/app/version', { timeout: 5000 })
      .then((res) => {
        if (!active) return;
        const panel = res.data?.data?.promo_panel as AppPromoPanel | null | undefined;
        if (!panel || !panel.campaign_id || !panel.title) return;
        try {
          if (window.localStorage.getItem(`${DISMISS_PREFIX}${panel.campaign_id}`) === '1') {
            return;
          }
        } catch {}
        setPromo(panel);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!promo || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(`${DISMISS_PREFIX}${promo.campaign_id}`, '1');
    } catch {}
  };

  return (
    <section
      aria-label="Community announcement"
      data-testid="home-promo-panel"
      className="relative rounded-2xl border border-amber-300/80 bg-gradient-to-r from-[#FFF8E1] via-amber-50 to-[#FAF9F5] p-4 sm:p-5 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-7">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-400/25 border border-amber-400/40 flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4 text-[#582F0E]" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-sm font-black text-[#582F0E]">{promo.title}</h2>
            {promo.body && <p className="text-xs text-[#514532] leading-relaxed">{promo.body}</p>}
          </div>
        </div>
        <a
          href={promo.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 shrink-0 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] px-4 py-2 text-xs font-bold text-white transition"
        >
          <span>{promo.cta_label || 'Open Form'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss announcement"
        className="absolute top-3 right-3 p-1.5 rounded-lg text-[#582F0E]/70 hover:text-[#582F0E] hover:bg-amber-200/40 transition cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </section>
  );
}
