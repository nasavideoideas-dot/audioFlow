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
}

export interface IVisualScene {
  group: THREE.Group;
  init(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void;
  update(ctx: SceneRenderContext): void;
  dispose(): void;
  getCameraHint?(): { fov?: number; distance?: number; target?: THREE.Vector3 };
}
