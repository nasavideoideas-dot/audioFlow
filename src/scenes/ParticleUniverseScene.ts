import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';
import { getSoftParticleTexture } from '../utils/particleTexture';

export class ParticleUniverseScene implements IVisualScene {
  public group = new THREE.Group();

  private count = 4500;
  private geometry: THREE.BufferGeometry | null = null;
  private material: THREE.PointsMaterial | null = null;
  private points: THREE.Points | null = null;

  private basePositions: Float32Array = new Float32Array(0);
  private velocities: Float32Array = new Float32Array(0);
  private burstVelocities: Float32Array = new Float32Array(0);
  private colors: Float32Array = new Float32Array(0);
  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(this.count * 3);
    this.basePositions = new Float32Array(this.count * 3);
    this.velocities = new Float32Array(this.count * 3);
    this.burstVelocities = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);

    for (let i = 0; i < this.count; i++) {
      // Stratified toroidal vortex distribution
      const u = Math.random();
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI * 0.8;
      const r = 1.2 + Math.pow(u, 0.7) * 4.5;

      const x = r * Math.cos(theta) * Math.cos(phi);
      const y = r * Math.sin(phi) * 0.7;
      const z = r * Math.sin(theta) * Math.cos(phi);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      this.basePositions[i * 3] = x;
      this.basePositions[i * 3 + 1] = y;
      this.basePositions[i * 3 + 2] = z;

      // Tangential velocity around center
      this.velocities[i * 3] = -Math.sin(theta) * (0.4 + Math.random() * 0.3);
      this.velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.2;
      this.velocities[i * 3 + 2] = Math.cos(theta) * (0.4 + Math.random() * 0.3);

      this.colors[i * 3] = 0.5;
      this.colors[i * 3 + 1] = 0.7;
      this.colors[i * 3 + 2] = 1.0;
    }

    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.material = new THREE.PointsMaterial({
      size: 0.20,
      map: getSoftParticleTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    this.group.add(this.points);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.geometry || !this.points) return;

    this.time += Number.isFinite(ctx.delta) ? ctx.delta : 0.016;

    const deform = ctx.targets?.deformation ?? 1.0;
    const pSpeed = ctx.targets?.particleSpeed ?? 1.0;
    const glow = ctx.targets?.glowIntensity ?? 0.5;
    const scalePulse = ctx.targets?.scalePulse ?? 1.0;

    const rawBass = ctx.bass ?? ctx.features?.bassValue ?? 0;
    const rawMid = ctx.mid ?? ctx.features?.midValue ?? 0;
    const rawTreble = ctx.treble ?? ctx.features?.trebleValue ?? 0;
    const rawBeat = ctx.beatPulse ?? ctx.features?.beatPulse ?? 0;

    const bass = (Number.isFinite(rawBass) ? rawBass : 0) * (Number.isFinite(deform) ? deform : 1.0);
    const mid = (Number.isFinite(rawMid) ? rawMid : 0) * (Number.isFinite(pSpeed) ? pSpeed : 1.0);
    const treble = (Number.isFinite(rawTreble) ? rawTreble : 0) * (1.0 + (Number.isFinite(glow) ? glow : 0) * 0.3);
    const beat = (Number.isFinite(rawBeat) ? rawBeat : 0) * (Number.isFinite(scalePulse) ? scalePulse : 1.0);

    const positions = this.geometry.attributes.position.array as Float32Array;
    const colors = this.geometry.attributes.color.array as Float32Array;

    const primaryCol = new THREE.Color(ctx.config.primaryColor);
    const secondaryCol = new THREE.Color(ctx.config.secondaryColor);
    const accentCol = new THREE.Color(ctx.config.accentColor);
    const pR = primaryCol.r, pG = primaryCol.g, pB = primaryCol.b;
    const sR = secondaryCol.r, sG = secondaryCol.g, sB = secondaryCol.b;
    const aR = accentCol.r, aG = accentCol.g, aB = accentCol.b;

    // Apply beat burst impulses
    if (beat > 0.6) {
      for (let i = 0; i < this.count; i++) {
        const x = positions[i * 3];
        const y = positions[i * 3 + 1];
        const z = positions[i * 3 + 2];
        const dist = Math.max(0.1, Math.sqrt(x * x + y * y + z * z));
        const impulse = (beat * 3.8 * (Number.isFinite(scalePulse) ? scalePulse : 1.0)) / dist;
        this.burstVelocities[i * 3] += (x / dist) * impulse;
        this.burstVelocities[i * 3 + 1] += (y / dist) * impulse;
        this.burstVelocities[i * 3 + 2] += (z / dist) * impulse;
      }
    }

    const flowSpeed = (0.5 + mid * 1.5) * (ctx.motion?.speed ?? 1.0) * (0.8 + (Number.isFinite(pSpeed) ? pSpeed : 1.0) * 0.4);
    const turbulence = treble * 1.2 * (ctx.motion?.intensity ?? 1.0);
    const expansion = 1.0 + bass * 0.5 * (Number.isFinite(deform) ? deform : 1.0);

    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;

      // Update position by tangential velocity + burst decay
      positions[idx] += (this.velocities[idx] * flowSpeed + this.burstVelocities[idx]) * ctx.delta;
      positions[idx + 1] += (this.velocities[idx + 1] * flowSpeed + this.burstVelocities[idx + 1]) * ctx.delta;
      positions[idx + 2] += (this.velocities[idx + 2] * flowSpeed + this.burstVelocities[idx + 2]) * ctx.delta;

      // Decay burst velocity
      this.burstVelocities[idx] *= 0.92;
      this.burstVelocities[idx + 1] *= 0.92;
      this.burstVelocities[idx + 2] *= 0.92;

      // Turbulence wiggle
      positions[idx + 1] += Math.sin(this.time * 4 + i) * turbulence * 0.008;

      // Soft pull back towards toroidal orbit
      const curDist = Math.sqrt(positions[idx] ** 2 + positions[idx + 1] ** 2 + positions[idx + 2] ** 2);
      const targetR = Math.sqrt(this.basePositions[idx] ** 2 + this.basePositions[idx + 2] ** 2) * expansion;
      const pull = 0.015;
      positions[idx] += (positions[idx] * (targetR / Math.max(0.1, curDist)) - positions[idx]) * pull;
      positions[idx + 2] += (positions[idx + 2] * (targetR / Math.max(0.1, curDist)) - positions[idx + 2]) * pull;

      // Color gradation with orbital phase, speed and beat (direct float lerp - zero allocations)
      const speedMag = Math.sqrt(this.burstVelocities[idx] ** 2 + this.burstVelocities[idx + 1] ** 2 + this.burstVelocities[idx + 2] ** 2);
      const tCol = Math.min(1.0, speedMag * 0.35 + beat * 0.5);
      const orbitPhase = Math.sin((i / this.count) * Math.PI * 4 + this.time * 0.5) * 0.5 + 0.5;
      let r = pR + (sR - pR) * orbitPhase;
      let g = pG + (sG - pG) * orbitPhase;
      let b = pB + (sB - pB) * orbitPhase;
      if (tCol > 0.05) {
        r += (aR - r) * tCol;
        g += (aG - g) * tCol;
        b += (aB - b) * tCol;
      }
      colors[idx] = r;
      colors[idx + 1] = g;
      colors[idx + 2] = b;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;

    if (this.material) {
      this.material.size = 0.20 * (1.0 + beat * 0.35 + ctx.effects.glow * 0.2);
    }

    // Slow cinematic camera group drift
    this.group.rotation.y += ctx.delta * 0.15;
    this.group.rotation.x = Math.sin(this.time * 0.2) * 0.1 * ctx.targets.cameraMotion;
  }

  public getCameraHint() {
    return {
      fov: 50,
      distance: 8.8,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    this.geometry?.dispose();
    this.material?.dispose();
    this.group.clear();
  }
}
