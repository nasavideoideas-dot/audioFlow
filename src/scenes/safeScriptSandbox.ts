import * as THREE from 'three';
import { ProgrammaticWorldScriptInstance } from './programmaticWorldTypes';

/**
 * List of sensitive browser and environment globals that are shadowed inside
 * custom user-authored Three.js procedural scripts to prevent unintended side effects,
 * DOM tampering, cookie harvesting, or network exfiltration.
 */
const SENSITIVE_GLOBALS = [
  'globalThis',
  'window',
  'document',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'Worker',
  'SharedWorker',
  'navigator',
  'alert',
  'confirm',
  'prompt',
  'location',
  'history',
  'parent',
  'top',
  'opener',
  'importScripts',
  'WebAssembly',
  'cookieStore',
  'BroadcastChannel',
  'EventSource',
];

/**
 * Checks for obvious prototype-chain escape exploits commonly used to break
 * function sandboxing in browser runtimes.
 */
function checkForSandboxEscapePatterns(code: string): void {
  // Disallow direct eval calls, Function constructor invocations, and prototype tampering
  const escapePatterns = [
    /\beval\s*\(/i,
    /\bFunction\s*\(/i,
    /\bconstructor\s*(\[\s*['"`]constructor['"`]\s*\]|\.\s*constructor)/i,
    /__proto__/i,
    /\bObject\s*\.\s*setPrototypeOf\b/i,
  ];

  for (const pattern of escapePatterns) {
    if (pattern.test(code)) {
      throw new Error('Script contains restricted property or constructor access pattern.');
    }
  }
}

/**
 * Compiles a user-authored Three.js procedural world script within a hardened sandbox.
 * 
 * The script must return an object with:
 * - init(group: THREE.Group, renderer: THREE.WebGLRenderer, scene: THREE.Scene, THREE: typeof THREE): void
 * - update(ctx: SceneRenderContext, THREE: typeof THREE): void
 */
export function compileSafeProgrammaticScript(
  scriptCode: string
): ProgrammaticWorldScriptInstance {
  const code = (scriptCode || '').trim();
  if (!code) {
    throw new Error('Script cannot be empty.');
  }

  // 1. Static security check for sandbox escape vectors
  checkForSandboxEscapePatterns(code);

  // 2. Prepend strict mode to avoid leaky `this` context resolving to window/global
  const wrappedCode = `"use strict";\n${code}`;
  const sandboxArgs = ['THREE', ...SENSITIVE_GLOBALS, wrappedCode];

  // Dynamic constructor with shadowed parameters
  const factory = new Function(...sandboxArgs);

  // Pass THREE and undefined for all masked sensitive browser globals, binding `this` to frozen empty object
  const maskedValues = new Array(SENSITIVE_GLOBALS.length).fill(undefined);
  const instance = factory.call(Object.freeze({}), THREE, ...maskedValues);

  if (!instance || typeof instance !== 'object') {
    throw new Error('Script must return an object with init and update functions.');
  }

  if (typeof instance.init !== 'function') {
    throw new Error('Script must define an init(group, renderer, scene, THREE) function.');
  }

  if (typeof instance.update !== 'function') {
    throw new Error('Script must define an update(ctx, THREE) function.');
  }

  // Wrap methods with error protection so a script runtime error won't crash the main rendering loop
  const safeInstance: ProgrammaticWorldScriptInstance = {
    init: (group, renderer, scene, threeModule) => {
      try {
        instance.init(group, renderer, scene, threeModule);
      } catch (err) {
        console.error('Procedural world init error:', err);
      }
    },
    update: (ctx, threeModule) => {
      try {
        instance.update(ctx, threeModule);
      } catch (err) {
        console.error('Procedural world update error:', err);
      }
    },
    dispose: typeof instance.dispose === 'function' ? () => {
      try {
        instance.dispose?.();
      } catch (err) {
        console.error('Procedural world dispose error:', err);
      }
    } : undefined,
    getCameraHint: typeof instance.getCameraHint === 'function' ? () => {
      try {
        return instance.getCameraHint?.();
      } catch (err) {
        console.error('Procedural world getCameraHint error:', err);
        return undefined;
      }
    } : undefined,
  };

  return safeInstance;
}

/**
 * Validates script syntax without throwing fatal errors.
 */
export function validateProgrammaticScriptSyntax(
  scriptCode: string
): { valid: boolean; error: string | null } {
  try {
    compileSafeProgrammaticScript(scriptCode);
    return { valid: true, error: null };
  } catch (err: any) {
    return {
      valid: false,
      error: err?.message || 'Syntax or evaluation error in script.',
    };
  }
}
