export type WorldId =
  | 'liquid'
  | 'orbital'
  | 'tunnel'
  | 'glass'
  | 'particles'
  | 'wave-sculpture'
  | 'black-hole'
  | 'minimal'
  | 'chromatic'
  | 'audio-dna'
  | 'shader-library'
  | (string & {});

export type AudioSignal = 'bass' | 'mid' | 'treble' | 'energy' | 'beat' | 'onset';

export type MappingTarget =
  | 'deformation'
  | 'particleSpeed'
  | 'glowIntensity'
  | 'cameraMotion'
  | 'scalePulse'
  | 'rotation'
  | 'depth'
  | 'colorShift';

export interface MappingRule {
  id: string;
  input: AudioSignal;
  target: MappingTarget;
  sensitivity: number;
  smoothing: number;
  min: number;
  max: number;
  curve: 'linear' | 'exponential' | 'smoothstep';
  invert: boolean;
}

export interface AudioFeatures {
  bassValue: number;       // 0..1 smoothed
  lowMidValue: number;     // 0..1
  midValue: number;        // 0..1
  highMidValue: number;    // 0..1
  trebleValue: number;     // 0..1
  energyValue: number;     // 0..1 RMS
  peakEnergy: number;      // 0..1
  beatPulse: number;       // 0..1 decaying pulse
  onsetValue: number;      // 0..1 spectral impulse
  spectrum: Float32Array;  // normalized bands
  waveform: Float32Array;  // time domain data
  currentTime: number;
  duration: number;
  isPlaying: boolean;

  // Tempo & Beat Synchronization
  bpm?: number;            // Track tempo in beats-per-minute (e.g. 128.0)
  beatPhase?: number;      // 0..1 sawtooth phase within the current beat
  barPhase?: number;       // 0..1 sawtooth phase within the 4-beat bar
  tempoTime?: number;      // Continuous tempo-quantized animation time
  tempoPulse?: number;     // 0..1 musical decay envelope synchronized to tempo
  isDownbeat?: boolean;    // True on the 1st beat of each 4-beat measure
  beatConfidence?: number; // 0..1 confidence in tempo lock
}

export interface ThreePointLightingConfig {
  enabled: boolean;
  preset: 'classic' | 'high-key' | 'dramatic' | 'warm-sunset' | 'cyber-neon';
  masterIntensity: number;     // 0.5 .. 4.0 (multiplier)
  keyIntensity: number;        // 0.5 .. 5.0 (key light brightness)
  fillIntensity: number;       // 0.2 .. 3.5 (fill light brightness)
  rimIntensity: number;        // 0.5 .. 5.0 (back/rim light brightness)
  ambientIntensity: number;    // 0.2 .. 2.0 (ambient / hemisphere brightness)
  keyColor: string;            // e.g. '#ffffff'
  fillColor: string;           // e.g. '#bfdbfe'
  rimColor: string;            // e.g. '#e0e7ff'
  audioReactive: boolean;      // beat pulse on lights
}

export const DEFAULT_LIGHTING_CONFIG: ThreePointLightingConfig = {
  enabled: true,
  preset: 'classic',
  masterIntensity: 1.4,
  keyIntensity: 2.8,
  fillIntensity: 1.8,
  rimIntensity: 2.5,
  ambientIntensity: 0.85,
  keyColor: '#ffffff',
  fillColor: '#bfdbfe',
  rimColor: '#e0e7ff',
  audioReactive: true,
};

export type ShaderTemplateId =
  | 'crystal-mandala'
  | 'pulse'
  | 'flow'
  | 'geometric'
  | 'cyber-grid'
  | 'neon-plasma'
  | 'quantum-vortex'
  | (string & {});

export interface ShaderTemplateConfig {
  activeTemplate: ShaderTemplateId;
  speed: number;           // 0.2 .. 3.0
  intensity: number;       // 0.2 .. 3.0
  audioReactivity: number; // 0.0 .. 3.0
  complexity: number;      // 1.0 .. 5.0
  wireframe: boolean;
  audioBandFocus?: 'all' | 'bass' | 'mid' | 'treble' | 'beat';
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  customGlslVertex?: string;
  customGlslFragment?: string;
}

export const DEFAULT_SHADER_TEMPLATE_CONFIG: ShaderTemplateConfig = {
  activeTemplate: 'pulse',
  speed: 1.0,
  intensity: 1.3,
  audioReactivity: 1.4,
  complexity: 3.0,
  wireframe: false,
  audioBandFocus: 'all',
  primaryColor: '#0284c7',
  secondaryColor: '#6366f1',
  accentColor: '#f43f5e',
};

export interface CameraDirectorConfig {
  enabled: boolean;
  style: 'cinematic-cuts' | 'kinetic-zoom' | 'spiral-dive' | 'bullet-time' | 'wide-orbit' | 'dynamic-flow';
  cutFrequency: 'on-beat' | 'every-4-beats' | 'every-8-beats' | 'on-drop' | 'gentle-blend';
  shakeIntensity: number;   // 0.0 .. 2.0 (kick transient shake)
  fovReactivity: number;    // 0.0 .. 2.0 (FOV kinetic pulse on drops)
  rollAngle: number;        // 0 .. 45 degrees (Dutch angle tilts)
}

