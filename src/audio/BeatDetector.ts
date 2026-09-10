/**
 * Advanced Beat Detection and Tempo Synchronization Utility.
 *
 * Provides real-time and offline musical tempo (BPM) detection, Phase-Locked Loop (PLL)
 * phase tracking, and tempo-synchronized animation clocks for shaders and visual scenes.
 *
 * Instead of relying purely on noisy, erratic raw audio amplitude, shaders can sync
 * to precise tempo parameters:
 * - `bpm`: Track tempo in Beats Per Minute (e.g., 128.0)
 * - `beatPhase`: 0.0 -> 1.0 sawtooth phase ramp across each quarter-note beat
 * - `barPhase`: 0.0 -> 1.0 sawtooth phase ramp across each 4-beat bar / measure
 * - `tempoTime`: Continuous tempo-quantized time (advances in exact musical beats)
 * - `tempoPulse`: Pristine exponential decay envelope locked to the tempo grid
 * - `beatPulse`: Tempo-synchronized pulse reinforced by dynamic onset impacts
 * - `isDownbeat`: Boolean flag true on the 1st beat of each 4-beat measure
 */

export interface BeatState {
  bpm: number;
  beatPhase: number;      // 0..1 phase within the current beat
  barPhase: number;       // 0..1 phase within the 4-beat bar
  tempoTime: number;      // continuous time progressing with tempo (beats * (60 / bpm))
  tempoPulse: number;     // 0..1 exponential decay envelope synchronized to tempo
  beatPulse: number;      // 0..1 tempo-synced pulse amplified by onset transient
  isDownbeat: boolean;    // true on the first beat of a 4-beat bar
  beatConfidence: number; // 0..1 confidence in tempo lock
  beatCount: number;      // integer beat counter
  barCount: number;       // integer bar counter
}

export interface BeatDetectorConfig {
  minBpm?: number;
  maxBpm?: number;
  defaultBpm?: number;
  timeSignature?: number; // default 4 (4/4 time)
}

export class BeatDetector {
  private minBpm: number;
  private maxBpm: number;
  private defaultBpm: number;
  private timeSignature: number;

  // Tracked tempo state
  private currentBpm: number;
  private confidence = 0.5;
  private isBpmLocked = false;
  private manualBpmHint: number | null = null;

  // Phase tracking
  private phaseAccumulator = 0;
  private phaseOffset = 0;
  private tempoTime = 0;
  private beatCount = 0;
  private barCount = 0;
  private lastBeatPhase = 0;
  private isDownbeat = false;
  private tempoPulse = 0;
  private beatPulse = 0;

  // Transient / Onset detection state
  private recentOnsets: number[] = []; // timestamps in seconds
  private lastOnsetTime = -1;
  private minOnsetDistance = 0.14; // ~140ms minimum distance between onsets (up to ~420 BPM)
  private energyHistory: number[] = [];
  private historySize = 45; // ~0.75 seconds of history at 60fps

  // Inter-onset interval (IOI) histogram bins for BPM estimation (60 - 180 BPM)
  private bpmHistogram: Float32Array;
  private histogramBpmStart = 60;
  private histogramBpmEnd = 180;

  constructor(config?: BeatDetectorConfig) {
    this.minBpm = config?.minBpm ?? 65;
    this.maxBpm = config?.maxBpm ?? 180;
    this.defaultBpm = config?.defaultBpm ?? 120;
    this.timeSignature = config?.timeSignature ?? 4;
    this.currentBpm = this.defaultBpm;

    const binCount = this.histogramBpmEnd - this.histogramBpmStart + 1;
    this.bpmHistogram = new Float32Array(binCount);
  }

  /**
   * Set an explicit or detected BPM hint (e.g. from track metadata).
   */
  public setBpmHint(bpm: number, lock = false): void {
    if (bpm > 40 && bpm < 240) {
      this.currentBpm = bpm;
      this.manualBpmHint = bpm;
      this.confidence = lock ? 1.0 : 0.85;
      this.isBpmLocked = lock;
    }
  }

