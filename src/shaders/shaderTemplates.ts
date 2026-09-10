export type ShaderTemplateId =
  | 'crystal-mandala'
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

  // 6. Strip accidental dangling statements, tokens, or snippets appended after the closing brace of void main()
  // In GLSL shaders, void main() is the entry function. Expressions, loose statements, or snippet blocks
  // appended outside void main() cause fatal syntax and global initialization errors.
  const mainMatch = sanitized.match(/void\s+main\s*\([^)]*\)\s*\{/);
  if (mainMatch && mainMatch.index !== undefined) {
    const mainOpenBraceIdx = mainMatch.index + mainMatch[0].length - 1;
    let depth = 0;
    let mainCloseBraceIdx = -1;
    for (let i = mainOpenBraceIdx; i < sanitized.length; i++) {
      if (sanitized[i] === '{') depth++;
      else if (sanitized[i] === '}') {
        depth--;
        if (depth === 0) {
          mainCloseBraceIdx = i;
          break;
        }
      }
    }
    if (mainCloseBraceIdx !== -1) {
      const afterMain = sanitized.slice(mainCloseBraceIdx + 1);
      // Check if afterMain contains a valid function definition: type name(...) { ... }
      const hasFunctionAfter = /\b(void|float|vec2|vec3|vec4|int|bool)\s+[a-zA-Z0-9_]+\s*\([^)]*\)\s*\{/.test(
        afterMain
      );
      if (!hasFunctionAfter) {
        // Strip everything after void main() except a clean newline
        sanitized = sanitized.slice(0, mainCloseBraceIdx + 1) + '\n';
      }
    }
  } else {
    // Fallback if void main wasn't parsed: strip non-function content after the last closing brace
    const lastBraceIdx = sanitized.lastIndexOf('}');
    if (lastBraceIdx !== -1) {
      const afterBrace = sanitized.slice(lastBraceIdx + 1);
      const hasFunctionAfter = /\b(void|float|vec2|vec3|vec4|int|bool)\s+[a-zA-Z0-9_]+\s*\([^)]*\)\s*\{/.test(
        afterBrace
      );
      if (!hasFunctionAfter) {
        sanitized = sanitized.slice(0, lastBraceIdx + 1) + '\n';
      }
    }
  }

  // 7. Fix colliding variable declarations from snippet insertions
  // e.g. "float rays = sin(rayAngle..." when "float rays" is already declared earlier
  sanitized = sanitized.replace(
    /(float\s+)rays(\s*=\s*sin\(\s*(?:rayAngle|_rayAngle|_flareAngle)[\s\S]*?(?:col|color)\s*\+=\s*uAccentColor\s*\*\s*)rays(\b[\s\S]*?;)/g,
    '$1_flareRays$2_flareRays$3'
  );

  // General check: if "float rays =" appears more than once, rename the subsequent declarations to prevent redefinition
  const firstRaysIdx = sanitized.indexOf('float rays =');
  if (firstRaysIdx !== -1) {
    const secondRaysIdx = sanitized.indexOf('float rays =', firstRaysIdx + 12);
    if (secondRaysIdx !== -1) {
      const before = sanitized.slice(0, secondRaysIdx);
      const after = sanitized.slice(secondRaysIdx).replace('float rays =', 'float _extraRays =');
      const nextSemi = after.indexOf(';');
      const nextNextSemi = after.indexOf(';', nextSemi + 1);
      const windowEnd = nextNextSemi !== -1 ? nextNextSemi + 1 : nextSemi + 60;
      const renamedScope = after.slice(0, windowEnd).replace(/\brays\b/g, '_extraRays');
      sanitized = before + renamedScope + after.slice(windowEnd);
    }
  }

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
  // CRYSTAL SACRED MANDALA TEMPLATE
  {
    id: 'crystal-mandala',
    name: 'Crystal Sacred Mandala',
    category: 'Sacred Crystal & Geometry',
    tagline: 'Glowing sacred diamond crystal, concentric celestial rings, radial spectrum rays, and celestial laser.',
    description: 'Authentic sacred geometric crystal mandala with multi-tier nested diamond facets, concentric orbital rings with celestial tick marks, 360-degree frequency spectrum rays with starlight beads, and a central laser axis.',
    audioSignature: 'Bass: Core Diamond Surge • Beat: Laser Pulse & Ring Shockwave • Treble: Radial Ray Sparks',
    geometryType: 'plane',
    defaultParams: {
      speed: 1.0,
      intensity: 1.3,
      audioReactivity: 1.4,
      complexity: 3.0,
      wireframe: false,
      primaryColor: '#05d9ff',   // Electric Cyan
      secondaryColor: '#c042ff', // Prismatic Violet
      accentColor: '#ffc037',    // Radiant Amber Gold
    },
    vertexShader: `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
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

        // 3D Sacred Diamond Bipyramid vertex displacement in physical space
        float dAspect = 1.38;
        float distCenter = length(pos.xy);
        float diamondDist = (abs(pos.x) * dAspect + abs(pos.y));

        // 3D faceted apex extrusion towards camera
        float apex = max(0.0, 1.0 - diamondDist / 4.6);
        apex = pow(apex, 1.25) * (1.6 + uBass * 1.6 * uAudioReactivity + uBeat * 0.9 * uAudioReactivity);

        // 3D concentric ripple rings in physical space
        float ripple = sin(distCenter * 3.6 - uTime * 2.5 * uSpeed) * (0.15 + uBeat * 0.55 + uBass * 0.35) * smoothstep(1.2, 5.0, distCenter);

        pos.z += (apex + ripple) * uDepthParallax;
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

      #define PI 3.14159265359
      #define TWO_PI 6.28318530718

      // 3D Rotation matrices
      mat3 rotateX(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat3(
          1.0, 0.0, 0.0,
          0.0, c, -s,
          0.0, s, c
        );
      }

      mat3 rotateY(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat3(
          c, 0.0, s,
          0.0, 1.0, 0.0,
          -s, 0.0, c
        );
      }

      mat3 rotateZ(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat3(
          c, -s, 0.0,
          s, c, 0.0,
          0.0, 0.0, 1.0
        );
      }

      // Hash function
      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      // 3D Signed Distance Function for Sacred Octahedral Crystal Gem
      float sdCrystal(vec3 p, float scale) {
        vec3 q = abs(p);
        // Elongate vertically (y*0.72) to match tall sacred crystal proportion
        return (q.x + q.y * 0.72 + q.z - scale) * 0.57735;
      }

      // 3D Distance to line segment in space
      float distToSegment3D(vec3 p, vec3 a, vec3 b) {
        vec3 pa = p - a;
        vec3 ba = b - a;
        float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
        return length(pa - ba * h);
      }

      // Calculate 3D normal of the crystal
      vec3 calcCrystalNormal(vec3 p, float scale) {
        float eps = 0.003;
        float d = sdCrystal(p, scale);
        vec3 n = vec3(
          sdCrystal(p + vec3(eps, 0.0, 0.0), scale) - d,
          sdCrystal(p + vec3(0.0, eps, 0.0), scale) - d,
          sdCrystal(p + vec3(0.0, 0.0, eps), scale) - d
        );
        return normalize(n);
      }

      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        float r2d = length(uv);
        float angle2d = atan(uv.y, uv.x);

        float time = uTime * uSpeed * 0.8;
        float react = uAudioReactivity;
        float bassSurge = uBass * (0.85 + react * 0.65);
        float beatPulse = uBeat * (1.4 + react * 0.8);
        float midWave = uMid * (0.75 + react * 0.5);
        float trebleSparkle = uTreble * (1.2 + react * 0.8);

        // Palette setup
        vec3 colCyan = mix(vec3(0.05, 0.88, 1.0), uPrimaryColor, 0.35);
        vec3 colSapphire = mix(vec3(0.12, 0.42, 0.98), uPrimaryColor, 0.25);
        vec3 colViolet = mix(vec3(0.72, 0.25, 0.96), uSecondaryColor, 0.40);
        vec3 colMagenta = mix(vec3(0.95, 0.28, 0.72), uSecondaryColor, 0.30);
        vec3 colGold = mix(vec3(1.0, 0.76, 0.22), uAccentColor, 0.40);
        vec3 colWhite = vec3(1.0, 0.98, 0.95);

        vec3 col = vec3(0.006, 0.010, 0.022);

        // ----------------------------------------------------
        // 1. 3D CAMERA & RAY SETUP WITH PERSPECTIVE PARALLAX
        // ----------------------------------------------------
        // Dynamic 3D gyroscopic tilt reacting to audio and motion settings
        float camPitch = (cos(time * 0.35) * 0.22 + (uBass - 0.4) * 0.28) * uCameraMovement * uDepthParallax;
        float camYaw = (sin(time * 0.45) * 0.28 + (uMid - 0.4) * 0.32) * uCameraMovement * uDepthParallax;
        float camRoll = sin(time * 0.25) * 0.08 * uCameraMovement;

        mat3 rotMat = rotateZ(camRoll) * rotateX(camPitch) * rotateY(camYaw);

        vec3 ro = vec3(0.0, 0.0, 3.2);
        vec3 rd = normalize(vec3(uv * 1.05, -1.8));

        // Apply camera rotation
        ro = rotMat * ro;
        rd = rotMat * rd;

        // ----------------------------------------------------
        // 2. DEEP 3D COSMIC STARFIELD WITH MULTI-PLANE PARALLAX
        // ----------------------------------------------------
        float aura = exp(-r2d * 2.1) * (0.35 + uEnergy * 0.45 + bassSurge * 0.3);
        col += mix(colSapphire, colViolet, 0.5) * aura * 0.55;

        // 3D Parallax Starfield at different depths Z
        for (int layer = 0; layer < 3; layer++) {
          float layerDepth = 2.5 + float(layer) * 1.5;
          vec3 starRayPos = ro + rd * layerDepth;
          vec2 starGrid = starRayPos.xy * (18.0 + float(layer) * 8.0);
          vec2 starId = floor(starGrid);
          vec2 starF = fract(starGrid) - 0.5;
          float starRand = hash(starId + float(layer) * 31.7);

          if (starRand > 0.62) {
            vec2 starOffset = vec2(sin(starRand * 6.28 + time * 1.5), cos(starRand * 6.28 + time * 1.5)) * 0.16;
            float starDist = length(starF - starOffset);
            float starTwinkle = sin(time * 3.5 + starRand * 20.0) * 0.5 + 0.5;
            float starBright = (0.012 / max(starDist, 0.007)) * (starTwinkle * 0.65 + trebleSparkle * 0.8 + beatPulse * 0.5);
            vec3 starColor = mix(colCyan, colGold, fract(starRand * 7.7));
            col += starColor * starBright * (1.0 - smoothstep(0.2, 1.3, r2d)) * (0.6 / (1.0 + float(layer) * 0.5));
          }
        }

        // ----------------------------------------------------
        // 3. 3D RAYMARCHING: SACRED FACETED OCTAHEDRON GEM
        // ----------------------------------------------------
        float crystalScale = 0.78 + bassSurge * 0.35 + beatPulse * 0.28;
        float t = 0.0;
        float hitDist = -1.0;
        vec3 hitPos = vec3(0.0);

        for (int i = 0; i < 48; i++) {
          vec3 p = ro + rd * t;
          float d = sdCrystal(p, crystalScale);
          if (d < 0.002) {
            hitDist = t;
            hitPos = p;
            break;
          }
          t += d * 0.75;
          if (t > 6.0) break;
        }

        // ----------------------------------------------------
        // 4. 3D LIGHTING, FACET NORMALS, FRESNEL & SPECULAR
        // ----------------------------------------------------
        if (hitDist > 0.0) {
          vec3 N = calcCrystalNormal(hitPos, crystalScale);
          vec3 V = -rd;

          // 3D Directional lights
          vec3 L1 = normalize(vec3(0.8, 1.2, 1.5));
          vec3 L2 = normalize(vec3(-0.9, -0.6, 1.0));
          vec3 L3 = normalize(vec3(0.0, 1.8, -0.5)); // Rim light

          // Diffuse illumination on 3D facets
          float diff1 = max(dot(N, L1), 0.0);
          float diff2 = max(dot(N, L2), 0.0);

          // Specular highlights (Blinn-Phong) across 3D facet planes
          vec3 H1 = normalize(L1 + V);
          float spec1 = pow(max(dot(N, H1), 0.0), 36.0) * (1.2 + beatPulse * 2.2 + bassSurge * 0.8);

          vec3 H2 = normalize(L2 + V);
          float spec2 = pow(max(dot(N, H2), 0.0), 28.0) * (0.8 + midWave * 1.2 + trebleSparkle * 0.8);

          // 3D Fresnel rim edge glow
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

          // Facet Ridge Detection (where facet planes intersect)
          vec3 absN = abs(N);
          float ridge = 1.0 - max(max(absN.x, absN.y), absN.z);
          ridge = pow(clamp(ridge * 2.5, 0.0, 1.0), 3.0);

          // Internal Caustic Refraction
          float caustics = sin((hitPos.x + hitPos.y + hitPos.z) * 16.0 + time * 2.0);
          caustics = pow(abs(caustics), 4.0) * 0.45 * (1.0 + midWave * 1.5);

          // Composite 3D gem lighting
          vec3 gemCol = mix(colSapphire, colViolet, diff1 * 0.6 + 0.2);
          gemCol += colCyan * diff2 * 0.45;
          gemCol += colCyan * fresnel * (1.5 + beatPulse * 1.2);
          gemCol += colWhite * (spec1 + spec2) * 1.4;
          gemCol += colCyan * ridge * 1.8 * (1.0 + trebleSparkle * 1.2);
          gemCol += mix(colGold, colCyan, caustics) * (0.3 + caustics);

          col += gemCol * (0.85 + beatPulse * 1.2 + bassSurge * 0.6);
        } else {
          // Volumetric outer crystal glow if ray passes close
          vec3 pClosest = ro + rd * clamp(-dot(ro, rd), 0.0, 4.0);
          float dClose = sdCrystal(pClosest, crystalScale);
          float gemHalo = exp(-dClose * 10.0) * 0.45;
          col += colCyan * gemHalo * (1.0 + beatPulse * 1.2 + bassSurge * 0.7);
        }

        // ----------------------------------------------------
        // 5. 3D SACRED FACET WIREFRAME SKELETON
        // ----------------------------------------------------
        float yOuter = 1.22 + bassSurge * 0.35 + beatPulse * 0.25;
        float xOuter = yOuter / 1.38;
        float zOuter = xOuter;

        // 3D diamond vertices
        vec3 vTop = vec3(0.0, yOuter, 0.0);
        vec3 vBottom = vec3(0.0, -yOuter, 0.0);
        vec3 vEast = vec3(xOuter, 0.0, 0.0);
        vec3 vWest = vec3(-xOuter, 0.0, 0.0);
        vec3 vNorth = vec3(0.0, 0.0, zOuter);
        vec3 vSouth = vec3(0.0, 0.0, -zOuter);

        // Closest point along ray to wireframe
        vec3 pMid3D = ro + rd * 2.8;
        float w1 = distToSegment3D(pMid3D, vTop, vEast);
        float w2 = distToSegment3D(pMid3D, vTop, vWest);
        float w3 = distToSegment3D(pMid3D, vTop, vNorth);
        float w4 = distToSegment3D(pMid3D, vTop, vSouth);
        float w5 = distToSegment3D(pMid3D, vBottom, vEast);
        float w6 = distToSegment3D(pMid3D, vBottom, vWest);
        float w7 = distToSegment3D(pMid3D, vBottom, vNorth);
        float w8 = distToSegment3D(pMid3D, vBottom, vSouth);
        float wEq1 = distToSegment3D(pMid3D, vEast, vNorth);
        float wEq2 = distToSegment3D(pMid3D, vNorth, vWest);
        float wEq3 = distToSegment3D(pMid3D, vWest, vSouth);
        float wEq4 = distToSegment3D(pMid3D, vSouth, vEast);

        float minWire = min(min(min(w1, w2), min(w3, w4)), min(min(w5, w6), min(w7, w8)));
        float minEq = min(min(wEq1, wEq2), min(wEq3, wEq4));
        minWire = min(minWire, minEq);

        float wireGlow = exp(-minWire * 35.0);
        float wireCore = exp(-minWire * 120.0);
        col += colCyan * wireGlow * (0.8 + midWave * 1.4 + beatPulse * 1.2);
        col += colWhite * wireCore * (1.4 + beatPulse * 2.8 + bassSurge * 1.5);

        // ----------------------------------------------------
        // 6. 3D TILTED CELESTIAL ORBITAL GIMBAL RINGS
        // ----------------------------------------------------
        // Ring 1: Tilted 3D orbital plane (passing in front and behind crystal)
        float rRing1 = 0.52 + bassSurge * 0.28 + beatPulse * 0.15;
        mat3 ring1Rot = rotateX(0.48) * rotateY(time * 0.2);
        vec3 pRing1 = ring1Rot * pMid3D;
        float distTorus1 = length(vec2(length(pRing1.xz) - rRing1, pRing1.y));
        float ring1Glow = exp(-distTorus1 * 40.0) * 0.65;
        float ring1Core = exp(-distTorus1 * 140.0) * 1.5;
        // Depth-based lighting: front of ring is brighter, back is softer
        float depthMod1 = smoothstep(-0.8, 0.8, pRing1.z);
        col += mix(colCyan, colGold, 0.4) * (ring1Glow + ring1Core) * (0.7 + depthMod1 * 0.6) * (1.0 + beatPulse * 0.8);

        // Ring 2: Equatorial Celestial Ring with 3D Tick Marks
        float rRing2 = 0.88 + bassSurge * 0.32 + beatPulse * 0.20;
        float distRing2 = abs(length(pMid3D.xz) - rRing2) + abs(pMid3D.y) * 1.8;
        float ring2Angle = atan(pMid3D.z, pMid3D.x);
        float ring2Ticks = pow(abs(sin(ring2Angle * 48.0)), 12.0) * (1.0 - smoothstep(0.0, 0.05, distRing2));
        float ring2Line = exp(-distRing2 * 45.0);
        col += colCyan * ring2Line * (1.0 + beatPulse * 1.4 + bassSurge * 0.8);
        col += colWhite * ring2Ticks * (1.8 + beatPulse * 2.2);

        // Ring 3: Outer Counter-Tilted Celestial Horizon
        float rRing3 = 1.20 + beatPulse * 0.35 + bassSurge * 0.22;
        mat3 ring3Rot = rotateX(-0.42) * rotateZ(time * 0.15);
        vec3 pRing3 = ring3Rot * pMid3D;
        float distTorus3 = length(vec2(length(pRing3.xz) - rRing3, pRing3.y));
        float ring3Glow = exp(-distTorus3 * 35.0) * 0.45;
        col += mix(colSapphire, colViolet, 0.6) * ring3Glow * (1.0 + bassSurge * 1.4 + beatPulse * 0.8);

        // 3D Expanding Shockwave Ring on every beat
        float expandWave = mod(time * 0.8, 2.2);
        float shockDist = abs(length(pMid3D.xz) - (0.4 + beatPulse * 1.5)) + abs(pMid3D.y) * 2.0;
        float shockWave = exp(-shockDist * 22.0) * (beatPulse * 2.2 + 0.08);
        col += mix(colViolet, colCyan, beatPulse) * shockWave;

        // ----------------------------------------------------
        // 7. 3D RADIAL FREQUENCY SPECTRUM CORONA
        // ----------------------------------------------------
        float numBars = 128.0;
        float rRay = length(pMid3D.xz);
        float rayAngle = atan(pMid3D.z, pMid3D.x) + PI;
        float barIdx = floor(rayAngle * (numBars / TWO_PI));
        float barFrac = fract(rayAngle * (numBars / TWO_PI)) - 0.5;
        float barMask = (1.0 - smoothstep(0.08, 0.40, abs(barFrac)));

        float barNoise = hash(vec2(barIdx, 13.37));
        float barHarmonic = sin(barIdx * 0.2) * 0.5 + 0.5;
        float poleWeight = pow(abs(cos(rayAngle * 2.0)), 2.5);

        float rayBase = 0.90 + bassSurge * 0.15;
        float rayHeight = 0.12 + 0.18 * barNoise + 0.10 * barHarmonic;
        rayHeight += bassSurge * 0.55 * poleWeight;
        rayHeight += trebleSparkle * 0.65 * barNoise;
        rayHeight += beatPulse * 0.45;
        float rayTip = rayBase + rayHeight;

        // 3D Disk falloff in Y
        float yDisk = exp(-abs(pMid3D.y) * 18.0);
        float inRay = smoothstep(rayBase - 0.02, rayBase + 0.01, rRay) * (1.0 - smoothstep(rayTip, rayTip + 0.02, rRay)) * barMask * yDisk;
        float rayT = clamp((rRay - rayBase) / max(rayHeight, 0.001), 0.0, 1.0);
        vec3 rayCol = mix(colCyan, colViolet, rayT);
        col += rayCol * inRay * (1.4 + trebleSparkle * 1.2 + beatPulse * 0.8);

        // Tip Beads floating in 3D space
        float beadDist = length(vec3(rRay - rayTip, pMid3D.y * 1.5, barFrac * (TWO_PI / numBars) * rRay));
        float tipBead = exp(-beadDist * 65.0) * barMask;
        vec3 beadCol = mix(colGold, colWhite, barNoise);
        col += beadCol * tipBead * (1.6 + beatPulse * 2.4);

        // ----------------------------------------------------
        // 8. 3D VOLUMETRIC LASER AXIS & CENTRAL GOLDEN CORE
        // ----------------------------------------------------
        // Cylindrical 3D laser along Y axis (radius from Y axis: length(p.xz))
        float laserDist = length(pMid3D.xz);
        float laserFalloff = (1.0 - smoothstep(0.0, 2.2, abs(pMid3D.y)));
        float laserGlow = exp(-laserDist * 28.0) * laserFalloff * 0.8;
        float laserCore = exp(-laserDist * 160.0) * laserFalloff * 2.2;
        col += mix(colCyan, colViolet, abs(pMid3D.y) * 0.4) * laserGlow * (1.0 + beatPulse * 1.5);
        col += colWhite * laserCore * (1.3 + beatPulse * 2.5 + bassSurge * 1.2);

        // Horizontal Celestial Meridian Beam
        float horizDist = length(vec2(pMid3D.y, pMid3D.z));
        float horizFalloff = (1.0 - smoothstep(0.0, 2.0, abs(pMid3D.x)));
        float horizGlow = exp(-horizDist * 32.0) * horizFalloff * 0.6;
        float horizCore = exp(-horizDist * 180.0) * horizFalloff * 1.8;
        col += mix(colGold, colCyan, abs(pMid3D.x) * 0.5) * horizGlow * (1.0 + bassSurge * 1.5);
        col += colWhite * horizCore * (1.2 + beatPulse * 2.2 + bassSurge * 1.4);

        // Glowing 3D Golden Sun Core at the exact center
        float dist3DCenter = length(pMid3D);
        float sunCore = exp(-dist3DCenter * (15.0 - bassSurge * 3.5)) * (2.5 + beatPulse * 4.2 + bassSurge * 3.5);
        float sunGlow = exp(-dist3DCenter * 3.8) * (1.2 + bassSurge * 2.2 + beatPulse * 1.8);
        col += colGold * sunGlow;
        col += colWhite * sunCore;

        // Apex Star Flares at top and bottom 3D crystal tips
        float dTop = length(pMid3D - vTop);
        float dBot = length(pMid3D - vBottom);
        float tipFlares = (exp(-dTop * 18.0) + exp(-dBot * 18.0)) * (1.2 + beatPulse * 2.0);
        float tipCores = (exp(-dTop * 80.0) + exp(-dBot * 80.0)) * (2.5 + beatPulse * 3.0);
        col += colCyan * tipFlares;
        col += colWhite * tipCores;

        // ----------------------------------------------------
        // 9. VIGNETTE & INTENSITY MODULATION
        // ----------------------------------------------------
        float edgeFade = (1.0 - smoothstep(0.95, 1.35, r2d));
        col *= edgeFade;

        col *= uIntensity * (0.95 + uMotionIntensity * 0.35);
        // Soft tonemapping
        col = col / (1.0 + col * 0.14);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  },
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
        float coreGlow = (1.0 - smoothstep(0.0, coreRadius, r)) * (1.2 + uBeat * 1.5);

        // Outer glow falloff
        float vignette = (1.0 - smoothstep(0.2, 1.4, r));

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
        col *= (1.0 - smoothstep(0.4, 1.3, d)) * uIntensity * uMotionIntensity;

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
        float edge = (1.0 - smoothstep(0.0, 0.06, abs(shape)));
        float innerShape = polygonSDF(p * 2.0, 8.0, 0.2 + uTreble * 0.3);
        float innerEdge = (1.0 - smoothstep(0.0, 0.04, abs(innerShape)));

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
        float horizon = (1.0 - smoothstep(0.0, 0.05, abs(uv.y - 0.75)));

        // Glowing retro sun on horizon
        vec2 sunPos = vec2(0.5, 0.78);
        float sunDist = length(uv - sunPos);
        float sunRadius = 0.18 + uBeat * 0.08 * uAudioReactivity;
        float sun = (1.0 - smoothstep(sunRadius - 0.03, sunRadius, sunDist));
        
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

        // Accretion disk glow with valid non-inverted bounds
        float disk = (1.0 - smoothstep(horizonRadius, 1.3, r)) * smoothstep(horizonRadius * 0.8, horizonRadius, r);

        vec3 col = vec3(0.0);
        col += dopplerColor * arms * disk * 2.0;
        col += uAccentColor * photonRing;
        col += uPrimaryColor * disk * (0.5 + uTreble * 1.5);

        // Dynamic quantum relativistic core plasma instead of dead pitch-black void
        float horizonFade = smoothstep(horizonRadius * 0.55, horizonRadius * 0.95, r);
        vec3 corePlasma = mix(uPrimaryColor * 0.35, uSecondaryColor * 0.45, sin(spiral * 3.0 + uTime * 2.0) * 0.5 + 0.5);
        corePlasma += uAccentColor * exp(-r * 8.0) * (0.8 + uBass * 1.6 + uBeat * 1.2);
        col = mix(corePlasma, col, horizonFade);

        // Beat pulse corona flash
        col += uAccentColor * uBeat * 0.35;

        col *= uIntensity * uMotionIntensity;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  },
];

export const CRYSTAL_MANDALA_VERTEX_SHADER = SHADER_TEMPLATES[0].vertexShader;
export const CRYSTAL_MANDALA_FRAGMENT_SHADER = SHADER_TEMPLATES[0].fragmentShader;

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
