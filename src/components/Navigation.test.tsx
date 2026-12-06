import { describe, expect, it, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Navigation } from './Navigation';

// Mock next/navigation
const mockRouter = {
  push: vi.fn(),
  replace: vi.fn(),
  prefetch: vi.fn(),
  back: vi.fn(),
};

let currentPathname = '/dashboard';

vi.mock('next/navigation', () => ({
  usePathname: () => currentPathname,
  useRouter: () => mockRouter,
}));

// Mock auth
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    user: {
      id: 'traveler-1',
      displayName: 'Vash',
      handle: '@vash',
      points: 120,
      role: 'traveler',
    },
    logout: vi.fn(),
    loginWithSignature: vi.fn(),
    loginDemo: vi.fn(),
    guestLogin: vi.fn(),
  }),
  adminHandoffUrl: () => 'https://admin.juanderquest.app',
}));

// Mock API
vi.mock('@/lib/api', () => ({
  fetchMerchantMe: vi.fn().mockResolvedValue({ has_merchant: false }),
  api: { get: vi.fn().mockResolvedValue({ data: { success: true, data: { balance: 0, items: [] } } }) },
}));

const notificationsApi = vi.hoisted(() => ({
  getNotifications: vi.fn(),
  markNotificationRead: vi.fn().mockResolvedValue(undefined),
  markAllNotificationsRead: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/notifications-api', () => notificationsApi);


describe('Navigation Red Notification Indicators', () => {
  beforeEach(() => {
    localStorage.clear();
    currentPathname = '/dashboard';
    vi.clearAllMocks();
    notificationsApi.getNotifications.mockResolvedValue([{
      id: '00000000-0000-4000-8000-000000000001', kind: 'quest_funding', title: 'Quest funding ready',
      message: 'This quest is funded and accepting travelers.', href: '/quests/test-quest',
      created_at: '2026-10-17T00:00:00.000Z', read: false,
    }]);
  });

  it('loads durable funding alerts for the signed-in traveler and marks the selected alert read', async () => {
    render(<Navigation><div>Content</div></Navigation>);
    fireEvent.click(screen.getAllByLabelText('Notifications and Activity')[0]);
    const alerts = await screen.findAllByText('Quest funding ready');
    const alert = alerts[0];
    expect(alerts.length).toBeGreaterThan(0);
    fireEvent.click(alert.closest('a')!);
    expect(notificationsApi.markNotificationRead).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001');
  });

  it('renders the global omnibox search bar and no App-only trap badges (Plan 129 WP-2)', () => {
    render(<Navigation><div>Content</div></Navigation>);
    expect(screen.getByRole('search')).toBeTruthy();
    expect(screen.getByPlaceholderText(/search spots, quests, people/i)).toBeTruthy();
    expect(screen.queryByText('App')).toBeNull();
  });

  // Plan 126a: no hardcoded notifications or "news" dots. A menu dot appears only for a real unread
  // notification whose link points into that page (the mock has one unread alert under /quests).
  it('shows a red dot on Quests only for a real unread notification, never on JuanChoice', async () => {
    render(<Navigation><div>Content</div></Navigation>);
    const questsIndicator = await screen.findByTestId('notif-indicator-quests');
    expect(questsIndicator.getAttribute('aria-label')).toBe('New updates available');
    expect(screen.queryByTestId('notif-indicator-choice')).toBeNull();
    expect(screen.queryByTestId('notif-indicator-dashboard')).toBeNull();
  });

  it('shows no dots and no badge when there are no real notifications', async () => {
    notificationsApi.getNotifications.mockResolvedValue([]);
    render(<Navigation><div>Content</div></Navigation>);
    await waitFor(() => expect(notificationsApi.getNotifications).toHaveBeenCalled());
    expect(screen.queryByTestId('notif-indicator-quests')).toBeNull();
    expect(screen.queryByTestId('bottom-notif-indicator-quests')).toBeNull();
    expect(screen.queryByText('Hundred Islands Trail Quest')).toBeNull();
    expect(screen.queryByText('Community DAO Proposal #2')).toBeNull();
  });

  it('renders the real-notification dot inside the mobile drawer and bottom bar', async () => {
    render(
      <Navigation sidePanel={<div>Highlights Panel</div>} sidePanelTitle="Explorer Highlights">
        <div>Content</div>
      </Navigation>
    );
    fireEvent.click(screen.getByLabelText('Open navigation menu'));
    expect(await screen.findByTestId('drawer-notif-indicator-quests')).toBeTruthy();
    expect(screen.queryByTestId('drawer-notif-indicator-choice')).toBeNull();
    expect(screen.getByTestId('bottom-notif-indicator-quests')).toBeTruthy();
    const sidePanelIndicator = screen.getByTestId('sidepanel-drawer-notif-indicator');
    expect(sidePanelIndicator.getAttribute('aria-label')).toBe('New highlights');
  });

  it('hides the dot on the page you are already on', async () => {
    currentPathname = '/quests';
    render(<Navigation><div>Content</div></Navigation>);
    await waitFor(() => expect(notificationsApi.getNotifications).toHaveBeenCalled());
    expect(screen.queryByTestId('notif-indicator-quests')).toBeNull();
    expect(screen.queryByTestId('drawer-notif-indicator-quests')).toBeNull();
  });

  it('clears all notification indicators when Mark All Read is clicked', async () => {
    render(<Navigation><div>Content</div></Navigation>);
    await screen.findByTestId('notif-indicator-quests');
    fireEvent.click(screen.getByLabelText('Notifications and Activity'));
    fireEvent.click(screen.getAllByText('Mark all read')[0]);
    await waitFor(() => {
      expect(screen.queryByTestId('notif-indicator-quests')).toBeNull();
      expect(screen.queryByTestId('bottom-notif-indicator-quests')).toBeNull();
    });
  });

  it('clears sidepanel drawer indicator when sidepanel button is opened', async () => {
    render(
      <Navigation sidePanel={<div>Highlights Panel</div>} sidePanelTitle="Explorer Highlights">
        <div>Content</div>
      </Navigation>
    );

    // Open mobile drawer
    fireEvent.click(screen.getByLabelText('Open navigation menu'));
    expect(screen.getByTestId('sidepanel-drawer-notif-indicator')).toBeTruthy();

    // Click Explorer Highlights button
    const highlightsBtn = screen.getByRole('button', { name: /explorer highlights/i });
    fireEvent.click(highlightsBtn);

    // Reopen drawer
    fireEvent.click(screen.getByLabelText('Open navigation menu'));

    // Sidepanel indicator should now be cleared as visited
    expect(screen.queryByTestId('sidepanel-drawer-notif-indicator')).toBeNull();
  });

  it('does not render "About Project" or "My Submissions" in drawer or nav groups', () => {
    render(<Navigation><div>Content</div></Navigation>);
    expect(screen.queryByText('About Project')).toBeNull();
    expect(screen.queryByText('My Submissions')).toBeNull();
  });
});
