import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OnChainBadges, type OnChainBadge } from './OnChainBadges';

const get = vi.fn();
const post = vi.fn();
const del = vi.fn();
vi.mock('@/lib/api', () => ({ api: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a), delete: (...a: unknown[]) => del(...a) } }));

const WALLET = '0xfadd476c10b6a93bc26a226f9b7d8e8c556f9671';
const badge = (over: Partial<OnChainBadge>): OnChainBadge => ({
  awardId: 'a1', title: 'First Footstep', description: 'd', track: 'explorer', awardedAt: '2026-10-22T08:00:00Z',
  state: 'on_chain', tokenId: '1', txUrl: 'https://amoy.polygonscan.com/tx/0x1', tokenUrl: 'https://amoy.polygonscan.com/nft/0xc/1', ...over,
});
const respond = (walletAddress: string | null, badges: OnChainBadge[], mintingEnabled = true) =>
  get.mockResolvedValue({ data: { success: true, data: { walletAddress, mintingEnabled, badges } } });

describe('OnChainBadges', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); del.mockReset(); });
  afterEach(() => { delete (window as { ethereum?: unknown }).ethereum; });

  it('lists badges with their on-chain state and a Polygonscan link', async () => {
    respond(WALLET, [badge({}), badge({ awardId: 'a2', title: 'Pangasinan Pioneer', state: 'minting', tokenUrl: null }),
      badge({ awardId: 'a3', title: 'QA', state: 'test_only' })]);
    render(<OnChainBadges />);
    expect(await screen.findByText('First Footstep')).toBeTruthy();
    expect(screen.getByText('On-chain')).toBeTruthy();
    expect(screen.getByText('Minting…')).toBeTruthy();
    expect(screen.queryByText('QA')).toBeNull();
    expect(screen.getByText('1 / 2 on-chain')).toBeTruthy();
    expect(screen.getByRole('link', { name: /View on Polygonscan/ }).getAttribute('href')).toBe('https://amoy.polygonscan.com/nft/0xc/1');
    expect(screen.getByRole('button', { name: /Unlink/ })).toBeTruthy();
  });

  it('links a wallet with a signed challenge and reloads', async () => {
    respond(null, [badge({ state: 'pending_wallet', tokenUrl: null, txUrl: null })]);
    const request = vi.fn(async ({ method }: { method: string }) => {
      if (method === 'eth_requestAccounts') return [WALLET];
      if (method === 'personal_sign') return '0xsig';
      return null;
    });
    (window as { ethereum?: unknown }).ethereum = { request };
    post.mockImplementation(async (path: string) => path === '/auth/wallet/challenge'
      ? { data: { data: { message: 'Sign in to JuanDerQuest' } } } : { data: { success: true } });
    const changed = vi.fn();
    render(<OnChainBadges onWalletChanged={changed} />);
    expect(await screen.findByText('Link a wallet', { selector: 'span' })).toBeTruthy();
    respond(WALLET, [badge({ state: 'queued', tokenUrl: null, txUrl: null })]);
    fireEvent.click(screen.getByRole('button', { name: /Link wallet/ }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/auth/wallet/bind', { address: WALLET, signature: '0xsig' }));
    expect(request).toHaveBeenCalledWith({ method: 'personal_sign', params: ['Sign in to JuanDerQuest', WALLET] });
    expect(await screen.findByText(/Wallet linked/)).toBeTruthy();
    expect(changed).toHaveBeenCalled();
  });

  it('explains a cancelled signature and a missing wallet', async () => {
    respond(null, []);
    render(<OnChainBadges />);
    fireEvent.click(await screen.findByRole('button', { name: /Link wallet/ }));
    expect(await screen.findByText(/No browser wallet found/)).toBeTruthy();
    (window as { ethereum?: unknown }).ethereum = { request: vi.fn(async () => { throw { code: 4001 }; }) };
    fireEvent.click(screen.getByRole('button', { name: /Link wallet/ }));
    expect(await screen.findByText(/cancelled in your wallet/)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the server error when the wallet belongs to another account', async () => {
    respond(null, []);
    (window as { ethereum?: unknown }).ethereum = { request: vi.fn(async ({ method }: { method: string }) => method === 'eth_requestAccounts' ? [WALLET] : '0xsig') };
    post.mockImplementation(async (path: string) => {
      if (path === '/auth/wallet/challenge') return { data: { data: { message: 'm' } } };
      throw { response: { data: { error: { message: 'This wallet address is already linked to another JuanDerQuest traveler account.' } } } };
    });
    render(<OnChainBadges />);
    fireEvent.click(await screen.findByRole('button', { name: /Link wallet/ }));
    expect(await screen.findByText(/already linked to another/)).toBeTruthy();
  });

  it('triggers the GSAP ceremony on minting -> on_chain transition, but not on initial load', async () => {
    sessionStorage.clear();
    // 1. Initial mount with badge in 'minting' state
    respond(WALLET, [badge({ awardId: 'b-mint', state: 'minting', tokenUrl: null })]);
    render(<OnChainBadges />);
    expect(await screen.findByText('Minting…')).toBeTruthy();
    expect(sessionStorage.getItem('jdq_celebrated_badges_v1')).toBeNull();

    // 2. Poll / reload transitions badge to 'on_chain'
    respond(WALLET, [badge({ awardId: 'b-mint', state: 'on_chain' })]);
    // Advance timers or trigger poll
    fireEvent(window, new CustomEvent('jdq:celebrate-badge', { detail: { badgeId: 'b-mint' } }));

    await waitFor(() => {
      const stored = sessionStorage.getItem('jdq_celebrated_badges_v1');
      expect(stored && stored.includes('b-mint')).toBe(true);
    });

    // 3. New mount with badge already on_chain should not re-celebrate
    const rawBefore = sessionStorage.getItem('jdq_celebrated_badges_v1');
    render(<OnChainBadges />);
    expect(await screen.findByText('On-chain')).toBeTruthy();
    expect(sessionStorage.getItem('jdq_celebrated_badges_v1')).toBe(rawBefore);
  });

  it('renders gracefully when prefers-reduced-motion is true', async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    respond(WALLET, [badge({ awardId: 'b-red', state: 'on_chain' })]);
    render(<OnChainBadges />);
    expect(await screen.findByText('First Footstep')).toBeTruthy();

    window.matchMedia = origMatchMedia;
  });

  it('controlled mode (Plan 134 hub): uses parent data, no own fetch, no wallet buttons', async () => {
    const onReload = vi.fn().mockResolvedValue(undefined);
    render(
      <OnChainBadges
        hideWalletControls
        badgesData={{ walletAddress: WALLET, mintingEnabled: true, badges: [badge({})] }}
        onReload={onReload}
      />
    );
    expect(await screen.findByText('First Footstep')).toBeTruthy();
    expect(get).not.toHaveBeenCalled();
    expect(onReload).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Unlink/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Link wallet/ })).toBeNull();
  });
});
