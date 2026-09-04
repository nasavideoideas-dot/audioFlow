import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from '../scenes/BaseScene';
import { createVisualScene } from '../scenes/sceneRegistry';
import { AudioFeatures, EffectsConfig, MotionConfig, SceneConfig, WorldId } from '../types';
import { EvaluatedTargets } from '../mappings/MappingEngine';

export class SceneManager {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private activeWorldId: WorldId | null = null;
  private activeScene: IVisualScene | null = null;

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

  // Scene lighting
  private ambientLight: THREE.AmbientLight;
  private dirLight: THREE.DirectionalLight;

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
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    this.camera.position.set(0, 0, 7);

    // Global ambient and key light
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    this.dirLight.position.set(5, 10, 7);
    this.scene.add(this.dirLight);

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

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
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
    if (!this.activeScene) {
      this.setWorld(sceneConfig.worldId);
    }

    // Camera field of view
    if (this.camera.fov !== sceneConfig.cameraFov) {
      this.camera.fov = sceneConfig.cameraFov;
      this.camera.updateProjectionMatrix();
    }

    // Camera Auto-Orbit & Audio Motion
    if (sceneConfig.cameraAutoOrbit) {
      this.orbitAngle += delta * sceneConfig.cameraOrbitSpeed * (0.8 + targets.cameraMotion * 0.4);
    }

    const dist = sceneConfig.cameraDistance + (features.beatPulse * 0.3 * targets.cameraMotion);
    const totalAngleX = this.orbitAngle + this.manualOrbitX;
    const totalAngleY = this.manualOrbitY;

    this.targetCameraPos.set(
      Math.sin(totalAngleX) * Math.cos(totalAngleY) * dist,
      Math.sin(totalAngleY) * dist + (Math.sin(elapsedTime * 0.8) * 0.2 * targets.cameraMotion),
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
      };
      this.activeScene.update(ctx);
    }

    // Tone mapping and exposure modulation
    this.renderer.toneMappingExposure = 1.0 + effectsConfig.glow * 0.25 + features.beatPulse * 0.15;

    this.renderer.render(this.scene, this.camera);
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
    this.renderer.dispose();
  }
}
