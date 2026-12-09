'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Receipt, X } from 'lucide-react';
import {
  formatReceiptTimestamp,
  formatShareableReceiptText,
  hasBlockchainProof,
  type TransactionRecord,
} from '@/lib/transactions';

interface TransactionReceiptModalProps {
  record: TransactionRecord | null;
  onClose: () => void;
}

export function TransactionReceiptModal({ record, onClose }: TransactionReceiptModalProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    if (!record) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  const copyText = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context.
    }
  };

  const rows: Array<{ label: string; value: string; copyable?: boolean }> = [
    { label: 'Receipt ID', value: record.receiptId, copyable: true },
    { label: 'Amount', value: record.amountLabel },
    { label: 'Status', value: record.status },
    { label: 'Settlement', value: record.settlement },
    { label: 'Date', value: formatReceiptTimestamp(record.timestamp) },
    ...(record.voucherCode ? [{ label: 'Voucher Code', value: record.voucherCode, copyable: true }] : []),
    ...(record.walletAddress ? [{ label: 'Wallet', value: record.walletAddress, copyable: true }] : []),
    ...(record.tokenId ? [{ label: 'Token ID', value: `#${record.tokenId}` }] : []),
    ...(record.contractAddress ? [{ label: 'Contract', value: record.contractAddress, copyable: true }] : []),
    ...(record.txHash ? [{ label: 'Tx Hash', value: record.txHash, copyable: true }] : []),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-receipt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--color-border-default)] bg-white p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[var(--color-brand-brown)]">
              <Receipt size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="tx-receipt-modal-title" className="text-base font-black text-[var(--color-brand-brown)] truncate">
                {record.title}
              </h2>
              {record.subtitle && (
                <p className="text-xs text-[var(--color-text-muted)] line-clamp-2">{record.subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="min-h-11 min-w-11 flex items-center justify-center rounded-xl border border-[var(--color-border-default)] text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <dl className="divide-y divide-[var(--color-border-default)]/70 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/40 px-4">
          {rows.map((row) => (
            <div key={row.label} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-xs font-bold text-[var(--color-text-muted)] shrink-0">{row.label}</dt>
              <dd className="flex items-center gap-2 min-w-0 sm:justify-end">
                <span className="text-xs font-semibold text-[var(--color-text-primary)] break-all sm:text-right">
                  {row.value}
                </span>
                {row.copyable && (
                  <button
                    type="button"
                    onClick={() => void copyText(row.label, row.value)}
                    aria-label={`Copy ${row.label}`}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--color-border-default)] bg-white px-2 py-1 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-amber-50 cursor-pointer"
                  >
                    {copiedField === row.label ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedField === row.label ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => void copyText('full', formatShareableReceiptText(record))}
            className="min-h-11 flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-brand-primary)] px-4 py-2.5 text-xs font-bold text-white hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] cursor-pointer"
          >
            {copiedField === 'full' ? <Check size={15} /> : <Copy size={15} />}
            <span>{copiedField === 'full' ? 'Receipt Copied' : 'Copy Full Receipt'}</span>
          </button>

          {hasBlockchainProof(record) && record.txUrl && (
            <a
              href={record.txUrl}
              target="_blank"
              rel="noreferrer"
              className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border-default)] bg-white px-4 py-2.5 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-[var(--color-bg-subtle)]"
            >
              <span>PolygonScan</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}

          {record.tokenUrl && (
            <a
              href={record.tokenUrl}
              target="_blank"
              rel="noreferrer"
              className="min-h-11 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border-default)] bg-white px-4 py-2.5 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-[var(--color-bg-subtle)]"
            >
              <span>View NFT</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
