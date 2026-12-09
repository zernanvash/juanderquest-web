'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Award,
  Check,
  Coins,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Receipt,
  RefreshCw,
  Shield,
  ShieldCheck,
  Unlink,
  Wallet,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  DEFAULT_CHAIN_INFO,
  explorerAddress,
  fetchChainInfo,
  type ChainInfo,
} from '@/lib/chain';
import {
  formatReceiptTimestamp,
  formatShareableReceiptText,
  hasBlockchainProof,
  parseTransactionsBundle,
  type TransactionCategory,
  type TransactionRecord,
  type TransactionsBundleInput,
} from '@/lib/transactions';
import { ChainReadiness } from '@/components/ChainReadiness';
import { OnChainBadges, type BadgesResponse } from '@/components/OnChainBadges';
import { Skeleton } from '@/components/Skeleton';
import { TransactionReceiptModal } from './TransactionReceiptModal';

export type HubTab = 'transactions' | 'account' | 'blockchain';

const VALID_TABS: HubTab[] = ['transactions', 'account', 'blockchain'];

function parseTab(raw: string | null): HubTab {
  if (raw && VALID_TABS.includes(raw as HubTab)) return raw as HubTab;
  return 'transactions';
}

const shortAddress = (address: string) =>
  address.length > 14 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;

const isHexWallet = (value: string | null | undefined): value is string =>
  Boolean(value && /^0x[0-9a-f]{40}$/i.test(value));

const FILTERS: Array<{ id: TransactionCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'onChain', label: 'On-Chain' },
  { id: 'rewards', label: 'Rewards' },
  { id: 'vouchers', label: 'Vouchers' },
  { id: 'governance', label: 'Votes' },
];

interface WalletSummary {
  mjdqBalance: number;
  demoPoints: number;
  governanceBalance: number;
  scoutReputation: number;
  settlement: string;
}

interface EmailEligibility {
  eligible: boolean;
  reason?: string;
}

/** Server reason codes from GET /auth/email/change/eligibility, in plain words. */
const EMAIL_CHANGE_REASON: Record<string, { badge: string; text: string }> = {
  WALLET_REQUIRED_FOR_EMAIL_CHANGE: {
    badge: 'Needs Wallet',
    text: 'Link a wallet first. Changing your login email needs a wallet signature plus an email code.',
  },
  EMAIL_CHANGE_COOLDOWN: {
    badge: 'Please Wait',
    text: 'You changed your email recently. Please wait before changing it again.',
  },
};

