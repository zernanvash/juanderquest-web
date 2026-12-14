import React from 'react';
import { cleanup, render, screen, waitFor, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HiddenGemHighlights } from './HiddenGemHighlights';
const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api', () => ({ api: { get: mocks.get } }));
vi.mock('./DestinationMedia', () => ({ DestinationMedia: () => <div>Destination photo</div> }));
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
afterEach(cleanup);
beforeEach(() => { mocks.get.mockReset(); });
const data = [{ id: 'gem-one', name: 'Test Cove', municipality: 'Test municipality', reason: 'Matches your travel interests', crowd_status: 'unknown' }];
describe('Hidden Gem promotional card', () => {
  it('renders one recommendation with truthful crowd copy and destination link', async () => {
    mocks.get.mockResolvedValue({ data: { success: true, data } });
    render(<HiddenGemHighlights actorId="one" />);
    await screen.findByText('Test Cove');
    expect(screen.getByRole('heading', { name: 'Featured Hidden Gem' })).toBeTruthy();
    expect(screen.getByText('Hidden gem')).toBeTruthy(); // legacy payload: no badge_label
    expect(screen.getByText('Crowd level unknown')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Explore this place' }).getAttribute('href')).toBe('/spots/gem-one');
    expect(screen.getByText(/Not sponsored/)).toBeTruthy();
  });
  it('shows empty state rather than a famous fallback', async () => {
    mocks.get.mockResolvedValue({ data: { success: true, data: [] } });
    render(<HiddenGemHighlights />);
    expect(await screen.findByText(/No eligible hidden gems/)).toBeTruthy();
  });
  it('offers retry after failure', async () => {
    mocks.get.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ data: { success: true, data } });
    render(<HiddenGemHighlights />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Test Cove')).toBeTruthy();
  });
  it('clears previous actor results while a different account loads', async () => {
    mocks.get.mockResolvedValueOnce({ data: { success: true, data } });
    const view = render(<HiddenGemHighlights actorId="one" />);
    await screen.findByText('Test Cove');
    mocks.get.mockImplementation(() => new Promise(() => {}));
    view.rerender(<HiddenGemHighlights actorId="two" />);
    await waitFor(() => expect(screen.queryByText('Test Cove')).toBeNull());
    expect(screen.getByText(/Finding discovery picks/)).toBeTruthy();
  });
});

describe('Plan 71 spotlight', () => {
  const picks = [
    { id: 'gem-one', name: 'Test Cove', municipality: 'Bolinao', reason: 'Discover somewhere different', crowd_status: 'quiet' },
    { id: 'gem-two', name: 'Second Falls', municipality: 'Sison', reason: 'Matches your travel interests', crowd_status: 'moderate' },
  ];
  it('cycles picks, reports the featured one and shows distance only with the traveler GPS', async () => {
    mocks.get.mockResolvedValue({ data: { success: true, data: picks } });
    const featured = vi.fn();
    const spots = [{ id: 'gem-one', gpsLat: 16.38, gpsLng: 119.9, category: 'nature_outdoors' }] as never;
    const view = render(<HiddenGemHighlights spots={spots} onFeaturedChange={featured} />);
    await screen.findByText('Test Cove');
    expect(screen.queryByText(/away/)).toBeNull();
    expect(featured).toHaveBeenLastCalledWith('gem-one');
    expect(screen.getByRole('link', { name: 'View on map' }).getAttribute('href')).toBe('/map?spot=gem-one');

    view.rerender(<HiddenGemHighlights spots={spots} onFeaturedChange={featured} userCoords={{ lat: 16.38, lng: 119.95 }} />);
    expect(screen.getByText(/km away/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next hidden gem' }));
    expect(screen.getByText('Second Falls')).toBeTruthy();
    expect(featured).toHaveBeenLastCalledWith('gem-two');
  });
});

describe('Plan 136 featured_hidden_gem_v2 payload', () => {
  const v2 = [
    {
      id: 'spot-bolinao-falls', slug: 'bolinao-falls-1', name: 'Bolinao Falls 1', municipality: 'Bolinao',
      crowd_status: 'estimated_quiet', is_hidden_gem: true, badge_label: 'FEATURED · HIDDEN GEM',
      reason: '4.2 km away · Quiet right now', distance_km: 4.2, has_active_quest: true,
    },
    {
      id: 'spot-landmark', name: 'Big Landmark', municipality: 'Dagupan', crowd_status: 'unknown',
      is_hidden_gem: false, badge_label: 'FEATURED', reason: 'Near Dagupan', distance_km: null,
    },
  ];
  it('renders the badge, reason, server distance and quest pill, links by slug and reports data[0]', async () => {
    mocks.get.mockResolvedValue({ data: { success: true, data: v2 } });
    const top = vi.fn();
    render(<HiddenGemHighlights onTopPickChange={top} />);
    expect(await screen.findByText('FEATURED · HIDDEN GEM')).toBeTruthy();
    expect(screen.getByText('4.2 km away · Quiet right now')).toBeTruthy();
    expect(screen.getByText("4.2 km away ·")).toBeTruthy();
    expect(screen.getByText('Active quest')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Explore this place' }).getAttribute('href')).toBe('/spots/bolinao-falls-1');
    expect(top).toHaveBeenLastCalledWith('spot-bolinao-falls');

    fireEvent.click(screen.getByRole('button', { name: 'Next hidden gem' }));
    expect(screen.getByText('FEATURED')).toBeTruthy();
    expect(screen.queryByText('Active quest')).toBeNull();
    expect(top).toHaveBeenLastCalledWith('spot-bolinao-falls');
  });
  it('sends GPS rounded to 2 decimals, and nothing without GPS', async () => {
    mocks.get.mockResolvedValue({ data: { success: true, data: v2 } });
    const view = render(<HiddenGemHighlights />);
    await screen.findByText('Bolinao Falls 1');
    expect(mocks.get.mock.calls[0][1].params).toBeUndefined();
    view.rerender(<HiddenGemHighlights userCoords={{ lat: 16.38912, lng: 119.90456 }} />);
    await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(2));
    expect(mocks.get.mock.calls[1][1].params).toEqual({ lat: 16.39, lng: 119.9 });
    expect(screen.getByText('Bolinao Falls 1')).toBeTruthy();
  });
});
