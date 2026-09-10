import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';
import {
  ShaderTemplateDefinition,
  ShaderTemplateId,
  sanitizeShaderGlsl,
  getShaderTemplateById,
  DEFAULT_CUSTOM_VERTEX_SHADER,
} from '../shaders/shaderTemplates';
import { DEFAULT_SHADER_TEMPLATE_CONFIG, ShaderTemplateConfig } from '../types';

export class ShaderLibraryScene implements IVisualScene {
  public group = new THREE.Group();

  private mesh: THREE.Mesh | null = null;
  private material: THREE.ShaderMaterial | null = null;
  private geometry: THREE.BufferGeometry | null = null;
  private activeTemplateId: ShaderTemplateId = 'pulse';
  private time = 0;
  private lastCustomFrag?: string;
  private lastCustomVert?: string;
  private hasFallbackOccurred = false;
  private renderer?: THREE.WebGLRenderer;
  private compileErrorListener?: () => void;
  private customUpdateListener?: (e: Event) => void;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.renderer = renderer;
    this.buildShaderMesh('pulse');

    // Listen for WebGL shader compilation failure events to auto-fallback safely
    this.compileErrorListener = () => {
      if (!this.hasFallbackOccurred && (this.lastCustomVert || this.lastCustomFrag)) {
        console.warn('Shader compile error detected, falling back to safe template shader');
        this.hasFallbackOccurred = true;
        this.lastCustomVert = undefined;
        this.lastCustomFrag = undefined;
        this.buildShaderMesh(this.activeTemplateId);
      }
    };

    window.addEventListener('audioflow:shader-compile-error', this.compileErrorListener);

