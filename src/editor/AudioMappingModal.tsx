import React, { useState } from 'react';
import { X, Plus, Trash2, Sliders, ArrowRight, RotateCcw } from 'lucide-react';
import { AudioSignal, MappingRule, MappingTarget } from '../types';
import { DEFAULT_MAPPINGS } from '../mappings/MappingEngine';

interface AudioMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  mappings: MappingRule[];
  onUpdateMappings: (mappings: MappingRule[]) => void;
}

const SIGNALS: { id: AudioSignal; label: string; desc: string; color: string }[] = [
  { id: 'bass', label: 'Bass (20-250 Hz)', desc: 'Sub & kick punch', color: '#38bdf8' },
  { id: 'mid', label: 'Mid (250-2500 Hz)', desc: 'Chords, vocals & synths', color: '#818cf8' },
  { id: 'treble', label: 'Treble (2.5-16 kHz)', desc: 'Hi-hats, shimmer & air', color: '#c084fc' },
  { id: 'energy', label: 'RMS Energy', desc: 'Overall volume weight', color: '#fb923c' },
  { id: 'beat', label: 'Beat Pulse', desc: 'Downbeat transient spike', color: '#f43f5e' },
  { id: 'onset', label: 'Spectral Onset', desc: 'Instantaneous attacks', color: '#34d399' },
];

const TARGETS: { id: MappingTarget; label: string; desc: string }[] = [
  { id: 'deformation', label: 'Geometry Deformation', desc: 'Mesh vertex displacement' },
  { id: 'particleSpeed', label: 'Particle Speed', desc: 'Flow velocity & orbits' },
  { id: 'glowIntensity', label: 'Glow / Bloom Radiance', desc: 'Light radiance & emission' },
  { id: 'cameraMotion', label: 'Camera Orbit & Shake', desc: 'Damping camera reaction' },
  { id: 'scalePulse', label: 'Scale Pulse', desc: 'Instantaneous size impulse' },
  { id: 'rotation', label: 'Spatial Rotation', desc: 'Spin & twist acceleration' },
  { id: 'depth', label: 'Depth Parallax', desc: 'Z-axis extrusion scale' },
  { id: 'colorShift', label: 'Chromatic Shift', desc: 'Color wheel & dispersion' },
];

