import React from 'react';
import { Link } from './router';
import { SiteLayout, Section, Panel, CodeBlock, RefTable } from './SiteLayout';
import { Lightbulb, AlertTriangle } from 'lucide-react';

const TOC = [
  { id: 'getting-started', label: 'Start here' },
  { id: 'two-ways', label: 'Two ways to make visuals' },
  { id: 'audio-signal', label: 'How music turns into numbers' },
  { id: 'shaders', label: 'Writing a shader' },
  { id: 'shader-uniforms', label: 'Every value you can use' },
  { id: 'glsl-gotchas', label: 'Things that trip everyone up' },
  { id: 'scripting', label: 'Building your own 3D world' },
  { id: 'render-context', label: 'Everything ctx gives you' },
  { id: 'sandbox', label: 'What scripts may not do' },
  { id: 'exporting', label: 'Saving your video' },
];

/** Callout for practical advice. */
function Tip({ children }: { children: React.ReactNode }) {
  return (
    <Panel className="border-sky-500/25 bg-sky-950/20">
      <div className="flex gap-3">
        <Lightbulb size={15} className="text-sky-400 shrink-0 mt-0.5" />
        <div className="text-[13px] text-neutral-300 leading-relaxed">{children}</div>
      </div>
    </Panel>
  );
}

/** Callout for behavior that will surprise you if you don't know about it. */
function Warn({ children }: { children: React.ReactNode }) {
  return (
    <Panel className="border-amber-500/30 bg-amber-950/20">
      <div className="flex gap-3">
        <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
        <div className="text-[13px] text-amber-100/90 leading-relaxed">{children}</div>
      </div>
    </Panel>
  );
}

const FLOAT_UNIFORMS: string[][] = [
  ['uTime', 'A clock that counts up in seconds. This is what makes things move. The Speed slider is already baked in.'],
  ['uBass', 'How strong the low sounds are right now — kick drum, bass guitar. 0 is silence. Normally tops out around 2.5.'],
  ['uMid', 'How strong the middle sounds are — singing, guitar, piano. Same 0 to 2.5 range.'],
  ['uTreble', 'How strong the high sounds are — cymbals, hi-hats, sparkle. Same 0 to 2.5 range.'],
  ['uBeat', 'Jumps up on every drum hit, then quickly falls back to 0. Use it for flashes and kicks.'],
  ['uEnergy', 'How loud everything is put together. Good for overall brightness or size.'],
  ['uSpeed', 'The Speed slider on its own. uTime already includes it, so only use this if you want one thing running at its own pace.'],
  ['uIntensity', 'The Intensity slider. By convention, multiply your final brightness by it.'],
  ['uComplexity', 'The Complexity slider, starts at 3.0. By convention, use it for how many times a pattern repeats.'],
  ['uAudioReactivity', 'The Reactivity slider. Multiply your audio bits by this, or the slider will appear broken to the user.'],
  ['uMotionIntensity', 'How much movement, from the Motion panel.'],
  ['uMotionDistortion', 'How much warping, from the Motion panel.'],
  ['uCameraMovement', 'How much the camera drifts, from the Motion panel.'],
  ['uDepthParallax', 'How much the depth layers shift, from the Motion panel.'],
];

const COLOR_UNIFORMS: string[][] = [
  ['uPrimaryColor', 'vec3', 'Your main colour. Red, green and blue, each from 0 to 1.'],
  ['uSecondaryColor', 'vec3', 'Your second colour.'],
  ['uAccentColor', 'vec3', 'Your highlight colour. This is usually where beat flashes go.'],
  ['uResolution', 'vec2', 'How many pixels wide and tall the picture is. Use it to stop your circles looking like eggs on a wide screen.'],
];

const TEMPO_UNIFORMS: string[][] = [
  ['uTempo', 'The song speed in BPM (beats per minute). Falls back to 120.0 if the tempo has not been worked out yet.'],
  ['uBeatPhase', 'Where you are inside the current beat. Starts at 0.0 right on the beat and slides up to 1.0 just before the next one.'],
  ['uBarPhase', 'The same idea, but across a whole bar of 4 beats. 0.0 to 1.0.'],
  ['uTempoTime', 'A clock that counts beats instead of seconds. Movement built on this stays glued to the music.'],
  ['uBeatPulse', 'Like uBeat, but it fades away smoothly instead of snapping. Nicer for gentle pulsing.'],
];

