import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  appearanceFactor,
  computeCameraOffset,
  createBloodCellGeometry,
  createLane,
  createMembraneTexture,
  seededRandom,
  smoothParallaxStep,
} from './geometry';
import { createMembraneMaterial, GradeShader } from './material';
import { BloodPhysics, type CellData } from './physics';
import type { SceneSettings } from './settings';
import { BloodVision } from './vision';

const MAX_CELLS = 140;
const MAX_SMALL_CELLS = 350;
const MAX_DUST = 3500;

interface DustParticle {
  x: number;
  y: number;
  z: number;
  phase: number;
  scale: number;
  pace: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Full-viewport 3D red blood cell scene with Rapier3D physics,
 * procedural biconcave geometry, studio lighting, 3D vision tracking frame,
 * and smooth pointer-driven POV parallax.
 */
export class BloodstreamScene {
  private container: HTMLElement;
  private settings: SceneSettings;
  private onError: (message: string) => void;
  private isSoftwareGl: boolean;
  private mobileQuery = window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 480px)');

  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private environmentTarget!: THREE.WebGLRenderTarget;
  private backgroundTexture: THREE.CanvasTexture | null = null;

  private keyLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private ambientLight!: THREE.HemisphereLight;

  private membraneTexture!: THREE.DataTexture;
  private material!: THREE.MeshPhysicalMaterial;
  private smallMaterial!: THREE.MeshPhysicalMaterial;
  private geometry!: THREE.BufferGeometry;
  private heroGeometry!: THREE.BufferGeometry;
  private smallGeometry!: THREE.BufferGeometry;
  private hero!: THREE.Mesh;
  private cells!: THREE.InstancedMesh;
  private smallCells!: THREE.InstancedMesh;
  private cellData: CellData[] = [];
  private smallData: CellData[] = [];

  private dustData: DustParticle[] = [];
  private dustRandom = seededRandom(221);
  private dustPositions!: Float32Array;
  private dustGeometry!: THREE.BufferGeometry;
  private dustMaterial!: THREE.ShaderMaterial;
  private dust!: THREE.Points;

  private occlusionMaterial = new THREE.MeshDepthMaterial({ colorWrite: false });
  private composer: EffectComposer | null = null;
  private bokeh: BokehPass | null = null;
  private bloom: UnrealBloomPass | null = null;
  private grade: ShaderPass | null = null;
  private output: OutputPass | null = null;

  private physics: BloodPhysics;
  private vision: BloodVision;

  private pointer = new THREE.Vector2(0, 0);
  private pointerSmooth = new THREE.Vector2(0, 0);
  private matrixDummy = new THREE.Object3D();
  private colorDummy = new THREE.Color();

  private time = 0;
  private lastTime = performance.now();
  private frameId = 0;
  private isDisposed = false;
  private touchActive = false;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchBaseX = 0;
  private touchBaseY = 0;

  private onResizeBound: () => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerLeaveBound: () => void;
  private onTouchStartBound: (e: TouchEvent) => void;
  private onTouchMoveBound: (e: TouchEvent) => void;
  private onTouchEndBound: () => void;
  private onVisibilityBound: () => void;
  private onContextLostBound: (e: Event) => void;

