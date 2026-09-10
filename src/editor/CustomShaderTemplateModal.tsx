import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
  Sliders,
  Terminal,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Zap,
  Info,
  Play,
  Bookmark,
} from 'lucide-react';
import {
  ShaderTemplateDefinition,
  SHADER_TEMPLATES,
  sanitizeShaderGlsl,
  SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER,
  DEFAULT_CUSTOM_VERTEX_SHADER,
  CRYSTAL_MANDALA_FRAGMENT_SHADER,
  CRYSTAL_MANDALA_VERTEX_SHADER,
  saveCustomShaderTemplate,
  deleteCustomShaderTemplate,
} from '../shaders/shaderTemplates';
import { CustomShaderPreviewViewport } from './CustomShaderPreviewViewport';
import { AudioSensitivities, MotionConfig } from '../types';

interface CustomShaderTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (savedTemplate: ShaderTemplateDefinition) => void;
  onDeleted?: (deletedId: string) => void;
  editingTemplate?: ShaderTemplateDefinition | null;
  currentGlsl?: { vertex?: string; fragment?: string };
  audioSensitivities?: AudioSensitivities;
  motionConfig?: MotionConfig;
}

const AUDIO_FEATURE_TAGS = [
  'Bass: Mesh Expansion',
  'Bass: Surface Waves',
  'Mid: Color Morph',
  'Mid: Flow Velocity',
  'Treble: Radial Rays',
  'Treble: Shimmer Flash',
  'Beat: Core Shockwave',
  'Beat: White-Hot Pulse',
];

const GLSL_SNIPPETS = {
  fbmNoise: `// Simplex / FBM Noise
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`,
  radialRays: `// Audio-Reactive Radial Flare
float _flareAngle = atan(vUv.y - 0.5, vUv.x - 0.5);
float _flareRays = sin(_flareAngle * 16.0 + uTime * uSpeed * 2.0) * 0.5 + 0.5;
col += uAccentColor * _flareRays * uTreble * uAudioReactivity * 0.8;`,
  beatRing: `// Beat Shockwave Ring
float _shockDist = length(vUv - 0.5);
float _shockRing = exp(-abs(_shockDist - uBeat * 0.45) * 18.0);
col += vec3(1.0) * _shockRing * uBeat * 1.5;`,
  polarCoord: `// Polar Coordinate Mapping
vec2 _polarCentered = vUv - 0.5;
float _polarRadius = length(_polarCentered);
float _polarAngle = atan(_polarCentered.y, _polarCentered.x);`,
  tempoSyncPulse: `// Tempo-Synchronized Phase Animation
// uBeatPhase cycles from 0.0 to 1.0 on every musical beat
float _beatWave = sin(uBeatPhase * 6.2831853);
float _tempoFlash = exp(-uBeatPhase * 6.5); // Musical exponential decay
col += uAccentColor * _tempoFlash * (0.6 + uAudioReactivity * 0.5);`,
  vertexRipple: `// Vertex Wave Ripple
float _waveRipple = sin(position.x * 4.0 + uTime * 2.0) * cos(position.y * 4.0 + uTime * 2.0);
vec3 _waveDisplaced = position + normal * _waveRipple * (0.15 + uBass * 0.5 * uAudioReactivity);
gl_Position = projectionMatrix * modelViewMatrix * vec4(_waveDisplaced, 1.0);`,
};

