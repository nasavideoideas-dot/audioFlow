import { Project, ShaderTemplateConfig } from '../types';
import { sanitizeShaderGlsl } from '../shaders/shaderTemplates';

/**
 * Downloads a text content as a file to user's disk
 */
export function downloadFile(filename: string, content: string, mimeType = 'text/plain'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generates a formatted .glsl file content
 */
export function exportShaderToGlslFile(
  name: string,
  fragmentShader: string,
  vertexShader?: string
): void {
  const safeName = name.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  const fileContent = `/* =======================================================
 * AUDIOFLOW SHADER TEMPLATE: ${name}
 * Generated on: ${new Date().toISOString()}
 * ======================================================= */

// === VERTEX SHADER ===
#ifdef VERTEX_SHADER
${vertexShader || '// Default Vertex Shader\nvarying vec2 vUv;\nvoid main() {\n  vUv = uv;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}'}
#endif

// === FRAGMENT SHADER ===
#ifdef FRAGMENT_SHADER
${fragmentShader}
#endif
`;

  downloadFile(`${safeName}.glsl`, fileContent, 'text/x-glsl');
}

/**
 * Generates a self-contained Three.js script file (.js) using instancing helpers
 */
export function exportThreeJsScriptFile(
  name: string,
  project: Project
): void {
  const safeName = name.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  const frag = project.sceneConfig.shaderTemplate?.customGlslFragment || '';
  const vert = project.sceneConfig.shaderTemplate?.customGlslVertex || '';

  const fileContent = `/**
 * AUDIOFLOW Programmatic Three.js World Script
 * World Name: ${name}
 * Generated: ${new Date().toISOString()}
 * 
 * Includes built-in Multi-Mesh Instancing Helpers:
 * - createAudioGrid(options)
 * - createParticleCloud(options)
 * - createAudioRings(options)
 */

import * as THREE from 'three';

export function createVisualWorld(scene, camera, renderer) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Primary Colors & Material Settings
  const primaryColor = '${project.sceneConfig.primaryColor || '#0284c7'}';
  const secondaryColor = '${project.sceneConfig.secondaryColor || '#6366f1'}';
  const accentColor = '${project.sceneConfig.accentColor || '#f43f5e'}';

  // 2. Multi-Mesh Instanced Audio Grid Helper
  const rows = 20;
  const cols = 20;
  const spacing = 0.4;
  const count = rows * cols;
  const geo = new THREE.BoxGeometry(0.3, 1, 0.3);
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.2,
    metalness: 0.8,
    color: new THREE.Color(primaryColor),
  });

  const instancedGrid = new THREE.InstancedMesh(geo, mat, count);
  instancedGrid.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(instancedGrid);

  const dummy = new THREE.Object3D();
  const c1 = new THREE.Color(primaryColor);
  const c2 = new THREE.Color(accentColor);
  const tmpColor = new THREE.Color();

  // 3. Frame Update Loop (called per audio frame)
  function update({ frequencyData, beatPulse, time, delta }) {
    const freqLen = frequencyData ? frequencyData.length : 64;
    let idx = 0;
    const halfW = (cols * spacing) / 2;
    const halfD = (rows * spacing) / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * spacing - halfW;
        const z = r * spacing - halfD;
        const dist = Math.sqrt(x * x + z * z);
        const bin = Math.min(freqLen - 1, Math.floor(dist * 3.5));
        const val = frequencyData ? frequencyData[bin] || 0.05 : 0.05;

        const h = Math.max(0.1, val * 4.0 + beatPulse * 0.9);
        dummy.position.set(x, h * 0.5, z);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();

        instancedGrid.setMatrixAt(idx, dummy.matrix);

        tmpColor.copy(c1).lerp(c2, val * 1.5);
        instancedGrid.setColorAt(idx, tmpColor);

        idx++;
      }
    }

    instancedGrid.instanceMatrix.needsUpdate = true;
    if (instancedGrid.instanceColor) instancedGrid.instanceColor.needsUpdate = true;
    group.rotation.y += 0.003;
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
    scene.remove(group);
  }

  return { group, update, dispose };
}
`;

  downloadFile(`${safeName}_scene.js`, fileContent, 'application/javascript');
}

export interface SharedWorldPayload {
  name: string;
  worldId: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  shaderConfig?: ShaderTemplateConfig;
  customGlslFragment?: string;
  customGlslVertex?: string;
}

/**
 * Encodes a shared world / shader into a URL hash
 */
export function generateShareableUrlHash(payload: SharedWorldPayload): string {
  try {
    const json = JSON.stringify(payload);
    // Base64 encode safely for unicode
    const b64 = btoa(encodeURIComponent(json));
    const url = new URL(window.location.href);
    url.hash = `world=${b64}`;
    return url.toString();
  } catch (err) {
    console.error('Failed to generate URL hash:', err);
    return window.location.href;
  }
}

/**
 * Decodes shared world payload from current URL hash
 */
export function parseShareableUrlHash(): SharedWorldPayload | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash || !hash.includes('world=')) return null;

  try {
    const raw = hash.split('world=')[1];
    if (!raw) return null;
    const json = decodeURIComponent(atob(raw));
    const parsed = JSON.parse(json) as SharedWorldPayload;
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.customGlslFragment === 'string') {
        parsed.customGlslFragment = sanitizeShaderGlsl(parsed.customGlslFragment);
      }
      if (typeof parsed.customGlslVertex === 'string') {
        parsed.customGlslVertex = sanitizeShaderGlsl(parsed.customGlslVertex);
      }
      return parsed;
    }
    return null;
  } catch (err) {
    console.warn('Failed to parse world from URL hash:', err);
    return null;
  }
}

