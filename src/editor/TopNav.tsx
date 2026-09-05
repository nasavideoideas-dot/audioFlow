import React, { useState } from 'react';
import {
  Undo2,
  Redo2,
  Sliders,
  Download,
  FolderOpen,
  Plus,
  Maximize2,
  Sparkles,
  Layers,
  ChevronDown,
  Upload,
  Music,
  Mic,
} from 'lucide-react';
import { WorldId } from '../types';
import { VISUAL_WORLDS } from '../scenes/sceneRegistry';
import { PRESETS } from '../presets/presetsData';
import { DEMO_TRACKS } from '../audio/demoTracks';

interface TopNavProps {
  projectName: string;
  activeWorldId: WorldId;
  activePresetId: string;
  audioTrackTitle?: string;
  isMicActive?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isFullscreen: boolean;
  onUpdateProjectName: (name: string) => void;
  onSelectWorld: (worldId: WorldId) => void;
  onSelectPreset: (presetId: string) => void;
  onUploadAudio?: () => void;
  onSelectDemoTrack?: (trackId: string) => void;
  onToggleMic?: () => void;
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

export const TopNav: React.FC<TopNavProps> = ({
  projectName,
  activeWorldId,
  activePresetId,
  audioTrackTitle = 'Neon Odyssey',
  isMicActive = false,
  canUndo,
  canRedo,
  isFullscreen,
  onUpdateProjectName,
  onSelectWorld,
  onSelectPreset,
  onUploadAudio,
  onSelectDemoTrack,
  onToggleMic,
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

  const activeWorld = VISUAL_WORLDS.find((w) => w.id === activeWorldId) || VISUAL_WORLDS[0];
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
      id="editor-top-nav"
      className="h-14 bg-[#0a0c10] border-b border-[#1b2029] px-4 flex items-center justify-between z-30 select-none"
    >
      {/* Brand & Project Identity */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-gradient-to-tr from-sky-500 to-indigo-500 flex items-center justify-center shadow">
            <span className="font-mono text-xs font-bold text-black tracking-tighter">AF</span>
          </div>
          <span className="font-display font-semibold text-sm tracking-wider uppercase text-white">
            AUDIOFLOW
          </span>
        </div>

        <div className="h-4 w-px bg-neutral-800" />

        {/* Editable Project Name */}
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
            className="bg-[#141720] border border-sky-500 text-xs px-2.5 py-1 rounded text-white outline-none w-48 font-medium"
          />
        ) : (
          <button
            id="btn-edit-project-name"
            onClick={() => {
              setNameVal(projectName);
              setIsEditingName(true);
            }}
            className="text-xs font-medium text-neutral-300 hover:text-white px-2 py-1 rounded hover:bg-[#141720] transition-colors max-w-[180px] truncate cursor-pointer"
            title="Click to rename project"
          >
            {projectName}
          </button>
        )}

        {/* Undo / Redo */}
        <div className="hidden sm:flex items-center gap-1 ml-1 text-neutral-400">
          <button
            id="btn-nav-undo"
            onClick={onUndo}
            disabled={!canUndo}
            className={`p-1.5 rounded hover:bg-[#141720] transition-colors cursor-pointer ${
              canUndo ? 'hover:text-white' : 'opacity-30 cursor-not-allowed'
            }`}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={15} />
          </button>
          <button
            id="btn-nav-redo"
            onClick={onRedo}
            disabled={!canRedo}
            className={`p-1.5 rounded hover:bg-[#141720] transition-colors cursor-pointer ${
              canRedo ? 'hover:text-white' : 'opacity-30 cursor-not-allowed'
            }`}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 size={15} />
          </button>
        </div>
      </div>

      {/* Center: Visual World & Preset Quick Selectors */}
      <div className="flex items-center gap-2">
        {/* World Dropdown */}
        <div className="relative">
          <button
            id="btn-dropdown-world"
            onClick={() => {
              setShowWorldDropdown(!showWorldDropdown);
              setShowPresetDropdown(false);
            }}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#13161f] border border-[#212735] text-xs text-neutral-200 hover:border-neutral-500 transition-colors cursor-pointer"
          >
            <Layers size={13} className="text-sky-400" />
            <span className="font-medium">{activeWorld.name}</span>
            <ChevronDown size={12} className="text-neutral-500" />
          </button>

          {showWorldDropdown && (
            <div
              className="absolute top-full mt-1.5 left-0 w-64 bg-[#11141c] border border-[#262c3b] rounded-lg shadow-2xl py-1.5 z-50 max-h-80 overflow-y-auto"
              onMouseLeave={() => setShowWorldDropdown(false)}
            >
              <div className="px-3 py-1 text-[10px] uppercase font-mono tracking-wider text-neutral-500 border-b border-[#1c2230] mb-1">
                Visual Worlds
              </div>
              {VISUAL_WORLDS.map((w) => (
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
                    <span>{w.name}</span>
                    <span className="text-[10px] text-neutral-500">{w.category}</span>
                  </div>
                  <span className="text-[10px] text-neutral-500 truncate">{w.tagline}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Preset Dropdown */}
        <div className="relative hidden md:block">
          <button
            id="btn-dropdown-preset"
            onClick={() => {
              setShowPresetDropdown(!showPresetDropdown);
              setShowWorldDropdown(false);
            }}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#13161f] border border-[#212735] text-xs text-neutral-200 hover:border-neutral-500 transition-colors cursor-pointer"
          >
            <Sparkles size={13} className="text-amber-400" />
            <span className="font-medium">{activePreset.name}</span>
            <ChevronDown size={12} className="text-neutral-500" />
          </button>

          {showPresetDropdown && (
            <div
              className="absolute top-full mt-1.5 left-0 w-60 bg-[#11141c] border border-[#262c3b] rounded-lg shadow-2xl py-1.5 z-50 max-h-72 overflow-y-auto"
              onMouseLeave={() => setShowPresetDropdown(false)}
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

        {/* Audio Source Dropdown */}
        <div className="relative">
          <button
            id="btn-dropdown-audio-source"
            onClick={() => {
              setShowAudioDropdown(!showAudioDropdown);
              setShowWorldDropdown(false);
              setShowPresetDropdown(false);
            }}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#13161f] border border-[#212735] text-xs text-neutral-200 hover:border-neutral-500 transition-colors cursor-pointer max-w-[170px]"
            title="Switch Audio Track or Source"
          >
            {isMicActive ? (
              <Mic size={13} className="text-rose-400 animate-pulse" />
            ) : (
              <Music size={13} className="text-sky-400" />
            )}
            <span className="truncate font-medium">
              {isMicActive ? 'Live Mic' : audioTrackTitle}
            </span>
            <ChevronDown size={12} className="text-neutral-500 shrink-0" />
          </button>

          {showAudioDropdown && (
            <div
              className="absolute top-full mt-1.5 left-0 w-64 bg-[#11141c] border border-[#262c3b] rounded-lg shadow-2xl py-1.5 z-50 overflow-hidden"
              onMouseLeave={() => setShowAudioDropdown(false)}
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
                  <Upload size={14} className="text-sky-400 shrink-0" />
                  <div className="flex flex-col">
                    <span>Upload Audio File...</span>
                    <span className="text-[10px] text-sky-400/60 font-normal">MP3, WAV, FLAC, AAC, OGG</span>
                  </div>
                </button>
              )}

              {/* Live Mic toggle */}
              {onToggleMic && (
                <button
                  id="btn-nav-dropdown-toggle-mic"
                  onClick={() => {
                    setShowAudioDropdown(false);
                    onToggleMic();
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2 hover:bg-[#1c2230] transition-colors cursor-pointer ${
                    isMicActive ? 'bg-rose-950/40 text-rose-300 font-semibold' : 'text-neutral-300'
                  }`}
                >
                  <Mic size={14} className={isMicActive ? 'text-rose-400' : 'text-neutral-400'} />
                  <div className="flex flex-col">
                    <span>{isMicActive ? 'Disable Live Mic' : 'Live Microphone (Voice Input)'}</span>
                    <span className="text-[10px] text-neutral-500">Real-time voice animation</span>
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
                    !isMicActive && audioTrackTitle === t.title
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

      {/* Right Actions: Upload, Mapping, Projects, Fullscreen, Export, Settings */}
      <div className="flex items-center gap-2">
        {/* Prominent Direct Upload Button */}
        {onUploadAudio && (
          <button
            id="btn-nav-upload-audio"
            onClick={onUploadAudio}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-500/10 border border-sky-400/40 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 hover:border-sky-400 transition-colors cursor-pointer shadow-sm active:scale-95"
            title="Upload custom audio file (MP3, WAV, FLAC, AAC, OGG)"
          >
            <Upload size={13} className="text-sky-400" />
            <span className="hidden sm:inline">Upload Audio</span>
          </button>
        )}
        <button
          id="btn-nav-audio-mapping"
          onClick={onOpenMapping}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#13161f] border border-[#212735] text-xs text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors cursor-pointer"
          title="Configure Audio-to-Motion Mappings"
        >
          <Sliders size={13} className="text-emerald-400" />
          <span className="hidden lg:inline">Audio Mapping</span>
        </button>

        {onOpenShaderLibrary && (
          <button
            id="btn-nav-shader-library"
            onClick={onOpenShaderLibrary}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer ${
              activeWorldId === 'shader-library'
                ? 'bg-sky-500/20 border border-sky-400/50 text-sky-300 font-semibold shadow-sm'
                : 'bg-[#13161f] border border-[#212735] text-neutral-300 hover:text-white hover:border-neutral-500'
            }`}
            title="Browse & Toggle GLSL Shader Visual Templates"
          >
            <Sparkles size={13} className={activeWorldId === 'shader-library' ? 'text-sky-400 animate-pulse' : 'text-sky-400'} />
            <span className="hidden md:inline">Shader Library</span>
          </button>
        )}

        <button
          id="btn-nav-projects"
          onClick={onOpenProjects}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#13161f] border border-[#212735] text-xs text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors cursor-pointer"
          title="Open Project Library"
        >
          <FolderOpen size={13} />
          <span className="hidden xl:inline">Projects</span>
        </button>

        <button
          id="btn-nav-new-project"
          onClick={onNewProject}
          className="p-1.5 rounded bg-[#13161f] border border-[#212735] text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors cursor-pointer"
          title="Create New Project"
        >
          <Plus size={14} />
        </button>

        <button
          id="btn-nav-fullscreen"
          onClick={onToggleFullscreen}
          className="p-1.5 rounded bg-[#13161f] border border-[#212735] text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors cursor-pointer"
          title={isFullscreen ? 'Exit Fullscreen' : 'Preview Fullscreen'}
        >
          <Maximize2 size={14} />
        </button>

        <button
          id="btn-nav-export-modal"
          onClick={onOpenExport}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-gradient-to-r from-sky-500 to-indigo-600 text-xs font-semibold text-white shadow hover:opacity-90 active:scale-95 transition cursor-pointer"
        >
          <Download size={13} />
          <span>Export</span>
        </button>

        <button
          id="btn-nav-toggle-settings"
          onClick={onToggleSettings}
          className={`p-1.5 rounded border transition-colors cursor-pointer ${
            isSettingsOpen
              ? 'bg-neutral-800 border-neutral-600 text-white'
              : 'bg-[#13161f] border-[#212735] text-neutral-400 hover:text-white'
          }`}
          title="Toggle Inspector Settings"
        >
          <Sliders size={14} />
        </button>
      </div>
    </header>
  );
};
