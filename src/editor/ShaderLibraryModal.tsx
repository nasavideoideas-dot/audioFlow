import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Sliders,
  Code2,
  Play,
  Pause,
  Check,
  RotateCcw,
  Copy,
  Layers,
  Radio,
  Maximize2,
  PanelRightClose,
  Waves,
  Activity,
  Cpu,
  Zap,
  Flame,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  Edit3,
  FolderPlus,
  Box,
  Download,
  Upload,
  HardDrive,
} from 'lucide-react';
import {
  SHADER_TEMPLATES,
  ShaderTemplateDefinition,
  ShaderTemplateId,
  sanitizeShaderGlsl,
  getAllShaderTemplates,
  getShaderTemplateById,
  deleteCustomShaderTemplate,
  saveCustomShaderTemplate,
  exportCustomShaderTemplatesToJson,
  importCustomShaderTemplatesFromJson,
  getCustomShaderStorageStats,
  SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER,
  DEFAULT_CUSTOM_VERTEX_SHADER,
} from '../shaders/shaderTemplates';
import { CustomShaderTemplateModal } from './CustomShaderTemplateModal';
import {
  AudioFeatures,
  Project,
  ShaderTemplateConfig,
  DEFAULT_SHADER_TEMPLATE_CONFIG,
} from '../types';
import { audioEngine } from '../audio/AudioEngine';

interface ShaderLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  onUpdateProject: (updater: (prev: Project) => Project) => void;
  audioFeatures?: AudioFeatures;
}

