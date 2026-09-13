import React, { useRef, useEffect, useState, useCallback } from 'react';
import { audioEngine } from '../audio/AudioEngine';
import { MappingEngine, EvaluatedTargets } from '../mappings/MappingEngine';
import { projectDb, createDefaultProject } from '../projects/projectDb';
import {
  AudioFeatures,
  AudioSensitivities,
  EffectsConfig,
  ExportConfig,
  MotionConfig,
  Project,
  SceneConfig,
  TextOverlayConfig,
  TimelineMarker,
  WorldId,
} from '../types';
import { PRESETS } from '../presets/presetsData';
import { TopNav } from './TopNav';
import { SettingsPanel } from './SettingsPanel';
import { Timeline } from '../timeline/Timeline';
import { AudioMappingModal } from './AudioMappingModal';
import { ProjectsModal } from '../components/ProjectsModal';
import { ExportModal } from './ExportModal';
import { coerceExportConfig } from '../export/exportConstraints';
import { ShaderLibraryModal } from './ShaderLibraryModal';
import { Globe, Upload, Tv, Smartphone, Square, Maximize2, RotateCcw, RefreshCw, AlertCircle, X } from 'lucide-react';
import { SceneManager } from '../renderer/SceneManager';
import { VISUAL_WORLDS, findWorldMetadata, getDefaultCameraHint } from '../scenes/sceneRegistry';
import { TextOverlay } from './TextOverlay';
import { validateAudioFile } from '../utils/audioValidator';

interface EditorViewProps {
  initialWorldId?: WorldId;
  initialAudioFile?: File | null;
  initialDemoId?: string | null;
}

