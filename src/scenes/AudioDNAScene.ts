import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';

export class AudioDNAScene implements IVisualScene {
  public group = new THREE.Group();

  private strand1: THREE.Line | null = null;
  private strand2: THREE.Line | null = null;
  private rungs: THREE.LineSegments | null = null;
  private rungGeo: THREE.BufferGeometry | null = null;
  private strand1Geo: THREE.BufferGeometry | null = null;
  private strand2Geo: THREE.BufferGeometry | null = null;

  private rungCount = 64;
  private height = 9.0;
  private radius = 1.4;
  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // 1. Double strands
    this.strand1Geo = new THREE.BufferGeometry();
    this.strand2Geo = new THREE.BufferGeometry();
    this.rungGeo = new THREE.BufferGeometry();

    const pts1 = new Float32Array(this.rungCount * 3);
    const pts2 = new Float32Array(this.rungCount * 3);
    const rungPts = new Float32Array(this.rungCount * 2 * 3);

    this.strand1Geo.setAttribute('position', new THREE.BufferAttribute(pts1, 3));
    this.strand2Geo.setAttribute('position', new THREE.BufferAttribute(pts2, 3));
    this.rungGeo.setAttribute('position', new THREE.BufferAttribute(rungPts, 3));

    const strandMat = new THREE.LineBasicMaterial({
      color: 0x10b981,
      linewidth: 2,
    });
    const rungMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.75,
    });

    this.strand1 = new THREE.Line(this.strand1Geo, strandMat);
    this.strand2 = new THREE.Line(this.strand2Geo, strandMat.clone());
    this.rungs = new THREE.LineSegments(this.rungGeo, rungMat);

    this.group.add(this.strand1);
    this.group.add(this.strand2);
    this.group.add(this.rungs);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.strand1Geo || !this.strand2Geo || !this.rungGeo) return;

    this.time += ctx.delta;

    const bass = (ctx.bass ?? ctx.features.bassValue) * ctx.targets.deformation;
    const mid = (ctx.mid ?? ctx.features.midValue) * ctx.targets.rotation;
    const treble = (ctx.treble ?? ctx.features.trebleValue) * (1.0 + ctx.targets.glowIntensity * 0.3);
    const beat = (ctx.beatPulse ?? ctx.features.beatPulse) * ctx.targets.scalePulse;

    // Progress through song transforms the DNA structure
    const songProgress = ctx.features.duration > 0 ? ctx.features.currentTime / ctx.features.duration : 0.5;

    const pos1 = this.strand1Geo.attributes.position.array as Float32Array;
    const pos2 = this.strand2Geo.attributes.position.array as Float32Array;
    const rPos = this.rungGeo.attributes.position.array as Float32Array;

    const twistFactor = 2.5 + songProgress * 3.0 + mid * 1.5 * ctx.targets.rotation;
    const currentRadius = this.radius * (1.0 + bass * 0.45 * ctx.targets.deformation + beat * 0.35 * ctx.targets.scalePulse);

    for (let i = 0; i < this.rungCount; i++) {
      const t = (i / (this.rungCount - 1)) - 0.5; // -0.5 to 0.5
      const y = t * this.height;
      const angle = t * Math.PI * 2 * twistFactor + this.time * 0.6;

      const x1 = Math.cos(angle) * currentRadius;
      const z1 = Math.sin(angle) * currentRadius;

      const x2 = Math.cos(angle + Math.PI) * currentRadius;
      const z2 = Math.sin(angle + Math.PI) * currentRadius;

      // Strand 1
      pos1[i * 3] = x1;
      pos1[i * 3 + 1] = y;
      pos1[i * 3 + 2] = z1;

      // Strand 2
      pos2[i * 3] = x2;
      pos2[i * 3 + 1] = y;
      pos2[i * 3 + 2] = z2;

      // Crossbars (Rungs)
      const rungIdx = i * 6;
      rPos[rungIdx] = x1;
      rPos[rungIdx + 1] = y;
      rPos[rungIdx + 2] = z1;
      rPos[rungIdx + 3] = x2;
      rPos[rungIdx + 4] = y;
      rPos[rungIdx + 5] = z2;
    }

    this.strand1Geo.attributes.position.needsUpdate = true;
    this.strand2Geo.attributes.position.needsUpdate = true;
    this.rungGeo.attributes.position.needsUpdate = true;

    // Update material colors from configuration
    if (this.strand1 && this.strand1.material) {
      (this.strand1.material as THREE.LineBasicMaterial).color.set(ctx.config.primaryColor);
    }
    if (this.strand2 && this.strand2.material) {
      (this.strand2.material as THREE.LineBasicMaterial).color.set(ctx.config.secondaryColor);
    }
    if (this.rungs && this.rungs.material) {
      const rungMat = this.rungs.material as THREE.LineBasicMaterial;
      rungMat.color.set(ctx.config.accentColor);
      rungMat.opacity = Math.min(1.0, 0.5 + beat * 0.45 * ctx.targets.scalePulse + treble * 0.2 * ctx.targets.glowIntensity);
    }

    // Slow majestic rotation
    this.group.rotation.y += ctx.delta * 0.25 * (0.8 + ctx.targets.rotation * 0.4);
    this.group.rotation.x = 0.2 + Math.sin(this.time * 0.2) * 0.1 * ctx.targets.cameraMotion;
  }

  public getCameraHint() {
    return {
      fov: 52,
      distance: 8.5,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    this.strand1Geo?.dispose();
    this.strand2Geo?.dispose();
    this.rungGeo?.dispose();
    this.group.clear();
  }
}
