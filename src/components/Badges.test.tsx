import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  UserBadgeChip,
  UserBadgeIcon,
  UserBadgesRow,
  UserNametag,
  DestinationBadgeChip,
  DestinationBadgeList,
} from './Badges';
import type { UserBadge, DestinationBadge } from '@/lib/achievements-api';

const TEST_USER_BADGES: UserBadge[] = [
  {
    id: 'ach-eco-guardian',
    name: 'Eco Guardian',
    type: 'achievement',
    icon: '🌿',
    description: 'Completed 5 coastal conservation quests.',
    rarity: 'rare',
    isNft: false,
    themeColor: { bg: 'bg-emerald-50', text: 'text-emerald-900', border: 'border-emerald-200' },
  },
  {
    id: 'ach-pioneer-nft',
    name: 'Hundred Islands Pioneer',
    type: 'nft',
    icon: '🏝️',
    description: 'Minted soulbound explorer achievement.',
    rarity: 'legendary',
    isNft: true,
    tokenId: '42',
    themeColor: { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200' },
  },
];

const TEST_DEST_BADGES: DestinationBadge[] = [
  {
    id: 'dest-lgu',
    name: 'LGU Verified',
    category: 'official',
    icon: '🛡️',
    description: 'Verified by local tourism office.',
    themeColor: { bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200' },
  },
  {
    id: 'dest-nature',
    name: 'Scenic Coast',
    category: 'nature',
    icon: '🌊',
    description: 'Coastal landmark.',
    themeColor: { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200' },
  },
  {
    id: 'dest-culture',
    name: 'Heritage Site',
    category: 'culture',
    icon: '🏛️',
    description: 'Cultural heritage site.',
    themeColor: { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
  },
];

describe('Badges UI components (real server badge models)', () => {
  it('renders UserBadgeChip and UserBadgeIcon with accessible labels', () => {
    render(
      <div>
        <UserBadgeChip badge={TEST_USER_BADGES[0]} />
        <UserBadgeIcon badge={TEST_USER_BADGES[1]} />
      </div>,
    );
    expect(screen.getByText('Eco Guardian')).toBeTruthy();
    expect(screen.getByLabelText(/Hundred Islands Pioneer/i)).toBeTruthy();
  });

  it('renders UserBadgesRow and UserNametag only for explicit real badges', () => {
    const { container } = render(<UserBadgesRow badges={[]} />);
    expect(container.firstChild).toBeNull();

    render(<UserNametag displayName="Scout Ana" handle="ana" showHandle badges={TEST_USER_BADGES} />);
    expect(screen.getByText('Scout Ana')).toBeTruthy();
    expect(screen.getByText('@ana')).toBeTruthy();
    expect(screen.getByLabelText(/Eco Guardian/i)).toBeTruthy();
  });

  it('renders DestinationBadgeChip and DestinationBadgeList summary modal', () => {
    render(
      <div>
        <DestinationBadgeChip badge={TEST_DEST_BADGES[0]} />
        <DestinationBadgeList badges={TEST_DEST_BADGES} maxDisplay={2} />
      </div>,
    );
    expect(screen.getAllByText('LGU Verified').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('1 more badges')).toBeTruthy();
    fireEvent.click(screen.getByTitle('View destination badges summary'));
    expect(screen.getByRole('dialog', { name: 'Destination Badges Summary' })).toBeTruthy();
  });
});