  constructor(container: HTMLElement, settings: SceneSettings, onError: (message: string) => void) {
    this.container = container;
    this.settings = settings;
    this.onError = onError;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene.fog = new THREE.FogExp2(settings.effects.fogColor, settings.effects.fog);
    this.camera = new THREE.PerspectiveCamera(settings.camera.fov, 1, 0.1, 90);
    this.camera.position.set(settings.camera.framingX, 0, 16);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor('#11151d');
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = settings.effects.exposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D red blood cell flow');
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.outline = 'none';
    this.renderer.domElement.style.cursor = 'default';
    container.appendChild(this.renderer.domElement);

    this.createEnvironment();
    this.createLights();
    this.createCells();

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    this.physics = new BloodPhysics(settings, this.cellData, this.smallData, aspect);
    this.physics.distribute();

    const maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.vision = new BloodVision(settings, maxAnisotropy);
    this.createParticles();
    if (!this.isSoftwareGl) {
      this.createPostprocessing();
    }
    this.updateBackground();
    this.applySettings();

    this.onResizeBound = () => this.resize();
    this.onPointerMoveBound = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.pointer.set(
        THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1),
        THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1),
      );
    };
    this.onPointerLeaveBound = () => this.pointer.set(0, 0);
    this.onTouchStartBound = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      this.touchActive = true;
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
      this.touchBaseX = this.pointer.x;
      this.touchBaseY = this.pointer.y;
    };
    this.onTouchMoveBound = (e: TouchEvent) => {
      if (!this.touchActive || e.touches.length !== 1) return;
      const dx = (e.touches[0].clientX - this.touchStartX) / Math.max(1, window.innerWidth * 0.5);
      const dy = (e.touches[0].clientY - this.touchStartY) / Math.max(1, window.innerHeight * 0.5);
      this.pointer.set(
        THREE.MathUtils.clamp(this.touchBaseX + dx, -1, 1),
        THREE.MathUtils.clamp(this.touchBaseY + dy, -1, 1),
      );
    };
    this.onTouchEndBound = () => {
      this.touchActive = false;
    };
    this.onVisibilityBound = () => {
      this.lastTime = performance.now();
    };
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.onError('Graphics context interrupted. Please reload the page.');
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
    document.addEventListener('pointerleave', this.onPointerLeaveBound);
    this.renderer.domElement.addEventListener('touchstart', this.onTouchStartBound, { passive: true });
    window.addEventListener('touchmove', this.onTouchMoveBound, { passive: true });
    window.addEventListener('touchend', this.onTouchEndBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);

    this.resize();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private createEnvironment() {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#10151b');
    const panelGeo = new THREE.PlaneGeometry(1, 1);

    const panels = [
      { color: '#d6f1fa', power: 3, pos: [7, 9, 4] as [number, number, number], size: [9, 5] as [number, number] },
      { color: '#ec2942', power: 2, pos: [-7, -3, 3] as [number, number, number], size: [7, 8] as [number, number] },
      { color: '#9edfea', power: 2.5, pos: [5, 4, -8] as [number, number, number], size: [5, 9] as [number, number] },
    ];

    for (const panel of panels) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(panel.color).multiplyScalar(panel.power),
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(panelGeo, mat);
      mesh.position.fromArray(panel.pos);
      mesh.scale.set(panel.size[0], panel.size[1], 1);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
    }

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.environmentTarget = pmrem.fromScene(envScene, 0.035);
    this.scene.environment = this.environmentTarget.texture;
    panelGeo.dispose();
    envScene.children.forEach((child) => {
      const mesh = child as THREE.Mesh;
      (mesh.material as THREE.Material).dispose();
    });
    pmrem.dispose();
  }

  private createLights() {
    this.keyLight = new THREE.DirectionalLight('#dcf5ff', 4.3);
    this.fillLight = new THREE.DirectionalLight('#ed1834', 2.6);
    this.fillLight.position.set(-7, -2, 4);
    this.rimLight = new THREE.DirectionalLight('#a0e3ee', 5.2);
    this.rimLight.position.set(5, 5, -8);
    this.ambientLight = new THREE.HemisphereLight('#b4d5e6', '#370511', 0.42);
    this.scene.add(this.keyLight, this.fillLight, this.rimLight, this.ambientLight);
  }

  private createCells() {
    this.membraneTexture = createMembraneTexture();
    this.membraneTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.material = createMembraneMaterial(this.settings, this.membraneTexture);
    this.geometry = createBloodCellGeometry(this.settings.cell);
    this.heroGeometry = createBloodCellGeometry(this.settings.cell, 144, 80);

    this.hero = new THREE.Mesh(this.heroGeometry, this.material);
    this.scene.add(this.hero);

    this.cells = new THREE.InstancedMesh(this.geometry, this.material, MAX_CELLS);
    this.cells.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cells.frustumCulled = false;
    this.scene.add(this.cells);

    const rand = seededRandom(821);
    const curatedSeeds: Array<[number, number, number, number, number, number, number]> = [
      [-5.2, 1.35, -1.3, 1.07, 0.65, -0.35, -0.45],
      [3.8, 1.55, -1.7, 1.12, -0.2, 0.5, 0.45],
      [7.6, 2.7, -7, 1.22, 0.4, 0.75, -0.4],
      [1.5, -4.3, -1.5, 1.05, 1, -0.2, 0.2],
      [-7.8, -4.9, 7.6, 1.32, 0.4, 1.1, -0.4],
      [6.7, -4.3, 5, 1.16, 0.6, 0.3, 0.1],
      [-0.5, 4.6, -12, 0.9, 1.3, -0.5, 0.6],
      [-3.5, -3, -11, 1, 0.7, 0.4, 0.6],
      [3, -0.6, -17, 1.05, 0.8, -0.5, 0.3],
      [0.5, 0.2, -23, 0.7, -0.8, 0.5, 1],
      [-1.3, -0.6, -2.8, 0.64, 0.65, -0.4, 0.3],
      [0.1, 0.8, -6.5, 0.78, -0.5, 0.6, -0.2],
      [-1.8, -0.2, -10.5, 0.85, 0.4, -0.7, 0.4],
    ];

    this.cellData = Array.from({ length: MAX_CELLS }, (_, index) => {
      const seed = curatedSeeds[index];
      return {
        x: seed?.[0] ?? (rand() - 0.5) * 25,
        y: seed?.[1] ?? (rand() - 0.5) * 16,
        z: seed?.[2] ?? -9 - rand() * 28,
        scale: seed?.[3] ?? 0.35 + rand() * 0.7,
        rx: seed?.[4] ?? rand() * Math.PI,
        ry: seed?.[5] ?? (rand() - 0.5) * 2.4,
        rz: seed?.[6] ?? rand() * Math.PI * 2,
        phase: rand() * Math.PI * 2,
        pace: 0.65 + rand() * 0.65,
        tint: rand(),
        spin: rand() - 0.5,
        lane: createLane(index),
      };
    });

    this.smallMaterial = this.material.clone();
    this.smallMaterial.onBeforeCompile = this.material.onBeforeCompile;
    this.smallMaterial.customProgramCacheKey = this.material.customProgramCacheKey;
    this.smallMaterial.userData.uniforms = this.material.userData.uniforms;

    this.smallGeometry = createBloodCellGeometry(this.settings.cell, 24, 14);
    this.smallCells = new THREE.InstancedMesh(this.smallGeometry, this.smallMaterial, MAX_SMALL_CELLS);
    this.smallCells.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smallCells.frustumCulled = false;
    this.scene.add(this.smallCells);

    this.smallData = Array.from({ length: MAX_SMALL_CELLS }, () => ({
      x: (rand() - 0.5) * 25,
      y: (rand() - 0.5) * 16,
      z: -30 + rand() * 41,
      scale: 0.55 + rand() * 0.95,
      phase: rand() * Math.PI * 2,
      pace: 0.7 + rand() * 0.8,
    }));
  }

  private createParticles() {
    const rand = seededRandom(221);
    this.dustRandom = rand;
    this.dustData = Array.from({ length: MAX_DUST }, () => ({
      x: (rand() - 0.5) * 31,
      y: (rand() - 0.5) * 21,
      z: -56 + rand() * 69,
      phase: rand() * Math.PI * 2,
      scale: 0.4 + rand() * 1.3,
      pace: 0.5 + rand(),
    }));

    this.dustPositions = new Float32Array(MAX_DUST * 3);
    const scales = Float32Array.from(this.dustData, (p) => p.scale);
    this.dustGeometry = new THREE.BufferGeometry();
    this.dustGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.dustPositions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.dustGeometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

    this.dustMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(this.settings.particles.color) },
        uSize: { value: 0.035 },
        uOpacity: { value: 0.55 },
        uResolution: { value: 800 },
        uFocus: { value: 14.3 },
        uBlur: { value: 0.0018 },
      },
      vertexShader: `
        attribute float aScale;
        uniform float uSize, uResolution, uFocus, uBlur;
        varying float vDefocus, vDistance, vVisibility;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vDistance = -mv.z;
          vVisibility = smoothstep(-56.0, -32.0, position.z) * (1.0 - smoothstep(10.0, 16.0, position.z));
          vDefocus = min(abs(vDistance - uFocus) * uBlur * 90.0, 5.0);
          gl_PointSize = clamp(uSize * aScale * uResolution / max(vDistance, 1.0) * (1.0 + vDefocus), 1.0, 55.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vDefocus, vDistance, vVisibility;
        void main() {
          float radius = length(gl_PointCoord - 0.5) * 2.0;
          if (radius > 1.0) discard;
          float disk = smoothstep(1.0, 0.25, radius);
          float attenuation = exp(-vDistance * 0.018);
          float alpha = disk * uOpacity * attenuation * vVisibility / (1.0 + vDefocus * 0.35);
          gl_FragColor = vec4(uColor * (1.2 + disk * 0.5), alpha);
        }`,
    });

    this.dust = new THREE.Points(this.dustGeometry, this.dustMaterial);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  private createPostprocessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bokeh = new BokehPass(this.scene, this.camera, {
      focus: this.settings.camera.focus,
      aperture: this.settings.camera.aperture,
      maxblur: this.settings.camera.blur,
    });
    const origRender = bokeh.render.bind(bokeh);
    bokeh.render = (...args: Parameters<typeof origRender>) => {
      const prevBg = this.scene.background;
      const prevDust = this.dust.visible;
      this.scene.background = null;
      this.dust.visible = false;
      try {
        origRender(...args);
      } finally {
        this.scene.background = prevBg;
        this.dust.visible = prevDust;
      }
    };
    this.bokeh = bokeh;
    this.composer.addPass(bokeh);

    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.65, 0.85);
    this.composer.addPass(this.bloom);

    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);

    this.output = new OutputPass();
    this.composer.addPass(this.output);
  }

  private updateBackground() {
    const canvas = document.createElement('canvas');
    canvas.width = 1536;
    canvas.height = 864;
    const ctx = canvas.getContext('2d')!;
    const { effects, light } = this.settings;

    ctx.fillStyle = effects.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const drawGlow = (cx: number, cy: number, radius: number, colorHex: string, strength: number) => {
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      const srgb = new THREE.Color(colorHex).clone().convertLinearToSRGB();
      const rgb = `${Math.round(srgb.r * 255)},${Math.round(srgb.g * 255)},${Math.round(srgb.b * 255)}`;
      gradient.addColorStop(0, `rgba(${rgb},${Math.min(strength, 1)})`);
      gradient.addColorStop(0.45, `rgba(${rgb},${Math.min(strength * 0.4, 1)})`);
      gradient.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    drawGlow(1450, -80, 1250, light.rimColor, light.glow * 0.95);
    drawGlow(1630, 100, 620, light.keyColor, light.glow * 0.85);
    drawGlow(90, 690, 820, light.fillColor, 0.26 + light.fill * 0.035);
    drawGlow(730, 770, 550, '#0b0d15', 0.6);

    this.backgroundTexture?.dispose();
    this.backgroundTexture = new THREE.CanvasTexture(canvas);
    this.backgroundTexture.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = this.backgroundTexture;
  }

  private applySettings() {
    const { cell, flow, particles, light, camera, effects } = this.settings;

    this.material.color.set(cell.color);
    this.material.roughness = cell.roughness;
    this.material.clearcoat = cell.clearcoat;
    this.material.sheen = cell.sheen;
    this.material.envMapIntensity = light.reflection;
    this.material.userData.uniforms.uTextureScale.value = cell.textureScale;
    this.material.userData.uniforms.uTextureStrength.value = cell.texture;
    this.material.userData.uniforms.uScatter.value = cell.scatter;

    this.smallMaterial.color.set(particles.smallColor);
    this.smallMaterial.roughness = cell.roughness;
    this.smallMaterial.clearcoat = cell.clearcoat;
    this.smallMaterial.envMapIntensity = light.reflection;

    this.dustMaterial.uniforms.uColor.value.set(particles.color);
    this.dustMaterial.uniforms.uSize.value = particles.size;
    this.dustMaterial.uniforms.uOpacity.value = particles.opacity;

    for (let i = 0; i < MAX_CELLS; i++) {
      const shade = 1 - (this.cellData[i].tint ?? 0) * cell.variation;
      this.cells.setColorAt(i, this.colorDummy.setRGB(shade, shade, shade));
    }
    if (this.cells.instanceColor) {
      this.cells.instanceColor.needsUpdate = true;
    }

    this.cells.count = flow.single ? 0 : flow.count;
    this.smallCells.count = flow.single ? 0 : particles.smallCount;
    this.dustGeometry.setDrawRange(0, particles.count);

    this.keyLight.color.set(light.keyColor);
    this.keyLight.intensity = light.key;
    this.keyLight.position.set(light.keyX, light.keyY, light.keyZ);
    this.fillLight.color.set(light.fillColor);
    this.fillLight.intensity = light.fill;
    this.fillLight.position.set(light.fillX, light.fillY, light.fillZ);
    this.rimLight.color.set(light.rimColor);
    this.rimLight.intensity = light.rim;
    this.rimLight.position.set(light.rimX, light.rimY, light.rimZ);
    this.ambientLight.intensity = light.ambient;

    (this.scene.fog as THREE.FogExp2).color.set(effects.fogColor);
    (this.scene.fog as THREE.FogExp2).density = effects.fog;

    this.camera.fov = camera.fov;
    this.updateCameraFraming();

    if (this.bokeh) {
      this.bokeh.enabled = camera.dof;
      (this.bokeh.uniforms as Record<string, { value: number }>).focus.value = camera.focus;
      (this.bokeh.uniforms as Record<string, { value: number }>).aperture.value = camera.aperture;
      (this.bokeh.uniforms as Record<string, { value: number }>).maxblur.value = camera.blur;
    }

    this.dustMaterial.uniforms.uFocus.value = camera.focus;
    this.dustMaterial.uniforms.uBlur.value = camera.dof ? camera.aperture : 0;

    if (this.bloom) {
      this.bloom.strength = effects.bloom;
    }
    this.renderer.toneMappingExposure = effects.exposure;
    if (this.grade) {
      this.grade.uniforms.uVignette.value = effects.vignette;
      this.grade.uniforms.uGrain.value = effects.grain;
      this.grade.uniforms.uSaturation.value = effects.saturation;
      this.grade.uniforms.uChromatic.value = effects.chromatic;
    }
  }

  private resize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.physics.setAspect(width / height);

    const pixelRatio = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio, this.settings.effects.quality, this.mobileQuery.matches ? 1.35 : Infinity);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setPixelRatio(pixelRatio);
      this.composer.setSize(width, height);
    }

    this.camera.aspect = width / height;
    this.updateCameraFraming();
    this.dustMaterial.uniforms.uResolution.value = height * pixelRatio;
  }

  private updateCameraFraming() {
    const isMobile = this.mobileQuery.matches;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.zoom = this.settings.camera.zoom * (isMobile ? Math.min(1, width / height / 0.78) : 1);
    this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  private updateMotion(dt: number) {
    const { flow, particles, physics } = this.settings;
    const t = this.time;
    const dummy = this.matrixDummy;
    const dirRad = (flow.direction * Math.PI) / 180;
    const driftX = Math.cos(dirRad) * 0.13;
    const driftY = Math.sin(dirRad) * 0.13;

    this.physics.step(dt);

    this.hero.position.copy(this.physics.hero.rendered.position);
    this.hero.quaternion.copy(this.physics.hero.rendered.rotation);
    this.hero.scale.setScalar(flow.heroScale);

    for (let i = 0; i < this.cells.count; i++) {
      const record = this.physics.cells[i];
      dummy.position.copy(record.rendered.position);
      dummy.quaternion.copy(record.rendered.rotation);
      const factor = appearanceFactor(dummy.position.z, physics.appearance);
      dummy.scale.setScalar(Math.max(1e-5, record.scale * factor));
      dummy.updateMatrix();
      this.cells.setMatrixAt(i, dummy.matrix);
    }
    this.cells.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.smallCells.count; i++) {
      const record = this.physics.smallCells[i];
      dummy.position.copy(record.rendered.position);
      dummy.quaternion.copy(record.rendered.rotation);
      const factor = appearanceFactor(dummy.position.z, physics.appearance);
      dummy.scale.setScalar(Math.max(1e-5, record.scale * factor));
      dummy.updateMatrix();
      this.smallCells.setMatrixAt(i, dummy.matrix);
    }
    this.smallCells.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < particles.count; i++) {
      const dust = this.dustData[i];
      dust.z += dt * particles.speed * dust.pace * 3.6;
      dust.x += dt * particles.speed * driftX;
      dust.y += dt * particles.speed * driftY;
      if (dust.z > 18) {
        dust.z = -58 - this.dustRandom() * 5;
        dust.x = (this.dustRandom() - 0.5) * 31;
        dust.y = (this.dustRandom() - 0.5) * 21;
      }
      this.dustPositions[i * 3] = dust.x + Math.sin(t * 0.25 + dust.phase) * particles.turbulence;
      this.dustPositions[i * 3 + 1] = dust.y + Math.cos(t * 0.35 + dust.phase) * particles.turbulence * 0.6;
      this.dustPositions[i * 3 + 2] = dust.z;
    }
    this.dustGeometry.attributes.position.needsUpdate = true;
  }

  private renderOcclusionDepth() {
    const prevAutoClear = this.renderer.autoClear;
    const prevBg = this.scene.background;
    const prevOverride = this.scene.overrideMaterial;
    const prevDust = this.dust.visible;

    this.renderer.autoClear = false;
    this.scene.background = null;
    this.scene.overrideMaterial = this.occlusionMaterial;
    this.dust.visible = false;
    try {
      this.renderer.setRenderTarget(null);
      this.renderer.clearDepth();
      this.renderer.render(this.scene, this.camera);
    } finally {
      this.renderer.autoClear = prevAutoClear;
      this.scene.background = prevBg;
      this.scene.overrideMaterial = prevOverride;
      this.dust.visible = prevDust;
    }
  }

  private renderFrame(dt: number) {
    if (this.composer) {
      this.composer.render(dt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.vision.update(this.hero, this.camera, this.time, this.physics.impactPulse);
    if (this.vision.root.visible) {
      this.renderOcclusionDepth();
      this.vision.render(this.renderer, this.camera);
    }
  }

  private afterDraw(callback: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(callback, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDisposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(callback, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepFrame(now: number, force = false) {
    if (this.isDisposed) return;
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (force || !document.hidden) {
      this.time += dt;
      this.updateMotion(dt);

      const smoothing = this.settings.camera.parallaxSmoothing;
      this.pointerSmooth.x = smoothParallaxStep(this.pointerSmooth.x, this.pointer.x, smoothing, dt);
      this.pointerSmooth.y = smoothParallaxStep(this.pointerSmooth.y, this.pointer.y, smoothing, dt);

      const camOffset = computeCameraOffset(
        this.pointerSmooth.x,
        this.pointerSmooth.y,
        this.settings.camera.parallax,
      );
      const framingX = this.settings.camera.framingX;
      this.camera.position.set(camOffset.x + framingX, camOffset.y, 16);
      const anchor = this.physics.heroAnchor;
      this.camera.lookAt(anchor.x + framingX, anchor.y, anchor.z);

      if (this.bokeh) {
        (this.bokeh.uniforms as Record<string, { value: number }>).focus.value = this.settings.camera.focus;
      }
      this.dustMaterial.uniforms.uFocus.value = this.settings.camera.focus;
      if (this.grade) {
        this.grade.uniforms.uTime.value = this.time;
      }

      try {
        this.renderFrame(dt);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('Bloodstream frame rendering failed:', error);
        this.onError(message);
        return;
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.stepFrame(performance.now()));
    } else {
      this.frameId = requestAnimationFrame((ts) => this.stepFrame(ts));
    }
  }

  start() {
    this.lastTime = performance.now();
    this.stepFrame(this.lastTime, true);
  }

  dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    this.physics.dispose();
    this.vision.dispose();

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    document.removeEventListener('pointerleave', this.onPointerLeaveBound);
    this.renderer.domElement.removeEventListener('touchstart', this.onTouchStartBound);
    window.removeEventListener('touchmove', this.onTouchMoveBound);
    window.removeEventListener('touchend', this.onTouchEndBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);

    this.geometry.dispose();
    this.heroGeometry.dispose();
    this.smallGeometry.dispose();
    this.dustGeometry.dispose();
    this.material.dispose();
    this.smallMaterial.dispose();
    this.dustMaterial.dispose();
    this.occlusionMaterial.dispose();
    this.cells.dispose();
    this.smallCells.dispose();
    this.bokeh?.dispose();
    this.bloom?.dispose();
    this.grade?.dispose();
    this.output?.dispose();
    this.composer?.dispose();
    this.environmentTarget.dispose();
    this.membraneTexture.dispose();
    this.backgroundTexture?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}



