import {
  Project,
  DEFAULT_LIGHTING_CONFIG,
  DEFAULT_SHADER_TEMPLATE_CONFIG,
  DEFAULT_CAMERA_DIRECTOR_CONFIG,
  DEFAULT_ENVIRONMENT_CONFIG,
} from '../types';
import { DEFAULT_MAPPINGS } from '../mappings/MappingEngine';
import { PRESETS } from '../presets/presetsData';
import { sanitizeShaderGlsl } from '../shaders/shaderTemplates';
import { coerceExportConfig } from '../export/exportConstraints';

function normalizeLoadedProject(project: Project): Project {
  if (project?.sceneConfig?.shaderTemplate?.customGlslVertex) {
    project.sceneConfig.shaderTemplate.customGlslVertex = sanitizeShaderGlsl(
      project.sceneConfig.shaderTemplate.customGlslVertex
    );
  }
  if (project?.sceneConfig?.shaderTemplate?.customGlslFragment) {
    project.sceneConfig.shaderTemplate.customGlslFragment = sanitizeShaderGlsl(
      project.sceneConfig.shaderTemplate.customGlslFragment
    );
  }
  // Projects saved before the resolution/fps limits existed can hold a combination the picker
  // no longer offers, which would leave no option highlighted.
  if (project?.exportConfig) {
    project.exportConfig = coerceExportConfig(project.exportConfig);
  }
  return project;
}

const DB_NAME = 'audioflow_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';

export function createDefaultProject(name = 'Untitled Project'): Project {
  const defaultPreset = PRESETS[0]; // Cinematic
  return {
    id: 'proj_' + Math.random().toString(36).substring(2, 10),
    name,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    audioFileName: 'Neon Odyssey.wav',
    audioFileSize: 0,
    audioDuration: 32,
    audioMimeType: 'audio/wav',
    visualPreset: 'cinematic',
    sceneConfig: {
      worldId: 'orbital',
      cameraFov: 48,
      cameraDistance: 6.8,
      cameraAutoOrbit: true,
      cameraOrbitSpeed: 0.35,
      primaryColor: '#e0e7ff',
      secondaryColor: '#312e81',
      accentColor: '#6366f1',
      wireframe: false,
      roughness: 0.25,
      transmission: 0.6,
      ior: 1.5,
      lighting: { ...DEFAULT_LIGHTING_CONFIG },
      shaderTemplate: { ...DEFAULT_SHADER_TEMPLATE_CONFIG },
      cameraDirector: { ...DEFAULT_CAMERA_DIRECTOR_CONFIG },
      environment: { ...DEFAULT_ENVIRONMENT_CONFIG },
    },
    audioSensitivities: {
      bassSensitivity: 1.1,
      midSensitivity: 1.0,
      trebleSensitivity: 1.0,
      beatSensitivity: 1.2,
      smoothing: 0.84,
    },
    motionConfig: {
      intensity: 1.1,
      speed: 0.85,
      cameraMovement: 0.7,
      depth: 1.3,
      distortion: 0.6,
    },
    effectsConfig: {
      glow: 1.2,
      bloom: true,
      particleDensity: 1.2,
      chromaticAberration: 0.25,
      vignette: 0.45,
      filmGrain: 0.2,
      mist: 0.3,
    },
    textConfig: {
      artist: 'AUDIOFLOW Engine',
      songTitle: 'Neon Odyssey',
      customText: 'ORIGINAL MOTION TRACK',
      font: 'Space Grotesk',
      size: 28,
      position: 'bottom-left',
      opacity: 0.9,
      animation: 'subtle-drift',
      showWatermark: true,
      watermarkText: 'RENDERED WITH AUDIOFLOW',
      watermarkPosition: 'bottom-right',
      depthPerspective: 35,
      enableLyrics: true,
      activeLyricStyle: '3d-card',
      lyrics: [
        { id: 'l1', time: 0, duration: 4, text: 'SIGNAL INITIALIZED', secondaryText: 'Entering cyberspace' },
        { id: 'l2', time: 4, duration: 4, text: 'SYNTHESIS ACCELERATION', secondaryText: 'Frequencies rising' },
        { id: 'l3', time: 8, duration: 4, text: 'RESONANCE PEAK AT ZERO DBM', secondaryText: 'Sub-bass pressure surging' },
        { id: 'l4', time: 12, duration: 4, text: 'BUILDING UP THE DROP', secondaryText: 'Energy charging to 100%' },
        { id: 'l5', time: 16, duration: 6, text: 'CYBER DROP DETONATION', secondaryText: 'Maximum kinetic distortion' },
        { id: 'l6', time: 22, duration: 5, text: 'DIMENSIONAL DRIFT', secondaryText: 'Harmonic flow state' },
        { id: 'l7', time: 27, duration: 5, text: 'QUANTUM OUTRO', secondaryText: 'Return to resting frequency' },
      ],
    },
    exportConfig: {
      aspectRatio: '16:9',
      resolution: '1080p',
      fps: 30,
      format: 'webm',
      durationSec: 32,
      exportMode: 'realtime',
    },
    mappings: JSON.parse(JSON.stringify(DEFAULT_MAPPINGS)),
    markers: [
      { id: 'm1', time: 0, label: 'Intro', color: '#38bdf8' },
      { id: 'm2', time: 8, label: 'Verse', color: '#818cf8' },
      { id: 'm3', time: 16, label: 'Build', color: '#f59e0b' },
      { id: 'm4', time: 20, label: 'Drop', color: '#ef4444' },
      { id: 'm5', time: 28, label: 'Outro', color: '#a855f7' },
    ],
  };
}

class ProjectDatabase {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    return this.dbPromise;
  }

  public async getAllProjects(): Promise<Project[]> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_PROJECTS, 'readonly');
        const store = tx.objectStore(STORE_PROJECTS);
        const req = store.getAll();
        req.onsuccess = () => {
          const list = (req.result as Project[]) || [];
          // Sort most recent first
          list.sort((a, b) => b.updatedAt - a.updatedAt);
          resolve(list.map(normalizeLoadedProject));
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  public async getProject(id: string): Promise<Project | null> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_PROJECTS, 'readonly');
        const store = tx.objectStore(STORE_PROJECTS);
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result ? normalizeLoadedProject(req.result) : null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  public async saveProject(project: Project): Promise<void> {
    normalizeLoadedProject(project);
    project.updatedAt = Date.now();
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_PROJECTS, 'readwrite');
        const store = tx.objectStore(STORE_PROJECTS);
        const req = store.put(project);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Local fallback
    }
  }

  public async deleteProject(id: string): Promise<void> {
    try {
      const db = await this.getDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_PROJECTS, 'readwrite');
        const store = tx.objectStore(STORE_PROJECTS);
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // Ignore
    }
  }

  public async duplicateProject(id: string): Promise<Project | null> {
    const existing = await this.getProject(id);
    if (!existing) return null;

    const copy: Project = {
      ...JSON.parse(JSON.stringify(existing)),
      id: 'proj_' + Math.random().toString(36).substring(2, 10),
      name: `${existing.name} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await this.saveProject(copy);
    return copy;
  }
}

export const projectDb = new ProjectDatabase();
