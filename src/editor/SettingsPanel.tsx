import React, { useState } from 'react';
import {
  Layers,
  Volume2,
  Activity,
  Sparkles,
  Type,
  Download,
  Eye,
  Camera,
  Sun,
  Palette,
  Upload,
  Music,
  Mic,
  FileAudio,
} from 'lucide-react';
import {
  AudioSensitivities,
  DEFAULT_LIGHTING_CONFIG,
  EffectsConfig,
  ExportConfig,
  MotionConfig,
  SceneConfig,
  TextOverlayConfig,
  ThreePointLightingConfig,
  WorldId,
  DEFAULT_SHADER_TEMPLATE_CONFIG,
} from '../types';
import { VISUAL_WORLDS } from '../scenes/sceneRegistry';
import { SHADER_TEMPLATES } from '../shaders/shaderTemplates';
import { getExportDimensions } from '../export/VideoExporter';
import { DEMO_TRACKS } from '../audio/demoTracks';

type TabKey = 'scene' | 'audio' | 'motion' | 'effects' | 'text' | 'export';

interface SettingsPanelProps {
  sceneConfig: SceneConfig;
  audioSensitivities: AudioSensitivities;
  motionConfig: MotionConfig;
  effectsConfig: EffectsConfig;
  textConfig: TextOverlayConfig;
  exportConfig: ExportConfig;
  audioDuration?: number;
  audioTrackMeta?: {
    title: string;
    artist: string;
    fileName: string;
    duration: number;
    demoId: string;
  };
  isMicActive?: boolean;
  onUploadAudio?: () => void;
  onSelectDemoTrack?: (trackId: string) => void;
  onToggleMic?: () => void;
  onOpenShaderLibrary?: () => void;
  onUpdateScene: (updates: Partial<SceneConfig>) => void;
  onUpdateAudio: (updates: Partial<AudioSensitivities>) => void;
  onUpdateMotion: (updates: Partial<MotionConfig>) => void;
  onUpdateEffects: (updates: Partial<EffectsConfig>) => void;
  onUpdateText: (updates: Partial<TextOverlayConfig>) => void;
  onUpdateExport: (updates: Partial<ExportConfig>) => void;
  onTriggerExport: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  sceneConfig,
  audioSensitivities,
  motionConfig,
  effectsConfig,
  textConfig,
  exportConfig,
  audioDuration = 32,
  audioTrackMeta,
  isMicActive = false,
  onUploadAudio,
  onSelectDemoTrack,
  onToggleMic,
  onOpenShaderLibrary,
  onUpdateScene,
  onUpdateAudio,
  onUpdateMotion,
  onUpdateEffects,
  onUpdateText,
  onUpdateExport,
  onTriggerExport,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('scene');

  const tabs = [
    { key: 'scene' as TabKey, label: 'Scene', icon: Layers },
    { key: 'audio' as TabKey, label: 'Audio', icon: Volume2 },
    { key: 'motion' as TabKey, label: 'Motion', icon: Activity },
    { key: 'effects' as TabKey, label: 'Effects', icon: Sparkles },
    { key: 'text' as TabKey, label: 'Text', icon: Type },
    { key: 'export' as TabKey, label: 'Export', icon: Download },
  ];

