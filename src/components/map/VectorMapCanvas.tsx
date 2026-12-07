'use client';

import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import type { Map as MapLibreMap, GeoJSONSource, MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  AdminAreaDetailModel,
  SpotMarkerKind,
  SpotModel,
  fetchAdminAreas,
  fetchAdminAreaDetail,
  fetchAdminAreaShape,
  fetchAdminAreaSpots,
} from '@/lib/api';
import { buildInvertedMask } from '@/lib/map-mask';
import { isPointInsideGeometry } from '@/lib/map-geometry';
import { SpotPostingPin } from '@/lib/spot-posting';
import { MapPin, Navigation, Eye, Award, Store } from 'lucide-react';
import Link from 'next/link';
import { appRoutes } from '@/lib/routes';

export const PIN_IMAGE_IDS = {
  spot: 'jdq-pin-spot',
  merchant: 'jdq-pin-merchant',
  quest: 'jdq-pin-quest',
  quest_done: 'jdq-pin-quest-done',
  selected: 'jdq-pin-selected',
  slimmer: 'jdq-pin-slimmer',
} as const;

export const SPOT_PIN_ICON_EXPRESSION = [
  'match',
  ['get', 'marker_kind'],
  'quest',
  PIN_IMAGE_IDS.quest,
  'quest_done',
  PIN_IMAGE_IDS.quest_done,
  'merchant',
  PIN_IMAGE_IDS.merchant,
  PIN_IMAGE_IDS.spot,
] as const;

export function resolveSpotMarkerKind(
  spot: Pick<SpotModel, 'markerKind' | 'isLocalPartner' | 'localPartner' | 'activeQuestCount' | 'questId'>,
): SpotMarkerKind {
  if (
    spot.markerKind === 'quest' ||
    spot.markerKind === 'quest_done' ||
    spot.markerKind === 'merchant' ||
    spot.markerKind === 'spot'
  ) {
    return spot.markerKind;
  }
  if ((spot.activeQuestCount ?? 0) > 0 || Boolean(spot.questId)) {
    return 'quest';
  }
  if (spot.isLocalPartner || spot.localPartner != null) {
    return 'merchant';
  }
  return 'spot';
}

export function mergeAreaSpotMarkerMetadata(areaSpots: SpotModel[], catalogSpots: SpotModel[]): SpotModel[] {
  if (!catalogSpots.length) return areaSpots;
  const byId = new Map(catalogSpots.map((spot) => [spot.id, spot]));
  return areaSpots.map((areaSpot) => {
    const match = byId.get(areaSpot.id);
    if (!match) return areaSpot;
    return {
      ...areaSpot,
      markerKind: match.markerKind ?? areaSpot.markerKind,
      isLocalPartner: match.isLocalPartner ?? areaSpot.isLocalPartner,
      merchantId: match.merchantId ?? areaSpot.merchantId ?? null,
      merchantName: match.merchantName ?? areaSpot.merchantName ?? null,
      localPartner: match.localPartner ?? areaSpot.localPartner ?? null,
      activeQuestCount: match.activeQuestCount ?? areaSpot.activeQuestCount,
      activeQuestIds: match.activeQuestIds ?? areaSpot.activeQuestIds,
    };
  });
}

export function hasLocalPartnerMarkers(spots: SpotModel[]): boolean {
  return spots.some(
    (s) => s.markerKind === 'merchant' || s.isLocalPartner === true || s.localPartner != null,
  );
}

