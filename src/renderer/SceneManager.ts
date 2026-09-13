import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CinemaEffectsShader } from './CinemaEffectsShader';
import { IVisualScene, SceneRenderContext } from '../scenes/BaseScene';
import { createVisualScene } from '../scenes/sceneRegistry';
import {
  AudioFeatures,
  DEFAULT_LIGHTING_CONFIG,
  DEFAULT_CAMERA_DIRECTOR_CONFIG,
  DEFAULT_ENVIRONMENT_CONFIG,
  EffectsConfig,
  MotionConfig,
  SceneConfig,
  WorldId,
} from '../types';
import { EvaluatedTargets } from '../mappings/MappingEngine';

// Ensure gl.getShaderPrecisionFormat never returns null to prevent Three.js crash
// (Three.js WebGLCapabilities assumes getShaderPrecisionFormat always returns an object with .precision)
function patchShaderPrecisionFormat() {
  if (typeof window === 'undefined') return;
  const patch = (proto: any) => {
    if (!proto || !proto.getShaderPrecisionFormat) return;
    const orig = proto.getShaderPrecisionFormat;
    proto.getShaderPrecisionFormat = function(shaderType: number, precisionType: number) {
      try {
        const res = orig.call(this, shaderType, precisionType);
        if (res && typeof res.precision === 'number') {
          return res;
        }
      } catch {}
      return { rangeMin: 1, rangeMax: 1, precision: 23 };
    };
  };

  try {
    if (typeof WebGLRenderingContext !== 'undefined') {
      patch(WebGLRenderingContext.prototype);
    }
    if (typeof WebGL2RenderingContext !== 'undefined') {
      patch(WebGL2RenderingContext.prototype);
    }
  } catch {}
}
patchShaderPrecisionFormat();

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
  private snapCameraNextFrame = false;

  // Cinematic Camera Director Mode State
  private directorShotIndex = 0;
  private directorLastCutTime = 0;
  private directorCurrentAngleX = 0;
  private directorCurrentAngleY = 0.2;
  private directorZoomMultiplier = 1.0;
  private directorRollAngle = 0;
  private directorTargetRoll = 0;
  private directorBeatCount = 0;
  private directorPrevBeat = false;

  // Environment & Skybox State
  private currentEnvPreset: string | null = null;
  private proceduralSkyboxTexture: THREE.CanvasTexture | null = null;
  private customSkyboxTexture: THREE.Texture | null = null;
  private customSkyboxUrl: string | null = null;
  private customVideoElement: HTMLVideoElement | null = null;
  private customVideoTexture: THREE.VideoTexture | null = null;
  private customVideoUrl: string | null = null;
  private envRotationAngle = 0;

  // Manual mouse orbit interaction
  private isMouseDown = false;
  private mousePrevX = 0;
  private mousePrevY = 0;
  private manualOrbitX = 0;
  private manualOrbitY = 0;
  public lastCameraDistance = 7.5;
  public sceneHintDistance?: number;
  public sceneHintElevation = 0.32;
  public sceneHintFov?: number;
  public onCameraDistanceChange?: (dist: number) => void;
  public onSceneHintLoaded?: (hint: { fov: number; distance: number; elevation?: number }) => void;

  // Export resolution lock state
  private isExporting = false;

  // Studio Three-Point Lighting Rig
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private backRimLight: THREE.DirectionalLight;
  private rimKickerLight: THREE.PointLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;

  // WebGL Context Loss & Recovery
  public isContextLost = false;
  private handleContextLost: ((e: Event) => void) | null = null;
  private handleContextRestored: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    // Attach webglcontextlost listener to canvas BEFORE creating renderer so preventDefault()
    // can be called immediately if the browser encounters context loss, preventing the browser
    // from permanently blocking WebGL on the domain
    this.handleContextLost = (event: Event) => {
      event.preventDefault(); // Required by WebGL spec to prevent the browser from blocking future context creation
      console.warn('AudioFlow: WebGL context lost. Default prevented to allow recovery.');
      this.isContextLost = true;
      window.dispatchEvent(new CustomEvent('audioflow:webgl-context-lost'));
    };

    this.handleContextRestored = () => {
      console.info('AudioFlow: WebGL context restored.');
      this.isContextLost = false;
      try {
        this.composer.reset();
      } catch {}
      window.dispatchEvent(new CustomEvent('audioflow:webgl-context-restored'));
    };

    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    // Initialize renderer with fallback profiles
    try {
      this.renderer = this.createRenderer(canvas);
    } catch (initErr) {
      // Clean up event listeners if creation completely fails
      if (this.handleContextLost) {
        this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
        this.handleContextLost = null;
      }
      if (this.handleContextRestored) {
        this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
        this.handleContextRestored = null;
      }
      throw initErr;
    }

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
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

    const initW = Math.max(320, Math.min(window.innerWidth || 1920, 1920));
    const initH = Math.max(240, Math.min(window.innerHeight || 1080, 1080));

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

  private createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
    // If the canvas element has an existing lost context from a prior React lifecycle,
    // attempt to restore it via WEBGL_lose_context before Three.js probes gl.VERSION
    try {
      const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null;
      if (gl && gl.isContextLost && gl.isContextLost()) {
        const loseExt = gl.getExtension('WEBGL_lose_context');
        if (loseExt && typeof loseExt.restoreContext === 'function') {
          loseExt.restoreContext();
        }
      }
    } catch {}

    // Attempt 1: Standard high-fidelity profile with default power preference
    // (avoids GPU switching context drops on dual-GPU laptops / VMs)
    try {
      return new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'default',
        preserveDrawingBuffer: true, // required for video recording / canvas capture
      });
    } catch (e1) {
      console.warn('Standard WebGL context creation failed, retrying with high-performance profile:', e1);
    }

    // Attempt 2: High-performance profile fallback
    try {
      return new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch (e2) {
      console.warn('High-performance WebGL context creation failed, retrying with conservative profile:', e2);
    }

    // Attempt 3: Conservative profile without antialiasing
    try {
      return new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: true,
        powerPreference: 'default',
        preserveDrawingBuffer: true,
      });
    } catch (e3) {
      console.warn('Conservative WebGL context creation failed, retrying with minimal fallback profile:', e3);
    }

    // Attempt 4: Minimal fallback (lowest memory footprint)
    try {
      return new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: false,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false,
        failIfMajorPerformanceCaveat: false,
      });
    } catch (e4) {
      console.error('All WebGL context creation attempts failed:', e4);
      throw new Error('WebGL graphics could not be initialized on this browser. Please verify hardware acceleration or refresh.');
    }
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

    // Interactive mouse wheel zoom: scrolling down zooms out, scrolling up zooms in
    this.canvas.addEventListener('wheel', (e: WheelEvent) => {
      e.preventDefault();
      const zoomStep = e.deltaY * 0.015;
      const current = this.lastCameraDistance || 7.5;
      const nextDist = Math.max(2.0, Math.min(35.0, current + zoomStep));
      this.lastCameraDistance = nextDist;
      if (this.onCameraDistanceChange) {
        this.onCameraDistanceChange(parseFloat(nextDist.toFixed(1)));
      }
    }, { passive: false });

    // Touch interaction (single finger orbit, two finger pinch zoom)
    let initialPinchDist = 0;
    let initialPinchCameraDist = 7.5;

    this.canvas.addEventListener('touchstart', (e: TouchEvent) => {
      if (e.touches.length === 1) {
        this.isMouseDown = true;
        this.mousePrevX = e.touches[0].clientX;
        this.mousePrevY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        this.isMouseDown = false;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        initialPinchDist = Math.hypot(dx, dy);
        initialPinchCameraDist = this.lastCameraDistance || 7.5;
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e: TouchEvent) => {
      if (e.touches.length === 1 && this.isMouseDown) {
        const dx = e.touches[0].clientX - this.mousePrevX;
        const dy = e.touches[0].clientY - this.mousePrevY;
        this.mousePrevX = e.touches[0].clientX;
        this.mousePrevY = e.touches[0].clientY;

        this.manualOrbitX += dx * 0.005;
        this.manualOrbitY = Math.max(-Math.PI * 0.4, Math.min(Math.PI * 0.4, this.manualOrbitY + dy * 0.005));
      } else if (e.touches.length === 2 && initialPinchDist > 0) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const currentPinchDist = Math.hypot(dx, dy);
        const scale = initialPinchDist / Math.max(1, currentPinchDist);
        const nextDist = Math.max(2.0, Math.min(35.0, initialPinchCameraDist * scale));
        this.lastCameraDistance = nextDist;
        if (this.onCameraDistanceChange) {
          this.onCameraDistanceChange(parseFloat(nextDist.toFixed(1)));
        }
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      this.isMouseDown = false;
      initialPinchDist = 0;
    });

    // Double click to reset orientation and zoom
    this.canvas.addEventListener('dblclick', () => {
      this.resetCameraInteraction();
    });
  }

  public resetCameraInteraction(defaultDistance?: number) {
    this.manualOrbitX = 0;
    this.manualOrbitY = 0;
    const targetDist = defaultDistance ?? this.sceneHintDistance ?? 7.5;
    this.lastCameraDistance = targetDist;
    if (this.onCameraDistanceChange) {
      this.onCameraDistanceChange(parseFloat(targetDist.toFixed(1)));
    }
  }

  private createProceduralSkybox(preset: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    if (!ctx) return new THREE.CanvasTexture(canvas);

    if (preset === 'deep-space') {
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, '#03050a');
      grad.addColorStop(0.5, '#070b16');
      grad.addColorStop(1, '#020306');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < 6; i++) {
        const cx = (i / 6) * canvas.width + Math.random() * 200;
        const cy = 250 + Math.random() * 500;
        const rad = 250 + Math.random() * 300;
        const nGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, rad);
        const col = i % 2 === 0 ? 'rgba(56, 189, 248, 0.09)' : 'rgba(168, 85, 247, 0.08)';
        nGrad.addColorStop(0, col);
        nGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = nGrad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 1000; i++) {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const size = Math.random() * 1.8 + 0.3;
        ctx.globalAlpha = 0.2 + Math.random() * 0.8;
        ctx.fillRect(x, y, size, size);
      }
      ctx.globalAlpha = 1.0;
    } else if (preset === 'cyber-grid') {
      ctx.fillStyle = '#060714';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const hGrad = ctx.createLinearGradient(0, 400, 0, 700);
      hGrad.addColorStop(0, 'rgba(236, 72, 153, 0.28)');
      hGrad.addColorStop(0.5, 'rgba(99, 102, 241, 0.22)');
      hGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 350, canvas.width, 350);

      ctx.fillStyle = '#38bdf8';
      for (let i = 0; i < 450; i++) {
        ctx.globalAlpha = Math.random() * 0.7 + 0.3;
        ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 2, 2);
      }
      ctx.globalAlpha = 1.0;
    } else if (preset === 'sunset-nebula') {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#1a0b2e');
      grad.addColorStop(0.4, '#2d124d');
      grad.addColorStop(0.7, '#4c1d95');
      grad.addColorStop(1, '#0f051d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const wGrad = ctx.createRadialGradient(canvas.width * 0.5, canvas.height * 0.5, 50, canvas.width * 0.5, canvas.height * 0.5, 600);
      wGrad.addColorStop(0, 'rgba(244, 63, 94, 0.16)');
      wGrad.addColorStop(0.7, 'rgba(249, 115, 22, 0.09)');
      wGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = wGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else if (preset === 'aurora-borealis') {
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < 4; i++) {
        const aGrad = ctx.createLinearGradient(0, 200 + i * 80, 0, 500 + i * 80);
        aGrad.addColorStop(0, 'rgba(16, 185, 129, 0.2)');
        aGrad.addColorStop(0.5, 'rgba(6, 182, 212, 0.15)');
        aGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aGrad;
        ctx.fillRect(0, 150 + i * 80, canvas.width, 350);
      }
    } else {
      ctx.fillStyle = '#050608';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }

  public setCustomSkybox(url: string): void {
    if (this.customSkyboxUrl === url && this.customSkyboxTexture) return;
    this.customSkyboxUrl = url;
    const loader = new THREE.TextureLoader();
    loader.load(url, (texture) => {
      texture.mapping = THREE.EquirectangularReflectionMapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
      this.customSkyboxTexture = texture;
      this.scene.background = texture;
      this.scene.environment = texture;
    });
  }

  public setCustomVideoBackdrop(url: string): void {
    if (this.customVideoUrl === url && this.customVideoTexture) return;
    this.customVideoUrl = url;
    if (this.customVideoElement) {
      this.customVideoElement.pause();
      this.customVideoElement.remove();
    }
    const video = document.createElement('video');
    video.src = url;
    video.crossOrigin = 'anonymous';
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.play().catch(() => {});
    this.customVideoElement = video;
    this.customVideoTexture = new THREE.VideoTexture(video);
    this.customVideoTexture.mapping = THREE.EquirectangularReflectionMapping;
    this.customVideoTexture.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = this.customVideoTexture;
  }

  public setWorld(worldId: WorldId): void {
    if (this.isContextLost) return;
    if (this.activeWorldId === worldId && this.activeScene) return;

    if (this.activeScene) {
      try {
        this.scene.remove(this.activeScene.group);
        this.activeScene.dispose();
      } catch (e) {
        console.warn('Scene disposal warning:', e);
      }
      this.activeScene = null;
    }

    this.activeWorldId = worldId;
    this.activeScene = createVisualScene(worldId);

    // Reset camera target and orientation to standard origin
    this.cameraLookTarget.set(0, 0, 0);
    this.camera.rotation.set(0, 0, 0);

    try {
      this.activeScene.init(this.renderer, this.scene);
      this.scene.add(this.activeScene.group);
    } catch (err) {
      console.error('Failed to initialize visual scene:', err);
    }

    // Apply camera hints if available
    if (this.activeScene?.getCameraHint) {
      const hint = this.activeScene.getCameraHint();
      if (hint.fov) {
        this.sceneHintFov = hint.fov;
        this.camera.fov = hint.fov;
      }
      if (hint.distance) {
        this.sceneHintDistance = hint.distance;
        this.lastCameraDistance = hint.distance;
      }
      if (hint.elevation !== undefined) {
        this.sceneHintElevation = hint.elevation;
      } else {
        this.sceneHintElevation = 0.28;
      }
      if (hint.target) this.cameraLookTarget.copy(hint.target);
      this.camera.updateProjectionMatrix();

      if (this.onSceneHintLoaded) {
        this.onSceneHintLoaded({
          fov: hint.fov ?? 48,
          distance: hint.distance ?? 7.5,
          elevation: hint.elevation ?? this.sceneHintElevation,
        });
      }
    }
  }

  public resetExportState(): void {
    this.directorShotIndex = 0;
    this.directorLastCutTime = -10.0;
    this.directorCurrentAngleX = 0;
    this.directorCurrentAngleY = 0.2;
    this.directorZoomMultiplier = 1.0;
    this.directorRollAngle = 0;
    this.directorTargetRoll = 0;
    this.directorBeatCount = 0;
    this.directorPrevBeat = false;
    this.orbitAngle = 0;
    this.snapCameraNextFrame = true;
    this.camera.rotation.set(0, 0, 0);
  }

  public setExportResolution(width: number, height: number): void {
    if (this.isContextLost || !this.renderer || !this.composer) return;
    this.isExporting = true;
    this.resetExportState();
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
    if (this.isContextLost || !this.renderer || !this.composer) return;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(pixelRatio);
    this.composer.setPixelRatio(pixelRatio);
    this.resize(width, height);
  }

  public resize(width: number, height: number): void {
    if (this.isExporting || this.isContextLost || !this.renderer || !this.composer) return;
    if (width <= 0 || height <= 0) return;
    const clampedW = Math.max(32, Math.min(width, 3840));
    const clampedH = Math.max(32, Math.min(height, 2160));
    this.camera.aspect = clampedW / clampedH;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(clampedW, clampedH, false);
    this.composer.setSize(clampedW, clampedH);
    this.cinemaPass.uniforms.uResolution.value.set(clampedW, clampedH);
    this.bloomPass.resolution.set(clampedW, clampedH);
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
    if (this.isContextLost || !this.renderer || !this.composer) return;

    if (!this.activeScene || this.activeWorldId !== sceneConfig.worldId) {
      this.setWorld(sceneConfig.worldId);
      if (!this.activeScene) return;
    }

    // Smart Framing / Aspect Ratio Compensation
    // Standard baseline is 16:9 widescreen (aspect ~ 1.7778).
    const baselineAspect = 16 / 9; // ~1.7778
    const currentAspect = Math.max(0.2, this.camera.aspect || baselineAspect);
    const aspectCompensation = currentAspect < baselineAspect
      ? Math.max(1.0, Math.min(1.35, Math.sqrt(baselineAspect / currentAspect)))
      : 1.0;

    const effectiveBaseDist = (typeof sceneConfig.cameraDistance === 'number' && !isNaN(sceneConfig.cameraDistance) && sceneConfig.cameraDistance > 0)
      ? sceneConfig.cameraDistance
      : (this.sceneHintDistance ?? 7.5);
    this.lastCameraDistance = effectiveBaseDist;

    const effectiveFov = (typeof sceneConfig.cameraFov === 'number' && !isNaN(sceneConfig.cameraFov) && sceneConfig.cameraFov > 0)
      ? sceneConfig.cameraFov
      : (this.sceneHintFov ?? 48);

    // Camera field of view
    if (this.camera.fov !== effectiveFov && (!sceneConfig.cameraDirector || !sceneConfig.cameraDirector.enabled)) {
      this.camera.fov = effectiveFov;
      this.camera.updateProjectionMatrix();
    }

    const orbitSpeed = sceneConfig.cameraOrbitSpeed * (motionConfig.speed ?? 1.0);
    const camMovement = (motionConfig.cameraMovement ?? 1.0) * (motionConfig.intensity ?? 1.0);
    const depthParallax = (motionConfig.depth ?? 1.0);

    const director = sceneConfig.cameraDirector;
    const isDirector = !!(director && director.enabled);

    if (isDirector) {
      // Cinematic Camera Director Mode
      const isBeat = features.beatPulse > 0.75;
      if (isBeat && !this.directorPrevBeat) {
        this.directorBeatCount++;
      }
      this.directorPrevBeat = isBeat;

      let triggerCut = false;
      const timeSinceCut = elapsedTime - this.directorLastCutTime;

      if (director.cutFrequency === 'on-drop') {
        triggerCut = (features.energyValue > 0.65 && features.beatPulse > 0.82 && timeSinceCut > 2.0);
      } else if (director.cutFrequency === 'on-beat') {
        triggerCut = isBeat && timeSinceCut > 1.2;
      } else if (director.cutFrequency === 'every-4-beats') {
        triggerCut = (this.directorBeatCount % 4 === 0 && isBeat && timeSinceCut > 2.0);
      } else if (director.cutFrequency === 'gentle-blend') {
        triggerCut = timeSinceCut > 10.0;
      } else {
        // every-8-beats default
        triggerCut = (this.directorBeatCount % 8 === 0 && isBeat && timeSinceCut > 3.0) || timeSinceCut > 8.0;
      }

      if (triggerCut) {
        this.directorLastCutTime = elapsedTime;
        this.directorShotIndex = (this.directorShotIndex + 1) % 6;
        const rollLimit = (director.rollAngle ?? 12) * (Math.PI / 180);
        this.directorTargetRoll = (Math.random() - 0.5) * 2 * rollLimit;
        this.directorZoomMultiplier = 0.96; // Gentle cinematic impulse on cut (never violently punches in)
      }

      this.directorRollAngle += (this.directorTargetRoll - this.directorRollAngle) * 0.1;
      this.directorZoomMultiplier += (1.0 - this.directorZoomMultiplier) * 0.12;

      const baseSpeed = orbitSpeed * 0.6;
      let shotDistanceMult = 1.0;

      // Automated director shot styles
      if (director.style === 'kinetic-zoom') {
        this.directorCurrentAngleX += delta * baseSpeed * 0.9;
        this.directorCurrentAngleY = 0.15 + Math.sin(elapsedTime * 0.8) * 0.12;
        shotDistanceMult = 1.05;
      } else if (director.style === 'spiral-dive') {
        this.directorCurrentAngleX += delta * baseSpeed * 1.5;
        this.directorCurrentAngleY = 0.2 + Math.sin(elapsedTime * 0.6) * 0.25;
        shotDistanceMult = 1.08 + Math.cos(elapsedTime * 0.6) * 0.08;
      } else if (director.style === 'bullet-time') {
        this.directorCurrentAngleX += delta * baseSpeed * 0.3;
        this.directorCurrentAngleY = 0.22 + Math.sin(elapsedTime * 0.4) * 0.1;
        shotDistanceMult = 1.1;
      } else if (director.style === 'wide-orbit') {
        this.directorCurrentAngleX += delta * baseSpeed * 1.0;
        this.directorCurrentAngleY = 0.28 + Math.sin(elapsedTime * 0.4) * 0.08;
        shotDistanceMult = 1.18;
      } else {
        // dynamic-flow or cinematic-cuts cycle through shots
        switch (this.directorShotIndex) {
          case 0: // Wide orbit
            this.directorCurrentAngleX += delta * baseSpeed * 1.0;
            this.directorCurrentAngleY = 0.25 + Math.sin(elapsedTime * 0.4) * 0.1;
            shotDistanceMult = 1.14;
            break;
          case 1: // Kinetic punch
            this.directorCurrentAngleX += delta * baseSpeed * 0.8;
            this.directorCurrentAngleY = 0.18 + Math.sin(elapsedTime * 0.8) * 0.1;
            shotDistanceMult = 1.02;
            break;
          case 2: // Hero low angle
            this.directorCurrentAngleX += delta * baseSpeed * 0.5;
            this.directorCurrentAngleY = -0.18 + Math.sin(elapsedTime * 0.3) * 0.08;
            shotDistanceMult = 1.05;
            break;
          case 3: // Top-down vortex
            this.directorCurrentAngleX += delta * baseSpeed * 1.2;
            this.directorCurrentAngleY = 0.75;
            shotDistanceMult = 1.12;
            break;
          case 4: // Dutch tilt sweep
            this.directorCurrentAngleX += delta * baseSpeed * 0.9;
            this.directorCurrentAngleY = 0.25;
            shotDistanceMult = 1.08;
            break;
          case 5: // Bullet time drift
          default:
            this.directorCurrentAngleX += delta * baseSpeed * 0.35;
            this.directorCurrentAngleY = 0.22 + Math.sin(elapsedTime * 0.5) * 0.12;
            shotDistanceMult = 1.06;
            break;
        }
      }

      // Dynamic beat punch: camera punches slightly inward on drops for punchy cinematic energy
      const beatImpulse = features.beatPulse * 0.45 * targets.cameraMotion * camMovement;
      const effectiveDist = Math.max(
        effectiveBaseDist * 0.65,
        (effectiveBaseDist * aspectCompensation * shotDistanceMult * this.directorZoomMultiplier) - beatImpulse
      );

      const totalAngleX = this.directorCurrentAngleX + this.manualOrbitX;
      const totalAngleY = this.directorCurrentAngleY + this.manualOrbitY;

      this.targetCameraPos.set(
        this.cameraLookTarget.x + Math.sin(totalAngleX) * Math.cos(totalAngleY) * effectiveDist,
        this.cameraLookTarget.y + Math.sin(totalAngleY) * effectiveDist + (Math.sin(elapsedTime * 0.8 * (motionConfig.speed ?? 1.0)) * 0.25 * targets.cameraMotion * camMovement),
        this.cameraLookTarget.z + Math.cos(totalAngleX) * Math.cos(totalAngleY) * effectiveDist
      );

      // Transient camera shake jitter on kick drops
      const shakeInt = director.shakeIntensity ?? 0.8;
      if (shakeInt > 0.01 && features.beatPulse > 0.45) {
        const shakeMag = features.beatPulse * (features.bassValue || 0.5) * 0.16 * shakeInt;
        this.targetCameraPos.x += (Math.random() - 0.5) * shakeMag;
        this.targetCameraPos.y += (Math.random() - 0.5) * shakeMag;
        this.targetCameraPos.z += (Math.random() - 0.5) * shakeMag;
      }

      // Dynamic FOV pulse on drops
      const fovReact = director.fovReactivity ?? 1.0;
      const targetFov = sceneConfig.cameraFov + (features.beatPulse * 3.5 * fovReact);
      this.camera.fov += (targetFov - this.camera.fov) * 0.15;
      this.camera.updateProjectionMatrix();

      if (this.snapCameraNextFrame) {
        this.camera.position.copy(this.targetCameraPos);
        this.snapCameraNextFrame = false;
      } else {
        this.camera.position.lerp(this.targetCameraPos, 0.12);
      }
      this.camera.lookAt(this.cameraLookTarget);
      this.camera.rotation.z = this.directorRollAngle;
    } else {
      // Standard Camera Auto-Orbit & Audio Motion
      if (sceneConfig.cameraAutoOrbit) {
        this.orbitAngle += delta * orbitSpeed * (0.8 + targets.cameraMotion * camMovement * 0.4);
      }

      // Audio beat punch: zooms inward on beats, smooth rebound
      const beatPunch = features.beatPulse * 0.45 * targets.cameraMotion * camMovement;
      const dist = Math.max(
        effectiveBaseDist * 0.65,
        (effectiveBaseDist * aspectCompensation) - beatPunch
      );
      const totalAngleX = this.orbitAngle + this.manualOrbitX;
      const baseElevation = this.sceneHintElevation ?? 0.28;
      const totalAngleY = Math.max(-Math.PI * 0.44, Math.min(Math.PI * 0.44, baseElevation + this.manualOrbitY));

      const swayY = sceneConfig.cameraAutoOrbit
        ? (Math.sin(elapsedTime * 0.8 * (motionConfig.speed ?? 1.0)) * 0.25 * targets.cameraMotion * camMovement)
        : 0;

      this.targetCameraPos.set(
        this.cameraLookTarget.x + Math.sin(totalAngleX) * Math.cos(totalAngleY) * dist,
        this.cameraLookTarget.y + Math.sin(totalAngleY) * dist + swayY,
        this.cameraLookTarget.z + Math.cos(totalAngleX) * Math.cos(totalAngleY) * dist
      );

      // Audio beat FOV pulse in standard mode
      const targetFov = effectiveFov + (features.beatPulse * 3.0 * targets.cameraMotion * camMovement);
      this.camera.fov += (targetFov - this.camera.fov) * 0.15;
      this.camera.updateProjectionMatrix();

      // Smooth camera damping
      if (this.snapCameraNextFrame) {
        this.camera.position.copy(this.targetCameraPos);
        this.snapCameraNextFrame = false;
      } else {
        this.camera.position.lerp(this.targetCameraPos, 0.15);
      }
      this.camera.lookAt(this.cameraLookTarget);
      this.camera.rotation.z = 0;
    }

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
        bpm: features.bpm,
        beatPhase: features.beatPhase,
        barPhase: features.barPhase,
        tempoTime: features.tempoTime,
        tempoPulse: features.tempoPulse,
        isDownbeat: features.isDownbeat,
      };
      this.activeScene.update(ctx);
    }

    // Skybox & Background Environment Update
    const env = sceneConfig.environment ?? DEFAULT_ENVIRONMENT_CONFIG;
    if (env.type === 'equirectangular-skybox' && env.customSkyboxUrl) {
      this.setCustomSkybox(env.customSkyboxUrl);
    } else if (env.type === 'video-backdrop' && env.customVideoUrl) {
      this.setCustomVideoBackdrop(env.customVideoUrl);
      if (this.customVideoElement) {
        if (features.isPlaying && this.customVideoElement.paused) {
          this.customVideoElement.play().catch(() => {});
        } else if (!features.isPlaying && !this.customVideoElement.paused) {
          this.customVideoElement.pause();
        }
      }
    } else if (env.type === 'solid') {
      this.scene.background = new THREE.Color(0x050608);
      this.scene.environment = null;
    } else {
      const preset = env.preset || 'deep-space';
      if (this.currentEnvPreset !== preset || !this.proceduralSkyboxTexture) {
        this.currentEnvPreset = preset;
        if (this.proceduralSkyboxTexture) {
          this.proceduralSkyboxTexture.dispose();
        }
        this.proceduralSkyboxTexture = this.createProceduralSkybox(preset);
        this.scene.background = this.proceduralSkyboxTexture;
        this.scene.environment = this.proceduralSkyboxTexture;
      }
    }

    // Skybox Slow Orbit Rotation & Audio-Reactive Modulation
    if (this.scene.background instanceof THREE.Texture) {
      if ((env.rotationSpeed ?? 0) > 0) {
        this.envRotationAngle += delta * (env.rotationSpeed ?? 0.3) * 0.05;
      }
      if ('backgroundRotation' in this.scene && (this.scene as any).backgroundRotation) {
        (this.scene as any).backgroundRotation.y = this.envRotationAngle;
      }
      if ('environmentRotation' in this.scene && (this.scene as any).environmentRotation) {
        (this.scene as any).environmentRotation.y = this.envRotationAngle;
      }

      // Audio-Reactive Skybox Image Modulation (Exposure, Beat Pulse, and Blur)
      const audioSkyboxPulse = env.audioReactiveDimming
        ? (features.beatPulse * 0.55 + features.bassValue * 0.35 + features.energyValue * 0.15)
        : 0;
      const baseEnvExposure = env.exposure ?? 1.0;
      const dynamicExposure = baseEnvExposure * (1.0 + audioSkyboxPulse * 0.7);

      if ('backgroundIntensity' in this.scene) {
        (this.scene as any).backgroundIntensity = dynamicExposure;
      }
      if ('environmentIntensity' in this.scene) {
        (this.scene as any).environmentIntensity = dynamicExposure * 0.85;
      }
      if ('backgroundBlurriness' in this.scene) {
        (this.scene as any).backgroundBlurriness = Math.max(0, Math.min(1, env.blur ?? 0));
      }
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
    } else {
      // Disabled: Lights completely dark!
      this.keyLight.intensity = 0.0;
      this.fillLight.intensity = 0.0;
      this.backRimLight.intensity = 0.0;
      this.rimKickerLight.intensity = 0.0;
      this.hemiLight.intensity = 0.04;
      this.ambientLight.intensity = 0.01;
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

    // Tone mapping and exposure modulation directly linked to light master brightness and env exposure
    const envExposure = env.exposure ?? 1.0;
    const baseExposure = (isLit ? (0.7 + (lighting.masterIntensity ?? 1.4) * 0.28) : 0.6) * envExposure;
    this.renderer.toneMappingExposure = baseExposure + effectsConfig.glow * 0.22 + features.beatPulse * 0.12;

    // Render through full-screen post-processing pipeline
    try {
      this.composer.render(delta);
      const gl = this.renderer.getContext();
      if (gl) {
        if (this.isExporting && typeof (gl as any).finish === 'function') {
          (gl as any).finish();
        } else if (typeof gl.flush === 'function') {
          gl.flush();
        }
      }
    } catch (renderError: any) {
      if (renderError?.message?.includes('context') || this.renderer.getContext()?.isContextLost?.()) {
        console.warn('AudioFlow: WebGL context lost during render loop execution:', renderError);
        this.isContextLost = true;
      } else {
        console.error('AudioFlow render exception:', renderError);
      }
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  public getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  public dispose(): void {
    if (this.handleContextLost) {
      this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
      this.handleContextLost = null;
    }
    if (this.handleContextRestored) {
      this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
      this.handleContextRestored = null;
    }

    if (this.activeScene) {
      try {
        this.scene.remove(this.activeScene.group);
        this.activeScene.dispose();
      } catch (e) {
        console.warn('Active scene dispose warning:', e);
      }
      this.activeScene = null;
    }
    if (this.proceduralSkyboxTexture) {
      try { this.proceduralSkyboxTexture.dispose(); } catch {}
      this.proceduralSkyboxTexture = null;
    }
    if (this.customSkyboxTexture) {
      try { this.customSkyboxTexture.dispose(); } catch {}
      this.customSkyboxTexture = null;
    }
    if (this.customVideoElement) {
      try {
        this.customVideoElement.pause();
        this.customVideoElement.remove();
      } catch {}
      this.customVideoElement = null;
    }
    if (this.customVideoTexture) {
      try { this.customVideoTexture.dispose(); } catch {}
      this.customVideoTexture = null;
    }
    try {
      this.composer.dispose();
    } catch (e) {
      console.warn('Composer disposal warning:', e);
    }
    try {
      if (this.renderer) {
        this.renderer.dispose();
      }
    } catch (e) {
      console.warn('Renderer disposal warning:', e);
    }
  }
}
