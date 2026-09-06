import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';

export class LiquidSpectrumScene implements IVisualScene {
  public group = new THREE.Group();
  private mesh: THREE.Mesh | null = null;
  private material: THREE.ShaderMaterial | null = null;
  private geometry: THREE.PlaneGeometry | null = null;
  private time = 0;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.geometry = new THREE.PlaneGeometry(12, 12, 160, 160);

    const vertexShader = `
      uniform float uTime;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uBeat;
      uniform float uDistortion;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPosition;
      varying float vDisplacement;

      // GLSL Simplex Noise 2D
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
        m = m*m ;
        m = m*m ;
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

      void main() {
        vUv = uv;
        vec3 pos = position;

        float distFromCenter = length(pos.xy);

        // Bass creates large rolling waves
        float wave1 = sin(pos.x * 0.8 + uTime * 1.2) * cos(pos.y * 0.8 + uTime * 0.9) * (uBass * 1.8);
        
        // Mid creates secondary cross-currents
        float wave2 = snoise(pos.xy * 0.4 + vec2(uTime * 0.6)) * (uMid * 1.1);

        // Treble creates fine liquid surface ripples
        float wave3 = sin(pos.x * 4.0 + uTime * 3.0) * sin(pos.y * 4.0 + uTime * 2.8) * (uTreble * 0.35);

        // Beat creates a circular expanding shockwave pulse
        float shock = sin(distFromCenter * 3.5 - uTime * 6.0) * exp(-distFromCenter * 0.4) * (uBeat * 1.4);

        float totalDisp = (wave1 + wave2 + wave3 + shock) * uDistortion;
        pos.z += totalDisp;
        vDisplacement = totalDisp;

        // Approximate normal
        float delta = 0.05;
        float dX = (sin((pos.x + delta) * 0.8 + uTime * 1.2) - sin((pos.x - delta) * 0.8 + uTime * 1.2)) * (uBass + 0.2);
        float dY = (cos((pos.y + delta) * 0.8 + uTime * 0.9) - cos((pos.y - delta) * 0.8 + uTime * 0.9)) * (uBass + 0.2);
        vNormal = normalize(vec3(-dX, -dY, 1.0));

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `;

    const fragmentShader = `
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform float uGlow;
      uniform float uTime;
      uniform vec3 uKeyLightColor;
      uniform float uKeyLightIntensity;
      uniform vec3 uFillLightColor;
      uniform float uLightingEnabled;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPosition;
      varying float vDisplacement;

      void main() {
        vec3 normal = normalize(vNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPosition);

        // Fresnel term
        float fresnel = pow(1.0 - max(0.0, dot(normal, viewDir)), 3.0);

        // Color blending based on height displacement & normal
        float heightFactor = clamp((vDisplacement + 1.2) * 0.4, 0.0, 1.0);
        vec3 baseCol = mix(uSecondaryColor, uPrimaryColor, heightFactor);

        // Iridescent reflection highlight
        vec3 iridescent = uAccentColor * fresnel * (1.0 + uGlow * 1.5);

        // Specular highlight powered by Studio Lighting Rig
        vec3 lightDir = normalize(vec3(0.5, 0.8, 1.0));
        vec3 halfVec = normalize(lightDir + viewDir);
        float spec = pow(max(0.0, dot(normal, halfVec)), 28.0);

        vec3 lightShine = vec3(0.0);
        if (uLightingEnabled > 0.5) {
          lightShine = (uKeyLightColor * spec * uKeyLightIntensity * 0.65) + (uFillLightColor * fresnel * 0.35);
        } else {
          lightShine = vec3(spec * 0.1);
        }

        vec3 finalColor = baseCol + iridescent + lightShine;

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `;

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uBeat: { value: 0 },
        uDistortion: { value: 1.0 },
        uPrimaryColor: { value: new THREE.Color('#38bdf8') },
        uSecondaryColor: { value: new THREE.Color('#0f172a') },
        uAccentColor: { value: new THREE.Color('#ec4899') },
        uGlow: { value: 1.0 },
        uKeyLightColor: { value: new THREE.Color('#ffffff') },
        uKeyLightIntensity: { value: 1.4 },
        uFillLightColor: { value: new THREE.Color('#bfdbfe') },
        uLightingEnabled: { value: 1.0 },
      },
      wireframe: false,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.rotation.x = -Math.PI / 3.2; // tilted cinematic angle
    this.mesh.position.y = -0.5;
    this.group.add(this.mesh);
  }

  public update(ctx: SceneRenderContext) {
    if (!this.material || !this.mesh) return;

    this.time += ctx.delta * (ctx.motion.speed * 0.9 + ctx.targets.particleSpeed * 0.4);

    const bass = (ctx.bass ?? ctx.features.bassValue) * ctx.targets.deformation;
    const mid = (ctx.mid ?? ctx.features.midValue) * (0.8 + ctx.targets.rotation * 0.4);
    const treble = (ctx.treble ?? ctx.features.trebleValue) * (0.8 + ctx.targets.particleSpeed * 0.4);
    const beat = (ctx.beatPulse ?? ctx.features.beatPulse) * ctx.targets.scalePulse;

    this.material.uniforms.uTime.value = this.time;
    this.material.uniforms.uBass.value = bass;
    this.material.uniforms.uMid.value = mid;
    this.material.uniforms.uTreble.value = treble;
    this.material.uniforms.uBeat.value = beat;
    this.material.uniforms.uDistortion.value =
      ctx.motion.distortion * ctx.motion.intensity * (0.8 + ctx.targets.deformation * 0.4);
    this.material.uniforms.uGlow.value = ctx.effects.glow * ctx.targets.glowIntensity;

    this.material.uniforms.uPrimaryColor.value.set(ctx.config.primaryColor);
    this.material.uniforms.uSecondaryColor.value.set(ctx.config.secondaryColor);
    this.material.uniforms.uAccentColor.value.set(ctx.config.accentColor);

    // Update Studio Lighting response
    const lighting = ctx.config.lighting;
    const isLit = lighting?.enabled ?? true;
    this.material.uniforms.uLightingEnabled.value = isLit ? 1.0 : 0.0;
    if (lighting?.keyColor) {
      this.material.uniforms.uKeyLightColor.value.set(lighting.keyColor);
    }
    if (lighting?.fillColor) {
      this.material.uniforms.uFillLightColor.value.set(lighting.fillColor);
    }
    this.material.uniforms.uKeyLightIntensity.value =
      (lighting?.keyIntensity ?? 3.0) * (lighting?.masterIntensity ?? 1.4) * 0.35;

    this.material.wireframe = ctx.config.wireframe;

    // Gentle audio and camera reactive tilt
    this.mesh.rotation.z = Math.sin(this.time * 0.2) * 0.12 * ctx.targets.rotation + (ctx.targets.cameraMotion * 0.04);
  }

  public getCameraHint() {
    return {
      fov: 45,
      distance: 6.8,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    this.geometry?.dispose();
    this.material?.dispose();
    if (this.mesh) {
      this.group.remove(this.mesh);
    }
  }
}
