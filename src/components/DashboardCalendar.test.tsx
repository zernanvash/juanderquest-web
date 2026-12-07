import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DashboardCalendar,
  countdownLabel,
  manilaDateString,
  projectEvents,
  type CalendarEvent,
} from './DashboardCalendar';
import { api } from '@/lib/api';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const SAMPLE_EVENTS: CalendarEvent[] = [
  {
    id: 'fest-bangus',
    title: 'Bangus Festival',
    date: '2026-10-18',
    endDate: '2026-10-24',
    municipality: 'Dagupan',
    mapArea: 'Dagupan',
    category: 'festival',
    description: 'Annual milkfish celebration.',
  },
  {
    id: 'round-oneoff',
    title: 'Finished Round',
    date: '2026-10-20',
    endDate: '2026-10-25',
    municipality: 'Pangasinan',
    category: 'dao_voting',
    description: 'One-off voting round.',
  },
];

describe('calendar dates', () => {
  it('uses the Manila date, not the browser zone', () => {
    expect(manilaDateString(new Date('2026-10-30T17:30:00Z'))).toBe('2026-10-31');
  });

  it('rolls annual events forward and drops finished one-off events', () => {
    const events = projectEvents(SAMPLE_EVENTS, '2026-11-02');
    const bangus = events.find((ev) => ev.id === 'fest-bangus')!;
    expect([bangus.date, bangus.endDate]).toEqual(['2027-10-18', '2027-10-24']);
    expect(events.some((ev) => ev.id === 'round-oneoff')).toBe(false);
  });

  it('labels countdowns', () => {
    const ev = { ...SAMPLE_EVENTS[0], date: '2026-10-31', endDate: undefined };
    expect(countdownLabel(ev, '2026-10-30')).toBe('Tomorrow');
    expect(countdownLabel(ev, '2026-10-31')).toBe('Today');
    expect(countdownLabel({ ...ev, date: '2026-11-04' }, '2026-10-30')).toBe('In 5 days');
    expect(countdownLabel({ ...ev, date: '2026-10-28', endDate: '2026-11-01' }, '2026-10-30')).toBe('Happening now');
  });
});

describe('DashboardCalendar (live GET /calendar/festivals)', () => {
  it('loads live festivals from GET /calendar/festivals and collapses to upcoming strip on demand', async () => {
    const getSpy = vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        data: [
          {
            id: 'fest-1',
            name: 'Sison Watershed Fiesta',
            municipality: 'Sison',
            starts_on: '2026-10-31',
            ends_on: '2026-10-31',
          },
          {
            id: 'fest-2',
            name: 'Dasol Salt Festival',
            municipality: 'Dasol',
            starts_on: '2026-11-05',
            ends_on: '2026-11-06',
          },
        ],
      },
    } as any);

    render(<DashboardCalendar today="2026-10-30" />);

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/calendar/festivals', { params: { year: 2026 } });
    });

    expect(screen.getByRole('button', { name: 'Previous month' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse calendar' }));

    const strip = screen.getByRole('list', { name: 'Upcoming events' });
    expect(strip.querySelectorAll('li')).toHaveLength(2);
    expect(screen.getByText('Sison Watershed Fiesta')).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Sison/ })[0].getAttribute('href')).toBe('/map?area=Sison');
  });
});
