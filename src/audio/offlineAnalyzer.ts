import { AudioFeatures, AudioSensitivities } from '../types';
import { BeatDetector } from './BeatDetector';

// Fast in-memory 1024-point Radix-2 Cooley-Tukey FFT for true offline spectrum calculation
class FastFFT1024 {
  private static instance: FastFFT1024 | null = null;
  public readonly size = 1024;
  public readonly binCount = 512;
  private bitRev: Uint16Array;
  private cosTable: Float32Array;
  private sinTable: Float32Array;
  private window: Float32Array;

  constructor() {
    const N = this.size;
    this.bitRev = new Uint16Array(N);
    this.cosTable = new Float32Array(N / 2);
    this.sinTable = new Float32Array(N / 2);
    this.window = new Float32Array(N);

    // Precompute bit-reversal table
    for (let i = 0; i < N; i++) {
      let rev = 0;
      let temp = i;
      for (let bit = 0; bit < 10; bit++) {
        rev = (rev << 1) | (temp & 1);
        temp >>= 1;
      }
      this.bitRev[i] = rev;
    }

    // Precompute twiddle factors
    for (let i = 0; i < N / 2; i++) {
      const angle = (-2 * Math.PI * i) / N;
      this.cosTable[i] = Math.cos(angle);
      this.sinTable[i] = Math.sin(angle);
    }

    // Precompute Blackman window (exact window used by Web Audio AnalyserNode spec)
    for (let i = 0; i < N; i++) {
      this.window[i] =
        0.42 -
        0.5 * Math.cos((2 * Math.PI * i) / (N - 1)) +
        0.08 * Math.cos((4 * Math.PI * i) / (N - 1));
    }
  }

  public static getInstance(): FastFFT1024 {
    if (!FastFFT1024.instance) {
      FastFFT1024.instance = new FastFFT1024();
    }
    return FastFFT1024.instance;
  }

  public transform(
    samples: Float32Array,
    offset: number,
    totalLength: number,
    outSpectrum: Float32Array
  ): { peak: number; rms: number } {
    const N = this.size;
    const real = new Float32Array(N);
    const imag = new Float32Array(N);

    // Apply Blackman window with zero-padding for bounds
    for (let i = 0; i < N; i++) {
      const idx = offset + i;
      const s = idx >= 0 && idx < totalLength ? samples[idx] : 0;
      real[this.bitRev[i]] = s * this.window[i];
    }

    // Cooley-Tukey Radix-2 in-place stages
    for (let halfSize = 1; halfSize < N; halfSize <<= 1) {
      const step = halfSize << 1;
      const tableStep = N / step;
      for (let i = 0; i < N; i += step) {
        for (let j = 0; j < halfSize; j++) {
          const k = j * tableStep;
          const c = this.cosTable[k];
          const s = this.sinTable[k];
          const evenIdx = i + j;
          const oddIdx = i + j + halfSize;

          const tr = c * real[oddIdx] - s * imag[oddIdx];
          const ti = s * real[oddIdx] + c * imag[oddIdx];

          real[oddIdx] = real[evenIdx] - tr;
          imag[oddIdx] = imag[evenIdx] - ti;
          real[evenIdx] += tr;
          imag[evenIdx] += ti;
        }
      }
    }

    // Convert frequency bins to normalized spectrum with musical dynamic range
    // Noise floor for music production sits around -68 dB; musical peaks hit -12 dB to 0 dBFS.
    const minDb = -68;
    const maxDb = -12;
    const dbRange = maxDb - minDb;
    let peak = 0;
    let totalEnergy = 0;

    for (let i = 0; i < this.binCount; i++) {
      const re = real[i];
      const im = imag[i];
      const mag = Math.sqrt(re * re + im * im) / this.binCount;
      const db = mag > 1e-6 ? 20 * Math.log10(mag) : -100;
      const normDb = Math.max(0, Math.min(1, (db - minDb) / dbRange));
      // Quadratic curve gives true musical contrast between beats and background pads
      const norm = normDb * normDb;
      outSpectrum[i] = norm;

      totalEnergy += norm * norm;
      if (norm > peak) peak = norm;
    }

    const rms = Math.sqrt(totalEnergy / this.binCount);
    return { peak, rms };
  }
}

