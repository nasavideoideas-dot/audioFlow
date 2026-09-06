export type ShaderTemplateId =
  | 'pulse'
  | 'flow'
  | 'geometric'
  | 'cyber-grid'
  | 'neon-plasma'
  | 'quantum-vortex'
  | (string & {});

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
  isCustom?: boolean;
  createdAt?: number;
}

/**
 * Sanitizes GLSL code to ensure WebGL 1.0 / 2.0 type strictness.
 * Converts integer literals in floating point arithmetic expressions (e.g. `* 20 *` -> `* 20.0 *`),
 * which is a frequent error when editing GLSL.
 */
export function sanitizeShaderGlsl(code: string): string {
  if (!code) return code;

  let sanitized = code;

  // 1. Specifically fix any instances of `* 20 * uDepthParallax` or similar bare ints
  sanitized = sanitized.replace(/\*\s*(\d+)(?!\.)\s*\*\s*uDepthParallax/g, '* $1.0 * uDepthParallax');

  // 2. Fix variable assignments of integer literals to float: `float x = 20;` -> `float x = 20.0;`
  sanitized = sanitized.replace(/(float\s+[a-zA-Z0-9_]+\s*=\s*)(\d+)(?!\.)\s*;/g, '$1$2.0;');

  // 3. Fix arithmetic operators with bare integer literals without decimal points:
  // e.g. `* 20 *`, `* 20 /`, `+ 20 -`, `* 20;`, `* 20)`
  sanitized = sanitized.replace(/([*+\-\/])\s*(\d+)(?!\.)\s*([*+\-\/;,)\s])/g, '$1 $2.0 $3');

  // 4. Fix opening parentheses / assignment with bare int before operator:
  // e.g. `( 20 *`, `= 20 *`
  sanitized = sanitized.replace(/([(,=])\s*(\d+)(?!\.)\s*([*+\-\/])/g, '$1 $2.0 $3');

  // 5. Second pass for chained operators: e.g. `a * 5 * 20 * c`
  sanitized = sanitized.replace(/([*+\-\/])\s*(\d+)(?!\.)\s*([*+\-\/;,)\s])/g, '$1 $2.0 $3');

  // Clean up any double decimals if they were introduced
  sanitized = sanitized.replace(/\.0+\.0+/g, '.0');

  return sanitized;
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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;

      varying vec2 vUv;
      varying vec3 vPosition;
      varying float vDisplacement;

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Radial distance from center in object space
        float r = length(pos.xy);

        // Undulating ripples travelling outwards modulated by motion distortion & depth parallax
        float wave = sin(r * 4.0 - uTime * 3.0 * uSpeed) * (0.2 + uBass * 0.4 * uAudioReactivity) * uMotionDistortion;
        float shock = exp(-abs(r - mod(uTime * 2.0 * uSpeed, 5.0))) * uBeat * 0.8 * uAudioReactivity * uMotionDistortion;

        pos.z += (wave + shock) * 0.8 * uDepthParallax;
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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;
      uniform float uCameraMovement;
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
        float ringFreq = 12.0 * uComplexity * (0.8 + 0.2 * uMotionDistortion);
        float waveSpeed = uTime * 4.0 * uSpeed;
        
        // Chromatic dispersion offsets modulated by distortion
        float dispersion = (uBeat * 0.04 + uBass * 0.02) * uAudioReactivity * uMotionDistortion;
        float ringR = sin((r + dispersion) * ringFreq - waveSpeed - uBeat * 3.0);
        float ringG = sin(r * ringFreq - waveSpeed - uBeat * 3.0);
        float ringB = sin((r - dispersion) * ringFreq - waveSpeed - uBeat * 3.0);

        // Radial light rays driven by treble, mid, and motion intensity
        float rays = pow(abs(sin(angle * (6.0 + floor(uComplexity * 2.0)) + uTime * uSpeed)), 6.0) 
                   * (0.3 + uTreble * 1.5 * uAudioReactivity) * uMotionIntensity;

        // Center glowing energy core
        float coreRadius = 0.25 + uBass * 0.25 * uAudioReactivity + uBeat * 0.15;
        float coreGlow = smoothstep(coreRadius, 0.0, r) * (1.2 + uBeat * 1.5);

        // Outer glow falloff
        float vignette = smoothstep(1.4, 0.2, r);

        // Assemble colors: Primary drives shockwaves, Secondary drives chromatic rings, Accent drives rays & beat flash
        float ringNorm = ringG * 0.5 + 0.5;
        float ringDispR = ringR * 0.5 + 0.5;
        float ringDispB = ringB * 0.5 + 0.5;

        vec3 col = uPrimaryColor * ringNorm * (1.0 - r * 0.45);
        col += uSecondaryColor * ringDispB * 0.7 * (1.0 - smoothstep(0.0, 1.3, r));
        col += uAccentColor * ringDispR * 0.6 * (1.0 - smoothstep(0.0, 1.2, r));
        col += uAccentColor * rays * (1.4 + uBeat * 1.2);

        // Center core glow blending Primary and Accent
        col += mix(uPrimaryColor, uAccentColor, 0.5) * coreGlow;
        col += vec3(1.0) * exp(-r * 22.0) * (0.8 + uBeat * 2.0);

        // Beat flash surge in vibrant accent color
        col += uAccentColor * uBeat * 0.6 * uIntensity;

        // Overall intensity & vignette scaled by motion intensity
        col *= vignette * uIntensity * uMotionIntensity;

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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying float vDisplacement;

      ${NOISE_GLSL}

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Multi-frequency vertex fluid displacement modulated by motion distortion
        vec2 p = uv * (2.5 + uComplexity * 0.5) * (0.8 + 0.2 * uMotionDistortion);
        float t = uTime * 0.6 * uSpeed;

        float n1 = snoise(p + vec2(t, t * 0.8));
        float n2 = snoise(p * 2.0 - vec2(t * 1.2, -t));

        float bassDisplace = n1 * (0.4 + uBass * 0.9 * uAudioReactivity) * uMotionDistortion;
        float midDisplace = n2 * (0.2 + uMid * 0.6 * uAudioReactivity) * uMotionDistortion;
        float beatSurge = snoise(p * 4.0 + t) * uBeat * 0.3 * uAudioReactivity * uMotionDistortion;

        float totalDisplace = (bassDisplace + midDisplace + beatSurge) * uDepthParallax;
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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;
      uniform float uCameraMovement;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying float vDisplacement;

      ${NOISE_GLSL}

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float t = uTime * 0.4 * uSpeed;

        // Domain Warping modulated by geometric distortion:
        vec2 q = vec2(
          fbm(uv * uComplexity * (0.8 + 0.2 * uMotionDistortion) + vec2(0.0, 0.0) + t),
          fbm(uv * uComplexity * (0.8 + 0.2 * uMotionDistortion) + vec2(5.2, 1.3) + t * 0.8)
        );

        vec2 r = vec2(
          fbm(uv * uComplexity + 4.0 * q * uMotionDistortion + vec2(1.7, 9.2) + 0.15 * t + uBass * uAudioReactivity * 0.5),
          fbm(uv * uComplexity + 4.0 * q * uMotionDistortion + vec2(8.3, 2.8) + 0.126 * t + uMid * uAudioReactivity * 0.5)
        );

        float f = fbm(uv * uComplexity + 4.0 * r * uMotionDistortion + t);

        // Fluid color gradient interpolation
        vec3 col = mix(uSecondaryColor, uPrimaryColor, clamp((f * f) * 4.0, 0.0, 1.0));
        col = mix(col, uAccentColor, clamp(length(q) * 0.8, 0.0, 1.0));
        col = mix(col, mix(uAccentColor, vec3(1.0), 0.4), clamp(length(r.x) * (0.2 + uTreble * 0.6 * uAudioReactivity), 0.0, 1.0));

        // Edge caustics and highlights from displacement
        float caustic = pow(clamp(vDisplacement * 1.5 + 0.5, 0.0, 1.0), 3.0);
        col += uAccentColor * caustic * (0.8 + uTreble * 1.4);

        // Beat pulse illumination in accent color
        col += uAccentColor * uBeat * 0.5 * uAudioReactivity;

        // Smooth vignetted border
        float d = length(uv);
        col *= smoothstep(1.3, 0.4, d) * uIntensity * uMotionIntensity;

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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPosition;

      void main() {
        vUv = uv;
        vNormal = normal;

        vec3 pos = position;

        // Geometric faceting displacement modulated by motion distortion & depth parallax
        float angle = atan(pos.y, pos.x);
        float radius = length(pos.xy);

        float symmetry = 4.0 + floor(uComplexity * 2.0);
        float polyShape = cos(angle * symmetry + uTime * uSpeed) * (0.15 + uBass * 0.35 * uAudioReactivity) * uMotionDistortion;
        
        pos += normal * polyShape * uDepthParallax;
        pos *= 1.0 + uBeat * 0.25 * uAudioReactivity * uMotionDistortion;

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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;
      uniform float uCameraMovement;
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
        
        // Rotational symmetry driven by mid frequencies, speed, and motion intensity
        float rot = uTime * 0.5 * uSpeed + uMid * 1.5 * uAudioReactivity * uMotionIntensity;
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

        col *= uIntensity * uMotionIntensity;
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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;

      varying vec2 vUv;
      varying vec3 vPos;

      void main() {
        vUv = uv;
        vec3 pos = position;

        // Waveform undulation on ground modulated by motion distortion and depth parallax
        float wave = sin(pos.x * 3.0 + uTime * 2.0 * uSpeed) * cos(pos.y * 2.0 + uTime * 3.0 * uSpeed);
        pos.z += wave * (0.3 + uBass * 0.8 * uAudioReactivity) * uMotionDistortion * uDepthParallax;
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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;
      uniform float uCameraMovement;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying vec3 vPos;

      void main() {
        vec2 uv = vUv;

        // Perspective grid lines with camera parallax shift
        uv.x += sin(uTime * uSpeed * 0.5) * 0.03 * uCameraMovement;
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

        col *= uIntensity * uMotionIntensity;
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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;

      varying vec2 vUv;
      varying vec3 vNormal;

      void main() {
        vUv = uv;
        vNormal = normal;
        vec3 pos = position;

        float spike = sin(pos.x * 6.0 + uTime * 4.0 * uSpeed) * sin(pos.y * 6.0 + uTime * 4.0 * uSpeed);
        pos += normal * spike * (0.15 + uBass * 0.4 * uAudioReactivity) * uMotionDistortion * uDepthParallax;
        pos *= 1.0 + uBeat * 0.2 * uAudioReactivity * uMotionIntensity;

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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;
      uniform float uCameraMovement;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying vec3 vNormal;

      ${NOISE_GLSL}

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float t = uTime * uSpeed * 2.0;

        // Plasma noise warp modulated by motion distortion
        float n = fbm(uv * (uComplexity * 1.5 * (0.7 + 0.3 * uMotionDistortion)) + vec2(t * 0.3, -t * 0.4));
        float filament = 1.0 - abs(sin(n * 8.0 * (0.8 + 0.2 * uMotionDistortion) + t + uTreble * 3.0 * uAudioReactivity));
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

        col *= uIntensity * uMotionIntensity;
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
      uniform float uAudioReactivity;
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;

      varying vec2 vUv;
      varying vec3 vPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float r = length(pos.xy);
        float funnel = -exp(-r * 0.8) * 1.5 * uDepthParallax;
        float swirl = sin(r * 3.0 - uTime * 2.0 * uSpeed) * 0.25 * uMotionDistortion;
        pos.z += (funnel + swirl) * (1.0 + uBass * 0.5 * uAudioReactivity);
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
      uniform float uMotionIntensity;
      uniform float uMotionDistortion;
      uniform float uDepthParallax;
      uniform float uCameraMovement;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;

      #define PI 3.14159265359

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float r = length(uv);
        float theta = atan(uv.y, uv.x);

        // Logarithmic spiral spin modulated by motion speed & motion intensity
        float spinSpeed = (1.5 + uMid * 3.0 * uAudioReactivity) * uSpeed * uMotionIntensity;
        float spiral = theta + log(max(r, 0.001)) * (3.0 * uComplexity * (0.7 + 0.3 * uMotionDistortion)) - uTime * spinSpeed;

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

        col *= uIntensity * uMotionIntensity;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  },
];

export const DEFAULT_CUSTOM_VERTEX_SHADER = `uniform float uTime;
uniform float uBass;
uniform float uBeat;
uniform float uSpeed;
uniform float uAudioReactivity;
uniform float uMotionIntensity;
uniform float uMotionDistortion;
uniform float uDepthParallax;

varying vec2 vUv;
varying vec3 vPosition;
varying float vDisplacement;

void main() {
  vUv = uv;
  vec3 pos = position;

  // Radial undulating ripple in 3D depth
  float r = length(pos.xy);
  float wave = sin(r * 3.5 - uTime * 2.5 * uSpeed) * (0.15 + uBass * 0.35 * uAudioReactivity) * uMotionDistortion;
  float shock = exp(-abs(r - mod(uTime * 2.0 * uSpeed, 5.0))) * uBeat * 0.5 * uAudioReactivity;

  pos.z += (wave + shock) * 0.6 * uDepthParallax;
  vDisplacement = pos.z;
  vPosition = pos;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}`;
export const SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER = `uniform float uTime;
uniform float uBass;
uniform float uMid;
uniform float uTreble;
uniform float uBeat;
uniform float uEnergy;
uniform float uIntensity;
uniform float uSpeed;
uniform float uAudioReactivity;
uniform float uComplexity;
uniform float uMotionIntensity;
uniform float uMotionDistortion;
uniform float uDepthParallax;
uniform float uCameraMovement;

uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform vec3 uAccentColor;

varying vec2 vUv;
varying vec3 vPosition;
varying float vDisplacement;


// ------------------------------------------------------------
// Simplex Noise
// ------------------------------------------------------------

vec3 mod289(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec2 mod289(vec2 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec3 permute(vec3 x) {
  return mod289(((x * 34.0) + 1.0) * x);
}

float snoise(vec2 v) {

  const vec4 C = vec4(
    0.211324865405187,
    0.366025403784439,
   -0.577350269189626,
    0.024390243902439
  );

  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);

  vec2 i1;

  i1 = (x0.x > x0.y)
    ? vec2(1.0, 0.0)
    : vec2(0.0, 1.0);

  vec4 x12 = x0.xyxy + C.xxzz;

  x12.xy -= i1;

  i = mod289(i);

  vec3 p = permute(
    permute(i.y + vec3(0.0, i1.y, 1.0))
    + i.x
    + vec3(0.0, i1.x, 1.0)
  );

  vec3 m = max(
    0.5 - vec3(
      dot(x0, x0),
      dot(x12.xy, x12.xy),
      dot(x12.zw, x12.zw)
    ),
    0.0
  );

  m = m * m;
  m = m * m;

  vec3 x = 2.0 * fract(p * C.www) - 1.0;

  vec3 h = abs(x) - 0.5;

  vec3 ox = floor(x + 0.5);

  vec3 a0 = x - ox;

  m *= 1.79284291400159
     - 0.85373472095314 *
       (a0 * a0 + h * h);

  vec3 g;

  g.x = a0.x * x0.x + h.x * x0.y;

  g.yz =
    a0.yz * x12.xz +
    h.yz * x12.yw;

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


// ------------------------------------------------------------
// Main
// ------------------------------------------------------------

void main() {

  vec2 uv = vUv * 2.0 - 1.0;

  float dist = length(uv);

  float angle = atan(uv.y, uv.x);


  // ----------------------------------------------------------
  // AUDIO DRIVEN MOTION
  // ----------------------------------------------------------

  float audio =
      uBass * 0.8 +
      uMid * 0.45 +
      uTreble * 0.25;

  float beatPulse =
      uBeat * 0.45 +
      audio * uAudioReactivity;


  // ----------------------------------------------------------
  // ORGANIC BLOB DISTORTION
  // ----------------------------------------------------------

  float time = uTime * uSpeed;

  vec2 noiseUV =
      uv * (2.0 + uComplexity * 1.5);

  noiseUV += time * 0.15;

  float noise = fbm(noiseUV);


  // Additional angular deformation

  float lobes =
      sin(
        angle *
        (5.0 + floor(uComplexity * 3.0))
        +
        time * 1.5
      );


  // Combine noise + audio

  float organicShape =
      noise * 0.22 *
      uMotionDistortion;

  organicShape +=
      lobes *
      0.08 *
      (0.5 + uMid * uAudioReactivity);


  // ----------------------------------------------------------
  // AUDIO REACTIVE BLOB RADIUS
  // ----------------------------------------------------------

  float baseRadius =
      0.48
      + uBass * 0.20 * uAudioReactivity
      + uBeat * 0.16
      + organicShape;


  // Soft blob mask

  float blob =
      1.0 -
      smoothstep(
        baseRadius,
        baseRadius + 0.06,
        dist
      );


  // ----------------------------------------------------------
  // INNER LIQUID SURFACE
  // ----------------------------------------------------------

  float surfaceNoise =
      fbm(
        uv * (4.0 + uComplexity * 2.0)
        - time * 0.25
      );


  float surface =
      surfaceNoise * 0.5 + 0.5;


  // ----------------------------------------------------------
  // INNER WAVES
  // ----------------------------------------------------------

  float waves =
      sin(
        dist * (18.0 + uComplexity * 8.0)
        -
        time * 3.0
        +
        surfaceNoise * 3.0
      );


  waves =
      waves * 0.5 + 0.5;


  // ----------------------------------------------------------
  // ENERGY CORE
  // ----------------------------------------------------------

  float coreRadius =
      0.12
      + uBass * 0.12 * uAudioReactivity
      + uBeat * 0.08;


  float core =
      1.0 -
      smoothstep(
        coreRadius,
        coreRadius + 0.08,
        dist
      );


  // ----------------------------------------------------------
  // EDGE GLOW
  // ----------------------------------------------------------

  float edge =
      smoothstep(
        baseRadius - 0.13,
        baseRadius,
        dist
      );


  edge *= blob;


  // ----------------------------------------------------------
  // AUDIO RAYS AROUND BLOB
  // ----------------------------------------------------------

  float radialPattern =
      abs(
        sin(
          angle *
          (8.0 + floor(uComplexity * 4.0))
          +
          time * 2.0
        )
      );


  float rays =
      pow(radialPattern, 8.0);


  rays *=
      uTreble *
      1.5 *
      uAudioReactivity *
      uMotionIntensity;


  // Rays should mostly appear outside blob

  rays *=
      1.0 -
      smoothstep(
        baseRadius * 0.7,
        baseRadius + 0.25,
        dist
      );


  // ----------------------------------------------------------
  // COLOR GRADIENT
  // ----------------------------------------------------------

  vec3 col =
      mix(
        uPrimaryColor,
        uSecondaryColor,
        surface
      );


  // Liquid wave highlights

  col +=
      uSecondaryColor *
      waves *
      0.35 *
      blob;


  // Organic accent regions

  col +=
      uAccentColor *
      surfaceNoise *
      0.35 *
      blob;


  // Edge illumination

  col +=
      uAccentColor *
      edge *
      (0.8 + uBeat * 1.5);


  // Audio reactive rays

  col +=
      uAccentColor *
      rays *
      (1.2 + uBeat * 1.5);


  // ----------------------------------------------------------
  // GLOWING CENTER
  // ----------------------------------------------------------

  vec3 coreColor =
      mix(
        uPrimaryColor,
        uAccentColor,
        0.65
      );


  col +=
      coreColor *
      core *
      (1.2 + uBass * 1.5);


  // White-hot center

  col +=
      vec3(1.0) *
      exp(-dist * 18.0) *
      (0.5 + uBeat * 2.0);


  // ----------------------------------------------------------
  // BEAT EXPANSION
  // ----------------------------------------------------------

  float beatGlow =
      exp(
        -abs(dist - baseRadius) * 18.0
      );


  col +=
      uAccentColor *
      beatGlow *
      uBeat *
      uIntensity;


  // ----------------------------------------------------------
  // OUTER ATMOSPHERIC GLOW
  // ----------------------------------------------------------

  float outerGlow =
      1.0 -
      smoothstep(
        baseRadius,
        1.15,
        dist
      );


  outerGlow *=
      0.25 +
      uEnergy * 0.8;


  col +=
      uPrimaryColor *
      outerGlow *
      0.35;


  // ----------------------------------------------------------
  // VIGNETTE
  // ----------------------------------------------------------

  float vignette =
      1.0 -
      smoothstep(
        0.35,
        1.35,
        dist
      );


  // Final intensity

  col *=
      vignette *
      uIntensity *
      (0.75 + uMotionIntensity * 0.5);


  // ----------------------------------------------------------
  // OUTPUT
  // ----------------------------------------------------------

  gl_FragColor =
      vec4(col, 1.0);
}`;

export const SAMPLE_CUSTOM_ORGANIC_BLOB: ShaderTemplateDefinition = {
  id: 'custom-organic-blob',
  name: 'Organic Audio Blob',
  category: 'Custom',
  tagline: 'FBM noise organic liquid blob with audio-reactive lobes and rays.',
  description: 'Simplex FBM organic liquid blob with audio-reactive lobes, inner wave highlights, white-hot beat core, and treble ray dispersion.',
  audioSignature: 'Bass: Blob Expansion • Beat: Core Pulse & Glow • Treble: Radial Rays',
  geometryType: 'plane',
  defaultParams: {
    speed: 1.0,
    intensity: 1.2,
    audioReactivity: 1.4,
    complexity: 3.0,
    wireframe: false,
    primaryColor: '#06b6d4',
    secondaryColor: '#8b5cf6',
    accentColor: '#f43f5e',
  },
  vertexShader: DEFAULT_CUSTOM_VERTEX_SHADER,
  fragmentShader: SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER,
  isCustom: true,
  createdAt: 1710000000000,
};

export const CUSTOM_SHADERS_STORAGE_KEY = 'audioflow_custom_shader_templates';

/**
 * Retrieve all custom shader templates stored in the browser's localStorage.
 * Automatically seeds the provided Organic Audio Blob preset on initial load.
 */
export function getCustomShaderTemplates(): ShaderTemplateDefinition[] {
  if (typeof window === 'undefined') return [SAMPLE_CUSTOM_ORGANIC_BLOB];
  try {
    const raw = localStorage.getItem(CUSTOM_SHADERS_STORAGE_KEY);
    if (!raw) {
      // First-time seed: persist default organic blob template so it's safely stored
      const initial = [SAMPLE_CUSTOM_ORGANIC_BLOB];
      try {
        localStorage.setItem(CUSTOM_SHADERS_STORAGE_KEY, JSON.stringify(initial));
      } catch (e) {
        console.warn('Initial seed write failed:', e);
      }
      return initial;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [SAMPLE_CUSTOM_ORGANIC_BLOB];
    }

    // Return the parsed array, ensuring all elements have valid flags and sanitized shaders
    return parsed.map((item: any) => ({
      ...item,
      isCustom: true,
      geometryType: item.geometryType || 'plane',
      vertexShader: item.vertexShader || DEFAULT_CUSTOM_VERTEX_SHADER,
      fragmentShader: item.fragmentShader || SAMPLE_ORGANIC_BLOB_FRAGMENT_SHADER,
      defaultParams: {
        speed: item.defaultParams?.speed ?? 1.0,
        intensity: item.defaultParams?.intensity ?? 1.2,
        audioReactivity: item.defaultParams?.audioReactivity ?? 1.4,
        complexity: item.defaultParams?.complexity ?? 3.0,
        wireframe: item.defaultParams?.wireframe ?? false,
        primaryColor: item.defaultParams?.primaryColor || '#06b6d4',
        secondaryColor: item.defaultParams?.secondaryColor || '#8b5cf6',
        accentColor: item.defaultParams?.accentColor || '#f43f5e',
      },
    }));
  } catch (err) {
    console.warn('Failed to parse custom shader templates from localStorage:', err);
    return [SAMPLE_CUSTOM_ORGANIC_BLOB];
  }
}

/**
 * Save a custom shader template into localStorage and notify all listeners.
 */
export function saveCustomShaderTemplate(template: ShaderTemplateDefinition): ShaderTemplateDefinition {
  const current = getCustomShaderTemplates();
  const safeTemplate: ShaderTemplateDefinition = {
    ...template,
    id: template.id || `custom-${Date.now()}`,
    name: template.name?.trim() || 'Untitled Custom Shader',
    category: template.category?.trim() || 'Custom',
    tagline: template.tagline?.trim() || 'Custom audio-reactive GLSL shader.',
    description: template.description?.trim() || 'Custom user-created WebGL shader.',
    audioSignature: template.audioSignature?.trim() || 'Custom Audio Mappings',
    geometryType: template.geometryType || 'plane',
    isCustom: true,
    createdAt: template.createdAt || Date.now(),
    defaultParams: {
      speed: template.defaultParams?.speed ?? 1.0,
      intensity: template.defaultParams?.intensity ?? 1.2,
      audioReactivity: template.defaultParams?.audioReactivity ?? 1.4,
      complexity: template.defaultParams?.complexity ?? 3.0,
      wireframe: template.defaultParams?.wireframe ?? false,
      primaryColor: template.defaultParams?.primaryColor || '#06b6d4',
      secondaryColor: template.defaultParams?.secondaryColor || '#8b5cf6',
      accentColor: template.defaultParams?.accentColor || '#f43f5e',
    },
    vertexShader: sanitizeShaderGlsl(template.vertexShader || DEFAULT_CUSTOM_VERTEX_SHADER),
    fragmentShader: sanitizeShaderGlsl(template.fragmentShader),
  };

  const existingIndex = current.findIndex((t) => t.id === safeTemplate.id);
  let updated: ShaderTemplateDefinition[];
  if (existingIndex >= 0) {
    updated = [...current];
    updated[existingIndex] = safeTemplate;
  } else {
    updated = [safeTemplate, ...current];
  }

  try {
    localStorage.setItem(CUSTOM_SHADERS_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to save custom shader templates to localStorage (quota or storage disabled):', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('audioflow:custom-shaders-updated', { detail: { template: safeTemplate } })
    );
  }

  return safeTemplate;
}

/**
 * Delete a custom shader template by ID and update localStorage.
 */
export function deleteCustomShaderTemplate(id: string): void {
  const current = getCustomShaderTemplates();
  const updated = current.filter((t) => t.id !== id);
  try {
    localStorage.setItem(CUSTOM_SHADERS_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to update localStorage on custom shader deletion:', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('audioflow:custom-shaders-updated', { detail: { deletedId: id } })
    );
  }
}

/**
 * Export all user-created custom shader templates as a JSON string.
 */
export function exportCustomShaderTemplatesToJson(): string {
  const templates = getCustomShaderTemplates();
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      templates,
    },
    null,
    2
  );
}

