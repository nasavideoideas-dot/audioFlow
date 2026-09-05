import React, { useState } from 'react';
import {
  X,
  Sparkles,
  Sliders,
  Code2,
  Play,
  Check,
  RotateCcw,
  Copy,
  Layers,
  Radio,
  Eye,
  Flame,
  Waves,
  Cpu,
  Activity,
  Zap,
} from 'lucide-react';
import {
  SHADER_TEMPLATES,
  ShaderTemplateDefinition,
  ShaderTemplateId,
} from '../shaders/shaderTemplates';
import {
  AudioFeatures,
  Project,
  ShaderTemplateConfig,
  DEFAULT_SHADER_TEMPLATE_CONFIG,
} from '../types';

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
  const [activeTab, setActiveTab] = useState<'templates' | 'controls' | 'glsl'>('templates');
  const [glslSubTab, setGlslSubTab] = useState<'fragment' | 'vertex'>('fragment');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [copiedGlsl, setCopiedGlsl] = useState(false);
  const [tempCustomVert, setTempCustomVert] = useState<string>('');
  const [tempCustomFrag, setTempCustomFrag] = useState<string>('');

  if (!isOpen) return null;

  const currentConfig: ShaderTemplateConfig =
    project.sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG;
  const isShaderWorldActive = project.sceneConfig.worldId === 'shader-library';
  const activeTemplateId = currentConfig.activeTemplate || 'pulse';
  const activeTemplateDef =
    SHADER_TEMPLATES.find((t) => t.id === activeTemplateId) || SHADER_TEMPLATES[0];

  // Categories list
  const categories = ['all', 'Shockwave Dynamics', 'Fluid Dynamics', 'Sacred Topology', 'Retro Synthwave', 'High Energy', 'Relativistic Singularity'];

  const filteredTemplates =
    selectedCategory === 'all'
      ? SHADER_TEMPLATES
      : SHADER_TEMPLATES.filter((t) => t.category.toLowerCase() === selectedCategory.toLowerCase());

  const handleSelectTemplate = (template: ShaderTemplateDefinition) => {
    onUpdateProject((prev) => {
      const prevShaderConfig = prev.sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG;
      return {
        ...prev,
        sceneConfig: {
          ...prev.sceneConfig,
          worldId: 'shader-library', // Switch to Shader Library world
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
    setTempCustomVert('');
    setTempCustomFrag('');
  };

  const handleUpdateConfig = (updates: Partial<ShaderTemplateConfig>) => {
    onUpdateProject((prev) => {
      const prevShaderConfig = prev.sceneConfig.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG;
      return {
        ...prev,
        sceneConfig: {
          ...prev.sceneConfig,
          worldId: 'shader-library',
          shaderTemplate: {
            ...prevShaderConfig,
            ...updates,
          },
        },
      };
    });
  };

  const handleApplyCustomGLSL = () => {
    handleUpdateConfig({
      customGlslVertex: tempCustomVert || activeTemplateDef.vertexShader,
      customGlslFragment: tempCustomFrag || activeTemplateDef.fragmentShader,
    });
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

  return (
    <div
      id="shader-library-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        id="shader-library-modal-container"
        className="flex flex-col w-full max-w-5xl h-[90vh] bg-[#0c0f16] border border-white/10 rounded-2xl shadow-2xl overflow-hidden text-neutral-200 font-sans"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#111622]/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-sky-500/20 to-indigo-500/20 border border-sky-400/30 text-sky-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-white tracking-wide">
                  GLSL Shader Library
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono font-medium rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300">
                  Audio-Reactive GLSL
                </span>
                {isShaderWorldActive && (
                  <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Active in 3D Viewport
                  </span>
                )}
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                Toggle pre-built mathematical GLSL vertex & fragment templates reacting to live audio frequencies and beat pulses.
              </p>
            </div>
          </div>

          {/* Tab Switcher & Close */}
          <div className="flex items-center gap-3">
            <div className="flex items-center p-1 rounded-xl bg-black/40 border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('templates')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  activeTab === 'templates'
                    ? 'bg-sky-500/20 text-sky-300 font-medium shadow'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Templates</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('controls')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  activeTab === 'controls'
                    ? 'bg-sky-500/20 text-sky-300 font-medium shadow'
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
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  activeTab === 'glsl'
                    ? 'bg-sky-500/20 text-sky-300 font-medium shadow'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>GLSL Code</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Close Shader Library"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Audio Reaction Telemetry Bar */}
        <div className="flex items-center justify-between px-6 py-2.5 bg-black/50 border-b border-white/5 text-xs text-neutral-400">
          <div className="flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
            <span className="text-[11px] font-medium text-neutral-300">Live Audio Reaction Meters:</span>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-mono text-neutral-500">Bass (uBass)</span>
              <div className="w-16 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, ((audioFeatures?.bassValue || 0) * 100))}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-mono text-neutral-500">Mid (uMid)</span>
              <div className="w-16 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, ((audioFeatures?.midValue || 0) * 100))}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-mono text-neutral-500">Treble (uTreble)</span>
              <div className="w-16 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-purple-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, ((audioFeatures?.trebleValue || 0) * 100))}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-mono text-neutral-500">Beat (uBeat)</span>
              <div className="w-16 h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                <div
                  className="h-full bg-rose-400 transition-all duration-75"
                  style={{ width: `${Math.min(100, ((audioFeatures?.beatPulse || 0) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Modal Main Content Area */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: TEMPLATES BROWSER */}
          {activeTab === 'templates' && (
            <div className="space-y-6">
              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-full text-xs transition cursor-pointer ${
                      selectedCategory.toLowerCase() === cat.toLowerCase()
                        ? 'bg-sky-500 text-white font-medium shadow-md shadow-sky-500/20'
                        : 'bg-white/5 text-neutral-400 hover:text-neutral-200 hover:bg-white/10'
                    }`}
                  >
                    {cat === 'all' ? 'All Templates' : cat}
                  </button>
                ))}
              </div>

              {/* Templates Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredTemplates.map((tmpl) => {
                  const isCurrent =
                    activeTemplateId === tmpl.id && isShaderWorldActive;

                  return (
                    <div
                      key={tmpl.id}
                      className={`relative flex flex-col justify-between p-5 rounded-xl border transition-all duration-200 ${
                        isCurrent
                          ? 'bg-sky-950/20 border-sky-400/60 shadow-xl shadow-sky-500/10'
                          : 'bg-[#121620]/80 border-white/10 hover:border-white/20 hover:bg-[#151a27]'
                      }`}
                    >
                      {/* Top Row: Icon & Status */}
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-lg bg-sky-500/10 border border-sky-400/20 text-sky-400">
                              {tmpl.id === 'pulse' && <Radio className="w-4 h-4 text-sky-400" />}
                              {tmpl.id === 'flow' && <Waves className="w-4 h-4 text-cyan-400" />}
                              {tmpl.id === 'geometric' && <Activity className="w-4 h-4 text-amber-400" />}
                              {tmpl.id === 'cyber-grid' && <Cpu className="w-4 h-4 text-pink-400" />}
                              {tmpl.id === 'neon-plasma' && <Zap className="w-4 h-4 text-purple-400" />}
                              {tmpl.id === 'quantum-vortex' && <Flame className="w-4 h-4 text-rose-400" />}
                            </div>
                            <div>
                              <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                                {tmpl.category}
                              </span>
                              <h3 className="text-sm font-semibold text-white">
                                {tmpl.name}
                              </h3>
                            </div>
                          </div>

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

                        {/* Tagline */}
                        <p className="text-xs text-neutral-300 mb-3 leading-relaxed">
                          {tmpl.tagline}
                        </p>

                        {/* Audio Reactive Signature */}
                        <div className="p-2.5 rounded-lg bg-black/40 border border-white/5 text-[11px] mb-4 space-y-1">
                          <div className="text-[10px] font-mono font-medium text-neutral-400 uppercase tracking-wide">
                            Audio Mapping Signature:
                          </div>
                          <div className="text-neutral-300 font-medium">
                            {tmpl.audioSignature}
                          </div>
                        </div>
                      </div>

                      {/* Bottom Action */}
                      <div className="pt-2 border-t border-white/5 flex items-center justify-between">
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

                        <button
                          type="button"
                          onClick={() => handleSelectTemplate(tmpl)}
                          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            isCurrent
                              ? 'bg-sky-500 text-white shadow-md shadow-sky-500/25 cursor-default'
                              : 'bg-white/10 hover:bg-sky-500 hover:text-white text-neutral-200'
                          }`}
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{isCurrent ? 'Active In Viewport' : 'Toggle Shader'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: UNIFORM CONTROLS */}
          {activeTab === 'controls' && (
            <div className="space-y-6 max-w-3xl mx-auto">
              <div className="p-4 rounded-xl bg-sky-950/20 border border-sky-400/30 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase text-sky-400 font-semibold tracking-wider">
                    Selected Template
                  </span>
                  <h3 className="text-base font-semibold text-white">
                    {activeTemplateDef.name} ({activeTemplateDef.category})
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Modulate live GLSL uniforms in real time to shape motion, reactivity, and color grading.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetToTemplateDefault}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-neutral-300 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
              </div>

              {/* Sliders Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Audio Reactivity */}
                <div className="p-4 rounded-xl bg-[#121620] border border-white/10 space-y-2">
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
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Amplifies vertex displacement and shockwave intensity from incoming music.
                  </p>
                </div>

                {/* Speed */}
                <div className="p-4 rounded-xl bg-[#121620] border border-white/10 space-y-2">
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
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Controls the velocity of procedural fluid propagation and vortex rotation.
                  </p>
                </div>

                {/* Visual Intensity */}
                <div className="p-4 rounded-xl bg-[#121620] border border-white/10 space-y-2">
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
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Scales fragment color radiance, laser edge glow, and beat transient flashes.
                  </p>
                </div>

                {/* Complexity */}
                <div className="p-4 rounded-xl bg-[#121620] border border-white/10 space-y-2">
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
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Alters number of kaleidoscopic symmetry axes, noise octaves, and grid densities.
                  </p>
                </div>
              </div>

              {/* Audio Band Emphasis */}
              <div className="p-4 rounded-xl bg-[#121620] border border-white/10 space-y-3">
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
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex p-1 rounded-lg bg-black/40 border border-white/10 text-xs">
                    <button
                      type="button"
                      onClick={() => setGlslSubTab('fragment')}
                      className={`px-3 py-1 rounded transition cursor-pointer ${
                        glslSubTab === 'fragment'
                          ? 'bg-sky-500 text-white font-medium'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Fragment Shader (.frag)
                    </button>
                    <button
                      type="button"
                      onClick={() => setGlslSubTab('vertex')}
                      className={`px-3 py-1 rounded transition cursor-pointer ${
                        glslSubTab === 'vertex'
                          ? 'bg-sky-500 text-white font-medium'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Vertex Shader (.vert)
                    </button>
                  </div>
                  <span className="text-xs text-neutral-500">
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
                    <span>{copiedGlsl ? 'Copied' : 'Copy Code'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyCustomGLSL}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-xs font-semibold text-white shadow transition cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Apply Live GLSL</span>
                  </button>
                </div>
              </div>

              {/* Code Box */}
              <div className="relative rounded-xl border border-white/10 bg-[#090b10] overflow-hidden font-mono text-xs">
                <div className="px-4 py-2 bg-[#0e1218] border-b border-white/5 text-[11px] text-neutral-400 flex items-center justify-between">
                  <span>Available Uniforms: uTime, uBass, uMid, uTreble, uBeat, uEnergy, uSpeed, uIntensity, uAudioReactivity, uComplexity, uPrimaryColor, uSecondaryColor, uAccentColor</span>
                  <span className="text-neutral-600">WebGL 1.0 / 2.0 GLSL</span>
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
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg text-xs font-medium text-neutral-300 hover:bg-white/10 transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
