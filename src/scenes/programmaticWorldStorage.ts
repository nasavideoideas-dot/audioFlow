import { ProgrammaticWorldDefinition } from './programmaticWorldTypes';
import { STARTER_PROGRAMMATIC_TEMPLATES } from './programmaticWorldTemplates';

const STORAGE_KEY = 'audioflow_programmatic_worlds_v1';

type Listener = () => void;
const listeners: Set<Listener> = new Set();

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (e) {
      console.error('Programmatic world storage listener error:', e);
    }
  });
}

export function subscribeProgrammaticWorlds(callback: Listener): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function getProgrammaticWorlds(): ProgrammaticWorldDefinition[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // First time initialization: populate with starter templates
      saveInitialStarterTemplates();
      return STARTER_PROGRAMMATIC_TEMPLATES;
    }
    const parsed: ProgrammaticWorldDefinition[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      saveInitialStarterTemplates();
      return STARTER_PROGRAMMATIC_TEMPLATES;
    }

    // Always keep built-in templates in sync with the latest code improvements
    let hasBuiltinUpdates = false;
    const synced = parsed.map((world) => {
      if (world.isBuiltin) {
        const fresh = STARTER_PROGRAMMATIC_TEMPLATES.find((t) => t.id === world.id);
        if (fresh && fresh.code !== world.code) {
          hasBuiltinUpdates = true;
          return { ...fresh, ...world, code: fresh.code };
        }
      }
      return world;
    });

    if (hasBuiltinUpdates) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(synced));
      } catch {}
    }

    return synced;
  } catch (err) {
    console.warn('Failed to load programmatic worlds from localStorage:', err);
    return STARTER_PROGRAMMATIC_TEMPLATES;
  }
}

function saveInitialStarterTemplates() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(STARTER_PROGRAMMATIC_TEMPLATES));
  } catch (e) {
    console.error('Failed to save initial starter templates:', e);
  }
}

export function getProgrammaticWorld(id: string): ProgrammaticWorldDefinition | undefined {
  const all = getProgrammaticWorlds();
  return all.find((w) => w.id === id);
}

export function saveProgrammaticWorld(world: ProgrammaticWorldDefinition): void {
  const all = getProgrammaticWorlds();
  const existingIdx = all.findIndex((w) => w.id === world.id);

  const updatedWorld: ProgrammaticWorldDefinition = {
    ...world,
    updatedAt: Date.now(),
  };

  let updatedList: ProgrammaticWorldDefinition[];
  if (existingIdx >= 0) {
    updatedList = [...all];
    updatedList[existingIdx] = updatedWorld;
  } else {
    updatedList = [updatedWorld, ...all];
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
    notifyListeners();
  } catch (err) {
    console.error('Failed to save programmatic world to localStorage:', err);
  }
}

export function deleteProgrammaticWorld(id: string): void {
  const all = getProgrammaticWorlds();
  const filtered = all.filter((w) => w.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    notifyListeners();
  } catch (err) {
    console.error('Failed to delete programmatic world from localStorage:', err);
  }
}

export function createNewProgrammaticWorld(
  templateIndex: number = 0,
  overrides?: Partial<ProgrammaticWorldDefinition>
): ProgrammaticWorldDefinition {
  const base = STARTER_PROGRAMMATIC_TEMPLATES[templateIndex] || STARTER_PROGRAMMATIC_TEMPLATES[0];
  const newId = `prog-world-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

  const newWorld: ProgrammaticWorldDefinition = {
    id: newId,
    name: overrides?.name || `Custom ${base.name}`,
    category: overrides?.category || 'Custom Programmatic',
    tagline: overrides?.tagline || base.tagline,
    description: overrides?.description || base.description,
    audioSignature: overrides?.audioSignature || base.audioSignature,
    code: overrides?.code || base.code,
    cameraFov: overrides?.cameraFov ?? base.cameraFov,
    cameraDistance: overrides?.cameraDistance ?? base.cameraDistance,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isBuiltin: false,
  };

  saveProgrammaticWorld(newWorld);
  return newWorld;
}

// Expose programmatic API to window for programmatic / scripting usage:
if (typeof window !== 'undefined') {
  (window as any).audioFlowProgrammatic = {
    getWorlds: getProgrammaticWorlds,
    getWorld: getProgrammaticWorld,
    saveWorld: saveProgrammaticWorld,
    deleteWorld: deleteProgrammaticWorld,
    createWorld: createNewProgrammaticWorld,
    starterTemplates: STARTER_PROGRAMMATIC_TEMPLATES,
  };
}
