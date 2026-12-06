'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { AppBridgeCard, type AppBridgeCardProps } from './AppBridgeCard';

export interface ContinueInAppModalProps extends AppBridgeCardProps {
  open: boolean;
  onClose: () => void;
}

export function ContinueInAppModal({ open, onClose, ...cardProps }: ContinueInAppModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={cardProps.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl bg-[#FAF9F5] p-4 shadow-2xl border border-[#E3DFD5]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-3 top-3 rounded-xl p-2 text-[#514532] hover:bg-[#EFECE3] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="pt-4">
          <AppBridgeCard {...cardProps} />
        </div>
      </div>
    </div>
  );
}