/**
 * Import custom shader templates from a JSON string, merging with existing ones.
 */
export function importCustomShaderTemplatesFromJson(
  jsonString: string
): { success: boolean; count: number; error?: string } {
  try {
    const data = JSON.parse(jsonString);
    const list = Array.isArray(data) ? data : data?.templates;
    if (!Array.isArray(list) || list.length === 0) {
      return { success: false, count: 0, error: 'No valid shader templates found in file.' };
    }

    let addedCount = 0;
    for (const item of list) {
      if (item && item.fragmentShader) {
        saveCustomShaderTemplate({
          ...item,
          id: item.id || `custom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: item.name ? `${item.name}` : 'Imported Custom Shader',
          isCustom: true,
        });
        addedCount++;
      }
    }

    return { success: true, count: addedCount };
  } catch (err: any) {
    return { success: false, count: 0, error: err.message || 'Invalid JSON syntax.' };
  }
}

/**
 * Get storage statistics (number of custom shaders & bytes used in localStorage).
 */
export function getCustomShaderStorageStats(): { count: number; bytes: number } {
  if (typeof window === 'undefined') return { count: 0, bytes: 0 };
  const raw = localStorage.getItem(CUSTOM_SHADERS_STORAGE_KEY) || '';
  const templates = getCustomShaderTemplates();
  return {
    count: templates.length,
    bytes: new Blob([raw]).size,
  };
}

export function getAllShaderTemplates(): ShaderTemplateDefinition[] {
  const customTemplates = getCustomShaderTemplates();
  return [...SHADER_TEMPLATES, ...customTemplates];
}

export function getShaderTemplateById(id: string): ShaderTemplateDefinition {
  const all = getAllShaderTemplates();
  return all.find((t) => t.id === id) || SHADER_TEMPLATES[0];
}

// Cross-tab synchronization: broadcast when localStorage changes in another tab
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CUSTOM_SHADERS_STORAGE_KEY) {
      window.dispatchEvent(
        new CustomEvent('audioflow:custom-shaders-updated', {
          detail: { syncFromStorage: true },
        })
      );
    }
  });
}
