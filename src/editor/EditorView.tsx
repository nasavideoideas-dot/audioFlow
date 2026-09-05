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
import { ShaderLibraryModal } from './ShaderLibraryModal';
import { Globe, RefreshCw, Mic, Upload, Tv, Smartphone, Square, Maximize2, Sparkles } from 'lucide-react';
import { SceneManager } from '../renderer/SceneManager';
import { VISUAL_WORLDS } from '../scenes/sceneRegistry';
import { TextOverlay } from './TextOverlay';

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

  // Project state
  const [project, setProject] = useState<Project>(() => {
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
  const [isMicActive, setIsMicActive] = useState(false);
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

  // Push history snapshot for undo/redo
  const pushHistory = useCallback((proj: Project) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      return [...sliced, JSON.parse(JSON.stringify(proj))].slice(-25); // max 25 history steps
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 24));
  }, [historyIndex]);

  // Update project and trigger autosave to IndexedDB
  const updateProject = useCallback((updater: (prev: Project) => Project, pushToHistory = true) => {
    setProject((prev) => {
      const next = updater(prev);
      projectRef.current = next;
      if (pushToHistory) {
        pushHistory(prev);
      }
      projectDb.saveProject(next);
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
      if (initialAudioFile) {
        await audioEngine.loadFile(initialAudioFile);
      } else if (initialDemoId) {
        await audioEngine.loadDemoTrack(initialDemoId);
      } else {
        await audioEngine.loadDemoTrack('cyber-drop');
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
      setIsMicActive(audioEngine.getIsMicActive());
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

    const manager = new SceneManager(canvas);
    sceneManagerRef.current = manager;
    manager.setWorld(project.sceneConfig.worldId);

    // Resize observer
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        manager.resize(width, height);
      }
    });
    resizeObserver.observe(canvas.parentElement || canvas);

    let lastTime = performance.now();
    let elapsed = 0;

    const loop = (time: number) => {
      const delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;
      elapsed += delta;

      const currentProject = projectRef.current;

      // Extract real-time audio features
      const features: AudioFeatures = audioEngine.getFeatures(currentProject.audioSensitivities);
      setCurrentBeatPulse(features.beatPulse);
      setCurrentTime(features.currentTime);

      // Evaluate dynamic audio mappings
      const targets = mappingEngineRef.current.evaluate(features);

      // Render Three.js frame
      if (sceneManagerRef.current) {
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
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
      resizeObserver.disconnect();
      manager.dispose();
      sceneManagerRef.current = null;
    };
  }, []);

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
    } catch (err) {
      console.error('Failed to load audio file:', err);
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
        isMicActive={isMicActive}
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
        onToggleMic={() => audioEngine.toggleMic()}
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
          {/* Active World Badge & Quick Action Overlays */}
          <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2 pointer-events-auto">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-md border border-white/10 text-xs text-white/90 shadow-lg">
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-medium">
                {VISUAL_WORLDS.find((w) => w.id === project.sceneConfig.worldId)?.name || 'Custom World'}
              </span>
              <span className="text-white/40">•</span>
              <span className="text-white/50">
                {VISUAL_WORLDS.find((w) => w.id === project.sceneConfig.worldId)?.category}
              </span>
            </div>

            <div className="relative group">
              <button
                type="button"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 backdrop-blur-md border border-white/10 text-xs text-white/80 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3 text-white/60" />
                <span>Switch World</span>
              </button>
              <div className="hidden group-hover:block group-focus-within:block absolute top-full left-0 mt-1 w-56 py-1.5 bg-[#0e1217] border border-white/10 rounded-xl shadow-2xl z-30 max-h-80 overflow-y-auto">
                {VISUAL_WORLDS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() =>
                      updateProject((prev) => ({
                        ...prev,
                        sceneConfig: { ...prev.sceneConfig, worldId: w.id },
                      }))
                    }
                    className={`w-full px-3 py-2 text-left text-xs flex flex-col gap-0.5 hover:bg-white/5 cursor-pointer ${
                      project.sceneConfig.worldId === w.id
                        ? 'bg-sky-500/10 text-sky-300 font-medium'
                        : 'text-white/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{w.name}</span>
                      <span className="text-[10px] text-white/40">{w.category}</span>
                    </div>
                    <span className="text-[10px] text-white/50 truncate">{w.tagline}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Viewport Aspect Ratio Framing Selector */}
            <div className="relative group">
              <button
                type="button"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 backdrop-blur-md border border-sky-400/30 text-xs text-sky-200 transition-colors cursor-pointer shadow-lg"
                title="Framing Preview (ensures building matches exact export output)"
              >
                {project.exportConfig.aspectRatio === '9:16' ? (
                  <Smartphone className="w-3.5 h-3.5 text-sky-400" />
                ) : project.exportConfig.aspectRatio === '1:1' ? (
                  <Square className="w-3.5 h-3.5 text-sky-400" />
                ) : viewportFraming === 'full' ? (
                  <Maximize2 className="w-3.5 h-3.5 text-sky-400" />
                ) : (
                  <Tv className="w-3.5 h-3.5 text-sky-400" />
                )}
                <span className="font-medium">
                  {viewportFraming === 'full'
                    ? 'Full Viewport'
                    : `${project.exportConfig.aspectRatio} ${
                        project.exportConfig.aspectRatio === '9:16'
                          ? '(Vertical)'
                          : project.exportConfig.aspectRatio === '16:9'
                          ? '(Landscape)'
                          : '(Square)'
                      }`}
                </span>
              </button>
              <div className="hidden group-hover:block group-focus-within:block absolute top-full left-0 mt-1 w-52 py-1.5 bg-[#0e1217] border border-white/10 rounded-xl shadow-2xl z-30">
                <div className="px-3 py-1 text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">
                  Live Framing Format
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

            {/* Quick Upload Audio Button */}
            <button
              id="btn-quick-upload-audio"
              type="button"
              onClick={triggerAudioUpload}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 backdrop-blur-md border border-sky-400/40 text-xs font-semibold text-sky-200 transition-colors cursor-pointer shadow-lg active:scale-95"
              title="Upload Audio File (MP3, WAV, FLAC, AAC, OGG)"
            >
              <Upload className="w-3.5 h-3.5 text-sky-400" />
              <span>Upload Audio</span>
            </button>

            {/* Quick Shader Library Button */}
            <button
              id="btn-quick-shader-library"
              type="button"
              onClick={() => setIsShaderLibraryOpen(true)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg backdrop-blur-md text-xs font-semibold transition-colors cursor-pointer shadow-lg active:scale-95 ${
                project.sceneConfig.worldId === 'shader-library'
                  ? 'bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-sky-200 shadow-sky-500/10'
                  : 'bg-black/60 hover:bg-black/80 border border-white/10 text-white/90'
              }`}
              title="Open GLSL Shader Library (Pulse, Flow, Geometric, Cyber Grid, etc.)"
            >
              <Sparkles className={`w-3.5 h-3.5 ${project.sceneConfig.worldId === 'shader-library' ? 'text-sky-400 animate-pulse' : 'text-sky-400'}`} />
              <span>Shader Library</span>
              {project.sceneConfig.worldId === 'shader-library' && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-sky-500/40 text-sky-200 uppercase">
                  {project.sceneConfig.shaderTemplate?.activeTemplate || 'pulse'}
                </span>
              )}
            </button>

            {/* Live Mic Voice Status Pill */}
            {isMicActive && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-950/70 border border-rose-500/50 backdrop-blur-md text-xs text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.3)] animate-pulse">
                <Mic className="w-3.5 h-3.5 text-rose-400" />
                <span className="font-mono font-semibold tracking-wide">VOICE LIVE</span>
                <span className="text-rose-300/60 hidden sm:inline">• Speak or sing into your mic</span>
              </div>
            )}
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
              ref={canvasRef}
              id="three-visualizer-canvas"
              className="w-full h-full block cursor-grab active:cursor-grabbing"
            />

            {/* Text Overlay */}
            <TextOverlay config={project.textConfig} beatPulse={currentBeatPulse} />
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
            isMicActive={isMicActive}
            onUploadAudio={triggerAudioUpload}
            onSelectDemoTrack={handleSelectDemoTrack}
            onToggleMic={() => audioEngine.toggleMic()}
            onOpenShaderLibrary={() => setIsShaderLibraryOpen(true)}
            onUpdateScene={(up) =>
              updateProject((prev) => ({
                ...prev,
                sceneConfig: { ...prev.sceneConfig, ...up },
              }))
            }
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
                exportConfig: { ...prev.exportConfig, ...up },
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
        isMicActive={isMicActive}
        waveformData={waveformData}
        markers={project.markers}
        onTogglePlay={() => audioEngine.togglePlay()}
        onSeek={(t) => audioEngine.seek(t)}
        onToggleLoop={() => audioEngine.setLoop(!isLooping)}
        onToggleMic={() => audioEngine.toggleMic()}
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
            exportConfig: { ...prev.exportConfig, ...up },
          }))
        }
        onPlayAudioForExport={() => {
          audioEngine.seek(0);
          audioEngine.play();
        }}
        onStopAudioForExport={() => {
          audioEngine.pause();
        }}
        getExportAudioStream={() => audioEngine.getExportAudioStream()}
        onPrepareExportResolution={(width, height) => {
          sceneManagerRef.current?.setExportResolution(width, height);
        }}
        onResetPreviewResolution={() => {
          const container = canvasRef.current?.parentElement;
          const w = container ? container.clientWidth : 1280;
          const h = container ? container.clientHeight : 720;
          sceneManagerRef.current?.resetPreviewResolution(w, h);
        }}
        getBeatPulse={() => currentBeatPulse}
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
