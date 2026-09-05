import { TextOverlayConfig } from '../types';

export interface ExportProgress {
  progress: number; // 0..100
  currentSec: number;
  totalSec: number;
  estimatedRemainingSec: number;
  isRendering: boolean;
  isComplete: boolean;
  error?: string;
  blobUrl?: string;
  fileSizeMb?: number;
  mimeType?: string;
  fileExtension?: 'mp4' | 'webm';
}

export interface VideoExportOptions {
  canvas: HTMLCanvasElement;
  durationSec: number;
  fps?: number;
  width: number;
  height: number;
  format?: 'mp4' | 'webm';
  audioStream?: MediaStream | null;
  textConfig?: TextOverlayConfig;
  getBeatPulse?: () => number;
  onProgress: (progress: ExportProgress) => void;
}

/**
 * Calculates pixel dimensions for standard video aspect ratios and resolutions
 */
export function getExportDimensions(
  aspectRatio: '16:9' | '9:16' | '1:1',
  resolution: '1080p' | '1440p' | '4K'
): { width: number; height: number } {
  if (aspectRatio === '16:9') {
    switch (resolution) {
      case '4K':
        return { width: 3840, height: 2160 };
      case '1440p':
        return { width: 2560, height: 1440 };
      case '1080p':
      default:
        return { width: 1920, height: 1080 };
    }
  } else if (aspectRatio === '9:16') {
    switch (resolution) {
      case '4K':
        return { width: 2160, height: 3840 };
      case '1440p':
        return { width: 1440, height: 2560 };
      case '1080p':
      default:
        return { width: 1080, height: 1920 };
    }
  } else {
    // 1:1 Square
    switch (resolution) {
      case '4K':
        return { width: 2160, height: 2160 };
      case '1440p':
        return { width: 1440, height: 1440 };
      case '1080p':
      default:
        return { width: 1080, height: 1080 };
    }
  }
}

/**
 * Renders high-resolution vector text overlays directly into canvas frames
 */
export function renderTextOverlayToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config?: TextOverlayConfig,
  beatPulse = 0
): void {
  if (!config) return;
  const hasContent = !!(config.songTitle?.trim() || config.artist?.trim() || config.customText?.trim());
  if (!hasContent) return;

  ctx.save();

  // Scale relative to reference 1080p
  const scaleRatio = Math.min(width, height) / 1080;
  const baseSize = Math.max(18, Math.round(config.size * scaleRatio * 1.35));

  let opacity = config.opacity;
  if (config.animation === 'fade-pulse') {
    opacity *= 0.8 + beatPulse * 0.2;
  }
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));

  // Determine font family
  let fontName = 'Plus Jakarta Sans, -apple-system, sans-serif';
  if (config.font === 'Space Grotesk') fontName = 'Space Grotesk, sans-serif';
  else if (config.font === 'Cinzel') fontName = 'Cinzel, Georgia, serif';
  else if (config.font === 'monospace') fontName = 'monospace';

  // Beat pop scaling
  const scale = config.animation === 'beat-pop' ? 1.0 + beatPulse * 0.08 : 1.0;

  // Margin
  const marginX = width * 0.055;
  const marginY = height * 0.065;

  let x = marginX;
  let y = height - marginY;
  let textAlign: CanvasTextAlign = 'left';

  switch (config.position) {
    case 'bottom-center':
      x = width / 2;
      y = height - marginY;
      textAlign = 'center';
      break;
    case 'top-left':
      x = marginX;
      y = marginY + baseSize;
      textAlign = 'left';
      break;
    case 'center':
      x = width / 2;
      y = height / 2;
      textAlign = 'center';
      break;
    case 'minimal-bottom':
      x = marginX;
      y = height - marginY * 0.75;
      textAlign = 'left';
      break;
    case 'bottom-left':
    default:
      x = marginX;
      y = height - marginY;
      textAlign = 'left';
      break;
  }

  ctx.textAlign = textAlign;
  ctx.textBaseline = 'bottom';

  // Beat scale transform centered on anchor
  if (scale !== 1.0) {
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-x, -y);
  }

  // Cinematic text drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 14 * scaleRatio;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2 * scaleRatio;

  const titleSize = baseSize;
  const artistSize = Math.round(baseSize * 0.55);
  const customSize = Math.round(baseSize * 0.35);

  if (config.position === 'top-left') {
    if (config.songTitle) {
      ctx.font = `700 ${titleSize}px "${fontName}"`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(config.songTitle, x, y);
      y += titleSize * 1.15;
    }
    if (config.artist) {
      ctx.font = `600 ${artistSize}px "${fontName}"`;
      ctx.fillStyle = '#e4e4e7';
      ctx.fillText(config.artist, x, y);
      y += artistSize * 1.25;
    }
    if (config.customText) {
      ctx.font = `500 ${customSize}px monospace`;
      ctx.fillStyle = '#a1a1aa';
      ctx.fillText(config.customText.toUpperCase(), x, y);
    }
  } else if (config.position === 'minimal-bottom') {
    ctx.font = `700 ${titleSize * 0.75}px "${fontName}"`;
    ctx.fillStyle = '#ffffff';
    const titleText = [config.artist, config.songTitle].filter(Boolean).join(' — ');
    ctx.fillText(titleText, x, y);

    if (config.showWatermark) {
      ctx.textAlign = 'right';
      ctx.font = `500 ${customSize}px monospace`;
      ctx.fillStyle = '#71717a';
      ctx.fillText('RENDERED WITH AUDIOFLOW', width - marginX, y);
    }
  } else {
    // Bottom stack
    let curY = y;
    if (config.customText) {
      ctx.font = `500 ${customSize}px monospace`;
      ctx.fillStyle = '#a1a1aa';
      ctx.fillText(config.customText.toUpperCase(), x, curY);
      curY -= customSize * 1.35;
    }
    if (config.artist) {
      ctx.font = `600 ${artistSize}px "${fontName}"`;
      ctx.fillStyle = '#e4e4e7';
      ctx.fillText(config.artist, x, curY);
      curY -= artistSize * 1.3;
    }
    if (config.songTitle) {
      ctx.font = `700 ${titleSize}px "${fontName}"`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(config.songTitle, x, curY);
    }
  }

  ctx.restore();
}

