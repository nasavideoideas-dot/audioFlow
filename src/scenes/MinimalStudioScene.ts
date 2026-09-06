import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';

export class MinimalStudioScene implements IVisualScene {
  public group = new THREE.Group();

  private heroMesh: THREE.Mesh | null = null;
  private pedastal: THREE.Mesh | null = null;
  private material: THREE.MeshStandardMaterial | null = null;
  private studioLight: THREE.SpotLight | null = null;
  private rimLight: THREE.PointLight | null = null;

  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // 1. Hero Monolithic Sculpture (Chamfered Octahedron)
    const geometry = new THREE.OctahedronGeometry(1.8, 0);

    this.material = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.35,
      metalness: 0.6,
      flatShading: true,
    });

    this.heroMesh = new THREE.Mesh(geometry, this.material);
    this.heroMesh.position.y = 0.4;
    this.group.add(this.heroMesh);

    // 2. Minimalist Studio Pedestal
    const pedGeo = new THREE.CylinderGeometry(2.4, 2.4, 0.1, 48);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x111215,
      roughness: 0.8,
      metalness: 0.2,
    });
    this.pedastal = new THREE.Mesh(pedGeo, pedMat);
    this.pedastal.position.y = -1.8;
    this.group.add(this.pedastal);

    // 3. Precision Studio Lighting
    this.studioLight = new THREE.SpotLight(0xffffff, 15, 20, Math.PI / 5, 0.4);
    this.studioLight.position.set(3, 6, 4);
    this.group.add(this.studioLight);

    this.rimLight = new THREE.PointLight(0xe5e7eb, 10, 15);
    this.rimLight.position.set(-4, 2, -3);
    this.group.add(this.rimLight);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.heroMesh || !this.material) return;

    this.time += ctx.delta;

    const bass = (ctx.bass ?? ctx.features.bassValue) * ctx.targets.deformation;
    const mid = (ctx.mid ?? ctx.features.midValue) * ctx.targets.rotation;
    const beat = (ctx.beatPulse ?? ctx.features.beatPulse) * ctx.targets.scalePulse;

    // Dignified breathing scale
    const scale = 1.0 + bass * 0.16 * ctx.targets.deformation + beat * 0.18 * ctx.targets.scalePulse;
    this.heroMesh.scale.set(scale, scale, scale);

    // Subtle majestic architectural rotation
    this.heroMesh.rotation.y += ctx.delta * 0.2 * ctx.motion.speed * (0.8 + ctx.targets.rotation * 0.4);
    this.heroMesh.rotation.x = Math.sin(this.time * 0.3) * 0.08 * (1.0 + mid * 0.5);

    // Gentle float on Y
    this.heroMesh.position.y = 0.4 + Math.sin(this.time * 0.6) * 0.08 + bass * 0.2 * ctx.targets.deformation;

    // Color, material, and wireframe
    this.material.color.set(ctx.config.primaryColor);
    this.material.roughness = ctx.config.roughness;
    this.material.wireframe = !!ctx.config.wireframe;
    this.material.emissive.set(ctx.config.accentColor);
    this.material.emissiveIntensity = 0.08 + beat * 0.45 * ctx.targets.scalePulse + ctx.effects.glow * ctx.targets.glowIntensity * 0.2;

    if (this.pedastal && this.pedastal.material) {
      (this.pedastal.material as THREE.MeshStandardMaterial).color.set(ctx.config.secondaryColor);
    }

    if (this.studioLight) {
      this.studioLight.color.set(ctx.config.primaryColor);
      this.studioLight.intensity =
        12 + bass * 14 * ctx.targets.deformation + beat * 12 * ctx.targets.scalePulse + ctx.effects.glow * ctx.targets.glowIntensity * 6;
    }

    if (this.rimLight) {
      this.rimLight.color.set(ctx.config.accentColor);
      this.rimLight.intensity = 10 + beat * 15 * ctx.targets.scalePulse;
    }
  }

  public getCameraHint() {
    return {
      fov: 36,
      distance: 6.5,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    this.heroMesh?.geometry.dispose();
    this.material?.dispose();
    this.pedastal?.geometry.dispose();
    (this.pedastal?.material as THREE.Material)?.dispose();
    this.group.clear();
  }
}
