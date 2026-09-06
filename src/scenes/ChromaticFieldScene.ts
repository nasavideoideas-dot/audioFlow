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

    // Material and colors
    this.material.color.set(ctx.config.primaryColor);
    this.material.attenuationColor.set(ctx.config.primaryColor);
    this.material.roughness = Math.max(0.02, ctx.config.roughness);
    this.material.wireframe = !!ctx.config.wireframe;
    this.material.transmission = ctx.config.transmission || 0.65;
    this.material.emissive.set(ctx.config.secondaryColor);
    this.material.emissiveIntensity = 0.2 + beat * 0.5 * ctx.targets.scalePulse + ctx.effects.glow * ctx.targets.glowIntensity * 0.25;

    this.cageMaterial.color.set(ctx.config.accentColor);
    this.cageMaterial.opacity = 0.35 + beat * 0.5 * ctx.targets.scalePulse + treble * 0.3 * ctx.targets.glowIntensity;

    // Audio-driven scale & rotation incorporating motion config
    const motionDistortion = ctx.motion.distortion ?? 1.0;
    const motionIntensity = ctx.motion.intensity ?? 1.0;
    const motionSpeed = ctx.motion.speed ?? 1.0;
    const motionDepth = ctx.motion.depth ?? 1.0;

    const scale = (1.0 + (bass * 0.35 * ctx.targets.deformation + beat * 0.28 * ctx.targets.scalePulse) * motionIntensity * motionDistortion);
    this.mainMesh.scale.set(scale, scale, scale);

    const cageScale = (1.15 + mid * 0.35 * ctx.targets.rotation * motionIntensity);
    this.outerCage.scale.set(cageScale, cageScale, cageScale);

    this.mainMesh.rotation.x += ctx.delta * 0.5 * motionSpeed * (0.8 + ctx.targets.rotation * 0.4);
    this.mainMesh.rotation.y += ctx.delta * 0.7 * motionSpeed * (0.8 + ctx.targets.rotation * 0.4);

    this.outerCage.rotation.x -= ctx.delta * 0.4 * motionSpeed * (0.8 + ctx.targets.particleSpeed * 0.4);
    this.outerCage.rotation.z += ctx.delta * 0.5 * motionSpeed * (0.8 + ctx.targets.particleSpeed * 0.4);

    this.group.position.z = (motionDepth - 1.0) * 1.5;

    this.cageMaterial.opacity = 0.3 + beat * 0.5 * ctx.targets.scalePulse * motionIntensity + treble * 0.3 * ctx.targets.glowIntensity;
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
