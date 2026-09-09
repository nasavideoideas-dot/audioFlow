import React, { useState, useEffect, useRef } from 'react';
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
  Globe,
  Image,
  Clapperboard,
  Share2,
  Code,
  Code2,
  Copy,
  Check,
  Plus,
  Trash2,
  Play,
  AlertCircle,
  RotateCcw,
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
  DEFAULT_CAMERA_DIRECTOR_CONFIG,
  DEFAULT_ENVIRONMENT_CONFIG,
  LyricCard,
  SkyboxPreset,
} from '../types';
import { VISUAL_WORLDS, getDefaultCameraHint } from '../scenes/sceneRegistry';
import { getAllShaderTemplates, ShaderTemplateDefinition } from '../shaders/shaderTemplates';
import { getExportDimensions } from '../export/VideoExporter';
import { DEMO_TRACKS } from '../audio/demoTracks';
import {
  exportShaderToGlslFile,
  exportThreeJsScriptFile,
  generateShareableUrlHash,
  readUploadedCodeFile,
} from '../utils/shareUtils';
import {
  saveCustomShaderTemplate,
  deleteCustomShaderTemplate,
  sanitizeShaderGlsl,
} from '../shaders/shaderTemplates';
import { ProgrammaticWorldDefinition } from '../scenes/programmaticWorldTypes';
import {
  getProgrammaticWorlds,
  getProgrammaticWorld,
  saveProgrammaticWorld,
  deleteProgrammaticWorld,
  subscribeProgrammaticWorlds,
} from '../scenes/programmaticWorldStorage';
import { ProgrammaticWorldModal } from './ProgrammaticWorldModal';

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