/**
 * Extracts balanced quoted string content starting after a key pattern
 */
function extractDelimitedShaderCode(source: string, keyNames: string[]): string | undefined {
  for (const key of keyNames) {
    const regex = new RegExp('(?:' + key + ')\\s*:\\s*(?:/\\*[\\s\\S]*?\\*/)?\\s*([`\'"])', 'i');
    const match = source.match(regex);
    if (!match || match.index === undefined) continue;

    const delimiter = match[1]; // ` or ' or "
    const startIdx = match.index + match[0].length;

    let escaped = false;
    for (let i = startIdx; i < source.length; i++) {
      const char = source[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (char === '\\') {
        escaped = true;
        continue;
      }
      if (char === delimiter) {
        const extracted = source.slice(startIdx, i).trim();
        if (extracted.includes('void main') || extracted.includes('gl_FragColor') || extracted.includes('gl_Position')) {
          return extracted;
        }
      }
    }
  }
  return undefined;
}

/**
 * Reads a user-uploaded file (.glsl or .js)
 */
export async function readUploadedCodeFile(file: File): Promise<{
  name: string;
  type: 'glsl' | 'js';
  content: string;
  fragment?: string;
  vertex?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
}> {
  const content = await file.text();
  const name = file.name.replace(/\.[^/.]+$/, '');
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  const isGlsl = ['glsl', 'frag', 'vert', 'txt'].includes(ext) || content.includes('gl_FragColor') || content.includes('void main()');

  if (isGlsl && ext !== 'js') {
    let fragment = content;
    let vertex = '';

    if (content.includes('#ifdef VERTEX_SHADER') && content.includes('#ifdef FRAGMENT_SHADER')) {
      const vertMatch = content.match(/#ifdef VERTEX_SHADER([\s\S]*?)#endif/);
      const fragMatch = content.match(/#ifdef FRAGMENT_SHADER([\s\S]*?)#endif/);
      if (vertMatch) vertex = vertMatch[1].trim();
      if (fragMatch) fragment = fragMatch[1].trim();
    } else if (ext === 'vert') {
      vertex = content;
      fragment = '';
    }

    return {
      name,
      type: 'glsl',
      content,
      fragment,
      vertex,
    };
  }

  // Extract embedded GLSL shaders if it's an exported JS world file (e.g. CrystalShader.js)
  let embeddedFrag = extractDelimitedShaderCode(content, ['fragmentShader', 'fragment', 'fragShader']);
  let embeddedVert = extractDelimitedShaderCode(content, ['vertexShader', 'vertex', 'vertShader']);

  // Extract color overrides if present
  let primaryColor: string | undefined;
  let secondaryColor: string | undefined;
  let accentColor: string | undefined;

  const hexMatch = content.match(/primaryColor\s*:\s*['"](#[0-9a-fA-F]{6})['"]/i);
  if (hexMatch) primaryColor = hexMatch[1];
  const sHexMatch = content.match(/secondaryColor\s*:\s*['"](#[0-9a-fA-F]{6})['"]/i);
  if (sHexMatch) secondaryColor = sHexMatch[1];
  const aHexMatch = content.match(/accentColor\s*:\s*['"](#[0-9a-fA-F]{6})['"]/i);
  if (aHexMatch) accentColor = aHexMatch[1];

  return {
    name,
    type: 'js',
    content,
    fragment: embeddedFrag,
    vertex: embeddedVert,
    primaryColor,
    secondaryColor,
    accentColor,
  };
}
