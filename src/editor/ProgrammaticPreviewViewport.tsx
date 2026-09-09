import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import {
  Play,
  Pause,
  RotateCcw,
  Zap,
  Eye,
  Sliders,
  Maximize2,
  Minimize2,
  Volume2,
  Activity,
  AlertCircle,
} from 'lucide-react';
import { ProgrammaticWorldScriptInstance } from '../scenes/programmaticWorldTypes';
import { SceneRenderContext } from '../scenes/BaseScene';
import { AudioSensitivities, MotionConfig } from '../types';

interface ProgrammaticPreviewViewportProps {
  code: string;
  cameraFov?: number;
  cameraDistance?: number;
  wireframeOverride?: boolean;
  className?: string;
  showAudioControls?: boolean;
  interactiveCamera?: boolean;
  onCameraChange?: (fov: number, distance: number) => void;
  audioSensitivities?: AudioSensitivities;
  motionConfig?: MotionConfig;
}

export const ProgrammaticPreviewViewport: React.FC<ProgrammaticPreviewViewportProps> = ({
  code,
  cameraFov = 45,
  cameraDistance = 6.5,
  wireframeOverride = false,
  className = '',
  showAudioControls = true,
  interactiveCamera = true,
  onCameraChange,
  audioSensitivities,
  motionConfig,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const audioSensitivitiesRef = useRef(audioSensitivities);
  audioSensitivitiesRef.current = audioSensitivities;

  const motionConfigRef = useRef(motionConfig);
  motionConfigRef.current = motionConfig;

  const simulatedTimeRef = useRef(0);

  const [isPlayingAudio, setIsPlayingAudio] = useState(true);
  const [testPulseActive, setTestPulseActive] = useState(false);
  const [wireframeMode, setWireframeMode] = useState(wireframeOverride);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [fps, setFps] = useState(60);

  // Audio signals state for the visualizer meter
  const [liveSignals, setLiveSignals] = useState({
    bass: 0,
    mid: 0,
    treble: 0,
    beat: 0,
  });

  // Camera spherical coordinates for mouse orbit
  const sphericalRef = useRef<{ theta: number; phi: number; radius: number }>({
    theta: 0.3,
    phi: Math.PI / 2.3,
    radius: cameraDistance,
  });

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // Keep radius in sync with cameraDistance prop
  useEffect(() => {
    sphericalRef.current.radius = cameraDistance;
  }, [cameraDistance]);

  // Keep camera FOV in sync dynamically without rebuilding WebGL context
  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.fov = cameraFov;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [cameraFov]);

  const isDraggingRef = useRef(false);
  const previousMousePosRef = useRef({ x: 0, y: 0 });
  const pulseTriggerRef = useRef(0);

  // Trigger audio test kick
  const handleTriggerKick = useCallback(() => {
    pulseTriggerRef.current = 1.0;
    setTestPulseActive(true);
    setTimeout(() => setTestPulseActive(false), 200);
  }, []);

  // Main Three.js render loop & lifecycle
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let worldGroup: THREE.Group | null = null;
    let scriptInstance: ProgrammaticWorldScriptInstance | null = null;
    let animationFrameId: number | null = null;
    let isDisposed = false;

    try {
      // 1. Initialize Three.js Renderer
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const width = container.clientWidth || 400;
      const height = container.clientHeight || 300;
      renderer.setSize(width, height, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;

      // 2. Setup Scene & Atmospheric Lights
      scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x06080d, 0.025);

      camera = new THREE.PerspectiveCamera(cameraFov, width / height, 0.1, 100);
      cameraRef.current = camera;

      // Dedicated World Group
      worldGroup = new THREE.Group();
      scene.add(worldGroup);

      // Studio Lighting
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
      scene.add(ambientLight);

      const dirLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
      dirLight.position.set(5, 8, 5);
      scene.add(dirLight);

      const pointLight = new THREE.PointLight(0x818cf8, 2.0, 20);
      pointLight.position.set(-4, -2, -3);
      scene.add(pointLight);

      // Subtle Grid Floor for spatial orientation
      const grid = new THREE.GridHelper(14, 14, 0x1e293b, 0x0f172a);
      grid.position.y = -2.8;
      scene.add(grid);

      // 3. Compile & Instantiate Script
      const factory = new Function('THREE', code);
      scriptInstance = factory(THREE);

      if (!scriptInstance || typeof scriptInstance.init !== 'function') {
        throw new Error('Script must return an object with init(group, renderer, scene, THREE)');
      }

      scriptInstance.init(worldGroup, renderer, scene, THREE);
      setRuntimeError(null);
    } catch (err: any) {
      setRuntimeError(err?.message || 'Failed to initialize script');
      return;
    }

    // Frequency buffer mock (64 bins)
    const freqData = new Float32Array(64);
    const waveformData = new Float32Array(128);

    let lastTime = performance.now();
    let frameCount = 0;
    let fpsTimer = performance.now();

    // 4. Animation Render Loop
    const renderLoop = (now: number) => {
      if (isDisposed || !renderer || !scene || !camera || !worldGroup) return;

      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      frameCount++;
      if (now - fpsTimer >= 1000) {
        setFps(frameCount);
        frameCount = 0;
        fpsTimer = now;
      }

      // Fetch live user sensitivity & motion configs
      const curSens = audioSensitivitiesRef.current;
      const curMotion = motionConfigRef.current;

      const speed = curMotion?.speed ?? 1.0;
      const intensity = curMotion?.intensity ?? 1.0;
      const depth = curMotion?.depth ?? 1.0;
      const distortion = curMotion?.distortion ?? 1.0;
      const cameraMovement = curMotion?.cameraMovement ?? 1.0;

      const bassSens = curSens?.bassSensitivity ?? 1.0;
      const midSens = curSens?.midSensitivity ?? 1.0;
      const trebleSens = curSens?.trebleSensitivity ?? 1.0;
      const beatSens = curSens?.beatSensitivity ?? 1.0;

      const effectiveDelta = delta * speed;
      simulatedTimeRef.current += effectiveDelta;
      const t = simulatedTimeRef.current;

      // Compute simulated audio signals
      const bpm = 124;
      const beatInterval = 60 / bpm;
      const beatPhase = (t % beatInterval) / beatInterval;
      const naturalPulse = Math.pow(Math.max(0, 1 - beatPhase * 3.2), 2);

      // Manual kick spike
      const pulseDecay = Math.max(0, pulseTriggerRef.current - delta * 4);
      pulseTriggerRef.current = pulseDecay;

      const basePulse = isPlayingAudio ? Math.max(naturalPulse, pulseDecay) : pulseDecay;
      const activePulse = basePulse * beatSens * intensity;

      const rawBass = isPlayingAudio ? 0.35 + 0.65 * basePulse : pulseDecay;
      const rawMid = isPlayingAudio ? 0.4 + 0.35 * Math.sin(t * 2.8) : 0.05;
      const rawTreble = isPlayingAudio ? 0.3 + 0.4 * Math.cos(t * 5.2) * (0.6 + 0.4 * basePulse) : 0.05;

      const baseBass = rawBass * bassSens * intensity;
      const baseMid = rawMid * midSens * intensity;
      const baseTreble = rawTreble * trebleSens * intensity;

      // Update frequency mock buffer
      for (let i = 0; i < 64; i++) {
        const falloff = 1.0 - i / 64;
        freqData[i] = (i < 8 ? baseBass : i < 28 ? baseMid : baseTreble) * falloff * (0.8 + 0.2 * Math.sin(t * 10 + i));
      }

      // Update state for UI meter
      if (frameCount % 6 === 0) {
        setLiveSignals({
          bass: Math.min(1.0, baseBass),
          mid: Math.min(1.0, baseMid),
          treble: Math.min(1.0, baseTreble),
          beat: Math.min(1.0, activePulse),
        });
      }

      // Update camera position from spherical coordinates
      const sph = sphericalRef.current;
      camera.position.x = sph.radius * Math.sin(sph.phi) * Math.sin(sph.theta);
      camera.position.y = sph.radius * Math.cos(sph.phi);
      camera.position.z = sph.radius * Math.sin(sph.phi) * Math.cos(sph.theta);
      camera.lookAt(0, 0, 0);

      // Apply world group depth parallax, distortion, and camera movement sway
      worldGroup.position.z = (depth - 1.0) * 1.5;
      const camReaction = cameraMovement * intensity;
      worldGroup.rotation.x = Math.sin(t * 0.2) * 0.1 * camReaction;
      worldGroup.rotation.z = Math.cos(t * 0.15) * 0.07 * camReaction;

      // Keep world group scale uniform and true to geometry without axis-distorting stretching
      worldGroup.scale.set(1.0, 1.0, 1.0);

      // Construct Mock SceneRenderContext
      const mockContext: SceneRenderContext = {
        features: {
          bassValue: baseBass,
          lowMidValue: baseBass * 0.8,
          midValue: baseMid,
          highMidValue: (baseMid + baseTreble) * 0.5,
          trebleValue: baseTreble,
          energyValue: (baseBass + baseMid + baseTreble) / 3,
          peakEnergy: Math.max(baseBass, activePulse),
          beatPulse: activePulse,
          onsetValue: activePulse,
          spectrum: freqData,
          waveform: waveformData,
          currentTime: t,
          duration: 180,
          isPlaying: isPlayingAudio,
        },
        targets: {
          scalePulse: 1.0,
          rotation: 1.0,
          particleSpeed: 1.0,
          deformation: 1.0,
          cameraMotion: 1.0,
          glowIntensity: 1.0,
        } as any,
        delta: effectiveDelta,
        elapsedTime: t,
        config: { worldId: 'preview' } as any,
        motion: {
          speed,
          intensity,
          depth,
          distortion,
          cameraMovement,
        } as any,
        effects: {} as any,
        camera,
        frequencyData: freqData,
        beatPulse: activePulse,
        energy: (baseBass + baseMid + baseTreble) / 3,
        bass: baseBass,
        mid: baseMid,
        treble: baseTreble,
        waveform: waveformData,
        currentTime: t,
        isPlaying: isPlayingAudio,
      };

      // Call update hook
      try {
        if (scriptInstance && typeof scriptInstance.update === 'function') {
          scriptInstance.update(mockContext, THREE);
        }
      } catch (err: any) {
        setRuntimeError(`Runtime error during update: ${err?.message}`);
      }

      // Wireframe toggle
      if (wireframeMode && worldGroup) {
        worldGroup.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            if (Array.isArray(mesh.material)) {
              mesh.material.forEach((m) => ((m as any).wireframe = true));
            } else if (mesh.material) {
              (mesh.material as any).wireframe = true;
            }
          }
        });
      }

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(renderLoop);
    };

    animationFrameId = requestAnimationFrame(renderLoop);

    // 5. Resize Observer
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries[0] || !renderer || !camera) return;
      const { width, height } = entries[0].contentRect;
      if (width === 0 || height === 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    });
    resizeObserver.observe(container);

    // Cleanup
    return () => {
      isDisposed = true;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();

      try {
        scriptInstance?.dispose?.();
      } catch (e) {
        console.warn('Error disposing script instance:', e);
      }

      if (worldGroup) {
        worldGroup.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.geometry?.dispose();
            if (Array.isArray(mesh.material)) {
              mesh.material.forEach((m) => m.dispose());
            } else if (mesh.material) {
              mesh.material.dispose();
            }
          }
        });
      }

      cameraRef.current = null;
      renderer?.dispose();
    };
  }, [code, isPlayingAudio, wireframeMode]);

  // Mouse interaction for camera orbit
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!interactiveCamera) return;
    isDraggingRef.current = true;
    previousMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current || !interactiveCamera) return;
    const deltaX = e.clientX - previousMousePosRef.current.x;
    const deltaY = e.clientY - previousMousePosRef.current.y;
    previousMousePosRef.current = { x: e.clientX, y: e.clientY };

    const sph = sphericalRef.current;
    sph.theta -= deltaX * 0.008;
    sph.phi = Math.max(0.1, Math.min(Math.PI - 0.1, sph.phi - deltaY * 0.008));
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!interactiveCamera) return;
    e.preventDefault();
    const sph = sphericalRef.current;
    const newRadius = Math.max(2.0, Math.min(18.0, sph.radius + e.deltaY * 0.006));
    sph.radius = newRadius;
    if (onCameraChange) {
      onCameraChange(cameraFov, parseFloat(newRadius.toFixed(1)));
    }
  };

  const resetCameraView = () => {
    sphericalRef.current = {
      theta: 0.3,
      phi: Math.PI / 2.3,
      radius: cameraDistance,
    };
  };

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden rounded-xl bg-gradient-to-b from-[#080b12] to-[#04060a] border border-[#1e2535] shadow-inner select-none ${className}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
      style={{ cursor: interactiveCamera ? (isDraggingRef.current ? 'grabbing' : 'grab') : 'default' }}
    >
      {/* Three.js Canvas */}
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Top Floating Telemetry & Quick Action Controls */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none z-10">
        <div className="flex items-center gap-2 pointer-events-auto">
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-mono text-neutral-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>{fps} FPS</span>
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-sky-300">
            FOV {cameraFov}° • {cameraDistance.toFixed(1)}m
          </span>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setWireframeMode((prev) => !prev)}
            className={`p-1.5 rounded-lg border text-xs transition cursor-pointer backdrop-blur-md ${
              wireframeMode
                ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                : 'bg-black/60 text-neutral-400 hover:text-white border-white/10 hover:border-white/20'
            }`}
            title="Toggle Wireframe Overlay"
          >
            <Eye size={12} />
          </button>

          <button
            type="button"
            onClick={resetCameraView}
            className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-neutral-400 hover:text-white border border-white/10 hover:border-white/20 text-xs transition cursor-pointer backdrop-blur-md"
            title="Reset Camera Angle"
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>

      {/* Runtime Error Banner */}
      {runtimeError && (
        <div className="absolute top-12 left-3 right-3 p-2.5 rounded-lg bg-rose-950/90 border border-rose-500/50 backdrop-blur-md text-rose-200 text-xs flex items-start gap-2 z-20 animate-in fade-in">
          <AlertCircle size={15} className="text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 font-mono text-[11px] leading-tight break-words">
            {runtimeError}
          </div>
        </div>
      )}

      {/* Bottom Floating Audio Reactivity Controls & Frequency Meter */}
      {showAudioControls && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 p-2 rounded-xl bg-black/70 backdrop-blur-md border border-white/10 z-10 flex items-center justify-between gap-2">
          {/* Signal Meters */}
          <div className="flex items-center gap-2 text-[10px] font-mono">
            <div className="flex items-center gap-1">
              <span className="text-neutral-500 text-[9px]">BASS</span>
              <div className="w-10 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, liveSignals.bass * 100)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-neutral-500 text-[9px]">MID</span>
              <div className="w-10 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-indigo-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, liveSignals.mid * 100)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-neutral-500 text-[9px]">TREBLE</span>
              <div className="w-10 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-purple-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, liveSignals.treble * 100)}%` }}
                />
              </div>
            </div>

            <div
              className={`w-2.5 h-2.5 rounded-full border transition-all ${
                liveSignals.beat > 0.4
                  ? 'bg-rose-500 border-rose-300 shadow-[0_0_8px_rgba(244,63,94,0.8)] scale-110'
                  : 'bg-neutral-800 border-neutral-700'
              }`}
              title="Beat Pulse Detection"
            />
          </div>

          {/* Audio Action Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTriggerKick}
              className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition cursor-pointer flex items-center gap-1 ${
                testPulseActive
                  ? 'bg-rose-500 text-white border-rose-400 scale-95 shadow-[0_0_10px_rgba(244,63,94,0.6)]'
                  : 'bg-white/10 hover:bg-white/20 text-neutral-200 border-white/15'
              }`}
              title="Trigger simulated kick attack"
            >
              <Zap size={10} className="text-amber-400" />
              <span>Kick</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPlayingAudio((prev) => !prev)}
              className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition cursor-pointer flex items-center gap-1 ${
                isPlayingAudio
                  ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                  : 'bg-white/5 text-neutral-400 border-white/10 hover:text-white'
              }`}
            >
              {isPlayingAudio ? <Pause size={10} /> : <Play size={10} />}
              <span>{isPlayingAudio ? 'Pulse Active' : 'Muted'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Orbit Helper Watermark */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 text-[9px] text-neutral-500/60 font-mono pointer-events-none">
        Drag to rotate • Scroll to zoom
      </div>
    </div>
  );
};
