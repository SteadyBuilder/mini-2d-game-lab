import * as THREE from 'three';
import { CountryGeoFeature, LonLatPoint } from '../types';
import { WorldTopologyData } from '../geo/worldTopology';

export interface EarthTextureBundle {
  diffuseMap: THREE.CanvasTexture;
  specularMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

const LAND_PALETTE: readonly string[] = [
  '#2d6a5c', // deep coastal jade
  '#3a7a62', // alpine emerald
  '#4d8663', // temperate sage
  '#5d8f66', // meadow olive
  '#758f5f', // highland moss
  '#8c9662', // sunlit steppe
  '#9e9564', // warm sandstone
  '#35736c', // fjord teal
  '#467e72', // maritime pine
  '#6c8c69', // boreal green
];

const POLAR_ICE_ISOS = new Set(['010', '304']); // Antarctica, Greenland

function hashIso(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickCountryFill(feature: CountryGeoFeature): string {
  if (POLAR_ICE_ISOS.has(feature.isoNumeric)) {
    return feature.isoNumeric === '010' ? '#b8cde0' : '#bfd4e4';
  }
  const key = feature.isoNumeric || feature.name || 'land';
  return LAND_PALETTE[hashIso(key) % LAND_PALETTE.length];
}

function lonToX(lon: number, width: number): number {
  return ((lon + 180) / 360) * width;
}

function latToY(lat: number, height: number): number {
  return ((90 - lat) / 180) * height;
}

function traceUnwrappedRing(
  ctx: CanvasRenderingContext2D,
  pts: LonLatPoint[],
  shiftDeg: number,
  width: number,
  height: number
): void {
  ctx.moveTo(lonToX(pts[0][0] + shiftDeg, width), latToY(pts[0][1], height));
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(lonToX(pts[i][0] + shiftDeg, width), latToY(pts[i][1], height));
  }
  ctx.closePath();
}

function traceRing(
  ctx: CanvasRenderingContext2D,
  ring: LonLatPoint[],
  width: number,
  height: number
): void {
  if (ring.length < 3) return;

  // Unwrap longitudes continuously so antimeridian crossings never create diagonal chords
  const unwrapped: LonLatPoint[] = new Array(ring.length);
  let prevLon = ring[0][0];
  let minLon = prevLon;
  let maxLon = prevLon;
  let maxLat = ring[0][1];
  unwrapped[0] = [prevLon, ring[0][1]];

  for (let i = 1; i < ring.length; i++) {
    let lon = ring[i][0];
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    const lat = ring[i][1];
    unwrapped[i] = [lon, lat];
    prevLon = lon;
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat > maxLat) maxLat = lat;
  }

  // Skip synthetic pole-only boundary ring (e.g. Antarctica -89.999 deg outer ring)
  if (maxLat < -89.5) return;

  const endGap = Math.abs(unwrapped[unwrapped.length - 1][0] - unwrapped[0][0]);
  if (endGap >= 180) {
    // Polar cap coastline wrapping all 360 degrees (Antarctica): close along South Pole edge
    const startLon = unwrapped[0][0];
    const endLon = unwrapped[unwrapped.length - 1][0];
    ctx.moveTo(lonToX(startLon, width), latToY(unwrapped[0][1], height));
    for (let i = 1; i < unwrapped.length; i++) {
      ctx.lineTo(lonToX(unwrapped[i][0], width), latToY(unwrapped[i][1], height));
    }
    ctx.lineTo(lonToX(endLon, width), height);
    ctx.lineTo(lonToX(startLon, width), height);
    ctx.closePath();
    return;
  }

  // Draw at every 360-degree shift overlapping [-180, 180] so canvas clips cleanly at edges
  for (const shift of [-360, 0, 360]) {
    if (maxLon + shift >= -180 && minLon + shift <= 180) {
      traceUnwrappedRing(ctx, unwrapped, shift, width, height);
    }
  }
}

function traceFeaturePath(
  ctx: CanvasRenderingContext2D,
  feature: CountryGeoFeature,
  width: number,
  height: number
): void {
  ctx.beginPath();
  for (let p = 0; p < feature.polygons.length; p++) {
    const poly = feature.polygons[p];
    traceRing(ctx, poly.outer, width, height);
    for (let h = 0; h < poly.holes.length; h++) {
      traceRing(ctx, poly.holes[h], width, height);
    }
  }
}

