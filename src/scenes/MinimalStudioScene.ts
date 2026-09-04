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

    const bass = ctx.features.bassValue * ctx.targets.deformation;
    const beat = ctx.features.beatPulse * ctx.targets.scalePulse;

    // Very subtle, dignified breathing scale
    const scale = 1.0 + bass * 0.08 + beat * 0.05;
    this.heroMesh.scale.set(scale, scale, scale);

    // Subtle majestic architectural rotation
    this.heroMesh.rotation.y += ctx.delta * 0.2 * ctx.motion.speed;
    this.heroMesh.rotation.x = Math.sin(this.time * 0.3) * 0.05;

    // Gentle float on Y
    this.heroMesh.position.y = 0.4 + Math.sin(this.time * 0.6) * 0.08 + bass * 0.1;

    // Color and roughness
    this.material.color.set(ctx.config.primaryColor);
    this.material.roughness = ctx.config.roughness;

    if (this.studioLight) {
      this.studioLight.intensity = 12 + bass * 8 + beat * 6;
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