export const DEFAULT_CAMERA_DIRECTOR_CONFIG: CameraDirectorConfig = {
  enabled: false,
  style: 'cinematic-cuts',
  cutFrequency: 'every-8-beats',
  shakeIntensity: 0.8,
  fovReactivity: 1.0,
  rollAngle: 12,
};

export type SkyboxPreset = 'void' | 'deep-space' | 'cyber-grid' | 'sunset-nebula' | 'aurora-borealis';

export interface EnvironmentConfig {
  type: 'preset' | 'equirectangular-skybox' | 'video-backdrop' | 'solid';
  preset: SkyboxPreset;
  customSkyboxUrl?: string;
  customVideoUrl?: string;
  exposure: number;          // 0.1 .. 3.0
  blur: number;              // 0.0 .. 1.0
  rotationSpeed: number;     // 0.0 .. 2.0
  audioReactiveDimming: boolean;
}

export const DEFAULT_ENVIRONMENT_CONFIG: EnvironmentConfig = {
  type: 'preset',
  preset: 'deep-space',
  exposure: 1.0,
  blur: 0.0,
  rotationSpeed: 0.3,
  audioReactiveDimming: true,
};

export interface SceneConfig {
  worldId: WorldId;
  cameraFov: number;
  cameraDistance: number;
  cameraAutoOrbit: boolean;
  cameraOrbitSpeed: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  wireframe: boolean;
  roughness: number;
  transmission: number;
  ior: number;
  lighting?: ThreePointLightingConfig;
  shaderTemplate?: ShaderTemplateConfig;
  cameraDirector?: CameraDirectorConfig;
  environment?: EnvironmentConfig;
}

export interface AudioSensitivities {
  bassSensitivity: number;    // 0.2 .. 3.0
  midSensitivity: number;     // 0.2 .. 3.0
  trebleSensitivity: number;  // 0.2 .. 3.0
  beatSensitivity: number;    // 0.2 .. 3.0
  smoothing: number;          // 0.1 .. 0.95
}

export interface MotionConfig {
  intensity: number;      // 0.1 .. 3.0
  speed: number;          // 0.1 .. 3.0
  cameraMovement: number; // 0.0 .. 2.0
  depth: number;          // 0.1 .. 2.5
  distortion: number;     // 0.0 .. 2.5
}

export interface EffectsConfig {
  glow: number;                 // 0.0 .. 2.0
  bloom: boolean;
  particleDensity: number;      // 0.2 .. 2.0
  chromaticAberration: number;  // 0.0 .. 1.0
  vignette: number;             // 0.0 .. 1.0
  filmGrain: number;            // 0.0 .. 1.0
  mist: number;                 // 0.0 .. 1.0
}

export interface LyricCard {
  id: string;
  time: number;          // timestamp in seconds
  duration: number;      // duration in seconds
  text: string;          // main lyric line
  secondaryText?: string;// background or translation line
}

export interface TextOverlayConfig {
  artist: string;
  songTitle: string;
  customText: string;
  font: 'Space Grotesk' | 'Plus Jakarta Sans' | 'Cinzel' | 'monospace' | 'Syne' | 'Cabinet Grotesk';
  size: number;
  position: 'bottom-left' | 'bottom-center' | 'top-left' | 'center' | 'minimal-bottom' | 'kinetic-3d' | 'top-center';
  opacity: number;
  animation: 'none' | 'fade-pulse' | 'beat-pop' | 'subtle-drift' | 'kinetic-glitch' | '3d-floating-cards' | 'neon-glow';
  showWatermark: boolean;
  watermarkText?: string;
  watermarkPosition?: 'top-right' | 'bottom-right' | 'top-left' | 'bottom-left';
  depthPerspective?: number; // 0..100 for 3D depth rotation
  enableLyrics?: boolean;
  lyrics?: LyricCard[];
  activeLyricStyle?: '3d-card' | 'kinetic-karaoke' | 'minimal-subtitle' | 'cyber-capsule';
  lyricColor?: string;
  lyricHighlightColor?: string;
}

export interface ExportConfig {
  aspectRatio: '16:9' | '9:16' | '1:1';
  resolution: '1080p' | '1440p' | '4K';
  fps: 24 | 30 | 60;
  format: 'mp4' | 'webm';
  durationSec: number;
  exportMode?: 'realtime' | 'offline-deterministic';
}

export interface TimelineMarker {
  id: string;
  time: number;
  label: 'Intro' | 'Verse' | 'Build' | 'Drop' | 'Outro' | string;
  color: string;
}

export interface VisualPreset {
  id: string;
  name: string;
  description: string;
  worldId: WorldId;
  scene: Partial<SceneConfig>;
  audio: Partial<AudioSensitivities>;
  motion: Partial<MotionConfig>;
  effects: Partial<EffectsConfig>;
}

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  audioFileName: string;
  audioFileSize: number;
  audioDuration: number;
  audioMimeType: string;
  visualPreset: string;
  sceneConfig: SceneConfig;
  audioSensitivities: AudioSensitivities;
  motionConfig: MotionConfig;
  effectsConfig: EffectsConfig;
  textConfig: TextOverlayConfig;
  exportConfig: ExportConfig;
  mappings: MappingRule[];
  markers: TimelineMarker[];
}

export * from './scenes';