export const AudioMappingModal: React.FC<AudioMappingModalProps> = ({
  isOpen,
  onClose,
  mappings,
  onUpdateMappings,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (!isOpen) return null;

  const handleUpdateRule = (id: string, updates: Partial<MappingRule>) => {
    onUpdateMappings(
      mappings.map((m) => (m.id === id ? { ...m, ...updates } : m))
    );
  };

  const handleAddRule = () => {
    const newRule: MappingRule = {
      id: 'rule_' + Math.random().toString(36).substring(2, 9),
      input: 'bass',
      target: 'deformation',
      sensitivity: 1.0,
      smoothing: 0.8,
      min: 0.1,
      max: 2.0,
      curve: 'linear',
      invert: false,
    };
    onUpdateMappings([...mappings, newRule]);
  };

  const handleDeleteRule = (id: string) => {
    onUpdateMappings(mappings.filter((m) => m.id !== id));
  };

  const handleResetDefaults = () => {
    onUpdateMappings(JSON.parse(JSON.stringify(DEFAULT_MAPPINGS)));
  };

  return (
    <div
      id="modal-audio-mapping"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none"
    >
      <div className="bg-[#0f1218] border border-[#232936] rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#1f2533] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders size={18} className="text-sky-400" />
            <h2 className="text-sm font-semibold tracking-wide text-white uppercase font-display">
              Audio Routing & Motion Matrix
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs text-neutral-400 hover:text-white px-2 py-1 rounded bg-[#161a23] border border-[#262c3c] cursor-pointer"
            >
              {showAdvanced ? 'Simple View' : 'Advanced Mode'}
            </button>
            <button
              onClick={handleResetDefaults}
              className="text-xs text-neutral-400 hover:text-white flex items-center gap-1 cursor-pointer"
              title="Reset to default routing rules"
            >
              <RotateCcw size={12} />
              Reset
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded text-neutral-400 hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Rules List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          <p className="text-neutral-400 leading-relaxed">
            Configure how frequency spectrum bands, RMS loudness, and beat onset spikes drive 3D scene parameters.
          </p>

          <div className="space-y-3">
            {mappings.map((rule, idx) => {
              const currentSignal = SIGNALS.find((s) => s.id === rule.input);

              return (
                <div
                  key={rule.id}
                  className="bg-[#141721] border border-[#222836] rounded-lg p-3.5 space-y-3 transition-colors hover:border-neutral-600"
                >
                  {/* Primary Routing Row */}
                  <div className="flex items-center gap-3">
                    {/* Audio Input Selector */}
                    <div className="flex-1">
                      <label className="text-[10px] text-neutral-500 uppercase tracking-wider block mb-1">
                        Audio Feature
                      </label>
                      <select
                        value={rule.input}
                        onChange={(e) =>
                          handleUpdateRule(rule.id, { input: e.target.value as AudioSignal })
                        }
                        className="w-full bg-[#1b202c] border border-[#2e3648] text-white px-2.5 py-1.5 rounded outline-none font-medium"
                      >
                        {SIGNALS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="pt-4 text-neutral-500">
                      <ArrowRight size={16} />
                    </div>

                    {/* Scene Target Selector */}
                    <div className="flex-1">
                      <label className="text-[10px] text-neutral-500 uppercase tracking-wider block mb-1">
                        Visual Parameter
                      </label>
                      <select
                        value={rule.target}
                        onChange={(e) =>
                          handleUpdateRule(rule.id, { target: e.target.value as MappingTarget })
                        }
                        className="w-full bg-[#1b202c] border border-[#2e3648] text-white px-2.5 py-1.5 rounded outline-none font-medium"
                      >
                        {TARGETS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Delete Rule */}
                    <div className="pt-4">
                      <button
                        onClick={() => handleDeleteRule(rule.id)}
                        className="p-2 text-neutral-500 hover:text-rose-400 transition-colors cursor-pointer"
                        title="Remove Mapping Rule"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Advanced Controls Row */}
                  {showAdvanced && (
                    <div className="pt-2 border-t border-[#1e2432] grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <div className="flex justify-between text-neutral-400 mb-1 text-[11px]">
                          <span>Sensitivity</span>
                          <span className="font-mono text-white">{rule.sensitivity.toFixed(1)}x</span>
                        </div>
                        <input
                          type="range"
                          min={0.2}
                          max={3.0}
                          step={0.1}
                          value={rule.sensitivity}
                          onChange={(e) =>
                            handleUpdateRule(rule.id, { sensitivity: Number(e.target.value) })
                          }
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex justify-between text-neutral-400 mb-1 text-[11px]">
                          <span>Smoothing</span>
                          <span className="font-mono text-white">{Math.round(rule.smoothing * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0.1}
                          max={0.95}
                          step={0.05}
                          value={rule.smoothing}
                          onChange={(e) =>
                            handleUpdateRule(rule.id, { smoothing: Number(e.target.value) })
                          }
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-neutral-500 uppercase tracking-wider block mb-1">
                          Curve
                        </label>
                        <select
                          value={rule.curve}
                          onChange={(e) =>
                            handleUpdateRule(rule.id, {
                              curve: e.target.value as MappingRule['curve'],
                            })
                          }
                          className="w-full bg-[#1b202c] border border-[#2e3648] text-white px-2 py-1 rounded outline-none"
                        >
                          <option value="linear">Linear</option>
                          <option value="exponential">Exponential</option>
                          <option value="smoothstep">Smoothstep</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2 pt-3">
                        <input
                          type="checkbox"
                          id={`invert-${rule.id}`}
                          checked={rule.invert}
                          onChange={(e) =>
                            handleUpdateRule(rule.id, { invert: e.target.checked })
                          }
                          className="accent-sky-400 cursor-pointer"
                        />
                        <label htmlFor={`invert-${rule.id}`} className="text-neutral-300 text-xs cursor-pointer">
                          Invert Input
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <button
            onClick={handleAddRule}
            className="w-full py-2.5 rounded border border-dashed border-[#2b3345] text-neutral-400 hover:text-white hover:border-neutral-500 transition-colors flex items-center justify-center gap-1.5 cursor-pointer mt-2"
          >
            <Plus size={14} />
            <span>Add Mapping Route</span>
          </button>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3 border-t border-[#1f2533] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-white text-black font-semibold text-xs rounded hover:bg-neutral-200 transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
