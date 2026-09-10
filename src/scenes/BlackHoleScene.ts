import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';
import { getSoftParticleTexture } from '../utils/particleTexture';

export class BlackHoleScene implements IVisualScene {
  public group = new THREE.Group();

  private horizonMesh: THREE.Mesh | null = null;
  private photonRing: THREE.Mesh | null = null;
  private particles: THREE.Points | null = null;
  private particleGeo: THREE.BufferGeometry | null = null;
  private photonMat: THREE.ShaderMaterial | null = null;

  private particleCount = 3800;
  private pRadii: Float32Array = new Float32Array(0);
  private pAngles: Float32Array = new Float32Array(0);
  private pSpeeds: Float32Array = new Float32Array(0);
  private pHeights: Float32Array = new Float32Array(0);

  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    // 1. Central Event Horizon (pure absorption)
    const horizonGeo = new THREE.SphereGeometry(1.4, 48, 48);
    const horizonMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
    this.group.add(this.horizonMesh);

    // 2. Relativistic Photon Lensing Ring (Custom shader ring)
    const ringGeo = new THREE.RingGeometry(1.42, 2.2, 96);
    this.photonMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          vUv = uv;
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vPos;

        void main() {
          float dist = length(vPos.xy);
          // Lensing falloff
          float edge = smoothstep(1.42, 1.55, dist) * (1.0 - smoothstep(1.7, 2.2, dist));
          float beam = pow(edge, 1.5) * uIntensity;
          vec3 col = mix(uColor, vec3(1.0, 0.9, 0.7), edge * 0.5) * beam;
          gl_FragColor = vec4(col, beam);
        }
      `,
      uniforms: {
        uColor: { value: new THREE.Color('#f97316') },
        uIntensity: { value: 2.0 },
        uTime: { value: 0 },
      },
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.photonRing = new THREE.Mesh(ringGeo, this.photonMat);
    this.photonRing.rotation.x = Math.PI / 2.3;
    this.group.add(this.photonRing);

    // 3. Keplerian Accretion Disk Particles
    this.particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(this.particleCount * 3);
    const colors = new Float32Array(this.particleCount * 3);

    this.pRadii = new Float32Array(this.particleCount);
    this.pAngles = new Float32Array(this.particleCount);
    this.pSpeeds = new Float32Array(this.particleCount);
    this.pHeights = new Float32Array(this.particleCount);

    for (let i = 0; i < this.particleCount; i++) {
      const r = 1.6 + Math.pow(Math.random(), 1.5) * 4.2;
      this.pRadii[i] = r;
      this.pAngles[i] = Math.random() * Math.PI * 2;
      // Keplerian: speed ~ 1 / sqrt(r)
      this.pSpeeds[i] = (1.8 / Math.sqrt(r)) * (0.8 + Math.random() * 0.4);
      this.pHeights[i] = (Math.random() - 0.5) * 0.15 * (r / 2.0);

      positions[i * 3] = Math.cos(this.pAngles[i]) * r;
      positions[i * 3 + 1] = this.pHeights[i];
      positions[i * 3 + 2] = Math.sin(this.pAngles[i]) * r;

      // Hot inner edge (white/orange), cooler outer edge (red/violet)
      const t = (r - 1.6) / 4.2;
      colors[i * 3] = 1.0 - t * 0.5;
      colors[i * 3 + 1] = 0.8 - t * 0.7;
      colors[i * 3 + 2] = 0.3 + t * 0.4;
    }

    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const pMat = new THREE.PointsMaterial({
      size: 0.20,
      map: getSoftParticleTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.particles = new THREE.Points(this.particleGeo, pMat);
    this.particles.frustumCulled = false;
    this.particles.renderOrder = 2;
    this.particles.rotation.x = Math.PI / 2.3;
    this.group.add(this.particles);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.particleGeo || !this.photonMat) return;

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

    // Photon ring uniforms
    this.photonMat.uniforms.uTime.value = this.time;
    this.photonMat.uniforms.uIntensity.value =
      1.8 + beat * 3.5 * (Number.isFinite(scalePulse) ? scalePulse : 1.0) + bass * 1.8 * (Number.isFinite(deform) ? deform : 1.0) + (ctx.effects?.glow ?? 0.5) * (Number.isFinite(glow) ? glow : 0.5);
    this.photonMat.uniforms.uColor.value.set(ctx.config.accentColor);

    // Accretion disk particles rotation & audio warping
    const positions = this.particleGeo.attributes.position.array as Float32Array;
    const colors = this.particleGeo.attributes.color.array as Float32Array;
    const speedMult = (1.0 + mid * 2.2 * (Number.isFinite(pSpeed) ? pSpeed : 1.0)) * (ctx.motion?.speed ?? 1.0);
    const gravPull = bass * 0.2 * (Number.isFinite(deform) ? deform : 1.0);

    const primaryCol = new THREE.Color(ctx.config.primaryColor);
    const secondaryCol = new THREE.Color(ctx.config.secondaryColor);
    const accentCol = new THREE.Color(ctx.config.accentColor);
    const pR = primaryCol.r, pG = primaryCol.g, pB = primaryCol.b;
    const sR = secondaryCol.r, sG = secondaryCol.g, sB = secondaryCol.b;
    const aR = accentCol.r, aG = accentCol.g, aB = accentCol.b;

    for (let i = 0; i < this.particleCount; i++) {
      this.pAngles[i] += this.pSpeeds[i] * speedMult * ctx.delta;
      const angle = this.pAngles[i];
      // Keep accretion disk safely outside the 1.4 event horizon sphere
      const r = Math.max(1.52, this.pRadii[i] - gravPull * (0.6 / (this.pRadii[i] + 0.1)));

      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const y = this.pHeights[i] + Math.sin(angle * 4.0 + this.time * 3.0) * (treble * 0.12);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      // Color from inner primary to outer secondary, with accent pulse (direct float lerp - zero allocations)
      const t = Math.min(1.0, Math.max(0.0, (this.pRadii[i] - 1.6) / 4.2));
      let rCol = pR + (sR - pR) * t;
      let gCol = pG + (sG - pG) * t;
      let bCol = pB + (sB - pB) * t;
      if (beat > 0.3 && t < 0.35) {
        const beatLerp = beat * 0.7;
        rCol += (aR - rCol) * beatLerp;
        gCol += (aG - gCol) * beatLerp;
        bCol += (aB - bCol) * beatLerp;
      }
      colors[i * 3] = rCol;
      colors[i * 3 + 1] = gCol;
      colors[i * 3 + 2] = bCol;
    }
    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.color.needsUpdate = true;

    // Relativistic camera orbit & audio rotation
    this.group.rotation.y += ctx.delta * 0.1 * (1.0 + ctx.targets.rotation * 0.5);
    this.group.rotation.z = Math.sin(this.time * 0.2) * 0.12 * ctx.targets.cameraMotion;
  }

  public getCameraHint() {
    return {
      fov: 46,
      distance: 8.2,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    this.horizonMesh?.geometry.dispose();
    (this.horizonMesh?.material as THREE.Material)?.dispose();
    this.photonRing?.geometry.dispose();
    this.photonMat?.dispose();
    this.particleGeo?.dispose();
    (this.particles?.material as THREE.Material)?.dispose();
    this.group.clear();
  }
}
