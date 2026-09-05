export type ShaderTemplateId =
  | 'pulse'
  | 'flow'
  | 'geometric'
  | 'cyber-grid'
  | 'neon-plasma'
  | 'quantum-vortex';

export interface ShaderTemplateDefinition {
  id: ShaderTemplateId;
  name: string;
  category: string;
  tagline: string;
  description: string;
  audioSignature: string;
  geometryType: 'plane' | 'sphere' | 'torus' | 'cylinder';
  defaultParams: {
    speed: number;
    intensity: number;
    audioReactivity: number;
    complexity: number;
    wireframe: boolean;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
  };
  vertexShader: string;
  fragmentShader: string;
}

// Common Simplex Noise GLSL utility chunk
const NOISE_GLSL = `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                     -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy) );
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
        + i.x + vec3(0.0, i1.x, 1.0 ));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m;
  m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm(vec2 p) {
  float f = 0.0;
  float w = 0.5;
  for (int i = 0; i < 4; i++) {
    f += w * snoise(p);
    p *= 2.02;
    w *= 0.5;
  }
  return f;
}
`;

export const SHADER_TEMPLATES: ShaderTemplateDefinition[] = [
  // 1. PULSE TEMPLATE
  {
    id: 'pulse',
    name: 'Pulse Shockwave',
    category: 'Shockwave Dynamics',
    tagline: 'Concentric audio shockwaves, chromatic aberration ripples, and beat-reactive core flashes.',
    description: 'Dynamic GLSL distance-field shockwaves propagating outward from the origin. Beat triggers radial chromatic dispersion, bass drives deep expansion rings, and treble generates high-frequency interference spikes.',
    audioSignature: 'Beat: Radial Shockwave & Flash • Bass: Core Ring Scale • Treble: Chromatic Rays',
    geometryType: 'plane',
    defaultParams: {
      speed: 1.0,
      intensity: 1.3,
      audioReactivity: 1.4,
      complexity: 3.0,
      wireframe: false,
      primaryColor: '#0284c7',   // Ocean sky blue
      secondaryColor: '#6366f1', // Indigo
      accentColor: '#f43f5e',    // Electric rose
    },
    vertexShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uBeat;
      uniform float uSpeed;
      uniform float uAudioReactivity;

      varying vec2 vUv;
      varying vec3 vPosition;
      varying float vDisplacement;

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Radial distance from center in object space
        float r = length(pos.xy);

        // Undulating ripples travelling outwards
        float wave = sin(r * 4.0 - uTime * 3.0 * uSpeed) * (0.2 + uBass * 0.4 * uAudioReactivity);
        float shock = exp(-abs(r - mod(uTime * 2.0 * uSpeed, 5.0))) * uBeat * 0.8 * uAudioReactivity;

        pos.z += (wave + shock) * 0.8;
        vDisplacement = pos.z;
        vPosition = pos;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uEnergy;
      uniform float uIntensity;
      uniform float uSpeed;
      uniform float uAudioReactivity;
      uniform float uComplexity;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying vec3 vPosition;
      varying float vDisplacement;

      ${NOISE_GLSL}

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float r = length(uv);
        float angle = atan(uv.y, uv.x);

        // Core pulsating shockwaves
        float ringFreq = 12.0 * uComplexity;
        float waveSpeed = uTime * 4.0 * uSpeed;
        
        // Chromatic dispersion offsets
        float dispersion = (uBeat * 0.04 + uBass * 0.02) * uAudioReactivity;
        float ringR = sin((r + dispersion) * ringFreq - waveSpeed - uBeat * 3.0);
        float ringG = sin(r * ringFreq - waveSpeed - uBeat * 3.0);
        float ringB = sin((r - dispersion) * ringFreq - waveSpeed - uBeat * 3.0);

        // Radial light rays driven by treble and mid frequencies
        float rays = pow(abs(sin(angle * (6.0 + floor(uComplexity * 2.0)) + uTime * uSpeed)), 6.0) 
                   * (0.3 + uTreble * 1.5 * uAudioReactivity);

        // Center glowing energy core
        float coreRadius = 0.25 + uBass * 0.25 * uAudioReactivity + uBeat * 0.15;
        float coreGlow = smoothstep(coreRadius, 0.0, r) * (1.2 + uBeat * 1.5);

        // Outer glow falloff
        float vignette = smoothstep(1.4, 0.2, r);

        // Assemble colors
        vec3 col = vec3(0.0);
        col += uPrimaryColor * (ringG * 0.5 + 0.5) * (1.0 - r * 0.5);
        col.r += ringR * uAccentColor.r * 0.6;
        col.b += ringB * uSecondaryColor.b * 0.6;
        col += uAccentColor * rays * (1.0 - smoothstep(0.0, 1.2, r));
        col += mix(uPrimaryColor, vec3(1.0), 0.6) * coreGlow;

        // Beat flash surge
        col += uAccentColor * uBeat * 0.4 * uIntensity;

        // Overall intensity & vignette
        col *= vignette * uIntensity;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  },

  // 2. FLOW TEMPLATE
  {
    id: 'flow',
    name: 'Liquid Flow Field',
    category: 'Fluid Dynamics',
    tagline: 'Multi-octave fluid curl noise, undulating currents, and audio-driven spectral caustics.',
    description: '3D domain-warping fluid simulation in GLSL. Bass creates deep undulating oceanic swells, mid-range harmonics drive horizontal and diagonal turbulent currents, and treble generates iridescent surface caustics.',
    audioSignature: 'Bass: Swell Amplitude • Mid: Turbulent Vectors • Treble: Shimmer Caustics',
    geometryType: 'plane',
    defaultParams: {
      speed: 0.9,
      intensity: 1.2,
      audioReactivity: 1.3,
      complexity: 2.8,
      wireframe: false,
      primaryColor: '#06b6d4',   // Cyan
      secondaryColor: '#3b82f6', // Electric Blue
      accentColor: '#a855f7',    // Vivid Purple
    },
    vertexShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uSpeed;
      uniform float uAudioReactivity;
      uniform float uComplexity;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying float vDisplacement;

      ${NOISE_GLSL}

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Multi-frequency vertex fluid displacement
        vec2 p = uv * (2.5 + uComplexity * 0.5);
        float t = uTime * 0.6 * uSpeed;

        float n1 = snoise(p + vec2(t, t * 0.8));
        float n2 = snoise(p * 2.0 - vec2(t * 1.2, -t));

        float bassDisplace = n1 * (0.4 + uBass * 0.9 * uAudioReactivity);
        float midDisplace = n2 * (0.2 + uMid * 0.6 * uAudioReactivity);
        float beatSurge = snoise(p * 4.0 + t) * uBeat * 0.3 * uAudioReactivity;

        float totalDisplace = bassDisplace + midDisplace + beatSurge;
        pos.z += totalDisplace;
        vDisplacement = totalDisplace;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uIntensity;
      uniform float uSpeed;
      uniform float uAudioReactivity;
      uniform float uComplexity;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying float vDisplacement;

      ${NOISE_GLSL}

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float t = uTime * 0.4 * uSpeed;

        // Domain Warping: f(p) = fbm(p + fbm(p + fbm(p)))
        vec2 q = vec2(
          fbm(uv * uComplexity + vec2(0.0, 0.0) + t),
          fbm(uv * uComplexity + vec2(5.2, 1.3) + t * 0.8)
        );

        vec2 r = vec2(
          fbm(uv * uComplexity + 4.0 * q + vec2(1.7, 9.2) + 0.15 * t + uBass * uAudioReactivity * 0.5),
          fbm(uv * uComplexity + 4.0 * q + vec2(8.3, 2.8) + 0.126 * t + uMid * uAudioReactivity * 0.5)
        );

        float f = fbm(uv * uComplexity + 4.0 * r + t);

        // Fluid color gradient interpolation
        vec3 col = mix(uSecondaryColor, uPrimaryColor, clamp((f * f) * 4.0, 0.0, 1.0));
        col = mix(col, uAccentColor, clamp(length(q) * 0.8, 0.0, 1.0));
        col = mix(col, vec3(1.0), clamp(length(r.x) * (0.3 + uTreble * 0.8 * uAudioReactivity), 0.0, 1.0));

        // Edge caustics and highlights from displacement
        float caustic = pow(clamp(vDisplacement * 1.5 + 0.5, 0.0, 1.0), 3.0);
        col += uAccentColor * caustic * (0.6 + uTreble * 1.2);

        // Beat pulse illumination
        col += uPrimaryColor * uBeat * 0.35 * uAudioReactivity;

        // Smooth vignetted border
        float d = length(uv);
        col *= smoothstep(1.3, 0.4, d) * uIntensity;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  },

  // 3. GEOMETRIC TEMPLATE
  {
    id: 'geometric',
    name: 'Sacred Geometric Morph',
    category: 'Sacred Topology',
    tagline: 'Audio-sliced kaleidoscopic symmetry, sacred polyhedral folds, and laser wireframe facets.',
    description: 'Dynamic polar symmetry folding and polyhedral distance functions. Audio shifts the rotational symmetry order, bass expands kaleidoscopic petals, mid frequencies twist the geometric coordinate field, and beat triggers neon edge illumination.',
    audioSignature: 'Mid: Coordinate Twist • Bass: Symmetry Order & Scale • Beat: Neon Wireframe',
    geometryType: 'sphere',
    defaultParams: {
      speed: 1.1,
      intensity: 1.4,
      audioReactivity: 1.5,
      complexity: 3.2,
      wireframe: false,
      primaryColor: '#f59e0b',   // Golden Amber
      secondaryColor: '#ec4899', // Hot Pink
      accentColor: '#06b6d4',    // Cyan Laser
    },
    vertexShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uSpeed;
      uniform float uAudioReactivity;
      uniform float uComplexity;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPosition;

      void main() {
        vUv = uv;
        vNormal = normal;

        vec3 pos = position;

        // Geometric faceting displacement
        float angle = atan(pos.y, pos.x);
        float radius = length(pos.xy);

        float symmetry = 4.0 + floor(uComplexity * 2.0);
        float polyShape = cos(angle * symmetry + uTime * uSpeed) * (0.15 + uBass * 0.35 * uAudioReactivity);
        
        pos += normal * polyShape;
        pos *= 1.0 + uBeat * 0.25 * uAudioReactivity;

        vPosition = pos;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uIntensity;
      uniform float uSpeed;
      uniform float uAudioReactivity;
      uniform float uComplexity;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPosition;

      #define PI 3.14159265359

      // Kaleidoscopic polar folding
      vec2 fold(vec2 p, float n) {
        float angle = PI / n;
        for (int i = 0; i < 4; i++) {
          p = abs(p);
          float a = atan(p.y, p.x);
          a = mod(a + angle, 2.0 * angle) - angle;
          p = length(p) * vec2(cos(a), sin(a));
          p -= vec2(0.3 + uBass * 0.2, 0.0);
        }
        return p;
      }

      // Regular polygon distance estimator
      float polygonSDF(vec2 p, float n, float r) {
        float a = atan(p.x, p.y) + PI / n;
        float b = 2.0 * PI / n;
        return cos(floor(0.5 + a / b) * b - a) * length(p) - r;
      }

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        
        // Rotational symmetry driven by mid frequencies and time
        float rot = uTime * 0.5 * uSpeed + uMid * 1.5 * uAudioReactivity;
        mat2 rotMat = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        uv = rotMat * uv;

        // Polar folding
        float folds = 4.0 + floor(uComplexity * 1.5);
        vec2 p = fold(uv, folds);

        // Compute geometric polygon edges
        float shape = polygonSDF(p, 6.0, 0.35 + uBass * 0.25);
        float edge = smoothstep(0.06, 0.0, abs(shape));
        float innerShape = polygonSDF(p * 2.0, 8.0, 0.2 + uTreble * 0.3);
        float innerEdge = smoothstep(0.04, 0.0, abs(innerShape));

        // Facet normal shading
        float diffuse = max(dot(vNormal, normalize(vec3(1.0, 1.5, 2.0))), 0.0);

        // Color blending
        vec3 col = uSecondaryColor * (0.2 + diffuse * 0.4);
        col += uPrimaryColor * edge * (1.2 + uBeat * 1.8);
        col += uAccentColor * innerEdge * (1.5 + uTreble * 2.0);

        // Geometric glow halos
        float glow = exp(-abs(shape) * 12.0) * (0.4 + uBeat * 0.6);
        col += uPrimaryColor * glow;

        // Audio beat spark
        col += vec3(1.0) * pow(innerEdge, 2.0) * uBeat * 0.6;

        col *= uIntensity;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  },

  // 4. CYBER GRID TEMPLATE
  {
    id: 'cyber-grid',
    name: 'Cyberpunk Wireframe Grid',
    category: 'Retro Synthwave',
    tagline: 'Infinite undulating neon wireframe terrain, retro horizon sun, and audio spectrum horizon.',
    description: 'Perspective 3D synthwave grid in pure GLSL. Bass modulates terrain elevation undulation, beat pulse ignites the retro digital horizon sun, and treble casts neon scanlines across the landscape.',
    audioSignature: 'Bass: Ground Wave Height • Beat: Sun Expansion • Treble: Grid Glow',
    geometryType: 'plane',
    defaultParams: {
      speed: 1.2,
      intensity: 1.3,
      audioReactivity: 1.4,
      complexity: 2.5,
      wireframe: true,
      primaryColor: '#ec4899',   // Synthwave Pink
      secondaryColor: '#06b6d4', // Neon Cyan
      accentColor: '#f59e0b',    // Sunset Amber
    },
    vertexShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uSpeed;
      uniform float uAudioReactivity;

      varying vec2 vUv;
      varying vec3 vPos;

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Waveform undulation on ground
        float wave = sin(pos.x * 3.0 + uTime * 2.0 * uSpeed) * cos(pos.y * 2.0 + uTime * 3.0 * uSpeed);
        pos.z += wave * (0.3 + uBass * 0.8 * uAudioReactivity);
        vPos = pos;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uIntensity;
      uniform float uSpeed;
      uniform float uAudioReactivity;
      uniform float uComplexity;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying vec3 vPos;

      void main() {
        vec2 uv = vUv;

        // Perspective grid lines
        vec2 grid = abs(fract(uv * (12.0 * uComplexity) - vec2(0.0, uTime * 1.5 * uSpeed)) - 0.5) / fwidth(uv * (12.0 * uComplexity));
        float line = min(grid.x, grid.y);
        float wire = 1.0 - min(line, 1.0);

        // Horizon line glow
        float horizon = smoothstep(0.05, 0.0, abs(uv.y - 0.75));

        // Glowing retro sun on horizon
        vec2 sunPos = vec2(0.5, 0.78);
        float sunDist = length(uv - sunPos);
        float sunRadius = 0.18 + uBeat * 0.08 * uAudioReactivity;
        float sun = smoothstep(sunRadius, sunRadius - 0.03, sunDist);
        
        // Sun horizontal blinds
        float sunBlinds = step(0.3, fract(uv.y * 30.0));
        if (uv.y < sunPos.y) {
          sun *= sunBlinds;
        }

        // Color assembly
        vec3 col = vec3(0.02, 0.02, 0.05); // Deep space background
        col += uSecondaryColor * wire * (0.6 + uTreble * 1.4);
        col += uPrimaryColor * horizon * 1.5;
        col += mix(uAccentColor, uPrimaryColor, clamp(sunDist * 3.0, 0.0, 1.0)) * sun * 2.0;

        // Audio beat flash
        col += uPrimaryColor * uBeat * 0.3;

        col *= uIntensity;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  },

  // 5. NEON PLASMA TEMPLATE
  {
    id: 'neon-plasma',
    name: 'Neon Plasma Filament',
    category: 'High Energy',
    tagline: 'High-voltage electric arcs, turbulent corona flares, and audio transient lightning.',
    description: 'Fractional Brownian motion electrical discharge fields. Audio peaks trigger electric branching filaments, mid-frequencies twist corona discharge vectors, and snare hits flash with superheated plasma arcs.',
    audioSignature: 'Beat: Lightning Flash • Bass: Corona Swell • Treble: Filament Twist',
    geometryType: 'sphere',
    defaultParams: {
      speed: 1.3,
      intensity: 1.4,
      audioReactivity: 1.5,
      complexity: 3.5,
      wireframe: false,
      primaryColor: '#8b5cf6',   // Electric Violet
      secondaryColor: '#06b6d4', // Electric Cyan
      accentColor: '#ffffff',    // Superheated Arc White
    },
    vertexShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uBeat;
      uniform float uSpeed;
      uniform float uAudioReactivity;

      varying vec2 vUv;
      varying vec3 vNormal;

      void main() {
        vUv = uv;
        vNormal = normal;
        vec3 pos = position;

        float spike = sin(pos.x * 6.0 + uTime * 4.0 * uSpeed) * sin(pos.y * 6.0 + uTime * 4.0 * uSpeed);
        pos += normal * spike * (0.15 + uBass * 0.4 * uAudioReactivity);
        pos *= 1.0 + uBeat * 0.2 * uAudioReactivity;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uIntensity;
      uniform float uSpeed;
      uniform float uAudioReactivity;
      uniform float uComplexity;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying vec3 vNormal;

      ${NOISE_GLSL}

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float t = uTime * uSpeed * 2.0;

        // Plasma noise warp
        float n = fbm(uv * (uComplexity * 1.5) + vec2(t * 0.3, -t * 0.4));
        float filament = 1.0 - abs(sin(n * 8.0 + t + uTreble * 3.0 * uAudioReactivity));
        filament = pow(filament, 6.0);

        // Secondary branching electric arc
        float arc = 1.0 - abs(snoise(uv * 5.0 + vec2(-t * 0.7, t * 0.5)));
        arc = pow(arc, 10.0) * (0.4 + uMid * 1.6);

        // Core plasma corona
        float d = length(uv);
        float corona = exp(-d * (2.0 - uBass * 0.8)) * (1.0 + uBeat * 1.2);

        // Color mapping
        vec3 col = uPrimaryColor * corona * 0.8;
        col += uSecondaryColor * filament * 2.0;
        col += uAccentColor * arc * 3.0;

        // Superheated lightning flash on beat
        col += vec3(1.0) * uBeat * 0.45 * uAudioReactivity;

        col *= uIntensity;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  },

  // 6. QUANTUM VORTEX TEMPLATE
  {
    id: 'quantum-vortex',
    name: 'Quantum Vortex',
    category: 'Relativistic Singularity',
    tagline: 'Logarithmic spiral gravitational lensing, Doppler color shifts, and audio-accelerated spin.',
    description: 'Gravitational singularity raymarching simulation. Frequency energy spins logarithmic spiral arms, bass dilates the event horizon ring, and treble creates relativistic Doppler blueshift/redshift gradients across the accretion disk.',
    audioSignature: 'Mid: Angular Spin • Bass: Event Horizon Radius • Treble: Doppler Shift',
    geometryType: 'plane',
    defaultParams: {
      speed: 1.0,
      intensity: 1.3,
      audioReactivity: 1.4,
      complexity: 3.0,
      wireframe: false,
      primaryColor: '#6366f1',   // Deep Indigo
      secondaryColor: '#f43f5e', // Hot Crimson
      accentColor: '#38bdf8',    // Lensing Light Blue
    },
    vertexShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uSpeed;

      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uIntensity;
      uniform float uSpeed;
      uniform float uAudioReactivity;
      uniform float uComplexity;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;

      #define PI 3.14159265359

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float r = length(uv);
        float theta = atan(uv.y, uv.x);

        // Logarithmic spiral spin
        float spinSpeed = (1.5 + uMid * 3.0 * uAudioReactivity) * uSpeed;
        float spiral = theta + log(max(r, 0.001)) * (3.0 * uComplexity) - uTime * spinSpeed;

        // Spiral arms
        float arms = pow(cos(spiral * 2.0) * 0.5 + 0.5, 4.0);

        // Gravitational event horizon photon ring
        float horizonRadius = 0.35 + uBass * 0.25 * uAudioReactivity;
        float photonRing = exp(-pow((r - horizonRadius) * 20.0, 2.0)) * (2.0 + uBeat * 2.5);

        // Doppler shift: blue on approach (+x), red on recede (-x)
        float doppler = uv.x / (r + 0.01);
        vec3 dopplerColor = mix(uSecondaryColor, uAccentColor, doppler * 0.5 + 0.5);

        // Accretion disk glow
        float disk = smoothstep(1.3, horizonRadius, r) * smoothstep(horizonRadius * 0.8, horizonRadius, r);

        vec3 col = vec3(0.0);
        col += dopplerColor * arms * disk * 2.0;
        col += uAccentColor * photonRing;
        col += uPrimaryColor * disk * (0.5 + uTreble * 1.5);

        // Pure black singularity inside event horizon
        col *= smoothstep(horizonRadius * 0.7, horizonRadius * 0.95, r);

        // Beat pulse corona flash
        col += uAccentColor * uBeat * 0.35;

        col *= uIntensity;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  },
];
