import * as THREE from 'three';

let cachedParticleTexture: THREE.CanvasTexture | null = null;

/**
 * Generates a high-resolution, soft-edged circular luminous sprite texture
 * with exponential radial glow falloff for Three.js PointsMaterial.
 * Prevents aliased square artifacts and ensures visibility at all camera distances.
 */
export function getSoftParticleTexture(): THREE.CanvasTexture {
  if (cachedParticleTexture) {
    return cachedParticleTexture;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = 32;
    const cy = 32;
    const radius = 30;

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.18, 'rgba(240, 248, 255, 0.95)');
    grad.addColorStop(0.45, 'rgba(180, 220, 255, 0.55)');
    grad.addColorStop(0.75, 'rgba(100, 160, 255, 0.18)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }

  cachedParticleTexture = new THREE.CanvasTexture(canvas);
  cachedParticleTexture.generateMipmaps = true;
  cachedParticleTexture.minFilter = THREE.LinearMipmapLinearFilter;
  cachedParticleTexture.magFilter = THREE.LinearFilter;
  return cachedParticleTexture;
}
