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
  setPosition: (surfacePos: THREE.Vector3) => void;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

export function createCapitalBeacon(): CapitalBeacon {
  const group = new THREE.Group();
  group.visible = false;

  const coreGeo = new THREE.SphereGeometry(0.013, 16, 16);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xf7e3a1 });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.set(0, 0, 0.007);
  group.add(coreMesh);

  const stemGeo = new THREE.CylinderGeometry(0.002, 0.0032, 0.048, 8);
  stemGeo.rotateX(Math.PI / 2);
  const stemMat = new THREE.MeshBasicMaterial({
    color: 0xe0a83a,
    transparent: true,
    opacity: 0.92,
  });
  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  stemMesh.position.set(0, 0, 0.024);
  group.add(stemMesh);

  const innerRingGeo = new THREE.RingGeometry(0.017, 0.021, 36);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0xe0a83a,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.set(0, 0, 0.005);
  group.add(innerRing);

  const outerRingGeo = new THREE.RingGeometry(0.031, 0.0335, 48);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0xededef,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.position.set(0, 0, 0.004);
  group.add(outerRing);

  const zAxis = new THREE.Vector3(0, 0, 1);

  return {
    group,
    setPosition(surfacePos: THREE.Vector3) {
      group.position.copy(surfacePos);
      const normal = surfacePos.clone().normalize();
      group.quaternion.setFromUnitVectors(zAxis, normal);
      group.visible = true;
    },
    update() {
      // Static architectural reticle — no idle looping ping motion
    },
    dispose() {
      coreGeo.dispose();
      coreMat.dispose();
      stemGeo.dispose();
      stemMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      outerRingGeo.dispose();
      outerRingMat.dispose();
    },
  };
}
