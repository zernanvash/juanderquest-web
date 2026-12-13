/**
 * Plan 134: Unified Traveler Transactions & Receipts normalizer.
 * Mirrors mobile `parseTransactionsBundle` 1:1 so Web and Mobile display
 * identical receipts, categories, and shareable invoice text.
 */

export type TransactionCategory = 'all' | 'onChain' | 'rewards' | 'vouchers' | 'governance';

export interface TransactionRecord {
  receiptId: string;
  title: string;
  subtitle: string;
  category: Exclude<TransactionCategory, 'all'>;
  amountLabel: string;
  isCredit: boolean;
  timestamp: string;
  status: string;
  settlement: string;
  txHash?: string | null;
  txUrl?: string | null;
  tokenId?: string | null;
  tokenUrl?: string | null;
  contractAddress?: string | null;
  walletAddress?: string | null;
  voucherCode?: string | null;
}

function parseIsoTimestamp(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date(0).toISOString();
}

export function formatReceiptTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return '—';
  const y = date.getFullYear().toString().padStart(4, '0');
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  const hh = date.getHours().toString().padStart(2, '0');
  const mm = date.getMinutes().toString().padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function humanizeReason(raw: string): string {
  const cleaned = raw.replaceAll('_', ' ').replaceAll('-', ' ').trim();
  if (!cleaned) return 'Ledger Transaction';
  return cleaned
    .split(/\s+/)
    .map((word) => (word ? `${word[0].toUpperCase()}${word.slice(1)}` : ''))
    .join(' ');
}

function categoryForLedgerReason(reason: string): Exclude<TransactionCategory, 'all'> {
  const lower = reason.toLowerCase();
  if (
    lower.includes('vote') ||
    lower.includes('proposal') ||
    lower.includes('governance') ||
    lower.includes('juanchoice')
  ) {
    return 'governance';
  }
  if (
    lower.includes('voucher') ||
    lower.includes('redeem') ||
    lower.includes('cosmetic') ||
    lower.includes('shop')
  ) {
    return 'vouchers';
  }
  return 'rewards';
}

export function hasBlockchainProof(tx: TransactionRecord): boolean {
  return Boolean((tx.txHash && tx.txHash.trim()) || (tx.txUrl && tx.txUrl.trim()));
}

export function formatShareableReceiptText(tx: TransactionRecord): string {
  const lines = [
    '=== JUANDERQUEST TRANSACTION RECEIPT ===',
    `Receipt ID: ${tx.receiptId}`,
    `Item: ${tx.title}`,
    ...(tx.subtitle ? [`Details: ${tx.subtitle}`] : []),
    `Amount: ${tx.amountLabel}`,
    `Status: ${tx.status}`,
    `Settlement: ${tx.settlement}`,
    `Date: ${formatReceiptTimestamp(tx.timestamp)}`,
    ...(tx.voucherCode ? [`Voucher Code: ${tx.voucherCode}`] : []),
    ...(tx.walletAddress ? [`Wallet: ${tx.walletAddress}`] : []),
    ...(tx.tokenId ? [`Token ID: #${tx.tokenId}`] : []),
    ...(tx.txHash ? [`Tx Hash: ${tx.txHash}`] : []),
    ...(tx.txUrl ? [`Blockchain Scan: ${tx.txUrl}`] : []),
    '========================================',
  ];
  return lines.join('\n');
}

export interface TransactionsBundleInput {
  ledgerData?: {
    governance_ledger?: Array<Record<string, unknown>>;
    system_ledger?: Array<Record<string, unknown>>;
  } | null;
  badgesData?: {
    walletAddress?: string | null;
    chain?: {
      name?: string;
      badgeContract?: string;
    };
    badges?: Array<Record<string, unknown>>;
  } | null;
  vouchersData?: Array<Record<string, unknown>> | null;
  fallbackWallet?: string | null;
}

