import { describe, expect, it } from 'vitest';
import { buildRouteGpx } from './gpx';
import type { RouteModel } from './api';

describe('buildRouteGpx', () => {
  it('builds valid GPX 1.1 XML with escaped route name and trackpoints', () => {
    const route: RouteModel = {
      summary: {
        distanceKm: 12.4,
        durationSeconds: 900,
        durationFormatted: '15 mins',
        costing: 'auto',
        hasCrowdDiversion: false,
        engine: 'valhalla',
      },
      coordinates: [
        [16.0218, 120.2319],
        [16.2045, 120.0435],
      ],
      maneuvers: [],
    };

    const xml = buildRouteGpx(route, 'Bolinao & Patar <Coast>');
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<name>Bolinao &amp; Patar &lt;Coast&gt;</name>');
    expect(xml).toContain('<trkpt lat="16.021800" lon="120.231900" />');
    expect(xml).toContain('<trkpt lat="16.204500" lon="120.043500" />');
  });
});
