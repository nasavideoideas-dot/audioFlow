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
  | 'audio-dna';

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
}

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

export interface TextOverlayConfig {
  artist: string;
  songTitle: string;
  customText: string;
  font: 'Space Grotesk' | 'Plus Jakarta Sans' | 'Cinzel' | 'monospace';
  size: number;
  position: 'bottom-left' | 'bottom-center' | 'top-left' | 'center' | 'minimal-bottom';
  opacity: number;
  animation: 'none' | 'fade-pulse' | 'beat-pop' | 'subtle-drift';
  showWatermark: boolean;
}

export interface ExportConfig {
  aspectRatio: '16:9' | '9:16' | '1:1';
  resolution: '1080p' | '1440p' | '4K';
  fps: 24 | 30 | 60;
  format: 'mp4' | 'webm';
  durationSec: number;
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