export function parseTransactionsBundle({
  ledgerData,
  badgesData,
  vouchersData,
  fallbackWallet = null,
}: TransactionsBundleInput): TransactionRecord[] {
  const items: TransactionRecord[] = [];

  // 1. Governance & System Ledger entries (/wallet/ledger)
  if (ledgerData) {
    const govList = Array.isArray(ledgerData.governance_ledger) ? ledgerData.governance_ledger : [];
    for (const raw of govList) {
      if (!raw || typeof raw !== 'object') continue;
      const id = String(raw.id ?? raw.entry_id ?? '');
      const reason = String(raw.reason ?? raw.type ?? 'ledger_entry');
      // The ledger stores 1000 units per point; show points like the rest of the app.
      const amountPoints = Number((Number(raw.amount_mjdq ?? 0) / 1000).toFixed(3));
      const isCredit = amountPoints >= 0;
      const sign = isCredit ? '+' : '';
      const refId = String(raw.reference_id ?? raw.proposal_id ?? '');
      items.push({
        receiptId: id ? `JDQ-GOV-${id}` : `JDQ-GOV-${items.length + 1}`,
        title: humanizeReason(reason),
        subtitle: refId ? `Ref: ${refId}` : 'Governance & points ledger',
        category: categoryForLedgerReason(reason),
        amountLabel: `${sign}${amountPoints} mJDQ`,
        isCredit,
        timestamp: parseIsoTimestamp(raw.created_at),
        status: 'Confirmed',
        settlement: 'Off-Chain Ledger',
        walletAddress: fallbackWallet,
      });
    }

    const sysList = Array.isArray(ledgerData.system_ledger) ? ledgerData.system_ledger : [];
    for (const raw of sysList) {
      if (!raw || typeof raw !== 'object') continue;
      const id = String(raw.id ?? '');
      const reason = String(raw.reason ?? raw.type ?? 'reward');
      const points = Math.trunc(Number(raw.amount ?? raw.points ?? raw.delta ?? 0));
      const isCredit = points >= 0;
      const sign = isCredit ? '+' : '';
      items.push({
        receiptId: id ? `JDQ-SYS-${id}` : `JDQ-SYS-${items.length + 1}`,
        title: humanizeReason(reason),
        subtitle: String(raw.description ?? 'Traveler ledger entry'),
        category: categoryForLedgerReason(reason),
        amountLabel: `${sign}${points} pts`,
        isCredit,
        timestamp: parseIsoTimestamp(raw.created_at),
        status: 'Confirmed',
        settlement: 'Off-Chain Ledger',
        walletAddress: fallbackWallet,
      });
    }
  }

  // 2. On-Chain Soulbound Badges (/me/chain/badges)
  if (badgesData) {
    const chainName = String(badgesData.chain?.name ?? 'Polygon Amoy');
    const contract = badgesData.chain?.badgeContract ?? null;
    const wallet = badgesData.walletAddress ?? fallbackWallet;
    const badges = Array.isArray(badgesData.badges) ? badgesData.badges : [];
    for (const raw of badges) {
      if (!raw || typeof raw !== 'object') continue;
      const awardId = String(raw.awardId ?? raw.achievementId ?? '');
      const txHash = typeof raw.txHash === 'string' ? raw.txHash : null;
      const txUrl = typeof raw.txUrl === 'string' ? raw.txUrl : null;
      const tokenId = raw.tokenId != null ? String(raw.tokenId) : null;
      const tokenUrl = typeof raw.tokenUrl === 'string' ? raw.tokenUrl : null;
      const state = String(raw.state ?? 'queued');
      const statusLabel =
        state === 'on_chain'
          ? 'On-Chain'
          : state === 'minting'
          ? 'Minting'
          : state === 'queued'
          ? 'Queued'
          : state === 'pending_wallet'
          ? 'Needs Wallet'
          : state === 'revoked'
          ? 'Revoked'
          : state === 'failed'
          ? 'Delayed'
          : 'Recorded';

      items.push({
        receiptId: awardId ? `JDQ-NFT-${awardId}` : `JDQ-NFT-${items.length + 1}`,
        title: String(raw.title ?? 'Soulbound Badge'),
        subtitle: String(raw.description ?? 'ERC-5192 Achievement Badge'),
        category: 'onChain',
        amountLabel: tokenId ? `NFT #${tokenId}` : 'Soulbound Badge',
        isCredit: true,
        timestamp: parseIsoTimestamp(raw.awardedAt),
        status: statusLabel,
        settlement: txHash ? chainName : `${chainName} (Pending)`,
        txHash,
        txUrl,
        tokenId,
        tokenUrl,
        contractAddress: contract,
        walletAddress: typeof raw.recipient === 'string' ? raw.recipient : wallet,
      });
    }
  }

  // 3. Redeemed Vouchers (/me/redemptions)
  if (Array.isArray(vouchersData)) {
    for (const raw of vouchersData) {
      if (!raw || typeof raw !== 'object') continue;
      const voucher = raw.voucher && typeof raw.voucher === 'object' ? (raw.voucher as Record<string, unknown>) : {};
      const merchantObj =
        raw.merchant && typeof raw.merchant === 'object' ? (raw.merchant as Record<string, unknown>) : {};
      const code = String(raw.code ?? raw.redemption_code ?? '');
      const merchant = String(
        merchantObj.name ?? raw.merchantName ?? raw.merchant_name ?? raw.partner_label ?? 'Partner Shop'
      );
      const title = String(voucher.title ?? raw.offerTitle ?? raw.offer_title ?? raw.title ?? 'Partner Voucher');
      const cost = Math.trunc(Number(raw.cost_points ?? raw.costPoints ?? 0));
      const usedAt = raw.used_at ?? raw.usedAt;
      items.push({
        receiptId: code ? `JDQ-VCH-${code}` : `JDQ-VCH-${String(raw.id ?? items.length + 1)}`,
        title,
        subtitle: merchant,
        category: 'vouchers',
        amountLabel: cost > 0 ? `-${cost} pts` : 'Voucher',
        isCredit: false,
        timestamp: parseIsoTimestamp(raw.created_at ?? raw.redeemedAt ?? raw.redeemed_at),
        status: usedAt ? 'Used' : 'Active',
        settlement: 'Off-Chain Voucher',
        voucherCode: code || null,
        walletAddress: fallbackWallet,
      });
    }
  }

  items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  return items;
}