  /**
   * Clears any manual BPM lock to allow free dynamic tracking.
   */
  public unlockBpm(): void {
    this.manualBpmHint = null;
    this.isBpmLocked = false;
  }

  /**
   * Reset the detector state (e.g., on track change or seek).
   */
  public reset(keepBpm = false): void {
    this.phaseAccumulator = 0;
    this.phaseOffset = 0;
    this.tempoTime = 0;
    this.beatCount = 0;
    this.barCount = 0;
    this.lastBeatPhase = 0;
    this.isDownbeat = false;
    this.tempoPulse = 0;
    this.beatPulse = 0;
    this.recentOnsets = [];
    this.energyHistory = [];
    this.lastOnsetTime = -1;
    this.bpmHistogram.fill(0);

    if (!keepBpm && !this.manualBpmHint) {
      this.currentBpm = this.defaultBpm;
      this.confidence = 0.5;
    }
  }

  /**
   * Per-frame analysis tick.
   *
   * @param currentTime Current audio position in seconds
   * @param delta Frame delta time in seconds
   * @param isPlaying Whether audio is actively playing
   * @param rawBass Normalized bass band energy (0..1+)
   * @param spectralFlux Spectral flux / onset value (0..1+)
   * @param sensitivity User beat sensitivity multiplier (0.5..2.0)
   */
  public update(
    currentTime: number,
    delta: number,
    isPlaying: boolean,
    rawBass: number,
    spectralFlux: number,
    sensitivity = 1.0
  ): BeatState {
    const validDelta = Number.isFinite(delta) && delta > 0 && delta < 0.25 ? delta : 0.016;

    if (!isPlaying) {
      // Decay pulses smoothly when paused
      this.tempoPulse *= 0.88;
      this.beatPulse *= 0.85;
      return {
        bpm: this.currentBpm,
        beatPhase: this.lastBeatPhase,
        barPhase: (this.lastBeatPhase + (this.beatCount % this.timeSignature)) / this.timeSignature,
        tempoTime: this.tempoTime,
        tempoPulse: this.tempoPulse,
        beatPulse: this.beatPulse,
        isDownbeat: false,
        beatConfidence: this.confidence,
        beatCount: this.beatCount,
        barCount: this.barCount,
      };
    }

    // 1. Dynamic Onset Detection Function (ODF)
    const instantOnsetEnergy = (rawBass * 0.75 + spectralFlux * 3.5) * sensitivity;
    this.energyHistory.push(instantOnsetEnergy);
    if (this.energyHistory.length > this.historySize) {
      this.energyHistory.shift();
    }

    // Moving window average and standard deviation
    let sum = 0;
    for (let i = 0; i < this.energyHistory.length; i++) {
      sum += this.energyHistory[i];
    }
    const avgEnergy = sum / Math.max(1, this.energyHistory.length);

    let varSum = 0;
    for (let i = 0; i < this.energyHistory.length; i++) {
      const diff = this.energyHistory[i] - avgEnergy;
      varSum += diff * diff;
    }
    const stdDev = Math.sqrt(varSum / Math.max(1, this.energyHistory.length));
    const dynamicThreshold = avgEnergy * 1.25 + stdDev * 0.45 + 0.08;

    let hasOnset = false;
    const timeSinceLastOnset = currentTime - this.lastOnsetTime;

    if (
      instantOnsetEnergy > dynamicThreshold &&
      (this.lastOnsetTime < 0 || timeSinceLastOnset >= this.minOnsetDistance)
    ) {
      hasOnset = true;
      this.lastOnsetTime = currentTime;
      this.recordOnset(currentTime);
    }

    // 2. Tempo (BPM) Refinement from Onset Intervals
    if (!this.isBpmLocked) {
      this.updateTempoFromOnsets();
    }

    // 3. Phase-Locked Loop (PLL) & Beat Synchronization
    const beatPeriod = 60 / Math.max(40, this.currentBpm);
    const barPeriod = beatPeriod * this.timeSignature;

    // Advance continuous tempo time
    this.tempoTime += validDelta * (this.currentBpm / 60);

    // Continuous beat phase (0.0 to 1.0)
    let rawBeatPhase = ((currentTime + this.phaseOffset) % beatPeriod) / beatPeriod;
    if (rawBeatPhase < 0) rawBeatPhase += 1.0;

    // Phase adjustment upon detected onset
    if (hasOnset) {
      // Distance to nearest beat grid point
      let phaseErr = rawBeatPhase;
      if (phaseErr > 0.5) phaseErr -= 1.0; // [-0.5, 0.5]

      // Nudge phase offset smoothly towards onset alignment (PLL loop filter)
      const correctionWeight = Math.min(0.25, 0.12 * this.confidence);
      this.phaseOffset -= phaseErr * beatPeriod * correctionWeight;

      // Re-evaluate beat phase with new offset
      rawBeatPhase = ((currentTime + this.phaseOffset) % beatPeriod) / beatPeriod;
      if (rawBeatPhase < 0) rawBeatPhase += 1.0;
    }

    // Detect beat crossings (sawtooth phase reset)
    const wrapped = rawBeatPhase < this.lastBeatPhase && (this.lastBeatPhase - rawBeatPhase > 0.5);
    if (wrapped) {
      this.beatCount++;
      if (this.beatCount % this.timeSignature === 0) {
        this.barCount++;
        this.isDownbeat = true;
      } else {
        this.isDownbeat = false;
      }
    } else {
      this.isDownbeat = false;
    }
    this.lastBeatPhase = rawBeatPhase;

    // Bar phase (0.0 to 1.0 across the 4-beat measure)
    let rawBarPhase = ((currentTime + this.phaseOffset) % barPeriod) / barPeriod;
    if (rawBarPhase < 0) rawBarPhase += 1.0;

    // 4. Tempo-Synchronized Pulse Envelope
    // Sharp attack at beat boundary (phase ~ 0.0), smooth musical decay
    // y = exp(-phase * 6.0)
    const baseTempoEnvelope = Math.exp(-rawBeatPhase * 6.5);
    this.tempoPulse = Math.max(this.tempoPulse * 0.88, baseTempoEnvelope);

    // Beat pulse: Combines tempo envelope with actual onset spike for maximum musical impact
    if (hasOnset) {
      const onsetStrength = Math.min(1.0, (instantOnsetEnergy / Math.max(0.1, dynamicThreshold)) * 0.7);
      this.beatPulse = Math.min(2.0, Math.max(this.beatPulse, this.tempoPulse * 0.75 + onsetStrength * 0.75));
    } else {
      this.beatPulse = Math.max(this.tempoPulse * 0.7, this.beatPulse * 0.88);
    }

    return {
      bpm: Math.round(this.currentBpm * 10) / 10,
      beatPhase: rawBeatPhase,
      barPhase: rawBarPhase,
      tempoTime: this.tempoTime,
      tempoPulse: Math.min(1.0, Math.max(0, this.tempoPulse)),
      beatPulse: Math.min(2.5, Math.max(0, this.beatPulse)),
      isDownbeat: this.isDownbeat,
      beatConfidence: this.confidence,
      beatCount: this.beatCount,
      barCount: this.barCount,
    };
  }

