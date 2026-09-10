import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import {
  Play,
  Pause,
  RotateCcw,
  Zap,
  Eye,
  Box,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Activity,
  Maximize2,
} from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';
import {
  sanitizeShaderGlsl,
  CRYSTAL_MANDALA_FRAGMENT_SHADER,
  CRYSTAL_MANDALA_VERTEX_SHADER,
} from '../shaders/shaderTemplates';
import { AudioFeatures, AudioSensitivities, MotionConfig } from '../types';

export interface CustomShaderPreviewViewportProps {
  fragmentShader: string;
  vertexShader: string;
  geometryType: 'plane' | 'sphere' | 'torus' | 'cylinder';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  speed?: number;
  intensity?: number;
  audioReactivity?: number;
  complexity?: number;
  wireframe?: boolean;
  className?: string;
  onGeometryChange?: (geom: 'plane' | 'sphere' | 'torus' | 'cylinder') => void;
  onCompileStatusChange?: (error: string | null) => void;
  audioSensitivities?: AudioSensitivities;
  motionConfig?: MotionConfig;
}

export const CustomShaderPreviewViewport: React.FC<CustomShaderPreviewViewportProps> = ({
  fragmentShader,
  vertexShader,
  geometryType,
  primaryColor,
  secondaryColor,
  accentColor,
  speed = 1.0,
  intensity = 1.2,
  audioReactivity = 1.4,
  complexity = 3.0,
  wireframe = false,
  className = '',
  onGeometryChange,
  onCompileStatusChange,
  audioSensitivities,
  motionConfig,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isPlayingAudio, setIsPlayingAudio] = useState(true);
  const isPlayingAudioRef = useRef(true);
  isPlayingAudioRef.current = isPlayingAudio;

  const [testPulseActive, setTestPulseActive] = useState(false);
  const pulseTriggerRef = useRef(0);

  const [wireframeMode, setWireframeMode] = useState(wireframe);
  const wireframeModeRef = useRef(wireframe);
  wireframeModeRef.current = wireframeMode;

  const geometryTypeRef = useRef(geometryType);
  geometryTypeRef.current = geometryType;

  const [compileError, setCompileError] = useState<string | null>(null);

  // Synchronize wireframe prop if parent changes it
  useEffect(() => {
    setWireframeMode(wireframe);
  }, [wireframe]);

  // DOM element refs for 60 FPS live HUD updates (avoiding React re-renders)
  const fpsBadgeRef = useRef<HTMLSpanElement>(null);
  const bassMeterRef = useRef<HTMLDivElement>(null);
  const midMeterRef = useRef<HTMLDivElement>(null);
  const trebleMeterRef = useRef<HTMLDivElement>(null);
  const beatDotRef = useRef<HTMLDivElement>(null);

  // Camera spherical coordinates for mouse orbit
  const sphericalRef = useRef<{ theta: number; phi: number; radius: number }>({
    theta: 0.25,
    phi: Math.PI / 2.3,
    radius: 6.5,
  });

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const geometryRef = useRef<THREE.BufferGeometry | null>(null);

  const isDraggingRef = useRef(false);
  const previousMousePosRef = useRef({ x: 0, y: 0 });
  const wheelThrottleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pass-through vertex shader fallback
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

  // Helper to build geometry based on type
  const createGeometry = useCallback((type: 'plane' | 'sphere' | 'torus' | 'cylinder') => {
    if (type === 'sphere') {
      return new THREE.SphereGeometry(2.2, 96, 96);
    } else if (type === 'torus') {
      return new THREE.TorusGeometry(2.0, 0.7, 48, 96);
    } else if (type === 'cylinder') {
      return new THREE.CylinderGeometry(2.0, 2.0, 5.0, 48, 48, true);
    } else {
      // High-tessellation Plane for 2D/3D audio wave displacement and fluid blobs
      return new THREE.PlaneGeometry(9, 9, 140, 140);
    }
  }, []);

  // Update geometry when geometryType changes
  useEffect(() => {
    if (!meshRef.current) return;
    const newGeo = createGeometry(geometryType);
    geometryRef.current?.dispose();
    geometryRef.current = newGeo;
    meshRef.current.geometry = newGeo;
  }, [geometryType, createGeometry]);

  // Update uniforms when dynamic props change
  useEffect(() => {
    if (!materialRef.current) return;
    const uniforms = materialRef.current.uniforms;
    if (uniforms.uPrimaryColor) uniforms.uPrimaryColor.value.set(primaryColor);
    if (uniforms.uSecondaryColor) uniforms.uSecondaryColor.value.set(secondaryColor);
    if (uniforms.uAccentColor) uniforms.uAccentColor.value.set(accentColor);
    if (uniforms.uSpeed) uniforms.uSpeed.value = speed;
    if (uniforms.uIntensity) uniforms.uIntensity.value = intensity;
    if (uniforms.uAudioReactivity) uniforms.uAudioReactivity.value = audioReactivity;
    if (uniforms.uComplexity) uniforms.uComplexity.value = complexity;
    materialRef.current.wireframe = wireframeMode;
  }, [primaryColor, secondaryColor, accentColor, speed, intensity, audioReactivity, complexity, wireframeMode]);

  // Debounced shader compilation to update material without stuttering while typing
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!rendererRef.current || !sceneRef.current || !meshRef.current) return;

      const rawFrag = fragmentShader.trim();
      const rawVert = (vertexShader || passThroughVert).trim();

      if (!rawFrag.includes('void main()')) {
        const err = 'Fragment shader must contain a "void main()" entry function.';
        setCompileError(err);
        onCompileStatusChange?.(err);
        return;
      }

      const sanitizedFrag = sanitizeShaderGlsl(rawFrag);
      const sanitizedVert = sanitizeShaderGlsl(rawVert);

      try {
        const width = containerRef.current?.clientWidth || 400;
        const height = containerRef.current?.clientHeight || 300;

        const newMaterial = new THREE.ShaderMaterial({
          vertexShader: sanitizedVert,
          fragmentShader: sanitizedFrag,
          uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uMid: { value: 0 },
            uTreble: { value: 0 },
            uBeat: { value: 0 },
            uEnergy: { value: 0 },
            uSpeed: { value: speed },
            uIntensity: { value: intensity },
            uAudioReactivity: { value: audioReactivity },
            uComplexity: { value: complexity },
            uMotionIntensity: { value: 1.0 },
            uMotionDistortion: { value: 1.0 },
            uDepthParallax: { value: 1.0 },
            uCameraMovement: { value: 1.0 },
            uPrimaryColor: { value: new THREE.Color(primaryColor) },
            uSecondaryColor: { value: new THREE.Color(secondaryColor) },
            uAccentColor: { value: new THREE.Color(accentColor) },
            uResolution: { value: new THREE.Vector2(width, height) },
            // Tempo & Beat Synchronization
            uTempo: { value: 120.0 },
            uBeatPhase: { value: 0.0 },
            uBarPhase: { value: 0.0 },
            uTempoTime: { value: 0.0 },
            uBeatPulse: { value: 0.0 },
          },
          side: THREE.DoubleSide,
          transparent: true,
          wireframe: wireframeModeRef.current,
        });

        // Safely test compile by intercepting console.error from Three.js WebGLProgram
        const originalConsoleError = console.error;
        let interceptedShaderError: string | null = null;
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
            interceptedShaderError = text;
            return;
          }
          originalConsoleError.apply(console, args);
        };

        let compileSucceeded = true;
        try {
          const testMesh = new THREE.Mesh(meshRef.current.geometry, newMaterial);
          const testScene = new THREE.Scene();
          testScene.add(testMesh);
          rendererRef.current.compile(testScene, cameraRef.current!);
          testScene.remove(testMesh);
        } catch (e: any) {
          compileSucceeded = false;
          interceptedShaderError = e?.message || 'Shader compilation failed';
        } finally {
          console.error = originalConsoleError;
        }

        if (interceptedShaderError || !compileSucceeded) {
          // Parse friendly line number and error detail if available
          const lineMatch = (interceptedShaderError || '').match(/ERROR:\s*\d+:(\d+):\s*(.+)/i);
          const formatted = lineMatch
            ? `Line ${lineMatch[1]}: ${lineMatch[2].trim()}`
            : 'GLSL Syntax Error: Check shader syntax and variable types.';
          setCompileError(formatted);
          onCompileStatusChange?.(formatted);
          newMaterial.dispose();
          return;
        }

        // Compilation succeeded! Swap in new material
        materialRef.current?.dispose();
        materialRef.current = newMaterial;
        meshRef.current.material = newMaterial;
        setCompileError(null);
        onCompileStatusChange?.(null);
      } catch (err: any) {
        const msg = err?.message || 'Shader compilation failed. Check syntax.';
        console.warn('Shader material compilation error:', err);
        setCompileError(msg);
        onCompileStatusChange?.(msg);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [
    fragmentShader,
    vertexShader,
    speed,
    intensity,
    audioReactivity,
    complexity,
    primaryColor,
    secondaryColor,
    accentColor,
    onCompileStatusChange,
  ]);

  // Trigger test beat punch
  const handleTriggerKick = useCallback(() => {
    pulseTriggerRef.current = 1.0;
    setTestPulseActive(true);
    setTimeout(() => setTestPulseActive(false), 220);
  }, []);

  // Reset camera view to default position
  const handleResetCamera = useCallback(() => {
    sphericalRef.current = {
      theta: 0.25,
      phi: Math.PI / 2.3,
      radius: 6.5,
    };
  }, []);

  // Toggle wireframe mode
  const handleToggleWireframe = useCallback(() => {
    setWireframeMode((prev) => {
      const next = !prev;
      wireframeModeRef.current = next;
      if (materialRef.current) {
        materialRef.current.wireframe = next;
      }
      return next;
    });
  }, []);

  // One-time WebGL setup and rendering loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let mesh: THREE.Mesh | null = null;
    let animationFrameId: number | null = null;
    let isDisposed = false;

    // Context loss handler to prevent browser from blocking WebGL on context eviction
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      console.warn('CustomShaderPreviewViewport: WebGL context lost prevented to allow recovery.');
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);

    try {
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
          powerPreference: 'default',
        });
      } catch (e1) {
        console.warn('Primary WebGL creation failed in preview viewport, retrying with conservative fallback:', e1);
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: false,
          alpha: false,
          powerPreference: 'low-power',
        });
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      const width = container.clientWidth || 400;
      const height = container.clientHeight || 300;
      renderer.setSize(width, height, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;

      scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x07090e, 0.025);

      camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
      cameraRef.current = camera;

      // Studio Lighting
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
      scene.add(ambientLight);

      const dirLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
      dirLight.position.set(5, 7, 5);
      scene.add(dirLight);

      const pointLight = new THREE.PointLight(0xa855f7, 2.0, 20);
      pointLight.position.set(-4, -2, -3);
      scene.add(pointLight);

      // Spatial orientation grid floor
      const grid = new THREE.GridHelper(14, 14, 0x1e293b, 0x0f172a);
      grid.position.y = -2.8;
      scene.add(grid);

      // Geometry & initial ShaderMaterial
      const geometry = createGeometry(geometryTypeRef.current);
      geometryRef.current = geometry;

      const sanitizedFrag = sanitizeShaderGlsl(fragmentShader || passThroughVert);
      const sanitizedVert = sanitizeShaderGlsl(vertexShader || passThroughVert);

      const createInitialUniforms = () => ({
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uBeat: { value: 0 },
        uEnergy: { value: 0 },
        uSpeed: { value: speed },
        uIntensity: { value: intensity },
        uAudioReactivity: { value: audioReactivity },
        uComplexity: { value: complexity },
        uMotionIntensity: { value: 1.0 },
        uMotionDistortion: { value: 1.0 },
        uDepthParallax: { value: 1.0 },
        uCameraMovement: { value: 1.0 },
        uPrimaryColor: { value: new THREE.Color(primaryColor) },
        uSecondaryColor: { value: new THREE.Color(secondaryColor) },
        uAccentColor: { value: new THREE.Color(accentColor) },
        uResolution: { value: new THREE.Vector2(width, height) },
        // Tempo & Beat Synchronization Uniforms
        uTempo: { value: 120.0 },
        uBeatPhase: { value: 0.0 },
        uBarPhase: { value: 0.0 },
        uTempoTime: { value: 0.0 },
        uBeatPulse: { value: 0.0 },
      });

      let material = new THREE.ShaderMaterial({
        vertexShader: sanitizedVert,
        fragmentShader: sanitizedFrag,
        uniforms: createInitialUniforms(),
        side: THREE.DoubleSide,
        transparent: true,
        wireframe: wireframeModeRef.current,
      });

      // Safely test compile initial material without polluting browser console
      const origConsoleError = console.error;
      let initialShaderError: string | null = null;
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
          initialShaderError = text;
          return;
        }
        origConsoleError.apply(console, args);
      };

      try {
        const testMesh = new THREE.Mesh(geometry, material);
        const testScene = new THREE.Scene();
        testScene.add(testMesh);
        renderer.compile(testScene, camera);
        testScene.remove(testMesh);
      } catch (e: any) {
        initialShaderError = e?.message || 'Shader compilation error';
      } finally {
        console.error = origConsoleError;
      }

      if (initialShaderError) {
        // Fall back to clean default shader so viewport starts up gracefully
        material.dispose();
        material = new THREE.ShaderMaterial({
          vertexShader: CRYSTAL_MANDALA_VERTEX_SHADER,
          fragmentShader: CRYSTAL_MANDALA_FRAGMENT_SHADER,
          uniforms: createInitialUniforms(),
          side: THREE.DoubleSide,
          transparent: true,
          wireframe: wireframeModeRef.current,
        });
        const lineMatch = initialShaderError.match(/ERROR:\s*\d+:(\d+):\s*(.+)/i);
        const formatted = lineMatch
          ? `Line ${lineMatch[1]}: ${lineMatch[2].trim()}`
          : 'Initial shader syntax error detected.';
        setCompileError(formatted);
        onCompileStatusChange?.(formatted);
      }

      materialRef.current = material;

      mesh = new THREE.Mesh(geometry, material);
      meshRef.current = mesh;
      scene.add(mesh);

      rendererRef.current = renderer;
      sceneRef.current = scene;
    } catch (e: any) {
      console.error('Failed to initialize WebGL viewport:', e);
      setCompileError('Could not initialize WebGL: ' + (e?.message || ''));
      return;
    }

    // Animation & Telemetry Tracking
    let lastTime = performance.now();
    let totalElapsed = 0;
    let frameCount = 0;
    let lastFpsUpdate = performance.now();
    let pulseDecay = 0;

    const renderLoop = (time: number) => {
      if (isDisposed) return;

      const delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;

      if (!renderer || !scene || !camera || !mesh || !materialRef.current) {
        animationFrameId = requestAnimationFrame(renderLoop);
        return;
      }

      // FPS Calculation
      frameCount++;
      if (time - lastFpsUpdate >= 500) {
        const fps = Math.round((frameCount * 1000) / (time - lastFpsUpdate));
        if (fpsBadgeRef.current) {
          fpsBadgeRef.current.textContent = `${fps} FPS`;
        }
        frameCount = 0;
        lastFpsUpdate = time;
      }

      // Audio Feature Extraction & Synthesis
      const isRealAudioPlaying = audioEngine.getIsPlaying();
      let bass = 0;
      let mid = 0;
      let treble = 0;
      let beat = 0;
      let energy = 0;
      let realFeatures: AudioFeatures | null = null;

      if (isRealAudioPlaying) {
        realFeatures = audioEngine.getFeatures(audioSensitivities);
        bass = realFeatures.bassValue || 0;
        mid = realFeatures.midValue || 0;
        treble = realFeatures.trebleValue || 0;
        beat = realFeatures.beatPulse || 0;
        energy = realFeatures.energyValue || 0;
      } else if (isPlayingAudioRef.current) {
        // Built-in musical audio simulator: 120 BPM kick + bass oscillation + mid wave + treble shimmer
        // Offset phase by 0.5 so it starts in a quiet rest state rather than an immediate 1.0 kick blast
        const beatCycle = (totalElapsed * 2.0 + 0.5) % 1.0;
        const rawKick = Math.pow(Math.max(0, 1.0 - beatCycle * 3.5), 2.5);
        // Soft ramp-in so initial onset does not shock-distort the mesh vertices, with musical peak pulse ~0.65
        const warmup = Math.min(1.0, totalElapsed * 2.0);
        beat = rawKick * 0.65 * warmup;

        bass = 0.28 + Math.sin(totalElapsed * 3.5) * 0.18 + rawKick * 0.22 * warmup;
        mid = 0.35 + Math.sin(totalElapsed * 2.2 + 1.0) * 0.2;
        treble = 0.3 + Math.sin(totalElapsed * 5.0 + 2.0) * 0.18;
        energy = 0.38 + rawKick * 0.25 * warmup;
      }

      // Blend manual beat kick punch trigger
      if (pulseTriggerRef.current > 0) {
        pulseDecay = Math.max(pulseDecay, pulseTriggerRef.current);
        pulseTriggerRef.current = 0;
      }
      if (pulseDecay > 0) {
        pulseDecay = Math.max(0, pulseDecay - delta * 4.0);
        beat = Math.max(beat, pulseDecay * 0.75);
        bass = Math.max(bass, pulseDecay * 0.65);
        energy = Math.max(energy, pulseDecay * 0.7);
      }

      // Advance shader time
      const effectiveSpeed = isPlayingAudioRef.current || isRealAudioPlaying ? speed : 0.2;
      totalElapsed += delta * effectiveSpeed;

      // Extract or synthesize tempo parameters
      let bpm = 120.0;
      let beatPhase = 0.0;
      let barPhase = 0.0;
      let tempoTime = totalElapsed * 2.0;
      let tempoPulse = 0.0;

      if (isRealAudioPlaying && realFeatures) {
        bpm = realFeatures.bpm || 120.0;
        beatPhase = realFeatures.beatPhase || 0.0;
        barPhase = realFeatures.barPhase || 0.0;
        tempoTime = realFeatures.tempoTime || (totalElapsed * (bpm / 60.0));
        tempoPulse = realFeatures.tempoPulse || Math.exp(-beatPhase * 6.5);
      } else {
        const beatPeriod = 60.0 / bpm;
        beatPhase = (totalElapsed % beatPeriod) / beatPeriod;
        barPhase = (totalElapsed % (beatPeriod * 4.0)) / (beatPeriod * 4.0);
        tempoPulse = Math.exp(-beatPhase * 6.5);
      }

      // Update shader uniforms
      const uniforms = materialRef.current.uniforms;
      if (uniforms.uTime) uniforms.uTime.value = totalElapsed;
      if (uniforms.uBass) uniforms.uBass.value = bass;
      if (uniforms.uMid) uniforms.uMid.value = mid;
      if (uniforms.uTreble) uniforms.uTreble.value = treble;
      if (uniforms.uBeat) uniforms.uBeat.value = beat;
      if (uniforms.uEnergy) uniforms.uEnergy.value = energy;
      if (uniforms.uTempo) uniforms.uTempo.value = bpm;
      if (uniforms.uBeatPhase) uniforms.uBeatPhase.value = beatPhase;
      if (uniforms.uBarPhase) uniforms.uBarPhase.value = barPhase;
      if (uniforms.uTempoTime) uniforms.uTempoTime.value = tempoTime;
      if (uniforms.uBeatPulse) uniforms.uBeatPulse.value = tempoPulse;

      // Update live HUD meters (direct DOM manipulation for peak performance)
      if (bassMeterRef.current) {
        bassMeterRef.current.style.width = `${Math.min(100, Math.round(bass * 100))}%`;
      }
      if (midMeterRef.current) {
        midMeterRef.current.style.width = `${Math.min(100, Math.round(mid * 100))}%`;
      }
      if (trebleMeterRef.current) {
        trebleMeterRef.current.style.width = `${Math.min(100, Math.round(treble * 100))}%`;
      }
      if (beatDotRef.current) {
        beatDotRef.current.style.opacity = `${Math.max(0.15, beat)}`;
        beatDotRef.current.style.transform = `scale(${1.0 + beat * 0.4})`;
      }

      // Smooth Orbit Camera Update
      const { theta, phi, radius } = sphericalRef.current;
      const x = radius * Math.sin(phi) * Math.sin(theta);
      const y = radius * Math.cos(phi);
      const z = radius * Math.sin(phi) * Math.cos(theta);

      camera.position.set(x, y, z);
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(renderLoop);
    };

    animationFrameId = requestAnimationFrame(renderLoop);

    // Frame-debounced ResizeObserver to eliminate ResizeObserver loop notifications
    let resizeRaf: number | null = null;
    let lastW = 0;
    let lastH = 0;

    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries[0]) return;
      const { width, height } = entries[0].contentRect;
      if (width <= 0 || height <= 0) return;
      if (Math.abs(width - lastW) < 0.5 && Math.abs(height - lastH) < 0.5) return;

      if (resizeRaf !== null) {
        cancelAnimationFrame(resizeRaf);
      }
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        lastW = width;
        lastH = height;
        if (!renderer || !camera) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        if (materialRef.current?.uniforms?.uResolution) {
          materialRef.current.uniforms.uResolution.value.set(width, height);
        }
      });
    });
    resizeObserver.observe(container);

    return () => {
      isDisposed = true;
      if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();

      if (wheelThrottleTimeoutRef.current) {
        clearTimeout(wheelThrottleTimeoutRef.current);
      }

      geometryRef.current?.dispose();
      materialRef.current?.dispose();
      if (renderer) {
        renderer.dispose();
      }
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      meshRef.current = null;
    };
  }, [createGeometry]);

  // Mouse drag handlers for spherical orbit
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = true;
    previousMousePosRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;

    const deltaX = e.clientX - previousMousePosRef.current.x;
    const deltaY = e.clientY - previousMousePosRef.current.y;
    previousMousePosRef.current = { x: e.clientX, y: e.clientY };

    sphericalRef.current.theta -= deltaX * 0.008;
    sphericalRef.current.phi = Math.max(
      0.1,
      Math.min(Math.PI - 0.1, sphericalRef.current.phi - deltaY * 0.008)
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
  };

  // Wheel handler for zoom
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    sphericalRef.current.radius = Math.max(
      2.5,
      Math.min(16.0, sphericalRef.current.radius + e.deltaY * 0.01)
    );
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full min-h-[300px] flex flex-col bg-[#06080e] rounded-xl overflow-hidden border border-[#1b2232] select-none ${className}`}
    >
      {/* 3D WebGL Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleResetCamera}
        className="w-full h-full cursor-grab active:cursor-grabbing block"
      />

      {/* Top Floating Control Bar */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
        {/* Geometry Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-black/65 backdrop-blur-md border border-white/10 pointer-events-auto shadow-lg">
          <span className="text-[10px] text-neutral-400 font-mono px-1.5 hidden sm:inline">
            Mesh:
          </span>
          {(['plane', 'sphere', 'torus', 'cylinder'] as const).map((geo) => (
            <button
              key={geo}
              type="button"
              onClick={() => onGeometryChange?.(geo)}
              className={`px-2 py-1 rounded text-[10px] font-mono capitalize transition cursor-pointer ${
                geometryType === geo
                  ? 'bg-sky-500 text-white font-semibold shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/5'
              }`}
              title={`Switch to ${geo} geometry`}
            >
              {geo}
            </button>
          ))}
        </div>

        {/* Action Controls & Telemetry */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          {/* Wireframe toggle */}
          <button
            type="button"
            onClick={handleToggleWireframe}
            className={`p-1.5 rounded-lg border backdrop-blur-md transition cursor-pointer text-xs ${
              wireframeMode
                ? 'bg-sky-500/20 text-sky-300 border-sky-400/40 shadow-sm'
                : 'bg-black/60 text-neutral-400 border-white/10 hover:text-white hover:bg-white/10'
            }`}
            title={wireframeMode ? 'Wireframe Enabled' : 'Enable Wireframe Mode'}
          >
            <Box size={14} />
          </button>

          {/* Reset Camera */}
          <button
            type="button"
            onClick={handleResetCamera}
            className="p-1.5 rounded-lg bg-black/60 text-neutral-400 border border-white/10 hover:text-white hover:bg-white/10 backdrop-blur-md transition cursor-pointer text-xs"
            title="Reset Orbit Camera"
          >
            <RotateCcw size={14} />
          </button>

          {/* FPS Counter */}
          <span
            ref={fpsBadgeRef}
            className="text-[10px] font-mono px-2 py-1 rounded-lg bg-black/70 border border-white/10 text-emerald-400 font-medium backdrop-blur-md shadow-sm"
          >
            60 FPS
          </span>
        </div>
      </div>

      {/* Compiler Diagnostic Overlay Banner */}
      {compileError && (
        <div className="absolute top-14 left-3 right-3 p-2.5 rounded-lg bg-rose-950/85 border border-rose-500/50 backdrop-blur-md text-rose-200 text-xs font-mono flex items-start gap-2 shadow-2xl z-20 animate-fadeIn">
          <AlertTriangle size={15} className="text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <span className="font-semibold text-rose-300 block mb-0.5">Shader Notice:</span>
            <p className="text-[11px] leading-relaxed break-words text-rose-200/90">{compileError}</p>
          </div>
        </div>
      )}

      {/* Bottom Live Audio Reactive HUD */}
      <div className="absolute bottom-3 left-3 right-3 p-2 rounded-xl bg-black/75 backdrop-blur-md border border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs pointer-events-auto z-10 shadow-xl">
        {/* Audio Engine Play / Test Punch Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlayingAudio((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition cursor-pointer ${
              isPlayingAudio
                ? 'bg-sky-500/20 text-sky-300 border-sky-400/40 shadow-sm'
                : 'bg-white/5 text-neutral-400 border-white/10 hover:text-white'
            }`}
          >
            {isPlayingAudio ? <Pause size={12} /> : <Play size={12} />}
            <span className="text-[11px] font-mono">
              {isPlayingAudio ? 'Audio Loop Active' : 'Audio Paused'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleTriggerKick}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono font-semibold transition cursor-pointer shadow-sm ${
              testPulseActive
                ? 'bg-amber-500 text-black border-amber-400 scale-105'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25'
            }`}
            title="Inject instantaneous beat kick shockwave"
          >
            <Zap size={11} className={testPulseActive ? 'fill-black' : ''} />
            <span>Kick Beat</span>
          </button>
        </div>

        {/* Live Audio Spectrum LED Meters */}
        <div className="flex items-center gap-2 text-[10px] font-mono">
          <div className="flex items-center gap-1">
            <span className="text-neutral-500 uppercase">Bass</span>
            <div className="w-12 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
              <div
                ref={bassMeterRef}
                className="h-full bg-cyan-400 rounded-full transition-all duration-75"
                style={{ width: '0%' }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-neutral-500 uppercase">Mid</span>
            <div className="w-12 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
              <div
                ref={midMeterRef}
                className="h-full bg-purple-400 rounded-full transition-all duration-75"
                style={{ width: '0%' }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-neutral-500 uppercase">Treble</span>
            <div className="w-12 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
              <div
                ref={trebleMeterRef}
                className="h-full bg-rose-400 rounded-full transition-all duration-75"
                style={{ width: '0%' }}
              />
            </div>
          </div>

          {/* Beat LED Indicator */}
          <div className="flex items-center gap-1 pl-1 border-l border-white/10">
            <div
              ref={beatDotRef}
              className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)] transition-all duration-75"
            />
            <span className="text-neutral-400">BEAT</span>
          </div>
        </div>
      </div>
    </div>
  );
};
