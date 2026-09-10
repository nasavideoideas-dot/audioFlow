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
  private customTime: number = 0;
  private scaledFreqBuffer: Float32Array | null = null;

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
    const motionSpeed = ctx.motion?.speed ?? 1.0;
    const motionIntensity = ctx.motion?.intensity ?? 1.0;
    const motionDistortion = ctx.motion?.distortion ?? 1.0;
    const motionDepth = ctx.motion?.depth ?? 1.0;
    const cameraMovement = (ctx.motion?.cameraMovement ?? 1.0) * motionIntensity;

    // Simulation speed modulation
    const effectiveDelta = ctx.delta * motionSpeed;
    this.customTime += effectiveDelta;

    // Depth parallax on world group
    this.group.position.z = (motionDepth - 1.0) * 1.5;

    // Camera movement reaction & kinetic sway on root group (honors auto-orbit setting)
    const isAutoOrbit = ctx.config?.cameraAutoOrbit !== false;
    const camReaction = isAutoOrbit ? cameraMovement * (ctx.targets?.cameraMotion ?? 1.0) : 0;
    this.group.rotation.x = isAutoOrbit ? Math.sin(this.customTime * 0.2) * 0.1 * camReaction : 0;
    this.group.rotation.z = isAutoOrbit ? Math.cos(this.customTime * 0.15) * 0.07 * camReaction : 0;

    // Keep world group scale uniform and true to geometry without axis-distorting stretching
    this.group.scale.set(1.0, 1.0, 1.0);

    // Audio values modulated by motion intensity & mapping targets
    const rawBass = Number.isFinite(ctx.bass ?? ctx.features?.bassValue) ? (ctx.bass ?? ctx.features?.bassValue ?? 0) : 0;
    const rawMid = Number.isFinite(ctx.mid ?? ctx.features?.midValue) ? (ctx.mid ?? ctx.features?.midValue ?? 0) : 0;
    const rawTreble = Number.isFinite(ctx.treble ?? ctx.features?.trebleValue) ? (ctx.treble ?? ctx.features?.trebleValue ?? 0) : 0;
    const rawBeatPulse = Number.isFinite(ctx.beatPulse ?? ctx.features?.beatPulse) ? (ctx.beatPulse ?? ctx.features?.beatPulse ?? 0) : 0;
    const rawEnergy = Number.isFinite(ctx.energy ?? ctx.features?.energyValue) ? (ctx.energy ?? ctx.features?.energyValue ?? 0) : 0;

    const deform = ctx.targets?.deformation ?? 1.0;
    const rot = ctx.targets?.rotation ?? 1.0;
    const glow = ctx.targets?.glowIntensity ?? 0;
    const scalePulse = ctx.targets?.scalePulse ?? 1.0;

    let effectiveBass = rawBass * motionIntensity * (Number.isFinite(deform) ? deform : 1.0);
    let effectiveMid = rawMid * motionIntensity * (Number.isFinite(rot) ? rot : 1.0);
    let effectiveTreble = rawTreble * motionIntensity * (1.0 + (Number.isFinite(glow) ? glow : 0) * 0.3);
    let effectiveBeatPulse = rawBeatPulse * motionIntensity * (Number.isFinite(scalePulse) ? scalePulse : 1.0);
    let effectiveEnergy = rawEnergy * motionIntensity;

    effectiveBass = Number.isFinite(effectiveBass) ? effectiveBass : 0;
    effectiveMid = Number.isFinite(effectiveMid) ? effectiveMid : 0;
    effectiveTreble = Number.isFinite(effectiveTreble) ? effectiveTreble : 0;
    effectiveBeatPulse = Number.isFinite(effectiveBeatPulse) ? effectiveBeatPulse : 0;
    effectiveEnergy = Number.isFinite(effectiveEnergy) ? effectiveEnergy : 0;

    // Frequency spectrum buffer scaled by motion intensity
    let scaledFreq = ctx.frequencyData;
    if (scaledFreq && Math.abs(motionIntensity - 1.0) > 0.01) {
      if (!this.scaledFreqBuffer || this.scaledFreqBuffer.length !== scaledFreq.length) {
        this.scaledFreqBuffer = new Float32Array(scaledFreq.length);
      }
      for (let i = 0; i < scaledFreq.length; i++) {
        const val = scaledFreq[i] * motionIntensity;
        this.scaledFreqBuffer[i] = Number.isFinite(val) ? val : 0;
      }
      scaledFreq = this.scaledFreqBuffer;
    }

    const scriptCtx: SceneRenderContext = {
      ...ctx,
      delta: Number.isFinite(effectiveDelta) ? effectiveDelta : 0.016,
      elapsedTime: Number.isFinite(this.customTime) ? this.customTime : 0,
      bass: effectiveBass,
      mid: effectiveMid,
      treble: effectiveTreble,
      beatPulse: effectiveBeatPulse,
      energy: effectiveEnergy,
      frequencyData: scaledFreq,
      motion: {
        ...ctx.motion,
        speed: motionSpeed,
        intensity: motionIntensity,
        distortion: motionDistortion,
        depth: motionDepth,
        cameraMovement: ctx.motion?.cameraMovement ?? 1.0,
      },
    };

    if (this.instance && typeof this.instance.update === 'function' && !this.hasError) {
      try {
        this.instance.update(scriptCtx, THREE);
      } catch (err: any) {
        if (!this.hasError) {
          this.hasError = true;
          this.errorMessage = err?.message || String(err);
          console.error(`Programmatic World [${this.definition.name}] Runtime Update Error:`, err);
          this.createFallbackVisual();
        }
      }

      // Sanitize all geometry positions in group to prevent NaN computeBoundingSphere errors
      this.group.traverse((obj: any) => {
        const geom = obj.geometry;
        if (geom?.attributes?.position) {
          const posAttr = geom.attributes.position;
          const arr = posAttr.array;
          if (arr && arr.length > 0) {
            let hasNaN = false;
            for (let i = 0; i < arr.length; i++) {
              if (!Number.isFinite(arr[i])) {
                arr[i] = 0;
                hasNaN = true;
              }
            }
            if (hasNaN) {
              posAttr.needsUpdate = true;
            }
          }
        }
      });
    } else if (this.fallbackMesh) {
      // Gentle audio-reactive fallback animation
      this.fallbackMesh.rotation.x += effectiveDelta * (0.8 + effectiveBass * 1.5);
      this.fallbackMesh.rotation.y += effectiveDelta * (1.2 + effectiveBass * 1.0);
      const s = 1.0 + effectiveBeatPulse * 0.35 + effectiveBass * 0.2;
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
    if (this.definition.cameraFov || this.definition.cameraDistance) {
      return {
        fov: this.definition.cameraFov || 45,
        distance: this.definition.cameraDistance || 6.5,
        target: new THREE.Vector3(0, 0, 0),
      };
    }
    if (this.instance?.getCameraHint) {
      try {
        const hint = this.instance.getCameraHint();
        if (hint) {
          return {
            fov: hint.fov || 45,
            distance: hint.distance || 6.5,
            target: hint.target || new THREE.Vector3(0, 0, 0),
          };
        }
      } catch {}
    }
    return {
      fov: 45,
      distance: 6.5,
      target: new THREE.Vector3(0, 0, 0),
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
