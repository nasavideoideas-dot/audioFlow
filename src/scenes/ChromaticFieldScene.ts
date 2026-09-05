import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';

export class ChromaticFieldScene implements IVisualScene {
  public group = new THREE.Group();

  private mainMesh: THREE.Mesh | null = null;
  private outerCage: THREE.Mesh | null = null;
  private material: THREE.MeshPhysicalMaterial | null = null;
  private cageMaterial: THREE.MeshBasicMaterial | null = null;
  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    const geometry = new THREE.DodecahedronGeometry(1.7, 1);

    this.material = new THREE.MeshPhysicalMaterial({
      color: 0x9333ea,
      roughness: 0.1,
      metalness: 0.2,
      transmission: 0.7,
      ior: 1.6,
      thickness: 1.5,
      clearcoat: 1.0,
      flatShading: true,
    });

    this.mainMesh = new THREE.Mesh(geometry, this.material);
    this.group.add(this.mainMesh);

    // Outer wireframe cage
    const cageGeo = new THREE.DodecahedronGeometry(2.2, 0);
    this.cageMaterial = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.4,
    });
    this.outerCage = new THREE.Mesh(cageGeo, this.cageMaterial);
    this.group.add(this.outerCage);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.mainMesh || !this.outerCage || !this.material || !this.cageMaterial) return;

    this.time += ctx.delta;

    const bass = (ctx.bass ?? ctx.features.bassValue) * ctx.targets.deformation;
    const mid = (ctx.mid ?? ctx.features.midValue) * ctx.targets.rotation;
    const treble = (ctx.treble ?? ctx.features.trebleValue) * (1.0 + ctx.targets.glowIntensity * 0.3);
    const beat = (ctx.beatPulse ?? ctx.features.beatPulse) * ctx.targets.scalePulse;

    // Controlled color evolution around the color wheel
    const hue = (this.time * 0.08 + treble * 0.2 + ctx.targets.colorShift * 0.3) % 1.0;
    this.material.color.setHSL(hue, 0.85, 0.55);
    this.cageMaterial.color.setHSL((hue + 0.35) % 1.0, 0.9, 0.65);

    // Audio-driven scale & rotation
    const scale = 1.0 + bass * 0.35 * ctx.targets.deformation + beat * 0.28 * ctx.targets.scalePulse;
    this.mainMesh.scale.set(scale, scale, scale);

    const cageScale = 1.15 + mid * 0.35 * ctx.targets.rotation;
    this.outerCage.scale.set(cageScale, cageScale, cageScale);

    this.mainMesh.rotation.x += ctx.delta * 0.5 * ctx.motion.speed * (0.8 + ctx.targets.rotation * 0.4);
    this.mainMesh.rotation.y += ctx.delta * 0.7 * ctx.motion.speed * (0.8 + ctx.targets.rotation * 0.4);

    this.outerCage.rotation.x -= ctx.delta * 0.4 * (0.8 + ctx.targets.particleSpeed * 0.4);
    this.outerCage.rotation.z += ctx.delta * 0.5 * (0.8 + ctx.targets.particleSpeed * 0.4);

    this.cageMaterial.opacity = 0.3 + beat * 0.5 * ctx.targets.scalePulse + treble * 0.3 * ctx.targets.glowIntensity;
  }

  public getCameraHint() {
    return {
      fov: 45,
      distance: 6.8,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    this.mainMesh?.geometry.dispose();
    this.material?.dispose();
    this.outerCage?.geometry.dispose();
    this.cageMaterial?.dispose();
    this.group.clear();
  }
}
