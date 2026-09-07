import * as THREE from 'three';

export interface AudioGridOptions {
  rows?: number;
  cols?: number;
  spacing?: number;
  baseSize?: number;
  geometryType?: 'box' | 'cylinder' | 'sphere';
  colorStart?: string | THREE.Color;
  colorEnd?: string | THREE.Color;
  audioReactivity?: number;
}

export interface AudioGridInstance {
  mesh: THREE.InstancedMesh;
  update: (frequencyData: Float32Array, beatPulse: number, time: number) => void;
  dispose: () => void;
}

/**
 * Built-in helper: Creates an audio-reactive 2D/3D instanced grid
 * with frequency height displacement and audio color gradients.
 */
export function createAudioGrid(options: AudioGridOptions = {}): AudioGridInstance {
  const rows = options.rows ?? 24;
  const cols = options.cols ?? 24;
  const spacing = options.spacing ?? 0.38;
  const baseSize = options.baseSize ?? 0.28;
  const reactivity = options.audioReactivity ?? 1.5;

  const count = rows * cols;

  let geo: THREE.BufferGeometry;
  if (options.geometryType === 'cylinder') {
    geo = new THREE.CylinderGeometry(baseSize * 0.5, baseSize * 0.5, 1, 16);
  } else if (options.geometryType === 'sphere') {
    geo = new THREE.SphereGeometry(baseSize * 0.6, 12, 12);
  } else {
    geo = new THREE.BoxGeometry(baseSize, 1, baseSize);
  }

  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.2,
    metalness: 0.8,
    color: 0xffffff,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const dummy = new THREE.Object3D();
  const color1 = new THREE.Color(options.colorStart || '#0284c7');
  const color2 = new THREE.Color(options.colorEnd || '#ec4899');
  const tmpColor = new THREE.Color();

  const halfW = ((cols - 1) * spacing) / 2;
  const halfD = ((rows - 1) * spacing) / 2;

  const update = (frequencyData: Float32Array, beatPulse: number, time: number) => {
    const freqLen = frequencyData ? frequencyData.length : 1;
    let idx = 0;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * spacing - halfW;
        const z = r * spacing - halfD;

        // Map radial distance or column to frequency bin
        const distRatio = Math.sqrt(x * x + z * z) / Math.max(halfW, halfD);
        const bin = Math.min(freqLen - 1, Math.floor(distRatio * freqLen * 0.85));
        const freqVal = frequencyData && frequencyData[bin] !== undefined ? frequencyData[bin] : 0.1;

        const wave = Math.sin(time * 2.0 + distRatio * 5.0) * 0.2;
        const h = Math.max(0.1, (freqVal * 3.5 * reactivity + wave + beatPulse * 0.8));

        dummy.position.set(x, h * 0.5, z);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();

        mesh.setMatrixAt(idx, dummy.matrix);

        // Gradient color based on frequency height
        const mixRatio = Math.min(1, Math.max(0, freqVal * 1.4 + beatPulse * 0.3));
        tmpColor.copy(color1).lerp(color2, mixRatio);
        mesh.setColorAt(idx, tmpColor);

        idx++;
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  const dispose = () => {
    geo.dispose();
    mat.dispose();
  };

  return { mesh, update, dispose };
}

export interface ParticleCloudOptions {
  count?: number;
  radius?: number;
  size?: number;
  color?: string | THREE.Color;
  vortexSpeed?: number;
}

export interface ParticleCloudInstance {
  points: THREE.Points;
  update: (frequencyData: Float32Array, beatPulse: number, time: number) => void;
  dispose: () => void;
}

/**
 * Built-in helper: Creates an audio-reactive particle vortex cloud
 */
export function createParticleCloud(options: ParticleCloudOptions = {}): ParticleCloudInstance {
  const count = options.count ?? 1800;
  const radius = options.radius ?? 5.5;
  const size = options.size ?? 0.08;
  const cloudColor = new THREE.Color(options.color || '#38bdf8');
  const vortexSpeed = options.vortexSpeed ?? 0.5;

  const positions = new Float32Array(count * 3);
  const basePositions = new Float32Array(count * 3);
  const angles = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 2 - 1);
    const r = radius * (0.3 + Math.random() * 0.7);

    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = (Math.random() - 0.5) * 3.5;
    const z = r * Math.sin(phi) * Math.sin(theta);

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    basePositions[i * 3] = x;
    basePositions[i * 3 + 1] = y;
    basePositions[i * 3 + 2] = z;

    angles[i] = theta;
    speeds[i] = 0.3 + Math.random() * 0.7;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: cloudColor,
    size,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);

  const update = (frequencyData: Float32Array, beatPulse: number, time: number) => {
    const pos = geometry.attributes.position.array as Float32Array;
    const freqLen = frequencyData ? frequencyData.length : 1;
    const bass = frequencyData && frequencyData[0] ? frequencyData[0] : 0;

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      angles[i] += speeds[i] * vortexSpeed * 0.02 * (1.0 + beatPulse * 1.5);

      const bin = Math.floor((i / count) * freqLen * 0.5);
      const freq = frequencyData && frequencyData[bin] ? frequencyData[bin] : 0;

      const r = Math.sqrt(basePositions[idx] * basePositions[idx] + basePositions[idx + 2] * basePositions[idx + 2]);
      const currentR = r * (1.0 + beatPulse * 0.4 + bass * 0.2);

      pos[idx] = Math.cos(angles[i]) * currentR;
      pos[idx + 1] = basePositions[idx + 1] + Math.sin(time * 3 + angles[i]) * (0.3 + freq * 1.5);
      pos[idx + 2] = Math.sin(angles[i]) * currentR;
    }

    geometry.attributes.position.needsUpdate = true;
    points.rotation.y += 0.002 * (1.0 + beatPulse);
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return { points, update, dispose };
}

