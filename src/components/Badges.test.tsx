import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import type { UserBadge, DestinationBadge } from '@/lib/achievements-api';
import {
  BadgePreviewModal,
  UserBadgeChip,
  UserBadgeIcon,
  UserBadgesRow,
  UserNametag,
  DestinationBadgeChip,
  DestinationBadgeList,
  closeBadgeModalImmediately,
} from '@/components/Badges';

const FIXTURE_USER_BADGES: UserBadge[] = [
  {
    id: 'ach-hundred-islands-pioneer',
    name: 'Hundred Islands Pioneer',
    type: 'nft',
    icon: '🏝️',
    description: 'Minted soulbound achievement for completing the Hundred Islands archipelago quest.',
    howToEarn: 'Complete 3 verified coastal checkpoints in Alaminos.',
    criteria: ['Verify 3 island checkpoints', 'Submit field log'],
    rarity: 'legendary',
    isNft: true,
    tokenId: '#0042',
    network: 'Verified',
    themeColor: {
      bg: 'bg-amber-50',
      text: 'text-amber-900',
      border: 'border-amber-300',
    },
  },
  {
    id: 'ach-eco-guardian',
    name: 'Eco-Heritage Guardian',
    type: 'achievement',
    icon: '🌿',
    description: 'Completed verified eco-tourism and heritage conservation quests.',
    howToEarn: 'Complete 5 eco-tourism quests.',
    criteria: ['Finish 5 eco quests'],
    rarity: 'rare',
    isNft: false,
    themeColor: {
      bg: 'bg-emerald-50',
      text: 'text-emerald-900',
      border: 'border-emerald-200',
    },
  },
];

