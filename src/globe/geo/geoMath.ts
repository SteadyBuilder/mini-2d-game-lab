import * as THREE from 'three';
import { BoundingBox2D, GeoPolygon, LonLatPoint } from '../types';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Converts geographic (lat, lon) in degrees to a 3D point matching
 * Three.js SphereGeometry UV orientation (equirectangular flipY=true).
 */
export function latLonToVector3(lat: number, lon: number, radius = 1): THREE.Vector3 {
  const latRad = lat * DEG2RAD;
  const lonRad = lon * DEG2RAD;
  const cosLat = Math.cos(latRad);
  return new THREE.Vector3(
    radius * cosLat * Math.cos(lonRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lonRad)
  );
}

/**
 * Inverse of latLonToVector3: converts a 3D point on/near the sphere to (lat, lon) in degrees.
 */
export function vector3ToLatLon(vec: THREE.Vector3): { lat: number; lon: number } {
  const len = vec.length();
  if (len === 0) return { lat: 0, lon: 0 };
  const nx = vec.x / len;
  const ny = THREE.MathUtils.clamp(vec.y / len, -1, 1);
  const nz = vec.z / len;
  const lat = Math.asin(ny) * RAD2DEG;
  const lon = Math.atan2(-nz, nx) * RAD2DEG;
  return { lat, lon };
}

/**
 * Computes great-circle angular separation between two (lat, lon) points in degrees.
 */
export function angularDistanceDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = lat1 * DEG2RAD;
  const phi2 = lat2 * DEG2RAD;
  const dPhi = (lat2 - lat1) * DEG2RAD;
  const dLambda = (lon2 - lon1) * DEG2RAD;
  const sinDPhi = Math.sin(dPhi * 0.5);
  const sinDLambda = Math.sin(dLambda * 0.5);
  const a = sinDPhi * sinDPhi + Math.cos(phi1) * Math.cos(phi2) * sinDLambda * sinDLambda;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return c * RAD2DEG;
}

export function computeRingBBox(ring: LonLatPoint[]): BoundingBox2D {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  return { minLon, maxLon, minLat, maxLat };
}

export function mergeBBoxes(boxes: BoundingBox2D[]): BoundingBox2D {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.minLon < minLon) minLon = b.minLon;
    if (b.maxLon > maxLon) maxLon = b.maxLon;
    if (b.minLat < minLat) minLat = b.minLat;
    if (b.maxLat > maxLat) maxLat = b.maxLat;
  }

  return { minLon, maxLon, minLat, maxLat };
}

export function isPointInBBox(lon: number, lat: number, bbox: BoundingBox2D): boolean {
  return (
    lon >= bbox.minLon &&
    lon <= bbox.maxLon &&
    lat >= bbox.minLat &&
    lat <= bbox.maxLat
  );
}

/**
 * Ray-casting point-in-ring test in (lon, lat) space.
 * Skips synthetic antimeridian wrap edges (> 180 deg longitude jump).
 */
export function isPointInRing(lon: number, lat: number, ring: LonLatPoint[]): boolean {
  let inside = false;
  const count = ring.length;
  for (let i = 0, j = count - 1; i < count; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    if (Math.abs(xi - xj) > 180) continue;

    const intersects =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;

    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

export function isPointInPolygon(lon: number, lat: number, polygon: GeoPolygon): boolean {
  if (!isPointInBBox(lon, lat, polygon.bbox)) return false;
  if (!isPointInRing(lon, lat, polygon.outer)) return false;

  for (let i = 0; i < polygon.holes.length; i++) {
    if (isPointInRing(lon, lat, polygon.holes[i])) {
      return false;
    }
  }
  return true;
}
