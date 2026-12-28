import * as THREE from 'three';
import { seededRandom } from './geometry';
import type { SceneSettings } from './settings';

const MAX_LABELS = 16;
const MAX_GLYPHS = 700;
const formatSigned = (value: number) => `${value >= 0 ? '+' : '-'}${Math.abs(value).toFixed(2)}`;

interface VisionNode {
  x: number;
  y: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  start: number;
  duration: number;
  phase: number;
}

class DynamicLines {
  data: Float32Array;
  geometry: THREE.BufferGeometry;
  material: THREE.LineBasicMaterial;
  object: THREE.LineSegments;
  count = 0;

  constructor(maxSegments: number, color: string, opacity: number) {
    this.data = new Float32Array(maxSegments * 6);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.data, 3).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.object = new THREE.LineSegments(this.geometry, this.material);
    this.object.frustumCulled = false;
  }

  clear() {
    this.count = 0;
  }

  segment(x1: number, y1: number, x2: number, y2: number, z = 0) {
    const offset = this.count * 6;
    if (offset + 6 > this.data.length) return;
    this.data.set([x1, y1, z, x2, y2, z], offset);
    this.count++;
  }

  commit() {
    this.geometry.setDrawRange(0, this.count * 2);
    this.geometry.attributes.position.needsUpdate = true;
  }
}

interface GlyphAtlas {
  chars: string;
  cols: number;
  rows: number;
  positions: Float32Array;
  uvs: Float32Array;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshBasicMaterial;
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
  count: number;
}

