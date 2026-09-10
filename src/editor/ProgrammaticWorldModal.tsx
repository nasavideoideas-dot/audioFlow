import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import {
  X,
  Code2,
  Sparkles,
  Check,
  RotateCcw,
  Layers,
  HelpCircle,
  Play,
  Trash2,
  Copy,
  AlertTriangle,
  Sliders,
  Maximize2,
  Camera,
  Activity,
  Zap,
  Box,
  Eye,
  ChevronDown,
  Info,
  Terminal,
  Bookmark,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { ProgrammaticWorldDefinition } from '../scenes/programmaticWorldTypes';
import { STARTER_PROGRAMMATIC_TEMPLATES } from '../scenes/programmaticWorldTemplates';
import {
  saveProgrammaticWorld,
  deleteProgrammaticWorld,
  createNewProgrammaticWorld,
} from '../scenes/programmaticWorldStorage';
import { ProgrammaticPreviewViewport } from './ProgrammaticPreviewViewport';
import { AudioSensitivities, MotionConfig } from '../types';

interface ProgrammaticWorldModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingWorld?: ProgrammaticWorldDefinition | null;
  onWorldSavedAndSelected: (worldId: string) => void;
  onWorldDeleted?: (worldId: string) => void;
  audioSensitivities?: AudioSensitivities;
  motionConfig?: MotionConfig;
}

const CATEGORY_PRESETS = [
  'Parametric Geometry',
  'Cybernetic Grid',
  'Cosmic Singularity',
  'Sacred Geometry',
  'Organic Fluid',
  'Audioreactive Particles',
  'Generative Abstract',
];

const AUDIO_FEATURE_TAGS = [
  'Bass: Scale Pulse',
  'Bass: Surface Waves',
  'Mid: Orbit Velocity',
  'Mid: Color Morph',
  'Treble: Particle Shimmer',
  'Beat: Shockwave Flash',
  'Beat: Camera Punch',
  'Energy: Bloom Flare',
];

const CAMERA_PRESETS = [
  { label: 'Close-Up Hero', fov: 38, distance: 4.5, tag: 'Hero Focus' },
  { label: 'Balanced Studio', fov: 45, distance: 6.5, tag: 'Default' },
  { label: 'Cinematic Wide', fov: 62, distance: 8.5, tag: 'Dramatic' },
  { label: 'Cosmic Deep', fov: 75, distance: 11.5, tag: 'Ultra-Wide' },
];

