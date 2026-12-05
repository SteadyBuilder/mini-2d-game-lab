import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ContinentFilter,
  CountryInfo,
  GlobeEngineHandle,
  GlobeSceneCallbacks,
  ScreenProjection,
} from '../types';
import { latLonToVector3 } from '../geo/geoMath';
import { WorldTopologyData } from '../geo/worldTopology';
import { createAtmosphereGroup, createStarfield } from './atmosphere';
import { createCountryOverlay } from './countryOverlay';
import { createEarthTextures } from './earthTexture';

const EARTH_RADIUS = 1;
const PIN_LABEL_RADIUS = 1.0255;
const DEFAULT_LAT = 26;
const DEFAULT_LON = 118;

interface FlyAnimation {
  startTime: number;
  durationMs: number;
  fromDir: THREE.Vector3;
  toDir: THREE.Vector3;
  fromDist: number;
  toDist: number;
}

function interpolateSphereDirection(
  fromDir: THREE.Vector3,
  toDir: THREE.Vector3,
  t: number
): THREE.Vector3 {
  const dot = THREE.MathUtils.clamp(fromDir.dot(toDir), -1, 1);
  const omega = Math.acos(dot);
  if (omega < 0.001) return toDir.clone();

  if (Math.PI - omega < 0.01) {
    const refUp =
      Math.abs(fromDir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const axis = new THREE.Vector3().crossVectors(fromDir, refUp).normalize();
    return fromDir.clone().applyAxisAngle(axis, t * Math.PI).normalize();
  }

  const sinOmega = Math.sin(omega);
  const w1 = Math.sin((1 - t) * omega) / sinOmega;
  const w2 = Math.sin(t * omega) / sinOmega;
  return fromDir.clone().multiplyScalar(w1).addScaledVector(toDir, w2).normalize();
}

export function createGlobeScene(
  mountEl: HTMLElement,
  topology: WorldTopologyData,
  callbacks: GlobeSceneCallbacks
): GlobeEngineHandle {
  const width = Math.max(1, mountEl.clientWidth);
  const height = Math.max(1, mountEl.clientHeight);
  const isCompactViewport = () => mountEl.clientWidth < 640;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 100);
  camera.position.copy(
    latLonToVector3(DEFAULT_LAT, DEFAULT_LON, isCompactViewport() ? 3.25 : 2.68)
  );

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  mountEl.appendChild(renderer.domElement);

  // Balanced orbital lighting so both sunlit and far sides remain readable
  scene.add(new THREE.AmbientLight(0xcbe2ff, 0.72));
  scene.add(new THREE.HemisphereLight(0xd8ecff, 0x162b46, 0.52));
  const sunLight = new THREE.DirectionalLight(0xfff6e5, 1.45);
  sunLight.position.set(5, 3.2, 4.5);
  scene.add(sunLight);
  const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.48);
  rimLight.position.set(-5, -2.5, -4);
  scene.add(rimLight);

  const stars = createStarfield(2000);
  scene.add(stars);

  const highRes =
    renderer.capabilities.maxTextureSize >= 4096 &&
    !window.matchMedia('(pointer: coarse)').matches;
  const earthTextures = createEarthTextures(
    topology,
    renderer.capabilities.getMaxAnisotropy(),
    highRes
  );

  const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 96, 64);
  const earthMat = new THREE.MeshPhongMaterial({
    map: earthTextures.diffuseMap,
    specularMap: earthTextures.specularMap,
    specular: new THREE.Color(0x6fb7e8),
    shininess: 22,
    bumpMap: earthTextures.bumpMap,
    bumpScale: 0.011,
  });
  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  scene.add(earthMesh);

  const atmosphere = createAtmosphereGroup(EARTH_RADIUS);
  scene.add(atmosphere);

  const overlay = createCountryOverlay(EARTH_RADIUS, topology);
  scene.add(overlay.group);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 1.38;
  controls.maxDistance = 4.6;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.42;

  let continentFilter: ContinentFilter = 'all';
  let selectedCountry: CountryInfo | null = null;
  let hoveredCountry: CountryInfo | null = null;
  let flyAnim: FlyAnimation | null = null;
  let rafId: number | null = null;
  let paused = false;
  let disposed = false;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const tempVec = new THREE.Vector3();
  const clock = new THREE.Clock();

  const syncOverlay = () => overlay.setState(continentFilter, selectedCountry, hoveredCountry);

  function setAutoRotateInternal(enabled: boolean): void {
    if (controls.autoRotate === enabled) return;
    controls.autoRotate = enabled;
    callbacks.onAutoRotateChange?.(enabled);
  }

  function startFlyTo(lat: number, lon: number, targetDist: number): void {
    flyAnim = {
      startTime: performance.now(),
      durationMs: 920,
      fromDir: camera.position.clone().normalize(),
      toDir: latLonToVector3(lat, lon, 1).normalize(),
      fromDist: camera.position.length(),
      toDist: targetDist,
    };
  }

  controls.addEventListener('start', () => {
    flyAnim = null;
    if (controls.autoRotate) setAutoRotateInternal(false);
  });

  function pickAtClient(clientX: number, clientY: number): CountryInfo | null {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);

    const hits = raycaster.intersectObject(earthMesh, false);
    if (hits.length === 0) return null;
    return overlay.pickAtPoint(hits[0].point, camera.position.length(), continentFilter);
  }

  function projectCountryCapital(country: CountryInfo): ScreenProjection {
    const worldPos = latLonToVector3(country.lat, country.lon, PIN_LABEL_RADIUS);
    const surfaceNormal = worldPos.clone().normalize();
    const toCam = tempVec.copy(camera.position).sub(worldPos).normalize();
    const visible = surfaceNormal.dot(toCam) > 0.12;

    const projected = worldPos.project(camera);
    const rect = renderer.domElement.getBoundingClientRect();
    return {
      x: (projected.x * 0.5 + 0.5) * rect.width,
      y: (-projected.y * 0.5 + 0.5) * rect.height,
      visible,
    };
  }

  let downPos: { x: number; y: number; pointerId: number } | null = null;
  let activePointers = 0;

  const onPointerDown = (e: PointerEvent) => {
    activePointers++;
    downPos =
      activePointers === 1 && e.button === 0
        ? { x: e.clientX, y: e.clientY, pointerId: e.pointerId }
        : null;
  };

  const onPointerUp = (e: PointerEvent) => {
    activePointers = Math.max(0, activePointers - 1);
    if (!downPos || downPos.pointerId !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (moved > 7) return;

    const picked = pickAtClient(e.clientX, e.clientY);
    if (picked) selectCountry(picked, true);
  };

  const onPointerCancel = () => {
    activePointers = 0;
    downPos = null;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
    const picked = pickAtClient(e.clientX, e.clientY);
    if (picked?.iso2 !== hoveredCountry?.iso2) {
      hoveredCountry = picked;
      syncOverlay();
      renderer.domElement.style.cursor = picked ? 'pointer' : 'grab';
    }
    if (picked) {
      const rect = renderer.domElement.getBoundingClientRect();
      callbacks.onHoverCountry(picked, {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        visible: true,
      });
    } else {
      callbacks.onHoverCountry(null, null);
    }
  };

  const onPointerLeave = () => {
    if (hoveredCountry) {
      hoveredCountry = null;
      syncOverlay();
      renderer.domElement.style.cursor = 'grab';
    }
    callbacks.onHoverCountry(null, null);
  };

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', onPointerCancel);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);

  const onResize = () => {
    if (disposed) return;
    const w = Math.max(1, mountEl.clientWidth);
    const h = Math.max(1, mountEl.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  const onVisibilityChange = () => {
    if (document.hidden) stopLoop();
    else if (!paused && !disposed) startLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  function selectCountry(country: CountryInfo | null, flyTo = true): void {
    selectedCountry = country;
    syncOverlay();
    callbacks.onSelectCountry(country);

    if (country && flyTo) {
      setAutoRotateInternal(false);
      const desiredDist = Math.min(camera.position.length(), isCompactViewport() ? 2.45 : 2.02);
      startFlyTo(country.lat, country.lon, Math.max(1.58, desiredDist));
    }
  }

  function renderFrame(): void {
    if (paused || disposed || document.hidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(renderFrame);

    if (flyAnim) {
      const rawT = Math.min(1, (performance.now() - flyAnim.startTime) / flyAnim.durationMs);
      const eased = 1 - Math.pow(1 - rawT, 3);
      const dir = interpolateSphereDirection(flyAnim.fromDir, flyAnim.toDir, eased);
      const dist = THREE.MathUtils.lerp(flyAnim.fromDist, flyAnim.toDist, eased);
      camera.position.copy(dir.multiplyScalar(dist));
      if (rawT >= 1) flyAnim = null;
    }

    sunLight.position
      .copy(camera.position)
      .normalize()
      .multiplyScalar(5)
      .add(new THREE.Vector3(2.2, 2.0, 1.2));

    controls.update();
    overlay.update(clock.getElapsedTime());
    renderer.render(scene, camera);
    callbacks.onRenderTick?.();
  }

  function startLoop(): void {
    if (rafId !== null || paused || disposed || document.hidden) return;
    rafId = requestAnimationFrame(renderFrame);
  }

  function stopLoop(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  startLoop();

  return {
    selectCountry,
    flyToCountry(country: CountryInfo) {
      setAutoRotateInternal(false);
      startFlyTo(country.lat, country.lon, isCompactViewport() ? 2.35 : 1.95);
    },
    setContinentFilter(filter: ContinentFilter) {
      continentFilter = filter;
      syncOverlay();
    },
    setAutoRotate: setAutoRotateInternal,
    isAutoRotating: () => controls.autoRotate,
    resetView() {
      selectCountry(null, false);
      startFlyTo(DEFAULT_LAT, DEFAULT_LON, isCompactViewport() ? 3.25 : 2.68);
      setAutoRotateInternal(true);
    },
    projectCountryCapital,
    pause() {
      paused = true;
      stopLoop();
    },
    resume() {
      if (disposed) return;
      paused = false;
      onResize();
      startLoop();
    },
    dispose() {
      disposed = true;
      stopLoop();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      earthTextures.dispose();
      overlay.dispose();
      stars.geometry.dispose();
      (stars.material as THREE.Material).dispose();
      atmosphere.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (obj.material instanceof THREE.Material) obj.material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
