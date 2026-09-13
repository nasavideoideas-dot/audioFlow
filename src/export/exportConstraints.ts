import { ExportConfig } from '../types';

type Resolution = ExportConfig['resolution'];
type Fps = ExportConfig['fps'];

/**
 * Resolutions offered in the UI. '4K' stays in the ExportConfig type and the renderer still
 * handles it — it is only withheld from the picker until real-time capture is validated at
 * 3840x2160, where the per-frame budget is 4x that of 1080p.
 */
export const SELECTABLE_RESOLUTIONS: readonly Resolution[] = ['1080p', '1440p'];

/**
 * Highest frame rate each resolution can sustain without the capture pipeline dropping frames.
 * Dropped frames are the real cost here: they desynchronise the visuals from the audio, so we
 * cap the option rather than let an export silently come out off-beat.
 */
const MAX_FPS_BY_RESOLUTION: Record<Resolution, Fps> = {
  '1080p': 60,
  '1440p': 30,
  '4K': 30,
};

export function maxFpsForResolution(resolution: Resolution): Fps {
  return MAX_FPS_BY_RESOLUTION[resolution] ?? 60;
}

export function isFpsAllowed(resolution: Resolution, fps: Fps): boolean {
  return fps <= maxFpsForResolution(resolution);
}

/**
 * Forces an export config into a combination the UI can represent and the pipeline can sustain.
 * Applied both when the user edits a setting and when a project is loaded, so a project saved
 * before these limits existed cannot leave the picker showing nothing selected.
 */
export function coerceExportConfig(config: ExportConfig): ExportConfig {
  let { resolution, fps } = config;

  if (!SELECTABLE_RESOLUTIONS.includes(resolution)) {
    resolution = '1440p';
  }

  const maxFps = maxFpsForResolution(resolution);
  if (fps > maxFps) {
    fps = maxFps;
  }

  if (resolution === config.resolution && fps === config.fps) return config;
  return { ...config, resolution, fps };
}
