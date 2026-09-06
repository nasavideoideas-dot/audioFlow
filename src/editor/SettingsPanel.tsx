import React, { useState, useEffect } from 'react';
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
  FileAudio,
  Sliders,
  ChevronDown,
  ChevronUp,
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
import { getAllShaderTemplates, ShaderTemplateDefinition } from '../shaders/shaderTemplates';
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
  onUploadAudio?: () => void;
  onSelectDemoTrack?: (trackId: string) => void;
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
  onUploadAudio,
  onSelectDemoTrack,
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
  const [showAdvancedLighting, setShowAdvancedLighting] = useState(false);
  const [is3DWorldsExpanded, setIs3DWorldsExpanded] = useState(false);
  const [isGLSLExpanded, setIsGLSLExpanded] = useState(true);
  const [availableTemplates, setAvailableTemplates] = useState<ShaderTemplateDefinition[]>(() =>
    getAllShaderTemplates()
  );

  useEffect(() => {
    const handleCustomUpdated = () => {
      setAvailableTemplates(getAllShaderTemplates());
    };
    window.addEventListener('audioflow:custom-shaders-updated', handleCustomUpdated);
    return () => {
      window.removeEventListener('audioflow:custom-shaders-updated', handleCustomUpdated);
    };
  }, []);

  const active3DWorld = VISUAL_WORLDS.find((w) => w.id === sceneConfig.worldId && w.id !== 'shader-library');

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
                {/* Procedural GLSL Shaders Accordion */}
                <div className="rounded-xl border border-sky-500/20 bg-sky-950/10 overflow-hidden">
                  <div
                    onClick={() => setIsGLSLExpanded((prev) => !prev)}
                    className="flex items-center justify-between p-2.5 hover:bg-sky-950/20 transition-colors cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-sky-400 flex items-center gap-1.5">
                        <Sparkles size={11} />
                        Procedural GLSL Shaders
                      </span>
                      {sceneConfig.shaderTemplate?.activeTemplate && (
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/25 uppercase">
                          {sceneConfig.shaderTemplate.activeTemplate}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sky-400/70 p-0.5">
                        {isGLSLExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </span>
                    </div>
                  </div>

                  {isGLSLExpanded && (
                    <div className="p-2.5 pt-0 border-t border-sky-500/15 space-y-2.5 mt-1 animate-in fade-in duration-150">
                      {VISUAL_WORLDS.filter((w) => w.id === 'shader-library').map((w) => (
                        <button
                          key={w.id}
                          id={`btn-world-select-${w.id}`}
                          onClick={() => {
                            onUpdateScene({ worldId: w.id });
                            setIs3DWorldsExpanded(false);
                          }}
                          className={`w-full p-2.5 rounded text-left border transition cursor-pointer flex flex-col ${
                            sceneConfig.worldId === w.id
                              ? 'bg-sky-950/50 border-sky-400 text-white shadow-[0_0_15px_rgba(56,189,248,0.18)]'
                              : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-neutral-200 flex items-center gap-1.5">
                              <Sparkles size={12} className="text-sky-400" />
                              {w.name}
                            </span>
                            <span className="text-[9px] font-mono text-sky-400 bg-sky-500/10 px-1.5 py-0.5 rounded border border-sky-500/20 uppercase">
                              {sceneConfig.shaderTemplate?.activeTemplate || 'pulse'}
                            </span>
                          </div>
                          <span className="text-[10px] text-neutral-400 mt-0.5">{w.tagline}</span>
                        </button>
                      ))}

                      {/* GLSL Shader Library Controls rendered directly inside/under the card */}
                      {sceneConfig.worldId === 'shader-library' && (
                        <div className="pt-2 border-t border-sky-500/20 space-y-3 animate-in fade-in duration-150">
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
                          <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                            {availableTemplates.map((tmpl) => {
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
                                        customGlslVertex: undefined,
                                        customGlslFragment: undefined,
                                      },
                                    });
                                  }}
                                  className={`p-2 rounded text-left border transition cursor-pointer flex flex-col justify-between ${
                                    isActive
                                      ? 'bg-sky-500/20 border-sky-400 text-white shadow-sm'
                                      : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600 hover:text-neutral-200'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-medium truncate">{tmpl.name}</span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {tmpl.isCustom && (
                                        <span className="px-1 py-0.2 text-[8px] font-bold rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                          CUSTOM
                                        </span>
                                      )}
                                      <span
                                        className="w-2.5 h-2.5 rounded-full border border-white/20"
                                        style={{ backgroundColor: tmpl.defaultParams.primaryColor }}
                                      />
                                    </div>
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

                            {/* Shader Color Palette */}
                            <div className="pt-2.5 border-t border-[#1e2430] space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-neutral-400 text-[11px] font-medium flex items-center gap-1">
                                  <Palette size={11} className="text-sky-400" />
                                  Shader Colors
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-neutral-400 text-[10px]">Wireframe</span>
                                  <input
                                    type="checkbox"
                                    checked={!!(sceneConfig.shaderTemplate?.wireframe)}
                                    onChange={(e) =>
                                      onUpdateScene({
                                        shaderTemplate: {
                                          ...(sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG),
                                          wireframe: e.target.checked,
                                        },
                                        wireframe: e.target.checked,
                                      })
                                    }
                                    className="accent-sky-400 cursor-pointer"
                                  />
                                </div>
                              </div>

                              {/* Quick Color Palettes for Shader */}
                              <div className="grid grid-cols-5 gap-1">
                                {[
                                  { name: 'Neon', p: '#06b6d4', s: '#6366f1', a: '#f43f5e' },
                                  { name: 'Sunset', p: '#f97316', s: '#ec4899', a: '#eab308' },
                                  { name: 'Aurora', p: '#10b981', s: '#06b6d4', a: '#a855f7' },
                                  { name: 'Cyber', p: '#ff007f', s: '#00ffff', a: '#7928ca' },
                                  { name: 'Mono', p: '#f1f5f9', s: '#475569', a: '#38bdf8' },
                                ].map((pal) => (
                                  <button
                                    key={pal.name}
                                    type="button"
                                    onClick={() =>
                                      onUpdateScene({
                                        shaderTemplate: {
                                          ...(sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG),
                                          primaryColor: pal.p,
                                          secondaryColor: pal.s,
                                          accentColor: pal.a,
                                        },
                                        primaryColor: pal.p,
                                        secondaryColor: pal.s,
                                        accentColor: pal.a,
                                      })
                                    }
                                    className="group flex flex-col items-center gap-0.5 py-1 px-1 rounded bg-[#181d26] hover:bg-[#222834] border border-[#232a36] hover:border-sky-400/50 transition-all cursor-pointer"
                                    title={`${pal.name} Palette`}
                                  >
                                    <div className="flex gap-0.5 w-full h-1.5 rounded overflow-hidden">
                                      <div className="flex-1" style={{ backgroundColor: pal.p }} />
                                      <div className="flex-1" style={{ backgroundColor: pal.s }} />
                                      <div className="flex-1" style={{ backgroundColor: pal.a }} />
                                    </div>
                                    <span className="text-[8px] text-neutral-400 group-hover:text-white transition-colors">
                                      {pal.name}
                                    </span>
                                  </button>
                                ))}
                              </div>

                              {/* 3 Color Pickers for Shader */}
                              <div className="grid grid-cols-3 gap-2 pt-1">
                                <div className="flex flex-col items-center gap-1">
                                  <span className="text-[9px] text-neutral-400 font-medium">Primary</span>
                                  <input
                                    type="color"
                                    value={sceneConfig.shaderTemplate?.primaryColor || sceneConfig.primaryColor || '#06b6d4'}
                                    onChange={(e) =>
                                      onUpdateScene({
                                        shaderTemplate: {
                                          ...(sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG),
                                          primaryColor: e.target.value,
                                        },
                                        primaryColor: e.target.value,
                                      })
                                    }
                                    className="w-8 h-8 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                                  />
                                  <span className="text-[8px] font-mono text-neutral-500 uppercase truncate max-w-full">
                                    {sceneConfig.shaderTemplate?.primaryColor || sceneConfig.primaryColor || '#06b6d4'}
                                  </span>
                                </div>
                                <div className="flex flex-col items-center gap-1">
                                  <span className="text-[9px] text-neutral-400 font-medium">Secondary</span>
                                  <input
                                    type="color"
                                    value={sceneConfig.shaderTemplate?.secondaryColor || sceneConfig.secondaryColor || '#6366f1'}
                                    onChange={(e) =>
                                      onUpdateScene({
                                        shaderTemplate: {
                                          ...(sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG),
                                          secondaryColor: e.target.value,
                                        },
                                        secondaryColor: e.target.value,
                                      })
                                    }
                                    className="w-8 h-8 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                                  />
                                  <span className="text-[8px] font-mono text-neutral-500 uppercase truncate max-w-full">
                                    {sceneConfig.shaderTemplate?.secondaryColor || sceneConfig.secondaryColor || '#6366f1'}
                                  </span>
                                </div>
                                <div className="flex flex-col items-center gap-1">
                                  <span className="text-[9px] text-neutral-400 font-medium">Accent</span>
                                  <input
                                    type="color"
                                    value={sceneConfig.shaderTemplate?.accentColor || sceneConfig.accentColor || '#f43f5e'}
                                    onChange={(e) =>
                                      onUpdateScene({
                                        shaderTemplate: {
                                          ...(sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG),
                                          accentColor: e.target.value,
                                        },
                                        accentColor: e.target.value,
                                      })
                                    }
                                    className="w-8 h-8 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                                  />
                                  <span className="text-[8px] font-mono text-neutral-500 uppercase truncate max-w-full">
                                    {sceneConfig.shaderTemplate?.accentColor || sceneConfig.accentColor || '#f43f5e'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 3D Visual Worlds Accordion */}
                <div className="rounded-xl border border-[#1e232d] bg-[#11141c]/50 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setIs3DWorldsExpanded((prev) => !prev)}
                    className="w-full flex items-center justify-between p-2.5 hover:bg-[#161a24] transition-colors cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-neutral-400">
                        3D Visual Worlds
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-neutral-800/80 text-neutral-400">
                        10 Worlds
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-neutral-400">
                      {active3DWorld && (
                        <span className="text-[10px] text-sky-400 font-medium truncate max-w-[100px]">
                          {active3DWorld.name}
                        </span>
                      )}
                      {is3DWorldsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </div>
                  </button>

                  {is3DWorldsExpanded && (
                    <div className="p-2 pt-0 grid grid-cols-1 gap-1.5 border-t border-[#1e232d] mt-1 animate-in fade-in duration-150">
                      {VISUAL_WORLDS.filter((w) => w.id !== 'shader-library').map((w) => (
                        <button
                          key={w.id}
                          id={`btn-world-select-${w.id}`}
                          onClick={() => onUpdateScene({ worldId: w.id })}
                          className={`p-2 rounded text-left border transition cursor-pointer flex flex-col ${
                            sceneConfig.worldId === w.id
                              ? 'bg-[#15233b] border-sky-400 text-white shadow-[0_0_15px_rgba(56,189,248,0.15)]'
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
                  )}
                </div>
              </div>
            </div>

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

            {sceneConfig.worldId !== 'shader-library' && (
              <>
                <div className="pt-2 border-t border-[#1b2029]">
                  <label className="text-neutral-300 font-medium block mb-2 flex items-center gap-1.5 text-xs">
                    <Palette size={13} className="text-pink-400" />
                    Color & Material
                  </label>

              <div className="space-y-3 bg-[#12151c] p-3 rounded border border-[#1e232d]">
                {/* Quick Color Palettes */}
                <div>
                  <span className="text-[10px] text-neutral-400 block mb-1.5 font-medium">Quick Palettes</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[
                      { name: 'Neon', p: '#06b6d4', s: '#6366f1', a: '#f43f5e' },
                      { name: 'Sunset', p: '#f97316', s: '#ec4899', a: '#eab308' },
                      { name: 'Aurora', p: '#10b981', s: '#06b6d4', a: '#a855f7' },
                      { name: 'Royal', p: '#8b5cf6', s: '#3b82f6', a: '#f43f5e' },
                      { name: 'Mono', p: '#f1f5f9', s: '#475569', a: '#38bdf8' },
                    ].map((pal) => (
                      <button
                        key={pal.name}
                        onClick={() =>
                          onUpdateScene({
                            primaryColor: pal.p,
                            secondaryColor: pal.s,
                            accentColor: pal.a,
                          })
                        }
                        className="group flex flex-col items-center gap-1 py-1.5 px-1 rounded bg-[#181d26] hover:bg-[#222834] border border-[#232a36] hover:border-[#3b82f6] transition-all"
                        title={`${pal.name} Palette`}
                      >
                        <div className="flex gap-0.5 w-full h-2 rounded overflow-hidden">
                          <div className="flex-1" style={{ backgroundColor: pal.p }} />
                          <div className="flex-1" style={{ backgroundColor: pal.s }} />
                          <div className="flex-1" style={{ backgroundColor: pal.a }} />
                        </div>
                        <span className="text-[9px] text-neutral-400 group-hover:text-white transition-colors">
                          {pal.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3 Color Pickers */}
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[#1e2430]">
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] text-neutral-400 font-medium">Primary</span>
                    <input
                      type="color"
                      value={sceneConfig.primaryColor}
                      onChange={(e) => onUpdateScene({ primaryColor: e.target.value })}
                      className="w-9 h-9 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                    />
                    <span className="text-[9px] font-mono text-neutral-500 uppercase">
                      {sceneConfig.primaryColor}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] text-neutral-400 font-medium">Secondary</span>
                    <input
                      type="color"
                      value={sceneConfig.secondaryColor}
                      onChange={(e) => onUpdateScene({ secondaryColor: e.target.value })}
                      className="w-9 h-9 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                    />
                    <span className="text-[9px] font-mono text-neutral-500 uppercase">
                      {sceneConfig.secondaryColor}
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] text-neutral-400 font-medium">Accent</span>
                    <input
                      type="color"
                      value={sceneConfig.accentColor}
                      onChange={(e) => onUpdateScene({ accentColor: e.target.value })}
                      className="w-9 h-9 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                    />
                    <span className="text-[9px] font-mono text-neutral-500 uppercase">
                      {sceneConfig.accentColor}
                    </span>
                  </div>
                </div>

                {/* Material Properties */}
                <div className="space-y-2 pt-2 border-t border-[#1e2430]">
                  <div>
                    <div className="flex justify-between text-neutral-400 text-[11px] mb-1">
                      <span>Roughness</span>
                      <span className="font-mono text-white">
                        {((sceneConfig.roughness ?? 0.2) * 100).toFixed(0)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={sceneConfig.roughness ?? 0.2}
                      onChange={(e) => onUpdateScene({ roughness: Number(e.target.value) })}
                      className="w-full accent-pink-400 cursor-pointer h-1.5"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-neutral-300 text-[11px]">Wireframe Geometry</span>
                    <input
                      type="checkbox"
                      checked={!!sceneConfig.wireframe}
                      onChange={(e) => onUpdateScene({ wireframe: e.target.checked })}
                      className="accent-pink-400 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Studio Lighting Rig */}
            <div className="pt-2 border-t border-[#1b2029]">
              <div className="flex items-center justify-between mb-2">
                <label className="text-neutral-300 font-medium flex items-center gap-1.5 text-xs">
                  <Sun size={13} className="text-amber-400" />
                  Studio Lighting
                </label>
                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-mono font-medium ${
                    (sceneConfig.lighting?.enabled ?? DEFAULT_LIGHTING_CONFIG.enabled)
                      ? 'text-amber-300'
                      : 'text-neutral-500'
                  }`}>
                    {(sceneConfig.lighting?.enabled ?? DEFAULT_LIGHTING_CONFIG.enabled) ? 'Active' : 'Off'}
                  </span>
                  <input
                    type="checkbox"
                    id="checkbox-enable-three-point-light"
                    checked={sceneConfig.lighting?.enabled ?? DEFAULT_LIGHTING_CONFIG.enabled}
                    onChange={(e) => {
                      const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                      onUpdateScene({ lighting: { ...cur, enabled: e.target.checked } });
                    }}
                    className="accent-amber-400 cursor-pointer w-3.5 h-3.5"
                    title="Toggle Studio Lighting"
                  />
                </div>
              </div>

              {(sceneConfig.lighting?.enabled ?? DEFAULT_LIGHTING_CONFIG.enabled) ? (
                <div className="space-y-3 bg-[#12151c] p-3 rounded-lg border border-[#1e232d]">
                  {/* Lighting Mood Presets */}
                  <div>
                    <span className="text-[10px] text-neutral-400 block mb-1.5 font-medium">Lighting Mood</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'classic', label: 'Studio White', colorDot: 'bg-white', key: 3.2, fill: 2.0, rim: 2.8, amb: 0.9, master: 1.4, kc: '#ffffff', fc: '#bfdbfe', rc: '#e0e7ff' },
                        { id: 'warm-sunset', label: 'Warm Sunset', colorDot: 'bg-amber-400', key: 3.6, fill: 1.8, rim: 3.2, amb: 0.9, master: 1.5, kc: '#f59e0b', fc: '#c084fc', rc: '#fb923c' },
                        { id: 'cyber-neon', label: 'Cyber Neon', colorDot: 'bg-cyan-400', key: 3.4, fill: 2.5, rim: 4.2, amb: 0.8, master: 1.5, kc: '#06b6d4', fc: '#a855f7', rc: '#f43f5e' },
                        { id: 'dramatic', label: 'Dramatic Edge', colorDot: 'bg-rose-500', key: 4.2, fill: 0.7, rim: 4.2, amb: 0.4, master: 1.5, kc: '#fff7ed', fc: '#38bdf8', rc: '#f43f5e' },
                        { id: 'high-key', label: 'High Bright', colorDot: 'bg-yellow-100', key: 4.4, fill: 3.0, rim: 3.4, amb: 1.4, master: 2.0, kc: '#ffffff', fc: '#f1f5f9', rc: '#ffffff' },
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
                            className={`px-2 py-1.5 rounded text-[10px] font-medium border text-center transition cursor-pointer flex items-center justify-center gap-1.5 ${
                              isSelected
                                ? 'bg-amber-500/20 border-amber-400/80 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                                : 'bg-[#0b0e14] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full shrink-0 ${p.colorDot}`} />
                            <span className="truncate">{p.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Single Overall Brightness Slider */}
                  <div>
                    <div className="flex justify-between text-neutral-300 text-xs mb-1">
                      <span className="font-semibold text-amber-200">Light Brightness</span>
                      <span className="font-mono text-amber-300 font-bold">
                        {Math.round(((sceneConfig.lighting?.masterIntensity ?? DEFAULT_LIGHTING_CONFIG.masterIntensity) / 1.4) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      id="slider-light-master"
                      min={0.3}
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

                  {/* Light Tint Color */}
                  <div>
                    <div className="flex items-center justify-between text-neutral-300 text-xs mb-1.5">
                      <span className="text-neutral-400 font-medium">Light Tint</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          id="color-key-light"
                          value={sceneConfig.lighting?.keyColor ?? DEFAULT_LIGHTING_CONFIG.keyColor}
                          onChange={(e) => {
                            const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                            onUpdateScene({
                              lighting: {
                                ...cur,
                                keyColor: e.target.value,
                              },
                            });
                          }}
                          className="w-6 h-6 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                          title="Custom Light Tint"
                        />
                        <span className="font-mono text-[10px] text-neutral-400">
                          {sceneConfig.lighting?.keyColor ?? DEFAULT_LIGHTING_CONFIG.keyColor}
                        </span>
                      </div>
                    </div>
                    {/* Quick Swatches */}
                    <div className="flex gap-1.5">
                      {[
                        { label: 'Pure White', hex: '#ffffff' },
                        { label: 'Warm Amber', hex: '#f59e0b' },
                        { label: 'Cyan Neon', hex: '#06b6d4' },
                        { label: 'Hot Pink', hex: '#ec4899' },
                        { label: 'Violet', hex: '#8b5cf6' },
                        { label: 'Emerald', hex: '#10b981' },
                      ].map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          title={swatch.label}
                          onClick={() => {
                            const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                            onUpdateScene({
                              lighting: { ...cur, keyColor: swatch.hex },
                            });
                          }}
                          style={{ backgroundColor: swatch.hex }}
                          className={`w-5 h-5 rounded-full border transition cursor-pointer ${
                            (sceneConfig.lighting?.keyColor ?? DEFAULT_LIGHTING_CONFIG.keyColor).toLowerCase() === swatch.hex.toLowerCase()
                              ? 'ring-2 ring-amber-400 border-white scale-110'
                              : 'border-white/20 hover:scale-105'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Beat-Reactive Pulse */}
                  <div className="flex items-center justify-between pt-1 border-t border-[#1e232d]">
                    <span className="text-[11px] text-neutral-300">Pulse to Music Beat</span>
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
                      className="accent-amber-400 cursor-pointer w-3.5 h-3.5"
                    />
                  </div>

                  {/* Collapsible Advanced Fine-Tuning */}
                  <div className="pt-1 border-t border-[#1e232d]">
                    <button
                      type="button"
                      id="btn-toggle-advanced-lighting"
                      onClick={() => setShowAdvancedLighting(!showAdvancedLighting)}
                      className="w-full py-1 text-[10px] text-neutral-400 hover:text-neutral-200 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-1 font-medium">
                        <Sliders size={11} className="text-neutral-500" />
                        Fine-Tune Individual Lights
                      </span>
                      {showAdvancedLighting ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>

                    {showAdvancedLighting && (
                      <div className="space-y-2.5 pt-2 mt-1">
                        {/* Key Light */}
                        <div className="p-2 rounded bg-[#0b0e14] border border-[#1b2029]">
                          <div className="flex justify-between text-neutral-400 text-[10px] mb-1">
                            <span>Main Key Light</span>
                            <span className="font-mono text-amber-300">
                              {(sceneConfig.lighting?.keyIntensity ?? DEFAULT_LIGHTING_CONFIG.keyIntensity).toFixed(1)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.5}
                            max={5.0}
                            step={0.1}
                            value={sceneConfig.lighting?.keyIntensity ?? DEFAULT_LIGHTING_CONFIG.keyIntensity}
                            onChange={(e) => {
                              const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                              onUpdateScene({ lighting: { ...cur, keyIntensity: Number(e.target.value) } });
                            }}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>

                        {/* Fill Light */}
                        <div className="p-2 rounded bg-[#0b0e14] border border-[#1b2029]">
                          <div className="flex justify-between text-neutral-400 text-[10px] mb-1">
                            <span>Shadow Fill Light</span>
                            <span className="font-mono text-sky-300">
                              {(sceneConfig.lighting?.fillIntensity ?? DEFAULT_LIGHTING_CONFIG.fillIntensity).toFixed(1)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.2}
                            max={3.5}
                            step={0.1}
                            value={sceneConfig.lighting?.fillIntensity ?? DEFAULT_LIGHTING_CONFIG.fillIntensity}
                            onChange={(e) => {
                              const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                              onUpdateScene({ lighting: { ...cur, fillIntensity: Number(e.target.value) } });
                            }}
                            className="w-full accent-sky-400 cursor-pointer"
                          />
                        </div>

                        {/* Rim Light */}
                        <div className="p-2 rounded bg-[#0b0e14] border border-[#1b2029]">
                          <div className="flex justify-between text-neutral-400 text-[10px] mb-1">
                            <span>Edge / Rim Light</span>
                            <span className="font-mono text-indigo-300">
                              {(sceneConfig.lighting?.rimIntensity ?? DEFAULT_LIGHTING_CONFIG.rimIntensity).toFixed(1)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.5}
                            max={5.0}
                            step={0.1}
                            value={sceneConfig.lighting?.rimIntensity ?? DEFAULT_LIGHTING_CONFIG.rimIntensity}
                            onChange={(e) => {
                              const cur = sceneConfig.lighting || DEFAULT_LIGHTING_CONFIG;
                              onUpdateScene({ lighting: { ...cur, rimIntensity: Number(e.target.value) } });
                            }}
                            className="w-full accent-indigo-400 cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-2.5 rounded bg-[#12151c] border border-[#1e232d] text-center">
                  <p className="text-[11px] text-neutral-400">
                    Studio lighting is off. 3D objects are shown in moody dark silhouette.
                  </p>
                </div>
              )}
            </div>
          </>
        )}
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
                  Audio File
                </span>
              </div>

              {/* Current Active Track Info */}
              <div className="p-2.5 rounded bg-[#0b0e14] border border-[#1e232d] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center shrink-0">
                    <FileAudio size={16} className="text-sky-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {audioTrackMeta?.title || 'Loaded Track'}
                    </p>
                    <p className="text-[10px] text-neutral-400 truncate">
                      {`${audioTrackMeta?.artist || 'Unknown'} • ${Math.round(audioDuration)}s`}
                    </p>
                  </div>
                </div>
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
                        audioTrackMeta?.demoId === t.id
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