  return (
    <aside
      id="editor-settings-panel"
      className="w-80 bg-[#0d0f14] border-l border-[#1b2029] flex flex-col h-full z-20 select-none text-xs"
    >
      {/* Tabs Header */}
      <div className="flex border-b border-[#1b2029] bg-[#090b0e] overflow-x-auto no-scrollbar">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.key;
          return (
            <button
              key={t.key}
              id={`tab-btn-${t.key}`}
              onClick={() => setActiveTab(t.key)}
              className={`flex-1 min-w-[50px] py-3 flex flex-col items-center gap-1 font-medium transition-colors cursor-pointer border-b-2 ${
                isActive
                  ? 'border-sky-400 text-white bg-[#12151d]'
                  : 'border-transparent text-neutral-500 hover:text-neutral-300'
              }`}
            >
              <Icon size={14} />
              <span className="text-[10px] tracking-tight">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content Container */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* ================= SCENE TAB ================= */}
        {activeTab === 'scene' && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-neutral-400 font-medium flex items-center gap-1.5">
                  <Layers size={13} className="text-sky-400" />
                  Visual World
                </label>
                <span className="text-[10px] text-neutral-500 font-mono">11 Worlds</span>
              </div>

              {/* Grouped Visual Worlds */}
              <div className="space-y-3">
                {/* Subject Reactive Category */}
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-sky-400 block mb-1">
                    ★ Subject Reactive
                  </span>
                  {VISUAL_WORLDS.filter((w) => w.category === 'Subject Reactive').map((w) => (
                    <button
                      key={w.id}
                      id={`btn-world-select-${w.id}`}
                      onClick={() => onUpdateScene({ worldId: w.id })}
                      className={`w-full p-2.5 rounded text-left border transition cursor-pointer flex flex-col ${
                        sceneConfig.worldId === w.id
                          ? 'bg-[#15233b] border-sky-400 text-white shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                          : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sky-200">{w.name}</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800">
                          {w.category}
                        </span>
                      </div>
                      <span className="text-[10px] text-neutral-400 mt-0.5">{w.tagline}</span>
                    </button>
                  ))}
                </div>

                {/* Cinematic Worlds */}
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-neutral-400 block mb-1">
                    Cinematic Worlds
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {VISUAL_WORLDS.filter(
                      (w) =>
                        w.category === 'Procedural Fluid' ||
                        w.category === 'Planetary Physics' ||
                        w.category === 'Cyberpunk Space' ||
                        w.category === 'Optical Shader' ||
                        w.category === 'Optical Dispersion'
                    ).map((w) => (
                      <button
                        key={w.id}
                        id={`btn-world-select-${w.id}`}
                        onClick={() => onUpdateScene({ worldId: w.id })}
                        className={`p-2 rounded text-left border transition cursor-pointer flex flex-col ${
                          sceneConfig.worldId === w.id
                            ? 'bg-[#151c2a] border-sky-500/80 text-white'
                            : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-neutral-200">{w.name}</span>
                          <span className="text-[9px] font-mono text-neutral-500">{w.category}</span>
                        </div>
                        <span className="text-[10px] text-neutral-400 mt-0.5">{w.tagline}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Abstract Worlds */}
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-neutral-400 block mb-1">
                    Abstract Worlds
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    {VISUAL_WORLDS.filter(
                      (w) =>
                        w.category === 'GPU Particles' ||
                        w.category === 'Audio Surface' ||
                        w.category === 'Astrophysics Simulation' ||
                        w.category === 'Modern Studio' ||
                        w.category === 'Generative Structure'
                    ).map((w) => (
                      <button
                        key={w.id}
                        id={`btn-world-select-${w.id}`}
                        onClick={() => onUpdateScene({ worldId: w.id })}
                        className={`p-2 rounded text-left border transition cursor-pointer flex flex-col ${
                          sceneConfig.worldId === w.id
                            ? 'bg-[#151c2a] border-sky-500/80 text-white'
                            : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-neutral-200">{w.name}</span>
                          <span className="text-[9px] font-mono text-neutral-500">{w.category}</span>
                        </div>
                        <span className="text-[10px] text-neutral-400 mt-0.5">{w.tagline}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Procedural GLSL Shaders */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-neutral-400 block">
                      Procedural GLSL Shaders
                    </span>
                    {onOpenShaderLibrary && (
                      <button
                        type="button"
                        onClick={onOpenShaderLibrary}
                        className="text-[10px] text-sky-400 hover:text-sky-300 font-medium flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles size={11} />
                        <span>Shader Library</span>
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {VISUAL_WORLDS.filter((w) => w.category === 'Procedural Shaders').map((w) => (
                      <button
                        key={w.id}
                        id={`btn-world-select-${w.id}`}
                        onClick={() => onUpdateScene({ worldId: w.id })}
                        className={`p-2 rounded text-left border transition cursor-pointer flex flex-col ${
                          sceneConfig.worldId === w.id
                            ? 'bg-sky-950/30 border-sky-500 text-white shadow-sm'
                            : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-neutral-200 flex items-center gap-1.5">
                            <Sparkles size={12} className="text-sky-400" />
                            {w.name}
                          </span>
                          <span className="text-[9px] font-mono text-sky-400/80 bg-sky-500/10 px-1.5 py-0.5 rounded uppercase">
                            {sceneConfig.shaderTemplate?.activeTemplate || 'pulse'}
                          </span>
                        </div>
                        <span className="text-[10px] text-neutral-400 mt-0.5">{w.tagline}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* GLSL Shader Library Controls when active */}
            {sceneConfig.worldId === 'shader-library' && (
              <div className="pt-2 border-t border-[#1b2029] space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-neutral-300 font-medium text-xs flex items-center gap-1.5">
                    <Sparkles size={13} className="text-sky-400" />
                    <span>Shader Templates</span>
                  </label>
                  {onOpenShaderLibrary && (
                    <button
                      type="button"
                      onClick={onOpenShaderLibrary}
                      className="px-2 py-1 rounded text-[10px] font-medium bg-sky-500/20 text-sky-300 hover:bg-sky-500/30 border border-sky-400/30 transition cursor-pointer"
                    >
                      Open Full Library
                    </button>
                  )}
                </div>

                {/* Template quick-toggle pills/cards */}
                <div className="grid grid-cols-2 gap-1.5">
                  {SHADER_TEMPLATES.map((tmpl) => {
                    const isActive =
                      (sceneConfig.shaderTemplate?.activeTemplate || 'pulse') === tmpl.id;
                    return (
                      <button
                        key={tmpl.id}
                        type="button"
                        onClick={() => {
                          const prev = sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG;
                          onUpdateScene({
                            shaderTemplate: {
                              ...prev,
                              activeTemplate: tmpl.id,
                              speed: tmpl.defaultParams.speed,
                              intensity: tmpl.defaultParams.intensity,
                              audioReactivity: tmpl.defaultParams.audioReactivity,
                              complexity: tmpl.defaultParams.complexity,
                              wireframe: tmpl.defaultParams.wireframe,
                              primaryColor: tmpl.defaultParams.primaryColor,
                              secondaryColor: tmpl.defaultParams.secondaryColor,
                              accentColor: tmpl.defaultParams.accentColor,
                            },
                          });
                        }}
                        className={`p-2 rounded text-left border transition cursor-pointer flex flex-col justify-between ${
                          isActive
                            ? 'bg-sky-500/20 border-sky-400 text-white shadow-sm'
                            : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600 hover:text-neutral-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium">{tmpl.name}</span>
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/20"
                            style={{ backgroundColor: tmpl.defaultParams.primaryColor }}
                          />
                        </div>
                        <span className="text-[9px] text-neutral-500 truncate mt-1">
                          {tmpl.category}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Uniform Controls */}
                <div className="bg-[#12151c] p-3 rounded border border-[#1e232d] space-y-2.5 text-xs">
                  <div>
                    <div className="flex justify-between text-neutral-400 mb-1">
                      <span>Audio Reactivity</span>
                      <span className="font-mono text-white">
                        {(sceneConfig.shaderTemplate?.audioReactivity ?? 1.4).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={3.0}
                      step={0.05}
                      value={sceneConfig.shaderTemplate?.audioReactivity ?? 1.4}
                      onChange={(e) =>
                        onUpdateScene({
                          shaderTemplate: {
                            ...(sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG),
                            audioReactivity: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-neutral-400 mb-1">
                      <span>Shader Speed</span>
                      <span className="font-mono text-white">
                        {(sceneConfig.shaderTemplate?.speed ?? 1.0).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={3.0}
                      step={0.05}
                      value={sceneConfig.shaderTemplate?.speed ?? 1.0}
                      onChange={(e) =>
                        onUpdateScene({
                          shaderTemplate: {
                            ...(sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG),
                            speed: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-neutral-400 mb-1">
                      <span>Luminescence Intensity</span>
                      <span className="font-mono text-white">
                        {(sceneConfig.shaderTemplate?.intensity ?? 1.3).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={3.0}
                      step={0.05}
                      value={sceneConfig.shaderTemplate?.intensity ?? 1.3}
                      onChange={(e) =>
                        onUpdateScene({
                          shaderTemplate: {
                            ...(sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG),
                            intensity: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[#1b2029]">
              <label className="text-neutral-400 font-medium block mb-2 flex items-center gap-1.5">
                <Camera size={13} className="text-indigo-400" />
                Camera Setup
              </label>
              <div className="space-y-3 bg-[#12151c] p-3 rounded border border-[#1e232d]">
                <div>
                  <div className="flex justify-between text-neutral-400 mb-1">
                    <span>Field of View (FOV)</span>
                    <span className="font-mono text-white">{sceneConfig.cameraFov}°</span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={85}
                    value={sceneConfig.cameraFov}
                    onChange={(e) => onUpdateScene({ cameraFov: Number(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-neutral-400 mb-1">
                    <span>Camera Distance</span>
                    <span className="font-mono text-white">{sceneConfig.cameraDistance.toFixed(1)}m</span>
                  </div>
                  <input
                    type="range"
                    min={3.0}
                    max={12.0}
                    step={0.1}
                    value={sceneConfig.cameraDistance}
                    onChange={(e) => onUpdateScene({ cameraDistance: Number(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-neutral-300">Auto Orbit</span>
                  <input
                    type="checkbox"
                    checked={sceneConfig.cameraAutoOrbit}
                    onChange={(e) => onUpdateScene({ cameraAutoOrbit: e.target.checked })}
                    className="accent-sky-400 cursor-pointer"
                  />
                </div>

                {sceneConfig.cameraAutoOrbit && (
                  <div>
                    <div className="flex justify-between text-neutral-400 mb-1">
                      <span>Orbit Speed</span>
                      <span className="font-mono text-white">{sceneConfig.cameraOrbitSpeed.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={1.5}
                      step={0.05}
                      value={sceneConfig.cameraOrbitSpeed}
                      onChange={(e) => onUpdateScene({ cameraOrbitSpeed: Number(e.target.value) })}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-[#1b2029]">
              <label className="text-neutral-400 font-medium block mb-2 flex items-center gap-1.5">
                <Palette size={13} className="text-pink-400" />
                Color & Material
              </label>
              <div className="grid grid-cols-3 gap-2 bg-[#12151c] p-3 rounded border border-[#1e232d]">
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-neutral-400">Primary</span>
                  <input
                    type="color"
                    value={sceneConfig.primaryColor}
                    onChange={(e) => onUpdateScene({ primaryColor: e.target.value })}
                    className="w-8 h-8 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                  />
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-neutral-400">Secondary</span>
                  <input
                    type="color"
                    value={sceneConfig.secondaryColor}
                    onChange={(e) => onUpdateScene({ secondaryColor: e.target.value })}
                    className="w-8 h-8 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                  />
                </div>
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-neutral-400">Accent</span>
                  <input
                    type="color"
                    value={sceneConfig.accentColor}
                    onChange={(e) => onUpdateScene({ accentColor: e.target.value })}
                    className="w-8 h-8 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                  />
                </div>
              </div>
            </div>

            {/* Three-Point Studio Lighting Rig */}
            <div className="pt-2 border-t border-[#1b2029]">
              <div className="flex items-center justify-between mb-2">
                <label className="text-neutral-400 font-medium flex items-center gap-1.5">
                  <Sun size={13} className="text-amber-400" />
                  Three-Point Studio Lighting
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-amber-300/80 font-mono">
                    {(sceneConfig.lighting?.enabled ?? DEFAULT_LIGHTING_CONFIG.enabled) ? 'Active Rig' : 'Disabled'}
                  </span>
                  <input
                    type="checkbox"
                    id="checkbox-enable-three-point-light"
                    checked={sceneConfig.lighting?.enabled ?? DEFAULT_LIGHTING_CONFIG.enabled}
                    onChange={(e) => {
                      const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                      onUpdateScene({ lighting: { ...cur, enabled: e.target.checked } });
                    }}
                    className="accent-amber-400 cursor-pointer"
                    title="Enable Three-Point Lighting Rig"
                  />
                </div>
              </div>

              <div className="space-y-3 bg-[#12151c] p-3 rounded-lg border border-[#1e232d]">
                {/* Lighting Presets */}
                <div>
                  <span className="text-[10px] text-neutral-400 block mb-1.5 font-medium">Studio Lighting Presets</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'classic', label: 'Classic 3-Point', key: 2.8, fill: 1.8, rim: 2.5, amb: 0.85, master: 1.4, kc: '#ffffff', fc: '#bfdbfe', rc: '#e0e7ff' },
                      { id: 'high-key', label: 'High-Key Bright', key: 3.4, fill: 2.4, rim: 2.8, amb: 1.2, master: 1.8, kc: '#ffffff', fc: '#f1f5f9', rc: '#ffffff' },
                      { id: 'dramatic', label: 'Dramatic Edge', key: 3.8, fill: 0.8, rim: 3.5, amb: 0.45, master: 1.5, kc: '#fff7ed', fc: '#38bdf8', rc: '#f43f5e' },
                      { id: 'warm-sunset', label: 'Warm Sunset', key: 3.0, fill: 1.6, rim: 2.8, amb: 0.8, master: 1.5, kc: '#fde047', fc: '#c084fc', rc: '#fb923c' },
                      { id: 'cyber-neon', label: 'Cyber Neon', key: 2.8, fill: 2.2, rim: 3.8, amb: 0.7, master: 1.5, kc: '#38bdf8', fc: '#a855f7', rc: '#f43f5e' },
                    ].map((p) => {
                      const isSelected = (sceneConfig.lighting?.preset ?? 'classic') === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          id={`btn-light-preset-${p.id}`}
                          onClick={() => {
                            const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                            onUpdateScene({
                              lighting: {
                                ...cur,
                                preset: p.id as any,
                                masterIntensity: p.master,
                                keyIntensity: p.key,
                                fillIntensity: p.fill,
                                rimIntensity: p.rim,
                                ambientIntensity: p.amb,
                                keyColor: p.kc,
                                fillColor: p.fc,
                                rimColor: p.rc,
                              },
                            });
                          }}
                          className={`px-2 py-1.5 rounded text-[10px] font-medium border text-center transition cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500/20 border-amber-400/80 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                              : 'bg-[#0b0e14] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Master Light Multiplier */}
                <div>
                  <div className="flex justify-between text-neutral-300 text-xs mb-1">
                    <span className="font-semibold text-amber-200">Master Brightness</span>
                    <span className="font-mono text-amber-300">
                      {(sceneConfig.lighting?.masterIntensity ?? DEFAULT_LIGHTING_CONFIG.masterIntensity).toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    id="slider-light-master"
                    min={0.5}
                    max={3.5}
                    step={0.1}
                    value={sceneConfig.lighting?.masterIntensity ?? DEFAULT_LIGHTING_CONFIG.masterIntensity}
                    onChange={(e) => {
                      const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                      onUpdateScene({
                        lighting: { ...cur, masterIntensity: Number(e.target.value) },
                      });
                    }}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                {/* 3 Point Light Channels (Key, Fill, Rim) */}
                <div className="space-y-2.5 pt-2 border-t border-[#1e232d]">
                  {/* Key Light Channel */}
                  <div className="p-2 rounded bg-[#0b0e14] border border-[#1b2029]">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-amber-400" />
                        <span className="text-[11px] font-semibold text-white">1. Key Light (Main)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          id="color-key-light"
                          value={sceneConfig.lighting?.keyColor ?? DEFAULT_LIGHTING_CONFIG.keyColor}
                          onChange={(e) => {
                            const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                            onUpdateScene({ lighting: { ...cur, keyColor: e.target.value } });
                          }}
                          className="w-5 h-5 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                          title="Key Light Tint"
                        />
                        <span className="font-mono text-[10px] text-amber-300">
                          {(sceneConfig.lighting?.keyIntensity ?? DEFAULT_LIGHTING_CONFIG.keyIntensity).toFixed(1)}
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      id="slider-key-light"
                      min={0.5}
                      max={5.0}
                      step={0.1}
                      value={sceneConfig.lighting?.keyIntensity ?? DEFAULT_LIGHTING_CONFIG.keyIntensity}
                      onChange={(e) => {
                        const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                        onUpdateScene({
                          lighting: { ...cur, keyIntensity: Number(e.target.value) },
                        });
                      }}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                    <div className="text-[9px] text-neutral-500 flex justify-between mt-0.5">
                      <span>45° Primary Elevation</span>
                      <span>Highlights & Form</span>
                    </div>
                  </div>

                  {/* Fill Light Channel */}
                  <div className="p-2 rounded bg-[#0b0e14] border border-[#1b2029]">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-sky-400" />
                        <span className="text-[11px] font-semibold text-white">2. Fill Light (Opposite)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          id="color-fill-light"
                          value={sceneConfig.lighting?.fillColor ?? DEFAULT_LIGHTING_CONFIG.fillColor}
                          onChange={(e) => {
                            const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                            onUpdateScene({ lighting: { ...cur, fillColor: e.target.value } });
                          }}
                          className="w-5 h-5 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                          title="Fill Light Tint"
                        />
                        <span className="font-mono text-[10px] text-sky-300">
                          {(sceneConfig.lighting?.fillIntensity ?? DEFAULT_LIGHTING_CONFIG.fillIntensity).toFixed(1)}
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      id="slider-fill-light"
                      min={0.2}
                      max={3.5}
                      step={0.1}
                      value={sceneConfig.lighting?.fillIntensity ?? DEFAULT_LIGHTING_CONFIG.fillIntensity}
                      onChange={(e) => {
                        const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                        onUpdateScene({
                          lighting: { ...cur, fillIntensity: Number(e.target.value) },
                        });
                      }}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                    <div className="text-[9px] text-neutral-500 flex justify-between mt-0.5">
                      <span>Counter-Angle Fill</span>
                      <span>Lifts Deep Shadows</span>
                    </div>
                  </div>

                  {/* Rim Light Channel */}
                  <div className="p-2 rounded bg-[#0b0e14] border border-[#1b2029]">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-indigo-400" />
                        <span className="text-[11px] font-semibold text-white">3. Back / Rim Light</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          id="color-rim-light"
                          value={sceneConfig.lighting?.rimColor ?? DEFAULT_LIGHTING_CONFIG.rimColor}
                          onChange={(e) => {
                            const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                            onUpdateScene({ lighting: { ...cur, rimColor: e.target.value } });
                          }}
                          className="w-5 h-5 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                          title="Rim Light Tint"
                        />
                        <span className="font-mono text-[10px] text-indigo-300">
                          {(sceneConfig.lighting?.rimIntensity ?? DEFAULT_LIGHTING_CONFIG.rimIntensity).toFixed(1)}
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      id="slider-rim-light"
                      min={0.5}
                      max={5.0}
                      step={0.1}
                      value={sceneConfig.lighting?.rimIntensity ?? DEFAULT_LIGHTING_CONFIG.rimIntensity}
                      onChange={(e) => {
                        const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                        onUpdateScene({
                          lighting: { ...cur, rimIntensity: Number(e.target.value) },
                        });
                      }}
                      className="w-full accent-indigo-400 cursor-pointer"
                    />
                    <div className="text-[9px] text-neutral-500 flex justify-between mt-0.5">
                      <span>Rear Kicker / Backlight</span>
                      <span>Edges & Silhouettes</span>
                    </div>
                  </div>

                  {/* Ambient & Environment Fill */}
                  <div>
                    <div className="flex justify-between text-neutral-400 mb-1">
                      <span>Ambient / Hemisphere Fill</span>
                      <span className="font-mono text-white">
                        {(sceneConfig.lighting?.ambientIntensity ?? DEFAULT_LIGHTING_CONFIG.ambientIntensity).toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      id="slider-ambient-fill"
                      min={0.2}
                      max={2.0}
                      step={0.05}
                      value={sceneConfig.lighting?.ambientIntensity ?? DEFAULT_LIGHTING_CONFIG.ambientIntensity}
                      onChange={(e) => {
                        const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                        onUpdateScene({
                          lighting: { ...cur, ambientIntensity: Number(e.target.value) },
                        });
                      }}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  {/* Audio Reactive Pulse Toggle */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-neutral-300">Beat-Reactive Pulse</span>
                    <input
                      type="checkbox"
                      id="checkbox-light-beat-pulse"
                      checked={sceneConfig.lighting?.audioReactive ?? DEFAULT_LIGHTING_CONFIG.audioReactive}
                      onChange={(e) => {
                        const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                        onUpdateScene({
                          lighting: { ...cur, audioReactive: e.target.checked },
                        });
                      }}
                      className="accent-amber-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= AUDIO TAB ================= */}
        {activeTab === 'audio' && (
          <div className="space-y-4">
            {/* Audio Source & Upload Card */}
            <div className="bg-[#12151c] p-3 rounded-lg border border-[#1e232d] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Music size={14} className="text-sky-400" />
                  Audio Source & File
                </label>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-950/80 text-sky-300 border border-sky-800/60">
                  {isMicActive ? 'Microphone' : 'Audio File'}
                </span>
              </div>

              {/* Current Active Track Info */}
              <div className="p-2.5 rounded bg-[#0b0e14] border border-[#1e232d] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center shrink-0">
                    {isMicActive ? (
                      <Mic size={16} className="text-rose-400 animate-pulse" />
                    ) : (
                      <FileAudio size={16} className="text-sky-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {isMicActive ? 'Live Microphone Input' : audioTrackMeta?.title || 'Loaded Track'}
                    </p>
                    <p className="text-[10px] text-neutral-400 truncate">
                      {isMicActive
                        ? 'Speech & vocal harmonics'
                        : `${audioTrackMeta?.artist || 'Unknown'} • ${Math.round(audioDuration)}s`}
                    </p>
                  </div>
                </div>

                {isMicActive && (
                  <span className="text-[10px] font-bold text-rose-400 animate-pulse px-2 py-0.5 bg-rose-950 border border-rose-800 rounded">
                    ACTIVE
                  </span>
                )}
              </div>

              {/* Upload Button */}
              {onUploadAudio && (
                <button
                  id="btn-settings-upload-audio"
                  type="button"
                  onClick={onUploadAudio}
                  className="w-full py-2.5 px-3 rounded-lg bg-gradient-to-r from-sky-500/20 to-indigo-500/20 hover:from-sky-500/30 hover:to-indigo-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-sm active:scale-[0.99]"
                >
                  <Upload size={14} className="text-sky-400" />
                  <span>Upload Audio File (MP3, WAV, FLAC, AAC, OGG)</span>
                </button>
              )}

              {/* Built-In Demo Tracks Switching */}
              <div>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-neutral-400 block mb-1.5">
                  Built-In Synthesizer Demos
                </span>
                <div className="grid grid-cols-1 gap-1.5">
                  {DEMO_TRACKS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectDemoTrack && onSelectDemoTrack(t.id)}
                      className={`w-full px-2.5 py-1.5 rounded text-left text-xs border transition cursor-pointer flex items-center justify-between ${
                        !isMicActive && audioTrackMeta?.demoId === t.id
                          ? 'bg-sky-950/50 border-sky-500 text-sky-200 font-medium'
                          : 'bg-[#0b0e14] border-[#1e232d] text-neutral-300 hover:border-neutral-600'
                      }`}
                    >
                      <div className="truncate">
                        <span className="font-medium text-xs">{t.title}</span>
                        <span className="text-[10px] text-neutral-500 ml-1.5">({t.genre})</span>
                      </div>
                      <span className="text-[10px] font-mono text-neutral-400 shrink-0">{t.durationSec}s</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Microphone Switch */}
              {onToggleMic && (
                <button
                  type="button"
                  onClick={onToggleMic}
                  className={`w-full py-2 px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 transition cursor-pointer ${
                    isMicActive
                      ? 'bg-rose-950/60 border-rose-500 text-rose-300'
                      : 'bg-[#0b0e14] border-[#1e232d] text-neutral-300 hover:text-white hover:border-neutral-600'
                  }`}
                >
                  <Mic size={14} className={isMicActive ? 'text-rose-400' : 'text-neutral-400'} />
                  <span>{isMicActive ? 'Stop Live Microphone' : 'Use Live Microphone Voice Input'}</span>
                </button>
              )}
            </div>

            {/* Audio Sensitivities Sliders */}
            <div className="bg-[#12151c] p-3 rounded border border-[#1e232d] space-y-3.5">
              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Bass Sensitivity</span>
                  <span className="font-mono text-white">{audioSensitivities.bassSensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={audioSensitivities.bassSensitivity}
                  onChange={(e) => onUpdateAudio({ bassSensitivity: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Mid Sensitivity</span>
                  <span className="font-mono text-white">{audioSensitivities.midSensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={audioSensitivities.midSensitivity}
                  onChange={(e) => onUpdateAudio({ midSensitivity: Number(e.target.value) })}
                  className="w-full accent-indigo-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Treble Sensitivity</span>
                  <span className="font-mono text-white">{audioSensitivities.trebleSensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={audioSensitivities.trebleSensitivity}
                  onChange={(e) => onUpdateAudio({ trebleSensitivity: Number(e.target.value) })}
                  className="w-full accent-purple-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Beat Sensitivity</span>
                  <span className="font-mono text-white">{audioSensitivities.beatSensitivity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={audioSensitivities.beatSensitivity}
                  onChange={(e) => onUpdateAudio({ beatSensitivity: Number(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>FFT Smoothing Factor</span>
                  <span className="font-mono text-white">{Math.round(audioSensitivities.smoothing * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={0.95}
                  step={0.02}
                  value={audioSensitivities.smoothing}
                  onChange={(e) => onUpdateAudio({ smoothing: Number(e.target.value) })}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
                <span className="text-[10px] text-neutral-500 block mt-1">
                  Higher smoothing eliminates jitter; lower values maximize instantaneous twitch response.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ================= MOTION TAB ================= */}
        {activeTab === 'motion' && (
          <div className="space-y-4">
            <div className="bg-[#12151c] p-3 rounded border border-[#1e232d] space-y-3.5">
              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Global Motion Intensity</span>
                  <span className="font-mono text-white">{motionConfig.intensity.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={motionConfig.intensity}
                  onChange={(e) => onUpdateMotion({ intensity: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Simulation Speed</span>
                  <span className="font-mono text-white">{motionConfig.speed.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={motionConfig.speed}
                  onChange={(e) => onUpdateMotion({ speed: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Camera Movement Reaction</span>
                  <span className="font-mono text-white">{motionConfig.cameraMovement.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={2.0}
                  step={0.05}
                  value={motionConfig.cameraMovement}
                  onChange={(e) => onUpdateMotion({ cameraMovement: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Depth Parallax</span>
                  <span className="font-mono text-white">{motionConfig.depth.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={motionConfig.depth}
                  onChange={(e) => onUpdateMotion({ depth: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Geometric Distortion</span>
                  <span className="font-mono text-white">{motionConfig.distortion.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={2.5}
                  step={0.05}
                  value={motionConfig.distortion}
                  onChange={(e) => onUpdateMotion({ distortion: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {/* ================= EFFECTS TAB ================= */}
        {activeTab === 'effects' && (
          <div className="space-y-4">
            <div className="bg-[#12151c] p-3 rounded border border-[#1e232d] space-y-3.5">
              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Glow / Bloom Radiance</span>
                  <span className="font-mono text-white">{effectsConfig.glow.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={2.5}
                  step={0.05}
                  value={effectsConfig.glow}
                  onChange={(e) => onUpdateEffects({ glow: Number(e.target.value) })}
                  className="w-full accent-pink-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Chromatic Aberration</span>
                  <span className="font-mono text-white">{effectsConfig.chromaticAberration.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={1.0}
                  step={0.02}
                  value={effectsConfig.chromaticAberration}
                  onChange={(e) => onUpdateEffects({ chromaticAberration: Number(e.target.value) })}
                  className="w-full accent-indigo-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Vignette Falloff</span>
                  <span className="font-mono text-white">{effectsConfig.vignette.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={1.0}
                  step={0.02}
                  value={effectsConfig.vignette}
                  onChange={(e) => onUpdateEffects({ vignette: Number(e.target.value) })}
                  className="w-full accent-neutral-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Cinematic Film Grain</span>
                  <span className="font-mono text-white">{effectsConfig.filmGrain.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={1.0}
                  step={0.02}
                  value={effectsConfig.filmGrain}
                  onChange={(e) => onUpdateEffects({ filmGrain: Number(e.target.value) })}
                  className="w-full accent-neutral-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Atmospheric Mist</span>
                  <span className="font-mono text-white">{effectsConfig.mist.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={1.0}
                  step={0.02}
                  value={effectsConfig.mist}
                  onChange={(e) => onUpdateEffects({ mist: Number(e.target.value) })}
                  className="w-full accent-neutral-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {/* ================= TEXT TAB ================= */}
        {activeTab === 'text' && (
          <div className="space-y-4">
            <div className="bg-[#12151c] p-3 rounded border border-[#1e232d] space-y-3">
              <div>
                <label className="text-neutral-400 block mb-1">Artist Name</label>
                <input
                  type="text"
                  value={textConfig.artist}
                  onChange={(e) => onUpdateText({ artist: e.target.value })}
                  placeholder="e.g. Tycho"
                  className="w-full bg-[#171b24] border border-[#282f3d] px-2.5 py-1.5 rounded text-white outline-none"
                />
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Song Title</label>
                <input
                  type="text"
                  value={textConfig.songTitle}
                  onChange={(e) => onUpdateText({ songTitle: e.target.value })}
                  placeholder="e.g. Awake"
                  className="w-full bg-[#171b24] border border-[#282f3d] px-2.5 py-1.5 rounded text-white outline-none font-medium"
                />
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Custom Secondary Text</label>
                <input
                  type="text"
                  value={textConfig.customText}
                  onChange={(e) => onUpdateText({ customText: e.target.value })}
                  placeholder="e.g. Official Visualizer • 2026"
                  className="w-full bg-[#171b24] border border-[#282f3d] px-2.5 py-1.5 rounded text-white outline-none"
                />
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Typography Font</label>
                <select
                  value={textConfig.font}
                  onChange={(e) => onUpdateText({ font: e.target.value as unknown as TextOverlayConfig['font'] })}
                  className="w-full bg-[#171b24] border border-[#282f3d] px-2 py-1.5 rounded text-white outline-none"
                >
                  <option value="Space Grotesk">Space Grotesk (Editorial Tech)</option>
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans (Modern Clean)</option>
                  <option value="Cinzel">Cinzel (Luxury Cinematic Serif)</option>
                  <option value="monospace">Monospace (Code / Cyber)</option>
                </select>
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Layout Position</label>
                <select
                  value={textConfig.position}
                  onChange={(e) => onUpdateText({ position: e.target.value as unknown as TextOverlayConfig['position'] })}
                  className="w-full bg-[#171b24] border border-[#282f3d] px-2 py-1.5 rounded text-white outline-none"
                >
                  <option value="bottom-left">Bottom Left (Classic Record)</option>
                  <option value="bottom-center">Bottom Center (Minimal Centered)</option>
                  <option value="top-left">Top Left (Architectural)</option>
                  <option value="center">Screen Center (Impact)</option>
                  <option value="minimal-bottom">Minimal Bottom Ribbon</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Font Size</span>
                  <span className="font-mono text-white">{textConfig.size}px</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={64}
                  value={textConfig.size}
                  onChange={(e) => onUpdateText({ size: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Opacity</span>
                  <span className="font-mono text-white">{Math.round(textConfig.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.0}
                  max={1.0}
                  step={0.05}
                  value={textConfig.opacity}
                  onChange={(e) => onUpdateText({ opacity: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        )}

        {/* ================= EXPORT TAB ================= */}
        {activeTab === 'export' && (() => {
          const { width, height } = getExportDimensions(exportConfig.aspectRatio, exportConfig.resolution);
          return (
            <div className="space-y-4">
              {/* Quality & Audio Badges */}
              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div className="p-2 rounded-lg bg-sky-950/40 border border-sky-800/40 text-sky-300 flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Audio: 320 kbps Stereo</span>
                </div>
                <div className="p-2 rounded-lg bg-indigo-950/40 border border-indigo-800/40 text-indigo-300 flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                  <span>Buffer: {width}×{height} px</span>
                </div>
              </div>

              <div className="bg-[#12151c] p-3 rounded-xl border border-[#1e232d] space-y-3.5">
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-neutral-400">Aspect Ratio</label>
                    <span className="text-[10px] text-neutral-500 font-mono">
                      {exportConfig.aspectRatio === '16:9' ? 'Landscape' : exportConfig.aspectRatio === '9:16' ? 'Vertical' : 'Square'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['16:9', '9:16', '1:1'] as const).map((ar) => (
                      <button
                        key={ar}
                        onClick={() => onUpdateExport({ aspectRatio: ar })}
                        className={`py-2 rounded-lg border text-center font-medium transition cursor-pointer ${
                          exportConfig.aspectRatio === ar
                            ? 'bg-sky-950/60 border-sky-400 text-sky-200'
                            : 'bg-[#181b24] border-[#252c3b] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        {ar}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-neutral-400">Render Resolution</label>
                    <span className="text-sky-400 font-mono text-[10px] font-semibold">
                      {width} × {height}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['1080p', '1440p', '4K'] as const).map((res) => (
                      <button
                        key={res}
                        onClick={() => onUpdateExport({ resolution: res })}
                        className={`py-2 rounded-lg border text-center font-medium transition cursor-pointer ${
                          exportConfig.resolution === res
                            ? 'bg-sky-950/60 border-sky-400 text-sky-200'
                            : 'bg-[#181b24] border-[#252c3b] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        {res}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-neutral-400 block mb-1.5">Frame Rate (FPS)</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([24, 30, 60] as const).map((fps) => (
                      <button
                        key={fps}
                        onClick={() => onUpdateExport({ fps })}
                        className={`py-2 rounded-lg border text-center font-medium transition cursor-pointer ${
                          exportConfig.fps === fps
                            ? 'bg-sky-950/60 border-sky-400 text-sky-200'
                            : 'bg-[#181b24] border-[#252c3b] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-neutral-400 block mb-1.5">Container Format</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['webm', 'mp4'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        onClick={() => onUpdateExport({ format: fmt })}
                        className={`py-2 rounded-lg border text-center font-medium uppercase transition cursor-pointer ${
                          exportConfig.format === fmt
                            ? 'bg-sky-950/60 border-sky-400 text-sky-200'
                            : 'bg-[#181b24] border-[#252c3b] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-neutral-400">Duration</label>
                    <span className="font-mono text-white text-[11px]">
                      {exportConfig.durationSec || Math.round(audioDuration)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={Math.max(15, Math.round(audioDuration || 60))}
                    step={1}
                    value={exportConfig.durationSec || Math.round(audioDuration)}
                    onChange={(e) => onUpdateExport({ durationSec: Number(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <button
                  id="btn-settings-start-export"
                  onClick={onTriggerExport}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-semibold text-xs shadow-md hover:opacity-95 active:scale-95 transition cursor-pointer flex items-center justify-center gap-2 mt-2"
                >
                  <Download size={14} />
                  <span>Configure & Render Video</span>
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </aside>
  );
};
