import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, Polygon, MultiPolygon, Position } from 'geojson';
import countriesAtlas from 'world-atlas/countries-50m.json';
import { CountryGeoFeature, GeoPolygon, LonLatPoint } from '../types';
import {
  computeRingBBox,
  isPointInBBox,
  isPointInPolygon,
  latLonToVector3,
  mergeBBoxes,
} from './geoMath';

interface CountryProperties {
  name?: string;
}

export interface WorldTopologyData {
  allFeatures: readonly CountryGeoFeature[];
  byIsoNumeric: ReadonlyMap<string, CountryGeoFeature>;
  findCountryIsoAt: (lat: number, lon: number) => string | null;
  buildCountryBorderPositions: (isoNumeric: string, radius: number) => Float32Array | null;
}

let cachedTopology: WorldTopologyData | null = null;

function toLonLatRing(coords: Position[]): LonLatPoint[] {
  const ring: LonLatPoint[] = new Array(coords.length);
  for (let i = 0; i < coords.length; i++) {
    ring[i] = [coords[i][0], coords[i][1]];
  }
  return ring;
}

function buildGeoPolygon(rings: Position[][]): GeoPolygon | null {
  if (rings.length === 0 || rings[0].length < 3) return null;
  const outer = toLonLatRing(rings[0]);
  const holes: LonLatPoint[][] = [];
  for (let i = 1; i < rings.length; i++) {
    if (rings[i].length >= 3) {
      holes.push(toLonLatRing(rings[i]));
    }
  }
  return {
    outer,
    holes,
    bbox: computeRingBBox(outer),
  };
}

function normalizeIsoNumeric(id: string | number | undefined): string {
  if (id === undefined || id === null) return '';
  return String(id).padStart(3, '0');
}

export function getWorldTopology(): WorldTopologyData {
  if (cachedTopology) return cachedTopology;

  const topo = countriesAtlas as unknown as Topology<{
    countries: GeometryCollection<CountryProperties>;
  }>;

  const fc = feature(topo, topo.objects.countries) as FeatureCollection<
    Polygon | MultiPolygon,
    CountryProperties
  >;

  const mergedById = new Map<string, { name: string; polygons: GeoPolygon[] }>();
  const unnamedFeatures: CountryGeoFeature[] = [];

  for (const feat of fc.features) {
    if (!feat.geometry) continue;
    const rawPolys =
      feat.geometry.type === 'Polygon'
        ? [feat.geometry.coordinates]
        : feat.geometry.type === 'MultiPolygon'
          ? feat.geometry.coordinates
          : [];

    const polygons: GeoPolygon[] = [];
    for (const rings of rawPolys) {
      const poly = buildGeoPolygon(rings);
      if (poly) polygons.push(poly);
    }
    if (polygons.length === 0) continue;

    const isoNumeric = normalizeIsoNumeric(feat.id);
    const name = feat.properties?.name ?? '';

    if (isoNumeric) {
      const existing = mergedById.get(isoNumeric);
      if (existing) {
        existing.polygons.push(...polygons);
      } else {
        mergedById.set(isoNumeric, { name, polygons });
      }
    } else {
      unnamedFeatures.push({
        isoNumeric: '',
        name,
        polygons,
        bbox: mergeBBoxes(polygons.map((p) => p.bbox)),
      });
    }
  }

  const allFeatures: CountryGeoFeature[] = [];
  const byIsoNumeric = new Map<string, CountryGeoFeature>();

  for (const [isoNumeric, entry] of mergedById.entries()) {
    const geoFeature: CountryGeoFeature = {
      isoNumeric,
      name: entry.name,
      polygons: entry.polygons,
      bbox: mergeBBoxes(entry.polygons.map((p) => p.bbox)),
    };
    byIsoNumeric.set(isoNumeric, geoFeature);
    allFeatures.push(geoFeature);
  }

  for (const uf of unnamedFeatures) {
    allFeatures.push(uf);
  }

  // Sort smallest bounding box first so enclaves (e.g. Lesotho inside South Africa,
  // Vatican/San Marino inside Italy) match before the surrounding country.
  const hitTestOrder = [...byIsoNumeric.values()].sort((a, b) => {
    const areaA = (a.bbox.maxLon - a.bbox.minLon) * (a.bbox.maxLat - a.bbox.minLat);
    const areaB = (b.bbox.maxLon - b.bbox.minLon) * (b.bbox.maxLat - b.bbox.minLat);
    return areaA - areaB;
  });

  function findCountryIsoAt(lat: number, lon: number): string | null {
    for (let i = 0; i < hitTestOrder.length; i++) {
      const f = hitTestOrder[i];
      if (!isPointInBBox(lon, lat, f.bbox)) continue;
      for (let p = 0; p < f.polygons.length; p++) {
        if (isPointInPolygon(lon, lat, f.polygons[p])) {
          return f.isoNumeric;
        }
      }
    }
    return null;
  }

  function buildCountryBorderPositions(isoNumeric: string, radius: number): Float32Array | null {
    const geo = byIsoNumeric.get(isoNumeric);
    if (!geo) return null;

    const coords: number[] = [];
    const maxStepDeg = 2.4;

    const pushRingSegments = (ring: LonLatPoint[]) => {
      for (let i = 0; i < ring.length - 1; i++) {
        const [lon1, lat1] = ring[i];
        const [rawLon2, lat2] = ring[i + 1];
        const dLon = ((rawLon2 - lon1 + 540) % 360) - 180;

        const span = Math.hypot(dLon, lat2 - lat1);
        const steps = Math.max(1, Math.ceil(span / maxStepDeg));
        let prev = latLonToVector3(lat1, lon1, radius);

        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const lat = lat1 + (lat2 - lat1) * t;
          const lon = lon1 + dLon * t;
          const next = latLonToVector3(lat, lon, radius);
          coords.push(prev.x, prev.y, prev.z, next.x, next.y, next.z);
          prev = next;
        }
      }
    };

    for (const poly of geo.polygons) {
      pushRingSegments(poly.outer);
      for (const hole of poly.holes) {
        pushRingSegments(hole);
      }
    }

    return coords.length > 0 ? new Float32Array(coords) : null;
  }

  cachedTopology = {
    allFeatures,
    byIsoNumeric,
    findCountryIsoAt,
    buildCountryBorderPositions,
  };

  return cachedTopology;
}
