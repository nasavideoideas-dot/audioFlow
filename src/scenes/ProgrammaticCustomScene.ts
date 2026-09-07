import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';
import { ProgrammaticWorldDefinition, ProgrammaticWorldScriptInstance } from './programmaticWorldTypes';

export class ProgrammaticCustomScene implements IVisualScene {
  public group: THREE.Group = new THREE.Group();
  private definition: ProgrammaticWorldDefinition;
  private instance: ProgrammaticWorldScriptInstance | null = null;
  private fallbackMesh: THREE.Mesh | null = null;
  public hasError: boolean = false;
  public errorMessage: string | null = null;

  constructor(definition: ProgrammaticWorldDefinition) {
    this.definition = definition;
  }

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    this.disposeObjects();

    try {
      // Evaluate script using dynamic Function constructor
      // The script receives THREE and must return an object with init and update
      const scriptCode = this.definition.code.trim();
      const factory = new Function('THREE', scriptCode);
      const instance = factory(THREE);

      if (instance && typeof instance.init === 'function') {
        this.instance = instance;
        this.instance.init(this.group, renderer, scene, THREE);
        this.hasError = false;
        this.errorMessage = null;
      } else {
        throw new Error('Script must return an object with init(group, renderer, scene, THREE) and update(ctx, THREE)');
      }
    } catch (err: any) {
      this.hasError = true;
      this.errorMessage = err?.message || String(err);
      console.error(`Programmatic World [${this.definition.name}] Script Init Error:`, err);
      this.createFallbackVisual();
    }
  }

  public update(ctx: SceneRenderContext): void {
    if (this.instance && typeof this.instance.update === 'function' && !this.hasError) {
      try {
        this.instance.update(ctx, THREE);
      } catch (err: any) {
        if (!this.hasError) {
          this.hasError = true;
          this.errorMessage = err?.message || String(err);
          console.error(`Programmatic World [${this.definition.name}] Runtime Update Error:`, err);
          this.createFallbackVisual();
        }
      }
    } else if (this.fallbackMesh) {
      // Gentle audio-reactive fallback animation
      const { delta, bass, beatPulse } = ctx;
      this.fallbackMesh.rotation.x += delta * (0.8 + bass * 1.5);
      this.fallbackMesh.rotation.y += delta * (1.2 + bass * 1.0);
      const s = 1.0 + beatPulse * 0.35 + bass * 0.2;
      this.fallbackMesh.scale.setScalar(s);
    }
  }

  private createFallbackVisual(): void {
    if (this.fallbackMesh) return;
    const geom = new THREE.IcosahedronGeometry(1.6, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x7f1d1d,
      wireframe: true,
      roughness: 0.3,
    });
    this.fallbackMesh = new THREE.Mesh(geom, mat);
    this.group.add(this.fallbackMesh);
  }

  public getCameraHint(): { fov?: number; distance?: number; target?: THREE.Vector3 } {
    if (this.instance?.getCameraHint) {
      try {
        const hint = this.instance.getCameraHint();
        if (hint) return hint;
      } catch {}
    }
    return {
      fov: this.definition.cameraFov || 45,
      distance: this.definition.cameraDistance || 6.5,
    };
  }

  private disposeObjects(): void {
    if (this.instance?.dispose) {
      try {
        this.instance.dispose();
      } catch (e) {
        console.warn('Programmatic scene script dispose error:', e);
      }
    }
    this.instance = null;

    if (this.fallbackMesh) {
      this.fallbackMesh.geometry.dispose();
      if (Array.isArray(this.fallbackMesh.material)) {
        this.fallbackMesh.material.forEach((m) => m.dispose());
      } else {
        this.fallbackMesh.material.dispose();
      }
      this.group.remove(this.fallbackMesh);
      this.fallbackMesh = null;
    }

    // Traverse and clean remaining group children
    while (this.group.children.length > 0) {
      const child = this.group.children[0] as any;
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m: any) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
      this.group.remove(child);
    }
  }

  public dispose(): void {
    this.disposeObjects();
  }
}
