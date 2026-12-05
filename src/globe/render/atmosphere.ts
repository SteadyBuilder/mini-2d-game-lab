import * as THREE from 'three';

const OUTER_HALO_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const OUTER_HALO_FRAGMENT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vec3 viewDir = normalize(vViewPosition);
    // On a BackSide sphere, -dot(vNormal, viewDir) is 0 at the outer silhouette
    // and peaks toward the Earth's horizon limb, giving a seamless fade into space.
    float ndotv = clamp(-dot(normalize(vNormal), viewDir), 0.0, 1.0);
    float glow = pow(smoothstep(0.0, 0.56, ndotv), 2.5) * 0.72;
    vec3 color = mix(vec3(0.14, 0.48, 0.92), vec3(0.56, 0.86, 1.0), glow);
    gl_FragColor = vec4(color, glow);
  }
`;

const INNER_RIM_FRAGMENT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  void main() {
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), viewDir), 0.0), 3.6);
    vec3 color = vec3(0.35, 0.76, 1.0);
    gl_FragColor = vec4(color, fresnel * 0.34);
  }
`;

export function createAtmosphereGroup(earthRadius: number): THREE.Group {
  const group = new THREE.Group();

  const innerGeo = new THREE.SphereGeometry(earthRadius * 1.005, 64, 48);
  const innerMat = new THREE.ShaderMaterial({
    vertexShader: OUTER_HALO_VERTEX,
    fragmentShader: INNER_RIM_FRAGMENT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  group.add(new THREE.Mesh(innerGeo, innerMat));

  const outerGeo = new THREE.SphereGeometry(earthRadius * 1.14, 64, 48);
  const outerMat = new THREE.ShaderMaterial({
    vertexShader: OUTER_HALO_VERTEX,
    fragmentShader: OUTER_HALO_FRAGMENT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  group.add(new THREE.Mesh(outerGeo, outerMat));

  return group;
}

export function createStarfield(count = 2000): THREE.Points {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [
    new THREE.Color('#e2eeff'),
    new THREE.Color('#bfd9ff'),
    new THREE.Color('#fff5dc'),
    new THREE.Color('#d4e7ff'),
  ];

  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const radius = 16 + Math.random() * 18;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const base = palette[i % palette.length];
    const brightness = 0.45 + Math.random() * 0.55;
    colors[i * 3] = base.r * brightness;
    colors[i * 3 + 1] = base.g * brightness;
    colors[i * 3 + 2] = base.b * brightness;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.085,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    sizeAttenuation: true,
    depthWrite: false,
  });

  return new THREE.Points(geo, mat);
}

export interface CapitalBeacon {
  group: THREE.Group;
  pulseRing: THREE.Mesh;
  pulseMaterial: THREE.MeshBasicMaterial;
  setPosition: (surfacePos: THREE.Vector3) => void;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

export function createCapitalBeacon(): CapitalBeacon {
  const group = new THREE.Group();
  group.visible = false;

  const coreGeo = new THREE.SphereGeometry(0.014, 16, 16);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.set(0, 0, 0.008);
  group.add(coreMesh);

  const stemGeo = new THREE.CylinderGeometry(0.0022, 0.004, 0.055, 8);
  stemGeo.rotateX(Math.PI / 2);
  const stemMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.9,
  });
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.position.set(0, 0, 0.028);
  group.add(stemMesh);

  const ringGeo = new THREE.RingGeometry(0.018, 0.026, 32);
  const pulseMaterial = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseRing = new THREE.Mesh(ringGeo, pulseMaterial);
  pulseRing.position.set(0, 0, 0.006);
  group.add(pulseRing);

  const staticRingGeo = new THREE.RingGeometry(0.015, 0.019, 32);
  const staticRingMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const staticRing = new THREE.Mesh(staticRingGeo, staticRingMat);
  staticRing.position.set(0, 0, 0.005);
  group.add(staticRing);

  const zAxis = new THREE.Vector3(0, 0, 1);

  return {
    group,
    pulseRing,
    pulseMaterial,
    setPosition(surfacePos: THREE.Vector3) {
      group.position.copy(surfacePos);
      const normal = surfacePos.clone().normalize();
      group.quaternion.setFromUnitVectors(zAxis, normal);
      group.visible = true;
    },
    update(elapsedSec: number) {
      if (!group.visible) return;
      const cycle = (elapsedSec * 0.9) % 1;
      const scale = 1 + cycle * 2.1;
      pulseRing.scale.set(scale, scale, 1);
      pulseMaterial.opacity = (1 - cycle) * 0.8;
    },
    dispose() {
      coreGeo.dispose();
      coreMat.dispose();
      stemGeo.dispose();
      stemMat.dispose();
      ringGeo.dispose();
      pulseMaterial.dispose();
      staticRingGeo.dispose();
      staticRingMat.dispose();
    },
  };
}
