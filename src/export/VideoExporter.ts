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
  exportMode?: 'realtime' | 'offline-deterministic';
  audioStream?: MediaStream | null;
  textConfig?: TextOverlayConfig;
  getBeatPulse?: () => number;
  getCurrentTime?: () => number;
  renderOfflineFrame?: (time: number, delta: number) => Promise<void> | void;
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
  beatPulse = 0,
  currentTime = 0
): void {
  if (!config) return;
  const hasContent = !!(
    config.songTitle?.trim() ||
    config.artist?.trim() ||
    config.customText?.trim() ||
    (config.enableLyrics && config.lyrics && config.lyrics.length > 0)
  );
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
  else if (config.font === 'Syne') fontName = 'Syne, sans-serif';
  else if (config.font === 'Cabinet Grotesk') fontName = 'Cabinet Grotesk, sans-serif';

  // Beat pop scaling
  let scale = config.animation === 'beat-pop' ? 1.0 + beatPulse * 0.08 : 1.0;
  if (config.animation === '3d-floating-cards') {
    scale = 1.0 + Math.sin(currentTime * 2) * 0.03 + beatPulse * 0.04;
  }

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
    case 'top-center':
      x = width / 2;
      y = marginY + baseSize;
      textAlign = 'center';
      break;
    case 'center':
    case 'kinetic-3d':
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

  // 3D Perspective Tilt Transform
  if (config.depthPerspective && config.depthPerspective > 0) {
    const tilt = (config.depthPerspective / 100) * 0.25;
    ctx.translate(x, y);
    ctx.transform(1, 0, Math.sin(currentTime * 1.2) * tilt, 1, 0, 0);
    ctx.translate(-x, -y);
  }

  // Beat scale transform centered on anchor
  if (scale !== 1.0) {
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-x, -y);
  }

  // Glitch jitter effect
  if (config.animation === 'kinetic-glitch' && beatPulse > 0.7) {
    const jitterX = (Math.random() - 0.5) * 8 * scaleRatio;
    const jitterY = (Math.random() - 0.5) * 4 * scaleRatio;
    x += jitterX;
    y += jitterY;
  }

  // Cinematic text drop shadow & neon glow
  if (config.animation === 'neon-glow') {
    ctx.shadowColor = 'rgba(99, 102, 241, 0.95)';
    ctx.shadowBlur = 24 * scaleRatio * (1 + beatPulse * 0.5);
  } else {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 14 * scaleRatio;
  }
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2 * scaleRatio;

  const titleSize = baseSize;
  const artistSize = Math.round(baseSize * 0.55);
  const customSize = Math.round(baseSize * 0.35);

  if (config.position === 'top-left' || config.position === 'top-center') {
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
  } else if (config.position === 'center' || config.position === 'kinetic-3d') {
    let curY = y - baseSize * 0.5;
    if (config.songTitle) {
      ctx.font = `800 ${titleSize * 1.3}px "${fontName}"`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(config.songTitle, x, curY);
      curY += titleSize * 1.2;
    }
    if (config.artist) {
      ctx.font = `600 ${artistSize * 1.1}px "${fontName}"`;
      ctx.fillStyle = '#c7d2fe';
      ctx.fillText(config.artist, x, curY);
      curY += artistSize * 1.2;
    }
    if (config.customText) {
      ctx.font = `500 ${customSize}px monospace`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(config.customText.toUpperCase(), x, curY);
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

  // Watermark Rendering
  if (config.showWatermark) {
    const wmText = config.watermarkText || 'RENDERED WITH AUDIOFLOW';
    const wmPos = config.watermarkPosition || 'bottom-right';
    let wmX = width - marginX;
    let wmY = height - marginY * 0.75;
    let wmAlign: CanvasTextAlign = 'right';

    if (wmPos === 'top-right') {
      wmX = width - marginX;
      wmY = marginY + customSize;
      wmAlign = 'right';
    } else if (wmPos === 'top-left') {
      wmX = marginX;
      wmY = marginY + customSize;
      wmAlign = 'left';
    } else if (wmPos === 'bottom-left') {
      wmX = marginX;
      wmY = height - marginY * 0.75;
      wmAlign = 'left';
    }

    ctx.textAlign = wmAlign;
    ctx.textBaseline = 'bottom';
    ctx.font = `600 ${customSize * 0.85}px monospace`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillText(wmText.toUpperCase(), wmX, wmY);
  }

  // Synchronized Lyric Card Overlay
  if (config.enableLyrics && config.lyrics && config.lyrics.length > 0) {
    const activeLyric = config.lyrics.find(
      (l) => currentTime >= l.time && currentTime < l.time + l.duration
    );

    if (activeLyric) {
      const cardW = Math.min(width * 0.8, 680 * scaleRatio);
      const cardH = 88 * scaleRatio;
      const cardX = (width - cardW) / 2;
      const cardY = height - marginY - cardH - 10 * scaleRatio;

      ctx.save();
      // Glass card background
      ctx.fillStyle = 'rgba(10, 12, 22, 0.72)';
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 14 * scaleRatio);
      ctx.fill();

      // Glowing border on beat drop
      ctx.strokeStyle = beatPulse > 0.6 ? 'rgba(99, 102, 241, 0.85)' : 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 1.5 * scaleRatio;
      ctx.stroke();

      // Main lyric text
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lyricFontSize = Math.max(16, Math.round(22 * scaleRatio));
      ctx.font = `700 ${lyricFontSize}px "${fontName}"`;
      ctx.fillStyle = config.lyricHighlightColor || '#ffffff';
      const textY = activeLyric.secondaryText ? cardY + cardH * 0.38 : cardY + cardH * 0.5;
      ctx.fillText(activeLyric.text, width / 2, textY);

      // Secondary lyric text
      if (activeLyric.secondaryText) {
        const subFontSize = Math.max(12, Math.round(14 * scaleRatio));
        ctx.font = `500 ${subFontSize}px "${fontName}"`;
        ctx.fillStyle = 'rgba(203, 213, 225, 0.8)';
        ctx.fillText(activeLyric.secondaryText, width / 2, cardY + cardH * 0.72);
      }
      ctx.restore();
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

      // Select supported mime types prioritizing audio-capable codecs
      const hasAudio = !!(audioStream && audioStream.getAudioTracks().length > 0);

      const mp4AudioMimes = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4;codecs=h264,aac',
        'video/mp4;codecs=avc1,opus',
        'video/mp4;codecs=h264,opus',
      ];

      const webmAudioMimes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=h264,opus',
        'video/webm',
      ];

      let candidateList: string[];
      if (format === 'mp4') {
        // Test MP4 formats with audio first. If the browser lacks audio support for MP4 (e.g. Chrome MediaRecorder lacks AAC),
        // fallback to WebM with Opus so audio is preserved rather than producing a silent MP4 file.
        candidateList = hasAudio
          ? [...mp4AudioMimes, ...webmAudioMimes, 'video/mp4']
          : [...mp4AudioMimes, 'video/mp4', ...webmAudioMimes];
      } else {
        candidateList = [
          ...webmAudioMimes,
          ...mp4AudioMimes,
          'video/webm',
        ];
      }

      let selectedMime = '';
      for (const m of candidateList) {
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
        textConfig?.customText?.trim() ||
        (textConfig?.enableLyrics && textConfig?.lyrics && textConfig.lyrics.length > 0)
      );

      // Always use a dedicated offscreen composite canvas at exact target resolution.
      this.compositeCanvas = document.createElement('canvas');
      this.compositeCanvas.width = width;
      this.compositeCanvas.height = height;
      const compCtx = this.compositeCanvas.getContext('2d', { alpha: false });

      // Prime composite canvas with an initial frame before captureStream
      if (compCtx) {
        compCtx.fillStyle = '#050608';
        compCtx.fillRect(0, 0, width, height);
        try {
          compCtx.drawImage(canvas, 0, 0, width, height);
        } catch {
          // ignore
        }
      }

      const streamToCapture: HTMLCanvasElement = this.compositeCanvas;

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
          audioTracks[0].enabled = true;
          tracksToRecord.push(audioTracks[0]);
        }
      }

      const combinedStream = new MediaStream(tracksToRecord);

      // Bitrate calculation for crystal-clear quality
      let videoBitrate = 22000000; // 22 Mbps default for 1080p
      if (width >= 3840 || height >= 3840) {
        videoBitrate = 54000000; // 54 Mbps for 4K
      } else if (width >= 2560 || height >= 2560) {
        videoBitrate = 36000000; // 36 Mbps for 1440p
      }
      if (fps === 60) {
        videoBitrate = Math.round(videoBitrate * 1.35);
      }

      const recorderOptions: MediaRecorderOptions = {
        mimeType: selectedMime,
        videoBitsPerSecond: videoBitrate,
        audioBitsPerSecond: 192000, // 192 kbps high fidelity audio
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

      const isOffline = options.exportMode === 'offline-deterministic' && !!options.renderOfflineFrame;

      if (isOffline && options.renderOfflineFrame) {
        // ========================================================
        // Deterministic Offline Frame-by-Frame Rendering Pipeline
        // Bypasses real-time GPU load constraints for 4K exports
        // ========================================================
        const totalFrames = Math.ceil(durationSec * fps);
        const delta = 1 / fps;
        const framePacingMs = Math.max(10, Math.round(1000 / fps));

        (async () => {
          for (let f = 0; f < totalFrames; f++) {
            if (!this.isRecording) break;

            const simTime = f * delta;
            await options.renderOfflineFrame!(simTime, delta);

            if (compCtx) {
              compCtx.fillStyle = '#050608';
              compCtx.fillRect(0, 0, width, height);
              compCtx.drawImage(canvas, 0, 0, width, height);

              if (hasText && textConfig) {
                renderTextOverlayToCanvas(
                  compCtx,
                  width,
                  height,
                  textConfig,
                  getBeatPulse ? getBeatPulse() : 0,
                  simTime
                );
              }
            }

            const progress = Math.min(99, Math.round((f / totalFrames) * 100));
            const currentSec = Math.round(simTime);
            const remaining = Math.max(0, Math.round(durationSec - simTime));

            onProgress({
              progress,
              currentSec,
              totalSec: Math.round(durationSec),
              estimatedRemainingSec: remaining,
              isRendering: true,
              isComplete: false,
              mimeType: selectedMime,
              fileExtension: selectedMime.includes('mp4') ? 'mp4' : 'webm',
            });

            // Allow the canvas stream and MediaRecorder to capture the rendered frame cleanly
            await new Promise((r) => setTimeout(r, framePacingMs));
          }

          if (this.isRecording) {
            this.stopRecording(onProgress, resolve, durationSec, selectedMime);
          }
        })().catch((err) => {
          this.cleanup();
          reject(err);
        });
      } else {
        // ========================================================
        // Synchronized Real-Time Playback Rendering Pipeline
        // ========================================================
        const startTime = Date.now();

        const drawLoop = () => {
          if (!this.isRecording) return;
          if (compCtx) {
            try {
              compCtx.fillStyle = '#050608';
              compCtx.fillRect(0, 0, width, height);
              compCtx.drawImage(canvas, 0, 0, width, height);

              const curTime = options.getCurrentTime
                ? options.getCurrentTime()
                : (Date.now() - startTime) / 1000;

              if (hasText && textConfig) {
                renderTextOverlayToCanvas(
                  compCtx,
                  width,
                  height,
                  textConfig,
                  getBeatPulse ? getBeatPulse() : 0,
                  curTime
                );
              }
            } catch {
              // Canvas in transition
            }
          }
          this.animFrameId = requestAnimationFrame(drawLoop);
        };
        this.animFrameId = requestAnimationFrame(drawLoop);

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
      }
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
