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

  // Live Microphone / Voice Input
  private micStream: MediaStream | null = null;
  private micSourceNode: MediaStreamAudioSourceNode | null = null;
  private isMicActive = false;
  private micStartTime = 0;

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

    // Run deterministic offline analysis for timeline waveform & export
    this.offlineResult = analyzeAudioBufferDeterministically(buffer);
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

    this.offlineResult = analyzeAudioBufferDeterministically(buffer);
    this.notify();
  }

  public play(): void {
    const ctx = this.ensureContext();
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

  public async startMic(): Promise<boolean> {
    const ctx = this.ensureContext();
    this.stop(); // Stop any audio track playback

    try {
      if (this.micStream) {
        this.stopMic();
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      this.micStream = stream;
      this.micSourceNode = ctx.createMediaStreamSource(stream);

      // Connect to analyser for real-time visualization and export tap
      this.micSourceNode.connect(this.analyserNode!);

      this.isMicActive = true;
      this.micStartTime = performance.now() / 1000;
      this.trackTitle = 'Live Voice / Mic';
      this.trackArtist = "Frank's Voice Animator";
      this.notify();
      return true;
    } catch (err) {
      console.error('Failed to access microphone', err);
      this.isMicActive = false;
      this.notify();
      return false;
    }
  }

  public stopMic(): void {
    if (this.micSourceNode) {
      try {
        this.micSourceNode.disconnect();
      } catch {
        // ignore
      }
      this.micSourceNode = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((track) => track.stop());
      this.micStream = null;
    }
    this.isMicActive = false;
    this.notify();
  }

  public toggleMic(): Promise<boolean> {
    if (this.isMicActive) {
      this.stopMic();
      return Promise.resolve(false);
    } else {
      return this.startMic();
    }
  }

  public getIsMicActive(): boolean {
    return this.isMicActive;
  }

  public getCurrentTime(): number {
    if (this.isMicActive) {
      return (performance.now() / 1000) - this.micStartTime;
    }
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
    if (this.isMicActive) {
      return Math.max(30, Math.ceil(this.getCurrentTime() + 15));
    }
    return this.audioBuffer ? this.audioBuffer.duration : 0;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying || this.isMicActive;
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
   * Returns a MediaStream with the live audio track for video recorder export
   */
  public getExportAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.exportDestination?.stream || null;
  }

  /**
   * Called every animation frame in the visualizer loop
   */
  public getFeatures(sensitivities?: AudioSensitivities): AudioFeatures {
    const curTime = this.getCurrentTime();
    const duration = this.getDuration();

    const isActive = this.isPlaying || this.isMicActive;

    if (this.analyzer) {
      return this.analyzer.analyze(curTime, duration, isActive, sensitivities);
    }

    // Fallback offline or blank
    if (this.offlineResult) {
      return this.offlineResult.getFeaturesAtTime(curTime);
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
