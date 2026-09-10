import { AudioFeatures, AudioSensitivities } from '../types';
import { AudioAnalyzer } from './AudioAnalyzer';
import { analyzeAudioBufferDeterministically, OfflineAnalysisResult } from './offlineAnalyzer';
import { generateDemoAudioBuffer, DEMO_TRACKS, DemoTrackInfo } from './demoTracks';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyserNode: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private audioBuffer: AudioBuffer | null = null;
  private analyzer: AudioAnalyzer | null = null;
  private offlineResult: OfflineAnalysisResult | null = null;
  private exportDestination: MediaStreamAudioDestinationNode | null = null;
  private exportGainNode: GainNode | null = null;

  private isPlaying = false;
  private startTime = 0;
  private pausedAt = 0;
  private loop = true;
  private volume = 1.0;

  private trackTitle = 'Neon Odyssey';
  private trackArtist = 'AUDIOFLOW Engine';
  private fileName = 'demo-track.wav';
  private currentDemoId = 'cyber-drop';

  private listeners: Set<() => void> = new Set();

  constructor() {
    // AudioContext will be initialized on first user gesture
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioContextClass();
      this.analyserNode = this.ctx.createAnalyser();
      this.gainNode = this.ctx.createGain();
      this.gainNode.connect(this.ctx.destination);
      this.analyserNode.connect(this.gainNode);
      this.analyzer = new AudioAnalyzer(this.analyserNode);

      // Dedicated export audio tap (independent 1.0 volume, routes directly into recorder media stream)
      try {
        this.exportGainNode = this.ctx.createGain();
        this.exportGainNode.gain.value = 1.0;
        this.exportDestination = this.ctx.createMediaStreamDestination();
        this.analyserNode.connect(this.exportGainNode);
        this.exportGainNode.connect(this.exportDestination);
      } catch (e) {
        console.warn('MediaStreamDestination not supported in this AudioContext environment', e);
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  public async loadDemoTrack(trackId: string): Promise<void> {
    const ctx = this.ensureContext();
    this.stop();
    this.stopMic();
    this.currentDemoId = trackId;

    const { buffer, info } = await generateDemoAudioBuffer(ctx, trackId);
    this.audioBuffer = buffer;
    this.trackTitle = info.title;
    this.trackArtist = info.artist;
    this.fileName = `${info.id}.wav`;
    this.pausedAt = 0;

    if (this.analyzer) {
      this.analyzer.setBpmHint(info.bpm, true);
    }

    // Run deterministic offline analysis for timeline waveform & export
    this.offlineResult = analyzeAudioBufferDeterministically(buffer, 60, info.bpm);
    this.notify();
  }

  public async loadFile(file: File): Promise<void> {
    const ctx = this.ensureContext();
    this.stop();
    this.stopMic();
    this.currentDemoId = '';

    const arrayBuffer = await file.arrayBuffer();
    // decodeAudioData
    const buffer = await ctx.decodeAudioData(arrayBuffer);
    this.audioBuffer = buffer;
    this.fileName = file.name;
    this.trackTitle = file.name.replace(/\.[^/.]+$/, '');
    this.trackArtist = 'Uploaded Track';
    this.pausedAt = 0;

    // Run deterministic offline analysis with automatic tempo detection
    this.offlineResult = analyzeAudioBufferDeterministically(buffer);
    if (this.analyzer && this.offlineResult.bpm) {
      this.analyzer.setBpmHint(this.offlineResult.bpm, false);
    }
    this.notify();
  }

  public async play(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch (err) {
        console.warn('AudioContext resume failed', err);
      }
    }
    if (this.isPlaying || !this.audioBuffer) return;

    // Create source
    this.sourceNode = ctx.createBufferSource();
    this.sourceNode.buffer = this.audioBuffer;
    this.sourceNode.loop = this.loop;
    this.sourceNode.connect(this.analyserNode!);

    // Offset
    const offset = this.pausedAt % this.audioBuffer.duration;
    this.startTime = ctx.currentTime - offset;
    this.sourceNode.start(0, offset);
    this.isPlaying = true;

    this.sourceNode.onended = () => {
      if (!this.loop && this.isPlaying) {
        this.isPlaying = false;
        this.pausedAt = 0;
        this.notify();
      }
    };

    this.notify();
  }

  public pause(): void {
    if (!this.isPlaying) return;
    this.pausedAt = this.getCurrentTime();
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // ignore already stopped
      }
      this.sourceNode = null;
    }
    this.isPlaying = false;
    this.notify();
  }

  public togglePlay(): void {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  public stop(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    this.isPlaying = false;
    this.pausedAt = 0;
    this.analyzer?.reset();
    this.notify();
  }

  public seek(timeSec: number): void {
    const duration = this.getDuration();
    const clamped = Math.max(0, Math.min(duration, timeSec));
    const wasPlaying = this.isPlaying;

    if (wasPlaying) {
      this.pause();
      this.pausedAt = clamped;
      this.play();
    } else {
      this.pausedAt = clamped;
      this.notify();
    }
  }

  public setLoop(loop: boolean): void {
    this.loop = loop;
    if (this.sourceNode) {
      this.sourceNode.loop = loop;
    }
    this.notify();
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode) {
      this.gainNode.gain.value = this.volume;
    }
  }

  public stopMic(): void {
    // No-op for backwards-compatible callers
  }

  public getIsMicActive(): boolean {
    return false;
  }

  public getCurrentTime(): number {
    if (!this.audioBuffer) return 0;
    const duration = this.audioBuffer.duration;
    if (!duration) return 0;

    if (this.isPlaying && this.ctx) {
      const elapsed = this.ctx.currentTime - this.startTime;
      return this.loop ? elapsed % duration : Math.min(elapsed, duration);
    }
    return this.pausedAt % duration;
  }

  public getDuration(): number {
    return this.audioBuffer ? this.audioBuffer.duration : 0;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getLoop(): boolean {
    return this.loop;
  }

  public getWaveformData(): Float32Array | null {
    return this.offlineResult?.waveformData || null;
  }

  public getTrackMeta() {
    return {
      title: this.trackTitle,
      artist: this.trackArtist,
      fileName: this.fileName,
      duration: this.getDuration(),
      demoId: this.currentDemoId,
    };
  }

  public setTrackMeta(title: string, artist: string) {
    this.trackTitle = title;
    this.trackArtist = artist;
    this.notify();
  }

  public getAudioBuffer(): AudioBuffer | null {
    return this.audioBuffer;
  }

  public getOfflineResult(): OfflineAnalysisResult | null {
    return this.offlineResult;
  }

  /**
   * Returns a MediaStream with the live audio track for video recorder export.
   * Guarantees context is resumed and provides a freshly connected MediaStreamDestinationNode.
   */
  public async getExportAudioStream(): Promise<MediaStream | null> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch (err) {
        console.warn('Could not resume AudioContext for export', err);
      }
    }

    try {
      // Re-create export destination node on the active AudioContext
      if (this.exportGainNode) {
        try {
          this.exportGainNode.disconnect();
        } catch {
          // ignore
        }
      }

      this.exportGainNode = ctx.createGain();
      this.exportGainNode.gain.value = 1.0;
      this.exportDestination = ctx.createMediaStreamDestination();

      if (this.analyserNode) {
        this.analyserNode.connect(this.exportGainNode);
      }
      this.exportGainNode.connect(this.exportDestination);

      return this.exportDestination.stream;
    } catch (e) {
      console.warn('MediaStreamDestination creation failed for export', e);
      return this.exportDestination?.stream || null;
    }
  }

  /**
   * Returns deterministic audio features at an exact simulation timestamp
   */
  public getFeaturesAtTime(simTime: number, sensitivities?: AudioSensitivities): AudioFeatures {
    if (this.offlineResult) {
      const base = this.offlineResult.getFeaturesAtTime(simTime);
      if (sensitivities) {
        base.bassValue *= sensitivities.bassSensitivity;
        base.midValue *= sensitivities.midSensitivity;
        base.trebleValue *= sensitivities.trebleSensitivity;
        base.beatPulse *= sensitivities.beatSensitivity;
      }
      return base;
    }
    return this.getFeatures(sensitivities);
  }

  /**
   * Called every animation frame in the visualizer loop
   */
  public getFeatures(sensitivities?: AudioSensitivities): AudioFeatures {
    const curTime = this.getCurrentTime();
    const duration = this.getDuration();

    const isActive = this.isPlaying;

    if (this.analyzer) {
      return this.analyzer.analyze(curTime, duration, isActive, sensitivities);
    }

    // Fallback offline or blank
    if (this.offlineResult) {
      const base = this.offlineResult.getFeaturesAtTime(curTime);
      if (sensitivities) {
        base.bassValue *= sensitivities.bassSensitivity;
        base.lowMidValue *= (sensitivities.bassSensitivity + sensitivities.midSensitivity) * 0.5;
        base.midValue *= sensitivities.midSensitivity;
        base.highMidValue *= (sensitivities.midSensitivity + sensitivities.trebleSensitivity) * 0.5;
        base.trebleValue *= sensitivities.trebleSensitivity;
        base.beatPulse *= sensitivities.beatSensitivity;
        base.energyValue *= (sensitivities.bassSensitivity * 0.5 + sensitivities.midSensitivity * 0.3 + sensitivities.trebleSensitivity * 0.2);
      }
      return base;
    }

    return {
      bassValue: 0,
      lowMidValue: 0,
      midValue: 0,
      highMidValue: 0,
      trebleValue: 0,
      energyValue: 0,
      peakEnergy: 0,
      beatPulse: 0,
      onsetValue: 0,
      spectrum: new Float32Array(512),
      waveform: new Float32Array(512),
      currentTime: curTime,
      duration,
      isPlaying: isActive,
    };
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }
}

// Global singleton instance for easy cross-module access
export const audioEngine = new AudioEngine();
