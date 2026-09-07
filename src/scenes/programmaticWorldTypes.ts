import * as THREE from 'three';
import { SceneRenderContext } from './BaseScene';

export interface ProgrammaticWorldScriptInstance {
  init(
    group: THREE.Group,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    three: typeof THREE
  ): void;
  update(ctx: SceneRenderContext, three: typeof THREE): void;
  dispose?(): void;
  getCameraHint?(): { fov?: number; distance?: number; target?: THREE.Vector3 };
}

export interface ProgrammaticWorldDefinition {
  id: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  audioSignature: string;
  code: string;
  cameraFov?: number;
  cameraDistance?: number;
  createdAt: number;
  updatedAt: number;
  isBuiltin?: boolean;
}
