import { redirect } from 'next/navigation';

/**
 * Plan 134 (D2): Wallet & On-Chain Badges now live in the unified
 * Blockchain & Transactions Hub (`/transactions?tab=account`).
 */
export default function WalletSettingsRedirectPage() {
  redirect('/transactions?tab=account');
}