    // Listen for custom template edits/updates
    this.customUpdateListener = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.template && customEvent.detail.template.id === this.activeTemplateId) {
        this.buildShaderMesh(this.activeTemplateId);
      }
    };
    window.addEventListener('audioflow:custom-shaders-updated', this.customUpdateListener);
  }

  private buildShaderMesh(
    templateId: ShaderTemplateId,
    customVert?: string,
    customFrag?: string,
    initialConfig?: ShaderTemplateConfig
  ) {
    this.hasFallbackOccurred = false;
    // Clean up existing
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.geometry?.dispose();
      this.material?.dispose();
      this.mesh = null;
      this.geometry = null;
      this.material = null;
    }

    const tmpl = getShaderTemplateById(templateId);
    this.activeTemplateId = tmpl.id;
    this.lastCustomVert = customVert;
    this.lastCustomFrag = customFrag;

    // Geometry based on template specification
    if (tmpl.geometryType === 'sphere') {
      this.geometry = new THREE.SphereGeometry(2.2, 128, 128);
    } else if (tmpl.geometryType === 'torus') {
      this.geometry = new THREE.TorusGeometry(2.0, 0.7, 64, 128);
    } else if (tmpl.geometryType === 'cylinder') {
      this.geometry = new THREE.CylinderGeometry(2.0, 2.0, 5.0, 64, 64, true);
    } else {
      // Default high-tessellation plane for shockwaves, fluid organic blobs and flow fields
      this.geometry = new THREE.PlaneGeometry(12, 12, 160, 160);
    }

    const passThroughVert = `
      varying vec2 vUv;
      varying vec3 vPosition;
      varying float vDisplacement;

      void main() {
        vUv = uv;
        vPosition = position;
        vDisplacement = 0.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;
    const rawVert = customVert || tmpl.vertexShader || passThroughVert;
    const rawFrag = customFrag || tmpl.fragmentShader;

    // Sanitize GLSL to prevent integer/float operand errors (e.g. * 20 * -> * 20.0 *)
    let vertCode = sanitizeShaderGlsl(rawVert);
    let fragCode = sanitizeShaderGlsl(rawFrag);

    const pCol = initialConfig?.primaryColor || tmpl.defaultParams.primaryColor;
    const sCol = initialConfig?.secondaryColor || tmpl.defaultParams.secondaryColor;
    const aCol = initialConfig?.accentColor || tmpl.defaultParams.accentColor;
    const wire = initialConfig?.wireframe !== undefined ? initialConfig.wireframe : tmpl.defaultParams.wireframe;

    const createUniforms = () => ({
      uTime: { value: 0 },
      uBass: { value: 0 },
      uMid: { value: 0 },
      uTreble: { value: 0 },
      uBeat: { value: 0 },
      uEnergy: { value: 0 },
      uSpeed: { value: initialConfig?.speed ?? tmpl.defaultParams.speed },
      uIntensity: { value: initialConfig?.intensity ?? tmpl.defaultParams.intensity },
      uAudioReactivity: { value: initialConfig?.audioReactivity ?? tmpl.defaultParams.audioReactivity },
      uComplexity: { value: initialConfig?.complexity ?? tmpl.defaultParams.complexity },
      uPrimaryColor: { value: new THREE.Color(pCol) },
      uSecondaryColor: { value: new THREE.Color(sCol) },
      uAccentColor: { value: new THREE.Color(aCol) },
      uMotionIntensity: { value: 1.0 },
      uMotionDistortion: { value: 1.0 },
      uDepthParallax: { value: 1.0 },
      uCameraMovement: { value: 1.0 },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      // Tempo & Beat Synchronization Uniforms
      uTempo: { value: 120.0 },
      uBeatPhase: { value: 0.0 },
      uBarPhase: { value: 0.0 },
      uTempoTime: { value: 0.0 },
      uBeatPulse: { value: 0.0 },
    });

    let material = new THREE.ShaderMaterial({
      vertexShader: vertCode,
      fragmentShader: fragCode,
      uniforms: createUniforms(),
      side: THREE.DoubleSide,
      transparent: true,
      wireframe: wire,
    });

    if (this.renderer && (customVert || customFrag)) {
      const origConsole = console.error;
      let hasCompileError = false;
      console.error = (...args: any[]) => {
        const text = args
          .map((a) => (typeof a === 'string' ? a : a?.message || ''))
          .join(' ');
        if (
          text.includes('THREE.WebGLProgram') ||
          text.includes('Shader Error') ||
          text.includes('VALIDATE_STATUS') ||
          text.includes('not compiled')
        ) {
          hasCompileError = true;
          return;
        }
        origConsole.apply(console, args);
      };

      try {
        const testMesh = new THREE.Mesh(this.geometry, material);
        const testScene = new THREE.Scene();
        testScene.add(testMesh);
        const testCam = new THREE.PerspectiveCamera();
        this.renderer.compile(testScene, testCam);
      } catch {
        hasCompileError = true;
      } finally {
        console.error = origConsole;
      }

      if (hasCompileError) {
        material.dispose();
        vertCode = tmpl.vertexShader;
        fragCode = tmpl.fragmentShader;
        material = new THREE.ShaderMaterial({
          vertexShader: vertCode,
          fragmentShader: fragCode,
          uniforms: createUniforms(),
          side: THREE.DoubleSide,
          transparent: true,
          wireframe: wire,
        });
      }
    }

    this.material = material;

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.group.add(this.mesh);
  }

  public update(ctx: SceneRenderContext) {
    const config = ctx.config.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG;
    const targetTemplateId = config.activeTemplate || 'pulse';

    // Rebuild if template or custom shader source changed
    const customVert = config.customGlslVertex;
    const customFrag = config.customGlslFragment;

    if (
      targetTemplateId !== this.activeTemplateId ||
      customVert !== this.lastCustomVert ||
      customFrag !== this.lastCustomFrag ||
      !this.mesh ||
      !this.material
    ) {
      this.buildShaderMesh(targetTemplateId, customVert, customFrag, config);
    }

    if (!this.mesh || !this.material) return;

    // Motion settings extraction
    const motionSpeed = ctx.motion?.speed ?? 1.0;
    const motionIntensity = ctx.motion?.intensity ?? 1.0;
    const motionDistortion = ctx.motion?.distortion ?? 1.0;
    const motionDepth = ctx.motion?.depth ?? 1.0;
    const cameraMovement = ctx.motion?.cameraMovement ?? 1.0;

    // Advance time modulated by both template speed and motion simulation speed
    const effectiveSpeed = (config.speed ?? 1.0) * motionSpeed;
    this.time += ctx.delta * effectiveSpeed;

    // Audio signal extraction
    const isPlaying = ctx.isPlaying;
    const hasAudioSignal =
      (ctx.bass ?? 0) > 0.005 ||
      (ctx.mid ?? 0) > 0.005 ||
      (ctx.treble ?? 0) > 0.005 ||
      (ctx.features.bassValue ?? 0) > 0.005 ||
      (ctx.features.energyValue ?? 0) > 0.005;

    let rawBass = ctx.bass ?? ctx.features.bassValue ?? 0;
    let rawMid = ctx.mid ?? ctx.features.midValue ?? 0;
    let rawTreble = ctx.treble ?? ctx.features.trebleValue ?? 0;
    let rawBeat = ctx.beatPulse ?? ctx.features.beatPulse ?? 0;
    let rawEnergy = ctx.energy ?? ctx.features.energyValue ?? 0;

    // Gentle ambient breathing baseline only when audio is stopped or idle
    if (!isPlaying || !hasAudioSignal) {
      const t = this.time * 1.2;
      rawBeat = Math.pow(Math.max(0, Math.sin(t * 1.8)), 8.0) * 0.25;
      rawBass = Math.sin(t * 0.9) * 0.08 + 0.14;
      rawMid = Math.sin(t * 1.2 + 0.8) * 0.06 + 0.12;
      rawTreble = Math.cos(t * 1.5 + 1.4) * 0.05 + 0.10;
      rawEnergy = (rawBass + rawMid + rawTreble) / 3.0;
    }

    const audioReactivity = (config.audioReactivity ?? 1.4) * motionIntensity;
    const intensity = (config.intensity ?? 1.2) * motionIntensity;
    const complexity = config.complexity ?? 3.0;

    // Incorporate mapping engine modulation targets if present
    const targetDeform = ctx.targets?.deformation ?? 1.0;
    const targetPulse = ctx.targets?.scalePulse ?? 1.0;
    const targetGlow = ctx.targets?.glowIntensity ?? 1.0;

    // Audio Band Emphasis Focus Filtering: dramatic sculpting per selected band
    const focus = config.audioBandFocus || 'all';
    let bass = rawBass * targetDeform * motionIntensity;
    let mid = rawMid * motionIntensity;
    let treble = rawTreble * (1.0 + targetGlow * 0.35) * motionIntensity;
    let beat = rawBeat * targetPulse * motionIntensity;
    let energy = rawEnergy * motionIntensity;

    if (focus === 'bass') {
      // Deep Bass Focus: massive low-frequency displacement, suppresses highs
      bass = Math.min(3.5, bass * 2.8 + 0.2);
      mid *= 0.4;
      treble *= 0.25;
      beat *= 0.8;
    } else if (focus === 'mid') {
      // Mid Melodic Focus: harmonic swirls, kaleidoscopic twists, fluid domain currents
      mid = Math.min(3.5, mid * 2.8 + 0.25);
      bass *= 0.4;
      treble *= 0.35;
      beat *= 0.7;
    } else if (focus === 'treble') {
      // Treble Shimmer Focus: radiant light rays, electric sparks, crisp caustics
      treble = Math.min(3.5, treble * 3.0 + 0.25);
      bass *= 0.3;
      mid *= 0.4;
      beat *= 0.6;
    } else if (focus === 'beat') {
      // Beat Rhythm Focus: explosive radial shockwaves, chromatic flashes, transient punch
      beat = Math.min(3.8, beat * 3.4 + (energy > 0.2 ? 0.35 : 0.15));
      bass *= 0.6;
      mid *= 0.5;
      treble *= 0.5;
    }

    // Apply uniforms
    const u = this.material.uniforms;
    u.uTime.value = this.time;
    u.uBass.value = bass;
    u.uMid.value = mid;
    u.uTreble.value = treble;
    u.uBeat.value = beat;
    u.uEnergy.value = energy;
    u.uSpeed.value = effectiveSpeed;
    u.uIntensity.value = intensity;
    u.uAudioReactivity.value = audioReactivity;
    u.uComplexity.value = complexity;

    // Tempo & Beat Synchronization uniforms
    const bpm = ctx.bpm ?? ctx.features?.bpm ?? 120.0;
    const beatPhase = ctx.beatPhase ?? ctx.features?.beatPhase ?? 0.0;
    const barPhase = ctx.barPhase ?? ctx.features?.barPhase ?? 0.0;
    const tempoTime = ctx.tempoTime ?? ctx.features?.tempoTime ?? (this.time * (bpm / 60.0));
    const tempoPulse = ctx.tempoPulse ?? ctx.features?.tempoPulse ?? Math.exp(-beatPhase * 6.5);

    if (u.uTempo) u.uTempo.value = bpm;
    if (u.uBeatPhase) u.uBeatPhase.value = beatPhase;
    if (u.uBarPhase) u.uBarPhase.value = barPhase;
    if (u.uTempoTime) u.uTempoTime.value = tempoTime;
    if (u.uBeatPulse) u.uBeatPulse.value = tempoPulse;
    if (u.uMotionIntensity) u.uMotionIntensity.value = motionIntensity;
    if (u.uMotionDistortion) u.uMotionDistortion.value = motionDistortion;
    if (u.uDepthParallax) u.uDepthParallax.value = motionDepth;
    if (u.uCameraMovement) u.uCameraMovement.value = cameraMovement;
    if (u.uResolution) {
      if (this.renderer) {
        this.renderer.getSize(u.uResolution.value);
      } else {
        u.uResolution.value.set(window.innerWidth, window.innerHeight);
      }
    }

    // Color Palette: Prioritize template-specific config colors over global scene colors
    const primaryCol = config.primaryColor || ctx.config.primaryColor;
    if (primaryCol) {
      try {
        u.uPrimaryColor.value.set(primaryCol);
      } catch {}
    }
    const secondaryCol = config.secondaryColor || ctx.config.secondaryColor;
    if (secondaryCol) {
      try {
        u.uSecondaryColor.value.set(secondaryCol);
      } catch {}
    }
    const accentCol = config.accentColor || ctx.config.accentColor;
    if (accentCol) {
      try {
        u.uAccentColor.value.set(accentCol);
      } catch {}
    }

    this.material.wireframe = config.wireframe !== undefined ? !!config.wireframe : !!ctx.config.wireframe;

    // 3D mesh rotation and camera reaction
    const camReaction = cameraMovement * (ctx.targets.cameraMotion ?? 1.0);
    const depthParallax = motionDepth;

    // Focus-specific physical scale modulation
    const focusBassScale = focus === 'bass' ? bass * 0.18 : 0;
    const focusBeatScale = focus === 'beat' ? beat * 0.26 : 0;

    if (this.mesh.geometry instanceof THREE.SphereGeometry || this.mesh.geometry instanceof THREE.TorusGeometry) {
      this.mesh.rotation.y += ctx.delta * 0.35 * effectiveSpeed * (0.8 + ctx.targets.rotation * 0.4);
      this.mesh.rotation.x += ctx.delta * 0.18 * effectiveSpeed;
      // Parallax translation & scale
      this.mesh.position.x = Math.sin(this.time * 0.5) * 0.2 * camReaction;
      this.mesh.position.y = Math.cos(this.time * 0.4) * 0.2 * camReaction;
      this.mesh.position.z = (depthParallax - 1.0) * 0.9;
      const baseScale = 1.0 + (beat * 0.15 * motionDistortion) + focusBassScale + focusBeatScale;
      this.mesh.scale.set(baseScale, baseScale, baseScale);
    } else {
      // Planar layouts: tilt, depth parallax and responsive motion sway
      const isMandala = config.activeTemplate === 'crystal-mandala' || config.activeTemplate?.includes('crystal');
      if (isMandala) {
        // 3D Sacred Crystal Mandala: dynamic 3D camera sway, depth extrusion, and audio-reactive tilt
        this.mesh.rotation.x = -Math.PI * 0.04 * camReaction + Math.sin(this.time * 0.35) * 0.08 * camReaction;
        this.mesh.rotation.y = Math.sin(this.time * 0.28) * 0.14 * camReaction;
        this.mesh.rotation.z = Math.sin(this.time * 0.18) * 0.05 * (1.0 + ctx.targets.rotation * 0.4);
        this.mesh.position.z = (depthParallax - 1.0) * 1.5;
        this.mesh.position.x = Math.sin(this.time * 0.45) * 0.12 * camReaction;
        this.mesh.position.y = Math.cos(this.time * 0.35) * 0.10 * camReaction;
      } else {
        this.mesh.rotation.x = -Math.PI * 0.05 * camReaction;
        this.mesh.rotation.y = Math.sin(this.time * 0.3) * 0.08 * camReaction;
        this.mesh.rotation.z = Math.sin(this.time * 0.2) * 0.04 * (1.0 + ctx.targets.rotation * 0.5);
        this.mesh.position.z = (depthParallax - 1.0) * 1.4;
        this.mesh.position.x = Math.sin(this.time * 0.6) * 0.18 * camReaction;
        this.mesh.position.y = Math.cos(this.time * 0.5) * 0.14 * camReaction;
      }
      const baseScale = 1.0 + (beat * 0.20 + bass * 0.12) * motionDistortion + focusBassScale + focusBeatScale;
      this.mesh.scale.set(baseScale, baseScale, baseScale);
    }
  }

  public getCameraHint() {
    return {
      fov: 48,
      distance: 6.2,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    if (this.compileErrorListener) {
      window.removeEventListener('audioflow:shader-compile-error', this.compileErrorListener);
      this.compileErrorListener = undefined;
    }
    if (this.customUpdateListener) {
      window.removeEventListener('audioflow:custom-shaders-updated', this.customUpdateListener);
      this.customUpdateListener = undefined;
    }
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.geometry?.dispose();
      this.material?.dispose();
      this.mesh = null;
      this.geometry = null;
      this.material = null;
    }
    this.group.clear();
  }
}