const FIXTURE_DESTINATION_BADGES: DestinationBadge[] = [
  {
    id: 'dest-lgu-verified',
    name: 'LGU Verified',
    category: 'official',
    icon: '🛡️',
    description: 'Officially verified by the municipal tourism office.',
    howToEarn: 'Confirmed by LGU tourism coordinator.',
    themeColor: { bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200' },
  },
  {
    id: 'dest-coastal-gem',
    name: 'Coastal Gem',
    category: 'nature',
    icon: '🌊',
    description: 'Scenic shoreline destination.',
    themeColor: { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200' },
  },
  {
    id: 'dest-heritage-site',
    name: 'Heritage Site',
    category: 'culture',
    icon: '🏛️',
    description: 'Historic cultural landmark.',
    themeColor: { bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200' },
  },
  {
    id: 'dest-sunset-view',
    name: 'Sunset View',
    category: 'atmosphere',
    icon: '🌇',
    description: 'Known for golden-hour vistas.',
    themeColor: { bg: 'bg-orange-50', text: 'text-orange-800', border: 'border-orange-200' },
  },
  {
    id: 'dest-active-quest',
    name: 'Active Eco-Quest',
    category: 'web3',
    icon: '⚡',
    description: 'Features a live on-site quest.',
    themeColor: { bg: 'bg-purple-50', text: 'text-purple-800', border: 'border-purple-200' },
  },
];

describe('Badges System & Components', () => {
  beforeEach(() => {
    localStorage.clear();
    closeBadgeModalImmediately();
  });

  afterEach(() => {
    closeBadgeModalImmediately();
    vi.useRealTimers();
  });

  describe('UserBadgeChip & UserBadgeIcon Components', () => {
    it('renders standard achievement badge with name and icon', () => {
      const badge = FIXTURE_USER_BADGES[1];
      render(<UserBadgeChip badge={badge} />);

      expect(screen.getByText('Eco-Heritage Guardian')).toBeDefined();
      expect(screen.getByText('🌿')).toBeDefined();
      expect(screen.queryByText('NFT')).toBeNull();
    });

    it('renders Soulbound NFT badge with Verified tag and token ID', () => {
      const nftBadge = FIXTURE_USER_BADGES[0];
      render(<UserBadgeChip badge={nftBadge} showDetails />);

      expect(screen.getByText('Hundred Islands Pioneer')).toBeDefined();
      expect(screen.getByText('Verified')).toBeDefined();
      expect(screen.getByText('#0042')).toBeDefined();
    });

    it('renders Discord/Reddit-style UserBadgeIcon with accessible label and modal trigger', () => {
      const badge = FIXTURE_USER_BADGES[0];
      render(<UserBadgeIcon badge={badge} size="xs" />);

      const iconEl = screen.getByRole('button', { name: badge.name });
      expect(iconEl).toBeDefined();
      expect(iconEl.getAttribute('aria-label')).toBe(badge.name);
      expect(iconEl.getAttribute('title')).toBeNull();
    });

    it('renders UserBadgesRow containing multiple badge icons and returns null when empty', () => {
      const { container } = render(<UserBadgesRow badges={[]} size="xs" />);
      expect(container.firstChild).toBeNull();

      render(<UserBadgesRow badges={FIXTURE_USER_BADGES} size="xs" />);
      expect(screen.getByRole('button', { name: FIXTURE_USER_BADGES[0].name })).toBeDefined();
      expect(screen.getByRole('button', { name: FIXTURE_USER_BADGES[1].name })).toBeDefined();
    });
  });

  describe('UserNametag Component', () => {
    it('renders username along with specified badges in icon-only Discord/Reddit style', () => {
      const badge = FIXTURE_USER_BADGES[0];
      render(
        <UserNametag
          displayName="Juan Dela Cruz"
          handle="juandelacruz"
          badges={[badge]}
          showHandle
        />,
      );

      expect(screen.getByText('Juan Dela Cruz')).toBeDefined();
      expect(screen.getByText('@juandelacruz')).toBeDefined();
      expect(screen.getByRole('button', { name: badge.name })).toBeDefined();
    });

    it('renders full chips when iconOnly is false', () => {
      const badge = FIXTURE_USER_BADGES[0];
      render(
        <UserNametag
          displayName="Juan Dela Cruz"
          badges={[badge]}
          iconOnly={false}
        />,
      );

      expect(screen.getByText('Juan Dela Cruz')).toBeDefined();
      expect(screen.getByText(badge.name)).toBeDefined();
    });
  });

  describe('DestinationBadgeChip & List Components', () => {
    it('renders destination badge chip with icon and title', () => {
      const badge = FIXTURE_DESTINATION_BADGES[0];
      render(<DestinationBadgeChip badge={badge} />);

      expect(screen.getByText(badge.name)).toBeDefined();
      expect(screen.getByText(badge.icon)).toBeDefined();
    });

    it('renders a list of destination badges bounded by maxDisplay with remainder counter', () => {
      render(<DestinationBadgeList badges={FIXTURE_DESTINATION_BADGES} maxDisplay={3} />);

      expect(screen.getByText(FIXTURE_DESTINATION_BADGES[0].name)).toBeDefined();
      expect(screen.getByText(FIXTURE_DESTINATION_BADGES[1].name)).toBeDefined();
      expect(screen.getByText(FIXTURE_DESTINATION_BADGES[2].name)).toBeDefined();
      expect(screen.getByText('+2')).toBeDefined();
    });

    it('renders compressed icon-only destination badges without title tooltip', () => {
      const badge = FIXTURE_DESTINATION_BADGES[0];
      render(<DestinationBadgeChip badge={badge} iconOnly={true} />);

      const btn = screen.getByRole('button', { name: badge.name });
      expect(btn).toBeDefined();
      expect(btn.getAttribute('aria-label')).toBe(badge.name);
      expect(btn.getAttribute('title')).toBeNull();
      expect(screen.getByText(badge.icon)).toBeDefined();
      expect(screen.queryByText(badge.name)).toBeNull();
    });

    it('renders iconOnly destination badge list without expanding line height', () => {
      const badges = FIXTURE_DESTINATION_BADGES.slice(0, 4);
      render(<DestinationBadgeList badges={badges} maxDisplay={2} iconOnly={true} />);

      expect(screen.getByRole('button', { name: badges[0].name })).toBeDefined();
      expect(screen.getByRole('button', { name: badges[1].name })).toBeDefined();
      expect(screen.getByText('+2')).toBeDefined();
    });
  });

  describe('BadgePreviewModal & Hover Overlay Tests', () => {
    it('renders BadgePreviewModal with criteria, how to earn, and token ID', () => {
      const nftBadge = FIXTURE_USER_BADGES[0];
      render(<BadgePreviewModal badge={nftBadge} isOpen={true} onClose={() => {}} />);

      expect(screen.getByRole('dialog', { name: `${nftBadge.name} details` })).toBeDefined();
      expect(screen.getByText(nftBadge.name)).toBeDefined();
      expect(screen.getAllByText('Verified').length).toBeGreaterThan(0);
      expect(screen.getByText(nftBadge.description)).toBeDefined();
      expect(screen.getByText('Achievement Criteria')).toBeDefined();
      expect(screen.getByText(nftBadge.howToEarn!)).toBeDefined();
      expect(screen.getByText(nftBadge.tokenId!)).toBeDefined();
    });

    it('renders destination badge preview modal with LGU / eco criteria', () => {
      const destBadge = FIXTURE_DESTINATION_BADGES[0];
      render(
        <BadgePreviewModal
          badge={destBadge}
          kind="destination"
          isOpen={true}
          onClose={() => {}}
        />,
      );

      expect(screen.getByRole('dialog', { name: `${destBadge.name} details` })).toBeDefined();
      expect(screen.getByText(destBadge.name)).toBeDefined();
      expect(screen.getByText(destBadge.description)).toBeDefined();
      expect(screen.getByText(destBadge.howToEarn!)).toBeDefined();
    });

    it('opens BadgePreviewModal on click for UserBadgeIcon', () => {
      const badge = FIXTURE_USER_BADGES[0];
      render(<UserBadgeIcon badge={badge} />);

      const icon = screen.getByRole('button', { name: badge.name });
      fireEvent.click(icon);

      expect(screen.getByRole('dialog', { name: `${badge.name} details` })).toBeDefined();
      expect(screen.getByText('Achievement Criteria')).toBeDefined();
    });

    it('opens on hover and closes when mouse drifts away for UserBadgeIcon', () => {
      vi.useFakeTimers();
      const badge = FIXTURE_USER_BADGES[0];
      render(<UserBadgeIcon badge={badge} />);

      const icon = screen.getByRole('button', { name: badge.name });

      fireEvent.mouseEnter(icon);
      expect(screen.getByRole('dialog', { name: `${badge.name} details` })).toBeDefined();

      fireEvent.mouseLeave(icon);
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(screen.queryByRole('dialog', { name: `${badge.name} details` })).toBeNull();
    });

    it('opens on keyboard focus and closes on blur', () => {
      vi.useFakeTimers();
      const badge = FIXTURE_USER_BADGES[0];
      render(<UserBadgeIcon badge={badge} />);

      const icon = screen.getByRole('button', { name: badge.name });

      fireEvent.focus(icon);
      expect(screen.getByRole('dialog', { name: `${badge.name} details` })).toBeDefined();

      fireEvent.blur(icon);
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(screen.queryByRole('dialog', { name: `${badge.name} details` })).toBeNull();
    });

    it('opens BadgePreviewModal on click for DestinationBadgeChip', () => {
      const badge = FIXTURE_DESTINATION_BADGES[0];
      render(<DestinationBadgeChip badge={badge} iconOnly={true} />);

      const chip = screen.getByRole('button', { name: badge.name });
      fireEvent.click(chip);

      expect(screen.getByRole('dialog', { name: `${badge.name} details` })).toBeDefined();
      expect(screen.getByText(badge.name)).toBeDefined();
    });

    it('immediately replaces previous modal when hovering across adjacent badges without overlap', () => {
      const badge1 = FIXTURE_USER_BADGES[0];
      const badge2 = FIXTURE_USER_BADGES[1];

      render(
        <div>
          <UserBadgeIcon badge={badge1} size="xs" />
          <UserBadgeIcon badge={badge2} size="xs" />
        </div>,
      );

      const icon1 = screen.getByRole('button', { name: badge1.name });
      const icon2 = screen.getByRole('button', { name: badge2.name });

      fireEvent.mouseEnter(icon1);
      expect(screen.getByRole('dialog', { name: `${badge1.name} details` })).toBeDefined();
      expect(screen.queryByRole('dialog', { name: `${badge2.name} details` })).toBeNull();

      fireEvent.mouseEnter(icon2);
      expect(screen.getByRole('dialog', { name: `${badge2.name} details` })).toBeDefined();
      expect(screen.queryByRole('dialog', { name: `${badge1.name} details` })).toBeNull();
    });
  });
});
