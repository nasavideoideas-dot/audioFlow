import React, { useState, useRef, useEffect } from 'react';
import {
  Undo2,
  Redo2,
  Sliders,
  SlidersHorizontal,
  Download,
  FolderOpen,
  Plus,
  Maximize2,
  Minimize2,
  Sparkles,
  Layers,
  ChevronDown,
  Upload,
  Music,
} from 'lucide-react';
import { WorldId } from '../types';
import { VISUAL_WORLDS, getAllVisualWorlds, findWorldMetadata } from '../scenes/sceneRegistry';
import { subscribeProgrammaticWorlds } from '../scenes/programmaticWorldStorage';
import { PRESETS } from '../presets/presetsData';
import { DEMO_TRACKS } from '../audio/demoTracks';

interface TopNavProps {
  projectName: string;
  activeWorldId: WorldId;
  activePresetId: string;
  audioTrackTitle?: string;
  canUndo: boolean;
  canRedo: boolean;
  isFullscreen: boolean;
  onUpdateProjectName: (name: string) => void;
  onSelectWorld: (worldId: WorldId) => void;
  onSelectPreset: (presetId: string) => void;
  onUploadAudio?: () => void;
  onSelectDemoTrack?: (trackId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenProjects: () => void;
  onNewProject: () => void;
  onOpenMapping: () => void;
  onOpenShaderLibrary?: () => void;
  onOpenExport: () => void;
  onToggleFullscreen: () => void;
  onToggleSettings: () => void;
  isSettingsOpen: boolean;
}

export const TopNav: React.FC<TopNavProps> = React.memo(({
  projectName,
  activeWorldId,
  activePresetId,
  audioTrackTitle = 'Neon Odyssey',
  canUndo,
  canRedo,
  isFullscreen,
  onUpdateProjectName,
  onSelectWorld,
  onSelectPreset,
  onUploadAudio,
  onSelectDemoTrack,
  onUndo,
  onRedo,
  onOpenProjects,
  onNewProject,
  onOpenMapping,
  onOpenShaderLibrary,
  onOpenExport,
  onToggleFullscreen,
  onToggleSettings,
  isSettingsOpen,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameVal, setNameVal] = useState(projectName);
  const [showWorldDropdown, setShowWorldDropdown] = useState(false);
  const [showPresetDropdown, setShowPresetDropdown] = useState(false);
  const [showAudioDropdown, setShowAudioDropdown] = useState(false);

  const navRef = useRef<HTMLElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setShowWorldDropdown(false);
        setShowPresetDropdown(false);
        setShowAudioDropdown(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  const [allWorlds, setAllWorlds] = useState(() => getAllVisualWorlds());

  useEffect(() => {
    const unsubscribe = subscribeProgrammaticWorlds(() => {
      setAllWorlds(getAllVisualWorlds());
    });
    return unsubscribe;
  }, []);

  const activeWorld = findWorldMetadata(activeWorldId) || allWorlds[0] || VISUAL_WORLDS[0];
  const activePreset = PRESETS.find((p) => p.id === activePresetId) || PRESETS[0];

  const handleFinishNameEdit = () => {
    setIsEditingName(false);
    if (nameVal.trim()) {
      onUpdateProjectName(nameVal.trim());
    } else {
      setNameVal(projectName);
    }
  };

  return (
    <header
      ref={navRef}
      id="editor-top-nav"
      className="h-13 bg-[#0a0c10] border-b border-[#181c25] px-3.5 flex items-center justify-between z-30 select-none text-xs"
    >
      {/* 1. Left: Brand, Project Identity & History */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-5 h-5 rounded bg-gradient-to-tr from-sky-500 to-indigo-500 flex items-center justify-center shadow">
            <span className="font-mono text-[10px] font-bold text-black tracking-tighter">AF</span>
          </div>
          <span className="font-display font-semibold text-xs tracking-wider uppercase text-neutral-100 hidden sm:inline">
            AUDIOFLOW
          </span>
        </div>

        <div className="h-3.5 w-px bg-[#1e2430] shrink-0" />

        {/* Project Name + Project Actions */}
        <div className="flex items-center gap-1 min-w-0">
          {isEditingName ? (
            <input
              id="input-project-name"
              type="text"
              value={nameVal}
              onChange={(e) => setNameVal(e.target.value)}
              onBlur={handleFinishNameEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFinishNameEdit();
                if (e.key === 'Escape') {
                  setNameVal(projectName);
                  setIsEditingName(false);
                }
              }}
              autoFocus
              className="bg-[#141720] border border-sky-500 text-xs px-2 py-0.5 rounded text-white outline-none w-36 font-medium"
            />
          ) : (
            <button
              id="btn-edit-project-name"
              onClick={() => {
                setNameVal(projectName);
                setIsEditingName(true);
              }}
              className="font-medium text-neutral-200 hover:text-white px-2 py-1 rounded hover:bg-white/5 transition-colors max-w-[130px] sm:max-w-[160px] truncate cursor-pointer text-left"
              title="Click to rename project"
            >
              {projectName}
            </button>
          )}

          <button
            id="btn-nav-projects"
            onClick={onOpenProjects}
            className="p-1 rounded text-neutral-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title="Project Library"
          >
            <FolderOpen size={13} />
          </button>

          <button
            id="btn-nav-new-project"
            onClick={onNewProject}
            className="p-1 rounded text-neutral-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title="Create New Project"
          >
            <Plus size={13} />
          </button>
        </div>

        <div className="h-3.5 w-px bg-[#1e2430] hidden md:block shrink-0" />

        {/* Undo / Redo */}
        <div className="hidden md:flex items-center gap-0.5 text-neutral-400">
          <button
            id="btn-nav-undo"
            onClick={onUndo}
            disabled={!canUndo}
            className={`p-1.5 rounded hover:bg-white/5 transition-colors cursor-pointer ${
              canUndo ? 'hover:text-white' : 'opacity-25 cursor-not-allowed'
            }`}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={13} />
          </button>
          <button
            id="btn-nav-redo"
            onClick={onRedo}
            disabled={!canRedo}
            className={`p-1.5 rounded hover:bg-white/5 transition-colors cursor-pointer ${
              canRedo ? 'hover:text-white' : 'opacity-25 cursor-not-allowed'
            }`}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 size={13} />
          </button>
        </div>
      </div>

      {/* 2. Center: Unified Segmented Creative Pill (World | Preset | Audio) */}
      <div className="flex items-center rounded-lg bg-[#0e1117] border border-[#1e2433] p-0.5 shadow-sm">
        {/* Visual World Selector */}
        <div className="relative">
          <button
            id="btn-dropdown-world"
            onClick={() => {
              setShowWorldDropdown(!showWorldDropdown);
              setShowPresetDropdown(false);
              setShowAudioDropdown(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-neutral-200 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title="Select 3D Visual World"
          >
            <Layers size={12} className="text-sky-400 shrink-0" />
            <span className="font-medium max-w-[90px] sm:max-w-[120px] truncate">{activeWorld.name}</span>
            <ChevronDown size={11} className="text-neutral-500 shrink-0" />
          </button>

          {showWorldDropdown && (
            <div
              className="absolute top-full mt-1.5 left-0 w-64 bg-[#11141c] border border-[#262c3b] rounded-lg shadow-2xl py-1.5 z-50 max-h-80 overflow-y-auto"
            >
              <div className="px-3 py-1 text-[10px] uppercase font-mono tracking-wider text-neutral-500 border-b border-[#1c2230] mb-1">
                Visual Worlds
              </div>
              {allWorlds.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    onSelectWorld(w.id);
                    setShowWorldDropdown(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs flex flex-col hover:bg-[#1c2230] transition-colors cursor-pointer ${
                    w.id === activeWorldId ? 'bg-sky-950/40 text-sky-300 font-medium' : 'text-neutral-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span>{w.name}</span>
                      {w.isProgrammatic && (
                        <span className="text-[8px] font-mono px-1 py-0.2 rounded bg-sky-950/80 text-sky-400 border border-sky-500/30">
                          CODE
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-neutral-500">{w.category}</span>
                  </div>
                  <span className="text-[10px] text-neutral-500 truncate">{w.tagline}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="h-3.5 w-px bg-[#1e2433]" />

        {/* Aesthetic Preset Selector */}
        <div className="relative hidden sm:block">
          <button
            id="btn-dropdown-preset"
            onClick={() => {
              setShowPresetDropdown(!showPresetDropdown);
              setShowWorldDropdown(false);
              setShowAudioDropdown(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-neutral-200 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title="Select Aesthetic Preset"
          >
            <Sparkles size={12} className="text-amber-400 shrink-0" />
            <span className="font-medium max-w-[80px] sm:max-w-[110px] truncate">{activePreset.name}</span>
            <ChevronDown size={11} className="text-neutral-500 shrink-0" />
          </button>

          {showPresetDropdown && (
            <div
              className="absolute top-full mt-1.5 left-0 w-60 bg-[#11141c] border border-[#262c3b] rounded-lg shadow-2xl py-1.5 z-50 max-h-72 overflow-y-auto"
            >
              <div className="px-3 py-1 text-[10px] uppercase font-mono tracking-wider text-neutral-500 border-b border-[#1c2230] mb-1">
                Aesthetic Presets
              </div>
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    onSelectPreset(p.id);
                    setShowPresetDropdown(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs flex flex-col hover:bg-[#1c2230] transition-colors cursor-pointer ${
                    p.id === activePresetId ? 'bg-amber-950/40 text-amber-300 font-medium' : 'text-neutral-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{p.name}</span>
                  </div>
                  <span className="text-[10px] text-neutral-500 truncate">{p.description}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="h-3.5 w-px bg-[#1e2433] hidden sm:block" />

        {/* Audio Track Selector */}
        <div className="relative">
          <button
            id="btn-dropdown-audio-source"
            onClick={() => {
              setShowAudioDropdown(!showAudioDropdown);
              setShowWorldDropdown(false);
              setShowPresetDropdown(false);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-neutral-200 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title="Select Audio Track or Upload"
          >
            <Music size={12} className="text-sky-400 shrink-0" />
            <span className="font-medium max-w-[90px] sm:max-w-[130px] truncate">
              {audioTrackTitle}
            </span>
            <ChevronDown size={11} className="text-neutral-500 shrink-0" />
          </button>

          {showAudioDropdown && (
            <div
              className="absolute top-full mt-1.5 right-0 sm:left-0 w-64 bg-[#11141c] border border-[#262c3b] rounded-lg shadow-2xl py-1.5 z-50 overflow-hidden"
            >
              <div className="px-3 py-1 text-[10px] uppercase font-mono tracking-wider text-neutral-500 border-b border-[#1c2230] mb-1">
                Audio Source
              </div>

              {/* Upload custom file option */}
              {onUploadAudio && (
                <button
                  id="btn-nav-dropdown-upload-audio"
                  onClick={() => {
                    setShowAudioDropdown(false);
                    onUploadAudio();
                  }}
                  className="w-full px-3 py-2 text-left text-xs flex items-center gap-2 text-sky-300 hover:bg-[#1c2230] transition-colors cursor-pointer font-medium bg-sky-950/20"
                >
                  <Upload size={13} className="text-sky-400 shrink-0" />
                  <div className="flex flex-col">
                    <span>Upload Audio File...</span>
                    <span className="text-[10px] text-sky-400/60 font-normal">MP3, WAV, FLAC, AAC, OGG</span>
                  </div>
                </button>
              )}

              <div className="px-3 py-1 text-[10px] uppercase font-mono tracking-wider text-neutral-500 border-t border-b border-[#1c2230] my-1">
                Built-In Demos
              </div>

              {DEMO_TRACKS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    if (onSelectDemoTrack) onSelectDemoTrack(t.id);
                    setShowAudioDropdown(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-[#1c2230] transition-colors cursor-pointer ${
                    audioTrackTitle === t.title
                      ? 'bg-sky-950/40 text-sky-300 font-medium'
                      : 'text-neutral-300'
                  }`}
                >
                  <div className="flex flex-col">
                    <span>{t.title}</span>
                    <span className="text-[10px] text-neutral-500">{t.genre} • {t.bpm} BPM</span>
                  </div>
                  <span className="text-[10px] font-mono text-neutral-400">{t.durationSec}s</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Right: Secondary Tools, Primary Export, Inspector Toggle */}
      <div className="flex items-center gap-2">
        {/* Secondary Tool Icons */}
        <div className="flex items-center gap-1 text-neutral-400">
          <button
            id="btn-nav-audio-mapping"
            onClick={onOpenMapping}
            className="p-1.5 rounded-md hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title="Audio-to-Motion Mappings"
          >
            <SlidersHorizontal size={14} />
          </button>

          {onOpenShaderLibrary && (
            <button
              id="btn-nav-shader-library"
              onClick={onOpenShaderLibrary}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                activeWorldId === 'shader-library'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'hover:text-white hover:bg-white/5'
              }`}
              title="Browse GLSL Shader Templates"
            >
              <Sparkles size={14} />
            </button>
          )}

          <button
            id="btn-nav-fullscreen"
            onClick={onToggleFullscreen}
            className="p-1.5 rounded-md hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Preview Fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>

        <div className="h-3.5 w-px bg-[#1e2430]" />

        {/* Primary Export Action */}
        <button
          id="btn-nav-export-modal"
          onClick={onOpenExport}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 font-semibold text-white shadow-sm transition active:scale-95 cursor-pointer"
          title="Export Visualizer Video or Audio"
        >
          <Download size={13} />
          <span>Export</span>
        </button>

        {/* Inspector Settings Toggle */}
        <button
          id="btn-nav-toggle-settings"
          onClick={onToggleSettings}
          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
            isSettingsOpen
              ? 'bg-[#181d28] border-[#2c3547] text-sky-400 shadow-sm'
              : 'bg-[#10131a] border-[#1e2430] text-neutral-400 hover:text-white hover:border-neutral-600'
          }`}
          title={isSettingsOpen ? 'Hide Inspector Settings' : 'Show Inspector Settings'}
        >
          <Sliders size={14} />
        </button>
      </div>
    </header>
  );
});