function createGlyphAtlas(anisotropy = 1): GlyphAtlas {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+-./:_%()[]?';
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '600 48px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 48; i++) {
    ctx.fillText(chars[i], (i % 16) * 32 + 16, Math.floor(i / 16) * 64 + 48);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = anisotropy;

  const positions = new Float32Array(MAX_GLYPHS * 12);
  const uvs = new Float32Array(MAX_GLYPHS * 8);
  const indices = new Uint16Array(MAX_GLYPHS * 6);
  for (let i = 0; i < MAX_GLYPHS; i++) {
    indices.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    color: '#c2d2d5',
    transparent: true,
    opacity: 0.7,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;

  return {
    chars,
    cols: 16,
    rows: 3,
    positions,
    uvs,
    geometry,
    material,
    mesh,
    texture,
    count: 0,
  };
}

/**
 * 3D computer-vision tracking overlay rendered directly inside WebGL on the hero RBC.
 * Automatically flips to the camera-facing side as the POV sweeps past the cell plane.
 */
export class BloodVision {
  settings: SceneSettings;
  scene = new THREE.Scene();
  root = new THREE.Group();
  plane = new THREE.Group();
  random = seededRandom(513);
  nodes: VisionNode[] = [];
  analysisTime = 0;
  lastTime = 0;
  cameraLocal = new THREE.Vector3();
  inverse = new THREE.Quaternion();
  euler = new THREE.Euler();
  dummy = new THREE.Object3D();
  front = 1;
  half = 2;
  surfaceDepth = 0.5;
  nodeRadius = 0;

  frame: DynamicLines;
  ticks: DynamicLines;
  links: DynamicLines;
  markers: DynamicLines;
  scan: DynamicLines;
  glyphs: GlyphAtlas;
  cards: THREE.InstancedMesh;

  constructor(settings: SceneSettings, anisotropy = 1) {
    this.settings = settings;
    this.scene.add(this.root);
    this.root.add(this.plane);

    this.frame = new DynamicLines(700, settings.vision.color, 0.4);
    this.ticks = new DynamicLines(250, settings.vision.color, 0.65);
    this.links = new DynamicLines(60, settings.vision.color, 0.2);
    this.markers = new DynamicLines(192, settings.vision.color, 0.8);
    this.scan = new DynamicLines(6, settings.vision.color, 0.3);

    this.links.object.renderOrder = 1;
    this.scan.object.renderOrder = 1;
    this.markers.object.renderOrder = 4;

    this.glyphs = createGlyphAtlas(anisotropy);
    this.cards = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: settings.vision.backgroundColor,
        transparent: true,
        opacity: 0.38,
        depthTest: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      MAX_LABELS,
    );
    this.cards.frustumCulled = false;
    this.cards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cards.renderOrder = 3;

    this.plane.add(
      this.frame.object,
      this.ticks.object,
      this.links.object,
      this.scan.object,
      this.cards,
      this.markers.object,
      this.glyphs.mesh,
    );

    this.sync();
  }

  private randomTarget(index: number) {
    const r = (0.4 + this.random() * 0.5) * this.settings.cell.radius;
    const step = (Math.PI * 2) / this.settings.vision.markers;
    const angle = index * step + (this.random() - 0.5) * step * 0.8;
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
  }

  sync() {
    const { vision, cell } = this.settings;
    this.half = cell.radius * vision.margin;
    this.frame.clear();
    this.ticks.clear();

    const half = this.half;
    const dash = half / 65;
    for (let x = -half; x < half; x += dash * 3) {
      this.frame.segment(x, half, Math.min(x + dash, half), half);
      this.frame.segment(x, -half, Math.min(x + dash, half), -half);
    }
    for (let y = -half; y < half; y += dash * 4) {
      this.frame.segment(-half, y, -half, Math.min(y + dash, half));
      this.frame.segment(half, y, half, Math.min(y + dash, half));
    }

    for (let i = 0; i <= vision.ticks; i++) {
      const x = -half + (i / vision.ticks) * half * 2;
      const tickLen = half * (i % 10 === 0 ? 0.055 : i % 5 === 0 ? 0.033 : 0.015);
      this.ticks.segment(x, half, x, half + tickLen);
      this.ticks.segment(x, -half, x, -half - tickLen);
    }

    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        this.ticks.segment(sx * half, sy * half, sx * (half - half * 0.085), sy * half);
        this.ticks.segment(sx * half, sy * half, sx * half, sy * (half - half * 0.085));
      }
    }

    this.frame.commit();
    this.ticks.commit();

    this.surfaceDepth = 0;
    for (let i = 0; i <= 64; i++) {
      const phi = (i / 64) * (Math.PI / 2);
      const sinPhiSq = Math.sin(phi) ** 2;
      const profile =
        1 -
        cell.dent +
        cell.dent * ((2.2 + cell.rim * 0.9) * sinPhiSq - (0.8 + cell.rim * 0.5) * sinPhiSq * sinPhiSq);
      this.surfaceDepth = Math.max(this.surfaceDepth, cell.thickness * Math.cos(phi) * profile);
    }
    this.surfaceDepth *= 1 + cell.asymmetry;

    if (this.nodes.length !== vision.markers) {
      this.nodes = Array.from({ length: vision.markers }, (_, i) => {
        const angle = (i / vision.markers) * Math.PI * 2 + 0.1;
        const point = {
          x: Math.cos(angle) * cell.radius * 0.68,
          y: Math.sin(angle) * cell.radius * 0.68,
        };
        return {
          ...point,
          from: { ...point },
          to: this.randomTarget(i),
          start: this.analysisTime,
          duration: 2 + this.random() * 3,
          phase: this.random() * 6.28,
        };
      });
    } else if (this.nodeRadius && this.nodeRadius !== cell.radius) {
      const ratio = cell.radius / this.nodeRadius;
      for (const node of this.nodes) {
        node.x *= ratio;
        node.y *= ratio;
        node.from.x *= ratio;
        node.from.y *= ratio;
        node.to.x *= ratio;
        node.to.y *= ratio;
      }
    }
    this.nodeRadius = cell.radius;

    for (const lines of [this.frame, this.ticks, this.links, this.markers, this.scan]) {
      lines.material.color.set(vision.color);
    }
    this.glyphs.material.color.set(vision.textColor);
    (this.cards.material as THREE.MeshBasicMaterial).color.set(vision.backgroundColor);
    this.root.visible = vision.enabled;
  }

  private drawText(text: string, x: number, y: number, size: number) {
    const glyphs = this.glyphs;
    const advance = size * 0.6;
    let cursorX = x;

    for (const ch of text) {
      if (ch !== ' ' && glyphs.count < MAX_GLYPHS) {
        const charIdx = Math.max(0, glyphs.chars.indexOf(ch));
        const slot = glyphs.count++;
        glyphs.positions.set(
          [cursorX, y, 0.004, cursorX + advance, y, 0.004, cursorX + advance, y + size, 0.004, cursorX, y + size, 0.004],
          slot * 12,
        );
        const u0 = (charIdx % glyphs.cols) / glyphs.cols;
        const u1 = u0 + 1 / glyphs.cols;
        const v1 = 1 - Math.floor(charIdx / glyphs.cols) / glyphs.rows;
        const v0 = v1 - 1 / glyphs.rows;
        glyphs.uvs.set([u0, v0, u1, v0, u1, v1, u0, v1], slot * 8);
      }
      cursorX += advance;
    }
    return text.length * advance;
  }

  update(hero: THREE.Object3D, camera: THREE.Camera, time: number, impactPulse: number) {
    const { vision, cell } = this.settings;
    this.analysisTime += Math.max(0, time - this.lastTime) * vision.speed;
    this.lastTime = time;
    this.root.visible = vision.enabled;
    if (!vision.enabled) return;

    this.root.position.copy(hero.position);
    this.root.quaternion.copy(hero.quaternion);
    this.root.scale.copy(hero.scale);

    this.inverse.copy(hero.quaternion).invert();
    this.cameraLocal.copy(camera.position).sub(hero.position).applyQuaternion(this.inverse);
    if (Math.abs(this.cameraLocal.z) > 0.3) {
      this.front = Math.sign(this.cameraLocal.z);
    }

    this.plane.position.z = this.front * (this.surfaceDepth + vision.offset);
    this.plane.rotation.y = this.front < 0 ? Math.PI : 0;

    const s = this.analysisTime;
    const opacity = Math.min(1, vision.opacity + impactPulse * 0.2);

    this.frame.material.opacity = opacity * 0.27;
    this.ticks.material.opacity = opacity * 0.72;
    this.markers.material.opacity = opacity * 0.95;
    this.links.material.opacity = opacity * vision.links;
    this.scan.material.opacity = opacity * 0.33;
    this.glyphs.material.opacity = opacity;
    (this.cards.material as THREE.MeshBasicMaterial).opacity = opacity * vision.backgroundOpacity;

    this.markers.clear();
    this.links.clear();
    this.scan.clear();
    this.glyphs.count = 0;
    this.cards.count = vision.labels ? this.nodes.length : 0;

    const radius = cell.radius;
    const bracket = vision.fontSize * 0.67;
    const corner = bracket * 0.52;
    const quantizedTime = Math.floor(s * 9) / 9;
    const placed: Array<{ x: number; y: number; width: number }> = [];

    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      if (s - node.start >= node.duration) {
        node.from = { x: node.x, y: node.y };
        node.to = this.randomTarget(i);
        node.start = s;
        node.duration = 2 + this.random() * 3;
      }

      const t = THREE.MathUtils.smoothstep(s - node.start, 0, node.duration);
      node.x = THREE.MathUtils.lerp(node.from.x, node.to.x, t);
      node.y = THREE.MathUtils.lerp(node.from.y, node.to.y, t);

      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const bx = node.x + bracket * sx;
          const by = node.y + bracket * sy;
          this.markers.segment(bx, by, bx - corner * sx, by);
          this.markers.segment(bx, by, bx, by - corner * sy);
        }
      }

      if (vision.labels) {
        const label = `${String(i + 1).padStart(2, '0')} ${formatSigned(node.x / radius)} ${formatSigned(
          node.y / radius,
        )} ${formatSigned(Math.sin(quantizedTime * 0.7 + node.phase) * 0.18)}`;
        const width = label.length * vision.fontSize * 0.6;
        const labelX = THREE.MathUtils.clamp(
          node.x + bracket * 1.6,
          -this.half + 0.04,
          this.half - width - 0.04,
        );
        const baseY = Math.min(this.half - vision.fontSize, node.y + bracket * 1.3);
        let labelY = baseY;

        for (let attempt = 0; attempt < 16; attempt++) {
          const collides = placed.some(
            (box) =>
              labelX < box.x + box.width + 0.025 &&
              labelX + width + 0.025 > box.x &&
              labelY < box.y + vision.fontSize * 1.2 &&
              labelY + vision.fontSize * 1.2 > box.y,
          );
          if (!collides) break;
          const step = Math.ceil((attempt + 1) / 2) * vision.fontSize * 1.55 * (attempt % 2 ? -1 : 1);
          labelY = THREE.MathUtils.clamp(baseY + step, -this.half + 0.04, this.half - vision.fontSize - 0.04);
        }

        placed.push({ x: labelX, y: labelY, width });
        if (Math.abs(labelY - baseY) > 0.01) {
          this.links.segment(node.x, node.y, labelX, labelY + vision.fontSize * 0.5);
        }
        this.drawText(label, labelX, labelY, vision.fontSize);

        this.dummy.position.set(labelX + width / 2, labelY + vision.fontSize * 0.5, 0.002);
        this.dummy.quaternion.identity();
        this.dummy.scale.set(width + 0.035, vision.fontSize, 1);
        this.dummy.updateMatrix();
        this.cards.setMatrixAt(i, this.dummy.matrix);
      }
    }

    const connected = new Set<string>();
    for (let i = 0; i < this.nodes.length; i++) {
      const a = this.nodes[i];
      const nearest = this.nodes
        .map((b, index) => ({ index, distance: Math.hypot(a.x - b.x, a.y - b.y) }))
        .filter((item) => item.index !== i)
        .sort((p, q) => p.distance - q.distance)
        .slice(0, 2);

      for (const item of nearest) {
        const edge = `${Math.min(i, item.index)}:${Math.max(i, item.index)}`;
        if (connected.has(edge)) continue;
        connected.add(edge);
        const b = this.nodes[item.index];
        this.links.segment(a.x, a.y, b.x, b.y);
      }
    }

    if (vision.scan) {
      const scanY = Math.sin(s * 0.8) * radius;
      const scanHalfX = Math.sqrt(Math.max(0, radius * radius - scanY * scanY));
      this.scan.segment(-scanHalfX, scanY, scanHalfX, scanY);
      this.scan.segment(-scanHalfX * 0.98, scanY + 0.017, scanHalfX * 0.98, scanY + 0.017);
    }

    this.euler.setFromQuaternion(hero.quaternion, 'YXZ');
    const rotationDeg = Math.round(THREE.MathUtils.radToDeg(this.euler.y));
    const frame = String(Math.floor(time * 24)).padStart(6, '0');
    this.drawText('CELL ROTATION ' + formatSigned(rotationDeg) + ' DEG', -this.half, this.half + 0.12, vision.fontSize * 0.83);
    this.drawText(
      'FRAME ' + frame + ' · ' + String(this.nodes.length).padStart(2, '0') + ' MARKERS',
      -this.half,
      -this.half - 0.19,
      vision.fontSize * 0.83,
    );
    this.markers.commit();
    this.links.commit();
    this.scan.commit();
    this.glyphs.geometry.setDrawRange(0, this.glyphs.count * 6);
    this.glyphs.geometry.attributes.position.needsUpdate = true;
    this.glyphs.geometry.attributes.uv.needsUpdate = true;
    this.cards.instanceMatrix.needsUpdate = true;
  }

  render(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
    if (!this.root.visible) return;
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    try {
      renderer.render(this.scene, camera);
    } finally {
      renderer.autoClear = prevAutoClear;
    }
  }

  dispose() {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => materials.add(m));
        else materials.add(mesh.material);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.glyphs.texture.dispose();
    this.cards.dispose();
  }
}