export function BlockchainHubClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, wallet, refreshProfile, refreshWallet } = useAuth();

  const [activeTab, setActiveTab] = useState<HubTab>(() => parseTab(searchParams.get('tab')));
  const [filter, setFilter] = useState<TransactionCategory>('all');
  const [bundle, setBundle] = useState<Omit<TransactionsBundleInput, 'fallbackWallet'>>({});
  const [selectedRecord, setSelectedRecord] = useState<TransactionRecord | null>(null);
  const [walletSummary, setWalletSummary] = useState<WalletSummary | null>(null);
  const [chainInfo, setChainInfo] = useState<ChainInfo>(DEFAULT_CHAIN_INFO);
  const [walletAuthMode, setWalletAuthMode] = useState<'local' | 'signature' | null>(null);
  const [emailEligibility, setEmailEligibility] = useState<EmailEligibility | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [accountNotice, setAccountNotice] = useState<string | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);

  useEffect(() => {
    const paramTab = parseTab(searchParams.get('tab'));
    setActiveTab(paramTab);
  }, [searchParams]);

  const switchTab = (tab: HubTab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams.toString());
    if (tab === 'transactions') next.delete('tab');
    else next.set('tab', tab);
    const qs = next.toString();
    router.replace(qs ? `/transactions?${qs}` : '/transactions', { scroll: false });
  };

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in restricted browser context.
    }
  };

  const linkedWallet = isHexWallet(user?.walletAddress) ? user!.walletAddress! : null;
  const fallbackPoints = user?.points ?? 0;

  const loadAll = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const [
          walletRes,
          ledgerRes,
          badgesRes,
          redemptionsRes,
          info,
          authCfgRes,
          emailEligRes,
        ] = await Promise.all([
          api.get('/wallet').catch(() => null),
          api.get('/wallet/ledger').catch(() => null),
          api.get('/me/chain/badges').catch(() => null),
          api.get('/me/redemptions').catch(() => null),
          fetchChainInfo((path) => api.get(path)),
          api.get('/auth/wallet/config').catch(() => null),
          api.get('/auth/email/change/eligibility').catch(() => null),
        ]);

        setChainInfo(info);

        const wData = walletRes?.data?.success ? walletRes.data.data : null;
        if (wData) {
          setWalletSummary({
            mjdqBalance: Number(wData.mjdq_balance ?? wData.balance_mjdq ?? 0),
            demoPoints: Number(wData.demo_points ?? fallbackPoints),
            governanceBalance: Number(wData.jdq_governance_balance ?? 0),
            scoutReputation: Number(wData.scout_reputation ?? 0),
            settlement: String(wData.settlement ?? 'Off-chain prototype'),
          });
        }

        const authMode = authCfgRes?.data?.data?.mode;
        if (authMode === 'local' || authMode === 'signature') {
          setWalletAuthMode(authMode);
        }

        const eligData = emailEligRes?.data?.success ? emailEligRes.data.data : null;
        if (eligData && typeof eligData.eligible === 'boolean') {
          setEmailEligibility({
            eligible: eligData.eligible,
            reason: typeof eligData.reason === 'string' ? eligData.reason : undefined,
          });
        }

        const ledgerData = ledgerRes?.data?.success ? ledgerRes.data.data : null;
        const badgesData = badgesRes?.data?.success ? badgesRes.data.data : null;
        const rawRedemptions = redemptionsRes?.data?.success ? redemptionsRes.data.data : null;
        const vouchersList = Array.isArray(rawRedemptions)
          ? rawRedemptions
          : Array.isArray(rawRedemptions?.items)
          ? rawRedemptions.items
          : Array.isArray(rawRedemptions?.vouchers)
          ? rawRedemptions.vouchers
          : null;

        if (!ledgerData && !badgesData && !vouchersList) {
          setError('Could not load transaction receipts right now. Please try again.');
        }

        setBundle({ ledgerData, badgesData, vouchersData: vouchersList });
      } catch {
        setError('Could not load wallet and blockchain data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fallbackPoints]
  );

  const records = useMemo<TransactionRecord[]>(
    () => parseTransactionsBundle({ ...bundle, fallbackWallet: linkedWallet }),
    [bundle, linkedWallet]
  );

  // OnChainBadges polls through this while a badge is minting, so the page
  // fetches /me/chain/badges once and both the receipts and the badge list share it.
  const reloadBadges = useCallback(async () => {
    const res = await api.get('/me/chain/badges');
    const badgesData = res?.data?.success ? res.data.data : null;
    setBundle((prev) => ({ ...prev, badgesData }));
  }, []);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  const handleRefreshAll = async () => {
    await Promise.all([loadAll(true), refreshProfile(), refreshWallet()]);
  };

  const handleUnlinkWallet = async () => {
    setUnlinking(true);
    setAccountError(null);
    setAccountNotice(null);
    try {
      await api.delete('/auth/wallet/unbind');
      setConfirmUnlink(false);
      setAccountNotice(
        'Wallet unlinked. Your off-chain points and vouchers remain intact; any already-minted soulbound badges stay on-chain.'
      );
      await handleRefreshAll();
    } catch (err) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Could not unlink wallet right now.';
      setAccountError(msg);
    } finally {
      setUnlinking(false);
    }
  };

  const filteredRecords = useMemo(
    () => (filter === 'all' ? records : records.filter((r) => r.category === filter)),
    [filter, records]
  );

  const explorerPoints = walletSummary?.demoPoints ?? user?.points ?? 0;
  const mjdqBalance = walletSummary?.mjdqBalance ?? wallet?.balanceMjdq ?? 0;
  const govBalance = walletSummary?.governanceBalance ?? 0;
  const scoutRep = walletSummary?.scoutReputation ?? 0;

  return (
    <div className="space-y-6 w-full max-w-5xl 2xl:max-w-6xl mx-auto">
      {/* Header + Summary Strip */}
      <header className="theme-card p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-amber-950">
                <Shield size={12} aria-hidden="true" />
                {chainInfo.name} · Testnet (Chain {chainInfo.chainId})
              </span>
              <span className="text-xs font-semibold text-[var(--color-text-muted)]">
                No real-money value
              </span>
            </div>
            <h1 className="text-2xl font-extrabold text-[var(--color-brand-brown)]">
              Wallet, Blockchain &amp; Transactions
            </h1>
            <p className="text-xs text-[var(--color-text-muted)]">
              Manage your linked EVM wallet, inspect Polygon Amoy smart contracts &amp; Soulbound Badges, and view every off-chain or on-chain receipt.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            disabled={refreshing}
            className="min-h-11 shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--color-border-default)] bg-white px-4 py-2 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-[var(--color-bg-subtle)] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Linked Wallet Tile */}
          <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/60 p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[var(--color-text-muted)]">
                Blockchain Account
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  linkedWallet
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-stone-200 text-stone-700'
                }`}
              >
                {linkedWallet ? 'Linked' : 'Off-Chain'}
              </span>
            </div>
            {linkedWallet ? (
              <div className="space-y-1.5">
                <p className="font-mono text-xs font-bold text-[var(--color-brand-brown)]">
                  {shortAddress(linkedWallet)}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void copyValue('header-wallet', linkedWallet)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border-default)] bg-white px-2 py-1 text-[11px] font-bold text-[var(--color-brand-brown)] hover:bg-amber-50 cursor-pointer"
                  >
                    {copiedKey === 'header-wallet' ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedKey === 'header-wallet' ? 'Copied' : 'Copy'}</span>
                  </button>
                  <a
                    href={explorerAddress(linkedWallet, chainInfo.explorer)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border-default)] bg-white px-2 py-1 text-[11px] font-bold text-[var(--color-brand-primary)] hover:bg-emerald-50"
                  >
                    <span>PolygonScan</span>
                    <ExternalLink size={11} aria-hidden="true" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--color-text-muted)]">No wallet linked</span>
                <Link
                  href="/wallet/connect?returnTo=%2Ftransactions%3Ftab%3Daccount"
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-brand-primary)] px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-95"
                >
                  <Link2 size={11} aria-hidden="true" />
                  <span>Link</span>
                </Link>
              </div>
            )}
          </div>

          {/* Off-chain Explorer Points */}
          <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/60 p-3.5 space-y-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-[var(--color-text-muted)]">
              Explorer Points (Off-Chain)
            </span>
            <p className="text-lg font-black text-[var(--color-brand-brown)] flex items-center gap-1.5">
              <Coins size={16} className="text-amber-600 shrink-0" aria-hidden="true" />
              <span>{explorerPoints.toLocaleString()} pts</span>
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              {mjdqBalance.toLocaleString()} mJDQ demo ledger
            </p>
          </div>

          {/* Governance Balance */}
          <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/60 p-3.5 space-y-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-[var(--color-text-muted)]">
              Governance Balance
            </span>
            <p className="text-lg font-black text-[var(--color-brand-brown)]">
              {govBalance.toLocaleString()} JDQ
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">Off-chain voting weight</p>
          </div>

          {/* Scout Reputation */}
          <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/60 p-3.5 space-y-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-[var(--color-text-muted)]">
              Scout Reputation
            </span>
            <p className="text-lg font-black text-[var(--color-brand-primary)]">
              {scoutRep.toLocaleString()} Rep
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              {records.length} recorded {records.length === 1 ? 'receipt' : 'receipts'}
            </p>
          </div>
        </div>

        {/* 3-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Wallet and blockchain sections"
          className="flex flex-wrap gap-2 border-t border-[var(--color-border-default)] pt-4"
        >
          {(
            [
              { id: 'transactions', label: 'Transactions & Receipts', icon: Receipt },
              { id: 'account', label: 'Account & Web3 Controls', icon: Wallet },
              { id: 'blockchain', label: 'Blockchain & Badges', icon: Award },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                id={`hub-tab-${id}`}
                aria-selected={selected}
                aria-controls={`hub-panel-${id}`}
                onClick={() => switchTab(id)}
                className={`min-h-11 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] cursor-pointer ${
                  selected
                    ? 'bg-[var(--color-brand-primary)] text-white shadow-xs'
                    : 'border border-[var(--color-border-default)] bg-white text-[var(--color-brand-brown)] hover:bg-[var(--color-bg-subtle)]'
                }`}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* TAB 1: TRANSACTIONS & RECEIPTS */}
      {activeTab === 'transactions' && (
        <section
          id="hub-panel-transactions"
          role="tabpanel"
          aria-labelledby="hub-tab-transactions"
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter transactions">
              {FILTERS.map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(item.id)}
                    className={`min-h-10 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--color-brand-brown)] text-white'
                        : 'border border-[var(--color-border-default)] bg-white text-[var(--color-brand-brown)] hover:bg-[var(--color-bg-subtle)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">
              Showing {filteredRecords.length} of {records.length} receipts
            </p>
          </div>

          {loading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading transactions">
              <Skeleton className="w-full h-24 rounded-2xl" />
              <Skeleton className="w-full h-24 rounded-2xl" />
              <Skeleton className="w-full h-24 rounded-2xl" />
            </div>
          ) : error && records.length === 0 ? (
            <div className="theme-card p-6 border-red-200 text-center space-y-3">
              <p className="text-xs font-bold text-red-700">{error}</p>
              <button
                type="button"
                onClick={() => void handleRefreshAll()}
                className="theme-btn-primary text-xs"
              >
                Retry
              </button>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="theme-card p-8 text-center space-y-2">
              <Receipt size={28} className="mx-auto text-[var(--color-text-muted)]" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--color-brand-brown)]">No receipts yet</p>
              <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
                {filter === 'all'
                  ? 'Complete quests, redeem partner vouchers, vote in JuanChoice, or earn Soulbound Badges to see receipts here.'
                  : 'No transactions recorded in this category yet.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRecords.map((tx) => {
                const proof = hasBlockchainProof(tx);
                const copyPayload = tx.txUrl || tx.txHash || formatShareableReceiptText(tx);
                return (
                  <article
                    key={tx.receiptId}
                    className="theme-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-xs"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[var(--color-text-muted)]">
                          {tx.receiptId}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            proof
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-stone-100 text-stone-700'
                          }`}
                        >
                          {tx.status}
                        </span>
                        <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
                          {tx.settlement}
                        </span>
                      </div>
                      <h2 className="text-sm font-black text-[var(--color-brand-brown)] truncate">
                        {tx.title}
                      </h2>
                      {tx.subtitle && (
                        <p className="text-xs text-[var(--color-text-muted)] line-clamp-2">
                          {tx.subtitle}
                        </p>
                      )}
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {formatReceiptTimestamp(tx.timestamp)}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end justify-between gap-2.5 shrink-0">
                      <span
                        className={`text-sm font-black ${
                          tx.isCredit
                            ? 'text-[var(--color-brand-primary)]'
                            : 'text-[var(--color-brand-brown)]'
                        }`}
                      >
                        {tx.amountLabel}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void copyValue(`tx-${tx.receiptId}`, copyPayload)}
                          className="min-h-10 inline-flex items-center gap-1 rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
                        >
                          {copiedKey === `tx-${tx.receiptId}` ? <Check size={13} /> : <Copy size={13} />}
                          <span>
                            {copiedKey === `tx-${tx.receiptId}`
                              ? 'Copied'
                              : proof
                              ? 'Copy Scan'
                              : 'Copy'}
                          </span>
                        </button>
                        {tx.txUrl && (
                          <a
                            href={tx.txUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-10 inline-flex items-center gap-1 rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-brand-primary)] hover:bg-emerald-50"
                          >
                            <span>Scan</span>
                            <ExternalLink size={13} aria-hidden="true" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(tx)}
                          className="min-h-10 inline-flex items-center gap-1 rounded-xl bg-[var(--color-bg-subtle)] px-3 py-1.5 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-amber-100 cursor-pointer"
                        >
                          <span>Receipt</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: ACCOUNT & WEB3 CONTROLS */}
      {activeTab === 'account' && (
        <section
          id="hub-panel-account"
          role="tabpanel"
          aria-labelledby="hub-tab-account"
          className="space-y-5"
        >
          {/* Connected Blockchain Account Card */}
          <div className="theme-card p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-[var(--color-brand-brown)]">
                  Linked EVM Wallet
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Link a MetaMask or EVM wallet to receive gasless Soulbound Achievement Badges ({chainInfo.name}) and enable wallet-verified account security.
                </p>
              </div>
              {walletAuthMode && (
                <span className="shrink-0 self-start rounded-full bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] px-3 py-1 text-[11px] font-bold text-[var(--color-brand-brown)]">
                  Auth Mode: {walletAuthMode === 'signature' ? 'Cryptographic Signature' : 'Local Dev'}
                </span>
              )}
            </div>

            {accountNotice && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900"
              >
                {accountNotice}
              </div>
            )}
            {accountError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800"
              >
                {accountError}
              </div>
            )}

            {linkedWallet ? (
              <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/50 p-4 space-y-3">
                <div className="space-y-1">
                  <p className="text-[11px] font-black uppercase tracking-wider text-[var(--color-text-muted)]">
                    Bound Address
                  </p>
                  <p className="font-mono text-xs font-bold text-[var(--color-text-primary)] break-all">
                    {linkedWallet}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void copyValue('account-wallet', linkedWallet)}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border-default)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
                  >
                    {copiedKey === 'account-wallet' ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedKey === 'account-wallet' ? 'Address Copied' : 'Copy Address'}</span>
                  </button>
                  <a
                    href={explorerAddress(linkedWallet, chainInfo.explorer)}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border-default)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--color-brand-primary)] hover:bg-emerald-50"
                  >
                    <span>View on PolygonScan</span>
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setConfirmUnlink(true)}
                    disabled={unlinking}
                    className="min-h-11 inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-800 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
                  >
                    <Unlink size={14} aria-hidden="true" />
                    <span>Unlink Wallet</span>
                  </button>
                </div>

                {confirmUnlink && (
                  <div
                    role="alertdialog"
                    aria-labelledby="unlink-confirm-title"
                    className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={16} className="text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1">
                        <h3 id="unlink-confirm-title" className="text-xs font-black text-amber-950">
                          Unlink this wallet from your JuanDerQuest account?
                        </h3>
                        <p className="text-xs text-amber-900">
                          Your off-chain Explorer Points, vouchers, and quest history stay untouched. Already-minted Soulbound Badges remain on-chain at the old address, and future badges will wait until you link a wallet again.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleUnlinkWallet()}
                        disabled={unlinking}
                        className="min-h-10 inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-60 cursor-pointer"
                      >
                        {unlinking ? <Loader2 size={14} className="animate-spin" /> : <Unlink size={14} />}
                        <span>{unlinking ? 'Unlinking…' : 'Confirm Unlink'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUnlink(false)}
                        disabled={unlinking}
                        className="min-h-10 rounded-xl border border-[var(--color-border-default)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--color-brand-brown)] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs text-[var(--color-text-muted)]">
                  No EVM wallet is linked yet. Linking is free (no gas required) and preserves all of your points, stamps, and progress.
                </p>
                <Link
                  href="/wallet/connect?returnTo=%2Ftransactions%3Ftab%3Daccount"
                  className="min-h-11 shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--color-brand-primary)] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
                >
                  <Link2 size={14} aria-hidden="true" />
                  <span>Link EVM Wallet</span>
                </Link>
              </div>
            )}
          </div>

          {/* Live Browser Wallet & Test Network Readiness */}
          <ChainReadiness signedInSeedId={user?.seedId} />

          {/* Web3 Account Security & Profile Shortcuts */}
          <div className="theme-card p-5 sm:p-6 space-y-3 shadow-xs">
            <h2 className="text-base font-black text-[var(--color-brand-brown)]">
              Web3-Linked Account Controls
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/50 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[var(--color-brand-brown)]">
                    Wallet-Gated Email Rebind
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      emailEligibility?.eligible
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {emailEligibility?.eligible
                      ? 'Eligible'
                      : (emailEligibility?.reason && EMAIL_CHANGE_REASON[emailEligibility.reason]?.badge) ||
                        (linkedWallet ? 'Unavailable' : 'Needs Wallet')}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {(emailEligibility?.reason && EMAIL_CHANGE_REASON[emailEligibility.reason]?.text) ||
                    'Changing your login email requires a linked wallet signature plus email OTP verification (available in Mobile Settings → Email).'}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/50 p-4 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-xs font-black text-[var(--color-brand-brown)]">
                    Passport &amp; Featured Badges
                  </span>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    View your earned achievement badges and choose up to 3 to feature on your Explorer Passport.
                  </p>
                </div>
                <Link
                  href="/profile/badges"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-brand-primary)] hover:underline"
                >
                  <span>Open Badge Case →</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: BLOCKCHAIN DETAILS, CONTRACTS & SOULBOUND BADGES */}
      {activeTab === 'blockchain' && (
        <section
          id="hub-panel-blockchain"
          role="tabpanel"
          aria-labelledby="hub-tab-blockchain"
          className="space-y-5"
        >
          {/* Off-Chain vs On-Chain Boundary Explainer */}
          <div className="theme-card p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-[var(--color-brand-primary)]" aria-hidden="true" />
              <h2 className="text-base font-black text-[var(--color-brand-brown)]">
                How JuanDerQuest Uses Blockchain (Two-Phase Boundary)
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/50 p-4 space-y-1.5">
                <p className="text-xs font-black uppercase tracking-wider text-[var(--color-brand-brown)]">
                  Off-Chain Explorer Economy (Live)
                </p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Explorer Points (<strong>mJDQ</strong>), quest rewards, quizzes, JuanChoice votes, cosmetics, and partner vouchers run in our PostgreSQL ledger with zero gas fees and no real-money value.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-1.5">
                <p className="text-xs font-black uppercase tracking-wider text-emerald-900">
                  {chainInfo.name} Testnet (Chain {chainInfo.chainId})
                </p>
                <p className="text-xs text-emerald-950/80">
                  Earned achievements are minted as non-transferable <strong>ERC-5192 Soulbound Badges (tJDB)</strong> to your linked wallet — the server issuer pays testnet gas. Test tokens (<strong>tJDQ</strong>) are for testnet verification only.
                </p>
              </div>
            </div>
          </div>

          {/* Network & Smart Contracts Card */}
          <div className="theme-card p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-black text-[var(--color-brand-brown)]">
                  Network &amp; Smart Contracts
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Public contract registry for {chainInfo.name} (Chain ID {chainInfo.chainId}).
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                  chainInfo.mintingEnabled
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                Badge Minting: {chainInfo.mintingEnabled ? 'Active' : 'Paused / Standby'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/50 p-3">
                <p className="text-[11px] text-[var(--color-text-muted)]">Network</p>
                <p className="font-bold text-[var(--color-brand-brown)]">{chainInfo.name}</p>
              </div>
              <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/50 p-3">
                <p className="text-[11px] text-[var(--color-text-muted)]">Chain ID</p>
                <p className="font-mono font-bold text-[var(--color-brand-brown)]">{chainInfo.chainId}</p>
              </div>
              <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/50 p-3">
                <p className="text-[11px] text-[var(--color-text-muted)]">Gas Token</p>
                <p className="font-bold text-[var(--color-brand-brown)]">{chainInfo.currency} (Testnet)</p>
              </div>
              <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/50 p-3">
                <p className="text-[11px] text-[var(--color-text-muted)]">Finality</p>
                <p className="font-bold text-[var(--color-brand-brown)]">{chainInfo.confirmations} blocks</p>
              </div>
            </div>

            <div className="divide-y divide-[var(--color-border-default)]/70 rounded-xl border border-[var(--color-border-default)]">
              {(
                [
                  {
                    key: 'token',
                    name: 'JuanDerQuest Test Token (tJDQ)',
                    standard: 'ERC-20 Testnet',
                    address: chainInfo.contracts.token,
                  },
                  {
                    key: 'distributor',
                    name: 'JDQTestDistributor',
                    standard: 'Signed Claim Distributor',
                    address: chainInfo.contracts.distributor,
                  },
                  {
                    key: 'badge',
                    name: 'JuanDerQuest Test Badge (tJDB)',
                    standard: 'ERC-5192 Soulbound NFT',
                    address: chainInfo.contracts.badge,
                  },
                ] as const
              ).map((contract) => (
                <div
                  key={contract.key}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-black text-[var(--color-brand-brown)]">{contract.name}</p>
                      <span className="rounded-full bg-[var(--color-bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-text-muted)]">
                        {contract.standard}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-[var(--color-text-muted)] break-all mt-0.5">
                      {contract.address}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void copyValue(`contract-${contract.key}`, contract.address)}
                      className="min-h-10 inline-flex items-center gap-1 rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-brand-brown)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
                    >
                      {copiedKey === `contract-${contract.key}` ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedKey === `contract-${contract.key}` ? 'Copied' : 'Copy'}</span>
                    </button>
                    <a
                      href={explorerAddress(contract.address, chainInfo.explorer)}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-10 inline-flex items-center gap-1 rounded-xl border border-[var(--color-border-default)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--color-brand-primary)] hover:bg-emerald-50"
                    >
                      <span>PolygonScan</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              ))}
            </div>

            <details className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)]/40 p-4">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-3 text-xs font-black text-[var(--color-brand-brown)]">
                <span>Verification &amp; Proof Telemetry</span>
                <span className="text-xs font-bold text-[var(--color-brand-primary)]">Show / Hide</span>
              </summary>
              <div className="mt-3 pt-3 border-t border-[var(--color-border-default)] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-lg bg-white border border-[var(--color-border-default)] p-2.5">
                  <p className="text-[11px] text-[var(--color-text-muted)]">GPS Validation</p>
                  <p className="font-bold text-[var(--color-brand-brown)]">Haversine &le; 100m</p>
                </div>
                <div className="rounded-lg bg-white border border-[var(--color-border-default)] p-2.5">
                  <p className="text-[11px] text-[var(--color-text-muted)]">Wallet Verification</p>
                  <p className="font-bold text-[var(--color-brand-brown)]">Signed Nonce Challenge</p>
                </div>
                <div className="rounded-lg bg-white border border-[var(--color-border-default)] p-2.5">
                  <p className="text-[11px] text-[var(--color-text-muted)]">Badge Transferability</p>
                  <p className="font-bold text-[var(--color-brand-brown)]">Locked (ERC-5192)</p>
                </div>
              </div>
            </details>
          </div>

          {/* Soulbound Badges Mint Status */}
          <OnChainBadges
            hideWalletControls
            badgesData={(bundle.badgesData as BadgesResponse | null | undefined) ?? null}
            badgesLoading={loading}
            onReload={reloadBadges}
          />
        </section>
      )}

      {/* Shareable Receipt Modal */}
      <TransactionReceiptModal record={selectedRecord} onClose={() => setSelectedRecord(null)} />
    </div>
  );
}
