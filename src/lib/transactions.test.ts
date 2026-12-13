import { describe, expect, it } from 'vitest';
import {
  formatShareableReceiptText,
  hasBlockchainProof,
  parseTransactionsBundle,
} from './transactions';

describe('parseTransactionsBundle (Plan 134)', () => {
  it('merges ledger entries, soulbound badges, and vouchers sorted newest-first', () => {
    const records = parseTransactionsBundle({
      ledgerData: {
        governance_ledger: [
          {
            id: 'g1',
            reason: 'proposal_vote_fee',
            amount_mjdq: -500,
            reference_id: 'prop-7',
            created_at: '2026-12-08T10:00:00Z',
          },
        ],
        system_ledger: [
          {
            id: 's1',
            reason: 'quest_reward',
            points: 150,
            description: 'Hundred Islands Trail',
            created_at: '2026-12-09T09:00:00Z',
          },
        ],
      },
      badgesData: {
        walletAddress: '0x1111111111111111111111111111111111111111',
        chain: {
          name: 'Polygon Amoy',
          badgeContract: '0xC9b1Cc4f980edf71daCa182944ECb67E494B3E9b',
        },
        badges: [
          {
            awardId: 'aw-1',
            title: 'Pioneer Explorer',
            description: 'First verified quest',
            awardedAt: '2026-12-09T12:00:00Z',
            state: 'on_chain',
            tokenId: '42',
            txHash: '0xabc123',
            txUrl: 'https://amoy.polygonscan.com/tx/0xabc123',
            tokenUrl: 'https://amoy.polygonscan.com/nft/0xC9b1/42',
          },
        ],
      },
      vouchersData: [
        {
          code: 'JDQ-AAA111-BBB222',
          offerTitle: '10% Off Coffee',
          merchantName: 'Lingayen Roasters',
          cost_points: 100,
          created_at: '2026-12-07T08:00:00Z',
        },
      ],
      fallbackWallet: '0x1111111111111111111111111111111111111111',
    });

    expect(records.map((r) => r.receiptId)).toEqual([
      'JDQ-NFT-aw-1',
      'JDQ-SYS-s1',
      'JDQ-GOV-g1',
      'JDQ-VCH-JDQ-AAA111-BBB222',
    ]);

    expect(records[0].category).toBe('onChain');
    expect(hasBlockchainProof(records[0])).toBe(true);
    expect(records[1].category).toBe('rewards');
    expect(records[1].isCredit).toBe(true);
    expect(records[2].category).toBe('governance');
    expect(records[2].isCredit).toBe(false);
    expect(records[3].category).toBe('vouchers');
    expect(records[3].voucherCode).toBe('JDQ-AAA111-BBB222');

    const receiptText = formatShareableReceiptText(records[0]);
    expect(receiptText).toContain('Receipt ID: JDQ-NFT-aw-1');
    expect(receiptText).toContain('Token ID: #42');
    expect(receiptText).toContain('Blockchain Scan: https://amoy.polygonscan.com/tx/0xabc123');
  });

  it('shows ledger amounts (stored per 1000) as points', () => {
    const records = parseTransactionsBundle({
      ledgerData: {
        governance_ledger: [
          { id: 'g1', reason: 'quest_reward_credit', amount_mjdq: 50000 },
          { id: 'g2', reason: 'proposal_vote_fee', amount_mjdq: -500 },
        ],
      },
    });
    expect(records.map((r) => r.amountLabel)).toEqual(expect.arrayContaining(['+50 mJDQ', '-0.5 mJDQ']));
  });
});
