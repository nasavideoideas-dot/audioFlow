import * as THREE from 'three';
import { AudioFeatures, EffectsConfig, MotionConfig, SceneConfig } from '../types';
import { EvaluatedTargets } from '../mappings/MappingEngine';

export interface SceneRenderContext {
  features: AudioFeatures;
  targets: EvaluatedTargets;
  delta: number;
  elapsedTime: number;
  config: SceneConfig;
  motion: MotionConfig;
  effects: EffectsConfig;
  camera: THREE.PerspectiveCamera;

  // Direct audio inputs matching VisualWorldProps
  frequencyData: Float32Array;
  beatPulse: number;
  energy: number;
  bass: number;
  mid: number;
  treble: number;
  waveform: Float32Array;
  currentTime: number;
  isPlaying: boolean;

  // Tempo and Beat Synchronization
  bpm?: number;
  beatPhase?: number;
  barPhase?: number;
  tempoTime?: number;
  tempoPulse?: number;
  isDownbeat?: boolean;
}

export interface IVisualScene {
  group: THREE.Group;
  init(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void;
  update(ctx: SceneRenderContext): void;
  dispose(): void;
  getCameraHint?(): { fov?: number; distance?: number; elevation?: number; target?: THREE.Vector3 };
}
