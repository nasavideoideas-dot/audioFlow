import * as THREE from 'three';

export interface CinemaEffectsShaderUniforms {
  tDiffuse: { value: THREE.Texture | null };
  uChromaticAberration: { value: number };
  uVignette: { value: number };
  uFilmGrain: { value: number };
  uMist: { value: number };
  uTime: { value: number };
  uBeatPulse: { value: number };
  uResolution: { value: THREE.Vector2 };
}

export const CinemaEffectsShader = {
  name: 'CinemaEffectsShader',
  uniforms: {
    tDiffuse: { value: null },
    uChromaticAberration: { value: 0.0 },
    uVignette: { value: 0.0 },
    uFilmGrain: { value: 0.0 },
    uMist: { value: 0.0 },
    uTime: { value: 0.0 },
    uBeatPulse: { value: 0.0 },
    uResolution: { value: new THREE.Vector2(1920, 1080) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uChromaticAberration;
    uniform float uVignette;
    uniform float uFilmGrain;
    uniform float uMist;
    uniform float uTime;
    uniform float uBeatPulse;
    uniform vec2 uResolution;
    varying vec2 vUv;

    // High quality pseudo-random generator
    float random(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453123);
    }

    void main() {
      vec2 uv = vUv;
      vec2 center = vec2(0.5);
      vec2 toCenter = uv - center;
      float dist = length(toCenter);

      // 1. Chromatic Aberration:
      // Real-time radial color fringing across red, green, and blue channels
      vec3 color;
      if (uChromaticAberration > 0.001) {
        float caShift = (uChromaticAberration * 0.038) + (uBeatPulse * uChromaticAberration * 0.016);
        vec2 offset = toCenter * (dist * caShift);
        
        float r = texture2D(tDiffuse, uv + offset).r;
        float g = texture2D(tDiffuse, uv).g;
        float b = texture2D(tDiffuse, uv - offset).b;
        color = vec3(r, g, b);
      } else {
        color = texture2D(tDiffuse, uv).rgb;
      }

      // 2. Atmospheric Mist (ambient depth haze & aerial diffusion)
      if (uMist > 0.001) {
        vec3 mistColor = vec3(0.07, 0.10, 0.19);
        float radialFalloff = 0.35 + 0.65 * smoothstep(0.0, 0.8, dist);
        float mistDrift = 0.92 + 0.08 * sin(uTime * 0.75 + dist * 5.0);
        float mistFactor = clamp(uMist * 0.7 * radialFalloff * mistDrift, 0.0, 0.85);
        color = mix(color, mistColor, mistFactor);
      }

      // 3. Vignette Falloff:
      // Darkens corners to direct visual attention towards the center
      if (uVignette > 0.001) {
        float radius = max(0.1, 0.82 - uVignette * 0.38);
        float softness = 0.32 + uVignette * 0.28;
        float vig = smoothstep(radius, radius - softness, dist);
        color *= mix(1.0, vig, clamp(uVignette * 1.15, 0.0, 1.0));
      }

      // 4. Cinematic Film Grain:
      // Simulates organic 35mm silver-halide film grain dancing on frame
      if (uFilmGrain > 0.001) {
        vec2 grainCoord = gl_FragCoord.xy;
        float grainTime = fract(uTime * 21.731);
        float noise = (random(grainCoord + grainTime * 100.0) - 0.5) * 2.0;

        float lum = dot(color, vec3(0.299, 0.587, 0.114));
        float midtoneWeight = 1.0 - 2.0 * abs(lum - 0.5);
        midtoneWeight = clamp(midtoneWeight, 0.35, 1.0);

        float grainAmount = uFilmGrain * 0.26 * midtoneWeight;
        color += vec3(noise * grainAmount);
      }

      // Do not clamp max so HDR highlights remain intact for OutputPass tone mapping
      gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
    }
  `,
};
