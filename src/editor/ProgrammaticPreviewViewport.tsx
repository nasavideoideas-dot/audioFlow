import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import {
  Play,
  Pause,
  RotateCcw,
  Zap,
  Eye,
  Activity,
  AlertCircle,
} from 'lucide-react';
import { ProgrammaticWorldScriptInstance } from '../scenes/programmaticWorldTypes';
import { compileSafeProgrammaticScript } from '../scenes/safeScriptSandbox';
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

  const [isPlayingAudio, setIsPlayingAudio] = useState(true);
  const isPlayingAudioRef = useRef(true);
  isPlayingAudioRef.current = isPlayingAudio;

  const [testPulseActive, setTestPulseActive] = useState(false);
  const [wireframeMode, setWireframeMode] = useState(wireframeOverride);
  const wireframeModeRef = useRef(wireframeOverride);
  wireframeModeRef.current = wireframeMode;

  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  // DOM element refs for direct 60 FPS updates (bypassing React re-renders)
  const fpsBadgeRef = useRef<HTMLSpanElement>(null);
  const telemetryBadgeRef = useRef<HTMLSpanElement>(null);
  const bassMeterRef = useRef<HTMLDivElement>(null);
  const midMeterRef = useRef<HTMLDivElement>(null);
  const trebleMeterRef = useRef<HTMLDivElement>(null);
  const beatDotRef = useRef<HTMLDivElement>(null);

  // Camera spherical coordinates for mouse orbit
  const sphericalRef = useRef<{ theta: number; phi: number; radius: number }>({
    theta: 0.3,
    phi: Math.PI / 2.3,
    radius: cameraDistance,
  });

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const worldGroupRef = useRef<THREE.Group | null>(null);
  const scriptInstanceRef = useRef<ProgrammaticWorldScriptInstance | null>(null);

  // Sync radius with cameraDistance prop
  useEffect(() => {
    sphericalRef.current.radius = cameraDistance;
    if (telemetryBadgeRef.current) {
      telemetryBadgeRef.current.textContent = `FOV ${cameraFov}° • ${cameraDistance.toFixed(1)}m`;
    }
  }, [cameraDistance, cameraFov]);

  // Sync camera FOV dynamically without rebuilding WebGL context
  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.fov = cameraFov;
      cameraRef.current.updateProjectionMatrix();
    }
    if (telemetryBadgeRef.current) {
      telemetryBadgeRef.current.textContent = `FOV ${cameraFov}° • ${sphericalRef.current.radius.toFixed(1)}m`;
    }
  }, [cameraFov]);

  const isDraggingRef = useRef(false);
  const previousMousePosRef = useRef({ x: 0, y: 0 });
  const pulseTriggerRef = useRef(0);
  const wheelThrottleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Trigger audio test kick
  const handleTriggerKick = useCallback(() => {
    pulseTriggerRef.current = 1.0;
    setTestPulseActive(true);
    setTimeout(() => setTestPulseActive(false), 200);
  }, []);

  // Toggle wireframe mode directly on materials without rebuilding WebGL context
  const handleToggleWireframe = useCallback(() => {
    setWireframeMode((prev) => {
      const next = !prev;
      wireframeModeRef.current = next;
      if (worldGroupRef.current) {
        worldGroupRef.current.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            if (Array.isArray(mesh.material)) {
              mesh.material.forEach((m) => ((m as any).wireframe = next));
            } else if (mesh.material) {
              (mesh.material as any).wireframe = next;
            }
          }
        });
      }
      return next;
    });
  }, []);

  // 1. One-time WebGL Renderer, Scene, Lighting & Animation Loop Setup
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let worldGroup: THREE.Group | null = null;
    let animationFrameId: number | null = null;
    let isDisposed = false;

    // Context loss handler to prevent browser from blocking WebGL on context eviction
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      console.warn('ProgrammaticPreviewViewport: WebGL context lost prevented to allow recovery.');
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
        console.warn('Primary WebGL creation failed in programmatic viewport, retrying with conservative fallback:', e1);
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: false,
          alpha: false,
          powerPreference: 'low-power',
        });
      }
      // Cap pixel ratio to 1.5 to prevent GPU fill-rate exhaustion
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      const width = container.clientWidth || 400;
      const height = container.clientHeight || 300;
      renderer.setSize(width, height, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;

      scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x06080d, 0.025);

      camera = new THREE.PerspectiveCamera(cameraFov, width / height, 0.1, 100);
      cameraRef.current = camera;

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

      rendererRef.current = renderer;
      sceneRef.current = scene;
      worldGroupRef.current = worldGroup;
    } catch (e: any) {
      setRuntimeError('Could not initialize WebGL renderer: ' + (e?.message || ''));
      return;
    }

    // Audio frequency & waveform buffers
    const freqData = new Float32Array(64);
    const waveformData = new Float32Array(128);

    let lastTime = performance.now();
    let frameCount = 0;
    let fpsTimer = performance.now();
    let meterTimer = performance.now();
    let simulatedElapsed = 0;

    // High performance render loop
    const renderLoop = (now: number) => {
      if (isDisposed || !renderer || !scene || !camera || !worldGroup) return;

      // Skip frame if container is hidden (e.g. inactive tab) or document is hidden
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0 || (typeof document !== 'undefined' && document.hidden)) {
        animationFrameId = requestAnimationFrame(renderLoop);
        return;
      }

      const delta = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      simulatedElapsed += delta;

      // FPS tracking (updates DOM directly every 1000ms, no React re-render)
      frameCount++;
      if (now - fpsTimer >= 1000) {
        if (fpsBadgeRef.current) {
          fpsBadgeRef.current.textContent = `${frameCount} FPS`;
        }
        frameCount = 0;
        fpsTimer = now;
      }

      // Smooth camera position from spherical coordinates
      const sph = sphericalRef.current;
      const cx = sph.radius * Math.sin(sph.phi) * Math.sin(sph.theta);
      const cy = sph.radius * Math.cos(sph.phi);
      const cz = sph.radius * Math.sin(sph.phi) * Math.cos(sph.theta);
      camera.position.set(cx, cy, cz);
      camera.lookAt(0, 0, 0);

      // Audio simulation calculation
      const isAudioRunning = isPlayingAudioRef.current;
      const rawSens = audioSensitivitiesRef.current as any;
      const bassSens = Number.isFinite(rawSens?.bassSensitivity)
        ? rawSens.bassSensitivity
        : (Number.isFinite(rawSens?.bass) ? rawSens.bass : 1.0);
      const midSens = Number.isFinite(rawSens?.midSensitivity)
        ? rawSens.midSensitivity
        : (Number.isFinite(rawSens?.mid) ? rawSens.mid : 1.0);
      const trebleSens = Number.isFinite(rawSens?.trebleSensitivity)
        ? rawSens.trebleSensitivity
        : (Number.isFinite(rawSens?.treble) ? rawSens.treble : 1.0);
      const beatSens = Number.isFinite(rawSens?.beatSensitivity)
        ? rawSens.beatSensitivity
        : (Number.isFinite(rawSens?.beat) ? rawSens.beat : 1.0);
      const overallSens = Number.isFinite(rawSens?.overall) ? rawSens.overall : 1.0;

      let baseBass = 0;
      let baseMid = 0;
      let baseTreble = 0;
      let activePulse = 0;

      if (isAudioRunning) {
        const t = simulatedElapsed;
        baseBass = Math.max(0, (Math.sin(t * 3.5) * 0.5 + 0.5) * 0.7 * bassSens * overallSens);
        baseMid = Math.max(0, (Math.cos(t * 5.2) * 0.5 + 0.5) * 0.6 * midSens * overallSens);
        baseTreble = Math.max(0, (Math.sin(t * 8.0 + 1.2) * 0.5 + 0.5) * 0.55 * trebleSens * overallSens);

        // Decay simulated trigger kick
        if (pulseTriggerRef.current > 0.01) {
          activePulse = pulseTriggerRef.current;
          pulseTriggerRef.current *= 0.88;
          baseBass = Math.min(1.0, baseBass + activePulse * 0.6);
        } else {
          pulseTriggerRef.current = 0;
          activePulse = Math.max(0, Math.sin(t * 3.5) > 0.85 ? 0.9 * beatSens : 0);
        }
      }

      // Safeguard all simulated values against NaN
      baseBass = Number.isFinite(baseBass) ? Math.max(0, Math.min(2.5, baseBass)) : 0;
      baseMid = Number.isFinite(baseMid) ? Math.max(0, Math.min(2.5, baseMid)) : 0;
      baseTreble = Number.isFinite(baseTreble) ? Math.max(0, Math.min(2.5, baseTreble)) : 0;
      activePulse = Number.isFinite(activePulse) ? Math.max(0, Math.min(2.5, activePulse)) : 0;

      // Update UI meter bars directly (every ~60ms) without triggering React re-renders
      if (now - meterTimer >= 60) {
        meterTimer = now;
        if (bassMeterRef.current) {
          bassMeterRef.current.style.width = `${Math.min(100, baseBass * 100)}%`;
        }
        if (midMeterRef.current) {
          midMeterRef.current.style.width = `${Math.min(100, baseMid * 100)}%`;
        }
        if (trebleMeterRef.current) {
          trebleMeterRef.current.style.width = `${Math.min(100, baseTreble * 100)}%`;
        }
        if (beatDotRef.current) {
          if (activePulse > 0.4) {
            beatDotRef.current.className =
              'w-2.5 h-2.5 rounded-full border bg-rose-500 border-rose-300 shadow-[0_0_8px_rgba(244,63,94,0.8)] scale-110 transition-all';
          } else {
            beatDotRef.current.className =
              'w-2.5 h-2.5 rounded-full border bg-neutral-800 border-neutral-700 transition-all';
          }
        }
      }

      // Populate frequency array for script
      for (let i = 0; i < 64; i++) {
        if (i < 16) {
          freqData[i] = baseBass * (0.8 + Math.sin(simulatedElapsed * 6 + i) * 0.2);
        } else if (i < 40) {
          freqData[i] = baseMid * (0.8 + Math.cos(simulatedElapsed * 9 + i) * 0.2);
        } else {
          freqData[i] = baseTreble * (0.8 + Math.sin(simulatedElapsed * 14 + i) * 0.2);
        }
      }

      // Execute script update lifecycle
      const activeScript = scriptInstanceRef.current;
      if (activeScript && typeof activeScript.update === 'function') {
        const safeDelta = Number.isFinite(delta) ? delta : 0.016;
        const safeElapsed = Number.isFinite(simulatedElapsed) ? simulatedElapsed : 0;
        const safeEnergy = (baseBass * 1.5 + baseMid + baseTreble * 0.8) / 3;

        const renderCtx: SceneRenderContext = {
          features: {
            bassValue: baseBass,
            lowMidValue: (baseBass + baseMid) / 2,
            midValue: baseMid,
            highMidValue: (baseMid + baseTreble) / 2,
            trebleValue: baseTreble,
            energyValue: safeEnergy,
            peakEnergy: activePulse,
            beatPulse: activePulse,
            onsetValue: activePulse * 0.8,
            spectrum: freqData,
            waveform: waveformData,
            currentTime: safeElapsed,
            duration: 180,
            isPlaying: isPlayingAudioRef.current,
          },
          targets: {
            deformation: baseBass * 1.5,
            particleSpeed: 1.0 + baseMid * 1.5,
            glowIntensity: baseBass * 1.2,
            cameraMotion: 0.5,
            scalePulse: activePulse,
            rotation: 0.5 + baseMid * 0.8,
            depth: 0.5,
            colorShift: baseTreble * 0.2,
          },
          delta: safeDelta,
          elapsedTime: safeElapsed,
          config: {} as any,
          motion: motionConfigRef.current || {
            speed: 1.0,
            smoothing: 0.8,
            shakeAmount: 0,
            rotationSpeed: 0.5,
            beatInfluence: 0.8,
            transitionMode: 'continuous',
          },
          effects: {} as any,
          camera,
          frequencyData: freqData,
          beatPulse: activePulse,
          energy: safeEnergy,
          bass: baseBass,
          mid: baseMid,
          treble: baseTreble,
          waveform: waveformData,
          currentTime: safeElapsed,
          isPlaying: isPlayingAudioRef.current,
        };

        try {
          activeScript.update(renderCtx, THREE);
        } catch (err: any) {
          console.warn('Script runtime error during update:', err);
        }
      }

      // Sanitize all geometry positions in worldGroup before rendering to prevent NaN computeBoundingSphere errors
      if (worldGroup) {
        worldGroup.traverse((obj: any) => {
          const geom = obj.geometry;
          if (geom && geom.attributes && geom.attributes.position) {
            const posAttr = geom.attributes.position;
            const arr = posAttr.array;
            if (arr && arr.length > 0) {
              let hasNaN = false;
              for (let i = 0; i < arr.length; i++) {
                if (!Number.isFinite(arr[i])) {
                  arr[i] = 0;
                  hasNaN = true;
                }
              }
              if (hasNaN) {
                posAttr.needsUpdate = true;
              }
            }
          }
        });
      }

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(renderLoop);
    };

    animationFrameId = requestAnimationFrame(renderLoop);

    // Resize Observer to adapt aspect ratio and viewport buffer size with rAF debouncing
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

      try {
        scriptInstanceRef.current?.dispose?.();
      } catch (e) {
        console.warn('Error disposing script instance:', e);
      }
      scriptInstanceRef.current = null;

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
      if (renderer) {
        renderer.dispose();
      }
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      rendererRef.current = null;
      sceneRef.current = null;
      worldGroupRef.current = null;
    };
  }, []); // Mounted once: stable WebGL context and persistent render loop

  // 2. Dynamic Script Compilation without Destroying WebGL Context
  useEffect(() => {
    const worldGroup = worldGroupRef.current;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    if (!worldGroup || !renderer || !scene) return;

    try {
      // Safely dispose old script instance
      if (scriptInstanceRef.current?.dispose) {
        try {
          scriptInstanceRef.current.dispose();
        } catch (e) {
          console.warn('Error during previous script disposal:', e);
        }
      }
      scriptInstanceRef.current = null;

      // Clean up previous children inside worldGroup
      while (worldGroup.children.length > 0) {
        const child = worldGroup.children[0];
        worldGroup.remove(child);
        child.traverse((obj) => {
          const anyObj = obj as any;
          if (anyObj.geometry) {
            try {
              anyObj.geometry.dispose?.();
            } catch {}
          }
          if (Array.isArray(anyObj.material)) {
            anyObj.material.forEach((mat: any) => {
              try {
                mat?.dispose?.();
              } catch {}
            });
          } else if (anyObj.material) {
            try {
              anyObj.material.dispose?.();
            } catch {}
          }
        });
      }

      // Compile & initialize new script inside hardened sandbox
      const instance = compileSafeProgrammaticScript(code);

      instance.init(worldGroup, renderer, scene, THREE);
      scriptInstanceRef.current = instance;

      // Apply wireframe override if active
      if (wireframeModeRef.current) {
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

      setRuntimeError(null);
    } catch (err: any) {
      setRuntimeError(err?.message || 'Failed to initialize script');
    }
  }, [code]);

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

    if (telemetryBadgeRef.current) {
      telemetryBadgeRef.current.textContent = `FOV ${cameraFov}° • ${newRadius.toFixed(1)}m`;
    }

    if (onCameraChange) {
      if (!wheelThrottleTimeoutRef.current) {
        wheelThrottleTimeoutRef.current = setTimeout(() => {
          wheelThrottleTimeoutRef.current = null;
          onCameraChange(cameraFov, parseFloat(sphericalRef.current.radius.toFixed(1)));
        }, 50);
      }
    }
  };

  const resetCameraView = () => {
    sphericalRef.current = {
      theta: 0.3,
      phi: Math.PI / 2.3,
      radius: cameraDistance,
    };
    if (telemetryBadgeRef.current) {
      telemetryBadgeRef.current.textContent = `FOV ${cameraFov}° • ${cameraDistance.toFixed(1)}m`;
    }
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
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/60 border border-white/10 text-[10px] font-mono text-neutral-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span ref={fpsBadgeRef}>60 FPS</span>
          </span>

          <span
            ref={telemetryBadgeRef}
            className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/60 border border-white/10 text-sky-300"
          >
            FOV {cameraFov}° • {cameraDistance.toFixed(1)}m
          </span>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={handleToggleWireframe}
            className={`p-1.5 rounded-lg border text-xs transition cursor-pointer ${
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
            className="p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-neutral-400 hover:text-white border border-white/10 hover:border-white/20 text-xs transition cursor-pointer"
            title="Reset Camera Angle"
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>

      {/* Runtime Error Banner */}
      {runtimeError && (
        <div className="absolute top-12 left-3 right-3 p-2.5 rounded-lg bg-rose-950/90 border border-rose-500/50 text-rose-200 text-xs flex items-start gap-2 z-20 animate-in fade-in">
          <AlertCircle size={15} className="text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 font-mono text-[11px] leading-tight break-words">
            {runtimeError}
          </div>
        </div>
      )}

      {/* Bottom Floating Audio Reactivity Controls & Frequency Meter */}
      {showAudioControls && (
        <div className="absolute bottom-2.5 left-2.5 right-2.5 p-2 rounded-xl bg-black/70 border border-white/10 z-10 flex items-center justify-between gap-2">
          {/* Signal Meters */}
          <div className="flex items-center gap-2 text-[10px] font-mono">
            <div className="flex items-center gap-1">
              <span className="text-neutral-500 text-[9px]">BASS</span>
              <div className="w-10 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  ref={bassMeterRef}
                  className="h-full bg-sky-400 transition-all duration-75"
                  style={{ width: '0%' }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-neutral-500 text-[9px]">MID</span>
              <div className="w-10 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  ref={midMeterRef}
                  className="h-full bg-indigo-400 transition-all duration-75"
                  style={{ width: '0%' }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1">
              <span className="text-neutral-500 text-[9px]">TREBLE</span>
              <div className="w-10 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  ref={trebleMeterRef}
                  className="h-full bg-purple-400 transition-all duration-75"
                  style={{ width: '0%' }}
                />
              </div>
            </div>

            <div
              ref={beatDotRef}
              className="w-2.5 h-2.5 rounded-full border bg-neutral-800 border-neutral-700 transition-all"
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
