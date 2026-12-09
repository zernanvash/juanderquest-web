import { describe, expect, it, vi, beforeEach } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BlockchainHubClient } from './BlockchainHubClient';
import * as authModule from '@/lib/auth';
import { api } from '@/lib/api';

const mockReplace = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: mockReplace,
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/components/ChainReadiness', () => ({
  ChainReadiness: () => <div data-testid="mock-chain-readiness">ChainReadiness</div>,
}));

vi.mock('@/components/OnChainBadges', () => ({
  OnChainBadges: (props: { hideWalletControls?: boolean; badgesData?: { badges?: unknown[] } | null }) => (
    <div data-testid="mock-onchain-badges" data-hide-wallet={String(props.hideWalletControls)}>
      OnChainBadges {props.badgesData?.badges?.length ?? 0}
    </div>
  ),
}));

vi.mock('@/lib/api', () => ({
  api: {
    get: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('BlockchainHubClient (Plan 134)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();

    vi.spyOn(authModule, 'useAuth').mockReturnValue({
      user: {
        id: 'u-1',
        seedId: 'seed-1',
        displayName: 'Explorer Test',
        handle: '@explorertest',
        avatarUrl: '/avatar.png',
        points: 350,
        role: 'traveler',
        walletAddress: '0x1111111111111111111111111111111111111111',
      },
      wallet: {
        settlement: 'off-chain prototype',
        unit: 'mJDQ',
        balanceMjdq: 350000,
        balanceJdq: 350,
      },
      refreshProfile: vi.fn().mockResolvedValue(undefined),
      refreshWallet: vi.fn().mockResolvedValue(undefined),
    } as unknown as ReturnType<typeof authModule.useAuth>);

    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/wallet') {
        return {
          data: {
            success: true,
            data: {
              mjdq_balance: 350000,
              demo_points: 350,
              jdq_governance_balance: 20,
              scout_reputation: 45,
              settlement: 'off-chain prototype',
            },
          },
        };
      }
      if (url === '/wallet/ledger') {
        return {
          data: {
            success: true,
            data: {
              governance_ledger: [],
              system_ledger: [
                {
                  id: 'sys-1',
                  reason: 'quest_reward',
                  points: 100,
                  description: 'Completed Bolinao Quest',
                  created_at: '2026-12-09T10:00:00Z',
                },
              ],
            },
          },
        };
      }
      if (url === '/me/chain/badges') {
        return {
          data: {
            success: true,
            data: {
              walletAddress: '0x1111111111111111111111111111111111111111',
              mintingEnabled: true,
              chain: {
                id: 80002,
                name: 'Polygon Amoy',
                explorer: 'https://amoy.polygonscan.com',
                badgeContract: '0xC9b1Cc4f980edf71daCa182944ECb67E494B3E9b',
              },
              badges: [
                {
                  awardId: 'aw-1',
                  title: 'First Trail Badge',
                  description: 'Soulbound badge',
                  awardedAt: '2026-12-09T11:00:00Z',
                  state: 'on_chain',
                  tokenId: '7',
                  txHash: '0xdeadbeef',
                  txUrl: 'https://amoy.polygonscan.com/tx/0xdeadbeef',
                  tokenUrl: 'https://amoy.polygonscan.com/nft/0xC9b1/7',
                },
              ],
            },
          },
        };
      }
      if (url === '/me/redemptions') {
        return { data: { success: true, data: { items: [] } } };
      }
      if (url === '/chain/info') {
        return {
          data: {
            success: true,
            data: {
              chainId: 80002,
              name: 'Polygon Amoy',
              currency: 'POL',
              isTestnet: true,
              explorer: 'https://amoy.polygonscan.com',
              confirmations: 64,
              mintingEnabled: true,
              contracts: {
                token: '0x575c4b5b2e046accb003ba852df185126d6197b9',
                distributor: '0x3542402bcb93e142437779eeea9e16d7163854ce',
                badge: '0xc9b1cc4f980edf71daca182944ecb67e494b3e9b',
              },
            },
          },
        };
      }
      if (url === '/auth/wallet/config') {
        return { data: { success: true, data: { mode: 'signature' } } };
      }
      if (url === '/auth/email/change/eligibility') {
        return { data: { success: true, data: { eligible: true } } };
      }
      return { data: { success: true, data: {} } };
    });

    vi.mocked(api.delete).mockResolvedValue({ data: { success: true } });
  });

  it('renders Transactions tab by default, filters categories, and opens receipt modal', async () => {
    render(<BlockchainHubClient />);

    await waitFor(() => {
      expect(screen.getByText('First Trail Badge')).toBeTruthy();
      expect(screen.getByText('Quest Reward')).toBeTruthy();
    });

    // Filter to On-Chain only
    fireEvent.click(screen.getByRole('button', { name: 'On-Chain' }));
    expect(screen.getByText('First Trail Badge')).toBeTruthy();
    expect(screen.queryByText('Quest Reward')).toBeNull();

    // Open receipt modal
    fireEvent.click(screen.getByRole('button', { name: 'Receipt' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    expect(within(dialog).getByText('JDQ-NFT-aw-1')).toBeTruthy();
  });

  it('switches to Account & Web3 Controls tab and supports Unlink Wallet confirmation', async () => {
    render(<BlockchainHubClient />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Account & Web3 Controls/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Account & Web3 Controls/i }));

    expect(screen.getByTestId('mock-chain-readiness')).toBeTruthy();
    expect(screen.getByText('0x1111111111111111111111111111111111111111')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Unlink Wallet/i }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Confirm Unlink/i }));
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/auth/wallet/unbind');
    });
  });

  it('switches to Blockchain & Badges tab and renders live contracts and OnChainBadges', async () => {
    render(<BlockchainHubClient />);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Blockchain & Badges/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Blockchain & Badges/i }));

    expect(screen.getByText('JuanDerQuest Test Token (tJDQ)')).toBeTruthy();
    expect(screen.getByText('JDQTestDistributor')).toBeTruthy();
    expect(screen.getByText('JuanDerQuest Test Badge (tJDB)')).toBeTruthy();
    expect(screen.getByTestId('mock-onchain-badges')).toBeTruthy();
  });

  it('shares one /me/chain/badges fetch with the badge list and hides its duplicate wallet buttons', async () => {
    render(<BlockchainHubClient />);
    await waitFor(() => expect(screen.getByText('First Trail Badge')).toBeTruthy());
    fireEvent.click(screen.getByRole('tab', { name: /Blockchain & Badges/i }));
    const badges = screen.getByTestId('mock-onchain-badges');
    expect(badges.getAttribute('data-hide-wallet')).toBe('true');
    expect(badges.textContent).toContain('OnChainBadges 1');
    const badgeCalls = vi.mocked(api.get).mock.calls.filter(([url]) => url === '/me/chain/badges');
    expect(badgeCalls).toHaveLength(1);
  });

  it('explains the email-change cooldown in plain words, not the server code', async () => {
    const base = vi.mocked(api.get).getMockImplementation()!;
    vi.mocked(api.get).mockImplementation(async (url: string) =>
      url === '/auth/email/change/eligibility'
        ? { data: { success: true, data: { eligible: false, reason: 'EMAIL_CHANGE_COOLDOWN' } } }
        : base(url)
    );
    mockSearchParams = new URLSearchParams('tab=account');
    render(<BlockchainHubClient />);
    expect(await screen.findByText(/Please wait before changing it again/)).toBeTruthy();
    expect(screen.getByText('Please Wait')).toBeTruthy();
    expect(screen.queryByText(/EMAIL_CHANGE_COOLDOWN/)).toBeNull();
  });
});