export const ProgrammaticWorldModal: React.FC<ProgrammaticWorldModalProps> = ({
  isOpen,
  onClose,
  editingWorld,
  onWorldSavedAndSelected,
  onWorldDeleted,
  audioSensitivities,
  motionConfig,
}) => {
  const [selectedTemplateIndex, setSelectedTemplateIndex] = useState(0);
  const [worldId, setWorldId] = useState<string>('');
  const [name, setName] = useState('Quantum Kinetic Sculpt');
  const [category, setCategory] = useState('Parametric Geometry');
  const [tagline, setTagline] = useState('Audio-reactive procedural 3D sculpture.');
  const [description, setDescription] = useState(
    'Programmatic Three.js procedural scene created with custom JavaScript/GLSL script.'
  );
  const [audioSignature, setAudioSignature] = useState(
    'Bass: Mesh Expansion • Mid: Orbit Rotation • Beat: Pulse & Glow'
  );
  const [cameraFov, setCameraFov] = useState(45);
  const [cameraDistance, setCameraDistance] = useState(6.5);
  const [code, setCode] = useState(STARTER_PROGRAMMATIC_TEMPLATES[0].code);

  const [syntaxError, setSyntaxError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [activeTab, setActiveTab] = useState<'studio' | 'meta' | 'reference'>('meta');
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Debounced code for preview viewport to prevent recompilation hitch on every keystroke
  const [debouncedCode, setDebouncedCode] = useState(code);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCode(code);
    }, 300);
    return () => clearTimeout(timer);
  }, [code]);

  // Inform background SceneManager to suspend rendering while modal is open, freeing 100% GPU
  useEffect(() => {
    if (isOpen) {
      window.dispatchEvent(
        new CustomEvent('audioflow:modal-active', { detail: { open: true } })
      );
    }
    return () => {
      window.dispatchEvent(
        new CustomEvent('audioflow:modal-active', { detail: { open: false } })
      );
    };
  }, [isOpen]);

  // Initialize form state when opened or editingWorld changes
  useEffect(() => {
    if (!isOpen) {
      setIsConfirmingDelete(false);
      setSaveSuccess(false);
      return;
    }

    if (editingWorld) {
      setWorldId(editingWorld.id);
      setName(editingWorld.name);
      setCategory(editingWorld.category);
      setTagline(editingWorld.tagline);
      setDescription(editingWorld.description);
      setAudioSignature(editingWorld.audioSignature);
      setCameraFov(editingWorld.cameraFov || 45);
      setCameraDistance(editingWorld.cameraDistance || 6.5);
      setCode(editingWorld.code);
    } else {
      // New world mode: use starter template
      const base = STARTER_PROGRAMMATIC_TEMPLATES[0];
      setWorldId(`prog-world-${Date.now()}`);
      setName('Custom 3D Visual World');
      setCategory('Procedural Three.js');
      setTagline('Custom audio-reactive 3D programmatic world.');
      setDescription('Procedural 3D scene scripted programmatically in Three.js.');
      setAudioSignature('Bass: Scale Pulse • Mid: Velocity • Beat: Glow Surge');
      setCameraFov(base.cameraFov || 45);
      setCameraDistance(base.cameraDistance || 6.5);
      setCode(base.code);
    }
  }, [isOpen, editingWorld]);

  // Real-time script syntax validation
  useEffect(() => {
    if (!code) {
      setSyntaxError('Script cannot be empty.');
      return;
    }
    try {
      const factory = new Function('THREE', code);
      const res = factory(THREE);
      if (!res || typeof res.init !== 'function') {
        setSyntaxError('Script must return an object with init(group, renderer, scene, THREE)');
      } else if (typeof res.update !== 'function') {
        setSyntaxError('Script must define an update(ctx, THREE) function');
      } else {
        setSyntaxError(null);
      }
    } catch (e: any) {
      setSyntaxError(e?.message || 'Syntax or evaluation error in script.');
    }
  }, [code]);

  // Save handler with shortcut support
  const handleSaveAndActivate = useCallback(() => {
    if (syntaxError) return;

    const idToSave = worldId || `prog-world-${Date.now()}`;
    const def: ProgrammaticWorldDefinition = {
      id: idToSave,
      name: name.trim() || 'Custom 3D Visual World',
      category: category.trim() || 'Custom Programmatic',
      tagline: tagline.trim() || 'Audio-reactive 3D programmatic world.',
      description: description.trim() || 'Custom Three.js procedural scene.',
      audioSignature: audioSignature.trim() || 'Bass, Mid, Treble, Beat',
      code,
      cameraFov,
      cameraDistance,
      createdAt: editingWorld?.createdAt || Date.now(),
      updatedAt: Date.now(),
      isBuiltin: false,
    };

    saveProgrammaticWorld(def);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
    onWorldSavedAndSelected(idToSave);
    onClose();
  }, [
    syntaxError,
    worldId,
    name,
    category,
    tagline,
    description,
    audioSignature,
    code,
    cameraFov,
    cameraDistance,
    editingWorld,
    onWorldSavedAndSelected,
    onClose,
  ]);

  // Handle Escape and Cmd+S keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        onClose();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSaveAndActivate();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, handleSaveAndActivate]);

  if (!isOpen) return null;

  const handleApplyStarterTemplate = (index: number) => {
    const tmpl = STARTER_PROGRAMMATIC_TEMPLATES[index];
    if (!tmpl) return;
    setSelectedTemplateIndex(index);
    setName(tmpl.name);
    setCategory(tmpl.category);
    setTagline(tmpl.tagline);
    setDescription(tmpl.description);
    setAudioSignature(tmpl.audioSignature);
    setCameraFov(tmpl.cameraFov || 45);
    setCameraDistance(tmpl.cameraDistance || 6.5);
    setCode(tmpl.code);
  };

  const handleDuplicate = () => {
    const duplicate = createNewProgrammaticWorld(0, {
      name: `${name} (Copy)`,
      category,
      tagline,
      description,
      audioSignature,
      code,
      cameraFov,
      cameraDistance,
    });
    onWorldSavedAndSelected(duplicate.id);
    onClose();
  };

  const handleDelete = () => {
    if (!editingWorld || editingWorld.isBuiltin) return;
    deleteProgrammaticWorld(editingWorld.id);
    if (onWorldDeleted) {
      onWorldDeleted(editingWorld.id);
    }
    onClose();
  };

  // Support Tab key in code editor
  const handleKeyDownEditor = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const newValue = code.substring(0, start) + '  ' + code.substring(end);
      setCode(newValue);
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      }, 0);
    }
  };

  const handleInsertSnippet = (snippet: string) => {
    setCode((prev) => prev + '\n\n' + snippet);
  };

  const handleToggleAudioTag = (tag: string) => {
    if (!audioSignature.trim()) {
      setAudioSignature(tag);
      return;
    }
    if (audioSignature.includes(tag)) {
      const parts = audioSignature
        .split('•')
        .map((p) => p.trim())
        .filter((p) => p !== tag && p.length > 0);
      setAudioSignature(parts.join(' • '));
    } else {
      setAudioSignature((prev) => `${prev} • ${tag}`);
    }
  };

  // Compute camera lens description
  const lensDescription =
    cameraFov <= 35
      ? 'Telephoto (Tight, Flat Perspectives)'
      : cameraFov <= 55
      ? 'Standard Human Field of View'
      : cameraFov <= 70
      ? 'Cinematic Wide Angle'
      : 'Ultra-Wide Dynamic Fisheye';

  const lineCount = code.split('\n').length;

  const modalContent = (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/90 animate-in fade-in duration-200">
      <div
        className="w-full max-w-7xl h-[94vh] bg-[#0c0f17] border border-[#232938] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-neutral-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Studio Header */}
        <div className="px-5 py-3.5 border-b border-[#1c2230] bg-[#0e121b] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500/20 to-indigo-500/10 border border-sky-400/30 flex items-center justify-center text-sky-400 shadow-inner">
              <Code2 size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white tracking-tight">
                  {editingWorld ? 'Program 3D Visual World' : '3D Visual World Studio'}
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-950/80 text-sky-300 border border-sky-500/30 font-medium">
                  Three.js Script Engine
                </span>
                {editingWorld && (
                  <span className="text-[10px] text-neutral-400 font-mono hidden md:inline">
                    ID: {editingWorld.id}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-400">
                Write procedural geometries, instanced meshes, and audio-reactive shaders without breaking built-ins.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Starter Presets Selector */}
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#141824] border border-[#242b3b]">
              <Bookmark size={13} className="text-sky-400" />
              <span className="text-[11px] text-neutral-400 font-medium">Starter:</span>
              <select
                value={selectedTemplateIndex}
                onChange={(e) => handleApplyStarterTemplate(Number(e.target.value))}
                className="bg-transparent text-xs text-neutral-200 font-medium focus:outline-none cursor-pointer pr-1"
              >
                {STARTER_PROGRAMMATIC_TEMPLATES.map((t, idx) => (
                  <option key={t.id} value={idx} className="bg-[#121622] text-neutral-200">
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Save Button */}
            <button
              type="button"
              onClick={handleSaveAndActivate}
              disabled={!!syntaxError}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold shadow-md transition-all cursor-pointer ${
                syntaxError
                  ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed border border-neutral-700'
                  : 'bg-gradient-to-r from-sky-500 via-sky-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white shadow-sky-500/25 active:scale-95'
              }`}
            >
              {saveSuccess ? <Check size={14} /> : <Play size={13} className="fill-current" />}
              <span>Save & Activate</span>
              <kbd className="hidden lg:inline-block ml-1 text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/30 border border-white/20 text-white/80">
                ⌘S
              </kbd>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              title="Close modal (Esc)"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Studio Tabs & Diagnostics Bar */}
        <div className="px-5 py-2 border-b border-[#1a202d] bg-[#10141e] flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-1.5 bg-[#0a0d14] p-1 rounded-xl border border-[#1d2332]">
            <button
              type="button"
              onClick={() => setActiveTab('studio')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center gap-1.5 text-xs ${
                activeTab === 'studio'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30 shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Terminal size={13} />
              <span>Script Editor & Viewport</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('meta')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center gap-1.5 text-xs ${
                activeTab === 'meta'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30 shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Sliders size={13} />
              <span>World Identity & Camera</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('reference')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center gap-1.5 text-xs ${
                activeTab === 'reference'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/30 shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <HelpCircle size={13} />
              <span>API Reference & Audio Signals</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {syntaxError ? (
              <div className="flex items-center gap-1.5 text-amber-400 text-[11px] font-mono bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-500/30">
                <AlertTriangle size={13} className="shrink-0" />
                <span className="truncate max-w-[280px] sm:max-w-md">{syntaxError}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-emerald-400 text-[11px] font-mono bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                <CheckCircle2 size={13} />
                <span>Script Validated (60 FPS Ready)</span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Main Body */}
        <div className="flex-1 overflow-hidden flex flex-col p-4 bg-[#0a0c12]">
          {/* STUDIO / META CONTAINER (Persistent across tabs so WebGL canvas is never destroyed!) */}
          <div
            className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 h-full overflow-hidden"
            style={{ display: activeTab === 'reference' ? 'none' : 'grid' }}
          >
            {/* Left Column (7 cols in studio, 6 cols in meta) */}
            <div
              className={`${
                activeTab === 'studio' ? 'lg:col-span-7' : 'lg:col-span-6'
              } flex flex-col h-full overflow-hidden`}
            >
              {/* Tab 1 Content: Code Editor */}
              <div
                className="flex-1 flex flex-col h-full bg-[#080a10] border border-[#1b212f] rounded-xl overflow-hidden shadow-inner"
                style={{ display: activeTab === 'studio' ? 'flex' : 'none' }}
              >
                {/* Editor Header Toolbar */}
                <div className="px-3.5 py-2 bg-[#0e121a] border-b border-[#1c2230] flex items-center justify-between text-xs text-neutral-400 select-none">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sky-300 font-semibold text-[11px] bg-sky-950/60 px-2 py-0.5 rounded border border-sky-500/30">
                      worldScript.js
                    </span>
                    <span className="text-[10px] text-neutral-500 font-mono">
                      {lineCount} lines • Three.js r128
                    </span>
                  </div>

                  {/* Quick Snippets & Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(code);
                        setCopyFeedback(true);
                        setTimeout(() => setCopyFeedback(false), 1500);
                      }}
                      className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-neutral-300 text-[10px] transition cursor-pointer flex items-center gap-1"
                      title="Copy code to clipboard"
                    >
                      {copyFeedback ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                      <span>{copyFeedback ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApplyStarterTemplate(selectedTemplateIndex)}
                      className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-neutral-300 text-[10px] transition cursor-pointer flex items-center gap-1"
                      title="Reset code to current template"
                    >
                      <RotateCcw size={11} />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {/* Main Code Textarea */}
                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={handleKeyDownEditor}
                  spellCheck={false}
                  className="flex-1 w-full bg-transparent p-4 text-xs font-mono text-sky-100 placeholder-neutral-600 focus:outline-none resize-none leading-relaxed selection:bg-sky-500/30 overflow-y-auto"
                  placeholder="// Write your custom 3D visual world script here..."
                />

                {/* Quick Insert Snippet Toolbar at Bottom */}
                <div className="px-3 py-1.5 bg-[#0e121a] border-t border-[#1c2230] flex items-center justify-between text-[10px] text-neutral-400">
                  <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                    <span className="text-neutral-500 uppercase font-mono tracking-wider text-[9px] mr-1">
                      + Snippet:
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleInsertSnippet(`
    // Added Particle System
    const pCount = 800;
    const pGeom = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    for(let i = 0; i < pCount * 3; i++) pPos[i] = (Math.random() - 0.5) * 12;
    pGeom.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.08, transparent: true, opacity: 0.75 });
    group.add(new THREE.Points(pGeom, pMat));`)
                      }
                      className="px-2 py-0.5 rounded bg-sky-950/60 hover:bg-sky-900/60 text-sky-300 border border-sky-500/30 transition cursor-pointer"
                    >
                      Particle Cloud
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleInsertSnippet(`
    // Added Instanced Grid
    const iGeom = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    const iMat = new THREE.MeshStandardMaterial({ color: 0x6366f1, roughness: 0.2, metalness: 0.8 });
    const inst = new THREE.InstancedMesh(iGeom, iMat, 64);
    const d = new THREE.Object3D();
    for(let i = 0; i < 64; i++) {
      d.position.set((i % 8 - 3.5) * 0.8, -1.5, (Math.floor(i / 8) - 3.5) * 0.8);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    group.add(inst);`)
                      }
                      className="px-2 py-0.5 rounded bg-indigo-950/60 hover:bg-indigo-900/60 text-indigo-300 border border-indigo-500/30 transition cursor-pointer"
                    >
                      Instanced Grid
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleInsertSnippet(`
    // Added Reactive Point Light
    const pulseLight = new THREE.PointLight(0x06b6d4, 3.5, 18);
    pulseLight.position.set(0, 2.5, 1);
    group.add(pulseLight);`)
                      }
                      className="px-2 py-0.5 rounded bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-500/30 transition cursor-pointer"
                    >
                      Light Rig
                    </button>
                  </div>
                  <span className="text-neutral-500 font-mono hidden md:inline">Tab = 2 spaces</span>
                </div>
              </div>

              {/* Tab 2 Content: Metadata & Audio Signature */}
              <div
                className="flex-1 overflow-y-auto pr-1 space-y-4"
                style={{ display: activeTab === 'meta' ? 'block' : 'none' }}
              >
                {/* 3D Visual World Metadata Card */}
                <div className="bg-[#10141f] p-4 rounded-xl border border-[#202738] shadow-sm space-y-3.5">
                  <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                    <h3 className="text-xs font-semibold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                      <Layers size={14} className="text-sky-400" />
                      <span>3D Visual World Metadata</span>
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-950/60 text-sky-400 border border-sky-500/20">
                      Identity & Tags
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-neutral-400 mb-1 font-medium">
                        World Name
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Quantum Torus Knot"
                        className="w-full bg-[#151a26] border border-[#262f44] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500 transition shadow-inner font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-neutral-400 mb-1 font-medium">
                        Category
                      </label>
                      <input
                        type="text"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        placeholder="e.g. Parametric Geometry"
                        className="w-full bg-[#151a26] border border-[#262f44] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500 transition shadow-inner"
                      />
                    </div>
                  </div>

                  {/* Category Quick Selector Chips */}
                  <div>
                    <span className="block text-[10px] text-neutral-500 mb-1.5 font-medium">
                      Quick Category Presets:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {CATEGORY_PRESETS.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className={`px-2.5 py-1 rounded-md text-[10px] transition cursor-pointer font-medium border ${
                            category === cat
                              ? 'bg-sky-500/20 text-sky-300 border-sky-400/40 shadow-sm'
                              : 'bg-[#151a26] text-neutral-400 border-white/5 hover:border-white/15 hover:text-white'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-neutral-400 font-medium">Tagline</label>
                      <span className="text-[10px] text-neutral-500 font-mono">
                        {tagline.length}/100
                      </span>
                    </div>
                    <input
                      type="text"
                      value={tagline}
                      maxLength={100}
                      onChange={(e) => setTagline(e.target.value)}
                      placeholder="Short audio-reactive hook..."
                      className="w-full bg-[#151a26] border border-[#262f44] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500 transition shadow-inner"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1 font-medium">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Detailed architectural and visual summary of this 3D procedural scene..."
                      className="w-full bg-[#151a26] border border-[#262f44] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500 transition shadow-inner resize-none leading-relaxed"
                    />
                  </div>
                </div>

                {/* Audio Reactive Signature Builder Card */}
                <div className="bg-[#10141f] p-4 rounded-xl border border-[#202738] shadow-sm space-y-3">
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <h3 className="text-xs font-semibold text-neutral-200 uppercase tracking-wider flex items-center gap-2">
                      <Zap size={14} className="text-amber-400" />
                      <span>Audio Reactivity Signature</span>
                    </h3>
                    <span className="text-[10px] text-neutral-500 font-mono">Real-time Mappings</span>
                  </div>

                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1 font-medium">
                      Active Audio Signature
                    </label>
                    <input
                      type="text"
                      value={audioSignature}
                      onChange={(e) => setAudioSignature(e.target.value)}
                      placeholder="Bass: Mesh Expansion • Mid: Velocity • Beat: Glow Surge"
                      className="w-full bg-[#151a26] border border-[#262f44] rounded-lg px-3 py-2 text-xs text-sky-200 font-mono focus:outline-none focus:border-sky-500 transition shadow-inner"
                    />
                  </div>

                  <div>
                    <span className="block text-[10px] text-neutral-400 mb-1.5 font-medium">
                      Click tags to append or toggle mappings:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {AUDIO_FEATURE_TAGS.map((tag) => {
                        const isIncluded = audioSignature.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleToggleAudioTag(tag)}
                            className={`px-2 py-1 rounded-md text-[10px] font-mono transition cursor-pointer border flex items-center gap-1 ${
                              isIncluded
                                ? 'bg-amber-500/20 text-amber-300 border-amber-400/40 shadow-sm'
                                : 'bg-[#151a26] text-neutral-400 border-white/5 hover:border-white/15 hover:text-neutral-200'
                            }`}
                          >
                            <span>{isIncluded ? '✓' : '+'}</span>
                            <span>{tag}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: PERSISTENT Viewport & Camera Studio (Never unmounts across tabs!) */}
            <div
              className={`${
                activeTab === 'studio'
                  ? 'lg:col-span-5 bg-[#080a10] border border-[#1b212f] rounded-xl p-2 gap-2 flex flex-col h-full overflow-hidden'
                  : 'lg:col-span-6 bg-[#10141f] p-4 rounded-xl border border-[#202738] shadow-sm flex flex-col h-full overflow-y-auto space-y-4'
              }`}
            >
              {/* Header depending on activeTab */}
              <div
                className={`flex items-center justify-between shrink-0 ${
                  activeTab === 'studio' ? 'px-2 pt-1' : 'border-b border-white/5 pb-2.5'
                }`}
              >
                {activeTab === 'studio' ? (
                  <>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
                      <Activity size={14} className="text-sky-400" />
                      <span>Live 3D Viewport & Audio Simulation</span>
                    </div>
                    <span className="text-[10px] text-neutral-500 font-mono">Real-time Three.js</span>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <Camera size={15} className="text-indigo-400" />
                      <h3 className="text-xs font-semibold text-neutral-200 uppercase tracking-wider">
                        Default Camera Framing & Viewport
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950/60 text-indigo-300 border border-indigo-500/20">
                      Perspective Optics
                    </span>
                  </>
                )}
              </div>

              {/* Viewport Canvas: Persistent Three.js WebGLRenderer */}
              <div
                className={`rounded-xl overflow-hidden relative border border-[#1e2537] ${
                  activeTab === 'studio' ? 'flex-1 min-h-[300px]' : 'w-full h-56 sm:h-64 shrink-0'
                }`}
              >
                <ProgrammaticPreviewViewport
                  code={debouncedCode}
                  cameraFov={cameraFov}
                  cameraDistance={cameraDistance}
                  className="w-full h-full"
                  showAudioControls={true}
                  interactiveCamera={true}
                  audioSensitivities={audioSensitivities}
                  motionConfig={motionConfig}
                  onCameraChange={(fov, dist) => {
                    setCameraDistance(dist);
                  }}
                />
              </div>

              {/* In Tab 2: Camera Sliders & Framing Presets */}
              {activeTab === 'meta' && (
                <div className="space-y-4 pt-1">
                  {/* Camera Sliders */}
                  <div className="space-y-3 bg-[#131824] p-3.5 rounded-xl border border-white/5">
                    {/* FOV Slider */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1.5">
                        <span className="text-neutral-300 font-medium flex items-center gap-1.5">
                          <Compass size={13} className="text-sky-400" />
                          Field of View (FOV)
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-neutral-400 font-sans hidden sm:inline">
                            {lensDescription}
                          </span>
                          <span className="font-mono text-sky-400 font-semibold px-2 py-0.5 rounded bg-sky-950/80 border border-sky-500/30">
                            {cameraFov}°
                          </span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={25}
                        max={85}
                        value={cameraFov}
                        onChange={(e) => setCameraFov(Number(e.target.value))}
                        className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
                      />
                      <div className="flex justify-between text-[9px] font-mono text-neutral-500 mt-1">
                        <span>25° (Telephoto)</span>
                        <span>45° (Standard)</span>
                        <span>85° (Ultra-Wide)</span>
                      </div>
                    </div>

                    {/* Camera Distance Slider */}
                    <div>
                      <div className="flex justify-between items-center text-xs mb-1.5">
                        <span className="text-neutral-300 font-medium flex items-center gap-1.5">
                          <Box size={13} className="text-indigo-400" />
                          Camera Distance (Radius)
                        </span>
                        <span className="font-mono text-indigo-400 font-semibold px-2 py-0.5 rounded bg-indigo-950/80 border border-indigo-500/30">
                          {cameraDistance.toFixed(1)}m
                        </span>
                      </div>
                      <input
                        type="range"
                        min={3.0}
                        max={14.0}
                        step={0.1}
                        value={cameraDistance}
                        onChange={(e) => setCameraDistance(Number(e.target.value))}
                        className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-400"
                      />
                      <div className="flex justify-between text-[9px] font-mono text-neutral-500 mt-1">
                        <span>3.0m (Macro)</span>
                        <span>6.5m (Standard)</span>
                        <span>14.0m (Distant)</span>
                      </div>
                    </div>
                  </div>

                  {/* Camera Quick Presets */}
                  <div>
                    <span className="block text-[10px] text-neutral-400 mb-1.5 font-medium">
                      Camera Framing Presets:
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {CAMERA_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setCameraFov(preset.fov);
                            setCameraDistance(preset.distance);
                          }}
                          className={`p-2 rounded-lg text-left border transition cursor-pointer flex flex-col ${
                            cameraFov === preset.fov && Math.abs(cameraDistance - preset.distance) < 0.2
                              ? 'bg-indigo-500/20 border-indigo-400 text-white shadow-sm'
                              : 'bg-[#151a26] border-white/5 text-neutral-400 hover:border-white/20 hover:text-white'
                          }`}
                        >
                          <span className="text-[11px] font-semibold text-neutral-200 truncate">
                            {preset.label}
                          </span>
                          <span className="text-[9px] font-mono text-neutral-400 mt-0.5">
                            {preset.fov}° • {preset.distance}m
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* TAB 3: API REFERENCE & AUDIO SIGNALS */}
          <div
            className="flex-1 overflow-y-auto space-y-4 p-1"
            style={{ display: activeTab === 'reference' ? 'block' : 'none' }}
          >
              {/* Lifecycle Architecture Card */}
              <div className="bg-[#10141e] p-4 rounded-xl border border-[#1e2535] space-y-3">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <h4 className="font-semibold text-white text-sm flex items-center gap-2">
                    <Sparkles size={15} className="text-sky-400" />
                    <span>Programmatic Visual World Lifecycle</span>
                  </h4>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-950/60 text-sky-400 border border-sky-500/30">
                    60 FPS Three.js Pipeline
                  </span>
                </div>
                <p className="text-neutral-400 text-xs leading-relaxed">
                  Your script executes once and returns an object implementing standard lifecycle hooks. Geometries,
                  materials, and instanced meshes are mounted directly inside the audio visualizer runtime:
                </p>
                <div className="font-mono text-xs bg-[#090b10] p-4 rounded-xl border border-[#1c2230] text-sky-300 space-y-1.5 shadow-inner">
                  <div className="text-neutral-500">// Return the world lifecycle definition:</div>
                  <div>return &#123;</div>
                  <div className="pl-4 text-emerald-400">
                    // 1. init: Called when the world is activated (create meshes, particles, lights):
                  </div>
                  <div className="pl-4 text-sky-200">
                    init(group, renderer, scene, THREE) &#123; ... &#125;,
                  </div>
                  <div className="pl-4 text-emerald-400">
                    // 2. update: Called on every frame with real-time smoothed audio inputs:
                  </div>
                  <div className="pl-4 text-sky-200">
                    update(ctx, THREE) &#123; ... &#125;,
                  </div>
                  <div className="pl-4 text-emerald-400">
                    // 3. dispose: Called on world change (clean up geometries, buffers, materials):
                  </div>
                  <div className="pl-4 text-sky-200">
                    dispose() &#123; ... &#125;,
                  </div>
                  <div className="pl-4 text-emerald-400">
                    // 4. getCameraHint: Optional custom default framing preferences:
                  </div>
                  <div className="pl-4 text-sky-200">
                    getCameraHint() &#123; return &#123; fov: 45, distance: 6.5 &#125;; &#125;
                  </div>
                  <div>&#125;;</div>
                </div>
              </div>

              {/* Audio Inputs Specification */}
              <div className="bg-[#10141e] p-4 rounded-xl border border-[#1e2535] space-y-3">
                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                  <h4 className="font-semibold text-white text-sm flex items-center gap-2">
                    <Activity size={15} className="text-indigo-400" />
                    <span>Real-Time Audio Signals Available in `ctx`</span>
                  </h4>
                  <span className="text-[10px] font-mono text-neutral-500">AudioFlow DSP Engine</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#131722] border border-[#222a3d] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sky-300 font-mono font-bold">ctx.bass</span>
                      <span className="text-[9px] font-mono text-neutral-500">0.0 to 1.0</span>
                    </div>
                    <div className="text-[11px] text-neutral-400 leading-tight">
                      Sub-bass energy. Ideal for scale deformation, radial shockwaves, and physics impact.
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#131722] border border-[#222a3d] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-indigo-300 font-mono font-bold">ctx.mid</span>
                      <span className="text-[9px] font-mono text-neutral-500">0.0 to 1.0</span>
                    </div>
                    <div className="text-[11px] text-neutral-400 leading-tight">
                      Vocal & melodic energy. Perfect for rotation velocity, orbital twists, and color morphs.
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#131722] border border-[#222a3d] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-purple-300 font-mono font-bold">ctx.treble</span>
                      <span className="text-[9px] font-mono text-neutral-500">0.0 to 1.0</span>
                    </div>
                    <div className="text-[11px] text-neutral-400 leading-tight">
                      Cymbals, hi-hats, and sparkles. Great for particle opacity, rim lighting, and shimmer.
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#131722] border border-[#222a3d] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-rose-300 font-mono font-bold">ctx.beatPulse</span>
                      <span className="text-[9px] font-mono text-neutral-500">0.0 to 1.0</span>
                    </div>
                    <div className="text-[11px] text-neutral-400 leading-tight">
                      Transient attack spikes. Excellent for camera punches, strobe flashes, and burst explosions.
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#131722] border border-[#222a3d] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-emerald-300 font-mono font-bold">ctx.frequencyData</span>
                      <span className="text-[9px] font-mono text-neutral-500">Float32Array[64]</span>
                    </div>
                    <div className="text-[11px] text-neutral-400 leading-tight">
                      64 normalized FFT bins. Perfect for spectrum bars, terrain elevation, and equalizers.
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#131722] border border-[#222a3d] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-amber-300 font-mono font-bold">ctx.delta & elapsedTime</span>
                      <span className="text-[9px] font-mono text-neutral-500">Seconds</span>
                    </div>
                    <div className="text-[11px] text-neutral-400 leading-tight">
                      Frame timing clock and cumulative timeline seconds for deterministic kinetics.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        {/* Studio Footer Actions */}
        <div className="px-5 py-3 border-t border-[#1e2433] bg-[#0e121a] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {editingWorld && !editingWorld.isBuiltin && (
              <>
                {isConfirmingDelete ? (
                  <div className="flex items-center gap-2 bg-rose-950/40 p-1.5 rounded-lg border border-rose-500/30">
                    <span className="text-xs text-rose-300 font-medium">Permanently delete?</span>
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsConfirmingDelete(false)}
                      className="px-2 py-1 rounded text-neutral-400 hover:text-white text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsConfirmingDelete(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-rose-500/10 text-xs transition cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Delete World</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleDuplicate}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/5 text-xs transition cursor-pointer"
            >
              <Copy size={13} />
              <span>Duplicate</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl text-neutral-400 hover:text-white hover:bg-white/5 text-xs transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSaveAndActivate}
              disabled={!!syntaxError}
              className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold shadow-lg transition cursor-pointer ${
                syntaxError
                  ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed border border-neutral-700'
                  : 'bg-gradient-to-r from-sky-500 via-sky-600 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white shadow-sky-500/25 active:scale-95'
              }`}
            >
              {saveSuccess ? <Check size={14} /> : <Play size={13} className="fill-current" />}
              <span>{editingWorld ? 'Save Changes & Activate' : 'Create & Activate World'}</span>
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