const CONTEXT_AUDIO: string[][] = [
  ['ctx.bass', 'number', 'Low sounds right now. 0 to 2.5.'],
  ['ctx.mid', 'number', 'Middle sounds right now. 0 to 2.5.'],
  ['ctx.treble', 'number', 'High sounds right now. 0 to 2.5.'],
  ['ctx.energy', 'number', 'Everything together. 0 to 2.5.'],
  ['ctx.beatPulse', 'number', 'Spikes on each drum hit, then fades.'],
  ['ctx.frequencyData', 'Float32Array', 'The full list of every frequency, if you want to draw a spectrum yourself.'],
  ['ctx.waveform', 'Float32Array', 'The raw wiggly wave of the sound for this frame.'],
];

const CONTEXT_TIME: string[][] = [
  ['ctx.delta', 'number', 'How many seconds passed since the last frame. Multiply all your movement by this. See the warning below.'],
  ['ctx.elapsedTime', 'number', 'Seconds since your scene started.'],
  ['ctx.currentTime', 'number', 'How far into the song we are, in seconds.'],
  ['ctx.isPlaying', 'boolean', 'True while the music is playing.'],
];

const CONTEXT_TEMPO: string[][] = [
  ['ctx.bpm', 'number?', 'Song speed in beats per minute. May be missing at first.'],
  ['ctx.beatPhase', 'number?', 'Where you are inside the beat, 0 to 1.'],
  ['ctx.barPhase', 'number?', 'Where you are inside the bar, 0 to 1.'],
  ['ctx.tempoTime', 'number?', 'A clock counting beats instead of seconds.'],
  ['ctx.tempoPulse', 'number?', 'A smooth fade-out after each beat, 0 to 1.'],
  ['ctx.isDownbeat', 'boolean?', 'True on the first beat of each bar — the big one.'],
];

const CONTEXT_CONFIG: string[][] = [
  ['ctx.camera', 'PerspectiveCamera', 'The real camera. Read it freely. Only move it if you actually want to take over the camera.'],
  ['ctx.config', 'SceneConfig', 'The Scene sliders: speed, intensity, complexity, audioReactivity, colours, wireframe.'],
  ['ctx.motion', 'MotionConfig', 'The Motion panel values.'],
  ['ctx.effects', 'EffectsConfig', 'The post-processing settings.'],
  ['ctx.features', 'AudioFeatures', 'The complete analysis for this frame, including everything in the audio table above.'],
  ['ctx.targets', 'EvaluatedTargets', 'Ready-made values from the mapping engine — deformation, scalePulse, glowIntensity and friends.'],
];

const SHADOWED_GLOBALS = [
  'globalThis', 'window', 'document', 'localStorage', 'sessionStorage', 'indexedDB',
  'fetch', 'XMLHttpRequest', 'WebSocket', 'Worker', 'SharedWorker', 'navigator',
  'alert', 'confirm', 'prompt', 'location', 'history', 'parent', 'top', 'opener',
  'importScripts', 'WebAssembly', 'cookieStore', 'BroadcastChannel', 'EventSource',
];

const FRAGMENT_EXAMPLE = `uniform float uTime;
uniform float uBass;
uniform float uBeat;
uniform float uIntensity;
uniform float uComplexity;
uniform float uAudioReactivity;
uniform vec3 uPrimaryColor;
uniform vec3 uAccentColor;

varying vec2 vUv;

void main() {
  // vUv tells this pixel where it is: (0,0) is one corner, (1,1) the other.
  // Subtracting 0.5 moves the middle of the picture to zero, so our
  // rings can grow outwards from the centre.
  vec2 p = vUv - 0.5;

  // How far is this pixel from the middle?
  float dist = length(p);

  // sin() wiggles between -1 and 1 forever. Feeding it the distance makes
  // rings. Subtracting uTime makes those rings crawl outwards.
  float rings = sin(dist * uComplexity * 8.0 - uTime * 2.0);

  // sin() gives -1 to 1, but colours want 0 to 1. This squashes it.
  rings = rings * 0.5 + 0.5;

  // Now the music. Loud bass makes the rings brighter.
  // Always multiply audio by uAudioReactivity so the slider works.
  rings += uBass * uAudioReactivity * 0.4;

  // mix() blends two colours. 0.0 gives the first, 1.0 gives the second.
  vec3 col = mix(uPrimaryColor, uAccentColor, rings);

  // Flash on every drum hit, brightest in the middle and fading outwards.
  col += uAccentColor * uBeat * (1.0 - dist) * 0.6;

  // The final answer for this pixel: red, green, blue, and opacity.
  gl_FragColor = vec4(col * uIntensity, 1.0);
}`;