export class VideoExporter {
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecording = false;
  private progressInterval: ReturnType<typeof setInterval> | null = null;
  private animFrameId: number | null = null;
  private compositeCanvas: HTMLCanvasElement | null = null;

  public async exportCanvasVideo(options: VideoExportOptions): Promise<string> {
    const {
      canvas,
      durationSec,
      fps = 30,
      width,
      height,
      format = 'webm',
      audioStream,
      textConfig,
      getBeatPulse,
      onProgress,
    } = options;

    return new Promise((resolve, reject) => {
      this.recordedChunks = [];
      this.isRecording = true;

      // Select supported mime types
      const mp4Mimes = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4;codecs=h264,aac',
        'video/mp4',
      ];

      const webmMimes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=h264,opus',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];

      const testList = format === 'mp4' ? [...mp4Mimes, ...webmMimes] : [...webmMimes, ...mp4Mimes];

      let selectedMime = '';
      for (const m of testList) {
        if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) {
          selectedMime = m;
          break;
        }
      }

      if (!selectedMime) {
        selectedMime = 'video/webm';
      }

      // Check if text overlay should be composited
      const hasText = !!(
        textConfig?.songTitle?.trim() ||
        textConfig?.artist?.trim() ||
        textConfig?.customText?.trim()
      );

      // Always use a dedicated offscreen composite canvas at exact target resolution.
      // This guarantees:
      // 1. Every frame is cleanly wiped before drawing (preventing particle accumulation / whiteout)
      // 2. Exact resolution match (1080p, 1440p, 4K, 16:9, 9:16, 1:1)
      // 3. Crisp text overlay compositing if enabled
      this.compositeCanvas = document.createElement('canvas');
      this.compositeCanvas.width = width;
      this.compositeCanvas.height = height;
      const compCtx = this.compositeCanvas.getContext('2d', { alpha: false });
      const streamToCapture: HTMLCanvasElement = this.compositeCanvas;

      const drawLoop = () => {
        if (!this.isRecording) return;
        if (compCtx) {
          try {
            // 1. Wipe previous frame completely with solid background color
            compCtx.fillStyle = '#050608';
            compCtx.fillRect(0, 0, width, height);

            // 2. Draw current WebGL frame cleanly
            compCtx.drawImage(canvas, 0, 0, width, height);

            // 3. Draw text overlay if configured
            if (hasText && textConfig) {
              renderTextOverlayToCanvas(
                compCtx,
                width,
                height,
                textConfig,
                getBeatPulse ? getBeatPulse() : 0
              );
            }
          } catch {
            // Canvas may be in transition
          }
        }
        this.animFrameId = requestAnimationFrame(drawLoop);
      };
      this.animFrameId = requestAnimationFrame(drawLoop);

      // Capture video stream from the canvas
      let canvasStream: MediaStream;
      try {
        canvasStream = streamToCapture.captureStream(fps);
      } catch (err) {
        this.cleanup();
        reject(new Error(`Failed to capture stream from canvas: ${String(err)}`));
        return;
      }

      const videoTracks = canvasStream.getVideoTracks();
      if (videoTracks.length === 0) {
        this.cleanup();
        reject(new Error('Canvas captureStream produced no video tracks.'));
        return;
      }

      // Combine video track + audio track from AudioEngine
      const tracksToRecord: MediaStreamTrack[] = [videoTracks[0]];

      if (audioStream) {
        const audioTracks = audioStream.getAudioTracks();
        if (audioTracks.length > 0) {
          tracksToRecord.push(audioTracks[0]);
        }
      }

      const combinedStream = new MediaStream(tracksToRecord);

      // Bitrate calculation for crystal-clear quality
      let videoBitrate = 22000000; // 22 Mbps default for 1080p
      if (width >= 3840 || height >= 3840) {
        videoBitrate = 52000000; // 52 Mbps for 4K
      } else if (width >= 2560 || height >= 2560) {
        videoBitrate = 36000000; // 36 Mbps for 1440p
      }
      if (fps === 60) {
        videoBitrate = Math.round(videoBitrate * 1.35);
      }

      const recorderOptions: MediaRecorderOptions = {
        mimeType: selectedMime,
        videoBitsPerSecond: videoBitrate,
        audioBitsPerSecond: 320000, // 320 kbps high fidelity audio
      };

      try {
        this.mediaRecorder = new MediaRecorder(combinedStream, recorderOptions);
      } catch (err) {
        console.warn('MediaRecorder with high bitrate failed, retrying with fallback options', err);
        try {
          this.mediaRecorder = new MediaRecorder(combinedStream, { mimeType: selectedMime });
        } catch {
          this.mediaRecorder = new MediaRecorder(combinedStream);
        }
      }

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      const startTime = Date.now();
      this.progressInterval = setInterval(() => {
        if (!this.isRecording) {
          if (this.progressInterval) clearInterval(this.progressInterval);
          return;
        }

        const elapsedSec = (Date.now() - startTime) / 1000;
        const progress = Math.min(99, Math.round((elapsedSec / durationSec) * 100));
        const remaining = Math.max(0, Math.round(durationSec - elapsedSec));

        onProgress({
          progress,
          currentSec: Math.round(elapsedSec),
          totalSec: Math.round(durationSec),
          estimatedRemainingSec: remaining,
          isRendering: true,
          isComplete: false,
          mimeType: selectedMime,
          fileExtension: selectedMime.includes('mp4') ? 'mp4' : 'webm',
        });

        if (elapsedSec >= durationSec) {
          if (this.progressInterval) {
            clearInterval(this.progressInterval);
            this.progressInterval = null;
          }
          this.stopRecording(onProgress, resolve, durationSec, selectedMime);
        }
      }, 200);

      this.mediaRecorder.onstop = () => {
        this.cleanup();

        const blob = new Blob(this.recordedChunks, { type: selectedMime });
        const url = URL.createObjectURL(blob);
        const sizeMb = Math.round((blob.size / (1024 * 1024)) * 100) / 100;
        const fileExt = selectedMime.includes('mp4') ? 'mp4' : 'webm';

        onProgress({
          progress: 100,
          currentSec: Math.round(durationSec),
          totalSec: Math.round(durationSec),
          estimatedRemainingSec: 0,
          isRendering: false,
          isComplete: true,
          blobUrl: url,
          fileSizeMb: sizeMb,
          mimeType: selectedMime,
          fileExtension: fileExt,
        });

        resolve(url);
      };

      this.mediaRecorder.onerror = (e) => {
        this.cleanup();
        reject(e);
      };

      // Start capturing slices every 100ms
      this.mediaRecorder.start(100);
    });
  }

  private stopRecording(
    onProgress: (progress: ExportProgress) => void,
    resolve: (url: string) => void,
    totalSec: number,
    mimeType: string
  ) {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.isRecording = false;
      this.mediaRecorder.stop();
    }
  }

  public cancel() {
    this.isRecording = false;
    this.cleanup();
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
    }
  }

  private cleanup() {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.compositeCanvas = null;
  }
}
