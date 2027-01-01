export interface CellSettings {
  color: string;
  radius: number;
  thickness: number;
  dent: number;
  rim: number;
  asymmetry: number;
  roughness: number;
  texture: number;
  textureScale: number;
  clearcoat: number;
  sheen: number;
  scatter: number;
  variation: number;
}

export interface FlowSettings {
  count: number;
  speed: number;
  direction: number;
  swirl: number;
  rotation: number;
  spread: number;
  turbulence: number;
  edgeCoverage: number;
  chaos: number;
  sizeVariation: number;
  heroScale: number;
  single: boolean;
  heroTiltX: number;
  heroTiltY: number;
  heroTiltZ: number;
}

export interface ParticleSettings {
  count: number;
  size: number;
  speed: number;
  turbulence: number;
  opacity: number;
  color: string;
  smallCount: number;
  smallSize: number;
  smallSpeed: number;
  smallRotation: number;
  smallColor: string;
}

export interface PhysicsSettings {
  enabled: boolean;
  heroCollisions: boolean;
  restitution: number;
  friction: number;
  drag: number;
  heroReturn: number;
  heroDamping: number;
  heroMass: number;
  appearance: number;
  heroImpact: number;
  heroTargeting: number;
}

export interface VisionSettings {
  enabled: boolean;
  color: string;
  opacity: number;
  margin: number;
  offset: number;
  ticks: number;
  markers: number;
  speed: number;
  fontSize: number;
  links: number;
  scan: boolean;
  labels: boolean;
  textColor: string;
  backgroundColor: string;
  backgroundOpacity: number;
}

export interface LightSettings {
  keyColor: string;
  key: number;
  keyX: number;
  keyY: number;
  keyZ: number;
  fillColor: string;
  fill: number;
  fillX: number;
  fillY: number;
  fillZ: number;
  rimColor: string;
  rim: number;
  rimX: number;
  rimY: number;
  rimZ: number;
  ambient: number;
  reflection: number;
  glow: number;
}

export interface CameraSettings {
  fov: number;
  focus: number;
  aperture: number;
  blur: number;
  dof: boolean;
  parallax: number;
  parallaxSmoothing: number;
  zoom: number;
  framingX: number;
}

export interface EffectsSettings {
  background: string;
  fogColor: string;
  fog: number;
  bloom: number;
  exposure: number;
  vignette: number;
  grain: number;
  saturation: number;
  chromatic: number;
  quality: number;
}

export interface SceneSettings {
  cell: CellSettings;
  flow: FlowSettings;
  particles: ParticleSettings;
  physics: PhysicsSettings;
  vision: VisionSettings;
  light: LightSettings;
  camera: CameraSettings;
  effects: EffectsSettings;
}

/**
 * Exact scene configuration extracted from the pasted animation code
 * matching the reference video lighting, RBC geometry, tracking frame,
 * and dramatic POV parallax movement.
 */
export const SCENE_SETTINGS: SceneSettings = {
  cell: {
    color: '#aa1025',
    radius: 1.46,
    thickness: 0.53,
    dent: 0.84,
    rim: 1.5,
    asymmetry: 0,
    roughness: 0.42,
    texture: 0.025,
    textureScale: 4.4,
    clearcoat: 0.18,
    sheen: 0.23,
    scatter: 0.5,
    variation: 0.24,
  },
  flow: {
    count: 65,
    speed: 0.65,
    direction: -145,
    swirl: 0.47000000000000003,
    rotation: 0.76,
    spread: 1.8,
    turbulence: 2,
    edgeCoverage: 0.62,
    chaos: 0.9,
    sizeVariation: 0.48,
    heroScale: 1.28,
    single: false,
    heroTiltX: -20,
    heroTiltY: 28,
    heroTiltZ: 34,
  },
  particles: {
    count: 1000,
    size: 0.035,
    speed: 0.85,
    turbulence: 0.6,
    opacity: 0.55,
    color: '#b8d8df',
    smallCount: 85,
    smallSize: 0.085,
    smallSpeed: 1.1,
    smallRotation: 0.55,
    smallColor: '#db2c40',
  },
  physics: {
    enabled: true,
    heroCollisions: true,
    restitution: 0.58,
    friction: 0.24,
    drag: 0.72,
    heroReturn: 1.8,
    heroDamping: 0.8500000000000001,
    heroMass: 18,
    appearance: 22,
    heroImpact: 4.2,
    heroTargeting: 0.74,
  },
  vision: {
    enabled: true,
    color: '#ffffff',
    opacity: 1,
    margin: 1.43,
    offset: 0.37,
    ticks: 120,
    markers: 7,
    speed: 2,
    fontSize: 0.11,
    links: 0.52,
    scan: true,
    labels: true,
    textColor: '#ffffff',
    backgroundColor: '#ffffff',
    backgroundOpacity: 0.17,
  },
  light: {
    keyColor: '#dcf5ff',
    key: 3.5,
    keyX: 6,
    keyY: 7,
    keyZ: 5,
    fillColor: '#ed1834',
    fill: 1.6,
    fillX: -7,
    fillY: -2,
    fillZ: 4,
    rimColor: '#a0e3ee',
    rim: 5.2,
    rimX: 5,
    rimY: 5,
    rimZ: -8,
    ambient: 0.28,
    reflection: 0.5,
    glow: 0.75,
  },
  camera: {
    fov: 37,
    focus: 13.200000000000001,
    aperture: 0.0023,
    blur: 0.013000000000000001,
    dof: true,
    parallax: 25.150000000000002,
    parallaxSmoothing: 1.5,
    zoom: 1.04,
    framingX: 0,
  },
  effects: {
    background: '#11151d',
    fogColor: '#2b2c3b',
    fog: 0.022,
    bloom: 0.25,
    exposure: 1.05,
    vignette: 0.36,
    grain: 0.025,
    saturation: 1.08,
    chromatic: 0.0006000000000000001,
    quality: 1.75,
  },
};

export function cloneSceneSettings(): SceneSettings {
  return structuredClone(SCENE_SETTINGS);
}



