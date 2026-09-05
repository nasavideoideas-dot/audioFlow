import * as THREE from 'three';
import { IVisualScene, SceneRenderContext } from './BaseScene';
import { SHADER_TEMPLATES, ShaderTemplateDefinition, ShaderTemplateId } from '../shaders/shaderTemplates';
import { DEFAULT_SHADER_TEMPLATE_CONFIG } from '../types';

export class ShaderLibraryScene implements IVisualScene {
  public group = new THREE.Group();

  private mesh: THREE.Mesh | null = null;
  private material: THREE.ShaderMaterial | null = null;
  private geometry: THREE.BufferGeometry | null = null;
  private activeTemplateId: ShaderTemplateId = 'pulse';
  private time = 0;
  private lastCustomFrag?: string;
  private lastCustomVert?: string;

  public init(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    this.buildShaderMesh('pulse');
  }

  private buildShaderMesh(templateId: ShaderTemplateId, customVert?: string, customFrag?: string) {
    // Clean up existing
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.geometry?.dispose();
      this.material?.dispose();
      this.mesh = null;
      this.geometry = null;
      this.material = null;
    }

    const tmpl = SHADER_TEMPLATES.find((t) => t.id === templateId) || SHADER_TEMPLATES[0];
    this.activeTemplateId = tmpl.id;
    this.lastCustomVert = customVert;
    this.lastCustomFrag = customFrag;

    // Geometry based on template specification
    if (tmpl.geometryType === 'sphere') {
      this.geometry = new THREE.SphereGeometry(2.2, 128, 128);
    } else if (tmpl.geometryType === 'torus') {
      this.geometry = new THREE.TorusGeometry(2.0, 0.7, 64, 128);
    } else {
      // Default high-tessellation plane for shockwaves and flow fields
      this.geometry = new THREE.PlaneGeometry(12, 12, 160, 160);
    }

    const vertCode = customVert || tmpl.vertexShader;
    const fragCode = customFrag || tmpl.fragmentShader;

    this.material = new THREE.ShaderMaterial({
      vertexShader: vertCode,
      fragmentShader: fragCode,
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uBeat: { value: 0 },
        uEnergy: { value: 0 },
        uSpeed: { value: tmpl.defaultParams.speed },
        uIntensity: { value: tmpl.defaultParams.intensity },
        uAudioReactivity: { value: tmpl.defaultParams.audioReactivity },
        uComplexity: { value: tmpl.defaultParams.complexity },
        uPrimaryColor: { value: new THREE.Color(tmpl.defaultParams.primaryColor) },
        uSecondaryColor: { value: new THREE.Color(tmpl.defaultParams.secondaryColor) },
        uAccentColor: { value: new THREE.Color(tmpl.defaultParams.accentColor) },
      },
      side: THREE.DoubleSide,
      transparent: true,
      wireframe: tmpl.defaultParams.wireframe,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.group.add(this.mesh);
  }

  public update(ctx: SceneRenderContext) {
    const config = ctx.config.shaderTemplate || DEFAULT_SHADER_TEMPLATE_CONFIG;
    const targetTemplateId = config.activeTemplate || 'pulse';

    // Rebuild if template or custom shader source changed
    const customVert = config.customGlslVertex;
    const customFrag = config.customGlslFragment;

    if (
      targetTemplateId !== this.activeTemplateId ||
      customVert !== this.lastCustomVert ||
      customFrag !== this.lastCustomFrag ||
      !this.mesh ||
      !this.material
    ) {
      this.buildShaderMesh(targetTemplateId, customVert, customFrag);
    }

    if (!this.mesh || !this.material) return;

    // Advance time modulated by speed
    const speed = config.speed ?? 1.0;
    this.time += ctx.delta * speed;

    // Extract audio signals with band emphasis
    const focus = config.audioBandFocus || 'all';
    let bass = ctx.bass ?? ctx.features.bassValue;
    let mid = ctx.mid ?? ctx.features.midValue;
    let treble = ctx.treble ?? ctx.features.trebleValue;
    let beat = ctx.beatPulse ?? ctx.features.beatPulse;

    if (focus === 'bass') {
      bass *= 1.5;
      mid *= 0.6;
      treble *= 0.6;
    } else if (focus === 'mid') {
      mid *= 1.5;
      bass *= 0.7;
    } else if (focus === 'treble') {
      treble *= 1.6;
    } else if (focus === 'beat') {
      beat *= 1.8;
    }

    const audioReactivity = config.audioReactivity ?? 1.4;
    const intensity = config.intensity ?? 1.2;
    const complexity = config.complexity ?? 3.0;

    // Apply uniforms
    const u = this.material.uniforms;
    u.uTime.value = this.time;
    u.uBass.value = bass;
    u.uMid.value = mid;
    u.uTreble.value = treble;
    u.uBeat.value = beat;
    u.uEnergy.value = ctx.energy ?? ctx.features.energyValue;
    u.uSpeed.value = speed;
    u.uIntensity.value = intensity;
    u.uAudioReactivity.value = audioReactivity;
    u.uComplexity.value = complexity;

    if (config.primaryColor) {
      u.uPrimaryColor.value.set(config.primaryColor);
    }
    if (config.secondaryColor) {
      u.uSecondaryColor.value.set(config.secondaryColor);
    }
    if (config.accentColor) {
      u.uAccentColor.value.set(config.accentColor);
    }

    this.material.wireframe = !!config.wireframe;

    // Subtle 3D mesh rotation if sphere or 3D geometry
    if (this.mesh.geometry instanceof THREE.SphereGeometry || this.mesh.geometry instanceof THREE.TorusGeometry) {
      this.mesh.rotation.y += ctx.delta * 0.3 * speed;
      this.mesh.rotation.x += ctx.delta * 0.15 * speed;
    } else {
      // Gentle floating tilt for planar layouts
      this.mesh.rotation.z = Math.sin(this.time * 0.2) * 0.05;
    }
  }

  public getCameraHint() {
    return {
      fov: 48,
      distance: 6.2,
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  public dispose() {
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.geometry?.dispose();
      this.material?.dispose();
      this.mesh = null;
      this.geometry = null;
      this.material = null;
    }
    this.group.clear();
  }
}
