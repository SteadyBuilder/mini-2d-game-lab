import * as THREE from 'three';
import { ContinentFilter, CountryInfo } from '../types';
import { ALL_COUNTRIES, getCountryByIsoNumeric } from '../data/countryRepository';
import { angularDistanceDeg, latLonToVector3, vector3ToLatLon } from '../geo/geoMath';
import { WorldTopologyData } from '../geo/worldTopology';
import { createCapitalBeacon } from './atmosphere';

const PIN_RADIUS = 1.0055;
const BORDER_RADIUS = 1.0042;

export interface CountryOverlayHandle {
  group: THREE.Group;
  setState: (
    continentFilter: ContinentFilter,
    selected: CountryInfo | null,
    hovered: CountryInfo | null
  ) => void;
  pickAtPoint: (
    hitPoint: THREE.Vector3,
    cameraDistance: number,
    continentFilter: ContinentFilter
  ) => CountryInfo | null;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

export function createCountryOverlay(
  earthRadius: number,
  topology: WorldTopologyData
): CountryOverlayHandle {
  const group = new THREE.Group();

  const pinGeo = new THREE.SphereGeometry(0.0085, 10, 10);
  const pinMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pinMesh = new THREE.InstancedMesh(pinGeo, pinMat, ALL_COUNTRIES.length);
  pinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const pinDummy = new THREE.Object3D();
  const colorActive = new THREE.Color('#e0a83a');
  const colorMuted = new THREE.Color('#5a6270');
  const colorSelected = new THREE.Color('#f7e3a1');
  const colorHovered = new THREE.Color('#ededef');

  const pinPositions = ALL_COUNTRIES.map((c) =>
    latLonToVector3(c.lat, c.lon, earthRadius * PIN_RADIUS)
  );
  group.add(pinMesh);

  const beacon = createCapitalBeacon();
  group.add(beacon.group);

  let selectedBorderLines: THREE.LineSegments | null = null;
  let lastSelectedIso: string | null = null;
  const borderMat = new THREE.LineBasicMaterial({
    color: 0xe8b94f,
    transparent: true,
    opacity: 0.92,
  });

  function updateSelectedGeometry(selected: CountryInfo | null): void {
    const nextIso = selected?.isoNumeric ?? null;
    if (nextIso === lastSelectedIso) return;
    lastSelectedIso = nextIso;

    if (selectedBorderLines) {
      group.remove(selectedBorderLines);
      selectedBorderLines.geometry.dispose();
      selectedBorderLines = null;
    }

    if (!selected) {
      beacon.group.visible = false;
      return;
    }

    beacon.setPosition(latLonToVector3(selected.lat, selected.lon, earthRadius * 1.001));

    const positions = topology.buildCountryBorderPositions(
      selected.isoNumeric,
      earthRadius * BORDER_RADIUS
    );
    if (positions) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      selectedBorderLines = new THREE.LineSegments(geo, borderMat);
      group.add(selectedBorderLines);
    }
  }

  function setState(
    continentFilter: ContinentFilter,
    selected: CountryInfo | null,
    hovered: CountryInfo | null
  ): void {
    updateSelectedGeometry(selected);

    for (let i = 0; i < ALL_COUNTRIES.length; i++) {
      const c = ALL_COUNTRIES[i];
      const matchesFilter = continentFilter === 'all' || c.continent === continentFilter;
      const isSelected = selected?.iso2 === c.iso2;
      const isHovered = hovered?.iso2 === c.iso2;

      const scale = isSelected ? 1.55 : isHovered ? 1.45 : matchesFilter ? 1.0 : 0.48;
      pinDummy.position.copy(pinPositions[i]);
      pinDummy.scale.setScalar(scale);
      pinDummy.updateMatrix();
      pinMesh.setMatrixAt(i, pinDummy.matrix);

      if (isSelected) {
        pinMesh.setColorAt(i, colorSelected);
      } else if (isHovered) {
        pinMesh.setColorAt(i, colorHovered);
      } else {
        pinMesh.setColorAt(i, matchesFilter ? colorActive : colorMuted);
      }
    }

    pinMesh.instanceMatrix.needsUpdate = true;
    if (pinMesh.instanceColor) {
      pinMesh.instanceColor.needsUpdate = true;
    }
  }

  function pickAtPoint(
    hitPoint: THREE.Vector3,
    cameraDistance: number,
    continentFilter: ContinentFilter
  ): CountryInfo | null {
    const { lat, lon } = vector3ToLatLon(hitPoint);

    // 1. Capital pin proximity check first (enables tapping microstates & island nations)
    const pinThresholdDeg = THREE.MathUtils.clamp(cameraDistance * 0.68, 0.85, 2.2);
    let nearestPin: CountryInfo | null = null;
    let nearestDist = pinThresholdDeg;

    for (let i = 0; i < ALL_COUNTRIES.length; i++) {
      const c = ALL_COUNTRIES[i];
      if (continentFilter !== 'all' && c.continent !== continentFilter) continue;
      if (Math.abs(c.lat - lat) > pinThresholdDeg) continue;
      const d = angularDistanceDeg(lat, lon, c.lat, c.lon);
      if (d < nearestDist) {
        nearestDist = d;
        nearestPin = c;
      }
    }
    if (nearestPin) return nearestPin;

    // 2. Exact GeoJSON polygon hit test
    const isoNumeric = topology.findCountryIsoAt(lat, lon);
    if (!isoNumeric) return null;
    return getCountryByIsoNumeric(isoNumeric);
  }

  setState('all', null, null);

  return {
    group,
    setState,
    pickAtPoint,
    update(elapsedSec: number) {
      beacon.update(elapsedSec);
    },
    dispose() {
      pinGeo.dispose();
      pinMat.dispose();
      borderMat.dispose();
      if (selectedBorderLines) {
        selectedBorderLines.geometry.dispose();
      }
      beacon.dispose();
    },
  };
}
