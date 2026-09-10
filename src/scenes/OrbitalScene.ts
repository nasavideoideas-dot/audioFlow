import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';
import { getSoftParticleTexture } from '../utils/particleTexture';

export class OrbitalScene implements IVisualScene {
  public group = new THREE.Group();

  private coreMesh: THREE.Mesh | null = null;
  private coreWire: THREE.Mesh | null = null;
  private coreMaterial: THREE.MeshStandardMaterial | null = null;
  private particlePoints: THREE.Points | null = null;
  private particleGeometry: THREE.BufferGeometry | null = null;
  private particleMaterial: THREE.PointsMaterial | null = null;

  // 3,200 particles total (optimized for buttery 60 FPS without GPU/CPU lag):
  // - 1,800 Accretion Ring particles (concentric resonant lanes)
  // - 1,000 3D Surrounding Celestial Halo / Swarm particles (full spherical enveloping orbits)
  // - 400 Outer Stardust / Comet particles (expanded space visible on wide camera framing)
  private totalParticles = 3200;
  private ringCount = 1800;
  private haloCount = 1000;
  private starCount = 400;

  // Particle simulation buffers
  private pRadii: Float32Array = new Float32Array(0);
  private pAngles: Float32Array = new Float32Array(0);
  private pSpeeds: Float32Array = new Float32Array(0);
  private pInclinations: Float32Array = new Float32Array(0);
  private pNodes: Float32Array = new Float32Array(0);
  private pYOffsets: Float32Array = new Float32Array(0);
  private pTypes: Uint8Array = new Uint8Array(0); // 0 = ring, 1 = 3d halo, 2 = outer star

  // Precomputed orbit trigonometry to eliminate thousands of Math.cos/sin calls per frame
  private pCosInc: Float32Array = new Float32Array(0);
  private pSinInc: Float32Array = new Float32Array(0);
  private pCosNode: Float32Array = new Float32Array(0);
  private pSinNode: Float32Array = new Float32Array(0);
  private pSinRingInc: Float32Array = new Float32Array(0);

