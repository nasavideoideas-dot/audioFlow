// CrystalShader.js - Sacred Geometry Crystal Mandala Audio Visualizer
// Faithfully renders the glowing sacred diamond crystal, concentric celestial rings,
// 360-degree radial audio frequency spectrum rays, starlight beads, and celestial laser beam.

export const CrystalShader = {
  name: 'Crystal Sacred Mandala',
  category: 'Sacred Crystal & Geometry',
  tagline: 'Glowing sacred diamond crystal, concentric celestial rings, radial spectrum rays, and celestial laser.',
  uniforms: {
    uTime: { value: 0 },
    uBass: { value: 0 },
    uMid: { value: 0 },
    uTreble: { value: 0 },
    uBeat: { value: 0 },
    uEnergy: { value: 0.5 },
    uIntensity: { value: 1.3 },
    uSpeed: { value: 1.0 },
    uAudioReactivity: { value: 1.4 },
    uComplexity: { value: 3.0 },
    uMotionIntensity: { value: 1.0 },
    uMotionDistortion: { value: 1.0 },
    uDepthParallax: { value: 1.0 },
    uCameraMovement: { value: 0.0 },
    uPrimaryColor: { value: [0.05, 0.85, 1.0] },   // Electric Cyan
    uSecondaryColor: { value: [0.75, 0.25, 0.95] }, // Prismatic Violet
    uAccentColor: { value: [1.0, 0.75, 0.22] },    // Radiant Amber Gold
  },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vPosition;
    varying float vDisplacement;

    void main() {
      vUv = uv;
      vec3 pos = position;
      vPosition = pos;
      vDisplacement = 0.0;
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

    // Distance to 2D line segment for sacred crystal facet tessellation
    float distToSegment(vec2 p, vec2 a, vec2 b) {
      vec2 pa = p - a;
      vec2 ba = b - a;
      float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
      return length(pa - ba * h);
    }

    // Pseudo-random hash for cosmic starlight
    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      // Centered coordinates: [-1.0, 1.0]
      vec2 uv = vUv * 2.0 - 1.0;
      float r = length(uv);
      float angle = atan(uv.y, uv.x);

      // Audio dynamics
      float time = uTime * uSpeed * 0.8;
      float react = uAudioReactivity;
      float bassSurge = uBass * 0.35 * react;
      float beatPulse = uBeat * (1.2 + react * 0.5);
      float midWave = uMid * 0.35 * react;
      float trebleSparkle = uTreble * (1.0 + react);

      // Authentic Sacred Crystal Palette
      vec3 colCyan = mix(vec3(0.05, 0.85, 1.0), uPrimaryColor, 0.35);
      vec3 colSapphire = mix(vec3(0.12, 0.40, 0.98), uPrimaryColor, 0.25);
      vec3 colViolet = mix(vec3(0.72, 0.22, 0.96), uSecondaryColor, 0.40);
      vec3 colMagenta = mix(vec3(0.95, 0.28, 0.72), uSecondaryColor, 0.30);
      vec3 colGold = mix(vec3(1.0, 0.76, 0.22), uAccentColor, 0.40);
      vec3 colWhite = vec3(1.0, 0.98, 0.95);

      vec3 col = vec3(0.008, 0.012, 0.025); // Deep space void baseline

      // -------------------------------------------------------------------------
      // 1. COSMIC STARRY NEBULA & TWINKLING PARTICLES
      // -------------------------------------------------------------------------
      float aura = exp(-r * 2.2) * (0.35 + uEnergy * 0.3);
      col += mix(colSapphire, colViolet, 0.5) * aura * 0.45;

      // Sparkling starry particles
      vec2 starGrid = uv * 32.0;
      vec2 starId = floor(starGrid);
      vec2 starF = fract(starGrid) - 0.5;
      float starRand = hash(starId);
      if (starRand > 0.65) {
        vec2 starOffset = vec2(sin(starRand * 6.28 + time * 1.5), cos(starRand * 6.28 + time * 1.5)) * 0.18;
        float starDist = length(starF - starOffset);
        float starTwinkle = sin(time * 3.5 + starRand * 20.0) * 0.5 + 0.5;
        float starBright = (0.014 / max(starDist, 0.008)) * (starTwinkle * 0.7 + trebleSparkle * 0.5);
        vec3 starColor = mix(colCyan, colGold, fract(starRand * 7.7));
        col += starColor * starBright * smoothstep(1.2, 0.2, r);
      }

      // -------------------------------------------------------------------------
      // 2. CONCENTRIC SACRED CELESTIAL RINGS & ORBITAL TICKS
      // -------------------------------------------------------------------------
      // Inner Celestial Ring framing the core
      float r1 = 0.42 + bassSurge * 0.06;
      float ring1 = exp(-abs(r - r1) * 85.0);
      float ring1Glow = exp(-abs(r - r1) * 20.0) * 0.35;
      col += mix(colCyan, colGold, 0.5) * (ring1 + ring1Glow);

      // Middle Celestial Ring with fine radial tick marks
      float r2 = 0.68 + bassSurge * 0.04;
      float ring2 = exp(-abs(r - r2) * 80.0);
      float ring2Glow = exp(-abs(r - r2) * 22.0) * 0.30;
      float tickCount = 72.0;
      float ticks = pow(abs(sin(angle * tickCount * 0.5)), 12.0) * smoothstep(0.035, 0.0, abs(r - r2));
      col += colCyan * (ring2 + ring2Glow) * (1.0 + beatPulse * 0.3);
      col += colWhite * ticks * 1.4;

      // Outer Boundary Ring
      float r3 = 0.86 + beatPulse * 0.03;
      float ring3 = exp(-abs(r - r3) * 75.0);
      float ring3Glow = exp(-abs(r - r3) * 18.0) * 0.25;
      col += mix(colSapphire, colViolet, 0.6) * (ring3 + ring3Glow);

      // Secondary fine dashed orbital ring
      float r4 = 0.94;
      float ring4 = exp(-abs(r - r4) * 90.0) * (sin(angle * 96.0) > -0.2 ? 0.6 : 0.1);
      col += colCyan * ring4 * 0.6;

      // Expanding beat shockwave ring
      float expandWave = mod(time * 0.6, 1.25);
      float shockWave = exp(-abs(r - expandWave) * 35.0) * beatPulse * 0.6;
      col += colViolet * shockWave;

      // -------------------------------------------------------------------------
      // 3. 360-DEGREE RADIAL FREQUENCY SPECTRUM RAYS & GLOWING TIP BEADS
      // -------------------------------------------------------------------------
      float numBars = 128.0;
      float barAngle = angle + PI;
      float barIdx = floor(barAngle * (numBars / TWO_PI));
      float barFrac = fract(barAngle * (numBars / TWO_PI)) - 0.5;
      float barMask = smoothstep(0.40, 0.08, abs(barFrac));

      float barNoise = hash(vec2(barIdx, 13.37));
      float barHarmonic = sin(barIdx * 0.2) * 0.5 + 0.5;
      float poleWeight = pow(abs(cos(barAngle * 2.0)), 2.5);

      float rayBase = 0.70;
      float rayHeight = 0.10 + 0.14 * barNoise + 0.08 * barHarmonic;
      rayHeight += bassSurge * 0.18 * poleWeight;
      rayHeight += trebleSparkle * 0.16 * barNoise;
      rayHeight += beatPulse * 0.08;
      float rayTip = rayBase + rayHeight;

      float inRay = smoothstep(rayBase - 0.015, rayBase + 0.01, r) * smoothstep(rayTip + 0.02, rayTip, r) * barMask;
      float rayT = clamp((r - rayBase) / max(rayHeight, 0.001), 0.0, 1.0);
      vec3 rayCol = mix(colCyan, colViolet, rayT);
      col += rayCol * inRay * (1.2 + trebleSparkle * 0.4);

      // Glowing Starlight Beads/Dots at Ray Tips
      float beadDist = length(vec2(r - rayTip, barFrac * (TWO_PI / numBars) * r));
      float tipBead = exp(-beadDist * 75.0) * barMask;
      vec3 beadCol = mix(colGold, colWhite, barNoise);
      col += beadCol * tipBead * (1.5 + beatPulse * 0.8);

      // -------------------------------------------------------------------------
      // 4. THE SACRED DIAMOND CRYSTAL (Geometry & Facet Lines)
      // -------------------------------------------------------------------------
      vec2 p = abs(uv);
      float dAspect = 1.42;

      float yOuter = 0.88 + bassSurge * 0.08;
      float xOuter = yOuter / dAspect;

      float yMid = 0.56 + bassSurge * 0.05;
      float xMid = yMid / dAspect;

      float yInner = 0.28 + bassSurge * 0.04;
      float xInner = yInner / dAspect;

      float dOuter = p.x * dAspect + p.y;
      float dMid = p.x * dAspect + p.y;
      float dInner = p.x * dAspect + p.y;

      // Outer Diamond Shell
      float outerEdge = exp(-abs(dOuter - yOuter) * 85.0);
      float outerGlow = exp(-abs(dOuter - yOuter) * 16.0) * 0.4;
      col += colCyan * (outerEdge + outerGlow);

      // Translucent Prismatic Body with caustics
      if (dOuter < yOuter) {
        float prismGrad = clamp(1.0 - dOuter / yOuter, 0.0, 1.0);
        float caustics = sin((uv.x + uv.y) * 18.0 + time) * sin((uv.x - uv.y) * 18.0 - time);
        caustics = pow(abs(caustics), 3.0) * 0.25 * (1.0 + midWave);
        col += mix(colSapphire, colViolet, prismGrad) * (0.28 + caustics);
      }

      // Middle Diamond Shell
      float midEdge = exp(-abs(dMid - yMid) * 95.0);
      float midGlow = exp(-abs(dMid - yMid) * 20.0) * 0.5;
      col += mix(colViolet, colMagenta, 0.6) * (midEdge + midGlow);

      // Sacred Geometry Facet Tessellation Lines
      vec2 vTopOuter = vec2(0.0, yOuter);
      vec2 vSideOuter = vec2(xOuter, 0.0);
      vec2 vTopMid = vec2(0.0, yMid);
      vec2 vSideMid = vec2(xMid, 0.0);
      vec2 vTopInner = vec2(0.0, yInner);
      vec2 vSideInner = vec2(xInner, 0.0);

      float f1 = distToSegment(p, vTopOuter, vSideMid);
      float f2 = distToSegment(p, vTopMid, vSideOuter);
      float f3 = distToSegment(p, vTopMid, vSideInner);
      float f4 = distToSegment(p, vTopInner, vSideMid);
      float f5 = distToSegment(p, vTopOuter, vSideInner);
      float f6 = distToSegment(p, vec2(xMid * 0.5, yMid * 0.5), vec2(0.0, yOuter * 0.7));

      float facetLines = 0.0;
      facetLines += exp(-f1 * 110.0);
      facetLines += exp(-f2 * 110.0);
      facetLines += exp(-f3 * 120.0);
      facetLines += exp(-f4 * 120.0);
      facetLines += exp(-f5 * 100.0);
      facetLines += exp(-f6 * 90.0);

      col += colCyan * facetLines * (0.85 + midWave * 0.6);
      col += colWhite * facetLines * 0.35;

      // Inner Golden Diamond Shell & Core
      float innerEdge = exp(-abs(dInner - yInner) * 110.0);
      float innerGlow = exp(-abs(dInner - yInner) * 22.0) * 0.6;
      col += colGold * (innerEdge + innerGlow) * (1.2 + bassSurge * 0.5);

      if (dInner < yInner) {
        float coreGrad = clamp(1.0 - dInner / yInner, 0.0, 1.0);
        col += mix(colGold, colMagenta, 1.0 - coreGrad) * pow(coreGrad, 1.5) * (0.8 + bassSurge * 0.8);
      }

      // Blinding Sun Core at Center
      float sunCore = exp(-r * 18.0) * (2.0 + beatPulse * 2.0 + bassSurge * 1.5);
      float sunGlow = exp(-r * 5.0) * (1.0 + bassSurge * 0.8);
      col += colGold * sunGlow;
      col += colWhite * sunCore;

      // -------------------------------------------------------------------------
      // 5. VERTICAL CELESTIAL LASER BEAM & HORIZONTAL FLARE
      // -------------------------------------------------------------------------
      // Vertical Laser Core through diamond apexes
      float vertFalloff = smoothstep(1.35, 0.0, abs(uv.y));
      float vertGlow = exp(-abs(uv.x) * 38.0) * vertFalloff * 0.7;
      float vertCore = exp(-abs(uv.x) * 240.0) * vertFalloff * 1.8;
      col += mix(colCyan, colViolet, abs(uv.y) * 0.8) * vertGlow * (1.0 + beatPulse * 0.5);
      col += colWhite * vertCore * (1.2 + beatPulse * 0.8);

      // Horizontal Flare
      float horizFalloff = smoothstep(1.25, 0.0, abs(uv.x));
      float horizGlow = exp(-abs(uv.y) * 50.0) * horizFalloff * 0.5;
      float horizCore = exp(-abs(uv.y) * 260.0) * horizFalloff * 1.5;
      col += mix(colGold, colCyan, abs(uv.x)) * horizGlow * (1.0 + bassSurge);
      col += colWhite * horizCore * (1.0 + beatPulse * 0.5);

      // Center Starburst Cross
      float diag45 = exp(-abs(abs(uv.x) - abs(uv.y)) * 70.0) * exp(-r * 9.0) * (0.9 + beatPulse);
      col += colWhite * diag45;

      // Apex Starburst Flares
      float dTop = length(uv - vec2(0.0, yOuter));
      float dBot = length(uv - vec2(0.0, -yOuter));
      float tipStars = exp(-dTop * 22.0) + exp(-dBot * 22.0);
      float tipCore = exp(-dTop * 90.0) + exp(-dBot * 90.0);
      col += colCyan * tipStars * (1.2 + beatPulse);
      col += colWhite * tipCore * 2.0;

      // -------------------------------------------------------------------------
      // 6. EDGE FADEOUT & VIGNETTE
      // -------------------------------------------------------------------------
      // Seamlessly fades to zero before the edge of the mesh to avoid square clipping
      float edgeFade = smoothstep(1.30, 0.95, r);
      col *= edgeFade;

      col *= uIntensity * (0.95 + uMotionIntensity * 0.35);
      col = col / (1.0 + col * 0.15); // Tone mapping

      gl_FragColor = vec4(col, 1.0);
    }
  `
};
