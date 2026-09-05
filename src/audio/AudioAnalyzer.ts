import { AudioFeatures } from '../types';

export class AudioAnalyzer {
  private analyser: AnalyserNode;
  private freqData: Uint8Array;
  private timeData: Uint8Array;
  private floatFreqData: Float32Array;
  private floatTimeData: Float32Array;
  private smoothedSpectrum: Float32Array;

  // Smoothed values to avoid visual jitter
  private bassSmooth = 0;
  private lowMidSmooth = 0;
  private midSmooth = 0;
  private highMidSmooth = 0;
  private trebleSmooth = 0;
  private energySmooth = 0;
  private beatPulse = 0;
  private prevSpectrum: Float32Array;

  // Beat detection state
  private beatCutoff = 0.35;
  private beatDecayRate = 0.91;
  private beatHoldFrames = 0;

  constructor(analyser: AnalyserNode) {
    this.analyser = analyser;
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.75;

    const binCount = this.analyser.frequencyBinCount;
    this.freqData = new Uint8Array(binCount);
    this.timeData = new Uint8Array(binCount);
    this.floatFreqData = new Float32Array(binCount);
    this.floatTimeData = new Float32Array(binCount);
    this.smoothedSpectrum = new Float32Array(binCount);
    this.prevSpectrum = new Float32Array(binCount);
  }

