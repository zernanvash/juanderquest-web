import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { api, fetchSpotsMapViewport, searchSpotsTypeahead } from '@/lib/api';
import { MapMarkerLegend, resolveSpotMarkerKind } from '@/components/map/VectorMapCanvas';

describe('Map viewport /spots/map, /spots/search, and DONE toggle (Plan 129 WP-3)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches viewport markers and server clusters from GET /spots/map', async () => {
    const getSpy = vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          markers: [
            {
              id: 'spot-1',
              slug: 'test-spot',
              name: 'Test Spot',
              description: 'Desc',
              category: 'nature_outdoors',
              municipality: 'Alaminos',
              gps_lat: 16.2,
              gps_lng: 120.04,
              marker_kind: 'quest_done',
            },
          ],
          clusters: [{ id: 'c1', lat: 16.1, lng: 120.2, count: 14 }],
        },
        meta: { total: 15 },
      },
    } as any);

    const res = await fetchSpotsMapViewport({ bbox: '119.5,15.4,121.1,16.6', zoom: 10.4 });
    expect(getSpy).toHaveBeenCalledWith(
      '/spots/map',
      expect.objectContaining({
        params: expect.objectContaining({ bbox: '119.5,15.4,121.1,16.6', zoom: 10 }),
      }),
    );
    expect(res.markers).toHaveLength(1);
    expect(res.markers[0].markerKind).toBe('quest_done');
    expect(resolveSpotMarkerKind(res.markers[0])).toBe('quest_done');
    expect(res.clusters).toEqual([{ id: 'c1', lat: 16.1, lng: 120.2, count: 14, categories: undefined }]);
    expect(res.total).toBe(15);
  });

  it('queries GET /spots/search for typeahead queries >= 2 chars', async () => {
    const getSpy = vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        success: true,
        data: [
          {
            id: 'spot-2',
            slug: 'bolinao-falls',
            name: 'Bolinao Falls',
            description: 'Waterfall',
            category: 'nature_outdoors',
            municipality: 'Bolinao',
            gps_lat: 16.3,
            gps_lng: 119.9,
          },
        ],
      },
    } as any);

    expect(await searchSpotsTypeahead('a')).toEqual([]);
    expect(getSpy).not.toHaveBeenCalled();

    const spots = await searchSpotsTypeahead('Bolinao', 8);
    expect(getSpy).toHaveBeenCalledWith(
      '/spots/search',
      expect.objectContaining({ params: { q: 'Bolinao', limit: 8 } }),
    );
    expect(spots).toHaveLength(1);
    expect(spots[0].name).toBe('Bolinao Falls');
  });

  it('renders and toggles the DONE chip inside MapMarkerLegend', () => {
    const onToggle = vi.fn();
    render(
      <MapMarkerLegend
        spots={[]}
        showDoneQuests={true}
        onToggleDoneQuests={onToggle}
      />,
    );
    const toggle = screen.getByTestId('map-done-toggle');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