export const SettingsPanel: React.FC<SettingsPanelProps> = React.memo(({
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
  const [programmaticWorlds, setProgrammaticWorlds] = useState<ProgrammaticWorldDefinition[]>(() =>
    getProgrammaticWorlds()
  );
  const [isProgrammaticModalOpen, setIsProgrammaticModalOpen] = useState(false);
  const [editingProgrammaticWorld, setEditingProgrammaticWorld] = useState<ProgrammaticWorldDefinition | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeProgrammaticWorlds(() => {
      setProgrammaticWorlds(getProgrammaticWorlds());
    });
    return unsubscribe;
  }, []);

  const [availableTemplates, setAvailableTemplates] = useState<ShaderTemplateDefinition[]>(() =>
    getAllShaderTemplates()
  );
  const [deletingTemplateId, setDeletingTemplateId] = useState<string | null>(null);

  useEffect(() => {
    const handleCustomUpdate = () => {
      setAvailableTemplates(getAllShaderTemplates());
    };
    window.addEventListener('audioflow:custom-shaders-updated', handleCustomUpdate);
    return () => {
      window.removeEventListener('audioflow:custom-shaders-updated', handleCustomUpdate);
    };
  }, []);

  const handleDeleteCustomShader = (tmpl: ShaderTemplateDefinition) => {
    deleteCustomShaderTemplate(tmpl.id);
    const updated = getAllShaderTemplates();
    setAvailableTemplates(updated);
    setDeletingTemplateId(null);
    if (sceneConfig.shaderTemplate?.activeTemplate === tmpl.id) {
      const fallback =
        updated.find((t) => t.id !== tmpl.id && t.id === 'crystal-mandala') ||
        updated.find((t) => t.id !== tmpl.id && t.id === 'pulse') ||
        updated.find((t) => t.id !== tmpl.id) ||
        updated[0];
      if (fallback) {
        const prev = sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG;
        onUpdateScene({
          shaderTemplate: {
            ...prev,
            activeTemplate: fallback.id,
            speed: fallback.defaultParams.speed,
            intensity: fallback.defaultParams.intensity,
            audioReactivity: fallback.defaultParams.audioReactivity,
            complexity: fallback.defaultParams.complexity,
            wireframe: fallback.defaultParams.wireframe,
            primaryColor: fallback.defaultParams.primaryColor,
            secondaryColor: fallback.defaultParams.secondaryColor,
            accentColor: fallback.defaultParams.accentColor,
            customGlslVertex: undefined,
            customGlslFragment: undefined,
          },
          primaryColor: fallback.defaultParams.primaryColor,
          secondaryColor: fallback.defaultParams.secondaryColor,
          accentColor: fallback.defaultParams.accentColor,
        });
      }
    }
    setImportFeedback({
      status: 'success',
      message: `Deleted custom shader "${tmpl.name}"`,
    });
    setTimeout(() => {
      setImportFeedback(null);
    }, 3500);
  };
  const [shareUrlCopied, setShareUrlCopied] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ status: 'success' | 'error'; message: string } | null>(null);
  const [newLyricText, setNewLyricText] = useState('');
  const [newLyricSecondary, setNewLyricSecondary] = useState('');
  const [newLyricTime, setNewLyricTime] = useState(0);
  const [newLyricDuration, setNewLyricDuration] = useState(4);
  const codeFileInputRef = useRef<HTMLInputElement>(null);
  const skyboxFileInputRef = useRef<HTMLInputElement>(null);

  const SAMPLE_LYRICS: LyricCard[] = [
    { id: '1', time: 0.0, duration: 4.0, text: 'Entering the visual hyperspace...', secondaryText: 'AUDIOFLOW 3D' },
    { id: '2', time: 4.0, duration: 4.5, text: 'Feel the frequency in your veins', secondaryText: 'Dynamic Transients' },
    { id: '3', time: 8.5, duration: 5.0, text: 'Synthesized waves colliding in light', secondaryText: 'High Fidelity Motion' },
    { id: '4', time: 13.5, duration: 6.0, text: 'BASS DROP — IMMERSIVE DIMENSIONS', secondaryText: 'Studio 4K Ultra' },
    { id: '5', time: 19.5, duration: 6.5, text: 'Harmonics resonate beyond the horizon', secondaryText: 'Echoing into the Void' },
    { id: '6', time: 26.0, duration: 6.0, text: 'Infinite audio flow in pure chromatic sync', secondaryText: 'Outro' },
  ];

  const handleCopyShareUrl = () => {
    const url = generateShareableUrlHash({
      name: textConfig.songTitle || 'AUDIOFLOW Visual World',
      worldId: sceneConfig.worldId,
      primaryColor: sceneConfig.primaryColor,
      secondaryColor: sceneConfig.secondaryColor,
      accentColor: sceneConfig.accentColor,
      shaderConfig: sceneConfig.shaderTemplate,
      customGlslFragment: sceneConfig.shaderTemplate?.customGlslFragment,
      customGlslVertex: sceneConfig.shaderTemplate?.customGlslVertex,
    });
    navigator.clipboard.writeText(url);
    setShareUrlCopied(true);
    setTimeout(() => setShareUrlCopied(false), 2500);
  };

  const handleSkyboxFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      const cur = sceneConfig.environment || DEFAULT_ENVIRONMENT_CONFIG;
      onUpdateScene({
        environment: {
          ...cur,
          type: 'equirectangular-skybox',
          customSkyboxUrl: dataUrl,
        },
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCodeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const res = await readUploadedCodeFile(file);
      const cleanFrag = res.fragment || (res.type === 'glsl' ? res.content : undefined);
      const cleanVert = res.vertex;

      if (!cleanFrag) {
        throw new Error('No valid GLSL fragment shader found in file. Please ensure the file contains fragmentShader code.');
      }

      const sanitizedFrag = cleanFrag ? sanitizeShaderGlsl(cleanFrag) : undefined;
      const sanitizedVert = cleanVert ? sanitizeShaderGlsl(cleanVert) : undefined;

      const templateId = `imported-${Date.now()}`;
      const templateName = res.name || 'Imported Custom Shader';

      const pCol = res.primaryColor || sceneConfig.shaderTemplate?.primaryColor || sceneConfig.primaryColor || '#05d9ff';
      const sCol = res.secondaryColor || sceneConfig.shaderTemplate?.secondaryColor || sceneConfig.secondaryColor || '#c042ff';
      const aCol = res.accentColor || sceneConfig.shaderTemplate?.accentColor || sceneConfig.accentColor || '#ffc037';

      // Register into custom shader library
      saveCustomShaderTemplate({
        id: templateId,
        name: templateName,
        category: 'Imported',
        tagline: `Imported from ${file.name}`,
        description: `Imported GLSL shader file (${file.name}). Fully audio-reactive with custom shader parameters.`,
        audioSignature: 'Audio Spectrum & Beat Surge',
        geometryType: 'plane',
        isCustom: true,
        defaultParams: {
          speed: sceneConfig.shaderTemplate?.speed ?? 1.0,
          intensity: sceneConfig.shaderTemplate?.intensity ?? 1.3,
          audioReactivity: sceneConfig.shaderTemplate?.audioReactivity ?? 1.4,
          complexity: sceneConfig.shaderTemplate?.complexity ?? 3.0,
          wireframe: false,
          primaryColor: pCol,
          secondaryColor: sCol,
          accentColor: aCol,
        },
        vertexShader: sanitizedVert || '',
        fragmentShader: sanitizedFrag || '',
      });

      // Update scene configuration and switch active visual world to shader-library
      onUpdateScene({
        worldId: 'shader-library',
        primaryColor: pCol,
        secondaryColor: sCol,
        accentColor: aCol,
        wireframe: false,
        shaderTemplate: {
          ...(sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG),
          activeTemplate: templateId,
          customGlslFragment: sanitizedFrag,
          customGlslVertex: sanitizedVert,
          wireframe: false,
          primaryColor: pCol,
          secondaryColor: sCol,
          accentColor: aCol,
        },
      });

      setIsGLSLExpanded(true);
      setImportFeedback({
        status: 'success',
        message: `Imported "${file.name}" live into 3D view!`,
      });
      setTimeout(() => {
        setImportFeedback(null);
      }, 4000);
    } catch (err) {
      console.error('Failed to import code file:', err);
      setImportFeedback({
        status: 'error',
        message: `Failed to import "${file.name}": ${(err as Error).message}`,
      });
      setTimeout(() => {
        setImportFeedback(null);
      }, 5000);
    } finally {
      // Reset input value so re-uploading the same file triggers onChange
      e.target.value = '';
    }
  };

  useEffect(() => {
    const handleCustomUpdated = () => {
      setAvailableTemplates(getAllShaderTemplates());
    };
    window.addEventListener('audioflow:custom-shaders-updated', handleCustomUpdated);
    return () => {
      window.removeEventListener('audioflow:custom-shaders-updated', handleCustomUpdated);
    };
  }, []);

  const active3DWorld =
    VISUAL_WORLDS.find((w) => w.id === sceneConfig.worldId && w.id !== 'shader-library') ||
    programmaticWorlds.find((w) => w.id === sceneConfig.worldId);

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
                                <div
                                  key={tmpl.id}
                                  role="button"
                                  tabIndex={0}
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
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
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
                                    }
                                  }}
                                  className={`group relative p-2 rounded text-left border transition cursor-pointer flex flex-col justify-between select-none ${
                                    isActive
                                      ? 'bg-sky-500/20 border-sky-400 text-white shadow-sm'
                                      : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600 hover:text-neutral-200'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-medium truncate">{tmpl.name}</span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {tmpl.isCustom && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setDeletingTemplateId(tmpl.id);
                                          }}
                                          className="p-1 rounded bg-rose-500/15 hover:bg-rose-500/35 text-rose-400 hover:text-rose-200 border border-rose-500/25 transition cursor-pointer"
                                          title={`Delete custom shader "${tmpl.name}"`}
                                          aria-label={`Delete custom shader "${tmpl.name}"`}
                                        >
                                          <Trash2 size={11} />
                                        </button>
                                      )}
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
                                </div>
                              );
                            })}
                          </div>

                          {/* Deletion Confirmation Banner */}
                          {deletingTemplateId && (
                            <div className="p-2.5 rounded-lg bg-rose-950/80 border border-rose-500/50 flex flex-col gap-2 animate-in fade-in">
                              <div className="flex items-center justify-between text-xs text-rose-200">
                                <span className="font-semibold flex items-center gap-1.5 truncate">
                                  <Trash2 size={13} className="text-rose-400 shrink-0" />
                                  Delete "{availableTemplates.find((t) => t.id === deletingTemplateId)?.name || 'Custom Shader'}"?
                                </span>
                                <span className="text-[10px] text-rose-300/80 shrink-0">Permanent</span>
                              </div>
                              <p className="text-[11px] text-rose-200/90 leading-tight">
                                This will permanently remove this custom shader from your library and browser storage.
                              </p>
                              <div className="flex items-center justify-end gap-2 pt-1 border-t border-rose-500/30">
                                <button
                                  type="button"
                                  onClick={() => setDeletingTemplateId(null)}
                                  className="px-2.5 py-1 rounded text-xs font-medium bg-white/10 hover:bg-white/20 text-neutral-200 transition cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const target = availableTemplates.find((t) => t.id === deletingTemplateId);
                                    if (target) handleDeleteCustomShader(target);
                                  }}
                                  className="px-3 py-1 rounded text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer shadow-sm"
                                >
                                  Delete Shader
                                </button>
                              </div>
                            </div>
                          )}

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
                  <div
                    onClick={() => setIs3DWorldsExpanded((prev) => !prev)}
                    className="flex items-center justify-between p-2.5 hover:bg-[#161a24] transition-colors cursor-pointer select-none gap-2"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-neutral-300 truncate">
                        3D Visual Worlds
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-neutral-800/80 text-neutral-400 shrink-0">
                        {10 + programmaticWorlds.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingProgrammaticWorld(null);
                          setIsProgrammaticModalOpen(true);
                        }}
                        className="px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-400/30 text-[10px] font-medium flex items-center gap-1 transition cursor-pointer shrink-0 whitespace-nowrap"
                        title="Create new 3D world programmatically"
                      >
                        <Code2 size={11} className="shrink-0" />
                        <span>+ Program</span>
                      </button>
                      <span className="text-neutral-400 p-0.5 flex items-center">
                        {is3DWorldsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </span>
                    </div>
                  </div>

                  {!is3DWorldsExpanded && active3DWorld && (
                    <div
                      onClick={() => setIs3DWorldsExpanded(true)}
                      className="flex items-center justify-between px-2.5 pb-2.5 pt-0 text-[10px] text-neutral-400 cursor-pointer hover:text-neutral-200 transition-colors gap-2"
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0 animate-pulse" />
                        <span className="text-neutral-400 truncate">
                          Active: <span className="text-sky-300 font-medium">{active3DWorld.name}</span>
                        </span>
                      </div>
                      <span className="text-[9px] font-mono text-neutral-500 shrink-0 truncate max-w-[80px]">
                        {active3DWorld.category || 'Three.js'}
                      </span>
                    </div>
                  )}

                  {is3DWorldsExpanded && (
                    <div className="p-2 pt-0 space-y-2.5 border-t border-[#1e232d] mt-1 animate-in fade-in duration-150">
                      {/* Programmatic / Custom Scripted 3D Worlds */}
                      {programmaticWorlds.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between px-1 text-[9px] uppercase tracking-wider font-semibold text-sky-400">
                            <span className="whitespace-nowrap">Programmatic 3D Worlds</span>
                            <span className="font-mono text-neutral-500 shrink-0">Three.js</span>
                          </div>
                          {programmaticWorlds.map((pw) => (
                            <div
                              key={pw.id}
                              className={`p-2 rounded border transition flex flex-col relative group ${
                                sceneConfig.worldId === pw.id
                                  ? 'bg-[#15233b] border-sky-400 text-white shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                                  : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                              }`}
                            >
                              <div
                                className="cursor-pointer"
                                onClick={() =>
                                  onUpdateScene({
                                    worldId: pw.id,
                                    ...(pw.cameraFov ? { cameraFov: pw.cameraFov } : {}),
                                    ...(pw.cameraDistance ? { cameraDistance: pw.cameraDistance } : {}),
                                  })
                                }
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                    <span className="font-semibold text-xs text-neutral-200 truncate">{pw.name}</span>
                                    <span className="text-[8px] font-mono px-1 py-0.5 rounded bg-sky-950/80 text-sky-400 border border-sky-500/30 shrink-0 font-medium leading-none">
                                      SCRIPT
                                    </span>
                                  </div>
                                  <span className="text-[9px] font-mono text-neutral-500 shrink-0 truncate max-w-[95px] text-right">
                                    {pw.category}
                                  </span>
                                </div>
                                <span className="text-[10px] text-neutral-400 mt-0.5 truncate block">{pw.tagline}</span>
                              </div>
                              <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-white/5 text-[9px] gap-2">
                                <span className="text-neutral-500 truncate flex-1 min-w-0">{pw.audioSignature}</span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingProgrammaticWorld(pw);
                                      setIsProgrammaticModalOpen(true);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 text-sky-300 transition cursor-pointer flex items-center gap-1"
                                    title="Edit Three.js script"
                                  >
                                    <Code2 size={10} />
                                    <span>Edit</span>
                                  </button>
                                  {!pw.isBuiltin && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        deleteProgrammaticWorld(pw.id);
                                        if (sceneConfig.worldId === pw.id) {
                                          onUpdateScene({ worldId: 'liquid' });
                                        }
                                      }}
                                      className="p-1 rounded text-neutral-500 hover:text-rose-400 transition cursor-pointer"
                                      title="Delete world"
                                    >
                                      <Trash2 size={10} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Built-in Core 3D Worlds */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between px-1 text-[9px] uppercase tracking-wider font-semibold text-neutral-400">
                          <span className="whitespace-nowrap">Built-in 3D Worlds</span>
                        </div>
                        {VISUAL_WORLDS.filter((w) => w.id !== 'shader-library').map((w) => (
                          <button
                            key={w.id}
                            id={`btn-world-select-${w.id}`}
                            onClick={() => onUpdateScene({ worldId: w.id })}
                            className={`w-full p-2 rounded text-left border transition cursor-pointer flex flex-col ${
                              sceneConfig.worldId === w.id
                                ? 'bg-[#15233b] border-sky-400 text-white shadow-[0_0_15px_rgba(56,189,248,0.15)]'
                                : 'bg-[#12151c] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-semibold text-xs text-neutral-200 truncate flex-1 min-w-0">{w.name}</span>
                              <span className="text-[9px] font-mono text-neutral-500 shrink-0 truncate max-w-[95px] text-right">{w.category}</span>
                            </div>
                            <span className="text-[10px] text-neutral-400 mt-0.5 truncate block">{w.tagline}</span>
                          </button>
                        ))}
                      </div>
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
                    onChange={(e) => {
                      const newFov = Number(e.target.value);
                      onUpdateScene({ cameraFov: newFov });
                      if (sceneConfig.worldId.startsWith('prog-world-')) {
                        const pw = getProgrammaticWorld(sceneConfig.worldId);
                        if (pw) {
                          saveProgrammaticWorld({ ...pw, cameraFov: newFov });
                        }
                      }
                    }}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-neutral-400 mb-1">
                    <span>Camera Distance</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-white">{(sceneConfig.cameraDistance ?? 7.5).toFixed(1)}m</span>
                      <button
                        type="button"
                        onClick={() => {
                          const hint = getDefaultCameraHint(sceneConfig.worldId);
                          onUpdateScene({ cameraDistance: hint.distance, cameraFov: hint.fov });
                        }}
                        title="Reset camera distance & FOV to world preset"
                        className="text-[10px] text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={2.0}
                    max={25.0}
                    step={0.1}
                    value={sceneConfig.cameraDistance ?? 7.5}
                    onChange={(e) => {
                      const newDist = Number(e.target.value);
                      onUpdateScene({ cameraDistance: newDist });
                      if (sceneConfig.worldId.startsWith('prog-world-')) {
                        const pw = getProgrammaticWorld(sceneConfig.worldId);
                        if (pw) {
                          saveProgrammaticWorld({ ...pw, cameraDistance: newDist });
                        }
                      }
                    }}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 mt-1.5">
                    {[
                      { label: 'Close', dist: 4.5 },
                      { label: 'Normal', dist: 7.5 },
                      { label: 'Wide', dist: 11.0 },
                      { label: 'Distant', dist: 16.0 },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => onUpdateScene({ cameraDistance: p.dist })}
                        className={`flex-1 py-1 text-[10px] rounded border transition cursor-pointer ${
                          Math.abs((sceneConfig.cameraDistance ?? 7.5) - p.dist) < 0.3
                            ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 font-medium'
                            : 'bg-white/5 text-neutral-400 border-white/5 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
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
            {/* Custom Background & Skybox Environment Section */}
            <div className="pt-2 border-t border-[#1b2029]">
              <div className="flex items-center justify-between mb-2">
                <label className="text-neutral-300 font-medium flex items-center gap-1.5 text-xs">
                  <Globe size={13} className="text-cyan-400" />
                  Background & Skybox Environment
                </label>
                <span className="text-[10px] font-mono text-neutral-500 uppercase">
                  {sceneConfig.environment?.type === 'video-backdrop' ? 'preset' : (sceneConfig.environment?.type || 'preset')}
                </span>
              </div>

              <div className="space-y-3 bg-[#12151c] p-3 rounded-lg border border-[#1e232d]">
                {/* Environment Mode Type */}
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'preset', label: 'Preset', icon: Sparkles },
                    { id: 'equirectangular-skybox', label: 'Skybox', icon: Image },
                    { id: 'solid', label: 'Solid', icon: Palette },
                  ].map((m) => {
                    const isSel = (sceneConfig.environment?.type ?? 'preset') === m.id;
                    const IconComp = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          const cur = sceneConfig.environment || DEFAULT_ENVIRONMENT_CONFIG;
                          onUpdateScene({ environment: { ...cur, type: m.id as any } });
                        }}
                        className={`py-1.5 px-1 rounded text-[10px] font-medium border text-center transition cursor-pointer flex flex-col items-center gap-1 ${
                          isSel
                            ? 'bg-cyan-950/60 border-cyan-400 text-cyan-200'
                            : 'bg-[#0b0e14] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        <IconComp size={12} className={isSel ? 'text-cyan-400' : 'text-neutral-500'} />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Preset Selector when type === 'preset' */}
                {(sceneConfig.environment?.type ?? 'preset') === 'preset' && (
                  <div>
                    <span className="text-[10px] text-neutral-400 block mb-1.5 font-medium">Skybox Preset</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'deep-space', label: 'Deep Space HDRI', desc: 'Star clusters & dark nebula' },
                        { id: 'cyber-grid', label: 'Cyber Grid Tron', desc: 'Futuristic vector wire-cage' },
                        { id: 'sunset-nebula', label: 'Sunset Nebula', desc: 'Warm magenta violet glow' },
                        { id: 'aurora-borealis', label: 'Aurora Borealis', desc: 'Emerald cyan ribbons' },
                        { id: 'void', label: 'Pure Studio Void', desc: 'Dark high-contrast gradient' },
                      ].map((p) => {
                        const isSel = (sceneConfig.environment?.preset ?? 'deep-space') === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              const cur = sceneConfig.environment || DEFAULT_ENVIRONMENT_CONFIG;
                              onUpdateScene({ environment: { ...cur, preset: p.id as SkyboxPreset } });
                            }}
                            className={`p-2 rounded text-left border transition cursor-pointer flex flex-col ${
                              isSel
                                ? 'bg-cyan-950/50 border-cyan-400 text-cyan-200'
                                : 'bg-[#0b0e14] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                            }`}
                          >
                            <span className="text-[11px] font-medium text-white">{p.label}</span>
                            <span className="text-[9px] text-neutral-500">{p.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Custom Skybox Image Upload when type === 'equirectangular-skybox' */}
                {sceneConfig.environment?.type === 'equirectangular-skybox' && (
                  <div className="space-y-2">
                    <span className="text-[10px] text-neutral-400 block font-medium">Upload Panoramic HDRI / Skybox Image</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => skyboxFileInputRef.current?.click()}
                        className="flex-1 py-2 px-3 rounded bg-cyan-950/40 hover:bg-cyan-900/40 border border-cyan-500/40 text-cyan-200 text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Upload size={13} className="text-cyan-400" />
                        <span>Choose Skybox Image</span>
                      </button>
                      <input
                        type="file"
                        ref={skyboxFileInputRef}
                        accept="image/*"
                        onChange={handleSkyboxFileUpload}
                        className="hidden"
                      />
                    </div>
                    {sceneConfig.environment.customSkyboxUrl && (
                      <span className="text-[9px] text-emerald-400 block truncate">
                        ✓ Custom Skybox loaded into WebGL environment
                      </span>
                    )}
                  </div>
                )}

                {/* Environment Controls: Exposure & Blur */}
                <div>
                  <div className="flex justify-between text-neutral-400 text-[10px] mb-1">
                    <span>Environment Exposure / Intensity</span>
                    <span className="font-mono text-cyan-300">
                      {(sceneConfig.environment?.exposure ?? DEFAULT_ENVIRONMENT_CONFIG.exposure).toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={3.0}
                    step={0.05}
                    value={sceneConfig.environment?.exposure ?? DEFAULT_ENVIRONMENT_CONFIG.exposure}
                    onChange={(e) => {
                      const cur = sceneConfig.environment || DEFAULT_ENVIRONMENT_CONFIG;
                      onUpdateScene({ environment: { ...cur, exposure: Number(e.target.value) } });
                    }}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-neutral-400 text-[10px] mb-1">
                    <span>Skybox Atmospheric Blur</span>
                    <span className="font-mono text-cyan-300">
                      {Math.round((sceneConfig.environment?.blur ?? DEFAULT_ENVIRONMENT_CONFIG.blur) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.0}
                    max={1.0}
                    step={0.02}
                    value={sceneConfig.environment?.blur ?? DEFAULT_ENVIRONMENT_CONFIG.blur}
                    onChange={(e) => {
                      const cur = sceneConfig.environment || DEFAULT_ENVIRONMENT_CONFIG;
                      onUpdateScene({ environment: { ...cur, blur: Number(e.target.value) } });
                    }}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                {/* Skybox Rotation & Audio Reactive Dimming */}
                <div className="flex items-center justify-between pt-1 border-t border-[#1e232d]">
                  <span className="text-[11px] text-neutral-300">Audio-Reactive Skybox Pulse</span>
                  <input
                    type="checkbox"
                    checked={sceneConfig.environment?.audioReactiveDimming ?? DEFAULT_ENVIRONMENT_CONFIG.audioReactiveDimming}
                    onChange={(e) => {
                      const cur = sceneConfig.environment || DEFAULT_ENVIRONMENT_CONFIG;
                      onUpdateScene({ environment: { ...cur, audioReactiveDimming: e.target.checked } });
                    }}
                    className="accent-cyan-400 cursor-pointer w-3.5 h-3.5"
                  />
                </div>
              </div>
            </div>

            {/* Community World Sharing & File Import Section */}
            <div className="pt-2 border-t border-[#1b2029]">
              <div className="flex items-center justify-between mb-2">
                <label className="text-neutral-300 font-medium flex items-center gap-1.5 text-xs">
                  <Share2 size={13} className="text-emerald-400" />
                  Community Sharing & File Import
                </label>
                <span className="text-[9px] font-mono text-emerald-400/80 px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-800/40">
                  Developer Power
                </span>
              </div>

              <div className="space-y-2.5 bg-[#12151c] p-3 rounded-lg border border-[#1e232d]">
                {/* Export & Import Action Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      exportThreeJsScriptFile(
                        active3DWorld?.name || 'audioflow_world',
                        {
                          id: 'temp',
                          name: 'Exported World',
                          createdAt: Date.now(),
                          updatedAt: Date.now(),
                          audioFileName: audioTrackMeta?.name || 'Track.mp3',
                          audioFileSize: audioTrackMeta?.size || 0,
                          audioDuration: audioTrackMeta?.duration || 120,
                          audioMimeType: 'audio/mpeg',
                          visualPreset: 'Custom',
                          sceneConfig,
                          audioSensitivities,
                          motionConfig,
                          effectsConfig,
                          textConfig,
                          exportConfig,
                          mappings: [],
                          markers: [],
                        }
                      );
                    }}
                    className="p-2 rounded bg-[#0b0e14] hover:bg-[#161a24] border border-[#232a38] text-neutral-300 text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
                    title="Export Three.js script (.js) with instancing helpers"
                  >
                    <Code size={13} className="text-sky-400" />
                    <span>Save .js Script</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const frag = sceneConfig.shaderTemplate?.customGlslFragment || '// Shader Code';
                      const vert = sceneConfig.shaderTemplate?.customGlslVertex;
                      exportShaderToGlslFile(active3DWorld?.name || 'audioflow_shader', frag, vert);
                    }}
                    className="p-2 rounded bg-[#0b0e14] hover:bg-[#161a24] border border-[#232a38] text-neutral-300 text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
                    title="Export GLSL shader code (.glsl)"
                  >
                    <Sparkles size={13} className="text-pink-400" />
                    <span>Save .glsl Shader</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => codeFileInputRef.current?.click()}
                    className="p-2 rounded bg-[#0b0e14] hover:bg-[#161a24] border border-[#232a38] text-neutral-300 text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
                    title="Import a .js or .glsl script from disk"
                  >
                    <Upload size={13} className="text-amber-400" />
                    <span>Import .js / .glsl</span>
                  </button>
                  <input
                    type="file"
                    ref={codeFileInputRef}
                    accept=".js,.glsl,.frag,.vert,.txt"
                    onChange={handleCodeFileUpload}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="p-2 rounded bg-emerald-950/40 hover:bg-emerald-900/40 border border-emerald-500/40 text-emerald-200 text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
                    title="Generate shareable URL with code preloaded in hash"
                  >
                    {shareUrlCopied ? (
                      <>
                        <Check size={13} className="text-emerald-400" />
                        <span>Link Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} className="text-emerald-400" />
                        <span>Copy Share URL</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Import status message */}
                {importFeedback && (
                  <div
                    className={`p-2 rounded text-xs flex items-center gap-2 border animate-in fade-in duration-200 ${
                      importFeedback.status === 'success'
                        ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                        : 'bg-rose-950/60 border-rose-500/50 text-rose-300'
                    }`}
                  >
                    {importFeedback.status === 'success' ? (
                      <Check size={14} className="text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle size={14} className="text-rose-400 shrink-0" />
                    )}
                    <span className="font-medium truncate">{importFeedback.message}</span>
                  </div>
                )}

                {/* Built-in Instancing Helpers info pill */}
                <div className="p-2 rounded bg-[#0b0e14] border border-[#1b2029] text-[10px] text-neutral-400 space-y-1">
                  <span className="font-semibold text-neutral-300 block">Multi-Mesh Instancing Helpers:</span>
                  <p className="font-mono text-sky-300/80 leading-relaxed">
                    • createAudioGrid() <br />
                    • createParticleCloud() <br />
                    • createAudioRings()
                  </p>
                  <span className="text-[9px] text-neutral-500 block pt-0.5">
                    Pre-bundled in scripts for maximum 60 FPS performance with 50,000+ elements.
                  </span>
                </div>
              </div>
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

            {/* Cinematic Camera Director Mode */}
            <div className="bg-[#12151c] p-3 rounded-xl border border-[#1e232d] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Clapperboard size={14} className="text-indigo-400" />
                  Cinematic Camera Director Mode
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-indigo-300">
                    {(sceneConfig.cameraDirector?.enabled ?? DEFAULT_CAMERA_DIRECTOR_CONFIG.enabled) ? 'ACTIVE' : 'OFF'}
                  </span>
                  <input
                    type="checkbox"
                    checked={sceneConfig.cameraDirector?.enabled ?? DEFAULT_CAMERA_DIRECTOR_CONFIG.enabled}
                    onChange={(e) => {
                      const cur = sceneConfig.cameraDirector || DEFAULT_CAMERA_DIRECTOR_CONFIG;
                      onUpdateScene({ cameraDirector: { ...cur, enabled: e.target.checked } });
                    }}
                    className="accent-indigo-400 cursor-pointer w-3.5 h-3.5"
                  />
                </div>
              </div>

              {(sceneConfig.cameraDirector?.enabled ?? DEFAULT_CAMERA_DIRECTOR_CONFIG.enabled) ? (
                <div className="space-y-3 pt-1 border-t border-[#1e232d]">
                  {/* Director Camera Style */}
                  <div>
                    <span className="text-[10px] text-neutral-400 block mb-1.5 font-medium">Director Cut Style</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'cinematic-cuts', label: 'Cinematic Cuts', desc: 'Beat-synced angle switching' },
                        { id: 'kinetic-zoom', label: 'Kinetic Zoom', desc: 'Punch in/out on transient drops' },
                        { id: 'spiral-dive', label: 'Spiral Dive', desc: 'Continuous swirling vortex' },
                        { id: 'bullet-time', label: 'Bullet Time', desc: 'Dramatic slow-mo angle sweep' },
                        { id: 'wide-orbit', label: 'Wide Orbit', desc: 'Expansive sweeping arc' },
                        { id: 'dynamic-flow', label: 'Dynamic Flow', desc: 'Adaptive tempo flight path' },
                      ].map((s) => {
                        const isSel = (sceneConfig.cameraDirector?.style ?? 'cinematic-cuts') === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              const cur = sceneConfig.cameraDirector || DEFAULT_CAMERA_DIRECTOR_CONFIG;
                              onUpdateScene({ cameraDirector: { ...cur, style: s.id as any } });
                            }}
                            className={`p-2 rounded text-left border transition cursor-pointer flex flex-col ${
                              isSel
                                ? 'bg-indigo-950/60 border-indigo-400 text-indigo-200'
                                : 'bg-[#0b0e14] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                            }`}
                          >
                            <span className="text-[11px] font-medium text-white">{s.label}</span>
                            <span className="text-[9px] text-neutral-500 leading-tight">{s.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cut Frequency */}
                  <div>
                    <span className="text-[10px] text-neutral-400 block mb-1.5 font-medium">Camera Cut Timing</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'on-beat', label: 'Every Beat' },
                        { id: 'every-4-beats', label: 'Every 4 Beats' },
                        { id: 'every-8-beats', label: 'Every 8 Beats' },
                        { id: 'on-drop', label: 'On Drop Only' },
                        { id: 'gentle-blend', label: 'Gentle Blend' },
                      ].map((f) => {
                        const isSel = (sceneConfig.cameraDirector?.cutFrequency ?? 'every-8-beats') === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => {
                              const cur = sceneConfig.cameraDirector || DEFAULT_CAMERA_DIRECTOR_CONFIG;
                              onUpdateScene({ cameraDirector: { ...cur, cutFrequency: f.id as any } });
                            }}
                            className={`py-1.5 px-1 rounded text-[10px] font-medium border text-center transition cursor-pointer ${
                              isSel
                                ? 'bg-indigo-950/60 border-indigo-400 text-indigo-200'
                                : 'bg-[#0b0e14] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                            }`}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Shake Intensity */}
                  <div>
                    <div className="flex justify-between text-neutral-400 text-[10px] mb-1">
                      <span>Transient Camera Shake</span>
                      <span className="font-mono text-indigo-300">
                        {Math.round(((sceneConfig.cameraDirector?.shakeIntensity ?? DEFAULT_CAMERA_DIRECTOR_CONFIG.shakeIntensity) / 2.0) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.0}
                      max={2.0}
                      step={0.05}
                      value={sceneConfig.cameraDirector?.shakeIntensity ?? DEFAULT_CAMERA_DIRECTOR_CONFIG.shakeIntensity}
                      onChange={(e) => {
                        const cur = sceneConfig.cameraDirector || DEFAULT_CAMERA_DIRECTOR_CONFIG;
                        onUpdateScene({ cameraDirector: { ...cur, shakeIntensity: Number(e.target.value) } });
                      }}
                      className="w-full accent-indigo-400 cursor-pointer"
                    />
                  </div>

                  {/* FOV Kinetic Reactivity */}
                  <div>
                    <div className="flex justify-between text-neutral-400 text-[10px] mb-1">
                      <span>FOV Beat Transient Pulse</span>
                      <span className="font-mono text-indigo-300">
                        {(sceneConfig.cameraDirector?.fovReactivity ?? DEFAULT_CAMERA_DIRECTOR_CONFIG.fovReactivity).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.0}
                      max={2.0}
                      step={0.05}
                      value={sceneConfig.cameraDirector?.fovReactivity ?? DEFAULT_CAMERA_DIRECTOR_CONFIG.fovReactivity}
                      onChange={(e) => {
                        const cur = sceneConfig.cameraDirector || DEFAULT_CAMERA_DIRECTOR_CONFIG;
                        onUpdateScene({ cameraDirector: { ...cur, fovReactivity: Number(e.target.value) } });
                      }}
                      className="w-full accent-indigo-400 cursor-pointer"
                    />
                  </div>

                  {/* Dutch Tilt Roll Angle */}
                  <div>
                    <div className="flex justify-between text-neutral-400 text-[10px] mb-1">
                      <span>Dutch Tilt Roll Angle</span>
                      <span className="font-mono text-indigo-300">
                        {sceneConfig.cameraDirector?.rollAngle ?? DEFAULT_CAMERA_DIRECTOR_CONFIG.rollAngle}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={45}
                      step={1}
                      value={sceneConfig.cameraDirector?.rollAngle ?? DEFAULT_CAMERA_DIRECTOR_CONFIG.rollAngle}
                      onChange={(e) => {
                        const cur = sceneConfig.cameraDirector || DEFAULT_CAMERA_DIRECTOR_CONFIG;
                        onUpdateScene({ cameraDirector: { ...cur, rollAngle: Number(e.target.value) } });
                      }}
                      className="w-full accent-indigo-400 cursor-pointer"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-2.5 rounded bg-[#0b0e14] border border-[#1e232d] text-center">
                  <p className="text-[11px] text-neutral-400">
                    Director Mode is off. Camera will use standard orbit and manual perspective.
                  </p>
                </div>
              )}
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
                  <option value="Syne">Syne (Bold Avant-Garde)</option>
                  <option value="Cabinet Grotesk">Cabinet Grotesk (Post-Modern Swiss)</option>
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
                  <option value="top-center">Top Center (Broadsheet)</option>
                  <option value="center">Screen Center (Impact)</option>
                  <option value="kinetic-3d">Kinetic 3D Perspective Center</option>
                  <option value="minimal-bottom">Minimal Bottom Ribbon</option>
                </select>
              </div>

              <div>
                <label className="text-neutral-400 block mb-1">Text Motion & Animation</label>
                <select
                  value={textConfig.animation || 'beat-pop'}
                  onChange={(e) => onUpdateText({ animation: e.target.value as any })}
                  className="w-full bg-[#171b24] border border-[#282f3d] px-2 py-1.5 rounded text-white outline-none"
                >
                  <option value="beat-pop">Beat Pop (Scale pulse on kick drops)</option>
                  <option value="fade-pulse">Fade Pulse (Ethereal opacity breathing)</option>
                  <option value="kinetic-glitch">Kinetic Glitch (High-energy micro-shifts)</option>
                  <option value="neon-glow">Neon Glow (Dynamic reactive glow aura)</option>
                  <option value="3d-floating-cards">3D Floating Cards (Depth tilted spatial)</option>
                  <option value="none">Static Clean (Zero movement)</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>3D Perspective Depth Tilt</span>
                  <span className="font-mono text-pink-300">{textConfig.depthPerspective ?? 25}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={textConfig.depthPerspective ?? 25}
                  onChange={(e) => onUpdateText({ depthPerspective: Number(e.target.value) })}
                  className="w-full accent-pink-400 cursor-pointer"
                />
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

            {/* Artist Watermark Controls */}
            <div className="bg-[#12151c] p-3 rounded-xl border border-[#1e232d] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Artist Watermark & Bug</span>
                <input
                  type="checkbox"
                  checked={textConfig.showWatermark ?? false}
                  onChange={(e) => onUpdateText({ showWatermark: e.target.checked })}
                  className="accent-sky-400 cursor-pointer w-3.5 h-3.5"
                />
              </div>

              {textConfig.showWatermark && (
                <div className="space-y-2.5 pt-1 border-t border-[#1e232d]">
                  <div>
                    <label className="text-neutral-400 block mb-1 text-[10px]">Watermark Text</label>
                    <input
                      type="text"
                      value={textConfig.watermarkText ?? 'AUDIOFLOW'}
                      onChange={(e) => onUpdateText({ watermarkText: e.target.value })}
                      placeholder="e.g. AUDIOFLOW • 4K"
                      className="w-full bg-[#171b24] border border-[#282f3d] px-2.5 py-1.5 rounded text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-neutral-400 block mb-1 text-[10px]">Corner Position</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['top-right', 'bottom-right', 'top-left', 'bottom-left'] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => onUpdateText({ watermarkPosition: pos })}
                          className={`py-1 px-2 rounded text-[10px] font-medium border text-center transition cursor-pointer capitalize ${
                            (textConfig.watermarkPosition ?? 'top-right') === pos
                              ? 'bg-sky-950/60 border-sky-400 text-sky-200'
                              : 'bg-[#0b0e14] border-[#1e232d] text-neutral-400 hover:border-neutral-600'
                          }`}
                        >
                          {pos.replace('-', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Synchronized 3D Lyric Cards Engine */}
            <div className="bg-[#12151c] p-3 rounded-xl border border-[#1e232d] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-white block">3D Synchronized Lyrics</span>
                  <span className="text-[10px] text-neutral-500">React dynamically to beat drops</span>
                </div>
                <input
                  type="checkbox"
                  checked={textConfig.enableLyrics ?? false}
                  onChange={(e) => onUpdateText({ enableLyrics: e.target.checked })}
                  className="accent-pink-400 cursor-pointer w-3.5 h-3.5"
                />
              </div>

              {textConfig.enableLyrics && (
                <div className="space-y-3 pt-1 border-t border-[#1e232d]">
                  {/* Lyric Card Style & Highlight Color */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-neutral-400 block mb-1 text-[10px]">Display Style</label>
                      <select
                        value={textConfig.activeLyricStyle || '3d-card'}
                        onChange={(e) => onUpdateText({ activeLyricStyle: e.target.value as any })}
                        className="w-full bg-[#171b24] border border-[#282f3d] px-2 py-1 rounded text-xs text-white outline-none"
                      >
                        <option value="3d-card">3D Floating Card</option>
                        <option value="kinetic-karaoke">Kinetic Karaoke Glow</option>
                        <option value="minimal-subtitle">Minimal Subtitle</option>
                        <option value="cyber-capsule">Cyber Glass Capsule</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-neutral-400 block mb-1 text-[10px]">Glow Highlight</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={textConfig.lyricHighlightColor || '#38bdf8'}
                          onChange={(e) => onUpdateText({ lyricHighlightColor: e.target.value })}
                          className="w-7 h-6 rounded border border-[#2c3342] cursor-pointer bg-transparent"
                        />
                        <span className="font-mono text-[10px] text-neutral-400">
                          {textConfig.lyricHighlightColor || '#38bdf8'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Load Sample Lyrics Action */}
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-neutral-400 font-semibold uppercase">Lyric Lines ({textConfig.lyrics?.length || 0})</span>
                    <button
                      type="button"
                      onClick={() => onUpdateText({ lyrics: SAMPLE_LYRICS })}
                      className="text-[10px] text-pink-400 hover:text-pink-300 transition cursor-pointer font-medium"
                    >
                      Load Sample Lyrics
                    </button>
                  </div>

                  {/* Add New Lyric Form */}
                  <div className="p-2 rounded bg-[#0b0e14] border border-[#1b2029] space-y-2">
                    <input
                      type="text"
                      value={newLyricText}
                      onChange={(e) => setNewLyricText(e.target.value)}
                      placeholder="Add lyric line (e.g. Electric dreams in 4K)..."
                      className="w-full bg-[#171b24] border border-[#282f3d] px-2 py-1 rounded text-xs text-white outline-none"
                    />
                    <div className="flex gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-neutral-500">Time:</span>
                        <input
                          type="number"
                          step={0.5}
                          value={newLyricTime}
                          onChange={(e) => setNewLyricTime(Number(e.target.value))}
                          className="w-14 bg-[#171b24] border border-[#282f3d] px-1.5 py-0.5 rounded text-xs text-white outline-none font-mono"
                        />
                        <span className="text-[10px] text-neutral-500">s</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] text-neutral-500">Dur:</span>
                        <input
                          type="number"
                          step={0.5}
                          value={newLyricDuration}
                          onChange={(e) => setNewLyricDuration(Number(e.target.value))}
                          className="w-12 bg-[#171b24] border border-[#282f3d] px-1.5 py-0.5 rounded text-xs text-white outline-none font-mono"
                        />
                        <span className="text-[10px] text-neutral-500">s</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newLyricText.trim()) return;
                          const currentList = textConfig.lyrics || [];
                          const newItem: LyricCard = {
                            id: String(Date.now()),
                            time: newLyricTime,
                            duration: newLyricDuration,
                            text: newLyricText.trim(),
                            secondaryText: newLyricSecondary.trim() || undefined,
                          };
                          onUpdateText({ lyrics: [...currentList, newItem].sort((a, b) => a.time - b.time) });
                          setNewLyricText('');
                          setNewLyricSecondary('');
                          setNewLyricTime((prev) => prev + newLyricDuration);
                        }}
                        className="ml-auto py-1 px-2.5 rounded bg-pink-600 hover:bg-pink-500 text-white text-[10px] font-semibold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Plus size={11} />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  {/* Existing Lyric Cards List */}
                  {textConfig.lyrics && textConfig.lyrics.length > 0 && (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {textConfig.lyrics.map((card) => (
                        <div
                          key={card.id}
                          className="p-2 rounded bg-[#0b0e14] border border-[#1e232d] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[9px] px-1 py-0.5 rounded bg-pink-950/60 text-pink-300 border border-pink-800/40">
                                {card.time.toFixed(1)}s - {(card.time + card.duration).toFixed(1)}s
                              </span>
                              <span className="text-xs text-white truncate font-medium">{card.text}</span>
                            </div>
                            {card.secondaryText && (
                              <span className="text-[9px] text-neutral-400 truncate block mt-0.5">
                                {card.secondaryText}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (textConfig.lyrics || []).filter((c) => c.id !== card.id);
                              onUpdateText({ lyrics: updated });
                            }}
                            className="p-1 rounded text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer shrink-0"
                            title="Delete lyric card"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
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

      <ProgrammaticWorldModal
        isOpen={isProgrammaticModalOpen}
        onClose={() => {
          setIsProgrammaticModalOpen(false);
          setEditingProgrammaticWorld(null);
        }}
        editingWorld={editingProgrammaticWorld}
        audioSensitivities={audioSensitivities}
        motionConfig={motionConfig}
        onWorldSavedAndSelected={(savedWorldId) => {
          const pw = getProgrammaticWorld(savedWorldId) || programmaticWorlds.find((w) => w.id === savedWorldId);
          onUpdateScene({
            worldId: savedWorldId,
            ...(pw?.cameraFov ? { cameraFov: pw.cameraFov } : {}),
            ...(pw?.cameraDistance ? { cameraDistance: pw.cameraDistance } : {}),
          });
        }}
        onWorldDeleted={(deletedId) => {
          if (sceneConfig.worldId === deletedId) {
            onUpdateScene({ worldId: 'liquid' });
          }
        }}
      />
    </aside>
  );
});
