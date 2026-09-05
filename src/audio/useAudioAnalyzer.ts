import { useState, useEffect, useRef } from 'react';
import { AudioFeatures, AudioSensitivities } from '../types';
import { VisualWorldAudioInputs } from '../types/scenes';
import { audioEngine } from './AudioEngine';

export interface UseAudioAnalyzerReturn extends VisualWorldAudioInputs {
  /** Complete real-time audio features object */
  features: AudioFeatures;
  /** Total audio duration in seconds */
  duration: number;
  /** Current playback state */
  isPlaying: boolean;
  /** Play/pause toggle handler */
  togglePlay: () => void;
  /** Start audio playback */
  play: () => void;
  /** Pause audio playback */
  pause: () => void;
  /** Seek to target timestamp in seconds */
  seek: (timeSec: number) => void;
}

/**
 * Custom React Hook for accessing real-time audio analysis data.
 * Continuously extracts smoothed FFT frequency spectrum data, transient beat pulses,
 * and frequency bands (bass, mid, treble) synchronized with Web Audio playback.
 *
 * @param sensitivities Optional audio band sensitivities and FFT smoothing factor
 * @returns Comprehensive audio signals matching VisualWorldProps input requirements
 */
export function useAudioAnalyzer(sensitivities?: AudioSensitivities): UseAudioAnalyzerReturn {
  const sensitivitiesRef = useRef(sensitivities);
  sensitivitiesRef.current = sensitivities;

  const [features, setFeatures] = useState<AudioFeatures>(() =>
    audioEngine.getFeatures(sensitivities)
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(() => audioEngine.getIsPlaying());
  const [currentTime, setCurrentTime] = useState<number>(() => audioEngine.getCurrentTime());
  const [duration, setDuration] = useState<number>(() => audioEngine.getDuration());

  useEffect(() => {
    let animId: number;

    const tick = () => {
      const currentFeatures = audioEngine.getFeatures(sensitivitiesRef.current);
      setFeatures(currentFeatures);
      setCurrentTime(currentFeatures.currentTime);
      setIsPlaying(currentFeatures.isPlaying);
      setDuration(currentFeatures.duration);
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    // Also listen to discrete playback events (seek, load, pause)
    const unsubscribe = audioEngine.subscribe(() => {
      setIsPlaying(audioEngine.getIsPlaying());
      setDuration(audioEngine.getDuration());
      setCurrentTime(audioEngine.getCurrentTime());
    });

    return () => {
      cancelAnimationFrame(animId);
      unsubscribe();
    };
  }, []);

  return {
    frequencyData: features.spectrum,
    beatPulse: features.beatPulse,
    energy: features.energyValue,
    bass: features.bassValue,
    mid: features.midValue,
    treble: features.trebleValue,
    waveform: features.waveform,
    currentTime,
    duration,
    isPlaying,
    features,
    togglePlay: () => audioEngine.togglePlay(),
    play: () => audioEngine.play(),
    pause: () => audioEngine.pause(),
    seek: (t: number) => audioEngine.seek(t),
  };
}
