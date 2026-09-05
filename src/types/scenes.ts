import React from 'react';
import * as THREE from 'three';
import {
  AudioFeatures,
  EffectsConfig,
  MotionConfig,
  SceneConfig,
  WorldId,
} from './index';
import { EvaluatedTargets } from '../mappings/MappingEngine';

/**
 * Real-time audio features, mapping targets, and frame delta
 * passed per-frame to visual scenes and animation loops.
 */
export interface VisualWorldAudioProps {
  features: AudioFeatures;
  targets: EvaluatedTargets;
  delta: number;
  elapsedTime: number;
}

/**
 * Direct audio data inputs passed into Visual Worlds for reactive styling,
 * vertex displacement, shader uniforms, and particle physics.
 */
export interface VisualWorldAudioInputs {
  /** Normalized FFT frequency spectrum buffer (values 0..1, typically 64-256 bins) */
  frequencyData: Float32Array;
  /** Normalized beat pulse impulse value (0..1) with exponential decay */
  beatPulse: number;
  /** Current root-mean-square audio energy level (0..1 RMS) */
  energy: number;
  /** Smoothed bass frequency energy (0..1) */
  bass?: number;
  /** Smoothed midrange frequency energy (0..1) */
  mid?: number;
  /** Smoothed treble frequency energy (0..1) */
  treble?: number;
  /** Raw audio waveform time-domain buffer */
  waveform?: Float32Array;
  /** Current audio playback position in seconds */
  currentTime?: number;
  /** Whether audio is currently playing */
  isPlaying?: boolean;
}

/**
 * Complete prop contract for any Visual World scene component.
 * Ensures type-safe access to direct audio signals (frequencyData, beatPulse, energy),
 * real-time frame telemetry, and global scene/motion/effects configuration.
 */
export interface VisualWorldProps {
  // --- Core Direct Audio Inputs ---
  /**
   * Normalized FFT frequency spectrum buffer (values 0..1).
   * Spans from sub-bass (index 0) up to high treble frequencies.
   */
  frequencyData: Float32Array;

  /**
   * Normalized transient beat pulse impulse (0..1) with exponential decay.
   * Spikes to ~1.0 upon detected kicks/beats and decays back toward 0.
   */
  beatPulse: number;

  /**
   * Current normalized audio energy level (0..1 RMS).
   * Represents the instantaneous volume intensity of the track.
   */
  energy: number;

  /** Smoothed bass frequency band value (0..1) */
  bass?: number;

  /** Smoothed midrange frequency band value (0..1) */
  mid?: number;

  /** Smoothed treble frequency band value (0..1) */
  treble?: number;

  /** Raw audio waveform time-domain buffer */
  waveform?: Float32Array;

  /** Current playback time in seconds */
  currentTime?: number;

  /** Audio playback status */
  isPlaying?: boolean;

  // --- Real-time Audio Frame Stream ---
  /** Real-time audio features & evaluated mapping targets for 60/120fps hooks */
  audio?: VisualWorldAudioProps;

  // --- Scene, Motion, & Effects Configurations ---
  /** Active scene colors, wireframe, roughness, and camera parameters */
  sceneConfig?: SceneConfig;

  /** Motion dynamics (speed, intensity, depth, distortion) */
  motionConfig?: MotionConfig;

  /** Post-processing visual effects (glow, bloom, particle density, mist) */
  effectsConfig?: EffectsConfig;

  // --- World Identification & Layout ---
  /** Unique world identifier */
  worldId?: WorldId;

  /** Optional container CSS styling */
  className?: string;

  /** Optional child elements */
  children?: React.ReactNode;
}

/**
 * Standard Functional Component signature for Visual World scenes.
 * Guarantees uniform, type-safe implementation across all current and future scenes.
 *
 * @example
 * ```tsx
 * export const MyAudioWorld: VisualWorld = ({ frequencyData, beatPulse, energy, sceneConfig }) => {
 *   return (
 *     <mesh scale={1 + beatPulse * 0.5}>
 *       <sphereGeometry args={[1, 32, 32]} />
 *       <meshStandardMaterial color={sceneConfig?.primaryColor || '#6366f1'} />
 *     </mesh>
 *   );
 * };
 * ```
 */
export type VisualWorld = React.FC<VisualWorldProps>;

/**
 * Generic React Component signature for Visual Worlds (supports both FC and Class components).
 */
export type VisualWorldComponent = React.ComponentType<VisualWorldProps>;

/**
 * Camera preference hints for a specific Visual World.
 */
export interface VisualWorldCameraHint {
  fov?: number;
  distance?: number;
  target?: THREE.Vector3;
}

/**
 * Registry metadata definition for Visual Worlds.
 */
export interface VisualWorldDefinition {
  id: WorldId;
  name: string;
  category: string;
  tagline: string;
  description: string;
  audioSignature: string;
  component: VisualWorldComponent;
  cameraHint?: VisualWorldCameraHint;
}