const VERTEX_EXAMPLE = `uniform float uTime;
uniform float uBass;
uniform float uMotionDistortion;
uniform float uAudioReactivity;

varying vec2 vUv;

void main() {
  // Hand the pixel position over to the fragment shader.
  vUv = uv;

  // "position" is where this corner of the shape currently sits.
  vec3 pos = position;

  // Two waves multiplied together make a bumpy, blobby pattern.
  float wave = sin(pos.x * 3.0 + uTime) * cos(pos.y * 3.0 + uTime * 0.7);

  // "normal" points straight out from the surface, like a pin stuck in a
  // balloon. Pushing along it inflates the shape instead of smearing it.
  pos += normal * wave * uBass * uAudioReactivity * uMotionDistortion * 0.25;

  // This last line is boilerplate: it turns your 3D point into a 2D
  // screen position. Copy it as-is unless you know you need something else.
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}`;

const SCRIPT_EXAMPLE = `// Your script must RETURN an object. Forget this and nothing happens.
return {

  // Runs ONCE when the world loads. Build your things here.
  init(group, renderer, scene, THREE) {
    // A ball made of triangles.
    const geom = new THREE.IcosahedronGeometry(1.6, 3);

    // How the surface looks: colour, glow, shininess.
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0369a1,
      metalness: 0.8,
      roughness: 0.2,
      wireframe: true,
    });

    // Save it on "this" so update() can reach it later.
    this.mesh = new THREE.Mesh(geom, mat);

    // Add it to "group", not to "scene". AudioFlow cleans up the group
    // for you when the world is swapped out.
    group.add(this.mesh);

    // Without a light, a MeshStandardMaterial shows up pure black.
    const light = new THREE.PointLight(0xffffff, 2.4, 24);
    light.position.set(4, 5, 6);
    group.add(light);
    this.light = light;
  },

  // Runs EVERY FRAME, about 60 times a second. Move things here.
  update(ctx, THREE) {
    // ctx.delta is how long the last frame took. Multiplying by it means
    // "spin this fast per SECOND" instead of "per frame". See the warning below.
    this.mesh.rotation.y += ctx.delta * (0.4 + ctx.mid * 0.8);
    this.mesh.rotation.x += ctx.delta * 0.15;

    // Bass swells the ball; each drum hit gives it an extra nudge.
    const scale = 1.0 + ctx.bass * 0.35 + ctx.beatPulse * 0.15;
    this.mesh.scale.setScalar(scale);

    // Cymbals shift the colour.
    this.mesh.material.color.setHSL(0.55 + ctx.treble * 0.1, 0.85, 0.6);

    // Louder music, brighter light.
    this.light.intensity = 2.0 + ctx.energy * 3.0;
  },

  // Optional. Tidy up anything you made outside the group.
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  },

  // Optional. Suggests where the camera should sit when this world loads.
  getCameraHint() {
    return { fov: 45, distance: 6.5 };
  },
};`;

const TEMPO_EXAMPLE = `update(ctx, THREE) {
  // isDownbeat is true only on the first beat of each bar — the big one.
  // Set the flash to full brightness the instant it lands.
  if (ctx.isDownbeat) {
    this.flash = 1.0;
  }

  // Then fade it out over time. Math.max stops it going below zero.
  // The "|| 0" covers the very first frame, before this.flash exists.
  this.flash = Math.max(0, (this.flash || 0) - ctx.delta * 2.5);

  // tempoTime counts BEATS, not seconds, so this spin stays locked to the
  // music. "??" means "use elapsedTime if the tempo is not known yet".
  const beats = ctx.tempoTime ?? ctx.elapsedTime;
  this.mesh.rotation.z = beats * 0.25;

  this.mesh.material.emissiveIntensity = 0.3 + this.flash * 2.0;
}`;