  /**
   * Record a valid onset timestamp.
   */
  private recordOnset(time: number): void {
    this.recentOnsets.push(time);
    if (this.recentOnsets.length > 24) {
      this.recentOnsets.shift();
    }
  }

  /**
   * Analyzes inter-onset intervals (IOIs) to estimate track tempo.
   */
  private updateTempoFromOnsets(): void {
    const onsets = this.recentOnsets;
    if (onsets.length < 6) return;

    // Decay existing histogram slightly for temporal adaptivity
    for (let i = 0; i < this.bpmHistogram.length; i++) {
      this.bpmHistogram[i] *= 0.985;
    }

    // Compute intervals between recent onsets
    const len = onsets.length;
    for (let i = len - 1; i >= Math.max(0, len - 8); i--) {
      for (let j = i - 1; j >= Math.max(0, i - 4); j--) {
        const deltaSec = onsets[i] - onsets[j];
        if (deltaSec < 0.25 || deltaSec > 2.5) continue;

        // Convert interval to raw BPM
        let candidateBpm = 60 / deltaSec;

        // Octave folding to fit into target range [65 .. 180]
        while (candidateBpm < this.minBpm) candidateBpm *= 2;
        while (candidateBpm > this.maxBpm) candidateBpm /= 2;

        if (candidateBpm >= this.histogramBpmStart && candidateBpm <= this.histogramBpmEnd) {
          const binIndex = Math.round(candidateBpm) - this.histogramBpmStart;
          // Apply Gaussian spread to neighboring bins
          this.bpmHistogram[binIndex] += 1.0;
          if (binIndex > 0) this.bpmHistogram[binIndex - 1] += 0.5;
          if (binIndex < this.bpmHistogram.length - 1) this.bpmHistogram[binIndex + 1] += 0.5;
        }
      }
    }

    // Find the peak BPM in the histogram
    let maxWeight = 0;
    let peakBpm = this.currentBpm;
    for (let b = 0; b < this.bpmHistogram.length; b++) {
      if (this.bpmHistogram[b] > maxWeight) {
        maxWeight = this.bpmHistogram[b];
        peakBpm = b + this.histogramBpmStart;
      }
    }

    // If the peak has sufficient evidence, smooth toward it
    if (maxWeight > 4.0) {
      const smoothingAlpha = 0.04;
      this.currentBpm += (peakBpm - this.currentBpm) * smoothingAlpha;
      this.confidence = Math.min(1.0, this.confidence + 0.02);
    } else {
      this.confidence = Math.max(0.3, this.confidence - 0.005);
    }
  }

