import { ProgrammaticWorldDefinition } from './programmaticWorldTypes';

export const STARTER_PROGRAMMATIC_TEMPLATES: ProgrammaticWorldDefinition[] = [
  {
    id: 'starter-quantum-torus',
    name: 'Quantum Torus Knot',
    category: 'Parametric Geometry',
    tagline: 'Self-intertwining mathematical torus knot with audio-reactive surface displacement and particle corona.',
    description: 'Dynamic Three.js procedural scene. Bass drives radial knot expansion, mid-range harmonics induce axial twist, and beats fire glowing particle bursts.',
    audioSignature: 'Bass: Knot Scale • Mid: Twist Speed • Beat: Corona Flash',
    cameraFov: 45,
    cameraDistance: 6.5,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isBuiltin: true,
    code: `// -------------------------------------------------------------
// Quantum Torus Knot - Programmatic 3D Visual World
// -------------------------------------------------------------

return {
  init(group, renderer, scene, THREE) {
    this.group = group;

    // 1. Central Torus Knot Mesh
    const geom = new THREE.TorusKnotGeometry(1.6, 0.42, 160, 32, 2, 3);
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      metalness: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      wireframe: false,
    });
    this.mesh = new THREE.Mesh(geom, mat);
    group.add(this.mesh);

    // 2. Glowing Wireframe Shell
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.25,
    });
    this.wireMesh = new THREE.Mesh(geom, wireMat);
    this.wireMesh.scale.setScalar(1.03);
    group.add(this.wireMesh);

    // 3. Orbiting Particle Corona
    const particleCount = 1200;
    const pGeom = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    this.originalPos = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const cosVal = Math.max(-1, Math.min(1, Math.random() * 2 - 1));
      const phi = Math.acos(cosVal);
      const r = 2.4 + Math.random() * 1.8;

      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      this.originalPos[i * 3] = x;
      this.originalPos[i * 3 + 1] = y;
      this.originalPos[i * 3 + 2] = z;

      // Radiant cyan/indigo/amber palette
      const color = new THREE.Color().setHSL(0.55 + Math.random() * 0.25, 0.9, 0.65);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    pGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pGeom.computeBoundingSphere();

    const pMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });
    this.particles = new THREE.Points(pGeom, pMat);
    this.particles.frustumCulled = false;
    group.add(this.particles);

    // 4. Equatorial Gimbal Ring
    const ringGeom = new THREE.TorusGeometry(3.2, 0.025, 16, 100);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.6,
    });
    this.ring = new THREE.Mesh(ringGeom, ringMat);
    this.ring.rotation.x = Math.PI / 2.5;
    group.add(this.ring);
  },

  update(ctx, THREE) {
    const delta = Number.isFinite(ctx.delta) ? ctx.delta : 0.016;
    const elapsedTime = Number.isFinite(ctx.elapsedTime) ? ctx.elapsedTime : 0;
    const bass = Number.isFinite(ctx.bass) ? ctx.bass : 0;
    const mid = Number.isFinite(ctx.mid) ? ctx.mid : 0;
    const treble = Number.isFinite(ctx.treble) ? ctx.treble : 0;
    const beatPulse = Number.isFinite(ctx.beatPulse) ? ctx.beatPulse : 0;

    // 1. Mesh audio-reactive rotation & scale
    if (this.mesh) {
      this.mesh.rotation.x += delta * (0.6 + bass * 1.4);
      this.mesh.rotation.y += delta * (0.8 + mid * 1.2);
      this.mesh.rotation.z += delta * (0.4 + treble * 0.8);

      const baseScale = 1.0 + bass * 0.35 + beatPulse * 0.28;
      this.mesh.scale.setScalar(baseScale);

      // Color reactivity on beats
      if (this.mesh.material && this.mesh.material.emissive) {
        this.mesh.material.emissiveIntensity = 0.35 + beatPulse * 1.8 + bass * 0.8;
      }
    }

    if (this.wireMesh && this.mesh) {
      this.wireMesh.rotation.copy(this.mesh.rotation);
      this.wireMesh.scale.copy(this.mesh.scale).multiplyScalar(1.03 + beatPulse * 0.06);
    }

    // 2. Orbiting particles reactive swirl
    if (this.particles) {
      this.particles.rotation.y += delta * (0.3 + mid * 0.8);
      this.particles.rotation.x -= delta * (0.2 + bass * 0.4);

      const posAttr = this.particles.geometry.attributes.position;
      const arr = posAttr.array;
      const count = arr.length / 3;
      const expansion = 1.0 + beatPulse * 0.45 + bass * 0.25;

      if (!this.originalPos || this.originalPos.length < count * 3) {
        this.originalPos = new Float32Array(arr);
      }

      for (let i = 0; i < count; i++) {
        const ox = Number.isFinite(this.originalPos[i * 3]) ? this.originalPos[i * 3] : 0;
        const oy = Number.isFinite(this.originalPos[i * 3 + 1]) ? this.originalPos[i * 3 + 1] : 0;
        const oz = Number.isFinite(this.originalPos[i * 3 + 2]) ? this.originalPos[i * 3 + 2] : 0;

        // Harmonic ripple wave
        const wave = Math.sin(elapsedTime * 3.0 + i * 0.05) * 0.12 * (1.0 + treble);
        arr[i * 3] = ox * expansion + wave;
        arr[i * 3 + 1] = oy * expansion + wave;
        arr[i * 3 + 2] = oz * expansion + wave;
      }
      posAttr.needsUpdate = true;
    }

    // 3. Gimbal ring rotation
    if (this.ring) {
      this.ring.rotation.z += delta * (0.5 + treble * 1.2);
      this.ring.rotation.y += delta * 0.2;
      const rScale = 1.0 + beatPulse * 0.2 + bass * 0.15;
      this.ring.scale.setScalar(rScale);
    }
  },

  dispose() {
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
    }
    if (this.wireMesh) {
      this.wireMesh.geometry.dispose();
      this.wireMesh.material.dispose();
    }
    if (this.particles) {
      this.particles.geometry.dispose();
      this.particles.material.dispose();
    }
    if (this.ring) {
      this.ring.geometry.dispose();
      this.ring.material.dispose();
    }
  },

  getCameraHint() {
    return { fov: 45, distance: 6.5 };
  }
};
`,
  },

  {
    id: 'starter-cyber-matrix',
    name: 'Cybernetic Matrix Grid',
    category: 'Instanced Systems',
    tagline: 'Audio-reactive 3D instanced city grid pulsating to frequency spectrum bands.',
    description: 'Procedural 16x16 3D instanced cube matrix. Each column height is bound to real-time audio frequency bins, illuminated by dynamic cyber-neon lighting.',
    audioSignature: 'Low Freq: Center Towers • High Freq: Perimeter Ripples • Beat: Flash Elevation',
    cameraFov: 50,
    cameraDistance: 8.0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isBuiltin: true,
    code: `// -------------------------------------------------------------
// Cybernetic Matrix Grid - Programmatic 3D Visual World
// -------------------------------------------------------------

return {
  init(group, renderer, scene, THREE) {
    this.group = group;
    const size = 16;
    const count = size * size;
    this.gridSize = size;
    this.count = count;

    // Instanced mesh for high 60fps performance
    const geom = new THREE.BoxGeometry(0.38, 1.0, 0.38);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.2,
      metalness: 0.9,
    });

    this.instancedMesh = new THREE.InstancedMesh(geom, mat, count);
    this.dummy = new THREE.Object3D();

    const colors = new Float32Array(count * 3);
    const spacing = 0.52;
    const offset = (size * spacing) / 2 - spacing / 2;

    for (let x = 0; x < size; x++) {
      for (let z = 0; z < size; z++) {
        const index = x * size + z;
        const px = x * spacing - offset;
        const pz = z * spacing - offset;

        this.dummy.position.set(px, 0, pz);
        this.dummy.scale.set(1, 0.2, 1);
        this.dummy.updateMatrix();
        this.instancedMesh.setMatrixAt(index, this.dummy.matrix);

        // Gradient coloring from center outward
        const distFromCenter = Math.hypot(px, pz) / offset;
        const col = new THREE.Color().setHSL(0.55 + distFromCenter * 0.25, 0.9, 0.5);
        this.instancedMesh.setColorAt(index, col);
      }
    }

    this.instancedMesh.instanceMatrix.needsUpdate = true;
    if (this.instancedMesh.instanceColor) {
      this.instancedMesh.instanceColor.needsUpdate = true;
    }
    group.add(this.instancedMesh);

    // Floating Core Beacon
    const beaconGeom = new THREE.OctahedronGeometry(0.8, 0);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
    });
    this.beacon = new THREE.Mesh(beaconGeom, beaconMat);
    this.beacon.position.y = 2.5;
    group.add(this.beacon);
  },

  update(ctx, THREE) {
    const { delta, elapsedTime, bass, mid, treble, beatPulse, frequencyData } = ctx;
    const size = this.gridSize;
    const spacing = 0.52;
    const offset = (size * spacing) / 2 - spacing / 2;

    if (this.instancedMesh) {
      for (let x = 0; x < size; x++) {
        for (let z = 0; z < size; z++) {
          const index = x * size + z;
          const px = x * spacing - offset;
          const pz = z * spacing - offset;
          const dist = Math.hypot(px, pz);

          // Sample audio frequency band based on radial distance
          const freqIndex = Math.min(63, Math.floor((dist / 4.5) * 64));
          const freqVal = frequencyData && frequencyData.length > freqIndex
            ? frequencyData[freqIndex]
            : (bass * 0.6 + mid * 0.4);

          // Compute column height
          const ripple = Math.sin(dist * 2.5 - elapsedTime * 4.0) * 0.2;
          const height = Math.max(0.15, (freqVal * 3.8 + beatPulse * 1.5 + ripple));

          this.dummy.position.set(px, height * 0.5, pz);
          this.dummy.scale.set(1.0, height, 1.0);
          this.dummy.updateMatrix();
          this.instancedMesh.setMatrixAt(index, this.dummy.matrix);

          // Pulse color on beat
          const hue = 0.52 + (freqVal * 0.3) + (beatPulse * 0.1);
          const brightness = 0.35 + (freqVal * 0.45) + (beatPulse * 0.3);
          const col = new THREE.Color().setHSL(hue % 1.0, 0.95, brightness);
          this.instancedMesh.setColorAt(index, col);
        }
      }

      this.instancedMesh.instanceMatrix.needsUpdate = true;
      if (this.instancedMesh.instanceColor) {
        this.instancedMesh.instanceColor.needsUpdate = true;
      }
    }

    if (this.beacon) {
      this.beacon.rotation.x += delta * (0.8 + bass);
      this.beacon.rotation.y += delta * (1.2 + mid);
      this.beacon.position.y = 2.4 + Math.sin(elapsedTime * 2.0) * 0.4 + beatPulse * 0.5;
      const bScale = 1.0 + beatPulse * 0.5 + bass * 0.3;
      this.beacon.scale.setScalar(bScale);
    }
  },

  dispose() {
    if (this.instancedMesh) {
      this.instancedMesh.geometry.dispose();
      if (Array.isArray(this.instancedMesh.material)) {
        this.instancedMesh.material.forEach(m => m.dispose());
      } else {
        this.instancedMesh.material.dispose();
      }
    }
    if (this.beacon) {
      this.beacon.geometry.dispose();
      this.beacon.material.dispose();
    }
  },

  getCameraHint() {
    return { fov: 50, distance: 8.0 };
  }
};
`,
  },

  {
    id: 'starter-cosmic-vortex',
    name: 'Cosmic Vortex Singularity',
    category: 'Astrophysical Dynamics',
    tagline: 'Gravitational particle singularity with multi-arm spiral accretion arms.',
    description: '2,500 GPU particle accretion disk spiraling into a central event horizon. Bass flexes the Schwarzschild radius while treble sparks photon flares.',
    audioSignature: 'Bass: Singularity Core • Mid: Spiral Velocity • Treble: Photon Flares',
    cameraFov: 45,
    cameraDistance: 7.0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isBuiltin: true,
    code: `// -------------------------------------------------------------
// Cosmic Vortex Singularity - Programmatic 3D Visual World
// -------------------------------------------------------------

return {
  init(group, renderer, scene, THREE) {
    this.group = group;
    const count = 3000;
    this.count = count;

    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    this.particleData = [];

    const arms = 3;
    for (let i = 0; i < count; i++) {
      const radius = 0.8 + Math.pow(Math.random(), 1.5) * 4.2;
      const armAngle = ((i % arms) * (Math.PI * 2)) / arms;
      const spiralAngle = radius * 1.8 + armAngle + (Math.random() - 0.5) * 0.4;
      const ySpread = (Math.random() - 0.5) * (0.35 / (radius * 0.8 + 0.2));

      positions[i * 3] = Math.cos(spiralAngle) * radius;
      positions[i * 3 + 1] = ySpread;
      positions[i * 3 + 2] = Math.sin(spiralAngle) * radius;

      this.particleData.push({
        radius,
        baseAngle: spiralAngle,
        arm: i % arms,
        speed: (2.5 / Math.sqrt(radius)) * 0.4,
        ySpread,
      });

      // Color from deep violet at outer edge to searing cyan at singularity
      const t = 1.0 - radius / 5.0;
      const col = new THREE.Color().setHSL(0.7 - t * 0.35, 0.95, 0.4 + t * 0.5);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();

    const material = new THREE.PointsMaterial({
      size: 0.05,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    group.add(this.points);

    // Singularity Black Hole Sphere
    const holeGeom = new THREE.SphereGeometry(0.7, 32, 32);
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.hole = new THREE.Mesh(holeGeom, holeMat);
    group.add(this.hole);

    // Photon Lensing Ring
    const ringGeom = new THREE.TorusGeometry(0.85, 0.03, 16, 80);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    });
    this.photonRing = new THREE.Mesh(ringGeom, ringMat);
    this.photonRing.rotation.x = Math.PI / 2;
    group.add(this.photonRing);
  },

  update(ctx, THREE) {
    const delta = Number.isFinite(ctx.delta) ? ctx.delta : 0.016;
    const elapsedTime = Number.isFinite(ctx.elapsedTime) ? ctx.elapsedTime : 0;
    const bass = Number.isFinite(ctx.bass) ? ctx.bass : 0;
    const mid = Number.isFinite(ctx.mid) ? ctx.mid : 0;
    const treble = Number.isFinite(ctx.treble) ? ctx.treble : 0;
    const beatPulse = Number.isFinite(ctx.beatPulse) ? ctx.beatPulse : 0;

    if (this.points) {
      const posAttr = this.points.geometry.attributes.position;
      const arr = posAttr.array;
      const velMultiplier = 1.0 + mid * 1.5 + bass * 1.2;

      for (let i = 0; i < this.count; i++) {
        const p = this.particleData[i];
        p.baseAngle += delta * p.speed * velMultiplier;

        const currentRadius = p.radius + beatPulse * (0.25 * (p.radius / 3.0));
        arr[i * 3] = Math.cos(p.baseAngle) * currentRadius;
        arr[i * 3 + 1] = p.ySpread * (1.0 + treble * 1.8);
        arr[i * 3 + 2] = Math.sin(p.baseAngle) * currentRadius;
      }
      posAttr.needsUpdate = true;
    }

    if (this.photonRing) {
      const ringScale = 1.0 + bass * 0.35 + beatPulse * 0.4;
      this.photonRing.scale.setScalar(ringScale);
      this.photonRing.rotation.z += delta * (0.8 + treble);
    }

    if (this.hole) {
      const holeScale = 1.0 + bass * 0.15;
      this.hole.scale.setScalar(holeScale);
    }
  },

  dispose() {
    if (this.points) {
      this.points.geometry.dispose();
      this.points.material.dispose();
    }
    if (this.hole) {
      this.hole.geometry.dispose();
      this.hole.material.dispose();
    }
    if (this.photonRing) {
      this.photonRing.geometry.dispose();
      this.photonRing.material.dispose();
    }
  },

  getCameraHint() {
    return { fov: 45, distance: 7.0 };
  }
};
`,
  },
];