export interface RawAudioFrameData {
  time: number;
  rawBass: number;
  rawLowMid: number;
  rawMid: number;
  rawHighMid: number;
  rawTreble: number;
  rawRms: number;
  peak: number;
  instantFlux: number;
  spectrum: Float32Array; // 512 bins
  waveform: Float32Array; // 512 samples
}

export interface PrecomputedAudioFrame {
  time: number;
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  beat: number;
  onset: number;
  beatPhase: number;
  barPhase: number;
  tempoTime: number;
  tempoPulse: number;
}

export interface OfflineAnalysisResult {
  duration: number;
  sampleRate: number;
  bpm: number;
  waveformData: Float32Array; // 1000 points for UI timeline
  frames: PrecomputedAudioFrame[]; // backwards compatible frame summary
  prepareSensitivities(sensitivities: AudioSensitivities): void;
  getFeaturesAtTime(time: number, sensitivities?: AudioSensitivities): AudioFeatures;
}

export function analyzeAudioBufferDeterministically(
  buffer: AudioBuffer,
  fps = 60,
  knownBpm?: number,
  initialSensitivities?: AudioSensitivities
): OfflineAnalysisResult {
  const duration = buffer.duration;
  const channelData = buffer.getChannelData(0); // primary channel
  const sampleRate = buffer.sampleRate;
  const totalSamples = channelData.length;

  const bpm =
    knownBpm && knownBpm > 40 && knownBpm < 240
      ? knownBpm
      : BeatDetector.detectBpmFromBuffer(buffer);

  // 1. Generate Waveform Overview for Timeline (1000 points)
  const waveformBins = 1000;
  const waveformData = new Float32Array(waveformBins);
  const step = Math.floor(totalSamples / waveformBins);

  for (let i = 0; i < waveformBins; i++) {
    let min = 1.0;
    let max = -1.0;
    const start = i * step;
    const end = Math.min(start + step, totalSamples);
    for (let j = start; j < end; j += 4) {
      const val = channelData[j];
      if (val < min) min = val;
      if (val > max) max = val;
    }
    waveformData[i] = Math.max(Math.abs(min), Math.abs(max));
  }

  // 2. Precompute Frame-by-Frame True FFT & Waveform Data
  const fft = FastFFT1024.getInstance();
  const binCount = fft.binCount; // 512
  const nyquist = sampleRate / 2;
  const hzPerBin = nyquist / binCount;

  // Exact bin partitions matching AudioAnalyzer.ts
  const bassEndBin = Math.max(1, Math.min(binCount - 1, Math.floor(250 / hzPerBin)));
  const lowMidEndBin = Math.max(bassEndBin + 1, Math.min(binCount - 1, Math.floor(600 / hzPerBin)));
  const midEndBin = Math.max(lowMidEndBin + 1, Math.min(binCount - 1, Math.floor(2500 / hzPerBin)));
  const highMidEndBin = Math.max(midEndBin + 1, Math.min(binCount - 1, Math.floor(6000 / hzPerBin)));
  const trebleEndBin = Math.max(highMidEndBin + 1, Math.min(binCount - 1, Math.floor(16000 / hzPerBin)));

  const totalFrames = Math.max(1, Math.floor(duration * fps));
  const rawFrames: RawAudioFrameData[] = new Array(totalFrames);
  const prevSpectrum = new Float32Array(binCount);

  for (let f = 0; f < totalFrames; f++) {
    const time = f / fps;
    const centerSample = Math.floor(time * sampleRate);
    const startOffset = centerSample - Math.floor(fft.size / 2);

    const frameSpectrum = new Float32Array(binCount);
    const { peak, rms } = fft.transform(channelData, startOffset, totalSamples, frameSpectrum);

    // Waveform: 512 samples centered on frame time
    const frameWaveform = new Float32Array(512);
    const waveStart = centerSample - 256;
    for (let w = 0; w < 512; w++) {
      const idx = waveStart + w;
      frameWaveform[w] = idx >= 0 && idx < totalSamples ? channelData[idx] : 0;
    }

    // Emulate Web Audio AnalyserNode smoothingTimeConstant (0.75) for identical frequency dynamics
    const smoothedFrameSpectrum = new Float32Array(binCount);
    for (let i = 0; i < binCount; i++) {
      smoothedFrameSpectrum[i] = f === 0
        ? frameSpectrum[i]
        : 0.75 * prevSpectrum[i] + 0.25 * frameSpectrum[i];
    }

    // Spectral flux matching AudioAnalyzer.ts
    let spectralFlux = 0;
    for (let i = 0; i < binCount; i++) {
      const diff = smoothedFrameSpectrum[i] - prevSpectrum[i];
      if (diff > 0) spectralFlux += diff;
      prevSpectrum[i] = smoothedFrameSpectrum[i];
    }
    const instantFlux = spectralFlux / Math.max(1, binCount);

    // Sum unscaled frequency bands matching AudioAnalyzer.ts
    let bassSum = 0;
    for (let i = 1; i <= bassEndBin; i++) bassSum += smoothedFrameSpectrum[i];

    let lowMidSum = 0;
    for (let i = bassEndBin; i < lowMidEndBin; i++) lowMidSum += smoothedFrameSpectrum[i];

    let midSum = 0;
    for (let i = lowMidEndBin; i < midEndBin; i++) midSum += smoothedFrameSpectrum[i];

    let highMidSum = 0;
    for (let i = midEndBin; i < highMidEndBin; i++) highMidSum += smoothedFrameSpectrum[i];

    let trebleSum = 0;
    for (let i = highMidEndBin; i < trebleEndBin; i++) trebleSum += smoothedFrameSpectrum[i];

    rawFrames[f] = {
      time,
      rawBass: (bassSum / bassEndBin) * 1.75,
      rawLowMid: (lowMidSum / Math.max(1, lowMidEndBin - bassEndBin)) * 2.1,
      rawMid: (midSum / Math.max(1, midEndBin - lowMidEndBin)) * 2.5,
      rawHighMid: (highMidSum / Math.max(1, highMidEndBin - midEndBin)) * 3.2,
      rawTreble: (trebleSum / Math.max(1, trebleEndBin - highMidEndBin)) * 4.0,
      rawRms: rms,
      peak,
      instantFlux,
      spectrum: smoothedFrameSpectrum,
      waveform: frameWaveform,
    };
  }

  // 3. Baked Features Cache with Temporal Smoothing & Beat Detection
  let bakedFeatures: AudioFeatures[] = [];
  let bakedFrames: PrecomputedAudioFrame[] = [];
  let currentSensitivitiesKey = '';

  const defaultSens: AudioSensitivities = initialSensitivities || {
    bassSensitivity: 1.0,
    midSensitivity: 1.0,
    trebleSensitivity: 1.0,
    beatSensitivity: 1.0,
    smoothing: 0.65,
  };

  const bakeFeatures = (sens: AudioSensitivities) => {
    const key = `${sens.bassSensitivity}_${sens.midSensitivity}_${sens.trebleSensitivity}_${sens.beatSensitivity}_${sens.smoothing}`;
    if (key === currentSensitivitiesKey && bakedFeatures.length > 0) return;
    currentSensitivitiesKey = key;

    const userSmoothing = Math.max(0.1, Math.min(0.95, sens.smoothing));
    const attackAlpha = Math.max(0.42, Math.min(0.88, (1 - userSmoothing) * 2.8 + 0.38));
    const releaseAlpha = Math.max(0.08, Math.min(0.35, (1 - userSmoothing) * 1.2 + 0.08));

    const beatDetector = new BeatDetector();
    beatDetector.setBpmHint(bpm, true);

    let bassSmooth = 0;
    let lowMidSmooth = 0;
    let midSmooth = 0;
    let highMidSmooth = 0;
    let trebleSmooth = 0;
    let energySmooth = 0;

    const smoothedSpectrum = new Float32Array(binCount);
    bakedFeatures = new Array(totalFrames);
    bakedFrames = new Array(totalFrames);

    const delta = 1 / fps;

    for (let f = 0; f < totalFrames; f++) {
      const raw = rawFrames[f];
      const time = raw.time;

      // Scale bands by sensitivities exactly like AudioAnalyzer.ts
      const rawBass = raw.rawBass * sens.bassSensitivity;
      const rawLowMid = raw.rawLowMid * sens.midSensitivity;
      const rawMid = raw.rawMid * sens.midSensitivity;
      const rawHighMid = raw.rawHighMid * sens.trebleSensitivity;
      const rawTreble = raw.rawTreble * sens.trebleSensitivity;
      const rawRms = raw.rawRms;

      // Per-bin spectrum smoothing
      const specCopy = new Float32Array(binCount);
      for (let i = 0; i < binCount; i++) {
        const val = raw.spectrum[i];
        const sAlpha = val > smoothedSpectrum[i] ? attackAlpha : releaseAlpha;
        smoothedSpectrum[i] += (val - smoothedSpectrum[i]) * sAlpha;
        specCopy[i] = smoothedSpectrum[i];
      }

      // Asymmetric attack/release smoothing for each band
      bassSmooth += (rawBass - bassSmooth) * (rawBass > bassSmooth ? attackAlpha : releaseAlpha);
      lowMidSmooth += (rawLowMid - lowMidSmooth) * (rawLowMid > lowMidSmooth ? attackAlpha : releaseAlpha);
      midSmooth += (rawMid - midSmooth) * (rawMid > midSmooth ? attackAlpha : releaseAlpha);
      highMidSmooth += (rawHighMid - highMidSmooth) * (rawHighMid > highMidSmooth ? attackAlpha : releaseAlpha);
      trebleSmooth += (rawTreble - trebleSmooth) * (rawTreble > trebleSmooth ? attackAlpha : releaseAlpha);
      energySmooth += (rawRms - energySmooth) * (rawRms > energySmooth ? attackAlpha : releaseAlpha);

      const beatState = beatDetector.update(
        time,
        delta,
        true,
        rawBass,
        raw.instantFlux,
        sens.beatSensitivity
      );

      const normOnset = Math.min(1.0, raw.instantFlux * 9.0);

      bakedFeatures[f] = {
        bassValue: Math.min(2.5, Math.max(0, bassSmooth)),
        lowMidValue: Math.min(2.5, Math.max(0, lowMidSmooth)),
        midValue: Math.min(2.5, Math.max(0, midSmooth)),
        highMidValue: Math.min(2.5, Math.max(0, highMidSmooth)),
        trebleValue: Math.min(2.5, Math.max(0, trebleSmooth)),
        energyValue: Math.min(2.5, Math.max(0, energySmooth * 2.2)),
        peakEnergy: Math.min(1.0, raw.peak),
        beatPulse: Math.min(2.5, Math.max(0, beatState.beatPulse)),
        onsetValue: normOnset,
        spectrum: specCopy,
        waveform: raw.waveform,
        currentTime: time,
        duration,
        isPlaying: true,
        bpm: beatState.bpm,
        beatPhase: beatState.beatPhase,
        barPhase: beatState.barPhase,
        tempoTime: beatState.tempoTime,
        tempoPulse: beatState.tempoPulse,
        isDownbeat: beatState.isDownbeat,
        beatConfidence: beatState.beatConfidence,
      };

      bakedFrames[f] = {
        time,
        bass: bakedFeatures[f].bassValue,
        mid: bakedFeatures[f].midValue,
        treble: bakedFeatures[f].trebleValue,
        energy: bakedFeatures[f].energyValue,
        beat: bakedFeatures[f].beatPulse,
        onset: normOnset,
        beatPhase: beatState.beatPhase,
        barPhase: beatState.barPhase,
        tempoTime: beatState.tempoTime,
        tempoPulse: beatState.tempoPulse,
      };
    }
  };

  // Pre-bake initial features
  bakeFeatures(defaultSens);

  return {
    duration,
    sampleRate,
    bpm,
    waveformData,
    get frames() {
      return bakedFrames;
    },
    prepareSensitivities(sensitivities: AudioSensitivities) {
      bakeFeatures(sensitivities);
    },
    getFeaturesAtTime(time: number, sensitivities?: AudioSensitivities): AudioFeatures {
      if (sensitivities) {
        bakeFeatures(sensitivities);
      }
      const clampedTime = Math.max(0, Math.min(duration, time));
      const frameIdx = Math.min(
        bakedFeatures.length - 1,
        Math.max(0, Math.floor(clampedTime * fps))
      );
      const feat = bakedFeatures[frameIdx] || bakedFeatures[0];
      return feat ? { ...feat } : feat;
    },
  };
}

