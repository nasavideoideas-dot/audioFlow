import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CinemaEffectsShader } from './CinemaEffectsShader';
import { IVisualScene, SceneRenderContext } from '../scenes/BaseScene';
import { createVisualScene } from '../scenes/sceneRegistry';
import { AudioFeatures, DEFAULT_LIGHTING_CONFIG, EffectsConfig, MotionConfig, SceneConfig, WorldId } from '../types';
import { EvaluatedTargets } from '../mappings/MappingEngine';

export class SceneManager {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private activeWorldId: WorldId | null = null;
  private activeScene: IVisualScene | null = null;

  // Postprocessing Composer and Passes
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloomPass: UnrealBloomPass;
  private cinemaPass: ShaderPass;
  private outputPass: OutputPass;

  // Camera Orbit state
  private orbitAngle = 0;
  private targetCameraPos = new THREE.Vector3(0, 0, 7);
  private cameraLookTarget = new THREE.Vector3(0, 0, 0);

  // Manual mouse orbit interaction
  private isMouseDown = false;
  private mousePrevX = 0;
  private mousePrevY = 0;
  private manualOrbitX = 0;
  private manualOrbitY = 0;

  // Export resolution lock state
  private isExporting = false;

  // Studio Three-Point Lighting Rig
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private backRimLight: THREE.DirectionalLight;
  private rimKickerLight: THREE.PointLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // required for video recording / canvas capture
    });

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setClearColor(0x050608, 1.0);

    // Safely intercept and dispatch shader compilation errors so custom shaders gracefully recover
    this.renderer.debug.onShaderError = (gl, program, glVertexShader, glFragmentShader) => {
      const vLog = glVertexShader ? gl.getShaderInfoLog(glVertexShader) : '';
      const fLog = glFragmentShader ? gl.getShaderInfoLog(glFragmentShader) : '';
      const pLog = program ? gl.getProgramInfoLog(program) : '';
      const rawMsg = vLog || fLog || pLog || 'Shader compilation error';
      console.warn('Three.js Shader compilation error caught by SceneManager:', rawMsg);
      window.dispatchEvent(
        new CustomEvent('audioflow:shader-compile-error', {
          detail: {
            vLog,
            fLog,
            pLog,
            message: rawMsg,
          },
        })
      );
    };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050608);
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    this.camera.position.set(0, 0, 7);

    // Setup EffectComposer and Postprocessing Passes
    this.composer = new EffectComposer(this.renderer);

    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    const initW = window.innerWidth || 1920;
    const initH = window.innerHeight || 1080;

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(initW, initH),
      1.25, // strength
      0.45, // radius
      0.15  // threshold
    );
    this.composer.addPass(this.bloomPass);

    this.cinemaPass = new ShaderPass(CinemaEffectsShader);
    this.composer.addPass(this.cinemaPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // 1. Key Light: High-intensity primary light at 45° elevation & angle
    this.keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
    this.keyLight.position.set(6, 8, 7);
    this.keyLight.castShadow = false;
    this.scene.add(this.keyLight);

    // 2. Fill Light: Positioned opposite key light, lifts harsh shadows
    this.fillLight = new THREE.DirectionalLight(0xbfdbfe, 1.8);
    this.fillLight.position.set(-7, 3, 5);
    this.scene.add(this.fillLight);

    // 3. Back / Rim Light: Positioned behind/above subject shining forward to sculpt edges & silhouettes
    this.backRimLight = new THREE.DirectionalLight(0xe0e7ff, 2.5);
    this.backRimLight.position.set(2, 7, -8);
    this.scene.add(this.backRimLight);

    // 4. Secondary Low-Rim Kicker Point Light: Eliminates dark dead-spots on bottom rear
    this.rimKickerLight = new THREE.PointLight(0xffffff, 1.5, 30);
    this.rimKickerLight.position.set(-4, -2, -6);
    this.scene.add(this.rimKickerLight);

    // 5. Hemisphere Light: Natural sky/ground gradient ensuring baseline visibility
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x1e293b, 0.85);
    this.hemiLight.position.set(0, 20, 0);
    this.scene.add(this.hemiLight);

    // 6. Ambient Base Fill
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(this.ambientLight);

    this.setupInteractions();
  }

  private setupInteractions() {
    this.canvas.addEventListener('mousedown', (e) => {
      this.isMouseDown = true;
      this.mousePrevX = e.clientX;
      this.mousePrevY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.isMouseDown = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isMouseDown) return;
      const dx = e.clientX - this.mousePrevX;
      const dy = e.clientY - this.mousePrevY;
      this.mousePrevX = e.clientX;
      this.mousePrevY = e.clientY;

      this.manualOrbitX += dx * 0.005;
      this.manualOrbitY = Math.max(-Math.PI * 0.4, Math.min(Math.PI * 0.4, this.manualOrbitY + dy * 0.005));
    });
  }

  public setWorld(worldId: WorldId): void {
    if (this.activeWorldId === worldId && this.activeScene) return;

    if (this.activeScene) {
      this.scene.remove(this.activeScene.group);
      this.activeScene.dispose();
      this.activeScene = null;
    }

    this.activeWorldId = worldId;
    this.activeScene = createVisualScene(worldId);
    this.activeScene.init(this.renderer, this.scene);
    this.scene.add(this.activeScene.group);

    // Apply camera hints if available
    if (this.activeScene.getCameraHint) {
      const hint = this.activeScene.getCameraHint();
      if (hint.fov) this.camera.fov = hint.fov;
      if (hint.target) this.cameraLookTarget.copy(hint.target);
      this.camera.updateProjectionMatrix();
    }
  }

  public setExportResolution(width: number, height: number): void {
    this.isExporting = true;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // Use pixel ratio 1 so width and height correspond exactly to the buffer pixel resolution
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(1);
    this.composer.setSize(width, height);
    this.cinemaPass.uniforms.uResolution.value.set(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  public resetPreviewResolution(width: number, height: number): void {
    this.isExporting = false;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(pixelRatio);
    this.composer.setPixelRatio(pixelRatio);
    this.resize(width, height);
  }

  public resize(width: number, height: number): void {
    if (this.isExporting) return; // Ignore resize events during video export to maintain resolution
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.cinemaPass.uniforms.uResolution.value.set(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  public render(
    features: AudioFeatures,
    targets: EvaluatedTargets,
    delta: number,
    elapsedTime: number,
    sceneConfig: SceneConfig,
    motionConfig: MotionConfig,
    effectsConfig: EffectsConfig
  ): void {
    if (!this.activeScene || this.activeWorldId !== sceneConfig.worldId) {
      this.setWorld(sceneConfig.worldId);
    }

    // Camera field of view
    if (this.camera.fov !== sceneConfig.cameraFov) {
      this.camera.fov = sceneConfig.cameraFov;
      this.camera.updateProjectionMatrix();
    }

    // Camera Auto-Orbit & Audio Motion
    const orbitSpeed = sceneConfig.cameraOrbitSpeed * (motionConfig.speed ?? 1.0);
    const camMovement = (motionConfig.cameraMovement ?? 1.0) * (motionConfig.intensity ?? 1.0);
    const depthParallax = (motionConfig.depth ?? 1.0);

    if (sceneConfig.cameraAutoOrbit) {
      this.orbitAngle += delta * orbitSpeed * (0.8 + targets.cameraMotion * camMovement * 0.4);
    }

    const dist = (sceneConfig.cameraDistance * depthParallax) + (features.beatPulse * 0.35 * targets.cameraMotion * camMovement);
    const totalAngleX = this.orbitAngle + this.manualOrbitX;
    const totalAngleY = this.manualOrbitY;

    this.targetCameraPos.set(
      Math.sin(totalAngleX) * Math.cos(totalAngleY) * dist,
      Math.sin(totalAngleY) * dist + (Math.sin(elapsedTime * 0.8 * (motionConfig.speed ?? 1.0)) * 0.25 * targets.cameraMotion * camMovement),
      Math.cos(totalAngleX) * Math.cos(totalAngleY) * dist
    );

    // Smooth camera damping
    this.camera.position.lerp(this.targetCameraPos, 0.1);
    this.camera.lookAt(this.cameraLookTarget);

    // Render active scene
    if (this.activeScene) {
      const ctx: SceneRenderContext = {
        features,
        targets,
        delta,
        elapsedTime,
        config: sceneConfig,
        motion: motionConfig,
        effects: effectsConfig,
        camera: this.camera,
        frequencyData: features.spectrum,
        beatPulse: features.beatPulse,
        energy: features.energyValue,
        bass: features.bassValue,
        mid: features.midValue,
        treble: features.trebleValue,
        waveform: features.waveform,
        currentTime: features.currentTime,
        isPlaying: features.isPlaying,
      };
      this.activeScene.update(ctx);
    }

    // Dynamic Three-Point Studio Lighting Rig Update
    const lighting = sceneConfig.lighting ?? DEFAULT_LIGHTING_CONFIG;
    const isLit = !!lighting.enabled;

    if (isLit) {
      const master = lighting.masterIntensity ?? 1.4;
      const pulse = lighting.audioReactive ? (features.beatPulse * 0.7 + features.energyValue * 0.3) : 0;

      this.keyLight.intensity = ((lighting.keyIntensity ?? 3.2) * master) + (pulse * 1.2);
      this.fillLight.intensity = ((lighting.fillIntensity ?? 2.0) * master) + (pulse * 0.6);
      this.backRimLight.intensity = ((lighting.rimIntensity ?? 3.0) * master) + (pulse * 1.4);
      this.rimKickerLight.intensity = (((lighting.rimIntensity ?? 3.0) * 0.75) * master) + (pulse * 0.8);
      this.hemiLight.intensity = ((lighting.ambientIntensity ?? 0.85) * master) + (pulse * 0.3);
      this.ambientLight.intensity = (lighting.ambientIntensity ?? 0.85) * 0.6 * master;

      if (lighting.keyColor) this.keyLight.color.set(lighting.keyColor);
      if (lighting.fillColor) this.fillLight.color.set(lighting.fillColor);
      if (lighting.rimColor) {
        this.backRimLight.color.set(lighting.rimColor);
        this.rimKickerLight.color.set(lighting.rimColor);
      }

      // Background atmospheric tint based on lighting mood
      if (lighting.keyColor) {
        const tint = new THREE.Color(lighting.keyColor);
        this.scene.background = new THREE.Color(0x050608).lerp(tint, Math.min(0.12, 0.035 * master));
      }
    } else {
      // Disabled: Lights completely dark!
      this.keyLight.intensity = 0.0;
      this.fillLight.intensity = 0.0;
      this.backRimLight.intensity = 0.0;
      this.rimKickerLight.intensity = 0.0;
      this.hemiLight.intensity = 0.04;
      this.ambientLight.intensity = 0.01;
      this.scene.background = new THREE.Color(0x020204);
    }

    // ==========================================
    // Real-Time Visual Effects Processing
    // ==========================================

    // 1. Atmospheric Mist (3D volumetric depth fog in scene)
    if (effectsConfig.mist > 0.01) {
      const fogDensity = effectsConfig.mist * 0.038;
      if (!this.scene.fog || !(this.scene.fog instanceof THREE.FogExp2)) {
        this.scene.fog = new THREE.FogExp2(0x050608, fogDensity);
      } else {
        this.scene.fog.density = fogDensity;
      }
    } else {
      this.scene.fog = null;
    }

    // 2. Glow / Bloom Radiance
    const bloomActive = effectsConfig.bloom !== false && effectsConfig.glow > 0.01;
    this.bloomPass.enabled = bloomActive;
    if (bloomActive) {
      const pulse = features.beatPulse * 0.4 * targets.glowIntensity;
      this.bloomPass.strength = Math.max(0, effectsConfig.glow * (0.85 + pulse));
      this.bloomPass.radius = 0.42 + Math.min(effectsConfig.glow, 2.5) * 0.12;
      this.bloomPass.threshold = Math.max(0.06, 0.22 - effectsConfig.glow * 0.06);
    }

    // 3. Cinematic Pass: Chromatic Aberration, Vignette, Film Grain, Screen Mist
    this.cinemaPass.uniforms.uChromaticAberration.value = effectsConfig.chromaticAberration;
    this.cinemaPass.uniforms.uVignette.value = effectsConfig.vignette;
    this.cinemaPass.uniforms.uFilmGrain.value = effectsConfig.filmGrain;
    this.cinemaPass.uniforms.uMist.value = effectsConfig.mist;
    this.cinemaPass.uniforms.uTime.value = elapsedTime;
    this.cinemaPass.uniforms.uBeatPulse.value = features.beatPulse;

    // Tone mapping and exposure modulation directly linked to light master brightness
    const baseExposure = isLit ? (0.7 + (lighting.masterIntensity ?? 1.4) * 0.28) : 0.6;
    this.renderer.toneMappingExposure = baseExposure + effectsConfig.glow * 0.22 + features.beatPulse * 0.12;

    // Render through full-screen post-processing pipeline
    this.composer.render(delta);
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  public dispose(): void {
    if (this.activeScene) {
      this.scene.remove(this.activeScene.group);
      this.activeScene.dispose();
      this.activeScene = null;
    }
    this.composer.dispose();
    this.renderer.dispose();
  }
}