  public analyze(
    currentTime: number,
    duration: number,
    isPlaying: boolean,
    sensitivities = {
      bassSensitivity: 1.0,
      midSensitivity: 1.0,
      trebleSensitivity: 1.0,
      beatSensitivity: 1.0,
      smoothing: 0.82,
    }
  ): AudioFeatures {
    if (!isPlaying) {
      // Gentle exponential decay when paused so scenes transition smoothly
      this.bassSmooth *= 0.9;
      this.midSmooth *= 0.9;
      this.trebleSmooth *= 0.9;
      this.energySmooth *= 0.9;
      this.beatPulse *= 0.85;
      for (let i = 0; i < this.smoothedSpectrum.length; i++) {
        this.smoothedSpectrum[i] *= 0.9;
      }

      return {
        bassValue: this.bassSmooth,
        lowMidValue: this.lowMidSmooth * 0.9,
        midValue: this.midSmooth,
        highMidValue: this.highMidSmooth * 0.9,
        trebleValue: this.trebleSmooth,
        energyValue: this.energySmooth,
        peakEnergy: 0,
        beatPulse: this.beatPulse,
        onsetValue: 0,
        spectrum: this.smoothedSpectrum,
        waveform: this.floatTimeData,
        currentTime,
        duration,
        isPlaying,
      };
    }

    this.analyser.getByteFrequencyData(this.freqData);
    this.analyser.getByteTimeDomainData(this.timeData);

    const binCount = this.analyser.frequencyBinCount;
    const nyquist = (this.analyser.context.sampleRate || 44100) / 2;
    const hzPerBin = nyquist / binCount;

    // Convert to 0..1 float arrays & apply smoothing factor
    const alpha = Math.max(0.05, Math.min(0.98, 1 - sensitivities.smoothing));
    let totalEnergy = 0;
    let peak = 0;
    let spectralFlux = 0;

    for (let i = 0; i < binCount; i++) {
      const val = this.freqData[i] / 255;
      this.floatFreqData[i] = val;
      // Per-bin frequency smoothing according to user smoothing factor
      this.smoothedSpectrum[i] += (val - this.smoothedSpectrum[i]) * alpha;

      totalEnergy += val * val;
      if (val > peak) peak = val;

      const diff = val - this.prevSpectrum[i];
      if (diff > 0) spectralFlux += diff;
      this.prevSpectrum[i] = val;

      this.floatTimeData[i] = (this.timeData[i] - 128) / 128;
    }

    const rawRms = Math.sqrt(totalEnergy / binCount);

    // Compute frequency bands
    // Bass: ~20 - 250 Hz
    const bassEndBin = Math.max(1, Math.min(binCount - 1, Math.floor(250 / hzPerBin)));
    let bassSum = 0;
    for (let i = 1; i <= bassEndBin; i++) {
      bassSum += this.floatFreqData[i];
    }
    const rawBass = (bassSum / bassEndBin) * sensitivities.bassSensitivity;

    // Low-Mid: ~250 - 600 Hz
    const lowMidEndBin = Math.max(bassEndBin + 1, Math.min(binCount - 1, Math.floor(600 / hzPerBin)));
    let lowMidSum = 0;
    for (let i = bassEndBin; i < lowMidEndBin; i++) {
      lowMidSum += this.floatFreqData[i];
    }
    const rawLowMid = (lowMidSum / Math.max(1, lowMidEndBin - bassEndBin)) * sensitivities.midSensitivity;

    // Mid: ~600 - 2500 Hz
    const midEndBin = Math.max(lowMidEndBin + 1, Math.min(binCount - 1, Math.floor(2500 / hzPerBin)));
    let midSum = 0;
    for (let i = lowMidEndBin; i < midEndBin; i++) {
      midSum += this.floatFreqData[i];
    }
    const rawMid = (midSum / Math.max(1, midEndBin - lowMidEndBin)) * sensitivities.midSensitivity;

    // High-Mid: ~2500 - 6000 Hz
    const highMidEndBin = Math.max(midEndBin + 1, Math.min(binCount - 1, Math.floor(6000 / hzPerBin)));
    let highMidSum = 0;
    for (let i = midEndBin; i < highMidEndBin; i++) {
      highMidSum += this.floatFreqData[i];
    }
    const rawHighMid = (highMidSum / Math.max(1, highMidEndBin - midEndBin)) * sensitivities.trebleSensitivity;

    // Treble: ~6000 - 16000 Hz
    const trebleEndBin = Math.max(highMidEndBin + 1, Math.min(binCount - 1, Math.floor(16000 / hzPerBin)));
    let trebleSum = 0;
    for (let i = highMidEndBin; i < trebleEndBin; i++) {
      trebleSum += this.floatFreqData[i];
    }
    const rawTreble = (trebleSum / Math.max(1, trebleEndBin - highMidEndBin)) * sensitivities.trebleSensitivity;

    // Smoothing with lerp using alpha computed above
    this.bassSmooth += (rawBass - this.bassSmooth) * alpha;
    this.lowMidSmooth += (rawLowMid - this.lowMidSmooth) * alpha;
    this.midSmooth += (rawMid - this.midSmooth) * alpha;
    this.highMidSmooth += (rawHighMid - this.highMidSmooth) * alpha;
    this.trebleSmooth += (rawTreble - this.trebleSmooth) * alpha;
    this.energySmooth += (rawRms - this.energySmooth) * alpha;

    // Beat detection algorithm
    // Combine bass energy and flux with sensitivity
    const beatTriggerVal = (rawBass * 0.75 + (spectralFlux / binCount) * 4.5) * sensitivities.beatSensitivity;

    if (this.beatHoldFrames > 0) {
      this.beatHoldFrames--;
    } else if (beatTriggerVal > this.beatCutoff && beatTriggerVal > this.bassSmooth * 1.08) {
      this.beatPulse = 1.0;
      this.beatCutoff = Math.max(0.2, beatTriggerVal * 1.08);
      this.beatHoldFrames = 5; // prevent rapid double triggering
    }

    // Exponential decay of beat pulse and adaptive cutoff
    this.beatPulse *= this.beatDecayRate;
    this.beatCutoff = Math.max(0.2, this.beatCutoff * 0.98);

    const normOnset = Math.min(1.0, (spectralFlux / binCount) * 8.0);

    return {
      bassValue: Math.min(1.0, Math.max(0, this.bassSmooth)),
      lowMidValue: Math.min(1.0, Math.max(0, this.lowMidSmooth)),
      midValue: Math.min(1.0, Math.max(0, this.midSmooth)),
      highMidValue: Math.min(1.0, Math.max(0, this.highMidSmooth)),
      trebleValue: Math.min(1.0, Math.max(0, this.trebleSmooth)),
      energyValue: Math.min(1.0, Math.max(0, this.energySmooth * 2.0)),
      peakEnergy: Math.min(1.0, peak),
      beatPulse: Math.min(1.0, Math.max(0, this.beatPulse)),
      onsetValue: normOnset,
      spectrum: this.smoothedSpectrum,
      waveform: this.floatTimeData,
      currentTime,
      duration,
      isPlaying,
    };
  }

  public reset() {
    this.bassSmooth = 0;
    this.lowMidSmooth = 0;
    this.midSmooth = 0;
    this.highMidSmooth = 0;
    this.trebleSmooth = 0;
    this.energySmooth = 0;
    this.beatPulse = 0;
    this.smoothedSpectrum.fill(0);
    this.prevSpectrum.fill(0);
  }
}
