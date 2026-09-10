import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';

export class NeonTunnelScene implements IVisualScene {
  public group = new THREE.Group();

  private ringCount = 36;
  private ringSpacing = 1.4;
  private rings: THREE.LineLoop[] = [];
  private sharedGeometry: THREE.BufferGeometry | null = null;
  private primaryColor = new THREE.Color();
  private secondaryColor = new THREE.Color();
  private accentColor = new THREE.Color();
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
    this.sharedGeometry = new THREE.BufferGeometry().setFromPoints(points);

    for (let i = 0; i < this.ringCount; i++) {
      const mat = new THREE.LineBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.85,
        linewidth: 2,
      });

      const line = new THREE.LineLoop(this.sharedGeometry, mat);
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

    const motionSpeed = ctx.motion.speed ?? 1.0;
    const motionDistortion = ctx.motion.distortion ?? 1.0;
    const motionIntensity = ctx.motion.intensity ?? 1.0;
    const cameraMovement = (ctx.motion.cameraMovement ?? 1.0) * motionIntensity;

    // Speed up tunnel movement with audio energy and motion speed
    const effectiveSpeed = (this.zSpeed + mid * 10 + beat * 18) * motionSpeed * (0.8 + ctx.targets.particleSpeed * 0.4);
    this.currentZ += effectiveSpeed * ctx.delta;

    // Mid and motion speed controls spiral rotation
    this.rotationAngle += (0.4 + mid * 1.5 * ctx.targets.rotation) * ctx.delta * motionSpeed;

    this.primaryColor.set(ctx.config.primaryColor);
    this.secondaryColor.set(ctx.config.secondaryColor);
    this.accentColor.set(ctx.config.accentColor);

    for (let i = 0; i < this.ringCount; i++) {
      const ring = this.rings[i];
      // Infinite cycling position along Z
      let zPos = (ring.position.z + this.currentZ) % this.tunnelLength;
      if (zPos > 2) zPos -= this.tunnelLength;

      ring.position.z = zPos;

      // Distance from camera for fog/depth fade
      const dist = Math.abs(zPos);
      const fade = Math.max(0, 1.0 - dist / (this.tunnelLength * 0.9));

      // Bass controls depth deformation: rings expand in sinusoidal waves modulated by motion distortion & intensity
      const depthWave = Math.sin(zPos * 0.25 - this.currentZ * 0.1) * bass * 1.2 * motionDistortion * motionIntensity;
      const ringScale = 1.0 + depthWave + (dist < 4 ? beat * 0.38 * ctx.targets.scalePulse * motionIntensity : 0);
      ring.scale.set(ringScale, ringScale, 1.0);

      // Twist rotation per ring
      ring.rotation.z = this.rotationAngle + zPos * 0.08 + treble * 0.2;

      // Multi-stop color lerp along depth: Primary -> Secondary -> Accent
      const mat = ring.material as THREE.LineBasicMaterial;
      const cycle = (Math.sin(zPos * 0.15 + this.currentZ * 0.05) + 1) * 0.5; // 0..1
      if (cycle < 0.5) {
        mat.color.copy(this.primaryColor).lerp(this.secondaryColor, cycle * 2.0);
      } else {
        mat.color.copy(this.secondaryColor).lerp(this.accentColor, (cycle - 0.5) * 2.0);
      }
      if (beat > 0.3 && dist < 6) {
        mat.color.lerp(this.accentColor, beat * 0.6);
      }
      mat.opacity = fade * (0.4 + treble * 0.5 * ctx.targets.glowIntensity + beat * 0.4 * ctx.targets.scalePulse);
    }

    // Tunnel group impulse on beat modulated by motion cameraMovement (avoids clobbering camera setup)
    this.group.position.z = beat * 0.6 * ctx.targets.cameraMotion * cameraMovement;
    this.group.rotation.z = Math.sin(this.rotationAngle * 0.5) * 0.08 * (1.0 + ctx.targets.cameraMotion * 0.5 * cameraMovement);
  }

  public getCameraHint() {
    return {
      fov: 65,
      distance: 6.0,
      target: new THREE.Vector3(0, 0, -20),
    };
  }

  public dispose() {
    if (this.sharedGeometry) {
      this.sharedGeometry.dispose();
      this.sharedGeometry = null;
    }
    for (const ring of this.rings) {
      (ring.material as THREE.Material).dispose();
      this.group.remove(ring);
    }
    this.rings = [];
  }
}
