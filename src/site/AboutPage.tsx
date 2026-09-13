import { Link } from './router';
import { SiteLayout, Section, Panel } from './SiteLayout';
import { Music4, Cpu, Code2, Download, ShieldCheck, Share2 } from 'lucide-react';

const CAPABILITIES = [
  {
    icon: Music4,
    title: 'Real audio analysis',
    body: 'A 1024-point FFT splits your track into bass, low-mid, mid, high-mid and treble bands, with onset detection and BPM tracking driving the motion.',
  },
  {
    icon: Cpu,
    title: '11 visual worlds',
    body: 'Orbital, Liquid Spectrum, Neon Tunnel, Black Hole, Particle Universe and more — each a hand-built Three.js scene reacting to its own slice of the spectrum.',
  },
  {
    icon: Code2,
    title: 'Open to code',
    body: 'Seven GLSL shader templates you can fork and edit live, plus a sandboxed Three.js scripting layer for building entirely new worlds.',
  },
  {
    icon: Download,
    title: 'Studio-grade export',
    body: 'WebCodecs-backed MP4 and WebM export up to 1440p with the audio muxed in, rendered frame-by-frame so motion stays locked to the beat.',
  },
  {
    icon: ShieldCheck,
    title: 'Your audio stays put',
    body: 'Analysis, rendering and encoding all run in your browser. Your track is never uploaded — projects live in local IndexedDB storage.',
  },
  {
    icon: Share2,
    title: 'No install, no account',
    body: 'Everything runs on Web Audio, WebGL and WebCodecs. Open a tab, drop in a file, start working.',
  },
];

export function AboutPage() {
  return (
    <SiteLayout
      title="About"
      description="AudioFlow is a browser-based motion design tool that turns any audio track into cinematic, audio-reactive visuals using WebGL shaders and real-time Web Audio analysis."
      heading="Turning music into motion."
      intro="AudioFlow is a browser-based motion design engine for anyone who has ever wanted their track to look like it sounds."
    >
      <Section title="What it is">
        <p>
          Most visualizers give you a preset and a colour picker. AudioFlow gives you the actual
          signal — five frequency bands, spectral flux, beat phase and tempo — and lets you wire
          any of it to anything on screen.
        </p>
        <p>
          It runs entirely in the browser. There is no upload step, no render queue and no account.
          You drop in an audio file, pick a world, tune how it reacts, and export a video file.
        </p>
      </Section>

      <Section title="What it does">
        <div className="grid sm:grid-cols-2 gap-4">
          {CAPABILITIES.map(({ icon: Icon, title, body }) => (
            <Panel key={title}>
              <div className="flex items-center gap-2.5 mb-2">
                <Icon size={16} className="text-sky-400 shrink-0" />
                <h3 className="text-sm font-semibold text-white">{title}</h3>
              </div>
              <p className="text-[13px] text-neutral-400 leading-relaxed">{body}</p>
            </Panel>
          ))}
        </div>
      </Section>

      <Section title="Built on the open web">
        <p>
          AudioFlow is a Three.js and WebGL application driven by the Web Audio API, with video
          encoding handled by WebCodecs and muxed in-browser. No proprietary runtime, no plugin,
          no server-side rendering — the whole pipeline is standard browser technology.
        </p>
        <p>
          That constraint is deliberate. It means the tool stays fast, keeps your audio on your
          own machine, and can be extended by anyone who knows GLSL or Three.js.
        </p>
      </Section>

      <Section title="Start here">
        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            to="/editor"
            className="px-5 py-2.5 rounded-lg bg-sky-500 text-black text-sm font-semibold hover:bg-sky-400 transition text-center"
          >
            Launch Motion Studio
          </Link>
          <Link
            to="/docs"
            className="px-5 py-2.5 rounded-lg bg-[#131620] border border-[#212736] text-sm font-medium text-neutral-300 hover:text-white hover:border-neutral-500 transition text-center"
          >
            Read the documentation
          </Link>
        </div>
      </Section>
    </SiteLayout>
  );
}