  /**
   * Static utility for deterministic offline BPM detection from an AudioBuffer.
   */
  public static detectBpmFromBuffer(buffer: AudioBuffer): number {
    const channelData = buffer.getChannelData(0);
    const sampleRate = buffer.sampleRate;
    const totalSamples = channelData.length;

    // Downsample to ~200 Hz frame rate for efficient envelope analysis
    const step = Math.floor(sampleRate / 200);
    const frameCount = Math.floor(totalSamples / step);
    const energyEnvelope = new Float32Array(frameCount);

    let prevSample = 0;
    for (let f = 0; f < frameCount; f++) {
      const start = f * step;
      const end = Math.min(start + step, totalSamples);
      let sumFlux = 0;
      for (let i = start; i < end; i++) {
        const sample = channelData[i];
        const diff = Math.abs(sample - prevSample);
        sumFlux += diff;
        prevSample = sample;
      }
      energyEnvelope[f] = sumFlux / step;
    }

    // Autocorrelation over musical lag range (60 BPM -> 1.0s, 180 BPM -> 0.33s)
    // At 200 Hz frame rate: lagMin = 0.33 * 200 = 66, lagMax = 1.0 * 200 = 200
    const lagMin = Math.floor(200 * (60 / 180));
    const lagMax = Math.floor(200 * (60 / 60));

    let bestLag = lagMin;
    let maxCorr = -Infinity;

    // Sample across a 40-second window in the middle of the track
    const analysisFrames = Math.min(frameCount, 200 * 40);
    const startOffset = Math.floor(Math.max(0, (frameCount - analysisFrames) / 2));

    for (let lag = lagMin; lag <= lagMax; lag++) {
      let corr = 0;
      for (let i = startOffset; i < startOffset + analysisFrames - lag; i += 2) {
        corr += energyEnvelope[i] * energyEnvelope[i + lag];
      }
      if (corr > maxCorr) {
        maxCorr = corr;
        bestLag = lag;
      }
    }

    const detectedBpm = (60 * 200) / bestLag;
    return Math.round(detectedBpm);
  }
}