export const EditorView: React.FC<EditorViewProps> = ({
  initialWorldId,
  initialAudioFile,
  initialDemoId,
}) => {
  // Canvas and Renderer Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneManagerRef = useRef<SceneManager | null>(null);
  const animationFrameIdRef = useRef<number | null>(null);
  const mappingEngineRef = useRef<MappingEngine>(new MappingEngine());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Viewport Aspect Ratio Framing State
  const [viewportFraming, setViewportFraming] = useState<'match-export' | '16:9' | '9:16' | '1:1' | 'full'>('match-export');
  const dragCounterRef = useRef(0);

  // WebGL Context Loss & Recovery States
  const [webglError, setWebglError] = useState<string | null>(null);
  const [canvasKey, setCanvasKey] = useState(0);
  const [isRecoveringWebgl, setIsRecoveringWebgl] = useState(false);
  const canvasAutoRetryRef = useRef(0);
  const [audioNotification, setAudioNotification] = useState<string | null>(null);

  const handleRecoverWebgl = () => {
    setIsRecoveringWebgl(true);
    setWebglError(null);
    canvasAutoRetryRef.current = 0;
    setTimeout(() => {
      setCanvasKey((k) => k + 1);
      setIsRecoveringWebgl(false);
    }, 150);
  };

  // Project state - restored from browser localStorage if available
  const [project, setProject] = useState<Project>(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedSession = localStorage.getItem('audioflow_active_session_project');
        if (savedSession) {
          const parsed = JSON.parse(savedSession);
          if (parsed && parsed.id && parsed.sceneConfig) {
            if (initialWorldId) {
              parsed.sceneConfig.worldId = initialWorldId;
            }
            return parsed;
          }
        }
      } catch (err) {
        console.warn('Failed to restore active session project from localStorage:', err);
      }
    }
    const p = createDefaultProject();
    if (initialWorldId) {
      p.sceneConfig.worldId = initialWorldId;
    }
    return p;
  });

  // Project Ref to ensure 60fps render loop always has latest scene, camera, audio and color configs
  const projectRef = useRef<Project>(project);
  projectRef.current = project;

  // Undo / Redo History
  const [history, setHistory] = useState<Project[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Audio Playback reactive states
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(32);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLooping, setIsLooping] = useState(true);
  const [waveformData, setWaveformData] = useState<Float32Array | null>(null);
  const [currentBeatPulse, setCurrentBeatPulse] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Features and targets state for external consumers
  const [currentFeatures, setCurrentFeatures] = useState<AudioFeatures>(() =>
    audioEngine.getFeatures(project.audioSensitivities)
  );
  const [currentTargets, setCurrentTargets] = useState<EvaluatedTargets>(() =>
    mappingEngineRef.current.evaluate(currentFeatures)
  );

  // Modals & UI Toggles
  const [isSettingsOpen, setIsSettingsOpen] = useState(true);
  const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);
  const [isProjectsModalOpen, setIsProjectsModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isShaderLibraryOpen, setIsShaderLibraryOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [allProjects, setAllProjects] = useState<Project[]>([]);

  // Stale-closure safe refs for modals and export pipelines
  const isExportModalOpenRef = useRef(isExportModalOpen);
  isExportModalOpenRef.current = isExportModalOpen;
  const isOfflineRenderingRef = useRef(false);
  const isRealtimeExportingRef = useRef(false);
  const isModalActiveRef = useRef(false);

  // Push history snapshot for undo/redo
  const pushHistory = useCallback((proj: Project) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      return [...sliced, JSON.parse(JSON.stringify(proj))].slice(-25); // max 25 history steps
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 24));
  }, [historyIndex]);

  // Update project and trigger autosave to IndexedDB & localStorage session cache
  const updateProject = useCallback((updater: (prev: Project) => Project, pushToHistory = true) => {
    setProject((prev) => {
      const next = updater(prev);
      projectRef.current = next;
      if (pushToHistory) {
        pushHistory(prev);
      }
      projectDb.saveProject(next);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('audioflow_active_session_project', JSON.stringify(next));
        } catch (err) {
          console.warn('Failed to cache session project to localStorage:', err);
        }
      }
      return next;
    });
  }, [pushHistory]);

  // Load project from IndexedDB
  const loadProject = async (id: string) => {
    const found = await projectDb.getProject(id);
    if (found) {
      projectRef.current = found;
      setProject(found);
      mappingEngineRef.current.setRules(found.mappings);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('audioflow_active_session_project', JSON.stringify(found));
        } catch (err) {
          console.warn('Failed to cache loaded project to localStorage:', err);
        }
      }
    }
  };

  // Refresh projects list
  const refreshProjects = async () => {
    const list = await projectDb.getAllProjects();
    setAllProjects(list);
  };

  // 1. Initialize Audio on mount
  useEffect(() => {
    // Initial audio load
    const setupAudio = async () => {
      try {
        if (initialAudioFile) {
          await audioEngine.loadFile(initialAudioFile);
        } else if (initialDemoId) {
          await audioEngine.loadDemoTrack(initialDemoId);
        } else {
          await audioEngine.loadDemoTrack('cyber-drop');
        }
      } catch (err: any) {
        console.warn('Initial audio load failed, falling back to cyber-drop demo track:', err);
        try {
          await audioEngine.loadDemoTrack('cyber-drop');
        } catch {}
      }

      setDuration(audioEngine.getDuration());
      setWaveformData(audioEngine.getWaveformData());
      const meta = audioEngine.getTrackMeta();
      updateProject((prev) => ({
        ...prev,
        audioFileName: meta.fileName,
        audioDuration: meta.duration,
        textConfig: {
          ...prev.textConfig,
          songTitle: meta.title,
          artist: meta.artist,
        },
      }), false);
    };
    setupAudio();

    // Subscribe to audio engine state updates
    const unsub = audioEngine.subscribe(() => {
      setCurrentTime(audioEngine.getCurrentTime());
      setDuration(audioEngine.getDuration());
      setIsPlaying(audioEngine.getIsPlaying());
      setIsLooping(audioEngine.getLoop());
      setWaveformData(audioEngine.getWaveformData());
    });

    // Save project initial record
    projectDb.saveProject(project);
    refreshProjects();

    return () => {
      unsub();
      audioEngine.stop();
    };
  }, []);

  // Initialize Three.js SceneManager and 60fps audio reactivity render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let manager: SceneManager | null = null;
    try {
      manager = new SceneManager(canvas);
      sceneManagerRef.current = manager;

      // Sync interactive scroll wheel / touch pinch zoom to project state
      manager.onCameraDistanceChange = (newDist: number) => {
        updateProject((prev) => ({
          ...prev,
          sceneConfig: {
            ...prev.sceneConfig,
            cameraDistance: newDist,
          },
        }), false);
      };

      manager.setWorld(project.sceneConfig.worldId);
      setWebglError(null);
      canvasAutoRetryRef.current = 0;
    } catch (err: any) {
      console.error('Failed to initialize 3D SceneManager:', err);
      if (canvasAutoRetryRef.current < 2) {
        canvasAutoRetryRef.current += 1;
        console.warn('Attempting automatic canvas reset to clear stale context...');
        setCanvasKey((k) => k + 1);
        return;
      }
      const msg = err?.message || 'WebGL context could not be created by the browser.';
      setWebglError(msg);
      return;
    }

    // Context loss & restoration event listeners
    const onContextLost = () => {
      setWebglError('WebGL context was suspended or lost by your browser GPU.');
    };
    const onContextRestored = () => {
      setWebglError(null);
      if (sceneManagerRef.current) {
        sceneManagerRef.current.setWorld(projectRef.current.sceneConfig.worldId);
      }
    };

    const onModalActive = (e: Event) => {
      const customEvent = e as CustomEvent<{ open: boolean }>;
      isModalActiveRef.current = !!customEvent.detail?.open;
    };

    window.addEventListener('audioflow:webgl-context-lost', onContextLost);
    window.addEventListener('audioflow:webgl-context-restored', onContextRestored);
    window.addEventListener('audioflow:modal-active', onModalActive);

    // Resize observer with rAF scheduling to eliminate ResizeObserver loop notifications
    let resizeRaf: number | null = null;
    let lastW = 0;
    let lastH = 0;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) return;
      if (Math.abs(width - lastW) < 0.5 && Math.abs(height - lastH) < 0.5) return;

      if (resizeRaf !== null) {
        cancelAnimationFrame(resizeRaf);
      }
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        lastW = width;
        lastH = height;
        manager?.resize(width, height);
      });
    });
    resizeObserver.observe(canvas.parentElement || canvas);

    let lastTime = performance.now();
    let elapsed = 0;
    let lastTimeUpdate = 0;
    let lastRenderedTime = 0;
    let lastBeatPulse = 0;

    const loop = (time: number) => {
      // Suspend background loop completely during offline export rendering, modal occlusion, or background visibility loss
      const isPaused =
        isOfflineRenderingRef.current ||
        (!isRealtimeExportingRef.current && (isModalActiveRef.current || isExportModalOpenRef.current)) ||
        (typeof document !== 'undefined' && document.hidden);
      if (isPaused) {
        lastTime = time;
        animationFrameIdRef.current = requestAnimationFrame(loop);
        return;
      }

      const delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;
      elapsed += delta;

      const currentProject = projectRef.current;

      // Extract real-time audio features
      const features: AudioFeatures = audioEngine.getFeatures(currentProject.audioSensitivities);
      
      // Throttle currentTime state updates to ~12 FPS (every 80ms) for timeline UI, or immediately if jump/seek occurs
      const now = performance.now();
      if (now - lastTimeUpdate >= 80 || Math.abs(features.currentTime - lastRenderedTime) > 0.5) {
        lastTimeUpdate = now;
        lastRenderedTime = features.currentTime;
        setCurrentTime(features.currentTime);
      }

      // Throttle beat pulse for TextOverlay to when pulse changes significantly or drops to 0
      if (Math.abs(features.beatPulse - lastBeatPulse) > 0.08 || (features.beatPulse === 0 && lastBeatPulse !== 0)) {
        lastBeatPulse = features.beatPulse;
        setCurrentBeatPulse(features.beatPulse);
      }

      // Evaluate dynamic audio mappings
      const targets = mappingEngineRef.current.evaluate(features);

      // Render Three.js frame only when scene is visible and not occluded by modal
      if (sceneManagerRef.current && !sceneManagerRef.current.isContextLost) {
        sceneManagerRef.current.render(
          features,
          targets,
          delta,
          elapsed,
          currentProject.sceneConfig,
          currentProject.motionConfig,
          currentProject.effectsConfig
        );
      }

      animationFrameIdRef.current = requestAnimationFrame(loop);
    };

    animationFrameIdRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('audioflow:webgl-context-lost', onContextLost);
      window.removeEventListener('audioflow:webgl-context-restored', onContextRestored);
      window.removeEventListener('audioflow:modal-active', onModalActive);
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
      if (resizeRaf !== null) {
        cancelAnimationFrame(resizeRaf);
      }
      resizeObserver.disconnect();
      if (manager) {
        manager.dispose();
      }
      sceneManagerRef.current = null;
    };
  }, [canvasKey]);

  // Update active 3D world when worldId changes
  useEffect(() => {
    if (sceneManagerRef.current) {
      sceneManagerRef.current.setWorld(project.sceneConfig.worldId);
    }
  }, [project.sceneConfig.worldId]);

  // Sync audio mappings
  useEffect(() => {
    mappingEngineRef.current.setRules(project.mappings);
  }, [project.mappings]);

  // Undo / Redo handlers
  const handleUndo = () => {
    if (historyIndex > 0) {
      const prev = history[historyIndex - 1];
      setHistoryIndex(historyIndex - 1);
      setProject(prev);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const next = history[historyIndex + 1];
      setHistoryIndex(historyIndex + 1);
      setProject(next);
    }
  };

  // Preset selection
  const handleSelectPreset = (presetId: string) => {
    const found = PRESETS.find((p) => p.id === presetId);
    if (!found) return;

    updateProject((prev) => ({
      ...prev,
      visualPreset: presetId,
      sceneConfig: {
        ...prev.sceneConfig,
        worldId: found.worldId,
        ...found.scene,
      },
      audioSensitivities: {
        ...prev.audioSensitivities,
        ...found.audio,
      },
      motionConfig: {
        ...prev.motionConfig,
        ...found.motion,
      },
      effectsConfig: {
        ...prev.effectsConfig,
        ...found.effects,
      },
    }));
  };

  // Fullscreen toggle
  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  // Marker creation
  const handleAddMarker = (timeSec: number) => {
    const labels = ['Intro', 'Verse', 'Build', 'Drop', 'Outro'];
    const label = labels[project.markers.length % labels.length];
    const colors = ['#38bdf8', '#818cf8', '#f59e0b', '#ef4444', '#a855f7'];
    const color = colors[project.markers.length % colors.length];

    const newMarker: TimelineMarker = {
      id: 'm_' + Math.random().toString(36).substring(2, 7),
      time: Math.round(timeSec * 10) / 10,
      label,
      color,
    };

    updateProject((prev) => ({
      ...prev,
      markers: [...prev.markers, newMarker].sort((a, b) => a.time - b.time),
    }));
  };

  // Audio Upload & Switching Handlers
  const handleLoadAudioFile = async (file: File) => {
    // Validate file size and audio header signatures
    const validation = await validateAudioFile(file);
    if (!validation.valid) {
      setAudioNotification(validation.error || 'Invalid audio file.');
      setTimeout(() => setAudioNotification(null), 6000);
      return;
    }

    try {
      await audioEngine.loadFile(file);
      const meta = audioEngine.getTrackMeta();
      updateProject((prev) => ({
        ...prev,
        audioFileName: meta.fileName,
        audioDuration: meta.duration,
        textConfig: {
          ...prev.textConfig,
          songTitle: meta.title,
          artist: meta.artist,
        },
      }));
      setDuration(audioEngine.getDuration());
      setWaveformData(audioEngine.getWaveformData());
      audioEngine.play();
      setAudioNotification(null);
    } catch (err: any) {
      console.error('Failed to load audio file:', err);
      setAudioNotification('Could not decode audio file. Please ensure it is a valid MP3, WAV, FLAC, or AAC track.');
      setTimeout(() => setAudioNotification(null), 6000);
    }
  };

  const handleSelectDemoTrack = async (demoId: string) => {
    try {
      await audioEngine.loadDemoTrack(demoId);
      const meta = audioEngine.getTrackMeta();
      updateProject((prev) => ({
        ...prev,
        audioFileName: meta.fileName,
        audioDuration: meta.duration,
        textConfig: {
          ...prev.textConfig,
          songTitle: meta.title,
          artist: meta.artist,
        },
      }));
      setDuration(audioEngine.getDuration());
      setWaveformData(audioEngine.getWaveformData());
      audioEngine.play();
    } catch (err) {
      console.error('Failed to switch demo track:', err);
    }
  };

  const triggerAudioUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleLoadAudioFile(e.target.files[0]);
      e.target.value = '';
    }
  };

  // Drag and Drop Audio File Handlers
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      setIsDraggingFile(false);
      dragCounterRef.current = 0;
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    dragCounterRef.current = 0;
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('audio/') || /\.(mp3|wav|ogg|flac|m4a|aac)$/i.test(file.name)) {
        await handleLoadAudioFile(file);
      }
    }
  };

  return (
    <div
      id="audioflow-editor-root"
      className="flex flex-col h-screen w-screen bg-[#07080a] text-white overflow-hidden select-none"
    >
      {/* Top Navigation */}
      <TopNav
        projectName={project.name}
        activeWorldId={project.sceneConfig.worldId}
        activePresetId={project.visualPreset}
        audioTrackTitle={audioEngine.getTrackMeta().title}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        isFullscreen={isFullscreen}
        onUpdateProjectName={(name) => updateProject((prev) => ({ ...prev, name }))}
        onSelectWorld={(worldId) =>
          updateProject((prev) => ({
            ...prev,
            sceneConfig: { ...prev.sceneConfig, worldId },
          }))
        }
        onSelectPreset={handleSelectPreset}
        onUploadAudio={triggerAudioUpload}
        onSelectDemoTrack={handleSelectDemoTrack}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenProjects={() => {
          refreshProjects();
          setIsProjectsModalOpen(true);
        }}
        onNewProject={() => {
          const fresh = createDefaultProject();
          projectDb.saveProject(fresh);
          setProject(fresh);
          refreshProjects();
        }}
        onOpenMapping={() => setIsMappingModalOpen(true)}
        onOpenShaderLibrary={() => setIsShaderLibraryOpen(true)}
        onOpenExport={() => setIsExportModalOpen(true)}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleSettings={() => setIsSettingsOpen(!isSettingsOpen)}
        isSettingsOpen={isSettingsOpen}
      />

      {/* Main Workspace (3D Viewport + Inspector) */}
      <div className="flex-1 flex relative overflow-hidden">
        {/* Central 3D Canvas Area */}
        <div
          id="visualizer-viewport-container"
          className="flex-1 relative h-full bg-[#030406] overflow-hidden flex items-center justify-center p-2 sm:p-4"
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {/* Viewport Info & Aspect Ratio Framing HUD */}
          <div className="absolute top-4 left-4 z-20 flex items-center gap-2 pointer-events-auto">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-md border border-white/10 text-xs text-white/90 shadow-lg select-none">
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-medium">
                {findWorldMetadata(project.sceneConfig.worldId)?.name || 'Custom World'}
              </span>
              {project.sceneConfig.worldId === 'shader-library' && project.sceneConfig.shaderTemplate?.activeTemplate && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30 uppercase">
                  {project.sceneConfig.shaderTemplate.activeTemplate}
                </span>
              )}
            </div>

            {/* Viewport Aspect Ratio Framing Selector */}
            <div className="relative group">
              <button
                type="button"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/10 text-xs text-white/80 transition-colors cursor-pointer shadow-lg"
                title="Aspect Ratio Framing (matches export dimensions)"
              >
                {project.exportConfig.aspectRatio === '9:16' ? (
                  <Smartphone className="w-3.5 h-3.5 text-sky-400" />
                ) : project.exportConfig.aspectRatio === '1:1' ? (
                  <Square className="w-3.5 h-3.5 text-sky-400" />
                ) : viewportFraming === 'full' ? (
                  <Maximize2 className="w-3.5 h-3.5 text-neutral-400" />
                ) : (
                  <Tv className="w-3.5 h-3.5 text-sky-400" />
                )}
                <span className="font-medium text-xs">
                  {viewportFraming === 'full'
                    ? 'Full Viewport'
                    : `${project.exportConfig.aspectRatio} ${
                        project.exportConfig.aspectRatio === '9:16'
                          ? '(9:16)'
                          : project.exportConfig.aspectRatio === '16:9'
                          ? '(16:9)'
                          : '(1:1)'
                      }`}
                </span>
              </button>
              <div className="hidden group-hover:block group-focus-within:block absolute top-full left-0 mt-1 w-52 py-1.5 bg-[#0e1217] border border-white/10 rounded-xl shadow-2xl z-30">
                <div className="px-3 py-1 text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Framing Format
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setViewportFraming('match-export');
                    updateProject((prev) => ({
                      ...prev,
                      exportConfig: { ...prev.exportConfig, aspectRatio: '16:9' },
                    }));
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-white/5 cursor-pointer ${
                    viewportFraming !== 'full' && project.exportConfig.aspectRatio === '16:9'
                      ? 'bg-sky-500/10 text-sky-300 font-medium'
                      : 'text-white/80'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Tv className="w-3.5 h-3.5" />
                    <span>16:9 Landscape</span>
                  </div>
                  <span className="text-[10px] text-neutral-500">YouTube</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewportFraming('match-export');
                    updateProject((prev) => ({
                      ...prev,
                      exportConfig: { ...prev.exportConfig, aspectRatio: '9:16' },
                    }));
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-white/5 cursor-pointer ${
                    viewportFraming !== 'full' && project.exportConfig.aspectRatio === '9:16'
                      ? 'bg-sky-500/10 text-sky-300 font-medium'
                      : 'text-white/80'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>9:16 Vertical</span>
                  </div>
                  <span className="text-[10px] text-neutral-500">Reels/TikTok</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewportFraming('match-export');
                    updateProject((prev) => ({
                      ...prev,
                      exportConfig: { ...prev.exportConfig, aspectRatio: '1:1' },
                    }));
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-white/5 cursor-pointer ${
                    viewportFraming !== 'full' && project.exportConfig.aspectRatio === '1:1'
                      ? 'bg-sky-500/10 text-sky-300 font-medium'
                      : 'text-white/80'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Square className="w-3.5 h-3.5" />
                    <span>1:1 Square</span>
                  </div>
                  <span className="text-[10px] text-neutral-500">Instagram</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewportFraming('full')}
                  className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-white/5 cursor-pointer ${
                    viewportFraming === 'full'
                      ? 'bg-sky-500/10 text-sky-300 font-medium'
                      : 'text-white/80'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Full Viewport</span>
                  </div>
                  <span className="text-[10px] text-neutral-500">Freeform</span>
                </button>
              </div>
            </div>
          </div>

          {/* Framed Canvas Container strictly synchronized with target Export Aspect Ratio */}
          <div
            id="aspect-ratio-frame"
            className={`relative flex items-center justify-center transition-all duration-300 bg-[#050608] shadow-2xl ${
              viewportFraming === 'full'
                ? 'w-full h-full'
                : project.exportConfig.aspectRatio === '9:16'
                ? 'h-full aspect-[9/16] max-w-full max-h-full border border-white/15 rounded-lg overflow-hidden'
                : project.exportConfig.aspectRatio === '16:9'
                ? 'w-full aspect-[16/9] max-w-full max-h-full border border-white/15 rounded-lg overflow-hidden'
                : project.exportConfig.aspectRatio === '1:1'
                ? 'h-full aspect-square max-w-full max-h-full border border-white/15 rounded-lg overflow-hidden'
                : 'w-full h-full'
            }`}
          >
            <canvas
              key={canvasKey}
              ref={canvasRef}
              id="three-visualizer-canvas"
              className="w-full h-full block cursor-grab active:cursor-grabbing"
            />

            {/* WebGL Context Loss / Error Recovery Overlay */}
            {webglError && (
              <div className="absolute inset-0 z-40 bg-[#07080b]/92 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-fade-in">
                <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-3 text-amber-400">
                  <RotateCcw size={22} className={isRecoveringWebgl ? "animate-spin duration-1000" : ""} />
                </div>
                <h3 className="text-base font-semibold text-white mb-1.5">3D Graphics Context Reset</h3>
                <p className="text-xs text-neutral-400 max-w-sm mb-4 leading-relaxed">
                  {webglError.includes('blocked') || webglError.includes('hardware acceleration')
                    ? 'The browser GPU channel was suspended. A quick page reload or engine reset will restore full hardware acceleration.'
                    : 'The browser or GPU driver temporarily paused the 3D canvas. Click below to reinitialize the graphics engine.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleRecoverWebgl}
                    disabled={isRecoveringWebgl}
                    className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 active:scale-95 text-white rounded-lg text-xs font-semibold shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw size={14} className={isRecoveringWebgl ? "animate-spin" : ""} />
                    <span>{isRecoveringWebgl ? 'Reinitializing...' : 'Reset 3D Engine'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-lg text-xs font-semibold shadow-lg shadow-indigo-600/30 transition flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw size={14} />
                    <span>Reload Page</span>
                  </button>
                </div>
              </div>
            )}

            {/* Audio File Notification Banner */}
            {audioNotification && (
              <div
                id="audio-notification-toast"
                className="absolute top-4 left-1/2 -translate-x-1/2 z-40 max-w-md w-11/12 px-4 py-2.5 bg-[#12151e]/95 border border-sky-500/40 rounded-xl shadow-2xl backdrop-blur-md flex items-center justify-between gap-3 text-xs text-neutral-200 animate-fade-in"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle size={16} className="text-sky-400 shrink-0" />
                  <span>{audioNotification}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAudioNotification(null)}
                  className="p-1 text-neutral-400 hover:text-white transition rounded hover:bg-white/10"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Text Overlay */}
            <TextOverlay config={project.textConfig} beatPulse={currentBeatPulse} />

            {/* Interactive Camera Quick Badge */}
            <div className="absolute bottom-3 left-3 z-30 flex items-center gap-1.5 px-2.5 py-1 bg-black/60 hover:bg-black/80 backdrop-blur-md rounded-md border border-white/10 text-[11px] text-white/70 hover:text-white transition group select-none">
              <span className="text-[10px] text-neutral-400 font-mono">CAM {(project.sceneConfig.cameraDistance ?? 7.5).toFixed(1)}m</span>
              <span className="text-white/20">•</span>
              <span className="hidden sm:inline text-[10px] text-neutral-400">Scroll: zoom • Drag: orbit</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const hint = getDefaultCameraHint(project.sceneConfig.worldId);
                  sceneManagerRef.current?.resetCameraInteraction(hint.distance);
                  updateProject((prev) => ({
                    ...prev,
                    sceneConfig: {
                      ...prev.sceneConfig,
                      cameraDistance: hint.distance,
                      cameraFov: hint.fov,
                    },
                  }));
                }}
                title="Reset 3D camera position & angle (or double-click canvas)"
                className="p-0.5 hover:text-sky-300 rounded hover:bg-white/10 ml-1 transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Drag and Drop Visual Highlight Overlay */}
          {isDraggingFile && (
            <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md border-2 border-dashed border-sky-400 flex flex-col items-center justify-center p-6 text-center animate-fade-in pointer-events-none">
              <div className="w-16 h-16 rounded-2xl bg-sky-500/20 border border-sky-400 flex items-center justify-center text-sky-400 mb-4 shadow-[0_0_30px_rgba(56,189,248,0.4)] animate-bounce">
                <Upload size={32} />
              </div>
              <h3 className="text-xl font-bold text-white mb-1">Drop Audio File to Load</h3>
              <p className="text-sm text-sky-200/80 max-w-sm">
                Supports MP3, WAV, FLAC, AAC, OGG, and M4A. Audio will automatically decode and animate the visualizer!
              </p>
            </div>
          )}
        </div>

        {/* Right Settings Panel */}
        {isSettingsOpen && (
          <SettingsPanel
            sceneConfig={project.sceneConfig}
            audioSensitivities={project.audioSensitivities}
            motionConfig={project.motionConfig}
            effectsConfig={project.effectsConfig}
            textConfig={project.textConfig}
            exportConfig={project.exportConfig}
            audioDuration={project.audioDuration}
            audioTrackMeta={audioEngine.getTrackMeta()}
            onUploadAudio={triggerAudioUpload}
            onSelectDemoTrack={handleSelectDemoTrack}
            onOpenShaderLibrary={() => setIsShaderLibraryOpen(true)}
            onUpdateScene={(up) => {
              const currentWorld = projectRef.current.sceneConfig.worldId;
              let nextSceneConfig = { ...projectRef.current.sceneConfig, ...up };
              if (up.worldId && up.worldId !== currentWorld) {
                const hint = getDefaultCameraHint(up.worldId);
                nextSceneConfig.cameraFov = hint.fov;
                nextSceneConfig.cameraDistance = hint.distance;
                sceneManagerRef.current?.resetCameraInteraction(hint.distance);
              }
              updateProject((prev) => ({
                ...prev,
                sceneConfig: nextSceneConfig,
              }));
            }}
            onUpdateAudio={(up) =>
              updateProject((prev) => ({
                ...prev,
                audioSensitivities: { ...prev.audioSensitivities, ...up },
              }))
            }
            onUpdateMotion={(up) =>
              updateProject((prev) => ({
                ...prev,
                motionConfig: { ...prev.motionConfig, ...up },
              }))
            }
            onUpdateEffects={(up) =>
              updateProject((prev) => ({
                ...prev,
                effectsConfig: { ...prev.effectsConfig, ...up },
              }))
            }
            onUpdateText={(up) =>
              updateProject((prev) => ({
                ...prev,
                textConfig: { ...prev.textConfig, ...up },
              }))
            }
            onUpdateExport={(up) =>
              updateProject((prev) => ({
                ...prev,
                exportConfig: coerceExportConfig({ ...prev.exportConfig, ...up }),
              }))
            }
            onTriggerExport={() => setIsExportModalOpen(true)}
          />
        )}
      </div>

      {/* Bottom Timeline */}
      <Timeline
        currentTime={currentTime}
        duration={duration}
        isPlaying={isPlaying}
        isLooping={isLooping}
        waveformData={waveformData}
        markers={project.markers}
        onTogglePlay={() => audioEngine.togglePlay()}
        onSeek={(t) => audioEngine.seek(t)}
        onToggleLoop={() => audioEngine.setLoop(!isLooping)}
        onUploadAudio={triggerAudioUpload}
        onAddMarker={handleAddMarker}
        onSelectMarker={(t) => audioEngine.seek(t)}
      />

      {/* Audio Mapping Modal */}
      <AudioMappingModal
        isOpen={isMappingModalOpen}
        onClose={() => setIsMappingModalOpen(false)}
        mappings={project.mappings}
        onUpdateMappings={(mappings) =>
          updateProject((prev) => ({
            ...prev,
            mappings,
          }))
        }
      />

      {/* Projects Library Modal */}
      <ProjectsModal
        isOpen={isProjectsModalOpen}
        onClose={() => setIsProjectsModalOpen(false)}
        projects={allProjects}
        activeProjectId={project.id}
        onSelectProject={loadProject}
        onNewProject={() => {
          const fresh = createDefaultProject();
          projectDb.saveProject(fresh);
          setProject(fresh);
          refreshProjects();
        }}
        onDuplicateProject={async (id) => {
          await projectDb.duplicateProject(id);
          refreshProjects();
        }}
        onDeleteProject={async (id) => {
          await projectDb.deleteProject(id);
          refreshProjects();
        }}
      />

      {/* GLSL Shader Library Modal */}
      <ShaderLibraryModal
        isOpen={isShaderLibraryOpen}
        onClose={() => setIsShaderLibraryOpen(false)}
        project={project}
        onUpdateProject={updateProject}
        audioFeatures={currentFeatures}
      />

      {/* Video Export & Remotion Modal */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        project={project}
        canvas={canvasRef.current}
        onUpdateExportConfig={(up) =>
          updateProject((prev) => ({
            ...prev,
            exportConfig: coerceExportConfig({ ...prev.exportConfig, ...up }),
          }))
        }
        onPlayAudioForExport={async () => {
          audioEngine.seek(0);
          await audioEngine.play();
        }}
        onStopAudioForExport={() => {
          audioEngine.pause();
        }}
        getExportAudioStream={async () => {
          return await audioEngine.getExportAudioStream();
        }}
        getAudioBuffer={() => audioEngine.getAudioBuffer()}
        onPrepareExportResolution={(width, height, isOffline) => {
          if (isOffline) {
            isOfflineRenderingRef.current = true;
            isRealtimeExportingRef.current = false;
          } else {
            isOfflineRenderingRef.current = false;
            isRealtimeExportingRef.current = true;
          }
          const currentProject = projectRef.current;
          audioEngine.prepareOfflineAnalysis(currentProject.audioSensitivities);
          sceneManagerRef.current?.setExportResolution(width, height);
        }}
        onResetPreviewResolution={() => {
          isOfflineRenderingRef.current = false;
          isRealtimeExportingRef.current = false;
          const container = canvasRef.current?.parentElement;
          const w = container ? container.clientWidth : 1280;
          const h = container ? container.clientHeight : 720;
          sceneManagerRef.current?.resetPreviewResolution(w, h);
        }}
        getBeatPulse={() => currentBeatPulse}
        onRenderOfflineFrame={async (simTime, delta) => {
          if (!sceneManagerRef.current) return null;
          const currentProject = projectRef.current;
          const features = audioEngine.getFeaturesAtTime(simTime, currentProject.audioSensitivities);
          const targets = mappingEngineRef.current.evaluate(features);
          sceneManagerRef.current.render(
            features,
            targets,
            delta,
            simTime,
            currentProject.sceneConfig,
            currentProject.motionConfig,
            currentProject.effectsConfig
          );
          return features;
        }}
      />

      {/* Hidden File Input for Audio Upload */}
      <input
        type="file"
        ref={fileInputRef}
        accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a,.aac"
        onChange={handleFileInputChange}
        className="hidden"
      />
    </div>
  );
};
