import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';

export class GlassMorphScene implements IVisualScene {
  public group = new THREE.Group();

  private glassMesh: THREE.Mesh | null = null;
  private innerMesh: THREE.Mesh | null = null;
  private glassMaterial: THREE.MeshPhysicalMaterial | null = null;
  private innerMaterial: THREE.MeshStandardMaterial | null = null;
  private light1: THREE.PointLight | null = null;
  private light2: THREE.PointLight | null = null;

  private originalPositions: Float32Array | null = null;
  private originalNormals: Float32Array | null = null;
  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // 1. Morphing Glass Geometry (Torus Knot)
    const geometry = new THREE.TorusKnotGeometry(1.6, 0.5, 160, 32, 2, 3);
    this.originalPositions = new Float32Array(geometry.attributes.position.array);
    this.originalNormals = new Float32Array(geometry.attributes.normal.array);

    this.glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.92,
      opacity: 1.0,
      transparent: true,
      roughness: 0.08,
      ior: 1.52,
      thickness: 2.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      attenuationColor: new THREE.Color(0x38bdf8),
      attenuationDistance: 1.5,
    });

    this.glassMesh = new THREE.Mesh(geometry, this.glassMaterial);
    this.group.add(this.glassMesh);

    // 2. Inner Glowing Core to catch caustics & internal refractions
    const innerGeo = new THREE.IcosahedronGeometry(0.8, 2);
    this.innerMaterial = new THREE.MeshStandardMaterial({
      color: 0xec4899,
      emissive: 0xec4899,
      emissiveIntensity: 0.6,
      roughness: 0.2,
      metalness: 0.9,
    });
    this.innerMesh = new THREE.Mesh(innerGeo, this.innerMaterial);
    this.group.add(this.innerMesh);

    // 3. Cinematic Studio Rim Lights
    this.light1 = new THREE.PointLight(0x38bdf8, 20, 15);
    this.light1.position.set(4, 3, 3);
    this.group.add(this.light1);

    this.light2 = new THREE.PointLight(0xf43f5e, 20, 15);
    this.light2.position.set(-4, -2, -3);
    this.group.add(this.light2);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.glassMesh || !this.innerMesh || !this.originalPositions || !this.originalNormals) return;

    this.time += ctx.delta;

    const bass = (ctx.bass ?? ctx.features.bassValue) * ctx.targets.deformation;
    const mid = (ctx.mid ?? ctx.features.midValue) * ctx.targets.rotation;
    const treble = (ctx.treble ?? ctx.features.trebleValue) * (1.0 + ctx.targets.glowIntensity * 0.3);
    const beat = (ctx.beatPulse ?? ctx.features.beatPulse) * ctx.targets.scalePulse;

    // Rotation
    const rotSpeed = (0.3 + mid * 0.8) * ctx.motion.speed;
    this.glassMesh.rotation.x += ctx.delta * rotSpeed;
    this.glassMesh.rotation.y += ctx.delta * rotSpeed * 1.3;

    this.innerMesh.rotation.x -= ctx.delta * rotSpeed * 1.5;
    this.innerMesh.rotation.z += ctx.delta * rotSpeed * 0.9;

    // Audio reactive scale & pulse
    const scale = 1.0 + beat * 0.28 * ctx.targets.scalePulse + bass * 0.15 * ctx.targets.deformation;
    this.glassMesh.scale.set(scale, scale, scale);

    const innerScale = 0.8 + beat * 0.4 * ctx.targets.scalePulse;
    this.innerMesh.scale.set(innerScale, innerScale, innerScale);

    // Dynamic surface displacement on the glass vertices along true surface normals
    const geo = this.glassMesh.geometry;
    const pos = geo.attributes.position.array as Float32Array;
    const orig = this.originalPositions;
    const normals = this.originalNormals;
    const dispMag = (bass * 0.35 + treble * 0.15) * ctx.motion.distortion;

    for (let i = 0; i < pos.length; i += 3) {
      const ox = orig[i];
      const oy = orig[i + 1];
      const oz = orig[i + 2];
      const nx = normals[i];
      const ny = normals[i + 1];
      const nz = normals[i + 2];

      const offset = Math.sin(ox * 2.2 + this.time * 2.8) * Math.cos(oy * 2.2 + this.time * 2.2) * dispMag;
      pos[i] = ox + nx * offset;
      pos[i + 1] = oy + ny * offset;
      pos[i + 2] = oz + nz * offset;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();

    // Material updates
    if (this.glassMaterial) {
      this.glassMaterial.color.set(ctx.config.primaryColor);
      this.glassMaterial.attenuationColor.set(ctx.config.primaryColor);
      this.glassMaterial.attenuationDistance = 0.9;
      this.glassMaterial.roughness = Math.max(0.01, ctx.config.roughness);
      this.glassMaterial.wireframe = !!ctx.config.wireframe;
      this.glassMaterial.transmission = ctx.config.transmission || 0.88;
      this.glassMaterial.ior = ctx.config.ior || 1.52;
    }

    if (this.innerMaterial) {
      this.innerMaterial.color.set(ctx.config.secondaryColor);
      this.innerMaterial.emissive.set(ctx.config.accentColor);
      this.innerMaterial.emissiveIntensity = 0.5 + beat * 2.0 * ctx.targets.scalePulse + ctx.effects.glow * ctx.targets.glowIntensity;
      this.innerMaterial.roughness = Math.max(0.05, ctx.config.roughness);
      this.innerMaterial.wireframe = !!ctx.config.wireframe;
    }

    // Light pulsing scaled by studio lighting config
    const lighting = ctx.config.lighting;
    const isLit = lighting?.enabled ?? true;
    const master = isLit ? (lighting?.masterIntensity ?? 1.4) : 0.08;

    if (this.light1) {
      if (isLit && lighting?.keyColor) {
        this.light1.color.set(lighting.keyColor);
      } else {
        this.light1.color.set(ctx.config.primaryColor);
      }
      this.light1.intensity = (12 + bass * 20 * ctx.targets.deformation + beat * 25 * ctx.targets.scalePulse) * (master / 1.4);
    }
    if (this.light2) {
      if (isLit && lighting?.rimColor) {
        this.light2.color.set(lighting.rimColor);
      } else {
        this.light2.color.set(ctx.config.accentColor);
      }
      this.light2.intensity = (12 + treble * 18 * ctx.targets.glowIntensity) * (master / 1.4);
    }
  }

  public getCameraHint() {
    return {
      fov: 42,
      distance: 6.2,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    this.glassMesh?.geometry.dispose();
    this.glassMaterial?.dispose();
    this.innerMesh?.geometry.dispose();
    this.innerMaterial?.dispose();
    this.group.clear();
  }
}