  // Reusable Color objects to avoid garbage collection thrashing in 60fps loop
  private tmpColor1 = new THREE.Color();
  private tmpColor2 = new THREE.Color();
  private tmpColorWhite = new THREE.Color(0xffffff);

  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // 1. Central Hero Planetary Core
    const coreGeo = new THREE.SphereGeometry(1.35, 64, 64);
    this.coreMaterial = new THREE.MeshStandardMaterial({
      color: 0x1e1b4b,
      roughness: 0.15,
      metalness: 0.85,
      emissive: 0x4338ca,
      emissiveIntensity: 0.4,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, this.coreMaterial);
    this.group.add(this.coreMesh);

    // Inner wireframe lattice (framing celestial shell encasing the planetary core)
    const wireGeo = new THREE.IcosahedronGeometry(1.52, 2);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    this.coreWire = new THREE.Mesh(wireGeo, wireMat);
    this.group.add(this.coreWire);

    // 2. Comprehensive Surrounding & Orbital Particles
    const count = this.totalParticles;
    this.particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    this.pRadii = new Float32Array(count);
    this.pAngles = new Float32Array(count);
    this.pSpeeds = new Float32Array(count);
    this.pInclinations = new Float32Array(count);
    this.pNodes = new Float32Array(count);
    this.pYOffsets = new Float32Array(count);
    this.pTypes = new Uint8Array(count);

    this.pCosInc = new Float32Array(count);
    this.pSinInc = new Float32Array(count);
    this.pCosNode = new Float32Array(count);
    this.pSinNode = new Float32Array(count);
    this.pSinRingInc = new Float32Array(count);

    let idx = 0;

    // A. Stratified Accretion Ring Particles (indices 0 .. ringCount - 1)
    for (let i = 0; i < this.ringCount; i++, idx++) {
      this.pTypes[idx] = 0;
      // Resonant bands: inner (2.2 - 3.5), mid (3.8 - 5.5), outer (5.8 - 8.5)
      const tier = i % 3;
      let r = 2.2;
      if (tier === 0) {
        r = 2.2 + Math.random() * 1.3; // inner ring safely floating outside the core shell
      } else if (tier === 1) {
        r = 3.8 + Math.random() * 1.7; // dense dynamic mid ring
      } else {
        r = 5.8 + Math.random() * 2.7; // grand outer ring
      }

      this.pRadii[idx] = r;
      this.pAngles[idx] = Math.random() * Math.PI * 2;
      // Keplerian orbit speed: inner particles orbit faster
      this.pSpeeds[idx] = (2.2 / Math.sqrt(r)) * (0.8 + Math.random() * 0.4);
      this.pInclinations[idx] = (Math.random() - 0.5) * 0.12; // slight ring thickness
      this.pNodes[idx] = 0;
      this.pYOffsets[idx] = (Math.random() - 0.5) * 0.28;
      this.pSinRingInc[idx] = Math.sin(this.pInclinations[idx]) * 0.2;

      positions[idx * 3] = Math.cos(this.pAngles[idx]) * r;
      positions[idx * 3 + 1] = this.pYOffsets[idx];
      positions[idx * 3 + 2] = Math.sin(this.pAngles[idx]) * r;

      // Color: hotter/brighter white-blue near center, deep indigo/cyan outer
      const t = (r - 1.6) / 5.4;
      colors[idx * 3] = 0.5 + (1.0 - t) * 0.45;
      colors[idx * 3 + 1] = 0.7 + (1.0 - t) * 0.28;
      colors[idx * 3 + 2] = 1.0;
    }

    // B. 3D Surrounding Celestial Halo / Swarm (indices ringCount .. ringCount + haloCount - 1)
    // Completely wraps the planet in 3D spherical space so particles surround the sphere in all directions
    for (let i = 0; i < this.haloCount; i++, idx++) {
      this.pTypes[idx] = 1;
      // Radius surrounding the sphere closely and mid-distance (2.2 to 6.5)
      const r = 2.2 + Math.pow(Math.random(), 0.7) * 4.3;
      this.pRadii[idx] = r;
      this.pAngles[idx] = Math.random() * Math.PI * 2;
      this.pSpeeds[idx] = (0.5 + Math.random() * 0.6) * (Math.random() > 0.4 ? 1 : -1);
      // Random 3D inclination angles covering the entire sphere
      this.pInclinations[idx] = (Math.random() - 0.5) * Math.PI; // -90 deg to +90 deg
      this.pNodes[idx] = Math.random() * Math.PI * 2; // longitude of ascending node
      this.pYOffsets[idx] = (Math.random() - 0.5) * 0.35;

      // Precompute static 3D orbital inclination and node trigonometry
      const inc = this.pInclinations[idx];
      const node = this.pNodes[idx];
      this.pCosInc[idx] = Math.cos(inc);
      this.pSinInc[idx] = Math.sin(inc);
      this.pCosNode[idx] = Math.cos(node);
      this.pSinNode[idx] = Math.sin(node);

      // Calculate initial 3D position
      const theta = this.pAngles[idx];
      const cosTheta = Math.cos(theta);
      const sinTheta = Math.sin(theta);
      const cosInc = this.pCosInc[idx];
      const sinInc = this.pSinInc[idx];
      const cosNode = this.pCosNode[idx];
      const sinNode = this.pSinNode[idx];

      positions[idx * 3] = r * (cosTheta * cosNode - sinTheta * sinNode * cosInc);
      positions[idx * 3 + 1] = r * (sinTheta * sinInc);
      positions[idx * 3 + 2] = r * (cosTheta * sinNode + sinTheta * cosNode * cosInc);

      // Shimmering accent colors
      colors[idx * 3] = 0.7 + Math.random() * 0.3;
      colors[idx * 3 + 1] = 0.8 + Math.random() * 0.2;
      colors[idx * 3 + 2] = 1.0;
    }

    // C. Outer Stardust Field (indices ringCount + haloCount .. totalParticles - 1)
    // Visible especially when the camera distance is increased
    for (let i = 0; i < this.starCount; i++, idx++) {
      this.pTypes[idx] = 2;
      const r = 6.2 + Math.pow(Math.random(), 1.2) * 8.0; // 6.2 to 14.2
      this.pRadii[idx] = r;
      this.pAngles[idx] = Math.random() * Math.PI * 2;
      this.pSpeeds[idx] = (0.15 + Math.random() * 0.25) * (Math.random() > 0.5 ? 1 : -1);
      this.pInclinations[idx] = (Math.random() - 0.5) * (Math.PI * 0.6);
      this.pNodes[idx] = Math.random() * Math.PI * 2;
      this.pYOffsets[idx] = (Math.random() - 0.5) * 1.5;

      const inc = this.pInclinations[idx];
      const node = this.pNodes[idx];
      this.pCosInc[idx] = Math.cos(inc);
      this.pSinInc[idx] = Math.sin(inc);
      this.pCosNode[idx] = Math.cos(node);
      this.pSinNode[idx] = Math.sin(node);

      const theta = this.pAngles[idx];
      positions[idx * 3] = r * (Math.cos(theta) * this.pCosNode[idx] - Math.sin(theta) * this.pSinNode[idx] * this.pCosInc[idx]);
      positions[idx * 3 + 1] = r * (Math.sin(theta) * this.pSinInc[idx]) + this.pYOffsets[idx];
      positions[idx * 3 + 2] = r * (Math.cos(theta) * this.pSinNode[idx] + Math.sin(theta) * this.pCosNode[idx] * this.pCosInc[idx]);

      colors[idx * 3] = 0.75;
      colors[idx * 3 + 1] = 0.88;
      colors[idx * 3 + 2] = 1.0;
    }

    this.particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Radiant soft circular particle sprite
    const softSprite = getSoftParticleTexture();

    this.particleMaterial = new THREE.PointsMaterial({
      size: 0.22, // Generous point size so particles remain clearly visible at all zoom levels
      map: softSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false, // Prevents points from blocking or clipping each other
    });

    this.particlePoints = new THREE.Points(this.particleGeometry, this.particleMaterial);
    this.particlePoints.frustumCulled = false; // Never cull particles during wide zoom or motion
    this.particlePoints.renderOrder = 2;
    this.group.add(this.particlePoints);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.coreMesh || !this.particlePoints || !this.particleGeometry) return;

