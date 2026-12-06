'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Download, Smartphone } from 'lucide-react';
import { generateQrSvgPath } from '@/lib/qr-svg';

export interface AppBridgeCardProps {
  title: string;
  description: string;
  /** Internal path such as `/quests/q-1/ar` or `/navigate?to=16.0,120.3` */
  targetPath: string;
  /** Short badge naming the mobile hardware capability, e.g. "AR Camera" or "Live GPS" */
  capabilityLabel?: string;
  compact?: boolean;
}

const CANONICAL_SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL || 'https://juanderquest.app';

export function buildAppBridgeUrl(targetPath: string): string {
  const normalized = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  return `${CANONICAL_SITE_ORIGIN.replace(/\/$/, '')}${normalized}`;
}

export function AppBridgeCard({
  title,
  description,
  targetPath,
  capabilityLabel = 'Android App',
  compact = false,
}: AppBridgeCardProps) {
  const [copied, setCopied] = useState(false);
  const deepLinkUrl = useMemo(() => buildAppBridgeUrl(targetPath), [targetPath]);
  const qr = useMemo(() => generateQrSvgPath(deepLinkUrl, 6, 3), [deepLinkUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(deepLinkUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard may be unavailable in insecure contexts.
    }
  };

  return (
    <section
      aria-label={`Continue in JuanDerQuest app: ${title}`}
      className={`rounded-2xl border-2 border-[#582F0E]/25 bg-[#F7EBE1] text-[#2C221E] shadow-xs ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div
          className="shrink-0 rounded-xl border border-[#582F0E]/20 bg-white p-2 shadow-2xs"
          aria-hidden="true"
        >
          <svg
            viewBox={qr.viewBox}
            className={compact ? 'h-24 w-24' : 'h-28 w-28'}
            role="img"
            aria-label={`QR code for ${deepLinkUrl}`}
          >
            <rect width="100%" height="100%" fill="#FFFFFF" />
            <path d={qr.path} fill="#0D1B2A" />
          </svg>
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#2D6A4F]/12 px-2.5 py-0.5 text-[11px] font-extrabold text-[#2D6A4F] uppercase tracking-wider">
            <Smartphone className="h-3.5 w-3.5" />
            <span>{capabilityLabel}</span>
          </div>

          <h3 className="text-base font-black text-[#582F0E] leading-snug">{title}</h3>
          <p className="text-xs text-[#514532] leading-relaxed">{description}</p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              href="/download"
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-[#2D6A4F] px-3.5 py-2 text-xs font-extrabold text-white hover:bg-[#1B4332] transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Get Android App</span>
            </Link>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-[#582F0E]/25 bg-white px-3 py-2 text-xs font-bold text-[#582F0E] hover:bg-[#FAF9F5] transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#2D6A4F]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Link copied' : 'Copy link'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
