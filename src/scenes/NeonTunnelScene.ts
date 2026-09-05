import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';

export class NeonTunnelScene implements IVisualScene {
  public group = new THREE.Group();

  private ringCount = 36;
  private ringSpacing = 1.4;
  private rings: THREE.LineLoop[] = [];
  private baseRingRadius = 2.8;
  private tunnelLength = 0;
  private zSpeed = 12.0;
  private currentZ = 0;
  private rotationAngle = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.tunnelLength = this.ringCount * this.ringSpacing;

    // Create polygonal ring geometry (octagon)
    const segments = 8;
    const shape = new THREE.Shape();
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const x = Math.cos(theta) * this.baseRingRadius;
      const y = Math.sin(theta) * this.baseRingRadius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    const points = shape.getPoints();
    const ringGeo = new THREE.BufferGeometry().setFromPoints(points);

    for (let i = 0; i < this.ringCount; i++) {
      const mat = new THREE.LineBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.85,
        linewidth: 2,
      });

      const line = new THREE.LineLoop(ringGeo, mat);
      line.position.z = -i * this.ringSpacing;
      this.rings.push(line);
      this.group.add(line);
    }
  }

  public update(ctx: SceneRenderContext) {
    const bass = (ctx.bass ?? ctx.features.bassValue) * ctx.targets.deformation;
    const mid = (ctx.mid ?? ctx.features.midValue) * ctx.targets.rotation;
    const treble = (ctx.treble ?? ctx.features.trebleValue) * (1.0 + ctx.targets.glowIntensity * 0.3);
    const beat = (ctx.beatPulse ?? ctx.features.beatPulse) * ctx.targets.scalePulse;

    // Speed up tunnel movement with audio energy
    const effectiveSpeed = (this.zSpeed + mid * 10 + beat * 18) * ctx.motion.speed * (0.8 + ctx.targets.particleSpeed * 0.4);
    this.currentZ += effectiveSpeed * ctx.delta;

    // Mid controls spiral rotation
    this.rotationAngle += (0.4 + mid * 1.5 * ctx.targets.rotation) * ctx.delta;

    const primaryColor = new THREE.Color(ctx.config.primaryColor);
    const accentColor = new THREE.Color(ctx.config.accentColor);

    for (let i = 0; i < this.ringCount; i++) {
      const ring = this.rings[i];
      // Infinite cycling position along Z
      let zPos = (ring.position.z + this.currentZ) % this.tunnelLength;
      if (zPos > 2) zPos -= this.tunnelLength;

      ring.position.z = zPos;

      // Distance from camera for fog/depth fade
      const dist = Math.abs(zPos);
      const fade = Math.max(0, 1.0 - dist / (this.tunnelLength * 0.9));

      // Bass controls depth deformation: rings expand in sinusoidal waves
      const depthWave = Math.sin(zPos * 0.25 - this.currentZ * 0.1) * bass * 1.2;
      const ringScale = 1.0 + depthWave + (dist < 4 ? beat * 0.38 * ctx.targets.scalePulse : 0);
      ring.scale.set(ringScale, ringScale, 1.0);

      // Twist rotation per ring
      ring.rotation.z = this.rotationAngle + zPos * 0.08 + treble * 0.2;

      // Color lerp along depth and audio
      const mat = ring.material as THREE.LineBasicMaterial;
      mat.color.copy(primaryColor).lerp(accentColor, (Math.sin(zPos * 0.15 + this.currentZ * 0.05) + 1) * 0.5);
      mat.opacity = fade * (0.4 + treble * 0.5 * ctx.targets.glowIntensity + beat * 0.4 * ctx.targets.scalePulse);
    }

    // Camera impulse on beat
    ctx.camera.position.z = 1.0 - beat * 0.6 * ctx.targets.cameraMotion;
    ctx.camera.rotation.z = Math.sin(this.rotationAngle * 0.5) * 0.08 * (1.0 + ctx.targets.cameraMotion * 0.5);
  }

  public getCameraHint() {
    return {
      fov: 65,
      distance: 1.0,
      target: new THREE.Vector3(0, 0, -20),
    };
  }

  public dispose() {
    for (const ring of this.rings) {
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      this.group.remove(ring);
    }
    this.rings = [];
  }
}
