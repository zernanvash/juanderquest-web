import type { RouteModel } from '@/lib/api';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/** Build a GPX 1.1 XML string from a Valhalla RouteModel for offline GPS export. */
export function buildRouteGpx(route: RouteModel, routeName: string): string {
  const safeName = escapeXml(routeName.trim() || 'JuanDerQuest Route');
  const trkpts = route.coordinates
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng))
    .map(([lat, lng]) => `      <trkpt lat="${lat.toFixed(6)}" lon="${lng.toFixed(6)}" />`)
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="JuanDerQuest" xmlns="http://www.topografix.com/GPX/1/1">',
    '  <trk>',
    `    <name>${safeName}</name>`,
    '    <trkseg>',
    trkpts,
    '    </trkseg>',
    '  </trk>',
    '</gpx>',
  ].join('\n');
}
