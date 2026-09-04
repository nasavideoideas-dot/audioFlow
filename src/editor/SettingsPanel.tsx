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
} from 'lucide-react';
import {
  AudioSensitivities,
  EffectsConfig,
  ExportConfig,
  MotionConfig,
  SceneConfig,
  TextOverlayConfig,
  WorldId,
} from '../types';
import { VISUAL_WORLDS } from '../scenes/sceneRegistry';

type TabKey = 'scene' | 'audio' | 'motion' | 'effects' | 'text' | 'export';

interface SettingsPanelProps {
  sceneConfig: SceneConfig;
  audioSensitivities: AudioSensitivities;
  motionConfig: MotionConfig;
  effectsConfig: EffectsConfig;
  textConfig: TextOverlayConfig;
  exportConfig: ExportConfig;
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
              <label className="text-neutral-400 font-medium block mb-1.5 flex items-center gap-1.5">
                <Layers size={13} className="text-sky-400" />
                Visual World
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {VISUAL_WORLDS.map((w) => (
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
          </div>
        )}

        {/* ================= AUDIO TAB ================= */}
        {activeTab === 'audio' && (
          <div className="space-y-4">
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
        {activeTab === 'export' && (
          <div className="space-y-4">
            <div className="bg-[#12151c] p-3 rounded border border-[#1e232d] space-y-3.5">
              <div>
                <label className="text-neutral-400 block mb-1.5">Aspect Ratio</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['16:9', '9:16', '1:1'] as const).map((ar) => (
                    <button
                      key={ar}
                      onClick={() => onUpdateExport({ aspectRatio: ar })}
                      className={`py-2 rounded border text-center font-medium transition cursor-pointer ${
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
                <label className="text-neutral-400 block mb-1.5">Render Resolution</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['1080p', '1440p', '4K'] as const).map((res) => (
                    <button
                      key={res}
                      onClick={() => onUpdateExport({ resolution: res })}
                      className={`py-2 rounded border text-center font-medium transition cursor-pointer ${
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
                      className={`py-2 rounded border text-center font-medium transition cursor-pointer ${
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
                      className={`py-2 rounded border text-center font-medium uppercase transition cursor-pointer ${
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

              <button
                id="btn-settings-start-export"
                onClick={onTriggerExport}
                className="w-full py-2.5 rounded bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-semibold text-xs shadow hover:opacity-95 active:scale-95 transition cursor-pointer flex items-center justify-center gap-2 mt-2"
              >
                <Download size={14} />
                <span>Configure & Render Video</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