export const ShaderLibraryModal: React.FC<ShaderLibraryModalProps> = ({
  isOpen,
  onClose,
  project,
  onUpdateProject,
  audioFeatures,
}) => {
  const [activeTab, setActiveTab] = useState<'templates' | 'controls' | 'glsl'>('controls');
  const [glslSubTab, setGlslSubTab] = useState<'fragment' | 'vertex'>('fragment');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [copiedGlsl, setCopiedGlsl] = useState(false);
  const [tempCustomVert, setTempCustomVert] = useState<string>('');
  const [tempCustomFrag, setTempCustomFrag] = useState<string>('');

  // Live Compilation & Status Feedback State
  const [applyStatus, setApplyStatus] = useState<'idle' | 'compiling' | 'applied' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [compileError, setCompileError] = useState<{ message: string; line?: number } | null>(null);

  // Live Viewport visibility options:
  // 'docked' = floating right side inspector so 100% of 3D canvas is visible
  // 'centered' = standard spacious modal
  const [viewMode, setViewMode] = useState<'docked' | 'centered'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('audioflow_shader_view_mode');
      if (saved === 'centered' || saved === 'docked') return saved;
    }
    return 'docked';
  });

  // Audio playback state
  const [isPlaying, setIsPlaying] = useState(() => audioEngine.getIsPlaying());

  // Listen to audio engine play state
  useEffect(() => {
    const unsub = audioEngine.subscribe(() => {
      setIsPlaying(audioEngine.getIsPlaying());
    });
    return unsub;
  }, []);

  const toggleViewMode = () => {
    const next = viewMode === 'docked' ? 'centered' : 'docked';
    setViewMode(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('audioflow_shader_view_mode', next);
    }
  };

  const [allTemplates, setAllTemplates] = useState<ShaderTemplateDefinition[]>(() =>
    getAllShaderTemplates()
  );

  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [editingCustomTemplate, setEditingCustomTemplate] = useState<ShaderTemplateDefinition | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<ShaderTemplateDefinition | null>(null);

  useEffect(() => {
    const handleCustomUpdate = () => {
      setAllTemplates(getAllShaderTemplates());
    };
    window.addEventListener('audioflow:custom-shaders-updated', handleCustomUpdate);
    return () => {
      window.removeEventListener('audioflow:custom-shaders-updated', handleCustomUpdate);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isCustomModalOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isCustomModalOpen, onClose]);

  const currentConfig: ShaderTemplateConfig = {
    ...DEFAULT_SHADER_TEMPLATE_CONFIG,
    ...(project.sceneConfig.shaderTemplate || {}),
  };
  const isShaderWorldActive = project.sceneConfig.worldId === 'shader-library';
  const activeTemplateId = currentConfig.activeTemplate || 'pulse';
  const activeTemplateDef =
    allTemplates.find((t) => t.id === activeTemplateId) ||
    allTemplates[0] ||
    SHADER_TEMPLATES[0];

  // Initialize and synchronize temporary GLSL code buffers with project state
  useEffect(() => {
    if (isOpen) {
      const v = project.sceneConfig.shaderTemplate?.customGlslVertex || activeTemplateDef.vertexShader;
      const f = project.sceneConfig.shaderTemplate?.customGlslFragment || activeTemplateDef.fragmentShader;
      setTempCustomVert(sanitizeShaderGlsl(v));
      setTempCustomFrag(sanitizeShaderGlsl(f));
      setCompileError(null);
      setApplyStatus('idle');
    }
  }, [isOpen, activeTemplateId]);

  // Listen for WebGL shader compilation error and success events
  useEffect(() => {
    const handleError = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      const msg = detail.message || 'Shader compilation failed';
      const lineMatch = msg.match(/ERROR:\s*\d+:(\d+):/i);
      const lineNum = lineMatch ? parseInt(lineMatch[1], 10) : undefined;
      setCompileError({ message: msg, line: lineNum });
      setApplyStatus('error');
      setStatusMessage(`Compilation Error${lineNum ? ` on line ${lineNum}` : ''}`);
    };

    const handleSuccess = () => {
      setCompileError(null);
      setApplyStatus('applied');
      setStatusMessage('Live GLSL active in 3D scene!');
      setTimeout(() => {
        setApplyStatus('idle');
      }, 3500);
    };

    window.addEventListener('audioflow:shader-compile-error', handleError);
    window.addEventListener('audioflow:shader-compile-success', handleSuccess);

    return () => {
      window.removeEventListener('audioflow:shader-compile-error', handleError);
      window.removeEventListener('audioflow:shader-compile-success', handleSuccess);
    };
  }, []);

  if (!isOpen) return null;

  // Categories list
  const customTemplatesCount = allTemplates.filter((t) => t.isCustom).length;
  const categories = [
    'all',
    'Custom',
    'Shockwave Dynamics',
    'Fluid Dynamics',
    'Sacred Topology',
    'Retro Synthwave',
    'High Energy',
    'Relativistic Singularity',
  ];

  const filteredTemplates = allTemplates.filter((t) => {
    if (selectedCategory === 'all') return true;
    if (selectedCategory.toLowerCase() === 'custom') {
      return !!t.isCustom || t.category.toLowerCase() === 'custom';
    }
    return t.category.toLowerCase() === selectedCategory.toLowerCase();
  });

  const handleDeleteCustomTemplate = (e: React.MouseEvent, tmpl: ShaderTemplateDefinition) => {
    e.stopPropagation();
    setTemplateToDelete(tmpl);
  };

  const confirmDeleteTemplate = () => {
    if (!templateToDelete) return;
    deleteCustomShaderTemplate(templateToDelete.id);
    const updated = getAllShaderTemplates();
    setAllTemplates(updated);
    if (activeTemplateId === templateToDelete.id) {
      const fallback =
        updated.find((t) => t.id !== templateToDelete.id && t.id === 'crystal-mandala') ||
        updated.find((t) => t.id !== templateToDelete.id && t.id === 'pulse') ||
        updated.find((t) => t.id !== templateToDelete.id) ||
        updated[0];
      if (fallback) handleSelectTemplate(fallback);
    }
    setStatusMessage(`Deleted custom shader "${templateToDelete.name}"`);
    setApplyStatus('applied');
    setTimeout(() => setApplyStatus('idle'), 3000);
    setTemplateToDelete(null);
  };

  const handleDuplicateCustomTemplate = (e: React.MouseEvent, tmpl: ShaderTemplateDefinition) => {
    e.stopPropagation();
    const copy: ShaderTemplateDefinition = {
      ...tmpl,
      id: `custom-${Date.now()}`,
      name: `${tmpl.name} (Copy)`,
      isCustom: true,
      createdAt: Date.now(),
    };
    const saved = saveCustomShaderTemplate(copy);
    handleSelectTemplate(saved);
  };

  const handleEditCustomTemplate = (e: React.MouseEvent, tmpl: ShaderTemplateDefinition) => {
    e.stopPropagation();
    setEditingCustomTemplate(tmpl);
    setIsCustomModalOpen(true);
  };

  const handleExportCustomShaders = () => {
    const json = exportCustomShaderTemplatesToJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audioflow-custom-shaders-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Exported custom shaders backup JSON!');
  };

  const handleImportCustomShaders = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = importCustomShaderTemplatesFromJson(content);
      if (res.success) {
        setStatusMessage(`Successfully imported ${res.count} custom shader template(s)!`);
        setAllTemplates(getAllShaderTemplates());
      } else {
        setStatusMessage(`Import failed: ${res.error}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSelectTemplate = (template: ShaderTemplateDefinition) => {
    onUpdateProject((prev) => {
      const prevShaderConfig = prev.sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG;
      return {
        ...prev,
        sceneConfig: {
          ...prev.sceneConfig,
          worldId: 'shader-library', // Switch to Shader Library world
          primaryColor: template.defaultParams.primaryColor,
          secondaryColor: template.defaultParams.secondaryColor,
          accentColor: template.defaultParams.accentColor,
          wireframe: template.defaultParams.wireframe,
          shaderTemplate: {
            ...prevShaderConfig,
            activeTemplate: template.id,
            speed: template.defaultParams.speed,
            intensity: template.defaultParams.intensity,
            audioReactivity: template.defaultParams.audioReactivity,
            complexity: template.defaultParams.complexity,
            wireframe: template.defaultParams.wireframe,
            primaryColor: template.defaultParams.primaryColor,
            secondaryColor: template.defaultParams.secondaryColor,
            accentColor: template.defaultParams.accentColor,
            customGlslVertex: undefined,
            customGlslFragment: undefined,
          },
        },
      };
    });
    setTempCustomVert(template.vertexShader);
    setTempCustomFrag(template.fragmentShader);
    setCompileError(null);
    setApplyStatus('applied');
    setStatusMessage(`Loaded "${template.name}" template!`);
    setTimeout(() => setApplyStatus('idle'), 3000);
  };

  const handleUpdateConfig = (updates: Partial<ShaderTemplateConfig>) => {
    onUpdateProject((prev) => {
      const prevShaderConfig = prev.sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG;
      return {
        ...prev,
        sceneConfig: {
          ...prev.sceneConfig,
          worldId: 'shader-library',
          primaryColor: updates.primaryColor ?? prev.sceneConfig.primaryColor,
          secondaryColor: updates.secondaryColor ?? prev.sceneConfig.secondaryColor,
          accentColor: updates.accentColor ?? prev.sceneConfig.accentColor,
          wireframe: updates.wireframe !== undefined ? updates.wireframe : prev.sceneConfig.wireframe,
          shaderTemplate: {
            ...prevShaderConfig,
            ...updates,
          },
        },
      };
    });
  };

  const handleApplyCustomGLSL = () => {
    setCompileError(null);
    setApplyStatus('compiling');
    setStatusMessage('Compiling and applying GLSL...');

    const currentVert = tempCustomVert || activeTemplateDef.vertexShader;
    const currentFrag = tempCustomFrag || activeTemplateDef.fragmentShader;

    // Sanitize bare integers into floats (e.g. * 20 * -> * 20.0 *)
    const vert = sanitizeShaderGlsl(currentVert);
    const frag = sanitizeShaderGlsl(currentFrag);

    setTempCustomVert(vert);
    setTempCustomFrag(frag);

    handleUpdateConfig({
      customGlslVertex: vert,
      customGlslFragment: frag,
    });

    // Provide immediate positive affirmation
    setTimeout(() => {
      setApplyStatus('applied');
      setStatusMessage('✓ Applied live to 3D scene!');
      setTimeout(() => setApplyStatus('idle'), 3500);
    }, 150);
  };

  const handleResetToTemplateDefault = () => {
    handleSelectTemplate(activeTemplateDef);
  };

  const handleCopyGLSL = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedGlsl(true);
    setTimeout(() => setCopiedGlsl(false), 2000);
  };

  // Color preset swatches
  const colorPresets = [
    { name: 'Ocean Cyan', p: '#0284c7', s: '#6366f1', a: '#f43f5e' },
    { name: 'Cyberpunk', p: '#ec4899', s: '#06b6d4', a: '#f59e0b' },
    { name: 'Solar Flare', p: '#ea580c', s: '#f59e0b', a: '#f43f5e' },
    { name: 'Deep Emerald', p: '#10b981', s: '#06b6d4', a: '#a855f7' },
    { name: 'Electric Violet', p: '#8b5cf6', s: '#3b82f6', a: '#ffffff' },
  ];

  if (!isOpen) return null;

  return (
    <>
      <div
        id="shader-library-modal-backdrop"
        onClick={viewMode === 'centered' ? onClose : undefined}
        className={
          viewMode === 'docked'
            ? 'fixed inset-0 z-40 pointer-events-none'
            : 'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md transition-all duration-200 pointer-events-auto'
        }
      >
        <div
          id="shader-library-modal-container"
          onClick={(e) => e.stopPropagation()}
          className={
            viewMode === 'docked'
              ? 'fixed right-3 sm:right-6 top-14 bottom-14 z-50 w-[480px] lg:w-[500px] max-w-[calc(100vw-1.5rem)] flex flex-col rounded-2xl border border-white/15 bg-[#0c0f16] shadow-2xl overflow-hidden font-sans pointer-events-auto'
              : 'flex flex-col w-full max-w-4xl h-[88vh] rounded-2xl border border-white/15 bg-[#0c0f16] shadow-2xl overflow-hidden font-sans pointer-events-auto'
          }
        >
          {/* Top Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#10141e]/90">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-sky-500/10 border border-sky-400/20 text-sky-400 shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-semibold text-white tracking-wide truncate">
                    GLSL Shader Library
                  </h2>
                  {isShaderWorldActive && (
                    <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center gap-1 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Live 3D
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-neutral-400 truncate">
                  Audio-reactive mathematical GLSL shaders
                </p>
              </div>
            </div>

            {/* Controls: Audio Play/Pause, View Mode, Close */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Quick Audio Playback toggle */}
              <button
                type="button"
                onClick={() => audioEngine.togglePlay()}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer border ${
                  isPlaying
                    ? 'bg-rose-500/15 border-rose-400/30 text-rose-300 hover:bg-rose-500/25'
                    : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/25'
                }`}
                aria-label={isPlaying ? 'Pause music audio' : 'Play music audio'}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span className="text-xs">{isPlaying ? 'Pause' : 'Play Audio'}</span>
              </button>

              {/* Dock to Side / Center Modal Toggle */}
              <button
                type="button"
                onClick={toggleViewMode}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition cursor-pointer"
                aria-label={viewMode === 'docked' ? 'Center Window' : 'Dock to Right Side'}
              >
                {viewMode === 'docked' ? (
                  <Maximize2 className="w-4 h-4" />
                ) : (
                  <PanelRightClose className="w-4 h-4" />
                )}
              </button>

              {/* Close Button */}
              <button
                id="btn-close-shader-library"
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onClose();
                }}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Close Shader Library"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

        {/* Tab Switcher Bar */}
        <div className="px-5 py-2.5 border-b border-white/10 bg-[#0e121a]">
          <div className="flex items-center p-1 rounded-xl bg-black/40 border border-white/10 text-xs w-full">
            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition cursor-pointer ${
                activeTab === 'templates'
                  ? 'bg-sky-500/25 text-sky-300 font-semibold shadow-sm border border-sky-400/30'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Templates</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('controls')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition cursor-pointer ${
                activeTab === 'controls'
                  ? 'bg-sky-500/25 text-sky-300 font-semibold shadow-sm border border-sky-400/30'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Uniform Controls</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('glsl');
                if (!tempCustomVert) setTempCustomVert(activeTemplateDef.vertexShader);
                if (!tempCustomFrag) setTempCustomFrag(activeTemplateDef.fragmentShader);
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition cursor-pointer ${
                activeTab === 'glsl'
                  ? 'bg-sky-500/25 text-sky-300 font-semibold shadow-sm border border-sky-400/30'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>GLSL Code</span>
            </button>
          </div>
        </div>

        {/* Live Audio Reaction Telemetry Bar */}
        <div className="flex items-center justify-between px-5 py-2 bg-black/60 border-b border-white/5 text-xs text-neutral-400">
          <div className="flex items-center gap-1.5 shrink-0">
            <Radio className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
            <span className="text-[11px] font-medium text-neutral-300">Live Audio:</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-mono text-neutral-400">Bass</span>
              <div className="w-10 sm:w-14 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, ((audioFeatures?.bassValue || 0) * 100))}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-mono text-neutral-400">Mid</span>
              <div className="w-10 sm:w-14 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, ((audioFeatures?.midValue || 0) * 100))}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-mono text-neutral-400">Treble</span>
              <div className="w-10 sm:w-14 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-purple-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, ((audioFeatures?.trebleValue || 0) * 100))}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-mono text-neutral-400">Beat</span>
              <div className="w-10 sm:w-14 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-rose-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, ((audioFeatures?.beatPulse || 0) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Modal Main Content Area */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {/* TAB 1: TEMPLATES BROWSER */}
          {activeTab === 'templates' && (
            <div className="space-y-6">
              {/* Top Banner with Create Custom Shader Action & Persistent Storage Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-gradient-to-r from-sky-500/10 via-emerald-500/10 to-transparent border border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">
                      Shader Template Library
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] text-neutral-300 font-mono">
                      {allTemplates.length} total ({customTemplatesCount} custom)
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] text-emerald-300 font-mono">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Persistent in Browser Storage
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 mt-1">
                    Select built-in audio visualizer shaders or create your own custom GLSL templates — stored locally and preserved across page refreshes.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {customTemplatesCount > 0 && (
                    <button
                      type="button"
                      onClick={handleExportCustomShaders}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white border border-white/10 text-xs font-medium transition cursor-pointer"
                      title="Export backup of all custom shaders to a JSON file"
                    >
                      <Download className="w-3.5 h-3.5 text-neutral-400" />
                      <span className="hidden sm:inline">Backup</span> JSON
                    </button>
                  )}

                  <label
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white border border-white/10 text-xs font-medium transition cursor-pointer"
                    title="Import custom shaders from a JSON backup file"
                  >
                    <Upload className="w-3.5 h-3.5 text-neutral-400" />
                    <span className="hidden sm:inline">Import</span> JSON
                    <input
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={handleImportCustomShaders}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingCustomTemplate(null);
                      setIsCustomModalOpen(true);
                    }}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-white font-semibold text-xs shadow-lg shadow-emerald-500/25 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Custom Template</span>
                  </button>
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {categories.map((cat) => {
                  const isCatActive = selectedCategory.toLowerCase() === cat.toLowerCase();
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1 rounded-full text-xs transition cursor-pointer flex items-center gap-1.5 ${
                        isCatActive
                          ? 'bg-sky-500 text-white font-medium shadow-md shadow-sky-500/20'
                          : 'bg-white/5 text-neutral-400 hover:text-neutral-200 hover:bg-white/10'
                      }`}
                    >
                      <span>{cat === 'all' ? 'All Templates' : cat}</span>
                      {cat === 'Custom' && customTemplatesCount > 0 && (
                        <span className={`px-1.5 py-0.2 text-[9px] font-mono rounded-full ${
                          isCatActive ? 'bg-white/25 text-white' : 'bg-emerald-500/20 text-emerald-300'
                        }`}>
                          {customTemplatesCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Templates Grid */}
              <div className={viewMode === 'docked' ? 'grid grid-cols-1 gap-3.5' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'}>
                {filteredTemplates.map((tmpl) => {
                  const isCurrent =
                    activeTemplateId === tmpl.id && isShaderWorldActive;

                  return (
                    <div
                      key={tmpl.id}
                      className={`relative flex flex-col justify-between p-4 sm:p-5 rounded-xl border transition-all duration-200 ${
                        isCurrent
                          ? 'bg-sky-950/20 border-sky-400/60 shadow-xl shadow-sky-500/10'
                          : 'bg-[#121620]/80 border-white/10 hover:border-white/20 hover:bg-[#151a27]'
                      }`}
                    >
                      {/* Top Row: Icon & Status */}
                      <div>
                        <div className="flex items-center justify-between mb-2 sm:mb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className={`p-2 rounded-lg border ${
                              tmpl.isCustom
                                ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-400'
                                : 'bg-sky-500/10 border-sky-400/20 text-sky-400'
                            }`}>
                              {tmpl.id === 'pulse' && <Radio className="w-4 h-4 text-sky-400" />}
                              {tmpl.id === 'flow' && <Waves className="w-4 h-4 text-cyan-400" />}
                              {tmpl.id === 'geometric' && <Activity className="w-4 h-4 text-amber-400" />}
                              {tmpl.id === 'cyber-grid' && <Cpu className="w-4 h-4 text-pink-400" />}
                              {tmpl.id === 'neon-plasma' && <Zap className="w-4 h-4 text-purple-400" />}
                              {tmpl.id === 'quantum-vortex' && <Flame className="w-4 h-4 text-rose-400" />}
                              {tmpl.isCustom && <Sparkles className="w-4 h-4 text-emerald-400" />}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-400 truncate">
                                  {tmpl.category}
                                </span>
                                {tmpl.geometryType && (
                                  <span className="px-1 text-[9px] rounded bg-white/5 text-neutral-400 uppercase font-mono">
                                    {tmpl.geometryType}
                                  </span>
                                )}
                              </div>
                              <h3 className="text-sm font-semibold text-white truncate">
                                {tmpl.name}
                              </h3>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {tmpl.isCustom && (
                              <span className="px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-emerald-300 bg-emerald-500/20 border border-emerald-400/30 rounded-md">
                                CUSTOM
                              </span>
                            )}
                            {isCurrent ? (
                              <span className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-sky-300 bg-sky-500/20 border border-sky-400/40 rounded-full">
                                <Check className="w-3 h-3" /> ACTIVE
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 text-[10px] font-mono text-neutral-500 bg-white/5 rounded-full">
                                GLSL
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Tagline */}
                        <p className="text-xs text-neutral-300 mb-3 leading-relaxed line-clamp-2">
                          {tmpl.tagline}
                        </p>

                        {/* Audio Reactive Signature */}
                        <div className="p-2.5 rounded-lg bg-black/40 border border-white/5 text-[11px] mb-3 space-y-1">
                          <div className="text-[10px] font-mono font-medium text-neutral-400 uppercase tracking-wide">
                            Audio Mapping Signature:
                          </div>
                          <div className="text-neutral-300 font-medium text-xs truncate">
                            {tmpl.audioSignature}
                          </div>
                        </div>
                      </div>

                      {/* Bottom Action */}
                      <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/20 shadow-sm"
                            style={{ backgroundColor: tmpl.defaultParams.primaryColor }}
                            title="Primary Color"
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/20 shadow-sm"
                            style={{ backgroundColor: tmpl.defaultParams.secondaryColor }}
                            title="Secondary Color"
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white/20 shadow-sm"
                            style={{ backgroundColor: tmpl.defaultParams.accentColor }}
                            title="Accent Color"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          {tmpl.isCustom && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => handleEditCustomTemplate(e, tmpl)}
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition cursor-pointer"
                                title="Edit custom template"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDuplicateCustomTemplate(e, tmpl)}
                                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-white transition cursor-pointer"
                                title="Duplicate template"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteCustomTemplate(e, tmpl)}
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 transition cursor-pointer"
                                title="Delete custom template"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => handleSelectTemplate(tmpl)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                              isCurrent
                                ? 'bg-sky-500 text-white shadow-md shadow-sky-500/25 cursor-default'
                                : 'bg-white/10 hover:bg-sky-500 hover:text-white text-neutral-200'
                            }`}
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>{isCurrent ? 'Active' : 'Apply'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: UNIFORM CONTROLS */}
          {activeTab === 'controls' && (
            <div className={viewMode === 'docked' ? 'space-y-4' : 'space-y-6 max-w-3xl mx-auto'}>
              {/* Centered Mode Helper Banner */}
              {viewMode === 'centered' && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-sky-500/10 border border-sky-400/25 text-xs text-neutral-300">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>
                      Want to see live 3D visualizer changes unblocked? Switch to <strong>Docked View</strong> or turn on <strong>See-Through Glass</strong>.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleViewMode}
                    className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-white font-medium text-xs transition cursor-pointer shrink-0"
                  >
                    Dock to Side
                  </button>
                </div>
              )}

              {/* Live Tuning Header */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-sky-950/20 border border-sky-400/30 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono uppercase text-sky-400 font-semibold tracking-wider">
                      Selected:
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center gap-1 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Live 3D Viewport
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold text-white truncate">
                    {activeTemplateDef.name}
                  </h3>
                  <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
                    {activeTemplateDef.category} • Real-time uniform modulation
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetToTemplateDefault}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-neutral-300 transition cursor-pointer shrink-0 border border-white/10"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Sliders Grid */}
              <div className={viewMode === 'docked' ? 'grid grid-cols-1 gap-3.5' : 'grid grid-cols-1 md:grid-cols-2 gap-4'}>
                {/* Audio Reactivity */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-[#121620] border border-white/10 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-medium text-neutral-300">Audio Reactivity (uAudioReactivity)</span>
                    <span className="font-mono text-sky-400 font-semibold">
                      {(currentConfig.audioReactivity ?? 1.4).toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="3.0"
                    step="0.05"
                    value={currentConfig.audioReactivity ?? 1.4}
                    onChange={(e) => handleUpdateConfig({ audioReactivity: parseFloat(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer h-2 bg-neutral-800 rounded-lg"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Amplifies vertex displacement and shockwave intensity from incoming music.
                  </p>
                </div>

                {/* Speed */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-[#121620] border border-white/10 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-medium text-neutral-300">Time Progression (uSpeed)</span>
                    <span className="font-mono text-sky-400 font-semibold">
                      {(currentConfig.speed ?? 1.0).toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="3.0"
                    step="0.05"
                    value={currentConfig.speed ?? 1.0}
                    onChange={(e) => handleUpdateConfig({ speed: parseFloat(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer h-2 bg-neutral-800 rounded-lg"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Controls the velocity of procedural fluid propagation and vortex rotation.
                  </p>
                </div>

                {/* Visual Intensity */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-[#121620] border border-white/10 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-medium text-neutral-300">Glow & Luminescence (uIntensity)</span>
                    <span className="font-mono text-sky-400 font-semibold">
                      {(currentConfig.intensity ?? 1.3).toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="3.0"
                    step="0.05"
                    value={currentConfig.intensity ?? 1.3}
                    onChange={(e) => handleUpdateConfig({ intensity: parseFloat(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer h-2 bg-neutral-800 rounded-lg"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Scales fragment color radiance, laser edge glow, and beat transient flashes.
                  </p>
                </div>

                {/* Complexity */}
                <div className="p-3.5 sm:p-4 rounded-xl bg-[#121620] border border-white/10 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-medium text-neutral-300">Complexity & Folds (uComplexity)</span>
                    <span className="font-mono text-sky-400 font-semibold">
                      {(currentConfig.complexity ?? 3.0).toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1.0"
                    max="5.0"
                    step="0.1"
                    value={currentConfig.complexity ?? 3.0}
                    onChange={(e) => handleUpdateConfig({ complexity: parseFloat(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer h-2 bg-neutral-800 rounded-lg"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Alters number of kaleidoscopic symmetry axes, noise octaves, and grid densities.
                  </p>
                </div>
              </div>

              {/* Audio Band Emphasis */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-[#121620] border border-white/10 space-y-3">
                <span className="text-xs font-medium text-neutral-300">Audio Band Emphasis Focus</span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { id: 'all', label: 'Balanced (All)' },
                    { id: 'bass', label: 'Deep Bass' },
                    { id: 'mid', label: 'Mid Melodic' },
                    { id: 'treble', label: 'Treble Shimmer' },
                    { id: 'beat', label: 'Beat Rhythm' },
                  ].map((band) => (
                    <button
                      key={band.id}
                      type="button"
                      onClick={() => handleUpdateConfig({ audioBandFocus: band.id as any })}
                      className={`px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                        (currentConfig.audioBandFocus || 'all') === band.id
                          ? 'bg-sky-500 text-white shadow'
                          : 'bg-black/30 border border-white/5 text-neutral-400 hover:text-white'
                      }`}
                    >
                      {band.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color Customization & Wireframe */}
              <div className="p-4 rounded-xl bg-[#121620] border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-300">GLSL Color Palette</span>
                  <label className="flex items-center gap-2 text-xs text-neutral-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!!currentConfig.wireframe}
                      onChange={(e) => handleUpdateConfig({ wireframe: e.target.checked })}
                      className="rounded accent-sky-400"
                    />
                    <span>Wireframe Mode</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-black/40 border border-white/5">
                    <input
                      type="color"
                      value={currentConfig.primaryColor || '#0284c7'}
                      onChange={(e) => handleUpdateConfig({ primaryColor: e.target.value })}
                      className="w-8 h-8 rounded border-none cursor-pointer bg-transparent"
                    />
                    <div className="text-xs">
                      <div className="font-medium text-neutral-300">Primary Color</div>
                      <div className="font-mono text-[10px] text-neutral-500">{currentConfig.primaryColor}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 p-2 rounded-lg bg-black/40 border border-white/5">
                    <input
                      type="color"
                      value={currentConfig.secondaryColor || '#6366f1'}
                      onChange={(e) => handleUpdateConfig({ secondaryColor: e.target.value })}
                      className="w-8 h-8 rounded border-none cursor-pointer bg-transparent"
                    />
                    <div className="text-xs">
                      <div className="font-medium text-neutral-300">Secondary Color</div>
                      <div className="font-mono text-[10px] text-neutral-500">{currentConfig.secondaryColor}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 p-2 rounded-lg bg-black/40 border border-white/5">
                    <input
                      type="color"
                      value={currentConfig.accentColor || '#f43f5e'}
                      onChange={(e) => handleUpdateConfig({ accentColor: e.target.value })}
                      className="w-8 h-8 rounded border-none cursor-pointer bg-transparent"
                    />
                    <div className="text-xs">
                      <div className="font-medium text-neutral-300">Accent Glow</div>
                      <div className="font-mono text-[10px] text-neutral-500">{currentConfig.accentColor}</div>
                    </div>
                  </div>
                </div>

                {/* Quick Color Presets */}
                <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                  <span className="text-[10px] font-mono uppercase text-neutral-500">Quick Themes:</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {colorPresets.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() =>
                          handleUpdateConfig({
                            primaryColor: p.p,
                            secondaryColor: p.s,
                            accentColor: p.a,
                          })
                        }
                        className="px-2.5 py-1 rounded-md text-[11px] bg-white/5 hover:bg-white/10 text-neutral-300 flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.p }} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: GLSL CODE INSPECTOR */}
          {activeTab === 'glsl' && (
            <div className="space-y-4 max-w-4xl mx-auto">
              {/* STATUS & FEEDBACK BANNERS */}
              {compileError && (
                <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-rose-300 flex items-center gap-2">
                          <span>Shader Compilation Error</span>
                          {compileError.line && (
                            <span className="px-2 py-0.5 rounded bg-rose-500/30 text-[10px] font-mono">
                              Line {compileError.line}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-rose-200/90 mt-1 font-mono break-all">
                          {compileError.message}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {applyStatus === 'applied' && !compileError && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="font-semibold">{statusMessage || '✓ Live GLSL applied and active in 3D scene!'}</span>
                  </div>
                  <span className="text-[11px] text-emerald-400/80">3D viewport updated live</span>
                </div>
              )}

              {applyStatus === 'compiling' && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
                  <span>{statusMessage || 'Compiling and verifying GLSL shaders...'}</span>
                </div>
              )}

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="flex p-1 rounded-lg bg-black/40 border border-white/10 text-xs">
                    <button
                      type="button"
                      onClick={() => setGlslSubTab('fragment')}
                      className={`px-3 py-1.5 rounded transition cursor-pointer flex items-center gap-1.5 ${
                        glslSubTab === 'fragment'
                          ? 'bg-sky-500 text-white font-medium shadow-sm'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <span>Fragment (.frag)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlslSubTab('vertex')}
                      className={`px-3 py-1.5 rounded transition cursor-pointer flex items-center gap-1.5 ${
                        glslSubTab === 'vertex'
                          ? 'bg-sky-500 text-white font-medium shadow-sm'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <span>Vertex (.vert)</span>
                    </button>
                  </div>
                  <span className="text-xs text-neutral-500 hidden sm:inline-block">
                    Template: <strong className="text-neutral-300">{activeTemplateDef.name}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyGLSL(
                        glslSubTab === 'fragment'
                          ? tempCustomFrag || activeTemplateDef.fragmentShader
                          : tempCustomVert || activeTemplateDef.vertexShader
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-neutral-300 transition cursor-pointer"
                  >
                    {copiedGlsl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedGlsl ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetToTemplateDefault}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-neutral-400 hover:text-white transition cursor-pointer"
                    title="Reset GLSL to original template code"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingCustomTemplate(null);
                      setIsCustomModalOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition cursor-pointer"
                    title="Save this GLSL as a custom template in your library"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Save as Template</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleApplyCustomGLSL}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 active:scale-95 text-xs font-bold text-white shadow-md shadow-sky-500/20 transition cursor-pointer"
                  >
                    {applyStatus === 'compiling' ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>Apply Live GLSL</span>
                  </button>
                </div>
              </div>

              {/* Active Uniforms Reference Bar */}
              <div className="p-3 rounded-xl bg-black/40 border border-white/5 text-xs text-neutral-400 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-300">
                  <span>Available Uniforms (Audio & Time Inputs)</span>
                  <span className="text-neutral-500">WebGL 1.0 / 2.0 GLSL</span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-sky-300">uTime <span className="text-neutral-500">(float)</span></span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-rose-300">uBass <span className="text-neutral-500">(0.0-1.0)</span></span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-violet-300">uMid <span className="text-neutral-500">(0.0-1.0)</span></span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-amber-300">uTreble <span className="text-neutral-500">(0.0-1.0)</span></span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-emerald-300">uBeat <span className="text-neutral-500">(0.0 or 1.0)</span></span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-purple-300">uSpeed <span className="text-neutral-500">(float)</span></span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-cyan-300">uAudioReactivity <span className="text-neutral-500">(float)</span></span>
                  <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-pink-300">uDepthParallax <span className="text-neutral-500">(float)</span></span>
                </div>
              </div>

              {/* Monospace Code Editor */}
              <div className="relative rounded-xl border border-white/10 bg-[#090b10] overflow-hidden font-mono text-xs">
                <div className="px-4 py-2 bg-[#0e1218] border-b border-white/5 text-[11px] text-neutral-400 flex items-center justify-between">
                  <span>
                    Editing {glslSubTab === 'fragment' ? 'Fragment Shader (Colors & Pixels)' : 'Vertex Shader (3D Movement & Geometry)'}
                  </span>
                  <span className="text-neutral-500">
                    Click "Apply Live GLSL" to compile and update the 3D scene
                  </span>
                </div>
                <textarea
                  rows={20}
                  value={
                    glslSubTab === 'fragment'
                      ? tempCustomFrag || activeTemplateDef.fragmentShader
                      : tempCustomVert || activeTemplateDef.vertexShader
                  }
                  onChange={(e) => {
                    if (glslSubTab === 'fragment') {
                      setTempCustomFrag(e.target.value);
                    } else {
                      setTempCustomVert(e.target.value);
                    }
                  }}
                  className="w-full p-4 bg-transparent text-sky-200 focus:outline-none resize-none font-mono text-xs leading-relaxed"
                  spellCheck={false}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-3.5 border-t border-white/10 bg-[#0c0f16]">
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Active GLSL Engine: {activeTemplateDef.name}</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg text-xs font-medium text-neutral-300 hover:bg-white/10 transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>

    {/* Custom Shader Template Creation / Editing Dialog */}
    <CustomShaderTemplateModal
      isOpen={isCustomModalOpen}
      onClose={() => {
        setIsCustomModalOpen(false);
        setEditingCustomTemplate(null);
      }}
      onSaved={(savedTemplate) => {
        handleSelectTemplate(savedTemplate);
        setStatusMessage(`Saved custom shader template "${savedTemplate.name}"!`);
        setApplyStatus('applied');
        setTimeout(() => setApplyStatus('idle'), 3500);
      }}
      onDeleted={(deletedId) => {
        const updated = getAllShaderTemplates();
        setAllTemplates(updated);
        if (activeTemplateId === deletedId) {
          const fallback =
            updated.find((t) => t.id !== deletedId && t.id === 'crystal-mandala') ||
            updated.find((t) => t.id !== deletedId && t.id === 'pulse') ||
            updated.find((t) => t.id !== deletedId) ||
            updated[0];
          if (fallback) handleSelectTemplate(fallback);
        }
        setStatusMessage('Deleted custom shader template');
        setApplyStatus('applied');
        setTimeout(() => setApplyStatus('idle'), 3000);
      }}
      editingTemplate={editingCustomTemplate}
      currentGlsl={{
        vertex: tempCustomVert,
        fragment: tempCustomFrag,
      }}
      audioSensitivities={project.audioSensitivities}
      motionConfig={project.motionConfig}
    />

    {/* Delete Confirmation Modal Overlay */}
    {templateToDelete && (
      <div
        id="delete-shader-confirmation-backdrop"
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md pointer-events-auto"
        onClick={() => setTemplateToDelete(null)}
      >
        <div
          id="delete-shader-confirmation-modal"
          className="w-full max-w-md p-5 rounded-2xl bg-[#121622] border border-rose-500/40 shadow-2xl flex flex-col gap-4 text-left"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-400 shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-white">
                Delete Custom Shader?
              </h4>
              <p className="text-xs text-neutral-300 leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <span className="font-semibold text-white">"{templateToDelete.name}"</span>?
                This will remove it from your browser's local storage.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setTemplateToDelete(null)}
              className="px-4 py-2 rounded-xl text-xs font-medium text-neutral-300 hover:text-white bg-white/5 hover:bg-white/10 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteTemplate}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30 transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Shader</span>
            </button>
          </div>
        </div>
      </div>
    )}
  </>
);
};
