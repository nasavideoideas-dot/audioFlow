/**
 * Procedural Audio Synthesizer for instant out-of-the-box demo tracks.
 * Generates rich, multi-track AudioBuffers using the Web Audio API with zero external network requests.
 */

export interface DemoTrackInfo {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  durationSec: number;
  genre: string;
}

export const DEMO_TRACKS: DemoTrackInfo[] = [
  {
    id: 'cyber-drop',
    title: 'Neon Odyssey',
    artist: 'AUDIOFLOW Engine',
    bpm: 128,
    durationSec: 32,
    genre: 'Cyber Electronic',
  },
  {
    id: 'cinematic-void',
    title: 'Event Horizon',
    artist: 'AUDIOFLOW Ambient',
    bpm: 90,
    durationSec: 36,
    genre: 'Cinematic Deep',
  },
  {
    id: 'future-prism',
    title: 'Prismatic Waves',
    artist: 'AUDIOFLOW Motion',
    bpm: 110,
    durationSec: 30,
    genre: 'Future Bass',
  },
];

export async function generateDemoAudioBuffer(
  ctx: AudioContext,
  trackId: string
): Promise<{ buffer: AudioBuffer; info: DemoTrackInfo }> {
  const info = DEMO_TRACKS.find((t) => t.id === trackId) || DEMO_TRACKS[0];
  const sampleRate = ctx.sampleRate || 44100;
  const totalSamples = Math.floor(info.durationSec * sampleRate);
  const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const beatSec = 60 / info.bpm;
  const barSec = beatSec * 4;

  if (trackId === 'cinematic-void') {
    // Cinematic Deep Ambient
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      // Low sub rumble
      const sub = Math.sin(2 * Math.PI * 45 * t + Math.sin(2 * Math.PI * 0.1 * t) * 2) * 0.4;
      // Evolving chord pads
      const chord1 = Math.sin(2 * Math.PI * 130.81 * t) * 0.15; // C3
      const chord2 = Math.sin(2 * Math.PI * 155.56 * t + 0.4) * 0.12; // Eb3
      const chord3 = Math.sin(2 * Math.PI * 196.0 * t + 0.8) * 0.12; // G3
      const chord4 = Math.sin(2 * Math.PI * 233.08 * t + 1.2) * 0.1; // Bb3
      // Shimmer
      const shimmer = Math.sin(2 * Math.PI * 523.25 * t) * 0.05 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.25 * t));

      // Slow deep heartbeat pulse every 2 seconds
      const pulsePhase = (t % 2.0) / 2.0;
      const heartbeat = pulsePhase < 0.2 ? Math.sin(2 * Math.PI * 55 * pulsePhase * 5) * Math.exp(-pulsePhase * 15) * 0.5 : 0;

      const sample = (sub + chord1 + chord2 + chord3 + chord4 + shimmer + heartbeat) * 0.7;
      left[i] = sample;
      right[i] = sample * 0.95 + (Math.sin(2 * Math.PI * 131.5 * t) * 0.05);
    }
  } else if (trackId === 'future-prism') {
    // Future Bass / Melodic
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const beatTime = t % beatSec;
      const barTime = t % barSec;

      // Kick on 1 and 3
      let kick = 0;
      if (barTime < 0.25 || (barTime > barSec * 0.5 && barTime < barSec * 0.5 + 0.25)) {
        const kTime = barTime < 0.25 ? barTime : barTime - barSec * 0.5;
        const kickFreq = Math.max(45, 160 * Math.exp(-kTime * 35));
        kick = Math.sin(2 * Math.PI * kickFreq * kTime) * Math.exp(-kTime * 12) * 0.8;
      }

      // Snare on 2 and 4
      let snare = 0;
      const s1 = barSec * 0.25;
      const s2 = barSec * 0.75;
      if ((barTime > s1 && barTime < s1 + 0.2) || (barTime > s2 && barTime < s2 + 0.2)) {
        const sTime = barTime > s2 ? barTime - s2 : barTime - s1;
        const noise = (Math.random() * 2 - 1) * Math.exp(-sTime * 20) * 0.35;
        const tone = Math.sin(2 * Math.PI * 200 * sTime) * Math.exp(-sTime * 25) * 0.35;
        snare = noise + tone;
      }

      // Hi-hats every 8th note
      const eighthSec = beatSec / 2;
      const hatTime = t % eighthSec;
      const hat = (Math.random() * 2 - 1) * Math.exp(-hatTime * 60) * 0.15;

      // Lush sidechained chords
      const chordIndex = Math.floor(t / barSec) % 4;
      const root = [110, 130.81, 98, 116.54][chordIndex];
      const sidechain = Math.min(1.0, Math.max(0.15, (barTime % beatSec) * 3.5));
      const pad = (
        Math.sin(2 * Math.PI * root * t) * 0.2 +
        Math.sin(2 * Math.PI * root * 1.5 * t) * 0.15 +
        Math.sin(2 * Math.PI * root * 2.0 * t) * 0.1
      ) * sidechain;

      left[i] = (kick + snare + hat + pad) * 0.7;
      right[i] = (kick + snare + hat * 0.8 + pad * 1.05) * 0.7;
    }
  } else {
    // Cyber Drop (Heavy Electronic / 128 BPM)
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const beatTime = t % beatSec;
      const barTime = t % barSec;

      // 4-on-the-floor Punchy Kick
      const kickFreq = Math.max(48, 190 * Math.exp(-beatTime * 40));
      const kick = Math.sin(2 * Math.PI * kickFreq * beatTime) * Math.exp(-beatTime * 10) * 0.85;

      // Sub Bassline (rolling 16th notes)
      const sixteenthSec = beatSec / 4;
      const sTime = t % sixteenthSec;
      const noteOffset = Math.floor(t / beatSec) % 8;
      const baseFreq = [55, 55, 65.41, 55, 73.42, 65.41, 55, 49][noteOffset];
      const sub = Math.sin(2 * Math.PI * baseFreq * t) * Math.exp(-sTime * 8) * 0.45;

      // Clap/Snare on beats 2 and 4
      let clap = 0;
      const beatIndex = Math.floor(barTime / beatSec);
      if (beatIndex === 1 || beatIndex === 3) {
        clap = (Math.random() * 2 - 1) * Math.exp(-beatTime * 18) * 0.4;
      }

      // Arpeggiated lead synth
      const arpFreq = baseFreq * (2 + ((Math.floor(t / (sixteenthSec)) % 4) * 0.5));
      const lead = (Math.sin(2 * Math.PI * arpFreq * t) + 0.3 * Math.sin(2 * Math.PI * arpFreq * 2 * t)) * 0.12 * Math.exp(-sTime * 14);

      // Hi-hat on the offbeat
      let hat = 0;
      if (beatTime > beatSec * 0.5) {
        const offTime = beatTime - beatSec * 0.5;
        hat = (Math.random() * 2 - 1) * Math.exp(-offTime * 50) * 0.2;
      }

      left[i] = (kick + sub + clap + lead + hat) * 0.75;
      right[i] = (kick + sub + clap + lead * 1.1 + hat * 0.9) * 0.75;
    }
  }

  return { buffer, info };
}