export function MapMarkerLegend({
  spots,
  showDoneQuests,
  onToggleDoneQuests,
}: {
  spots: SpotModel[];
  showDoneQuests?: boolean;
  onToggleDoneQuests?: () => void;
}) {
  const showLocalPartner = hasLocalPartnerMarkers(spots);
  return (
    <div
      data-testid="map-marker-legend"
      aria-label="Map marker legend"
      className="pointer-events-auto inline-flex flex-wrap items-center gap-2 rounded-2xl border border-[#E3DFD5] bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[#2C221E] shadow-md backdrop-blur-md"
    >
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#2D6A4F] ring-1 ring-[#1B4332]" />
        <span>Destination</span>
      </span>
      {showLocalPartner ? (
        <span className="inline-flex items-center gap-1.5" data-testid="legend-local-partner">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#D97706] ring-1 ring-[#92400E]" />
          <span>Local Partner</span>
        </span>
      ) : null}
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#FFB703] ring-1 ring-[#582F0E]" />
        <span>Quest Available</span>
      </span>
      {onToggleDoneQuests ? (
        <button
          type="button"
          onClick={onToggleDoneQuests}
          aria-pressed={Boolean(showDoneQuests)}
          data-testid="map-done-toggle"
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black uppercase tracking-wider border transition cursor-pointer ${
            showDoneQuests
              ? 'bg-[#2D6A4F]/15 text-[#1B4332] border-[#2D6A4F]/40'
              : 'bg-stone-100 text-stone-500 border-stone-300'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${showDoneQuests ? 'bg-[#64748B]' : 'bg-stone-400'}`}
          />
          <span>DONE</span>
        </button>
      ) : null}
    </div>
  );
}

type PinVariant = 'spot' | 'merchant' | 'quest' | 'quest_done';

export function registerHierarchicalPinImages(
  map: { hasImage: (name: string) => boolean; addImage: (name: string, image: ImageData) => unknown },
) {
  const registerPinImage = (
    name: string,
    width: number,
    height: number,
    selected: boolean,
    variant: PinVariant,
  ) => {
    if (map.hasImage(name)) return;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cx = width / 2;
    const cy = selected ? 12 : variant === 'quest' ? 11 : 10;

    // Subtle ground drop shadow
    ctx.beginPath();
    ctx.ellipse(cx, height - 2, selected ? 6 : 5, selected ? 1.8 : 1.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = selected ? 'rgba(0, 0, 0, 0.30)' : 'rgba(0, 0, 0, 0.22)';
    ctx.fill();

    if (selected) {
      ctx.beginPath();
      ctx.arc(cx, cy, 11.2, 0, Math.PI * 2);
      ctx.strokeStyle = '#FFB703';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    const palette =
      variant === 'quest'
        ? { fill: '#FFB703', stroke: '#582F0E', center: '#582F0E' }
        : variant === 'quest_done'
          ? { fill: '#64748B', stroke: '#334155', center: '#FFFFFF' }
          : variant === 'merchant'
            ? { fill: '#D97706', stroke: '#78350F', center: '#FFFFFF' }
            : { fill: '#2D6A4F', stroke: '#1B4332', center: '#FFFFFF' };

    const path = new Path2D(
      selected
        ? 'M13 2C7.47715 2 3 6.47715 3 12C3 19.2 11.6 27.8 12.3 28.5C12.7 28.9 13.3 28.9 13.7 28.5C14.4 27.8 23 19.2 23 12C23 6.47715 18.5228 2 13 2Z'
        : 'M10 1C5.02944 1 1 5.02944 1 10C1 16.5 8.8 24.2 9.4 24.8C9.75 25.1 10.25 25.1 10.6 24.8C11.2 24.2 19 16.5 19 10C19 5.02944 14.9706 1 10 1Z',
    );
    ctx.fillStyle = palette.fill;
    ctx.fill(path);
    ctx.strokeStyle = palette.stroke;
    ctx.lineWidth = selected ? 1.8 : 1.5;
    ctx.lineJoin = 'round';
    ctx.stroke(path);

    if (variant === 'merchant') {
      // Compact storefront square center glyph to distinguish partner spots from base pins.
      ctx.fillStyle = palette.center;
      ctx.fillRect(cx - 3.2, cy - 2.6, 6.4, 5.2);
    } else if (variant === 'quest') {
      // Diamond quest emblem center.
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx + 3.6, cy);
      ctx.lineTo(cx, cy + 4);
      ctx.lineTo(cx - 3.6, cy);
      ctx.closePath();
      ctx.fillStyle = palette.center;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, selected ? 3.8 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = palette.center;
      ctx.fill();
    }

    const imgData = ctx.getImageData(0, 0, width, height);
    map.addImage(name, imgData);
  };

  registerPinImage(PIN_IMAGE_IDS.spot, 20, 28, false, 'spot');
  registerPinImage(PIN_IMAGE_IDS.merchant, 20, 28, false, 'merchant');
  registerPinImage(PIN_IMAGE_IDS.quest, 20, 28, false, 'quest');
  registerPinImage(PIN_IMAGE_IDS.quest_done, 20, 28, false, 'quest_done');
  registerPinImage(PIN_IMAGE_IDS.slimmer, 20, 28, false, 'spot');
  registerPinImage(PIN_IMAGE_IDS.selected, 26, 34, true, 'spot');
}

export interface VectorMapCanvasProps {
  selectedAreaId: string | null;
  allSpots?: SpotModel[];
  onSelectArea: (areaId: string) => void;
  onSelectSpot: (spot: SpotModel) => void;
  onClearArea: () => void;
  onAreaDetailLoaded?: (detail: AdminAreaDetailModel) => void;
  /** Reports the focused area's destination ids and boundary (null when focus clears). */
  onAreaContentLoaded?: (content: { spotIds: string[]; geometry: any } | null) => void;
  // Pin placement support
  pinPlacementActive?: boolean;
  onDropPin?: (pin: SpotPostingPin) => void;
  draftPin?: SpotPostingPin | null;
  /** Map centre after each move (Plan 70: the posting crosshair aims here). */
  onCenterChange?: (center: { lat: number; lng: number; zoom: number }) => void;
  /** Viewport bbox + zoom after initial load and camera moves (Plan 129 WP-3). */
  onViewportChange?: (viewport: { bbox: string; zoom: number }) => void;
  // User location
  userLocation?: { lat: number; lng: number; accuracy: number } | null;
  /** Trip or trail drawn on top of the map: a route line and numbered points (Plan 64). */
  overlay?: MapOverlay | null;
}

export interface MapOverlay {
  /** [lng, lat] pairs in travel order. */
  line: [number, number][];
  points?: { lng: number; lat: number; label: string; kind: 'start' | 'end' | 'detour' | 'stop' | 'done' }[];
}

const PANGASINAN_CENTER: [number, number] = [120.33, 16.03]; // [lng, lat] for MapLibre
const FADE_MS = 350; // highlight + dimming fade (owner: smoother focus-out)
const FOCUS_EASE_MS = 750; // camera ease when focusing in/out

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

interface HoverCardState {
  spot: SpotModel;
  x: number;
  y: number;
  containerWidth: number;
  questCount?: number;
}

/** Keeps a ref pointing at the latest value without writing refs during render. */
function useLatestRef<T>(value: T) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

export function VectorMapCanvas({
  selectedAreaId,
  allSpots = [],
  onSelectArea,
  onSelectSpot,
  onClearArea,
  onAreaDetailLoaded,
  onAreaContentLoaded,
  pinPlacementActive = false,
  onDropPin,
  draftPin,
  onCenterChange,
  onViewportChange,
  userLocation,
  overlay,
}: VectorMapCanvasProps) {
  const onViewportChangeRef = useLatestRef(onViewportChange);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [activeAreaSpots, setActiveAreaSpots] = useState<SpotModel[]>([]);
  const activeAreaSpotsRef = useLatestRef<SpotModel[]>(activeAreaSpots);

  // Selected area geometry for D7 click-away boundary check
  const activeAreaGeometryRef = useRef<any | null>(null);
  const overviewCameraRef = useRef<{ center: [number, number]; zoom: number; bearing: number; pitch: number } | null>(null);
  const selectedAreaIdRef = useLatestRef<string | null>(selectedAreaId);

  // Hover card state for D8
  const [hoverCard, setHoverCard] = useState<HoverCardState | null>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [hoveredSpotId, setHoveredSpotId] = useState<string | null>(null);

  // Store callback handlers in refs so map initialization never tears down on parent re-renders
  const onSelectAreaRef = useLatestRef(onSelectArea);
  const onSelectSpotRef = useLatestRef(onSelectSpot);
  const onClearAreaRef = useLatestRef(onClearArea);
  const onAreaDetailLoadedRef = useLatestRef(onAreaDetailLoaded);
  const onAreaContentLoadedRef = useLatestRef(onAreaContentLoaded);
  const pinPlacementActiveRef = useLatestRef(pinPlacementActive);
  const onDropPinRef = useLatestRef(onDropPin);
  const onCenterChangeRef = useLatestRef(onCenterChange);
  const allSpotsRef = useLatestRef(allSpots);

  const [loadingShape, setLoadingShape] = useState(false);
  const moveEndTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize MapLibre ONCE on mount
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let isCancelled = false;

    async function initMap() {
      const maplibregl = (await import('maplibre-gl')).default;
      if (isCancelled || !containerRef.current) return;

      const origin = typeof window !== 'undefined' ? window.location.origin : '';

      // Build style at runtime with absolute URLs for tiles & glyphs
      let resolvedStyle: any = '/map/style.json';
      try {
        const styleRes = await fetch('/map/style.json');
        if (styleRes.ok) {
          const styleJson = await styleRes.json();
          if (styleJson.sources?.openmaptiles?.tiles) {
            styleJson.sources.openmaptiles.tiles = styleJson.sources.openmaptiles.tiles.map((t: string) =>
              t.startsWith('/') ? `${origin}${t}` : t
            );
          }
          if (styleJson.glyphs && styleJson.glyphs.startsWith('/')) {
            styleJson.glyphs = `${origin}${styleJson.glyphs}`;
          }
          resolvedStyle = styleJson;
        }
      } catch (err) {
        console.warn('[vector-map] Could not fetch style.json for runtime absolute URL rewrite; using fallback transformRequest', err);
      }

      if (isCancelled || !containerRef.current) return;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: resolvedStyle,
        center: PANGASINAN_CENTER,
        zoom: 9.5,
        minZoom: 6,
        maxZoom: 18,
        maxBounds: [
          [114.0, 4.0],
          [127.0, 22.0],
        ],
        attributionControl: false,
        transformRequest: (url: string) => {
          if (url.startsWith('/vt/') || url.startsWith('/map/')) {
            return { url: `${origin}${url}` };
          }
          return { url };
        },
      });

      map.addControl(
        new maplibregl.AttributionControl({
          compact: true,
        }),
        'bottom-right'
      );

      map.addControl(new maplibregl.NavigationControl({ showCompass: true, showZoom: true }), 'bottom-right');

      map.on('error', (e) => {
        console.error('[vector-map-error]', e.error ? e.error.message : e);
      });

      let layersAdded = false;
      const setupLayersAndPlaces = () => {
        if (isCancelled || layersAdded) return;
        if (!map.getSource('openmaptiles')) return;
        layersAdded = true;
        mapRef.current = map;
        if (typeof window !== 'undefined') {
          (window as any).__jdqVectorMap = map;
          (window as any).__jdqSelectArea = (areaId: string) => onSelectAreaRef.current(areaId);
          (window as any).__jdqClearArea = () => onClearAreaRef.current();
        }

        // Synchronously draw JDQ teardrop pin icons to canvas ImageData (D9)
        registerHierarchicalPinImages(map);

        // Add places GeoJSON source for clickable towns and barangays
        if (!map.getSource('admin-places')) {
          map.addSource('admin-places', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
        }

        // Add selected area mask & highlight layers
        if (!map.getSource('selected-area-shape')) {
          map.addSource('selected-area-shape', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
        }

        if (!map.getSource('selected-area-mask')) {
          map.addSource('selected-area-mask', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
        }

        // Layer: Inverted dimming mask
        if (!map.getLayer('selected-area-mask-fill')) {
          map.addLayer({
            id: 'selected-area-mask-fill',
            type: 'fill',
            source: 'selected-area-mask',
            paint: {
              'fill-color': '#000000',
              'fill-opacity': 0.35,
              'fill-opacity-transition': { duration: FADE_MS, delay: 0 },
            } as any,
          });
        }

        // Layer: Selected area fill
        if (!map.getLayer('selected-area-fill')) {
          map.addLayer({
            id: 'selected-area-fill',
            type: 'fill',
            source: 'selected-area-shape',
            paint: {
              'fill-color': '#2D6A4F',
              'fill-opacity': 0.14,
              'fill-opacity-transition': { duration: FADE_MS, delay: 0 },
            } as any,
          });
        }

        // Layer: Selected area boundary outline
        if (!map.getLayer('selected-area-stroke')) {
          map.addLayer({
            id: 'selected-area-stroke',
            type: 'line',
            source: 'selected-area-shape',
            paint: {
              'line-color': '#2D6A4F',
              'line-width': 2.5,
              'line-opacity': 0.9,
              'line-opacity-transition': { duration: FADE_MS, delay: 0 },
            } as any,
          });
        }

        // Layer: Clickable place symbols (name without (N) count badge per D11)
        if (!map.getLayer('place-labels')) {
          map.addLayer({
            id: 'place-labels',
            type: 'symbol',
            source: 'admin-places',
            layout: {
              'text-field': ['get', 'name'],
              'text-font': ['Noto Sans Bold'],
              'text-size': [
                'interpolate',
                ['linear'],
                ['zoom'],
                8, 11,
                12, 14,
                16, 16,
              ],
              'text-anchor': 'center',
              'text-offset': [0, 0],
              'text-allow-overlap': false,
              'symbol-sort-key': ['-', 1000, ['get', 'published_spot_count']], // Places with spots get layout priority
            },
            paint: {
              'text-color': '#1B4332',
              'text-halo-color': '#FAF9F5',
              'text-halo-width': 2.0,
            },
          });
        }

        // Add destination spots source for unclustered individual markers (D11: No numeric clusters)
        if (!map.getSource('area-spots')) {
          map.addSource('area-spots', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });
        }

        // D11: Individual destination pins with name labels beside them.
        // In overview: icon collision managed (icon-allow-overlap: false, icon-padding: 8).
        // Inside focused area: all spots shown (icon-allow-overlap: true).
        // Name labels are always collision-managed with halo pills (D9).
        if (!map.getLayer('area-spots-pins')) {
          map.addLayer({
            id: 'area-spots-pins',
            type: 'symbol',
            source: 'area-spots',
            layout: {
              'icon-image': SPOT_PIN_ICON_EXPRESSION as any,
              'icon-size': 1.0,
              'icon-anchor': 'bottom',
              'icon-padding': 2,
              'icon-allow-overlap': true,
              'icon-ignore-placement': true,
              'text-field': ['coalesce', ['get', 'name'], ''],
              'text-font': ['Noto Sans Bold'],
              'text-size': 11,
              'text-anchor': 'left',
              'text-offset': [0.9, -1.1],
              'text-padding': 6,
              'text-optional': true,
              'text-allow-overlap': false,
            },
            paint: {
              'text-color': '#1B4332',
              'text-halo-color': '#FAF9F5',
              'text-halo-width': 2.0,
            },
          });
        }

        // Click on place name -> select area
        map.on('click', 'place-labels', (e) => {
          if (
            selectedAreaIdRef.current &&
            activeAreaGeometryRef.current &&
            !isPointInsideGeometry(e.lngLat.lng, e.lngLat.lat, activeAreaGeometryRef.current)
          ) {
            return; // handled as click-away by the general click handler
          }
          if (e.features && e.features[0]) {
            const areaId = e.features[0].properties?.id;
            if (areaId) {
              onSelectAreaRef.current(areaId);
            }
          }
        });

        // Cursor style for places & pins
        map.on('mouseenter', 'place-labels', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'place-labels', () => {
          map.getCanvas().style.cursor = '';
        });

        // Spot pin interactions: Hover (D8) & Click
        map.on('mouseenter', 'area-spots-pins', (e) => {
          map.getCanvas().style.cursor = 'pointer';
          if (e.features && e.features[0]) {
            const spotId = e.features[0].properties?.id;
            const spot = activeAreaSpotsRef.current.find((s) => s.id === spotId);
            if (spot) {
              setHoveredSpotId(spot.id);
              if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
              hoverTimerRef.current = setTimeout(() => {
                setHoverCard({
                  spot,
                  x: e.point.x,
                  y: e.point.y,
                  containerWidth: map.getContainer().clientWidth,
                  questCount: spot.activeQuestCount ?? (spot.questId ? 1 : 0),
                });
              }, 150); // ~150ms delay per D8
            }
          }
        });

        map.on('mousemove', 'area-spots-pins', (e) => {
          if (e.features && e.features[0]) {
            const spotId = e.features[0].properties?.id;
            if (hoverCard && hoverCard.spot.id === spotId) {
              // Update point position if mouse moves slightly
              setHoverCard((prev) => (prev ? { ...prev, x: e.point.x, y: e.point.y } : null));
            }
          }
        });

        map.on('mouseleave', 'area-spots-pins', () => {
          map.getCanvas().style.cursor = '';
          if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
          setHoveredSpotId(null);
          setHoverCard(null);
        });

        // Click on spot pin -> select spot directly (or open spot)
        map.on('click', 'area-spots-pins', (e) => {
          if (e.features && e.features[0]) {
            const spotId = e.features[0].properties?.id;
            const spot = activeAreaSpotsRef.current.find((s) => s.id === spotId);
            if (spot) {
              onSelectSpotRef.current(spot);
            }
          }
        });

        // D7 Click-away & pin placement click handler
        map.on('click', (e: MapMouseEvent) => {
          // Click-away first: any click outside the highlighted area focuses out, even on a
          // neighbouring place name (owner feedback: focus-out kept jumping to other places).
          if (
            !pinPlacementActiveRef.current &&
            selectedAreaIdRef.current &&
            activeAreaGeometryRef.current &&
            !isPointInsideGeometry(e.lngLat.lng, e.lngLat.lat, activeAreaGeometryRef.current)
          ) {
            onClearAreaRef.current();
            return;
          }
          // Inside the focused area (or nothing focused): place names and pins have their own handlers
          const features = map.queryRenderedFeatures(e.point, {
            layers: ['place-labels', 'area-spots-pins'].filter((l) => map.getLayer(l)),
          });
          if (features.length > 0) return;

          // Placement mode: a click moves the crosshair there (the aim card then recognizes it).
          if (pinPlacementActiveRef.current && (onCenterChangeRef.current || onDropPinRef.current)) {
            if (onCenterChangeRef.current) {
              map.easeTo({ center: e.lngLat, duration: prefersReducedMotion() ? 0 : 400, essential: true });
            } else {
              onDropPinRef.current?.({ lat: Number(e.lngLat.lat.toFixed(6)), lng: Number(e.lngLat.lng.toFixed(6)) });
            }
            return;
          }

          // D7 Click-away: Clicking OUTSIDE the highlighted area clears the selection;
          // Clicking INSIDE does nothing unless a name or pin was clicked.
          if (selectedAreaIdRef.current && activeAreaGeometryRef.current) {
            const isInside = isPointInsideGeometry(e.lngLat.lng, e.lngLat.lat, activeAreaGeometryRef.current);
            if (!isInside) {
              onClearAreaRef.current();
            }
          }
        });

        // Mark loaded so effects run
        setMapLoaded(true);

        // Overview shows place names only; destination markers appear once an area is focused.
        try {
          const bounds = map.getBounds();
          const zoom = Math.floor(map.getZoom());
          const bboxStr = `${bounds.getWest()},${bounds.getSouth()},${bounds.getEast()},${bounds.getNorth()}`;
          onViewportChangeRef.current?.({ bbox: bboxStr, zoom });
          fetchAdminAreas({ bbox: bboxStr, zoom })
            .then((areas) => {
              const src = map.getSource('admin-places') as GeoJSONSource | undefined;
              if (src) {
                src.setData({
                  type: 'FeatureCollection',
                  features: areas.map((a) => ({
                    type: 'Feature',
                    geometry: {
                      type: 'Point',
                      coordinates: [a.label_lng, a.label_lat],
                    },
                    properties: {
                      id: a.id,
                      name: a.name === 'Dagupan' ? 'Dagupan City' : a.name,
                      raw_name: a.name,
                      level: a.level,
                      published_spot_count: a.published_spot_count,
                    },
                  })),
                });
              }
            })
            .catch((err) => {
              console.warn('[vector-map] Initial places load error:', err);
            });
        } catch (e) {
          console.warn('[vector-map] Initial bounds error:', e);
        }
      };

      map.on('load', setupLayersAndPlaces);
      map.on('styledata', setupLayersAndPlaces);
      if (map.isStyleLoaded()) {
        setupLayersAndPlaces();
      }
    }

    initMap();

    return () => {
      isCancelled = true;
      if (moveEndTimerRef.current) {
        clearTimeout(moveEndTimerRef.current);
      }
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Load and refresh places layer on camera move (debounced)
  const updatePlaces = useCallback(async () => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    try {
      const bounds = map.getBounds();
      const zoom = Math.floor(map.getZoom());
      const bboxStr = `${bounds.getWest()},${bounds.getSouth()},${bounds.getEast()},${bounds.getNorth()}`;
      onViewportChangeRef.current?.({ bbox: bboxStr, zoom });

      const areas = await fetchAdminAreas({ bbox: bboxStr, zoom });

      const source = map.getSource('admin-places') as GeoJSONSource | undefined;
      if (source) {
        source.setData({
          type: 'FeatureCollection',
          features: areas.map((a) => ({
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [a.label_lng, a.label_lat],
            },
            properties: {
              id: a.id,
              name: a.name === 'Dagupan' ? 'Dagupan City' : a.name,
              raw_name: a.name,
              level: a.level,
              published_spot_count: a.published_spot_count,
            },
          })),
        });
      }
    } catch (e) {
      console.warn('[vector-map] Failed to load places:', e);
    }
  }, [mapLoaded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    // Trigger immediately on load
    updatePlaces();

    const reportCenter = () => {
      const c = map.getCenter();
      onCenterChangeRef.current?.({ lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)), zoom: map.getZoom() });
    };
    reportCenter();

    const handleMoveEnd = () => {
      reportCenter();
      if (moveEndTimerRef.current) {
        clearTimeout(moveEndTimerRef.current);
      }
      moveEndTimerRef.current = setTimeout(() => {
        updatePlaces();
      }, 250);
    };

    map.on('moveend', handleMoveEnd);
    return () => {
      map.off('moveend', handleMoveEnd);
      if (moveEndTimerRef.current) {
        clearTimeout(moveEndTimerRef.current);
      }
    };
  }, [mapLoaded, updatePlaces]);

  // Handle selected area: shape, mask, detail metadata, and camera fit
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    const shapeSource = map.getSource('selected-area-shape') as GeoJSONSource | undefined;
    const maskSource = map.getSource('selected-area-mask') as GeoJSONSource | undefined;
    const spotsSource = map.getSource('area-spots') as GeoJSONSource | undefined;

    if (!selectedAreaId) {
      activeAreaGeometryRef.current = null;
      if (typeof window !== 'undefined') {
        (window as any).__jdqAreaState = null;
      }

      // Smooth focus-out: fade out boundary fill/stroke and mask
      if (map.getLayer('selected-area-fill')) {
        map.setPaintProperty('selected-area-fill', 'fill-opacity', 0);
      }
      if (map.getLayer('selected-area-stroke')) {
        map.setPaintProperty('selected-area-stroke', 'line-opacity', 0);
      }
      if (map.getLayer('selected-area-mask-fill')) {
        map.setPaintProperty('selected-area-mask-fill', 'fill-opacity', 0);
      }

      // Clear shapes after fade transition (300ms)
      setTimeout(() => {
        if (!selectedAreaIdRef.current) {
          if (shapeSource) shapeSource.setData({ type: 'FeatureCollection', features: [] });
          if (maskSource) maskSource.setData({ type: 'FeatureCollection', features: [] });
        }
      }, 300);

      // Overview shows no destination markers (owner feedback 2026-10-20).
      if (spotsSource) spotsSource.setData({ type: 'FeatureCollection', features: [] });
      setActiveAreaSpots([]);
      onAreaContentLoadedRef.current?.(null);

      // Smooth focus-out: ease back to where the traveler was before focusing.
      const back = overviewCameraRef.current;
      overviewCameraRef.current = null;
      map.easeTo({
        center: back?.center ?? PANGASINAN_CENTER,
        zoom: back?.zoom ?? 9.5,
        bearing: back?.bearing ?? 0,
        pitch: back?.pitch ?? 0,
        duration: prefersReducedMotion() ? 0 : FOCUS_EASE_MS,
        essential: true,
      });
      return;
    }

    if (!overviewCameraRef.current) {
      const c = map.getCenter();
      overviewCameraRef.current = { center: [c.lng, c.lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
    }

    let isCurrent = true;
    setLoadingShape(true);

    async function loadAreaDetails() {
      try {
        const retryFetch = async <T,>(fn: () => Promise<T>, retries = 2): Promise<T> => {
          let lastErr: unknown;
          for (let i = 0; i <= retries; i++) {
            try {
              return await fn();
            } catch (e) {
              lastErr = e;
              if (i < retries) await new Promise((r) => setTimeout(r, 400 * (i + 1)));
            }
          }
          throw lastErr;
        };

        const [detailData, shapeData, spotsData] = await Promise.all([
          retryFetch(() => fetchAdminAreaDetail(selectedAreaId!)).catch(() => null),
          retryFetch(() => fetchAdminAreaShape(selectedAreaId!)),
          retryFetch(() => fetchAdminAreaSpots(selectedAreaId!)),
        ]);

        if (!isCurrent || !map) return;

        activeAreaGeometryRef.current = shapeData?.geometry || null;

        if (detailData && onAreaDetailLoadedRef.current) {
          onAreaDetailLoadedRef.current(detailData);
        }

        const mergedSpots = mergeAreaSpotMarkerMetadata(spotsData.spots, allSpotsRef.current);
        setActiveAreaSpots(mergedSpots);
        onAreaContentLoadedRef.current?.({ spotIds: mergedSpots.map((sp) => sp.id), geometry: shapeData?.geometry ?? null });

        if (typeof window !== 'undefined') {
          (window as any).__jdqSelectArea = (areaId: string) => onSelectAreaRef.current(areaId);
          (window as any).__jdqClearArea = () => onClearAreaRef.current();
          (window as any).__jdqAreaState = {
            selectedAreaId,
            hasShape: Boolean(shapeData?.geometry),
            hasMask: Boolean(shapeData?.geometry),
            isFallbackCircle: Boolean(shapeData?.properties?.is_fallback_circle),
            geomType: shapeData?.geometry?.type,
            spotCount: mergedSpots.length,
          };
        }

        // Restore opacity on fill, stroke, mask
        if (map.getLayer('selected-area-fill')) {
          map.setPaintProperty('selected-area-fill', 'fill-opacity', 0.14);
        }
        if (map.getLayer('selected-area-stroke')) {
          map.setPaintProperty('selected-area-stroke', 'line-opacity', 0.9);
        }
        if (map.getLayer('selected-area-mask-fill')) {
          map.setPaintProperty('selected-area-mask-fill', 'fill-opacity', 0.35);
        }

        // Update shape layer
        if (shapeSource && shapeData) {
          shapeSource.setData(shapeData);
        }

        // Update inverted mask
        if (maskSource && shapeData?.geometry) {
          const mask = buildInvertedMask(shapeData.geometry);
          if (mask) {
            maskSource.setData({
              type: 'Feature',
              geometry: mask,
              properties: {},
            });
          }
        }

        // Update destination pins (D11: is_focused_area: true shows all area markers without collision culling)
        if (spotsSource) {
          spotsSource.setData({
            type: 'FeatureCollection',
            features: mergedSpots.map((s) => ({
              type: 'Feature',
              geometry: {
                type: 'Point',
                coordinates: [s.gpsLng, s.gpsLat],
              },
              properties: {
                id: s.id,
                name: s.name || '',
                category: s.category || '',
                municipality: s.municipality || '',
                imageUrl: s.imageUrl || '',
                questId: s.questId || '',
                description: s.description || '',
                marker_kind: resolveSpotMarkerKind(s),
                is_local_partner: Boolean(s.isLocalPartner || s.localPartner != null),
                merchant_id: s.merchantId ?? s.localPartner?.merchantId ?? '',
                merchant_name: s.merchantName ?? s.localPartner?.name ?? '',
                active_quest_count: s.activeQuestCount ?? (s.questId ? 1 : 0),
                is_focused_area: true,
              },
            })),
          });
        }

        // Fit camera to area geometry bounds if available
        if (shapeData?.geometry) {
          const coords: [number, number][] = [];
          const extractCoords = (c: any) => {
            if (typeof c[0] === 'number') coords.push([c[0], c[1]]);
            else c.forEach(extractCoords);
          };
          extractCoords(shapeData.geometry.coordinates);

          if (coords.length > 0) {
            let minX = Infinity,
              minY = Infinity,
              maxX = -Infinity,
              maxY = -Infinity;
            for (const [lng, lat] of coords) {
              if (lng < minX) minX = lng;
              if (lat < minY) minY = lat;
              if (lng > maxX) maxX = lng;
              if (lat > maxY) maxY = lat;
            }

            const isProvince = selectedAreaId === 'pangasinan';
            map.fitBounds(
              [
                [minX, minY],
                [maxX, maxY],
              ],
              {
                padding:
                  typeof window !== 'undefined' && window.innerWidth >= 1024
                    ? { top: 90, bottom: 60, left: 460, right: 90 } // side panel docks on the left
                    : { top: 90, bottom: Math.round((typeof window !== 'undefined' ? window.innerHeight : 800) * 0.45), left: 40, right: 40 },
                maxZoom: isProvince ? 10.5 : 15,
                duration: prefersReducedMotion() ? 0 : FOCUS_EASE_MS,
              }
            );
          }
        }
      } catch (err) {
        console.error('[vector-map] Error loading area shape/spots:', err);
      } finally {
        if (isCurrent) setLoadingShape(false);
      }
    }

    loadAreaDetails();

    return () => {
      isCurrent = false;
    };
  }, [selectedAreaId, mapLoaded]);

  // Handle draft marker for spot posting
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;

    let draftSource = map.getSource('draft-spot') as GeoJSONSource | undefined;
    if (!draftSource) {
      map.addSource('draft-spot', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'draft-spot-circle',
        type: 'circle',
        source: 'draft-spot',
        paint: {
          'circle-radius': 9,
          'circle-color': '#FFD166',
          'circle-stroke-width': 3,
          'circle-stroke-color': '#582F0E',
        },
      });
      draftSource = map.getSource('draft-spot') as GeoJSONSource;
    }

    if (draftPin && draftSource) {
      draftSource.setData({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [draftPin.lng, draftPin.lat],
        },
        properties: {},
      });
    } else if (draftSource) {
      draftSource.setData({ type: 'FeatureCollection', features: [] });
    }
  }, [draftPin, mapLoaded]);

  // Trip/trail overlay: one source, line + numbered circles; fit the camera when it changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    let source = map.getSource('trip-overlay') as GeoJSONSource | undefined;
    if (!source) {
      map.addSource('trip-overlay', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({ id: 'trip-overlay-casing', type: 'line', source: 'trip-overlay', filter: ['==', '$type', 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-opacity': 0.9 } });
      map.addLayer({ id: 'trip-overlay-line', type: 'line', source: 'trip-overlay', filter: ['==', '$type', 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#2D6A4F', 'line-width': 4.5 } });
      map.addLayer({ id: 'trip-overlay-points', type: 'circle', source: 'trip-overlay', filter: ['==', '$type', 'Point'],
        paint: {
          'circle-radius': ['match', ['get', 'kind'], 'detour', 7, 10],
          'circle-color': ['match', ['get', 'kind'], 'start', '#264653', 'end', '#D62828', 'detour', '#F4A261', 'done', '#2D6A4F', '#F4A261'],
          'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.5,
        } });
      map.addLayer({ id: 'trip-overlay-labels', type: 'symbol', source: 'trip-overlay', filter: ['==', '$type', 'Point'],
        layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-allow-overlap': true },
        paint: { 'text-color': '#ffffff' } });
      source = map.getSource('trip-overlay') as GeoJSONSource;
    }
    if (!overlay || overlay.line.length === 0) {
      source.setData({ type: 'FeatureCollection', features: [] });
      return;
    }
    source.setData({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: overlay.line } },
        ...(overlay.points ?? []).map((point) => ({
          type: 'Feature' as const, properties: { label: point.label, kind: point.kind },
          geometry: { type: 'Point' as const, coordinates: [point.lng, point.lat] },
        })),
      ],
    });
    const lngs = overlay.line.map((c) => c[0]);
    const lats = overlay.line.map((c) => c[1]);
    map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
      { padding: 64, maxZoom: 14, duration: prefersReducedMotion() ? 0 : FOCUS_EASE_MS });
  }, [overlay, mapLoaded]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />
      <div className="pointer-events-none absolute bottom-24 right-3 sm:bottom-4 sm:right-4 z-10">
        <MapMarkerLegend spots={activeAreaSpots.length > 0 ? activeAreaSpots : allSpots} />
      </div>
      {loadingShape && (
        <div className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded-full bg-stone-900/80 text-white text-xs backdrop-blur-sm flex items-center gap-2">
          <div className="w-2.5 h-2.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          <span>Loading area boundary...</span>
        </div>
      )}

      {/* D8 Hover Preview Card */}
      {hoverCard && (
        <div
          data-testid="pin-hover-card"
          className="absolute z-20 pointer-events-auto bg-[#FAF9F5] border border-[#E3DFD5] rounded-2xl shadow-xl p-3 w-64 max-w-[calc(100vw-32px)] text-[#2C221E] transition-opacity duration-150"
          style={{
            // Position carefully so card never covers its pin or leaves the viewport
            left: Math.max(16, Math.min(hoverCard.x - 128, (hoverCard.containerWidth || 800) - 272)),
            top: hoverCard.y > 220 ? hoverCard.y - 195 : hoverCard.y + 25,
          }}
          onMouseEnter={() => {
            if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
          }}
          onMouseLeave={() => {
            setHoverCard(null);
            setHoveredSpotId(null);
          }}
        >
          {hoverCard.spot.imageUrl && (
            <div className="w-full h-24 mb-2 rounded-xl overflow-hidden bg-stone-200">
              <img
                src={hoverCard.spot.imageUrl}
                alt={hoverCard.spot.name}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1 mb-1">
            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-[#2D6A4F] border border-emerald-200 truncate">
              {hoverCard.spot.category?.replace(/_/g, ' ') || 'Spot'}
            </span>
            {(hoverCard.spot.isLocalPartner || hoverCard.spot.localPartner != null) && (
              <span
                data-testid="hover-local-partner-badge"
                className="text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-50 text-[#7D5800] border border-amber-200 inline-flex items-center gap-1 max-w-full truncate"
              >
                <Store className="w-2.5 h-2.5 text-[#D97706] shrink-0" />
                <span className="truncate">
                  Local Partner{(hoverCard.spot.merchantName || hoverCard.spot.localPartner?.name) ? ` · ${hoverCard.spot.merchantName || hoverCard.spot.localPartner?.name}` : ''}
                </span>
              </span>
            )}
            {hoverCard.questCount && hoverCard.questCount > 0 ? (
              <span
                data-testid="hover-active-quest-badge"
                className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-50 text-[#7D5800] border border-amber-200 flex items-center gap-1"
              >
                <Award className="w-2.5 h-2.5 text-[#FFB703]" />
                {hoverCard.questCount === 1 ? '1 Quest' : `${hoverCard.questCount} Quests`}
              </span>
            ) : null}
          </div>

          <h4 className="text-xs font-bold text-[#1B4332] line-clamp-1 leading-snug">
            {hoverCard.spot.name}
          </h4>

          <div className="flex items-center gap-1 text-[10px] text-[#582F0E]/80 mt-0.5 mb-1.5 truncate">
            <MapPin className="w-3 h-3 text-[#2D6A4F] shrink-0" />
            <span className="truncate">
              {hoverCard.spot.municipality || 'Ilocos Region'}
            </span>
          </div>

          {hoverCard.spot.description && (
            <p className="text-[10px] text-[#514532] line-clamp-2 leading-relaxed mb-2.5">
              {hoverCard.spot.description}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1 border-t border-[#E3DFD5]">
            <button
              type="button"
              onClick={() => {
                onSelectSpotRef.current(hoverCard.spot);
                setHoverCard(null);
              }}
              className="flex-1 py-1 px-2.5 rounded-lg bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-[11px] font-bold flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>View</span>
            </button>
            <Link
              href={`/navigate?name=${encodeURIComponent(hoverCard.spot.name)}&lat=${hoverCard.spot.gpsLat}&lng=${hoverCard.spot.gpsLng}`}
              className="py-1 px-2 rounded-lg bg-white border border-[#E3DFD5] text-[#582F0E] hover:text-[#2D6A4F] text-[11px] font-bold flex items-center justify-center transition active:scale-95"
            >
              <Navigation className="w-3 h-3 text-[#FFB703]" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