export interface AudioRingsOptions {
  ringCount?: number;
  radiusStep?: number;
  segments?: number;
  tubeRadius?: number;
  primaryColor?: string | THREE.Color;
  accentColor?: string | THREE.Color;
}

export interface AudioRingsInstance {
  group: THREE.Group;
  update: (frequencyData: Float32Array, beatPulse: number, time: number) => void;
  dispose: () => void;
}

/**
 * Built-in helper: Creates concentric equalizer audio rings
 */
export function createAudioRings(options: AudioRingsOptions = {}): AudioRingsInstance {
  const ringCount = options.ringCount ?? 8;
  const radiusStep = options.radiusStep ?? 0.55;
  const segments = options.segments ?? 64;
  const tube = options.tubeRadius ?? 0.035;

  const group = new THREE.Group();
  const rings: THREE.Mesh[] = [];
  const color1 = new THREE.Color(options.primaryColor || '#6366f1');
  const color2 = new THREE.Color(options.accentColor || '#38bdf8');

  for (let i = 0; i < ringCount; i++) {
    const r = (i + 1) * radiusStep;
    const geo = new THREE.TorusGeometry(r, tube, 8, segments);
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color().copy(color1).lerp(color2, i / ringCount),
      roughness: 0.1,
      metalness: 0.9,
      emissive: new THREE.Color().copy(color1).multiplyScalar(0.2),
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = Math.PI / 2;
    group.add(mesh);
    rings.push(mesh);
  }

  const update = (frequencyData: Float32Array, beatPulse: number, time: number) => {
    const freqLen = frequencyData ? frequencyData.length : 1;
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      const bin = Math.min(freqLen - 1, Math.floor((i / ringCount) * (freqLen * 0.6)));
      const val = frequencyData && frequencyData[bin] ? frequencyData[bin] : 0;

      const scale = 1.0 + val * 0.8 + (i === 0 ? beatPulse * 0.5 : 0);
      ring.scale.set(scale, scale, scale);
      ring.position.y = Math.sin(time * 2 + i * 0.4) * 0.15 + val * 0.4;
      ring.rotation.z += (0.005 + val * 0.02) * (i % 2 === 0 ? 1 : -1);
    }
  };

  const dispose = () => {
    rings.forEach((r) => {
      r.geometry.dispose();
      (r.material as THREE.Material).dispose();
    });
  };

  return { group, update, dispose };
}