export function DocsPage() {
  return (
    <SiteLayout
      title="Documentation"
      description="Learn AudioFlow from zero: how audio becomes numbers, how to write GLSL shaders, how to script your own 3D worlds, and how to export video."
      heading="Documentation"
      intro="How to use AudioFlow, and how to build your own visuals inside it. No experience assumed — every idea is explained the first time it shows up."
    >
      <nav className="mb-14 rounded-xl border border-[#1f2535] bg-[#0e1117] p-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">
          On this page
        </div>
        <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
          {TOC.map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className="text-[13px] text-neutral-400 hover:text-sky-300 transition"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* ---------------------------------------------------------------- */}
      <Section id="getting-started" title="Start here">
        <p>
          AudioFlow turns a song into a video. It all happens inside your browser — nothing is
          uploaded anywhere, and there is nothing to install.
        </p>
        <p>Making your first video takes four steps:</p>
        <ol className="list-decimal pl-5 space-y-2 marker:text-neutral-600">
          <li>
            <strong className="text-neutral-300">Give it a song.</strong> Drag in an MP3, WAV, OGG,
            M4A or FLAC file, or click one of the demo tracks to skip straight ahead. AudioFlow
            listens to the whole song first, so the visuals know what is coming.
          </li>
          <li>
            <strong className="text-neutral-300">Pick a look.</strong> Choose one of the built-in
            worlds, a shader from the library, or something you wrote yourself.
          </li>
          <li>
            <strong className="text-neutral-300">Turn the knobs.</strong> The Scene panel changes
            Speed, Intensity, Complexity, Reactivity and the three colours. The Motion panel
            changes how much everything moves. Audio focus lets you say "care mostly about the
            bass" — or the mids, highs, or beat.
          </li>
          <li>
            <strong className="text-neutral-300">Save it.</strong> Open the export dialog, pick a
            size and frame rate, and hit render. The music is included in the file automatically.
          </li>
        </ol>
        <Tip>
          Keep the preview small while you are experimenting, then export big at the end. The two
          are completely separate — a preview that stutters does not mean your exported video will.
        </Tip>
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section id="two-ways" title="Two ways to make visuals">
        <p>
          Before going further, it helps to know there are two different tools here, and they are
          good at different things.
        </p>

        <div className="grid sm:grid-cols-2 gap-4">
          <Panel>
            <div className="text-neutral-200 font-medium text-sm mb-2">Shaders — painting</div>
            <p className="text-[13px] leading-relaxed">
              You write a tiny recipe that decides the colour of <em>one pixel</em>. The graphics
              card runs your recipe for every pixel on screen at the same time — millions of
              them.
            </p>
            <p className="text-[13px] leading-relaxed mt-2">
              Brilliant for glowing patterns, ripples, tunnels and colour. Extremely fast. But a
              shader cannot make a <em>thing</em> — there are no objects to move around, only
              colours.
            </p>
          </Panel>

          <Panel>
            <div className="text-neutral-200 font-medium text-sm mb-2">Scripts — building</div>
            <p className="text-[13px] leading-relaxed">
              You write normal JavaScript that builds real 3D objects: balls, boxes, lights, a
              thousand floating dots. Then you move them around each frame.
            </p>
            <p className="text-[13px] leading-relaxed mt-2">
              Brilliant when you want actual things with positions you can control. Slower than a
              shader, because now the computer is tracking objects instead of just colouring.
            </p>
          </Panel>
        </div>

        <p>
          A rough rule: if you can describe it as <em>"a pattern"</em>, reach for a shader. If you
          can describe it as <em>"a bunch of stuff"</em>, reach for a script.
        </p>
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section id="audio-signal" title="How music turns into numbers">
        <p>
          Everything reactive in AudioFlow works the same way underneath, so this section is worth
          reading even if you only care about one of the two tools.
        </p>
        <p>
          Many times a second, AudioFlow takes a tiny slice of the song and asks: how much of this
          slice is low sounds, how much is middle, how much is high? It sorts them into three
          buckets:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 marker:text-neutral-600">
          <li>
            <strong className="text-neutral-300">Bass</strong> — the deep stuff. Kick drum, bass
            guitar, the thump you feel in your chest.
          </li>
          <li>
            <strong className="text-neutral-300">Mid</strong> — the middle. Voices, guitars,
            piano. Most of the actual tune lives here.
          </li>
          <li>
            <strong className="text-neutral-300">Treble</strong> — the top. Cymbals, hi-hats, the
            crisp sparkly bits.
          </li>
        </ul>
        <p>
          Each bucket becomes one number that you can use in your code. Silence is 0. Louder means
          bigger.
        </p>

        <Warn>
          <strong className="text-amber-200">These numbers do not stop at 1.</strong> They go up to
          about <strong>2.5</strong>. This surprises nearly everyone, because most things in
          graphics run 0 to 1.
          <br />
          <br />
          A quiet moment sits near 0. A normal loud moment sits around 0.5 to 1.2. A very loud,
          heavily produced track can push near the top. So if you write{' '}
          <code className="font-mono">colour * uBass</code> and the screen turns into a white
          blob, that is why — you just multiplied your colour by 2.5. Scale it down, or use{' '}
          <code className="font-mono">clamp()</code>.
        </Warn>

        <p>
          There is one more wrinkle. The audio focus modes deliberately exaggerate one bucket and
          quiet the others. In Bass focus the ceiling rises to <strong>3.5</strong>, and Beat focus
          can reach <strong>3.8</strong>. If your effect looks perfect normally but blows out the
          moment someone picks a focus mode, this is the reason.
        </p>
        <p>
          Alongside the three buckets, AudioFlow also spots individual drum hits (that becomes the
          "beat" value) and works out the song's tempo, so you can sync things to the actual beat
          grid rather than chasing the loudness.
        </p>
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section id="shaders" title="Writing a shader">
        <p>
          A shader is a small program that runs on your graphics card. The thing that makes it feel
          strange at first is this:
        </p>
        <Panel className="border-sky-500/25">
          <p className="text-[13px] text-neutral-300 leading-relaxed">
            Your code runs <strong className="text-white">once for every single pixel</strong>,
            all at the same time. Each run knows only where its own pixel is. It cannot see the
            pixel next door, it cannot remember the last frame, and it cannot loop over "all the
            pixels". It answers one question, for one dot: <em>what colour are you?</em>
          </p>
        </Panel>
        <p>
          That restriction is exactly why shaders are so fast — a graphics card can answer millions
          of those little questions at once.
        </p>

        <p className="pt-2 text-neutral-300 font-medium">The two halves</p>
        <p>
          Every shader comes as a pair, and AudioFlow gives you both to edit:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 marker:text-neutral-600">
          <li>
            The <strong className="text-neutral-300">vertex shader</strong> moves the corners of
            the shape. Think of poking a balloon to change its form.
          </li>
          <li>
            The <strong className="text-neutral-300">fragment shader</strong> decides the colours.
            Think of painting that balloon once its shape is settled.
          </li>
        </ul>
        <p>
          You can apply them to a plane, sphere, torus or cylinder. Your edits recompile as you
          type, and if you make a mistake the last working version stays on screen with the error
          shown — the view will not go black on you.
        </p>

        <p className="pt-2 text-neutral-300 font-medium">Words you will meet</p>
        <RefTable
          columns={['Word', 'What it means']}
          rows={[
            ['uniform', 'A value handed to you from outside that is the same for every pixel — like uTime or uBass. You cannot change it, only read it.'],
            ['varying', 'A value the vertex shader calculates and passes down to the fragment shader. Declare it in both files, with the same name and type.'],
            ['vec2 / vec3 / vec4', 'A group of 2, 3 or 4 numbers held together. A colour is a vec3 (red, green, blue). A position on screen is a vec2.'],
            ['vUv', 'Where this pixel sits on the surface. Runs from 0 to 1 across and down. The most useful value you have.'],
            ['gl_FragColor', 'The answer. Set this to the final colour of the pixel, as a vec4: red, green, blue, opacity.'],
          ]}
        />

        <p className="pt-4 text-neutral-300 font-medium">A fragment shader, line by line</p>
        <p>This draws coloured rings that pulse with the bass and flash on the beat.</p>
        <CodeBlock>{FRAGMENT_EXAMPLE}</CodeBlock>

        <p className="pt-2 text-neutral-300 font-medium">Moving the shape itself</p>
        <p>
          The example above only paints. To make the surface physically bulge, you change the
          corners in the vertex shader instead.
        </p>
        <CodeBlock>{VERTEX_EXAMPLE}</CodeBlock>

        <Tip>
          You must declare every uniform you use at the top of the file — using one you did not
          declare is an error. The other way round is harmless: declaring one you never use costs
          you nothing, and AudioFlow quietly skips any uniform your shader does not mention.
        </Tip>
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section id="shader-uniforms" title="Every value you can use">
        <p>
          These are handed to your shader automatically, fresh every frame. Pick the ones you want
          and declare them at the top of your file.
        </p>

        <p className="pt-2 text-neutral-300 font-medium">
          Music and knobs — all of these are a single{' '}
          <code className="font-mono text-sky-300">float</code>
        </p>
        <RefTable columns={['Name', 'What it gives you']} rows={FLOAT_UNIFORMS} />

        <p className="pt-4 text-neutral-300 font-medium">Colours and screen size</p>
        <RefTable columns={['Name', 'Type', 'What it gives you']} rows={COLOR_UNIFORMS} />

        <p className="pt-4 text-neutral-300 font-medium">
          Staying in time with the beat — all{' '}
          <code className="font-mono text-sky-300">float</code>
        </p>
        <p>
          The values above react to <em>loudness</em>, which is responsive but a bit jittery. These
          react to the <em>beat grid</em>, which is steadier and lands on the music.
        </p>
        <RefTable columns={['Name', 'What it gives you']} rows={TEMPO_UNIFORMS} />

        <Tip>
          <strong className="text-neutral-200">A common mistake:</strong>{' '}
          <code className="font-mono text-sky-300">uTime</code> already has the Speed slider
          multiplied in. Writing{' '}
          <code className="font-mono text-sky-300">uTime * uSpeed</code> applies it a second time,
          so the slider suddenly feels wildly oversensitive. Use one or the other, not both.
        </Tip>
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section id="glsl-gotchas" title="Things that trip everyone up">
        <p>
          Shaders are written in a language called GLSL. It looks a lot like JavaScript, which is
          precisely the problem — it is far fussier than it appears, and it fails in ways that are
          hard to read. Here is the short list of what actually catches people.
        </p>

        <Warn>
          <strong className="text-amber-200">Your code is edited before it runs.</strong> AudioFlow
          rewrites your shader on the way to the graphics card. It is trying to help, but you
          should know it happens:
          <ul className="list-disc pl-5 mt-2 space-y-1.5">
            <li>
              <strong>Whole numbers get a decimal point added.</strong>{' '}
              <code className="font-mono">float x = 20;</code> quietly becomes{' '}
              <code className="font-mono">float x = 20.0;</code>. This is why some errors you would
              expect never turn up.
            </li>
            <li>
              <strong>
                Anything written after <code className="font-mono">void main()</code> ends is
                deleted
              </strong>{' '}
              — unless it is a complete function. So if you paste a snippet at the bottom of the
              file and it does absolutely nothing, it was thrown away. Move it above{' '}
              <code className="font-mono">void main()</code> and it will work.
            </li>
          </ul>
        </Warn>

        <p className="pt-2 text-neutral-300 font-medium">The usual suspects</p>
        <ul className="list-disc pl-5 space-y-2 marker:text-neutral-600">
          <li>
            <strong className="text-neutral-300">Whole numbers and decimals refuse to mix.</strong>{' '}
            In GLSL, <code className="font-mono text-sky-300">2</code> and{' '}
            <code className="font-mono text-sky-300">2.0</code> are different types, and it will
            not combine them. <code className="font-mono text-sky-300">1.0 / 2</code> is an error.{' '}
            <code className="font-mono text-sky-300">1.0 / 2.0</code> is fine. Write the{' '}
            <code className="font-mono text-sky-300">.0</code> yourself and save yourself the
            trouble.
          </li>
          <li>
            <strong className="text-neutral-300">Loops need to know their length up front.</strong>{' '}
            You cannot write{' '}
            <code className="font-mono text-sky-300">for (int i = 0; i &lt; int(uComplexity); i++)</code>{' '}
            because <code className="font-mono text-sky-300">uComplexity</code> changes while it
            runs. Loop a fixed number of times instead, and use{' '}
            <code className="font-mono text-sky-300">break</code> to stop early.
          </li>
          <li>
            <strong className="text-neutral-300">
              A <code className="font-mono">varying</code> must be declared twice.
            </strong>{' '}
            Same name, same type, in both the vertex and the fragment shader. Miss one and nothing
            compiles.
          </li>
          <li>
            <strong className="text-neutral-300">You cannot name a variable twice.</strong> Pasting
            two snippets that both declare{' '}
            <code className="font-mono text-sky-300">float rays</code> breaks the shader. Rename
            one.
          </li>
          <li>
            <strong className="text-neutral-300">Dividing by zero turns everything black.</strong>{' '}
            Same for <code className="font-mono text-sky-300">sqrt()</code> of a negative number.
            The maths produces "not a number", and it spreads. If your screen goes black all at
            once, look for a division where the bottom can reach zero — then use{' '}
            <code className="font-mono text-sky-300">max(dist, 0.001)</code> to keep it safe.
          </li>
          <li>
            <strong className="text-neutral-300">Remember the audio goes above 1.</strong> Worth
            repeating, because it is the most common cause of a blown-out white screen.
          </li>
        </ul>
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section id="scripting" title="Building your own 3D world">
        <p>
          When you want real objects rather than patterns, write a custom world. This is normal
          JavaScript using Three.js, a popular 3D library. AudioFlow runs it for you and hands you
          the music.
        </p>
        <p>
          There is no setup and nothing to import. You write the body of the code, and{' '}
          <code className="font-mono text-sky-300">THREE</code> is already there waiting. The only
          hard rule is that your script must{' '}
          <code className="font-mono text-sky-300">return</code> an object containing at least{' '}
          <code className="font-mono text-sky-300">init</code> and{' '}
          <code className="font-mono text-sky-300">update</code>.
        </p>

        <RefTable
          columns={['You write', 'It runs', 'You use it to']}
          rows={[
            [
              'init(group, renderer, scene, THREE)',
              'Once, at the start',
              'Build your objects and add them to group. Save them on this so update can find them later.',
            ],
            [
              'update(ctx, THREE)',
              'Every frame, ~60x a second',
              'Read the music from ctx and move things. Multiply movement by ctx.delta.',
            ],
            [
              'dispose()',
              'When leaving — optional',
              'Clean up anything you made outside of group.',
            ],
            [
              'getCameraHint()',
              'At the start — optional',
              'Suggest where the camera should sit, with fov, distance and target.',
            ],
          ]}
        />

        <p className="pt-4 text-neutral-300 font-medium">A complete world you can paste in</p>
        <p>A glowing wireframe ball that grows with the bass and changes colour with the cymbals.</p>
        <CodeBlock>{SCRIPT_EXAMPLE}</CodeBlock>

        <Tip>
          Always add your objects to <code className="font-mono text-sky-300">group</code>, never
          straight to <code className="font-mono text-sky-300">scene</code>. Think of the group as
          a box with your name on it — when the world closes, AudioFlow throws the whole box away
          for you. Anything you left outside the box may hang around and slowly eat memory.
        </Tip>

        <Warn>
          <strong className="text-amber-200">
            Always multiply movement by <code className="font-mono">ctx.delta</code>.
          </strong>
          <br />
          <br />
          Writing <code className="font-mono">rotation.y += 0.01</code> means "turn a bit each
          frame". But frames are not always the same length — your preview might run at 60 frames
          a second while your export runs at 30. Same code, half the speed. Your video comes out
          wrong.
          <br />
          <br />
          Writing <code className="font-mono">rotation.y += ctx.delta * 0.6</code> means "turn 0.6
          per second", which is true no matter how fast frames arrive. This is the single most
          common reason an export does not match the preview.
        </Warn>

        <p className="pt-2 text-neutral-300 font-medium">Landing exactly on the beat</p>
        <p>
          Reacting to <code className="font-mono text-sky-300">ctx.bass</code> follows the
          loudness, which feels alive but wobbles. When you want something to hit precisely on the
          beat — a flash, a snap, a jump — use the tempo values instead.
        </p>
        <CodeBlock>{TEMPO_EXAMPLE}</CodeBlock>
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section id="render-context" title="Everything ctx gives you">
        <p>
          <code className="font-mono text-sky-300">ctx</code> is the parcel of information handed
          to your <code className="font-mono text-sky-300">update</code> function every single
          frame. This is your entire connection to the music.
        </p>

        <p className="pt-2 text-neutral-300 font-medium">The music</p>
        <RefTable columns={['Name', 'Type', 'What it gives you']} rows={CONTEXT_AUDIO} />

        <p className="pt-4 text-neutral-300 font-medium">Time</p>
        <RefTable columns={['Name', 'Type', 'What it gives you']} rows={CONTEXT_TIME} />

        <p className="pt-4 text-neutral-300 font-medium">Tempo</p>
        <RefTable columns={['Name', 'Type', 'What it gives you']} rows={CONTEXT_TEMPO} />
        <p className="text-[13px] text-neutral-500">
          These have a question mark on their type because the tempo takes a moment to work out, so
          early on they may be missing. Write{' '}
          <code className="font-mono text-sky-300">ctx.bpm ?? 120</code> — meaning "use 120 if it
          is not ready yet" — rather than assuming they are there.
        </p>

        <p className="pt-4 text-neutral-300 font-medium">Settings and extras</p>
        <RefTable columns={['Name', 'Type', 'What it gives you']} rows={CONTEXT_CONFIG} />
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section id="sandbox" title="What scripts may not do">
        <p>
          Custom scripts run inside a sandbox — a deliberately limited space. There are two reasons
          for this. It stops a script you copied from the internet reading your data or sending
          anything anywhere, and it stops a buggy script breaking the rest of the app.
        </p>
        <p>
          The good news is that breaking these rules gives you a clear error message straight away,
          rather than something weird happening later.
        </p>

        <p className="pt-2 text-neutral-300 font-medium">Refused before your script even starts</p>
        <p>
          These are ways of escaping a sandbox, so they are blocked outright with{' '}
          <em>"Script contains restricted property or constructor access pattern."</em>
        </p>
        <ul className="list-disc pl-5 space-y-1.5 marker:text-neutral-600">
          <li><code className="font-mono text-sky-300">eval(</code></li>
          <li><code className="font-mono text-sky-300">Function(</code></li>
          <li><code className="font-mono text-sky-300">.constructor</code> or <code className="font-mono text-sky-300">['constructor']</code></li>
          <li><code className="font-mono text-sky-300">__proto__</code></li>
          <li><code className="font-mono text-sky-300">Object.setPrototypeOf</code></li>
        </ul>

        <p className="pt-4 text-neutral-300 font-medium">Emptied out</p>
        <p>
          These names still exist, but they are all empty, so touching anything on one causes an
          error. In plain terms: a custom world has{' '}
          <strong className="text-neutral-300">no internet access, no access to saved data, and
          no access to the web page</strong> around it.
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {SHADOWED_GLOBALS.map((g) => (
            <code
              key={g}
              className="px-2 py-1 rounded bg-[#0b0d13] border border-[#1f2535] font-mono text-[11px] text-neutral-400"
            >
              {g}
            </code>
          ))}
        </div>

        <p className="pt-4 text-neutral-300 font-medium">The shape your script must have</p>
        <p>
          It has to return an object, and that object needs both{' '}
          <code className="font-mono text-sky-300">init</code> and{' '}
          <code className="font-mono text-sky-300">update</code> as functions. Leave one out and
          the error will tell you exactly which one is missing.
        </p>

        <Warn>
          The sandbox stops a script <em>stealing</em> or <em>breaking</em> things. It does{' '}
          <strong className="text-amber-200">not</strong> stop a script doing too much work. A loop
          with no end will freeze the tab, and asking for millions of particles can crash your
          graphics driver. Read through anything you paste from a source you do not trust.
        </Warn>

        <p className="pt-2">
          One practical consequence: because there is no{' '}
          <code className="font-mono text-sky-300">document</code> and no internet, you cannot load
          an image or a 3D model file from inside a script. Build your shapes and patterns in code
          instead, or create textures from raw numbers with{' '}
          <code className="font-mono text-sky-300">DataTexture</code>.
        </p>
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section id="exporting" title="Saving your video">
        <p>
          Exporting does not record your screen. It rebuilds the video one frame at a time, giving
          each frame exactly the right moment in the song, then stitches them together with the
          music.
        </p>
        <p>
          That is why a slow computer does not produce a wonky video. It just takes longer. The
          finished file lands on the beat either way.
        </p>

        <RefTable
          columns={['Size', 'Frames per second', 'What it is']}
          rows={[
            ['1080p — 1920 × 1080', '30 / 60', 'Full HD. The safe choice, and the only size that offers 60 fps.'],
            ['1440p — 2560 × 1440', '30', '2K. Sharper, with about 1.8× as many pixels to draw.'],
          ]}
        />

        <p className="pt-4">
          <strong className="text-neutral-300">Why no 60 fps at 1440p?</strong> Every frame gets a
          time budget. Bigger frames take longer to draw, and at 1440p with 60 fps there is not
          enough room — frames start getting dropped. A dropped frame does not just look slightly
          worse, it nudges the visuals out of step with the music, which is very noticeable. So the
          option is simply not offered. If you pick 60 fps and then switch to 1440p, you will be
          moved down to 30 automatically.
        </p>
        <p>
          <strong className="text-neutral-300">Where is 4K?</strong> Hidden for now. Each 4K frame
          has four times the pixels of 1080p, and it will come back once it has been properly
          tested at that size.
        </p>

        <p className="pt-2 text-neutral-300 font-medium">Which file type?</p>
        <p>
          Pick <strong className="text-neutral-300">MP4</strong> unless you have a reason not to —
          it plays everywhere and every platform accepts it. WebM is there for the cases where you
          specifically need it. Quality settings are chosen for you based on the size and frame
          rate.
        </p>

        <Tip>
          Leave the tab visible while it exports. Browsers deliberately slow down tabs hiding in
          the background, which will drag your export out much longer than it needs to be.
        </Tip>
      </Section>

      {/* ---------------------------------------------------------------- */}
      <Section title="Still stuck?">
        <p>
          If something here is confusing, wrong, or missing — or your shader still refuses to
          compile — send it over through the{' '}
          <Link to="/contact" className="text-sky-400 hover:text-sky-300 underline">
            contact form
          </Link>
          . Include what you tried and any error message you saw.
        </p>
      </Section>
    </SiteLayout>
  );
}
