import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Sparkles,
  Code2,
  Check,
  RotateCcw,
  Palette,
  Box,
  Flame,
  Waves,
  Layers,
  HelpCircle,
  Trash2,
} from 'lucide-react';
import {
  ShaderTemplateDefinition,
  sanitizeShaderGlsl,
  SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER,
  DEFAULT_CUSTOM_VERTEX_SHADER,
  CRYSTAL_MANDALA_FRAGMENT_SHADER,
  CRYSTAL_MANDALA_VERTEX_SHADER,
  saveCustomShaderTemplate,
  deleteCustomShaderTemplate,
} from '../shaders/shaderTemplates';

interface CustomShaderTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (savedTemplate: ShaderTemplateDefinition) => void;
  onDeleted?: (deletedId: string) => void;
  editingTemplate?: ShaderTemplateDefinition | null;
  currentGlsl?: { vertex?: string; fragment?: string };
}

export const CustomShaderTemplateModal: React.FC<CustomShaderTemplateModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  onDeleted,
  editingTemplate,
  currentGlsl,
}) => {
  const [name, setName] = useState('Organic Audio Blob');
  const [category, setCategory] = useState('Custom');
  const [tagline, setTagline] = useState('FBM noise organic liquid blob with audio-reactive lobes and rays.');
  const [description, setDescription] = useState(
    'Simplex FBM organic liquid blob with audio-reactive lobes, inner wave highlights, white-hot beat core, and treble ray dispersion.'
  );
  const [audioSignature, setAudioSignature] = useState(
    'Bass: Blob Expansion • Beat: Core Pulse & Glow • Treble: Radial Rays'
  );
  const [geometryType, setGeometryType] = useState<'plane' | 'sphere' | 'torus' | 'cylinder'>('plane');
  const [primaryColor, setPrimaryColor] = useState('#06b6d4');
  const [secondaryColor, setSecondaryColor] = useState('#8b5cf6');
  const [accentColor, setAccentColor] = useState('#f43f5e');

  const [fragmentShader, setFragmentShader] = useState(SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER);
  const [vertexShader, setVertexShader] = useState(DEFAULT_CUSTOM_VERTEX_SHADER);
  const [codeTab, setCodeTab] = useState<'fragment' | 'vertex'>('fragment');
  const [formError, setFormError] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsConfirmingDelete(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTemplate) {
      setName(editingTemplate.name);
      setCategory(editingTemplate.category || 'Custom');
      setTagline(editingTemplate.tagline || '');
      setDescription(editingTemplate.description || '');
      setAudioSignature(editingTemplate.audioSignature || 'Custom Audio Mappings');
      setGeometryType(editingTemplate.geometryType || 'plane');
      setPrimaryColor(editingTemplate.defaultParams.primaryColor || '#06b6d4');
      setSecondaryColor(editingTemplate.defaultParams.secondaryColor || '#8b5cf6');
      setAccentColor(editingTemplate.defaultParams.accentColor || '#f43f5e');
      setFragmentShader(editingTemplate.fragmentShader);
      setVertexShader(editingTemplate.vertexShader);
    } else if (currentGlsl?.fragment) {
      setName('Custom Audio Shader');
      setCategory('Custom');
      setTagline('Custom audio-reactive GLSL shader.');
      setDescription('Custom GLSL shader imported from viewport editor.');
      setAudioSignature('Audio-reactive displacement & colors');
      setGeometryType('plane');
      setFragmentShader(currentGlsl.fragment);
      setVertexShader(currentGlsl.vertex || DEFAULT_CUSTOM_VERTEX_SHADER);
    } else {
      // Default to the provided Organic Audio Blob preset
      setName('Organic Audio Blob');
      setCategory('Custom');
      setTagline('FBM noise organic liquid blob with audio-reactive lobes and rays.');
      setDescription(
        'Simplex FBM organic liquid blob with audio-reactive lobes, inner wave highlights, white-hot beat core, and treble ray dispersion.'
      );
      setAudioSignature('Bass: Blob Expansion • Beat: Core Pulse & Glow • Treble: Radial Rays');
      setGeometryType('plane');
      setPrimaryColor('#06b6d4');
      setSecondaryColor('#8b5cf6');
      setAccentColor('#f43f5e');
      setFragmentShader(SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER);
      setVertexShader(DEFAULT_CUSTOM_VERTEX_SHADER);
    }
    setFormError(null);
  }, [isOpen, editingTemplate]);

  if (!isOpen) return null;

  const handleLoadCrystalMandalaPreset = () => {
    setName('Crystal Sacred Mandala');
    setCategory('Sacred Geometry');
    setTagline('Glowing sacred diamond crystal, concentric celestial rings, radial spectrum rays, and celestial laser.');
    setDescription(
      'Sacred geometric crystal mandala featuring multi-tier nested diamond facets, concentric orbital rings with celestial tick marks, 360-degree frequency spectrum rays with starlight beads, and central laser axis.'
    );
    setAudioSignature('Bass: Diamond Expansion • Beat: Starburst Shockwave • Treble: Orbital Shimmer');
    setGeometryType('plane');
    setPrimaryColor('#05d9ff');
    setSecondaryColor('#c042ff');
    setAccentColor('#ffc037');
    setFragmentShader(CRYSTAL_MANDALA_FRAGMENT_SHADER);
    setVertexShader(CRYSTAL_MANDALA_VERTEX_SHADER);
    setFormError(null);
  };

  const handleLoadOrganicBlobPreset = () => {
    setName('Organic Audio Blob');
    setCategory('Custom');
    setTagline('FBM noise organic liquid blob with audio-reactive lobes and rays.');
    setDescription(
      'Simplex FBM organic liquid blob with audio-reactive lobes, inner wave highlights, white-hot beat core, and treble ray dispersion.'
    );
    setAudioSignature('Bass: Blob Expansion • Beat: Core Pulse & Glow • Treble: Radial Rays');
    setGeometryType('plane');
    setPrimaryColor('#06b6d4');
    setSecondaryColor('#8b5cf6');
    setAccentColor('#f43f5e');
    setFragmentShader(SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER);
    setVertexShader(DEFAULT_CUSTOM_VERTEX_SHADER);
    setFormError(null);
  };

  const handleLoadCurrentGlsl = () => {
    if (currentGlsl?.fragment) {
      setFragmentShader(currentGlsl.fragment);
      if (currentGlsl.vertex) {
        setVertexShader(currentGlsl.vertex);
      }
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please give your custom shader template a name.');
      return;
    }

    if (!fragmentShader.includes('void main()')) {
      setFormError('Fragment shader must contain a "void main()" entry function.');
      return;
    }

    const templateId = editingTemplate?.id || `custom-${Date.now()}`;
    const sanitizedFrag = sanitizeShaderGlsl(fragmentShader);
    const sanitizedVert = sanitizeShaderGlsl(vertexShader || DEFAULT_CUSTOM_VERTEX_SHADER);

    const templateData: ShaderTemplateDefinition = {
      id: templateId,
      name: trimmedName,
      category: category.trim() || 'Custom',
      tagline: tagline.trim() || 'Custom audio-reactive GLSL shader.',
      description: description.trim() || 'Custom user-created WebGL shader.',
      audioSignature: audioSignature.trim() || 'Custom Audio Mappings',
      geometryType: geometryType,
      defaultParams: {
        speed: editingTemplate?.defaultParams?.speed ?? 1.0,
        intensity: editingTemplate?.defaultParams?.intensity ?? 1.2,
        audioReactivity: editingTemplate?.defaultParams?.audioReactivity ?? 1.4,
        complexity: editingTemplate?.defaultParams?.complexity ?? 3.0,
        wireframe: editingTemplate?.defaultParams?.wireframe ?? false,
        primaryColor,
        secondaryColor,
        accentColor,
      },
      vertexShader: sanitizedVert,
      fragmentShader: sanitizedFrag,
      isCustom: true,
      createdAt: editingTemplate?.createdAt || Date.now(),
    };

    const saved = saveCustomShaderTemplate(templateData);
    onSaved(saved);
    onClose();
  };

  const handleDelete = () => {
    if (!editingTemplate) return;
    deleteCustomShaderTemplate(editingTemplate.id);
    if (onDeleted) {
      onDeleted(editingTemplate.id);
    }
    onClose();
  };

  const availableUniforms = [
    'uTime',
    'uBass',
    'uMid',
    'uTreble',
    'uBeat',
    'uEnergy',
    'uIntensity',
    'uSpeed',
    'uAudioReactivity',
    'uComplexity',
    'uMotionIntensity',
    'uMotionDistortion',
    'uDepthParallax',
    'uCameraMovement',
    'uPrimaryColor',
    'uSecondaryColor',
    'uAccentColor',
  ];

  if (!isOpen) return null;

  const modalContent = (
    <div
      id="custom-shader-template-modal-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn pointer-events-auto"
    >
      <div
        id="custom-shader-template-modal-container"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#0d111a] border border-white/15 rounded-2xl shadow-2xl overflow-hidden text-neutral-200 text-xs pointer-events-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#121622]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                {editingTemplate ? 'Edit Custom Shader Template' : 'Create Custom Shader Template'}
              </h2>
              <p className="text-xs text-neutral-400">
                Define your GLSL code, colors, and audio-reactivity parameters.
              </p>
            </div>
          </div>

          <button
            id="btn-close-custom-shader-modal"
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-5">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium">
              {formError}
            </div>
          )}

          {/* Quick Preset Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-black/40 border border-white/10">
            <span className="text-neutral-400 font-medium text-xs">Quick Templates:</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadCrystalMandalaPreset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 transition cursor-pointer text-xs font-semibold shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span>Load Crystal Sacred Mandala Preset</span>
              </button>

              <button
                type="button"
                onClick={handleLoadOrganicBlobPreset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 transition cursor-pointer text-xs font-semibold"
              >
                <Waves className="w-3.5 h-3.5 text-emerald-400" />
                <span>Load Organic Blob Preset</span>
              </button>

              {currentGlsl?.fragment && (
                <button
                  type="button"
                  onClick={handleLoadCurrentGlsl}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/30 transition cursor-pointer text-xs"
                >
                  <Code2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Load Current Scene GLSL</span>
                </button>
              )}
            </div>
          </div>

          {/* Meta Fields: Name, Category, Geometry */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Template Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Organic Audio Blob"
                className="w-full px-3 py-2 rounded-lg bg-[#141824] border border-white/10 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Custom, Fluid Dynamics, etc."
                className="w-full px-3 py-2 rounded-lg bg-[#141824] border border-white/10 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5 flex items-center gap-1">
                <Box className="w-3.5 h-3.5 text-neutral-400" />
                Base Geometry
              </label>
              <select
                value={geometryType}
                onChange={(e) => setGeometryType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg bg-[#141824] border border-white/10 text-white focus:outline-none focus:border-emerald-400 cursor-pointer"
              >
                <option value="plane">Plane (Fluid / 2D / Organic Blob)</option>
                <option value="sphere">Sphere (Orbital / Cosmic Core)</option>
                <option value="torus">Torus (Donut / Portal Vortex)</option>
                <option value="cylinder">Cylinder (Tunnel / Reactive Tube)</option>
              </select>
            </div>
          </div>

          {/* Tagline & Audio Reactive Signature */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Tagline / Short Hook
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="FBM simplex liquid blob with audio-reactive lobes"
                className="w-full px-3 py-2 rounded-lg bg-[#141824] border border-white/10 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Audio Reactive Mapping Signature
              </label>
              <input
                type="text"
                value={audioSignature}
                onChange={(e) => setAudioSignature(e.target.value)}
                placeholder="Bass: Blob Expansion • Treble: Ray Flare"
                className="w-full px-3 py-2 rounded-lg bg-[#141824] border border-white/10 text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          {/* Color Palette Controls */}
          <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-neutral-300 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-neutral-400" />
                Default Color Triad
              </span>
              <span className="text-[11px] text-neutral-500">
                Mapped to uPrimaryColor, uSecondaryColor, uAccentColor
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex items-center gap-2 bg-[#141824] p-2 rounded-lg border border-white/10">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] text-neutral-400 uppercase font-mono">Primary</div>
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-full bg-transparent text-xs text-white font-mono uppercase focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 bg-[#141824] p-2 rounded-lg border border-white/10">
                <input
                  type="color"
                  value={secondaryColor}
                  onChange={(e) => setSecondaryColor(e.target.value)}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] text-neutral-400 uppercase font-mono">Secondary</div>
                  <input
                    type="text"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="w-full bg-transparent text-xs text-white font-mono uppercase focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 bg-[#141824] p-2 rounded-lg border border-white/10">
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] text-neutral-400 uppercase font-mono">Accent</div>
                  <input
                    type="text"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-full bg-transparent text-xs text-white font-mono uppercase focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* GLSL Code Editor Area */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-emerald-400" />
                  GLSL Shader Source
                </span>
                <div className="flex p-0.5 rounded-lg bg-black/40 border border-white/10 text-xs">
                  <button
                    type="button"
                    onClick={() => setCodeTab('fragment')}
                    className={`px-3 py-1 rounded transition cursor-pointer font-mono ${
                      codeTab === 'fragment'
                        ? 'bg-emerald-500 text-white font-semibold shadow-sm'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Fragment (.frag)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeTab('vertex')}
                    className={`px-3 py-1 rounded transition cursor-pointer font-mono ${
                      codeTab === 'vertex'
                        ? 'bg-emerald-500 text-white font-semibold shadow-sm'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    Vertex (.vert)
                  </button>
                </div>
              </div>

              <span className="text-[11px] text-neutral-400 font-mono">
                {codeTab === 'fragment'
                  ? `${fragmentShader.split('\n').length} lines`
                  : `${vertexShader.split('\n').length} lines`}
              </span>
            </div>

            {/* Available Audio Uniforms Quick Reference */}
            <div className="p-2.5 rounded-lg bg-[#0b0e14] border border-white/5 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-neutral-400">
              <span className="text-neutral-500 font-sans mr-1">Provided Uniforms:</span>
              {availableUniforms.map((u) => (
                <span key={u} className="px-1.5 py-0.5 rounded bg-white/5 text-cyan-300 border border-white/5">
                  {u}
                </span>
              ))}
            </div>

            {codeTab === 'fragment' ? (
              <textarea
                value={fragmentShader}
                onChange={(e) => setFragmentShader(e.target.value)}
                rows={16}
                spellCheck={false}
                className="w-full p-4 rounded-xl bg-[#090b10] border border-white/15 font-mono text-xs text-neutral-100 leading-relaxed focus:outline-none focus:border-emerald-400 resize-y"
              />
            ) : (
              <textarea
                value={vertexShader}
                onChange={(e) => setVertexShader(e.target.value)}
                rows={14}
                spellCheck={false}
                className="w-full p-4 rounded-xl bg-[#090b10] border border-white/15 font-mono text-xs text-neutral-100 leading-relaxed focus:outline-none focus:border-emerald-400 resize-y"
              />
            )}
          </div>
        </form>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-white/10 bg-[#121622]">
          {isConfirmingDelete ? (
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-rose-950/70 border border-rose-500/40">
              <span className="text-xs text-rose-200 font-medium">Delete "{name}" permanently?</span>
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(false)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium text-neutral-300 hover:text-white bg-white/10 hover:bg-white/15 transition cursor-pointer"
              >
                No, Keep
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-600/30 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Yes, Delete</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onClose();
                }}
                className="px-4 py-2 rounded-lg text-xs font-medium text-neutral-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                Cancel
              </button>

              {editingTemplate && (
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-rose-500/20 transition cursor-pointer"
                  title="Delete this custom shader template"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Template</span>
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-xs shadow-lg shadow-emerald-500/25 transition cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{editingTemplate ? 'Update Custom Template' : 'Save & Add to Library'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
};
