import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';

export class WaveSculptureScene implements IVisualScene {
  public group = new THREE.Group();

  private mesh: THREE.Mesh | null = null;
  private wireMesh: THREE.Mesh | null = null;
  private geometry: THREE.CylinderGeometry | null = null;
  private material: THREE.MeshStandardMaterial | null = null;
  private wireMaterial: THREE.MeshBasicMaterial | null = null;

  private rings = 80;
  private segments = 48;
  private historyBuffer: Float32Array = new Float32Array(0);
  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // Cylinder oriented along Y or Z
    this.geometry = new THREE.CylinderGeometry(1.5, 1.5, 7.0, this.segments, this.rings, true);
    this.historyBuffer = new Float32Array(this.rings);

    this.material = new THREE.MeshStandardMaterial({
      color: 0x1f2937,
      metalness: 0.85,
      roughness: 0.25,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.rotation.z = Math.PI / 2; // horizontal monument
    this.group.add(this.mesh);

    // Wireframe accent overlay
    this.wireMaterial = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      wireframe: true,
      transparent: true,
      opacity: 0.25,
    });
    this.wireMesh = new THREE.Mesh(this.geometry, this.wireMaterial);
    this.wireMesh.rotation.z = Math.PI / 2;
    this.group.add(this.wireMesh);

    // Studio directional spotlights
    const dirLight1 = new THREE.DirectionalLight(0xffffff, 2.5);
    dirLight1.position.set(5, 8, 5);
    this.group.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x3b82f6, 2.0);
    dirLight2.position.set(-5, -4, -3);
    this.group.add(dirLight2);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.geometry || !this.mesh) return;

    this.time += ctx.delta;

    const bass = ctx.features.bassValue * ctx.targets.deformation;
    const mid = ctx.features.midValue;
    const treble = ctx.features.trebleValue;
    const beat = ctx.features.beatPulse * ctx.targets.scalePulse;

    // Shift history buffer and insert latest energy
    for (let i = this.rings - 1; i > 0; i--) {
      this.historyBuffer[i] = this.historyBuffer[i - 1];
    }
    this.historyBuffer[0] = bass * 1.5 + beat * 0.8;

    // Displace cylinder vertices based on audio history and spatial angles
    const pos = this.geometry.attributes.position.array as Float32Array;
    const segs = this.segments + 1;

    for (let r = 0; r <= this.rings; r++) {
      const ringHist = this.historyBuffer[Math.min(this.rings - 1, r)] || 0;
      const tNorm = r / this.rings;

      for (let s = 0; s <= this.segments; s++) {
        const vertexIndex = (r * segs + s) * 3;
        const theta = (s / this.segments) * Math.PI * 2;

        // Base radius modulated by audio history and twist
        const twist = theta + tNorm * Math.PI * 2 * (1.0 + mid * 0.5);
        const radius = 1.2 + ringHist * 0.8 * Math.cos(twist * 2) + Math.sin(theta * 4 + this.time * 2) * (treble * 0.2);

        // Cylinder is along Y in local space before rotation
        pos[vertexIndex] = Math.cos(theta) * radius;
        pos[vertexIndex + 2] = Math.sin(theta) * radius;
      }
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.computeVertexNormals();

    // Material updates
    if (this.material) {
      this.material.color.set(ctx.config.secondaryColor);
      this.material.roughness = ctx.config.roughness;
    }
    if (this.wireMaterial) {
      this.wireMaterial.color.set(ctx.config.primaryColor);
      this.wireMaterial.opacity = 0.2 + beat * 0.4 + treble * 0.3;
    }

    // Slow majestic architectural orbit
    this.group.rotation.y += ctx.delta * 0.2 * ctx.motion.speed;
    this.group.rotation.x = Math.sin(this.time * 0.15) * 0.15 * ctx.targets.cameraMotion;
  }

  public getCameraHint() {
    return {
      fov: 40,
      distance: 7.5,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    this.geometry?.dispose();
    this.material?.dispose();
    this.wireMaterial?.dispose();
    this.group.clear();
  }
}
