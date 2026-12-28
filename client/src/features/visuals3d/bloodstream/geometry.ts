import * as THREE from 'three';
import type { CameraSettings, CellSettings, FlowSettings } from './settings';

export interface Lane {
  coverage: number;
  outerX: number;
  outerY: number;
  innerX: number;
  innerY: number;
  phase: number;
  frequency: number;
}

export interface LaneOffset {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface FrustumHalfSize {
  width: number;
  height: number;
  tangent: number;
}

/** Deterministic Mulberry32 PRNG used identically across geometry, lanes, and physics. */
export function seededRandom(seed = 173): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 1831565813) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generates a biconcave erythrocyte (red blood cell) BufferGeometry with pole-smoothed normals and vertex AO. */
export function createBloodCellGeometry(
  cell: CellSettings,
  radialSegments = 88,
  ringSegments = 48,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ring = 0; ring <= ringSegments; ring++) {
    const phi = (ring / ringSegments) * Math.PI;
    const sinPhi = Math.sin(phi);
    const sinPhiSq = sinPhi * sinPhi;
    const profile =
      1 -
      cell.dent +
      cell.dent * ((2.2 + cell.rim * 0.9) * sinPhiSq - (0.8 + cell.rim * 0.5) * sinPhiSq * sinPhiSq);
    const baseZ = cell.thickness * Math.cos(phi) * profile;

    for (let seg = 0; seg <= radialSegments; seg++) {
      const theta = (seg / radialSegments) * Math.PI * 2;
      const asym =
        cell.asymmetry *
        (0.46 * Math.sin(theta * 3 + 0.4) +
          0.26 * Math.cos(theta * 5 - phi * 2) +
          0.18 * Math.sin(theta * 9 + phi * 3));
      const radius = cell.radius * sinPhi * (1 + asym * sinPhi);
      const z = baseZ * (1 + asym * 0.6) + cell.asymmetry * 0.16 * sinPhiSq * Math.sin(theta * 4 + phi * 2);

      positions.push(radius * Math.cos(theta), radius * Math.sin(theta), z);
      uvs.push(seg / radialSegments, ring / ringSegments);

      const occlusion = 1 - cell.dent * (0.68 - 0.68 * THREE.MathUtils.smoothstep(sinPhi, 0.12, 0.88));
      colors.push(occlusion, occlusion, occlusion);

      if (ring < ringSegments && seg < radialSegments) {
        const a = ring * (radialSegments + 1) + seg;
        const b = a + radialSegments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Weld seam normals across theta=0 / theta=2π and flatten pole normals.
  const normals = geometry.attributes.normal;
  const seamNormal = new THREE.Vector3();
  const endNormal = new THREE.Vector3();
  for (let ring = 1; ring < ringSegments; ring++) {
    const startIdx = ring * (radialSegments + 1);
    const endIdx = startIdx + radialSegments;
    seamNormal
      .fromBufferAttribute(normals, startIdx)
      .add(endNormal.fromBufferAttribute(normals, endIdx))
      .normalize();
    normals.setXYZ(startIdx, seamNormal.x, seamNormal.y, seamNormal.z);
    normals.setXYZ(endIdx, seamNormal.x, seamNormal.y, seamNormal.z);
  }
  for (let seg = 0; seg <= radialSegments; seg++) {
    normals.setXYZ(seg, 0, 0, 1);
    normals.setXYZ(ringSegments * (radialSegments + 1) + seg, 0, 0, -1);
  }

  geometry.computeBoundingSphere();
  return geometry;
}

/** Generates a lightweight convex-hull point cloud for Rapier3D physics collision shapes. */
export function createCellHullVertices(cell: CellSettings, scale: number): Float32Array {
  const vertices: number[] = [];
  for (let ring = 0; ring <= 8; ring++) {
    const phi = (ring / 8) * Math.PI;
    const sinPhi = Math.sin(phi);
    const sinPhiSq = sinPhi * sinPhi;
    const profile =
      1 -
      cell.dent +
      cell.dent * ((2.2 + cell.rim * 0.9) * sinPhiSq - (0.8 + cell.rim * 0.5) * sinPhiSq * sinPhiSq);
    const baseZ = cell.thickness * Math.cos(phi) * profile * scale;
    const segCount = ring === 0 || ring === 8 ? 1 : 16;

    for (let seg = 0; seg < segCount; seg++) {
      const theta = (seg / segCount) * Math.PI * 2;
      const asym =
        cell.asymmetry *
        (0.46 * Math.sin(theta * 3 + 0.4) +
          0.26 * Math.cos(theta * 5 - phi * 2) +
          0.18 * Math.sin(theta * 9 + phi * 3));
      const radius = cell.radius * sinPhi * (1 + asym * sinPhi) * scale;
      vertices.push(
        radius * Math.cos(theta),
        radius * Math.sin(theta),
        baseZ * (1 + asym * 0.6) + cell.asymmetry * 0.16 * sinPhiSq * Math.sin(theta * 4 + phi * 2) * scale,
      );
    }
  }
  return new Float32Array(vertices);
}

/** Generates a 512×512 seamless multi-octave membrane noise DataTexture for cell surface micro-relief. */
export function createMembraneTexture(): THREE.DataTexture {
  const size = 512;
  const rand = seededRandom(91);
  const octaves = [8, 24, 64, 160].map((count) => ({
    count,
    values: Float32Array.from({ length: count * count }, rand),
  }));
  const weights = [0.18, 0.23, 0.3, 0.29];
  const data = new Uint8Array(size * size * 4);
  const smooth = (t: number) => t * t * (3 - 2 * t);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let acc = 0;
      for (let o = 0; o < octaves.length; o++) {
        const { count, values } = octaves[o];
        const gx = (x / size) * count;
        const gy = (y / size) * count;
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        const fx = smooth(gx - ix);
        const fy = smooth(gy - iy);
        const sample = (dx: number, dy: number) => values[((iy + dy) % count) * count + ((ix + dx) % count)];
        acc +=
          THREE.MathUtils.lerp(
            THREE.MathUtils.lerp(sample(0, 0), sample(1, 0), fx),
            THREE.MathUtils.lerp(sample(0, 1), sample(1, 1), fx),
            fy,
          ) * weights[o];
      }
      const idx = (y * size + x) * 4;
      const byte = Math.round(acc * 255);
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Creates a deterministic screen-space lane descriptor for a streaming blood cell. */
export function createLane(index: number): Lane {
  const rand = seededRandom(index * 607 + 1049);
  const quadrant = index % 4;
  const signX = quadrant < 2 ? 1 : -1;
  const signY = quadrant % 2 === 0 ? 1 : -1;

  return {
    coverage: (((index * 7) % 10) + 0.5) / 10,
    outerX: signX * (0.4 + rand() * 0.43),
    outerY: signY * (0.4 + rand() * 0.43),
    innerX: (rand() - 0.5) * 1.05,
    innerY: (rand() - 0.5) * 1.05,
    phase: rand() * Math.PI * 2,
    frequency: 0.7 + rand() * 0.6,
  };
}

/** Computes perspective frustum half-width and half-height at depth z relative to camera at z=16. */
export function frustumHalfSize(camera: CameraSettings, aspect: number, z: number): FrustumHalfSize {
  const tangent = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom;
  const halfHeight = Math.max(1.5, 16 - z) * tangent;
  return {
    width: halfHeight * aspect,
    height: halfHeight,
    tangent,
  };
}

/** Computes a lane's chaotic sinusoidal offset and velocity derivative in normalized frustum space. */
export function laneOffset(lane: Lane, time: number, flow: FlowSettings, isOuter: boolean): LaneOffset {
  const chaos = lane.phase;
  const amp = flow.chaos;
  const t = time * lane.frequency;
  const spreadScale = THREE.MathUtils.clamp(0.85 + (flow.spread - 1) * 0.15, 0.75, 1.05);
  const baseX = isOuter ? lane.outerX : lane.innerX;
  const baseY = isOuter ? lane.outerY : lane.innerY;

  return {
    x: spreadScale * baseX + amp * (Math.sin(t * 0.24 + chaos) * 0.115 + Math.sin(t * 0.51 + chaos * 2) * 0.045),
    y: spreadScale * baseY + amp * (Math.cos(t * 0.21 + chaos) * 0.11 + Math.sin(t * 0.43 + chaos * 3) * 0.04),
    dx:
      amp *
      lane.frequency *
      (Math.cos(t * 0.24 + chaos) * 0.115 * 0.24 + Math.cos(t * 0.51 + chaos * 2) * 0.045 * 0.51),
    dy:
      amp *
      lane.frequency *
      (-Math.sin(t * 0.21 + chaos) * 0.11 * 0.21 + Math.cos(t * 0.43 + chaos * 3) * 0.04 * 0.43),
  };
}

/** Smooth scale fade-in as distant cells emerge from the far fog plane (z = -56). */
export function appearanceFactor(z: number, distance = 22): number {
  return THREE.MathUtils.smoothstep(z, -56, -56 + distance);
}

/** Frame-rate independent exponential smoothing step used for POV camera parallax. */
export function smoothParallaxStep(
  current: number,
  target: number,
  smoothing: number,
  dt: number,
): number {
  const alpha = smoothing > 0 ? 1 - Math.exp(-dt / smoothing) : 1;
  return current + (target - current) * alpha;
}

/** Computes world-space POV camera offset from normalized pointer coordinates (-1..1). */
export function computeCameraOffset(
  pointerX: number,
  pointerY: number,
  parallax: number,
): { x: number; y: number } {
  return {
    x: pointerX * parallax,
    y: -pointerY * parallax * 0.6,
  };
}
