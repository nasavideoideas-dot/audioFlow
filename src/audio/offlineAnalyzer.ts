import { AudioFeatures } from '../types';

export interface PrecomputedAudioFrame {
  time: number;
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  beat: number;
  onset: number;
}

export interface OfflineAnalysisResult {
  duration: number;
  sampleRate: number;
  waveformData: Float32Array; // 1000 points for UI timeline
  frames: PrecomputedAudioFrame[]; // sampled at e.g. 60 fps
  getFeaturesAtTime(time: number): AudioFeatures;
}

export function analyzeAudioBufferDeterministically(
  buffer: AudioBuffer,
  fps = 60
): OfflineAnalysisResult {
  const duration = buffer.duration;
  const channelData = buffer.getChannelData(0); // primary channel
  const sampleRate = buffer.sampleRate;
  const totalSamples = channelData.length;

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

  // 2. Precompute Frame Features for Deterministic Video Rendering (Remotion / Export)
  const totalFrames = Math.max(1, Math.floor(duration * fps));
  const frames: PrecomputedAudioFrame[] = new Array(totalFrames);
  const windowSize = 2048;

  let bassSmooth = 0;
  let midSmooth = 0;
  let trebleSmooth = 0;
  let energySmooth = 0;
  let beatCutoff = 0.4;
  let beatPulse = 0;

  for (let f = 0; f < totalFrames; f++) {
    const time = f / fps;
    const centerSample = Math.floor(time * sampleRate);
    const startSample = Math.max(0, centerSample - Math.floor(windowSize / 2));
    const endSample = Math.min(totalSamples, startSample + windowSize);

    // Compute simple RMS and multi-band energies
    let rmsSum = 0;
    let bassEnergy = 0;
    let midEnergy = 0;
    let trebleEnergy = 0;

    let prev = 0;
    for (let s = startSample; s < endSample; s++) {
      const sample = channelData[s] || 0;
      const absSample = Math.abs(sample);
      rmsSum += sample * sample;

      // First difference (high frequency indicator)
      const diff = Math.abs(sample - prev);
      prev = sample;

      // Approximate frequency bands using simple digital filtering / differentiations
      trebleEnergy += diff;
      midEnergy += Math.abs(sample);
      bassEnergy += absSample * (1.0 - Math.min(1.0, diff * 2.5));
    }

    const count = Math.max(1, endSample - startSample);
    const rawRms = Math.sqrt(rmsSum / count);
    const rawBass = Math.min(1.0, (bassEnergy / count) * 4.5);
    const rawMid = Math.min(1.0, (midEnergy / count) * 3.5);
    const rawTreble = Math.min(1.0, (trebleEnergy / count) * 5.0);

    // Smoothing
    bassSmooth += (rawBass - bassSmooth) * 0.25;
    midSmooth += (rawMid - midSmooth) * 0.25;
    trebleSmooth += (rawTreble - trebleSmooth) * 0.25;
    energySmooth += (rawRms * 2.5 - energySmooth) * 0.2;

    // Beat trigger
    const beatVal = rawBass * 0.8 + rawRms * 1.5;
    if (beatVal > beatCutoff && beatVal > bassSmooth * 1.2) {
      beatPulse = 1.0;
      beatCutoff = beatVal * 1.1;
    }
    beatPulse *= 0.91;
    beatCutoff = Math.max(0.35, beatCutoff * 0.985);

    frames[f] = {
      time,
      bass: Math.min(1, Math.max(0, bassSmooth)),
      mid: Math.min(1, Math.max(0, midSmooth)),
      treble: Math.min(1, Math.max(0, trebleSmooth)),
      energy: Math.min(1, Math.max(0, energySmooth)),
      beat: Math.min(1, Math.max(0, beatPulse)),
      onset: Math.min(1, rawTreble * 0.8),
    };
  }

  const dummySpectrum = new Float32Array(512);
  const dummyWaveform = new Float32Array(512);

  return {
    duration,
    sampleRate,
    waveformData,
    frames,
    getFeaturesAtTime(time: number): AudioFeatures {
      const clampedTime = Math.max(0, Math.min(duration, time));
      const frameIdx = Math.min(frames.length - 1, Math.max(0, Math.floor(clampedTime * fps)));
      const frame = frames[frameIdx] || frames[0];

      return {
        bassValue: frame.bass,
        lowMidValue: frame.mid * 0.9,
        midValue: frame.mid,
        highMidValue: frame.treble * 0.9,
        trebleValue: frame.treble,
        energyValue: frame.energy,
        peakEnergy: frame.energy * 1.1,
        beatPulse: frame.beat,
        onsetValue: frame.onset,
        spectrum: dummySpectrum,
        waveform: dummyWaveform,
        currentTime: clampedTime,
        duration,
        isPlaying: true,
      };
    },
  };
}