function drawOceanAndGraticule(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0.0, '#071b33');
  oceanGrad.addColorStop(0.18, '#0b2747');
  oceanGrad.addColorStop(0.5, '#0e365e');
  oceanGrad.addColorStop(0.82, '#0b2747');
  oceanGrad.addColorStop(1.0, '#071b33');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle 15-degree graticule grid
  ctx.save();
  ctx.lineWidth = Math.max(0.6, width / 4096);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.08)';
  ctx.beginPath();
  for (let lon = -165; lon <= 180; lon += 15) {
    const x = lonToX(lon, width);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = latToY(lat, height);
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Subtle Equator accent
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.14)';
  ctx.lineWidth = Math.max(1, width / 2800);
  ctx.beginPath();
  const eqY = latToY(0, height);
  ctx.moveTo(0, eqY);
  ctx.lineTo(width, eqY);
  ctx.stroke();
  ctx.restore();
}

export function createEarthTextures(
  topology: WorldTopologyData,
  maxAnisotropy: number,
  highRes: boolean
): EarthTextureBundle {
  const width = highRes ? 4096 : 2048;
  const height = width / 2;

  // 1. Diffuse Cartographic Canvas
  const diffuseCanvas = document.createElement('canvas');
  diffuseCanvas.width = width;
  diffuseCanvas.height = height;
  const dCtx = diffuseCanvas.getContext('2d');
  if (!dCtx) {
    throw new Error('Failed to initialize 2D context for Earth diffuse texture');
  }

  drawOceanAndGraticule(dCtx, width, height);

  // Coastal continental shelf soft halo pass
  dCtx.save();
  dCtx.shadowColor = 'rgba(56, 189, 248, 0.34)';
  dCtx.shadowBlur = width * 0.0042;
  dCtx.fillStyle = '#1b5064';
  for (const feat of topology.allFeatures) {
    traceFeaturePath(dCtx, feat, width, height);
    dCtx.fill('evenodd');
  }
  dCtx.restore();

  // Crisp country fill & national borders pass
  const borderWidth = Math.max(0.75, width / 3200);
  dCtx.lineJoin = 'round';
  dCtx.lineCap = 'round';
  for (const feat of topology.allFeatures) {
    traceFeaturePath(dCtx, feat, width, height);
    dCtx.fillStyle = pickCountryFill(feat);
    dCtx.fill('evenodd');

    dCtx.lineWidth = borderWidth;
    dCtx.strokeStyle = POLAR_ICE_ISOS.has(feat.isoNumeric)
      ? 'rgba(255, 255, 255, 0.38)'
      : 'rgba(224, 242, 254, 0.42)';
    dCtx.stroke();
  }

  // 2. Specular Canvas (water reflects softly, land stays matte)
  const specWidth = width / 2;
  const specHeight = height / 2;
  const specCanvas = document.createElement('canvas');
  specCanvas.width = specWidth;
  specCanvas.height = specHeight;
  const sCtx = specCanvas.getContext('2d');
  if (!sCtx) {
    throw new Error('Failed to initialize 2D context for Earth specular texture');
  }
  sCtx.fillStyle = '#47789e';
  sCtx.fillRect(0, 0, specWidth, specHeight);
  sCtx.fillStyle = '#0c0c0c';
  for (const feat of topology.allFeatures) {
    traceFeaturePath(sCtx, feat, specWidth, specHeight);
    sCtx.fill('evenodd');
  }

  // 3. Bump Canvas (subtle raised landmass silhouette)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = specWidth;
  bumpCanvas.height = specHeight;
  const bCtx = bumpCanvas.getContext('2d');
  if (!bCtx) {
    throw new Error('Failed to initialize 2D context for Earth bump texture');
  }
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, specWidth, specHeight);
  bCtx.fillStyle = '#9a9a9a';
  bCtx.strokeStyle = '#4a4a4a';
  bCtx.lineWidth = Math.max(0.8, specWidth / 2048);
  for (const feat of topology.allFeatures) {
    traceFeaturePath(bCtx, feat, specWidth, specHeight);
    bCtx.fill('evenodd');
    bCtx.stroke();
  }

  const configureTexture = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    return tex;
  };

  const diffuseMap = configureTexture(diffuseCanvas, true);
  const specularMap = configureTexture(specCanvas, false);
  const bumpMap = configureTexture(bumpCanvas, false);

  return {
    diffuseMap,
    specularMap,
    bumpMap,
    dispose: () => {
      diffuseMap.dispose();
      specularMap.dispose();
      bumpMap.dispose();
    },
  };
}
