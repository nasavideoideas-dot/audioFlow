import * as THREE from 'three';
import { WorldId } from '../types';
import { IVisualScene } from './BaseScene';
import { LiquidSpectrumScene } from './LiquidSpectrumScene';
import { OrbitalScene } from './OrbitalScene';
import { NeonTunnelScene } from './NeonTunnelScene';
import { GlassMorphScene } from './GlassMorphScene';
import { ParticleUniverseScene } from './ParticleUniverseScene';
import { WaveSculptureScene } from './WaveSculptureScene';
import { BlackHoleScene } from './BlackHoleScene';
import { MinimalStudioScene } from './MinimalStudioScene';
import { ChromaticFieldScene } from './ChromaticFieldScene';
import { AudioDNAScene } from './AudioDNAScene';
import { ShaderLibraryScene } from './ShaderLibraryScene';
import { ProgrammaticCustomScene } from './ProgrammaticCustomScene';
import { getProgrammaticWorlds, getProgrammaticWorld } from './programmaticWorldStorage';

export interface WorldMetadata {
  id: WorldId;
  name: string;
  category: string;
  tagline: string;
  description: string;
  audioSignature: string;
  isProgrammatic?: boolean;
}

export const VISUAL_WORLDS: WorldMetadata[] = [
  {
    id: 'liquid',
    name: 'Liquid Spectrum',
    category: 'Fluid Shaders',
    tagline: 'Abstract 3D liquid surface with custom GLSL vertex deformation.',
    description: 'Bass drives deep undulating surface displacement while treble modulates fine iridescent ripples.',
    audioSignature: 'Bass: Deformation • Mid: Waves • Treble: Ripples',
  },
  {
    id: 'orbital',
    name: 'Orbital',
    category: 'Astrodynamics',
    tagline: 'Cinematic central core encased in multi-ring particle orbits.',
    description: 'Bass expands orbital shell radii, mid drives tangential velocities, beat triggers radiant core pulse.',
    audioSignature: 'Bass: Orbit Radius • Mid: Velocity • Beat: Core Pulse',
  },
  {
    id: 'tunnel',
    name: 'Neon Tunnel',
    category: 'Speed & Architecture',
    tagline: 'Infinite sci-fi polygonal tunnel with audio-reactive ribs.',
    description: 'Bass controls depth wave expansion, mid twists the spiral corridor, beat fires camera acceleration.',
    audioSignature: 'Bass: Depth Wave • Mid: Rotation • Beat: Zoom Shock',
  },
  {
    id: 'glass',
    name: 'Glass Morph',
    category: 'Optical Refraction',
    tagline: 'Translucent refractive crystal with physical dispersion and caustics.',
    description: 'Audio controls physical surface displacement, internal caustics, and dramatic rim light reflections.',
    audioSignature: 'Mid: Rotation • Treble: Refraction • Beat: Scale Surge',
  },
  {
    id: 'particles',
    name: 'Particle Universe',
    category: 'Vector Flow Fields',
    tagline: 'High-density toroidal particle field with mathematical flow vectors.',
    description: 'Bass expands vortex boundaries, mid accelerates streamlines, beat unleashes particle bursts.',
    audioSignature: 'Bass: Expansion • Mid: Streamlines • Beat: Particle Burst',
  },
  {
    id: 'wave-sculpture',
    name: 'Wave Sculpture',
    category: 'Monolithic Form',
    tagline: 'Spatial audio ribbon turning frequency history into a 3D monument.',
    description: 'The music creates a physical spatial cylinder/ribbon with real-time geometric extrusion and studio lighting.',
    audioSignature: 'History: Extrusion • Bass: Twist • Treble: Surface',
  },
  {
    id: 'black-hole',
    name: 'Black Hole',
    category: 'Relativity',
    tagline: 'Event horizon with Keplerian accretion disk and photon lensing ring.',
    description: 'Relativistic particles orbit the singularity with gravitational lensing and audio-reactive flare pulses.',
    audioSignature: 'Bass: Lensing Ring • Mid: Orbital Speed • Beat: Corona Flare',
  },
  {
    id: 'minimal',
    name: 'Minimal Studio',
    category: 'Architectural Restraint',
    tagline: 'Museum-grade monolithic sculpture with subtle breathing motion.',
    description: 'Demonstrating that visual luxury comes from precision, subtle micro-displacements, and pristine lighting.',
    audioSignature: 'Bass: Micro-Float • Beat: Subtle Breath • Studio Specular',
  },
  {
    id: 'chromatic',
    name: 'Chromatic Field',
    category: 'Spectral Topology',
    tagline: 'Evolving 3D polyhedron lattice with spectral color dispersion.',
    description: 'Audio drives continuous topological morphing, wireframe cage breathing, and chromatic dispersion.',
    audioSignature: 'Treble: Spectral Hue • Bass: Lattice Scale • Mid: Cage',
  },
  {
    id: 'audio-dna',
    name: 'Audio DNA',
    category: 'Generative Structure',
    tagline: 'Double-helix architectural structure evolving along the musical timeline.',
    description: 'Base-pair rungs expand and twist as the song progresses from intro to build to drop.',
    audioSignature: 'Song Progress: Twist • Bass: Rung Span • Beat: Shimmer',
  },
  {
    id: 'shader-library',
    name: 'GLSL Shader Library',
    category: 'Procedural Shaders',
    tagline: 'Pre-built mathematical GLSL visual templates (Pulse, Flow, Geometric, Cyber Grid, etc.) reacting to audio.',
    description: 'Pure WebGL GLSL vertex and fragment shaders modulated in real time by audio frequency, beat pulses, and waveforms.',
    audioSignature: 'Beat: Shockwaves & Flash • Bass: Fluid Wave & Symmetry • Mid: Currents • Treble: Caustics',
  },
];