export const CustomShaderTemplateModal: React.FC<CustomShaderTemplateModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  onDeleted,
  editingTemplate,
  currentGlsl,
  audioSensitivities,
  motionConfig,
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

  const [speed, setSpeed] = useState(1.0);
  const [intensity, setIntensity] = useState(1.2);
  const [audioReactivity, setAudioReactivity] = useState(1.4);
  const [complexity, setComplexity] = useState(3.0);
  const [wireframe, setWireframe] = useState(false);

  const [fragmentShader, setFragmentShader] = useState(SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER);
  const [vertexShader, setVertexShader] = useState(DEFAULT_CUSTOM_VERTEX_SHADER);
  const [codeTab, setCodeTab] = useState<'fragment' | 'vertex'>('fragment');
  const [activeNavTab, setActiveNavTab] = useState<'editor' | 'params' | 'reference'>('editor');
  const [formError, setFormError] = useState<string | null>(null);
  const [compileWarning, setCompileWarning] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [copiedUniform, setCopiedUniform] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleInsertUniform = (u: string) => {
    const textarea = textareaRef.current;
    const currentCode = codeTab === 'fragment' ? fragmentShader : vertexShader;
    const setter = codeTab === 'fragment' ? setFragmentShader : setVertexShader;

    if (textarea && (document.activeElement === textarea || textarea.selectionStart !== textarea.selectionEnd)) {
      const start = textarea.selectionStart ?? currentCode.length;
      const end = textarea.selectionEnd ?? currentCode.length;
      const newCode = currentCode.substring(0, start) + u + currentCode.substring(end);
      setter(newCode);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + u.length, start + u.length);
      }, 0);
    } else {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(u);
      }
      setCopiedUniform(u);
      setTimeout(() => setCopiedUniform(null), 1800);
    }
  };

  // Suspend background scene rendering to allocate 100% GPU to shader preview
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

  // Handle Escape and Cmd+S shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, name, fragmentShader, vertexShader, category, tagline, description, audioSignature, geometryType, primaryColor, secondaryColor, accentColor, speed, intensity, audioReactivity, complexity, wireframe, editingTemplate]);

  // Initialize or reset form state when opened or editingTemplate changes
  useEffect(() => {
    if (!isOpen) {
      setIsConfirmingDelete(false);
      return;
    }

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
      setSpeed(editingTemplate.defaultParams.speed ?? 1.0);
      setIntensity(editingTemplate.defaultParams.intensity ?? 1.2);
      setAudioReactivity(editingTemplate.defaultParams.audioReactivity ?? 1.4);
      setComplexity(editingTemplate.defaultParams.complexity ?? 3.0);
      setWireframe(editingTemplate.defaultParams.wireframe ?? false);
      setFragmentShader(sanitizeShaderGlsl(editingTemplate.fragmentShader));
      setVertexShader(sanitizeShaderGlsl(editingTemplate.vertexShader));
    } else if (currentGlsl?.fragment) {
      setName('Custom Audio Shader');
      setCategory('Custom');
      setTagline('Custom audio-reactive GLSL shader.');
      setDescription('Custom GLSL shader imported from viewport editor.');
      setAudioSignature('Audio-reactive displacement & colors');
      setGeometryType('plane');
      setFragmentShader(sanitizeShaderGlsl(currentGlsl.fragment));
      setVertexShader(sanitizeShaderGlsl(currentGlsl.vertex || DEFAULT_CUSTOM_VERTEX_SHADER));
      setPrimaryColor('#06b6d4');
      setSecondaryColor('#8b5cf6');
      setAccentColor('#f43f5e');
      setSpeed(1.0);
      setIntensity(1.2);
      setAudioReactivity(1.4);
      setComplexity(3.0);
      setWireframe(false);
    } else {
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
      setSpeed(1.0);
      setIntensity(1.2);
      setAudioReactivity(1.4);
      setComplexity(3.0);
      setWireframe(false);
      setFragmentShader(SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER);
      setVertexShader(DEFAULT_CUSTOM_VERTEX_SHADER);
    }
    setFormError(null);
    setCompileWarning(null);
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
    setSpeed(1.0);
    setIntensity(1.3);
    setAudioReactivity(1.5);
    setComplexity(4.0);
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
    setSpeed(1.0);
    setIntensity(1.2);
    setAudioReactivity(1.4);
    setComplexity(3.0);
    setFragmentShader(SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER);
    setVertexShader(DEFAULT_CUSTOM_VERTEX_SHADER);
    setFormError(null);
  };

  const handleLoadQuantumVortexPreset = () => {
    const vortex = SHADER_TEMPLATES.find((t) => t.id === 'quantum-vortex');
    if (vortex) {
      setName(vortex.name);
      setCategory(vortex.category);
      setTagline(vortex.tagline);
      setDescription(vortex.description);
      setAudioSignature(vortex.audioSignature);
      setGeometryType(vortex.geometryType || 'plane');
      setPrimaryColor(vortex.defaultParams.primaryColor);
      setSecondaryColor(vortex.defaultParams.secondaryColor);
      setAccentColor(vortex.defaultParams.accentColor);
      setSpeed(vortex.defaultParams.speed);
      setIntensity(vortex.defaultParams.intensity);
      setAudioReactivity(vortex.defaultParams.audioReactivity);
      setComplexity(vortex.defaultParams.complexity);
      setFragmentShader(vortex.fragmentShader);
      setVertexShader(vortex.vertexShader);
      setFormError(null);
    }
  };

  const handleLoadCurrentGlsl = () => {
    if (currentGlsl?.fragment) {
      setFragmentShader(currentGlsl.fragment);
      if (currentGlsl.vertex) {
        setVertexShader(currentGlsl.vertex);
      }
    }
  };

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please give your custom shader template a name.');
      setActiveNavTab('params');
      return;
    }

    if (!fragmentShader.includes('void main()')) {
      setFormError('Fragment shader must contain a "void main()" entry function.');
      setActiveNavTab('editor');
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
        speed,
        intensity,
        audioReactivity,
        complexity,
        wireframe,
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

  // Support Tab key indentation inside GLSL code editor
  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const val = codeTab === 'fragment' ? fragmentShader : vertexShader;
      const setter = codeTab === 'fragment' ? setFragmentShader : setVertexShader;
      const newValue = val.substring(0, start) + '  ' + val.substring(end);
      setter(newValue);
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      }, 0);
    }
  };

  const handleInsertSnippet = (rawSnippet: string) => {
    const currentCode = codeTab === 'fragment' ? fragmentShader : vertexShader;
    const setter = codeTab === 'fragment' ? setFragmentShader : setVertexShader;

    // Check if snippet comment title is already present to prevent duplicate insertions
    const firstLine = rawSnippet.trim().split('\n')[0];
    if (firstLine.startsWith('//') && currentCode.includes(firstLine)) {
      setCompileWarning(`"${firstLine.replace('//', '').trim()}" is already inserted.`);
      setTimeout(() => setCompileWarning(null), 2500);
      return;
    }

    // Adapt color variable: col vs color
    let snippet = rawSnippet;
    if (currentCode.includes('vec3 col') && !currentCode.includes('vec3 color')) {
      snippet = snippet.replace(/\bcolor\s*\+=/g, 'col +=');
    } else if (currentCode.includes('vec3 color') && !currentCode.includes('vec3 col')) {
      snippet = snippet.replace(/\bcol\s*\+=/g, 'color +=');
    }

    // Dynamically rename any variable declared in snippet that already exists in currentCode
    const declaredVarMatches = snippet.matchAll(/\b(float|int|vec2|vec3|vec4)\s+([a-zA-Z0-9_]+)\s*=/g);
    for (const match of declaredVarMatches) {
      const varName = match[2];
      // If variable name is already declared in current code (e.g. float rays = ...)
      const regexVarInCode = new RegExp(`\\b(float|int|vec2|vec3|vec4)\\s+${varName}\\b`);
      if (regexVarInCode.test(currentCode)) {
        const safeVarName = `_snip_${varName}`;
        const replaceRegex = new RegExp(`\\b${varName}\\b`, 'g');
        snippet = snippet.replace(replaceRegex, safeVarName);
      }
    }

    const textarea = textareaRef.current;
    if (
      textarea &&
      (document.activeElement === textarea ||
        (textarea.selectionStart !== null && textarea.selectionStart !== textarea.selectionEnd))
    ) {
      const start = textarea.selectionStart ?? currentCode.length;
      const end = textarea.selectionEnd ?? currentCode.length;
      const newCode = currentCode.substring(0, start) + snippet + currentCode.substring(end);
      setter(newCode);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + snippet.length, start + snippet.length);
      }, 0);
      return;
    }

    // If textarea not actively focused:
    // 1. If snippet is a global function definition (like fbmNoise), insert before void main()
    const isGlobalFunction = /^\s*(float|void|vec2|vec3|vec4|int|bool)\s+[a-zA-Z0-9_]+\s*\([^)]*\)\s*\{/m.test(
      snippet
    );
    if (isGlobalFunction) {
      const mainIdx = currentCode.indexOf('void main');
      if (mainIdx !== -1) {
        const newCode = currentCode.substring(0, mainIdx) + snippet + '\n\n' + currentCode.substring(mainIdx);
        setter(newCode);
        return;
      }
    }

    // 2. In fragment shader, insert right before gl_FragColor =
    const fragColorIdx = currentCode.lastIndexOf('gl_FragColor');
    if (codeTab === 'fragment' && fragColorIdx !== -1) {
      const beforeFragColor = currentCode.substring(0, fragColorIdx);
      const afterFragColor = currentCode.substring(fragColorIdx);
      const indented = snippet.split('\n').join('\n  ');
      const newCode = beforeFragColor + '\n  ' + indented + '\n\n  ' + afterFragColor;
      setter(newCode);
      return;
    }

    // 3. In vertex shader, insert right before gl_Position =
    const posIdx = currentCode.lastIndexOf('gl_Position');
    if (codeTab === 'vertex' && posIdx !== -1) {
      const beforePos = currentCode.substring(0, posIdx);
      const afterPos = currentCode.substring(posIdx);
      const indented = snippet.split('\n').join('\n  ');
      const newCode = beforePos + '\n  ' + indented + '\n\n  ' + afterPos;
      setter(newCode);
      return;
    }

    // 4. Fallback: insert before the matching closing brace of void main()
    const mainMatch = currentCode.match(/void\s+main\s*\([^)]*\)\s*\{/);
    if (mainMatch && mainMatch.index !== undefined) {
      const mainOpenBraceIdx = mainMatch.index + mainMatch[0].length - 1;
      let depth = 0;
      let mainCloseBraceIdx = -1;
      for (let i = mainOpenBraceIdx; i < currentCode.length; i++) {
        if (currentCode[i] === '{') depth++;
        else if (currentCode[i] === '}') {
          depth--;
          if (depth === 0) {
            mainCloseBraceIdx = i;
            break;
          }
        }
      }
      if (mainCloseBraceIdx !== -1) {
        const before = currentCode.substring(0, mainCloseBraceIdx);
        const after = currentCode.substring(mainCloseBraceIdx);
        const indented = snippet.split('\n').join('\n  ');
        const newCode = before + '\n  ' + indented + '\n' + after;
        setter(newCode);
        return;
      }
    }

    // 5. Absolute fallback: before last brace
    const lastBrace = currentCode.lastIndexOf('}');
    if (lastBrace !== -1) {
      const newCode =
        currentCode.substring(0, lastBrace) +
        '\n  ' +
        snippet.split('\n').join('\n  ') +
        '\n' +
        currentCode.substring(lastBrace);
      setter(newCode);
      return;
    }

    setter((prev) => prev + '\n' + snippet);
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

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopyFeedback(label);
    setTimeout(() => setCopyFeedback(null), 2000);
  };

  const lineCount = (codeTab === 'fragment' ? fragmentShader : vertexShader).split('\n').length;

  const availableUniforms = [
    'uTime',
    'uBass',
    'uMid',
    'uTreble',
    'uBeat',
    'uEnergy',
    'uSpeed',
    'uIntensity',
    'uAudioReactivity',
    'uComplexity',
    'uPrimaryColor',
    'uSecondaryColor',
    'uAccentColor',
    'uResolution',
  ];

  const modalContent = (
    <div
      id="custom-shader-template-modal-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 pointer-events-auto select-none"
    >
      <div
        id="custom-shader-template-modal-container"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-7xl h-[94vh] flex flex-col bg-[#0c0f17] border border-[#232938] rounded-2xl shadow-2xl overflow-hidden text-neutral-200 text-xs pointer-events-auto"
      >
        {/* Top Studio Header */}
        <div className="px-5 py-3.5 border-b border-[#1c2230] bg-[#0e121b] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500/20 to-sky-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white tracking-tight">
                  {editingTemplate ? 'Edit Custom Shader Studio' : 'Custom Shader 3D Studio'}
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-500/30 font-medium">
                  Side-by-Side 3D Preview
                </span>
                {editingTemplate && (
                  <span className="text-[10px] text-neutral-400 font-mono hidden md:inline">
                    ID: {editingTemplate.id}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-400">
                Craft audio-reactive GLSL vertex & fragment shaders with real-time 3D viewport simulation.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick Starters Selector */}
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#141824] border border-[#242b3b]">
              <Bookmark size={13} className="text-emerald-400" />
              <span className="text-[11px] text-neutral-400 font-medium">Preset:</span>
              <button
                type="button"
                onClick={handleLoadOrganicBlobPreset}
                className="px-2 py-0.5 rounded text-[11px] text-emerald-300 hover:bg-emerald-500/20 transition cursor-pointer"
              >
                Organic Blob
              </button>
              <span className="text-neutral-600">|</span>
              <button
                type="button"
                onClick={handleLoadCrystalMandalaPreset}
                className="px-2 py-0.5 rounded text-[11px] text-sky-300 hover:bg-sky-500/20 transition cursor-pointer"
              >
                Crystal Mandala
              </button>
              <span className="text-neutral-600">|</span>
              <button
                type="button"
                onClick={handleLoadQuantumVortexPreset}
                className="px-2 py-0.5 rounded text-[11px] text-amber-300 hover:bg-amber-500/20 transition cursor-pointer"
              >
                Quantum Vortex
              </button>
              {currentGlsl?.fragment && (
                <>
                  <span className="text-neutral-600">|</span>
                  <button
                    type="button"
                    onClick={handleLoadCurrentGlsl}
                    className="px-2 py-0.5 rounded text-[11px] text-purple-300 hover:bg-purple-500/20 transition cursor-pointer"
                  >
                    Scene GLSL
                  </button>
                </>
              )}
            </div>

            {/* Save Button in Header */}
            <button
              id="btn-save-custom-shader-header"
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white font-semibold text-xs transition cursor-pointer shadow-lg shadow-emerald-500/25"
            >
              <Check size={14} />
              <span>{editingTemplate ? 'Update Shader' : 'Save & Activate'}</span>
            </button>

            {/* Close Button */}
            <button
              id="btn-close-custom-shader-modal"
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Studio Sub-Navigation Bar */}
        <div className="px-5 py-2 border-b border-[#1c2230] bg-[#0c0f17] flex items-center justify-between shrink-0 select-none">
          <div className="flex items-center gap-1 bg-[#121622] p-1 rounded-xl border border-[#202738]">
            <button
              type="button"
              onClick={() => setActiveNavTab('editor')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center gap-1.5 text-xs ${
                activeNavTab === 'editor'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Terminal size={13} />
              <span>GLSL Editor & 3D Viewport</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveNavTab('params')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center gap-1.5 text-xs ${
                activeNavTab === 'params'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Sliders size={13} />
              <span>Colors, Geometry & Dynamics</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveNavTab('reference')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer flex items-center gap-1.5 text-xs ${
                activeNavTab === 'reference'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shadow-sm'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <HelpCircle size={13} />
              <span>GLSL Uniforms & Snippets</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {compileWarning ? (
              <div className="flex items-center gap-1.5 text-amber-400 text-[11px] font-mono bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-500/30">
                <AlertTriangle size={13} className="shrink-0" />
                <span className="truncate max-w-[280px] sm:max-w-md">{compileWarning}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-emerald-400 text-[11px] font-mono bg-emerald-950/40 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                <CheckCircle2 size={13} />
                <span>GLSL Compiled (60 FPS Ready)</span>
              </div>
            )}
          </div>
        </div>

        {/* Global Error Banner if any */}
        {formError && (
          <div className="mx-4 mt-3 p-3 rounded-xl bg-rose-950/70 border border-rose-500/40 text-rose-300 text-xs font-medium flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle size={14} className="text-rose-400" />
              <span>{formError}</span>
            </div>
            <button
              type="button"
              onClick={() => setFormError(null)}
              className="text-rose-400 hover:text-rose-200 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden flex flex-col p-4 bg-[#0a0c12]">
          {/* PERSISTENT SIDE-BY-SIDE GRID: Left = Editor or Params, Right = 3D Viewport */}
          <div
            className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 h-full overflow-hidden"
            style={{ display: activeNavTab === 'reference' ? 'none' : 'grid' }}
          >
            {/* Left Column (Editor or Identity/Params) */}
            <div
              className={`${
                activeNavTab === 'editor' ? 'lg:col-span-7' : 'lg:col-span-6'
              } flex flex-col h-full overflow-hidden`}
            >
              {/* TAB 1: CODE EDITOR */}
              <div
                className="flex-1 flex flex-col h-full bg-[#080a10] border border-[#1b212f] rounded-xl overflow-hidden shadow-inner"
                style={{ display: activeNavTab === 'editor' ? 'flex' : 'none' }}
              >
                {/* Editor Header Toolbar */}
                <div className="px-3.5 py-2 bg-[#0e121a] border-b border-[#1c2230] flex items-center justify-between text-xs text-neutral-400 select-none">
                  <div className="flex items-center gap-2">
                    {/* Switcher for Fragment / Vertex */}
                    <div className="flex p-0.5 rounded-lg bg-black/60 border border-white/10 text-xs">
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

                    <span className="text-[11px] text-neutral-500 font-mono hidden sm:inline">
                      {lineCount} lines • WebGL 1.0/2.0
                    </span>
                  </div>

                  {/* Snippets Injection */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-neutral-500 font-mono hidden md:inline">
                      +Snippet:
                    </span>
                    {codeTab === 'fragment' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleInsertSnippet(GLSL_SNIPPETS.radialRays)}
                          className="px-2 py-1 rounded bg-[#141926] hover:bg-[#1f2638] text-[10px] font-mono text-cyan-300 border border-white/10 transition cursor-pointer"
                          title="Insert audio radial flare rays"
                        >
                          Rays
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInsertSnippet(GLSL_SNIPPETS.beatRing)}
                          className="px-2 py-1 rounded bg-[#141926] hover:bg-[#1f2638] text-[10px] font-mono text-amber-300 border border-white/10 transition cursor-pointer"
                          title="Insert beat shockwave ring"
                        >
                          Shockwave
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInsertSnippet(GLSL_SNIPPETS.fbmNoise)}
                          className="px-2 py-1 rounded bg-[#141926] hover:bg-[#1f2638] text-[10px] font-mono text-purple-300 border border-white/10 transition cursor-pointer"
                          title="Insert FBM simplex noise helper"
                        >
                          FBM
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleInsertSnippet(GLSL_SNIPPETS.vertexRipple)}
                        className="px-2 py-1 rounded bg-[#141926] hover:bg-[#1f2638] text-[10px] font-mono text-sky-300 border border-white/10 transition cursor-pointer"
                        title="Insert vertex audio wave ripple"
                      >
                        Wave Ripple
                      </button>
                    )}
                  </div>
                </div>

                {/* Available Uniforms Quick Pill Bar */}
                <div className="px-3 py-1.5 bg-[#090b10] border-b border-[#161a26] flex items-center gap-1.5 overflow-x-auto text-[10px] font-mono text-neutral-400 select-none">
                  <span className="text-neutral-500 shrink-0 font-sans">Uniforms:</span>
                  {availableUniforms.map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => handleInsertUniform(u)}
                      className="px-1.5 py-0.5 rounded bg-[#131622] hover:bg-emerald-500/20 hover:text-emerald-300 text-neutral-300 border border-white/5 transition cursor-pointer shrink-0"
                      title={`Click to copy or insert ${u} at cursor`}
                    >
                      {copiedUniform === u ? `✓ ${u}` : u}
                    </button>
                  ))}
                  {copiedUniform && (
                    <span className="ml-1 text-[10px] text-emerald-400 font-sans shrink-0 animate-pulse">
                      Copied {copiedUniform}!
                    </span>
                  )}
                </div>

                {/* Textarea Code Editor with Tab Support */}
                <div className="flex-1 relative overflow-hidden bg-[#07090f]">
                  <textarea
                    ref={textareaRef}
                    value={codeTab === 'fragment' ? fragmentShader : vertexShader}
                    onChange={(e) => {
                      if (codeTab === 'fragment') {
                        setFragmentShader(e.target.value);
                      } else {
                        setVertexShader(e.target.value);
                      }
                    }}
                    onKeyDown={handleEditorKeyDown}
                    spellCheck={false}
                    className="w-full h-full p-4 bg-transparent font-mono text-xs text-neutral-200 leading-relaxed focus:outline-none resize-none selection:bg-emerald-500/30"
                    placeholder={
                      codeTab === 'fragment'
                        ? 'uniform float uTime;\nvoid main() {\n  gl_FragColor = vec4(1.0);\n}'
                        : 'void main() {\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}'
                    }
                  />
                </div>
              </div>

              {/* TAB 2: METADATA & DYNAMICS */}
              <div
                className="flex-1 flex flex-col h-full bg-[#0d101a] border border-[#1e2436] rounded-xl overflow-y-auto p-5 space-y-4 shadow-inner"
                style={{ display: activeNavTab === 'params' ? 'flex' : 'none' }}
              >
                <div>
                  <h3 className="text-xs font-semibold text-white uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-emerald-400" />
                    <span>Shader Template Metadata</span>
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    Configure identity, search categorization, and default runtime dynamic parameters.
                  </p>
                </div>

                {/* Name & Category */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                      Template Name *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Organic Audio Blob"
                      className="w-full px-3 py-2 rounded-lg bg-[#141826] border border-[#232a3d] text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-emerald-400 transition"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                      Category
                    </label>
                    <input
                      type="text"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="Custom, Sacred Geometry, etc."
                      className="w-full px-3 py-2 rounded-lg bg-[#141826] border border-[#232a3d] text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-emerald-400 transition"
                    />
                  </div>
                </div>

                {/* Tagline & Audio Reactivity Signature */}
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                      Tagline / Short Hook
                    </label>
                    <input
                      type="text"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      placeholder="FBM simplex liquid blob with audio-reactive lobes"
                      className="w-full px-3 py-2 rounded-lg bg-[#141826] border border-[#232a3d] text-white text-xs placeholder-neutral-500 focus:outline-none focus:border-emerald-400 transition"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-medium text-neutral-300">
                        Audio Reactivity Signature
                      </label>
                      <span className="text-[10px] text-neutral-500">Click tags to append</span>
                    </div>
                    <input
                      type="text"
                      value={audioSignature}
                      onChange={(e) => setAudioSignature(e.target.value)}
                      placeholder="Bass: Blob Expansion • Treble: Ray Flare"
                      className="w-full px-3 py-2 rounded-lg bg-[#141826] border border-[#232a3d] text-emerald-200 font-mono text-xs placeholder-neutral-500 focus:outline-none focus:border-emerald-400 transition mb-2"
                    />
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
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40 shadow-sm'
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

                {/* Color Triad Controls */}
                <div className="p-3.5 rounded-xl bg-black/40 border border-[#212738] space-y-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                      <Palette size={14} className="text-emerald-400" />
                      Default Color Triad
                    </span>
                    <span className="text-[10px] text-neutral-500 font-mono">
                      Mapped to uPrimaryColor, uSecondaryColor, uAccentColor
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="flex items-center gap-2 bg-[#141824] p-2 rounded-lg border border-white/10">
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent shrink-0"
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
                        className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent shrink-0"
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
                        className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent shrink-0"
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

                {/* Dynamic Parameter Sliders */}
                <div className="p-3.5 rounded-xl bg-black/40 border border-[#212738] space-y-3">
                  <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
                    <Sliders size={14} className="text-sky-400" />
                    Default Motion & Reactivity Defaults
                  </span>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-neutral-400">Speed Multiplier (uSpeed)</span>
                        <span className="font-mono text-sky-300">{speed.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="3.0"
                        step="0.1"
                        value={speed}
                        onChange={(e) => setSpeed(parseFloat(e.target.value))}
                        className="w-full accent-sky-400 h-1.5 bg-neutral-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-neutral-400">Visual Intensity (uIntensity)</span>
                        <span className="font-mono text-sky-300">{intensity.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.2"
                        max="3.0"
                        step="0.1"
                        value={intensity}
                        onChange={(e) => setIntensity(parseFloat(e.target.value))}
                        className="w-full accent-sky-400 h-1.5 bg-neutral-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-neutral-400">Audio Reactivity (uAudioReactivity)</span>
                        <span className="font-mono text-emerald-300">{audioReactivity.toFixed(1)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.0"
                        max="3.0"
                        step="0.1"
                        value={audioReactivity}
                        onChange={(e) => setAudioReactivity(parseFloat(e.target.value))}
                        className="w-full accent-emerald-400 h-1.5 bg-neutral-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-neutral-400">Complexity (uComplexity)</span>
                        <span className="font-mono text-purple-300">{complexity.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min="1.0"
                        max="6.0"
                        step="0.5"
                        value={complexity}
                        onChange={(e) => setComplexity(parseFloat(e.target.value))}
                        className="w-full accent-purple-400 h-1.5 bg-neutral-800 rounded-lg cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: PERSISTENT Live 3D Shader Viewport */}
            <div
              className={`${
                activeNavTab === 'editor' ? 'lg:col-span-5' : 'lg:col-span-6'
              } flex flex-col h-full overflow-hidden bg-[#080a10] border border-[#1b212f] rounded-xl p-2 gap-2`}
            >
              {/* Top Viewport Header */}
              <div className="px-2 pt-1 flex items-center justify-between text-xs text-neutral-400 shrink-0 select-none">
                <div className="flex items-center gap-1.5">
                  <Box size={14} className="text-sky-400" />
                  <span className="font-semibold text-white">Live 3D Viewport</span>
                  <span className="text-[10px] text-neutral-500 font-mono">
                    (Orbit: Drag • Zoom: Wheel)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-950/80 text-sky-300 border border-sky-500/30">
                    Real-time Hot Reload
                  </span>
                </div>
              </div>

              {/* The Live 3D WebGL Shader Viewport Component */}
              <div className="flex-1 w-full h-full relative overflow-hidden rounded-lg">
                <CustomShaderPreviewViewport
                  fragmentShader={fragmentShader}
                  vertexShader={vertexShader}
                  geometryType={geometryType}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  accentColor={accentColor}
                  speed={speed}
                  intensity={intensity}
                  audioReactivity={audioReactivity}
                  complexity={complexity}
                  wireframe={wireframe}
                  onGeometryChange={(geom) => setGeometryType(geom)}
                  onCompileStatusChange={(err) => setCompileWarning(err)}
                  audioSensitivities={audioSensitivities}
                  motionConfig={motionConfig}
                />
              </div>
            </div>
          </div>

          {/* TAB 3: API REFERENCE & GLSL SNIPPETS */}
          <div
            className="flex-1 overflow-y-auto bg-[#0a0d14] border border-[#1a202e] rounded-xl p-6 space-y-6"
            style={{ display: activeNavTab === 'reference' ? 'block' : 'none' }}
          >
            <div>
              <h3 className="text-sm font-bold text-white mb-1 flex items-center gap-2">
                <Code2 size={16} className="text-emerald-400" />
                <span>AUDIOFLOW Custom Shader Reference</span>
              </h3>
              <p className="text-xs text-neutral-400">
                All shaders receive standard Three.js uniforms plus live audio and motion features.
              </p>
            </div>

            {/* Uniforms Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-[#0e121c] border border-white/5 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-cyan-300 font-semibold text-xs">uniform float uTime;</span>
                  <span className="text-[10px] text-neutral-500">Seconds</span>
                </div>
                <p className="text-[11px] text-neutral-400">Continuous elapsed time scaled by speed settings.</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-white/5 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-cyan-300 font-semibold text-xs">uniform float uBass;</span>
                  <span className="text-[10px] text-neutral-500">0.0 → 1.0</span>
                </div>
                <p className="text-[11px] text-neutral-400">Low-frequency energy (20-250 Hz). Ideal for blob expansion.</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-white/5 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-purple-300 font-semibold text-xs">uniform float uMid;</span>
                  <span className="text-[10px] text-neutral-500">0.0 → 1.0</span>
                </div>
                <p className="text-[11px] text-neutral-400">Vocal and instrument range (250-4000 Hz). Great for color blending.</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-white/5 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-rose-300 font-semibold text-xs">uniform float uTreble;</span>
                  <span className="text-[10px] text-neutral-500">0.0 → 1.0</span>
                </div>
                <p className="text-[11px] text-neutral-400">High frequencies (4000-20000 Hz). Perfect for sparkles and flares.</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-white/5 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-amber-300 font-semibold text-xs">uniform float uBeat;</span>
                  <span className="text-[10px] text-neutral-500">0.0 → 1.0</span>
                </div>
                <p className="text-[11px] text-neutral-400">Sharp beat kick pulse. Peaks at 1.0 upon transient hits.</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-white/5 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-emerald-300 font-semibold text-xs">uniform vec3 uPrimaryColor;</span>
                  <span className="text-[10px] text-neutral-500">RGB</span>
                </div>
                <p className="text-[11px] text-neutral-400">Primary palette triad color configured in settings.</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-emerald-500/20 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-emerald-400 font-semibold text-xs">uniform float uBeatPhase;</span>
                  <span className="text-[10px] text-emerald-400 font-semibold">0.0 → 1.0</span>
                </div>
                <p className="text-[11px] text-neutral-400">Exact sawtooth phase per quarter-note beat. Resets seamlessly on each musical beat.</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-emerald-500/20 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-emerald-400 font-semibold text-xs">uniform float uBarPhase;</span>
                  <span className="text-[10px] text-emerald-400 font-semibold">0.0 → 1.0</span>
                </div>
                <p className="text-[11px] text-neutral-400">Continuous 4-beat bar/measure phase. Ideal for rhythmic sweeps and bar transitions.</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-emerald-500/20 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-emerald-400 font-semibold text-xs">uniform float uTempo;</span>
                  <span className="text-[10px] text-neutral-500">BPM</span>
                </div>
                <p className="text-[11px] text-neutral-400">Track tempo in beats-per-minute (e.g., 128.0) detected by the audio analyzer.</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-emerald-500/20 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-emerald-400 font-semibold text-xs">uniform float uTempoTime;</span>
                  <span className="text-[10px] text-neutral-500">Beats</span>
                </div>
                <p className="text-[11px] text-neutral-400">Continuous musical time (advances by 1.0 beat per interval, scales naturally with tempo).</p>
              </div>

              <div className="p-3 rounded-lg bg-[#0e121c] border border-emerald-500/20 space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-emerald-400 font-semibold text-xs">uniform float uBeatPulse;</span>
                  <span className="text-[10px] text-neutral-500">0.0 → 1.0</span>
                </div>
                <p className="text-[11px] text-neutral-400">Musical exponential decay pulse locked to the tempo grid, immune to audio noise.</p>
              </div>
            </div>

            {/* Copyable Snippets Cards */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-white uppercase tracking-wider">
                Copyable GLSL Snippets
              </h4>

              <div className="space-y-3">
                {Object.entries(GLSL_SNIPPETS).map(([key, codeSnippet]) => (
                  <div key={key} className="p-3 rounded-xl bg-[#0e121b] border border-[#1f2638] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-semibold text-sky-300 capitalize">
                        {key.replace(/([A-Z])/g, ' $1')}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(codeSnippet, key)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-neutral-300 text-[11px] font-mono transition cursor-pointer"
                      >
                        <Copy size={12} />
                        <span>{copyFeedback === key ? 'Copied!' : 'Copy Snippet'}</span>
                      </button>
                    </div>
                    <pre className="p-2.5 rounded-lg bg-[#07090f] text-[11px] font-mono text-neutral-300 overflow-x-auto border border-white/5">
                      {codeSnippet}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Studio Footer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-[#1c2230] bg-[#0e121b] shrink-0 select-none">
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
                onClick={onClose}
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
            <span className="text-[11px] text-neutral-500 font-mono hidden sm:inline">
              Ctrl+S / ⌘S to Save
            </span>
            <button
              id="btn-save-custom-shader-footer"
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
