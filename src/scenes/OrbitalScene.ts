import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';

export class OrbitalScene implements IVisualScene {
  public group = new THREE.Group();

  private coreMesh: THREE.Mesh | null = null;
  private coreWire: THREE.Mesh | null = null;
  private coreMaterial: THREE.MeshStandardMaterial | null = null;
  private particlePoints: THREE.Points | null = null;
  private particleGeometry: THREE.BufferGeometry | null = null;
  private particleMaterial: THREE.PointsMaterial | null = null;

  private particleCount = 2800;
  private baseRadii: Float32Array = new Float32Array(0);
  private angles: Float32Array = new Float32Array(0);
  private speeds: Float32Array = new Float32Array(0);
  private inclinations: Float32Array = new Float32Array(0);
  private yOffsets: Float32Array = new Float32Array(0);

  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // 1. Central Hero Core
    const coreGeo = new THREE.IcosahedronGeometry(1.2, 3);
    this.coreMaterial = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      roughness: 0.15,
      metalness: 0.85,
      emissive: 0x4338ca,
      emissiveIntensity: 0.4,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, this.coreMaterial);
    this.group.add(this.coreMesh);

    // Inner wireframe lattice
    const wireGeo = new THREE.IcosahedronGeometry(1.3, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    this.coreWire = new THREE.Mesh(wireGeo, wireMat);
    this.group.add(this.coreWire);

    // 2. Orbiting Particles
    const count = this.particleCount;
    this.particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    this.baseRadii = new Float32Array(count);
    this.angles = new Float32Array(count);
    this.speeds = new Float32Array(count);
    this.inclinations = new Float32Array(count);
    this.yOffsets = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Stratified rings
      const ringTier = (i % 3) + 1;
      const radius = 2.0 + ringTier * 1.2 + (Math.random() - 0.5) * 0.8;
      this.baseRadii[i] = radius;
      this.angles[i] = Math.random() * Math.PI * 2;
      this.speeds[i] = (0.2 + Math.random() * 0.5) * (i % 2 === 0 ? 1 : -0.7) / ringTier;
      this.inclinations[i] = (Math.random() - 0.5) * 0.6;
      this.yOffsets[i] = (Math.random() - 0.5) * 0.4;

      positions[i * 3] = Math.cos(this.angles[i]) * radius;
      positions[i * 3 + 1] = this.yOffsets[i];
      positions[i * 3 + 2] = Math.sin(this.angles[i]) * radius;

      // Color gradient
      colors[i * 3] = 0.6;
      colors[i * 3 + 1] = 0.8;
      colors[i * 3 + 2] = 1.0;
    }

    this.particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.particleMaterial = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });

    this.particlePoints = new THREE.Points(this.particleGeometry, this.particleMaterial);
    this.group.add(this.particlePoints);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.coreMesh || !this.particlePoints || !this.particleGeometry) return;

    this.time += ctx.delta;

    // Audio reactivity
    const bass = (ctx.bass ?? ctx.features.bassValue) * ctx.targets.deformation;
    const mid = (ctx.mid ?? ctx.features.midValue) * ctx.targets.rotation;
    const treble = (ctx.treble ?? ctx.features.trebleValue) * (1.0 + ctx.targets.glowIntensity * 0.3);
    const beat = (ctx.beatPulse ?? ctx.features.beatPulse) * ctx.targets.scalePulse;

    // Core pulsing
    const coreScale = 1.0 + beat * 0.38 * ctx.targets.scalePulse + bass * 0.22 * ctx.targets.deformation;
    this.coreMesh.scale.set(coreScale, coreScale, coreScale);
    if (this.coreWire) {
      this.coreWire.scale.set(coreScale * 1.08, coreScale * 1.08, coreScale * 1.08);
      this.coreWire.rotation.y += ctx.delta * 0.5 * (1 + mid * ctx.targets.rotation);
      this.coreWire.rotation.x += ctx.delta * 0.3;
    }

    // Update material colors & lighting response
    const lighting = ctx.config.lighting;
    const isLit = lighting?.enabled ?? true;

    if (this.coreMaterial) {
      this.coreMaterial.color.set(ctx.config.primaryColor);
      this.coreMaterial.roughness = Math.max(0.05, ctx.config.roughness);
      this.coreMaterial.wireframe = !!ctx.config.wireframe;
      this.coreMaterial.metalness = 0.75;

      if (isLit) {
        // Emissive accent allows key and rim directional specular highlights to pop
        this.coreMaterial.emissive.set(ctx.config.accentColor);
        this.coreMaterial.emissiveIntensity =
          0.12 + beat * 0.45 * ctx.targets.scalePulse + ctx.effects.glow * ctx.targets.glowIntensity * 0.25;
      } else {
        // When unlit/dark mode, core drops into deep silhouette
        this.coreMaterial.emissive.set(ctx.config.accentColor);
        this.coreMaterial.emissiveIntensity = 0.08;
      }
    }

    // Outer wireframe uses secondaryColor (blended with key light tint if lit)
    if (this.coreWire && this.coreWire.material) {
      const wireMat = this.coreWire.material as THREE.MeshBasicMaterial;
      const secColor = new THREE.Color(ctx.config.secondaryColor);
      if (isLit && lighting?.keyColor) {
        wireMat.color.copy(secColor).lerp(new THREE.Color(lighting.keyColor), 0.3);
        wireMat.opacity = Math.min(0.85, 0.35 + (lighting.masterIntensity ?? 1.4) * 0.12);
      } else {
        wireMat.color.copy(secColor);
        wireMat.opacity = isLit ? 0.35 : 0.15;
      }
    }

    // Particle cloud dynamically catches primary & accent colors
    if (this.particleMaterial) {
      const primaryCol = new THREE.Color(ctx.config.primaryColor);
      const accentCol = new THREE.Color(ctx.config.accentColor);
      if (beat > 0.3) {
        this.particleMaterial.color.copy(primaryCol).lerp(accentCol, beat * 0.5);
      } else if (isLit && lighting?.keyColor) {
        this.particleMaterial.color.copy(primaryCol).lerp(new THREE.Color(lighting.keyColor), 0.35);
      } else {
        this.particleMaterial.color.copy(primaryCol);
      }
    }

    // Update particles
    const positions = this.particleGeometry.attributes.position.array as Float32Array;
    const speedMult = (ctx.motion.speed * 0.9 + (ctx.targets.particleSpeed * 0.8 + mid * 0.6));
    const radiusExpand = 1.0 + bass * 0.55 * ctx.targets.deformation + beat * 0.4 * ctx.targets.scalePulse;
    const turbulence = treble * 0.75 * ctx.motion.intensity;

    for (let i = 0; i < this.particleCount; i++) {
      this.angles[i] += this.speeds[i] * speedMult * ctx.delta;
      const angle = this.angles[i];
      const r = this.baseRadii[i] * radiusExpand;

      const inc = this.inclinations[i];
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const y = this.yOffsets[i] + Math.sin(angle * 3 + this.time * 2) * turbulence + Math.sin(inc) * r * 0.35;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }
    this.particleGeometry.attributes.position.needsUpdate = true;

    // Group tilt and slow precession
    this.group.rotation.x = 0.35 + Math.sin(this.time * 0.3) * 0.15 * ctx.targets.cameraMotion;
    this.group.rotation.y += ctx.delta * 0.15;
  }

  public getCameraHint() {
    return {
      fov: 48,
      distance: 7.2,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    this.coreMesh?.geometry.dispose();
    this.coreMaterial?.dispose();
    this.coreWire?.geometry.dispose();
    (this.coreWire?.material as THREE.Material)?.dispose();
    this.particleGeometry?.dispose();
    this.particleMaterial?.dispose();
    this.group.clear();
  }
}