export function getAllVisualWorlds(): WorldMetadata[] {
  const progWorlds = getProgrammaticWorlds();
  const progMetadata: WorldMetadata[] = progWorlds.map((pw) => ({
    id: pw.id,
    name: pw.name,
    category: pw.category,
    tagline: pw.tagline,
    description: pw.description,
    audioSignature: pw.audioSignature,
    isProgrammatic: true,
  }));
  return [...VISUAL_WORLDS, ...progMetadata];
}

export function findWorldMetadata(worldId: WorldId): WorldMetadata | undefined {
  const builtIn = VISUAL_WORLDS.find((w) => w.id === worldId);
  if (builtIn) return builtIn;

  const prog = getProgrammaticWorld(worldId);
  if (prog) {
    return {
      id: prog.id,
      name: prog.name,
      category: prog.category,
      tagline: prog.tagline,
      description: prog.description,
      audioSignature: prog.audioSignature,
      isProgrammatic: true,
    };
  }
  return undefined;
}

export function createVisualScene(worldId: WorldId): IVisualScene {
  // 1. Check if this is a custom or starter programmatic world
  const progWorld = getProgrammaticWorld(worldId);
  if (progWorld) {
    return new ProgrammaticCustomScene(progWorld);
  }

  // 2. Standard Built-in visual scenes
  switch (worldId) {
    case 'liquid':
      return new LiquidSpectrumScene();
    case 'orbital':
      return new OrbitalScene();
    case 'tunnel':
      return new NeonTunnelScene();
    case 'glass':
      return new GlassMorphScene();
    case 'particles':
      return new ParticleUniverseScene();
    case 'wave-sculpture':
      return new WaveSculptureScene();
    case 'black-hole':
      return new BlackHoleScene();
    case 'minimal':
      return new MinimalStudioScene();
    case 'chromatic':
      return new ChromaticFieldScene();
    case 'audio-dna':
      return new AudioDNAScene();
    case 'shader-library':
      return new ShaderLibraryScene();
    default:
      return new LiquidSpectrumScene();
  }
}

export function getDefaultCameraHint(worldId: WorldId): { fov: number; distance: number; elevation?: number; target?: THREE.Vector3 } {
  try {
    const scene = createVisualScene(worldId);
    if (scene.getCameraHint) {
      const hint = scene.getCameraHint();
      try {
        scene.dispose?.();
      } catch {}
      return {
        fov: hint.fov ?? 48,
        distance: hint.distance ?? 7.5,
        elevation: hint.elevation,
        target: hint.target,
      };
    }
    try {
      scene.dispose?.();
    } catch {}
  } catch (err) {
    console.warn('Failed to retrieve camera hint for world:', worldId, err);
  }
  return { fov: 48, distance: 7.5, elevation: 0.28 };
}
