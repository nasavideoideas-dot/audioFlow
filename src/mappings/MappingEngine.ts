import { AudioFeatures, AudioSignal, MappingRule, MappingTarget } from '../types';

export const DEFAULT_MAPPINGS: MappingRule[] = [
  {
    id: 'rule-bass-deform',
    input: 'bass',
    target: 'deformation',
    sensitivity: 1.2,
    smoothing: 0.7,
    min: 0.2,
    max: 2.2,
    curve: 'exponential',
    invert: false,
  },
  {
    id: 'rule-mid-particle',
    input: 'mid',
    target: 'particleSpeed',
    sensitivity: 1.1,
    smoothing: 0.75,
    min: 0.3,
    max: 2.5,
    curve: 'linear',
    invert: false,
  },
  {
    id: 'rule-treble-glow',
    input: 'treble',
    target: 'glowIntensity',
    sensitivity: 1.2,
    smoothing: 0.65,
    min: 0.1,
    max: 2.0,
    curve: 'smoothstep',
    invert: false,
  },
  {
    id: 'rule-beat-pulse',
    input: 'beat',
    target: 'scalePulse',
    sensitivity: 1.4,
    smoothing: 0.45,
    min: 0.1,
    max: 1.8,
    curve: 'exponential',
    invert: false,
  },
  {
    id: 'rule-energy-camera',
    input: 'energy',
    target: 'cameraMotion',
    sensitivity: 1.0,
    smoothing: 0.75,
    min: 0.2,
    max: 1.8,
    curve: 'linear',
    invert: false,
  },
  {
    id: 'rule-mid-rotation',
    input: 'mid',
    target: 'rotation',
    sensitivity: 0.9,
    smoothing: 0.8,
    min: 0.2,
    max: 1.8,
    curve: 'linear',
    invert: false,
  },
];

export interface EvaluatedTargets {
  deformation: number;
  particleSpeed: number;
  glowIntensity: number;
  cameraMotion: number;
  scalePulse: number;
  rotation: number;
  depth: number;
  colorShift: number;
}

export class MappingEngine {
  private rules: MappingRule[] = [...DEFAULT_MAPPINGS];
  private smoothedValues: Record<MappingTarget, number> = {
    deformation: 0.5,
    particleSpeed: 1.0,
    glowIntensity: 0.5,
    cameraMotion: 0.5,
    scalePulse: 0.0,
    rotation: 0.5,
    depth: 0.5,
    colorShift: 0.0,
  };

  constructor(initialRules?: MappingRule[]) {
    if (initialRules && initialRules.length > 0) {
      this.rules = [...initialRules];
    }
  }

  public setRules(rules: MappingRule[]) {
    this.rules = [...rules];
  }

  public getRules(): MappingRule[] {
    return this.rules;
  }

  public addRule(rule: MappingRule) {
    this.rules.push(rule);
  }

  public updateRule(id: string, updates: Partial<MappingRule>) {
    this.rules = this.rules.map((r) => (r.id === id ? { ...r, ...updates } : r));
  }

  public removeRule(id: string) {
    this.rules = this.rules.filter((r) => r.id !== id);
  }

  public resetDefaults() {
    this.rules = JSON.parse(JSON.stringify(DEFAULT_MAPPINGS));
  }

  public evaluate(features: AudioFeatures): EvaluatedTargets {
    const rawSignals: Record<AudioSignal, number> = {
      bass: features.bassValue,
      mid: features.midValue,
      treble: features.trebleValue,
      energy: features.energyValue,
      beat: features.beatPulse,
      onset: features.onsetValue,
    };

    // Initialize defaults
    const result: EvaluatedTargets = {
      deformation: 0.5,
      particleSpeed: 1.0,
      glowIntensity: 0.5,
      cameraMotion: 0.5,
      scalePulse: 0.0,
      rotation: 0.5,
      depth: 0.5,
      colorShift: 0.0,
    };

    for (const rule of this.rules) {
      const raw = rawSignals[rule.input] ?? 0;
      let val = raw * rule.sensitivity;

      if (rule.invert) {
        val = Math.max(0, 1.0 - val);
      }

      // Apply curve
      if (rule.curve === 'exponential') {
        val = Math.pow(val, 2.0);
      } else if (rule.curve === 'smoothstep') {
        const c = Math.max(0, Math.min(1, val));
        val = c * c * (3 - 2 * c);
      }

      // Map between min and max
      const mapped = rule.min + val * (rule.max - rule.min);

      // Damping / smoothing with snappy attack for audio impacts and musical release
      const userAlpha = Math.max(0.08, Math.min(1.0, 1.0 - rule.smoothing));
      const isTransient = rule.target === 'scalePulse' || rule.input === 'beat' || rule.input === 'onset';
      const attackAlpha = isTransient ? 0.95 : Math.max(0.65, userAlpha * 2.2);
      const prev = this.smoothedValues[rule.target] ?? mapped;
      const alpha = mapped > prev ? attackAlpha : userAlpha;
      const smoothed = prev + (mapped - prev) * alpha;
      this.smoothedValues[rule.target] = smoothed;

      result[rule.target] = smoothed;
    }

    return result;
  }
}
