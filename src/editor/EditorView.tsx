import React, { useRef, useEffect, useState, useCallback } from 'react';
import { SceneManager } from '../renderer/SceneManager';
import { audioEngine } from '../audio/AudioEngine';
import { MappingEngine } from '../mappings/MappingEngine';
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
import { TextOverlay } from './TextOverlay';
import { AudioMappingModal } from './AudioMappingModal';
import { ProjectsModal } from '../components/ProjectsModal';
import { ExportModal } from './ExportModal';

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
  const mappingEngineRef = useRef<MappingEngine>(new MappingEngine());
  const animationFrameIdRef = useRef<number | null>(null);

  // Project state
  const [project, setProject] = useState<Project>(() => {
    const p = createDefaultProject();
    if (initialWorldId) {
      p.sceneConfig.worldId = initialWorldId;
    }
    return p;
  });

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

  // Modals & UI Toggles
  const [isSettingsOpen, setIsSettingsOpen] = useState(true);
  const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);
  const [isProjectsModalOpen, setIsProjectsModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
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
      setProject(found);
      mappingEngineRef.current.setRules(found.mappings);
      if (sceneManagerRef.current) {
        sceneManagerRef.current.setWorld(found.sceneConfig.worldId);
      }
    }
  };

  // Refresh projects list
  const refreshProjects = async () => {
    const list = await projectDb.getAllProjects();
    setAllProjects(list);
  };

  // 1. Initialize Audio and Scene on mount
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
    });

    // Save project initial record
    projectDb.saveProject(project);
    refreshProjects();

    return () => {
      unsub();
      resizeObserver.disconnect();
      manager.dispose();
      audioEngine.stop();
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
    };
  }, []);

  // 2. High-performance RAF Render Loop
  useEffect(() => {
    let lastTime = performance.now();
    let elapsed = 0;

    const loop = (time: number) => {
      const delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;
      elapsed += delta;

      // Extract real-time audio features
      const features: AudioFeatures = audioEngine.getFeatures(project.audioSensitivities);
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
          project.sceneConfig,
          project.motionConfig,
          project.effectsConfig
        );
      }

      animationFrameIdRef.current = requestAnimationFrame(loop);
    };

    animationFrameIdRef.current = requestAnimationFrame(loop);

    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
    };
  }, [project.sceneConfig, project.motionConfig, project.effectsConfig, project.audioSensitivities]);

  // Sync active world with scene manager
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
        onOpenExport={() => setIsExportModalOpen(true)}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleSettings={() => setIsSettingsOpen(!isSettingsOpen)}
        isSettingsOpen={isSettingsOpen}
      />

      {/* Main Workspace (Canvas + Overlay + Inspector) */}
      <div className="flex-1 flex relative overflow-hidden">
        {/* Central 3D Canvas Area */}
        <div id="visualizer-viewport-container" className="flex-1 relative h-full bg-[#050608] overflow-hidden">
          <canvas
            ref={canvasRef}
            id="three-visualizer-canvas"
            className="w-full h-full block cursor-grab active:cursor-grabbing"
          />

          {/* Text Overlay */}
          <TextOverlay config={project.textConfig} beatPulse={currentBeatPulse} />

          {/* Drag and Drop Audio File Listener on Editor Canvas */}
          <div
            className="absolute inset-0 pointer-events-none"
            onDragOver={(e) => e.preventDefault()}
            onDrop={async (e) => {
              e.preventDefault();
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                const file = e.dataTransfer.files[0];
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
              }
            }}
          />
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
        waveformData={waveformData}
        markers={project.markers}
        onTogglePlay={() => audioEngine.togglePlay()}
        onSeek={(t) => audioEngine.seek(t)}
        onToggleLoop={() => audioEngine.setLoop(!isLooping)}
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
      />
    </div>
  );
};