    this.time += Number.isFinite(ctx.delta) ? ctx.delta : 0.016;

    const deform = ctx.targets?.deformation ?? 1.0;
    const rot = ctx.targets?.rotation ?? 1.0;
    const pSpeed = ctx.targets?.particleSpeed ?? 1.0;
    const glow = ctx.targets?.glowIntensity ?? 0.5;
    const scalePulse = ctx.targets?.scalePulse ?? 1.0;

    // Audio reactivity
    const rawBass = ctx.bass ?? ctx.features?.bassValue ?? 0;
    const rawMid = ctx.mid ?? ctx.features?.midValue ?? 0;
    const rawTreble = ctx.treble ?? ctx.features?.trebleValue ?? 0;
    const rawBeat = ctx.beatPulse ?? ctx.features?.beatPulse ?? 0;

    const bass = Number.isFinite(rawBass) ? rawBass : 0;
    const mid = Number.isFinite(rawMid) ? rawMid : 0;
    const treble = Number.isFinite(rawTreble) ? rawTreble : 0;
    const beat = Number.isFinite(rawBeat) ? rawBeat : 0;

    // Core pulsing (dynamic responsive scale with audio kicks & bass breathing)
    const coreScale = 1.0 + beat * 0.42 * Math.max(0.65, scalePulse) + bass * 0.28 * Math.max(0.65, deform);
    this.coreMesh.scale.set(coreScale, coreScale, coreScale);
    if (this.coreWire) {
      const wireScale = coreScale * (1.06 + beat * 0.12 + bass * 0.08);
      this.coreWire.scale.set(wireScale, wireScale, wireScale);
      this.coreWire.rotation.y += ctx.delta * (0.4 + mid * 1.5 * Math.max(0.65, rot) + beat * 0.4);
      this.coreWire.rotation.x += ctx.delta * 0.2;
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
        this.coreMaterial.emissive.set(ctx.config.accentColor);
        this.coreMaterial.emissiveIntensity =
          0.2 + beat * 1.5 * Math.max(0.65, scalePulse) + (ctx.effects?.glow ?? 0.5) * Math.max(0.5, glow) * 0.5 + bass * 0.35;
      } else {
        this.coreMaterial.emissive.set(ctx.config.accentColor);
        this.coreMaterial.emissiveIntensity = 0.12 + beat * 0.8;
      }
    }

    // Outer wireframe
    if (this.coreWire && this.coreWire.material) {
      const wireMat = this.coreWire.material as THREE.MeshBasicMaterial;
      const secColor = this.tmpColor1.set(ctx.config.secondaryColor);
      if (isLit && lighting?.keyColor) {
        wireMat.color.copy(secColor).lerp(this.tmpColor2.set(lighting.keyColor), 0.3);
        wireMat.opacity = Math.min(0.85, 0.35 + beat * 0.3 + (lighting.masterIntensity ?? 1.4) * 0.12);
      } else {
        wireMat.color.copy(secColor);
        wireMat.opacity = isLit ? 0.35 + beat * 0.3 : 0.2;
      }
    }

    // Particle material color & brightness
    if (this.particleMaterial) {
      const primaryCol = this.tmpColor1.set(ctx.config.primaryColor);
      const accentCol = this.tmpColor2.set(ctx.config.accentColor);
      // Blend particle color towards luminous white/accent so it remains bright and glowing
      const brightWhite = this.tmpColorWhite;
      if (beat > 0.2) {
        this.particleMaterial.color.copy(brightWhite).lerp(accentCol, beat * 0.45);
      } else if (isLit && lighting?.keyColor) {
        this.particleMaterial.color.copy(brightWhite).lerp(accentCol.set(lighting.keyColor), 0.25);
      } else {
        this.particleMaterial.color.copy(brightWhite).lerp(primaryCol, 0.2);
      }

      // Responsive size pulse with audio beats
      const baseSize = 0.24;
      this.particleMaterial.size = baseSize * (1.0 + beat * 0.65 + bass * 0.3 + (ctx.effects?.glow ?? 0.5) * 0.2);
    }

    // Update particles in real-time
    const positions = this.particleGeometry.attributes.position.array as Float32Array;
    const speedMult = ((ctx.motion?.speed ?? 1.0) * 1.0 + (Math.max(0.65, pSpeed) * 0.9 + mid * 1.2));
    const radiusExpand = 1.0 + bass * 0.45 * Math.max(0.65, deform) + beat * 0.35 * Math.max(0.65, scalePulse);
    const turbulence = treble * 0.75 * (ctx.motion?.intensity ?? 1.0);

    for (let i = 0; i < this.totalParticles; i++) {
      this.pAngles[i] += this.pSpeeds[i] * speedMult * ctx.delta;
      const theta = this.pAngles[i];
      const type = this.pTypes[i];
      const r = this.pRadii[i] * radiusExpand;

      if (type === 0) {
        // Accretion Ring: orbits around Y with audio wave undulation
        const x = Math.cos(theta) * r;
        const z = Math.sin(theta) * r;
        const wave = Math.sin(theta * 4 + this.time * 2.8) * (0.1 + turbulence * 0.4);
        const y = this.pYOffsets[i] + wave + this.pSinRingInc[i] * r;

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
      } else {
        // 3D Celestial Halo & Outer Stars: full 3D spherical Keplerian orbit using precomputed trig
        const cosTheta = Math.cos(theta);
        const sinTheta = Math.sin(theta);
        const cosInc = this.pCosInc[i];
        const sinInc = this.pSinInc[i];
        const cosNode = this.pCosNode[i];
        const sinNode = this.pSinNode[i];

        const x = r * (cosTheta * cosNode - sinTheta * sinNode * cosInc);
        const y = r * (sinTheta * sinInc) + this.pYOffsets[i];
        const z = r * (cosTheta * sinNode + sinTheta * cosNode * cosInc);

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
      }
    }
    this.particleGeometry.attributes.position.needsUpdate = true;

    // Group tilt and slow precession
    this.group.rotation.x = 0.28 + Math.sin(this.time * 0.25) * 0.12 * ctx.targets.cameraMotion;
    this.group.rotation.y += ctx.delta * 0.12;
  }

  public getCameraHint() {
    return {
      fov: 48,
      distance: 6.8,
      elevation: 0.32, // ~18 degrees elevated view to clearly frame the hero planetary core and surrounding rings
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
