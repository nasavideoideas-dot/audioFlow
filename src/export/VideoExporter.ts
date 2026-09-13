import { TextOverlayConfig } from '../types';
import { Muxer as Mp4Muxer, ArrayBufferTarget as Mp4ArrayBufferTarget } from 'mp4-muxer';
import { Muxer as WebmMuxer, ArrayBufferTarget as WebmArrayBufferTarget } from 'webm-muxer';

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
  statusMessage?: string;
  currentFrame?: number;
  totalFrames?: number;
  activeFeatures?: {
    bass: number;
    mid: number;
    treble: number;
    beatPulse: number;
    energy: number;
  };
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
  audioBuffer?: AudioBuffer | null;
  textConfig?: TextOverlayConfig;
  getBeatPulse?: () => number;
  getCurrentTime?: () => number;
  renderOfflineFrame?: (time: number, delta: number) => Promise<any> | any;
  onFrameRendered?: (canvas: CanvasImageSource, simTime: number, features?: any) => void;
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
  private activeVideoEncoder: VideoEncoder | null = null;
  private activeAudioEncoder: AudioEncoder | null = null;

  public async exportCanvasVideo(options: VideoExportOptions): Promise<string> {
    const isHighRes = (options.width && options.width >= 2560) || (options.height && options.height >= 2560);
    const isOffline = (options.exportMode === 'offline-deterministic' || isHighRes) && !!options.renderOfflineFrame;
    const hasWebCodecs =
      typeof window !== 'undefined' &&
      typeof (window as any).VideoEncoder !== 'undefined' &&
      typeof (window as any).VideoFrame !== 'undefined';

    if (isOffline && hasWebCodecs) {
      try {
        return await this.exportDeterministicWebCodecs(options);
      } catch (err) {
        console.warn('WebCodecs offline export encountered an issue:', err);
        this.cleanup();
        throw err;
      }
    }

    return this.exportWithMediaRecorder(options);
  }

  private async resampleAudioBuffer(buffer: AudioBuffer, targetRate: number): Promise<AudioBuffer> {
    if (buffer.sampleRate === targetRate) return buffer;
    const numFrames = Math.ceil(buffer.duration * targetRate);
    const offlineCtx = new OfflineAudioContext(buffer.numberOfChannels, numFrames, targetRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(offlineCtx.destination);
    source.start(0);
    return await offlineCtx.startRendering();
  }

  /**
   * Hardware-accelerated deterministic frame-by-frame export via WebCodecs + mp4-muxer / webm-muxer.
   * Completely eliminates 4K 60fps stutter, duplicate frames, and audio desynchronization.
   */
  private async exportDeterministicWebCodecs(options: VideoExportOptions): Promise<string> {
    const {
      canvas,
      durationSec,
      fps = 30,
      width: reqWidth,
      height: reqHeight,
      format = 'mp4',
      textConfig,
      getBeatPulse,
      onProgress,
      audioBuffer,
    } = options;

    this.isRecording = true;

    // 1. Precise dimensions & time-step calculations
    // Video encoders strictly require even pixel dimensions (width/height % 2 === 0)
    const width = Math.round(reqWidth / 2) * 2;
    const height = Math.round(reqHeight / 2) * 2;
    const totalFrames = Math.max(1, Math.ceil(durationSec * fps));
    const delta = 1 / fps;
    const frameDurationUs = Math.round(1_000_000 / fps);

    // Bitrate targeting: profile-compliant video bitrates that respect H.264 level limits
    let videoBitrate = 16_000_000; // 16 Mbps for 1080p
    if (width >= 3840 || height >= 3840) {
      videoBitrate = 36_000_000; // 36 Mbps for 4K (safe for H.264 Level 5.1/5.2)
    } else if (width >= 2560 || height >= 2560) {
      videoBitrate = 24_000_000; // 24 Mbps for 1440p (safe for H.264 Level 5.0/5.1)
    }
    if (fps === 60) {
      videoBitrate = Math.round(videoBitrate * 1.25);
    }

    const isWebm = format === 'webm';

    // 2. Video codec negotiation tailored to target output resolution and framerate
    let chosenVideoCodec = '';
    let videoCandidates: string[];
    if (isWebm) {
      if (width >= 3840 || height >= 3840) {
        videoCandidates = ['vp09.00.51.08', 'vp09.00.50.08', 'vp09.00.41.08', 'vp8'];
      } else if (width >= 2560 || height >= 2560) {
        videoCandidates = ['vp09.00.41.08', 'vp09.00.50.08', 'vp8'];
      } else {
        videoCandidates = ['vp09.00.41.08', 'vp09.00.40.08', 'vp09.00.10.08', 'vp8'];
      }
    } else {
      // MP4 container:
      // Note: 1440p @ 60fps strictly requires H.264 Level 5.1 (avc1.*33) or Level 5.2 (avc1.*34)
      // Level 5.0 (avc1.*32) is limited to 30fps maximum and will fail or freeze at 60fps.
      if (width >= 3840 || height >= 3840) {
        videoCandidates = [
          'avc1.640034', // High Profile Level 5.2 (4K 60fps)
          'avc1.640033', // High Profile Level 5.1 (4K 30fps)
          'avc1.4d0034', // Main Profile Level 5.2
          'avc1.4d0033', // Main Profile Level 5.1
          'avc1.420034', // Baseline Profile Level 5.2
          'avc1.420033', // Baseline Profile Level 5.1
          'av01.0.12M.08', // AV1 Main Level 5.0 (4K)
          'av01.0.08M.08',
          'vp09.00.51.08', // VP9 Profile 0 Level 5.1 (4K 60fps)
          'vp09.00.50.08', // VP9 Profile 0 Level 5.0
        ];
      } else if (width >= 2560 || height >= 2560) {
        videoCandidates = fps === 60
          ? [
              'avc1.640033', // High Profile Level 5.1 (1440p 60fps compliant)
              'avc1.640034', // High Profile Level 5.2
              'avc1.4d0033', // Main Profile Level 5.1
              'avc1.4d0034', // Main Profile Level 5.2
              'avc1.420033', // Baseline Profile Level 5.1
              'avc1.420034', // Baseline Profile Level 5.2
              'av01.0.08M.08', // AV1 Main Level 4.0
              'vp09.00.41.08', // VP9 Profile 0 Level 4.1 (1440p 60fps)
              'vp09.00.51.08', // VP9 Profile 0 Level 5.1
            ]
          : [
              'avc1.640033', // High Profile Level 5.1
              'avc1.640032', // High Profile Level 5.0 (1440p 30fps)
              'avc1.4d0033', // Main Profile Level 5.1
              'avc1.4d0032', // Main Profile Level 5.0
              'avc1.420033', // Baseline Profile Level 5.1
              'avc1.420032', // Baseline Profile Level 5.0
              'av01.0.08M.08',
              'vp09.00.41.08',
              'vp09.00.50.08',
            ];
      } else {
        videoCandidates = [
          'avc1.64002a', // High Level 4.2
          'avc1.640028', // High Level 4.0
          'avc1.4d002a', // Main Level 4.2
          'avc1.4d0028', // Main Level 4.0
          'avc1.42002a', // Baseline Level 4.2
          'avc1.420028', // Baseline Level 4.0
          'av01.0.08M.08',
          'vp09.00.40.08',
          'vp8',
        ];
      }
    }

    for (const cand of videoCandidates) {
      try {
        const configToCheck: any = {
          codec: cand,
          width,
          height,
          bitrate: videoBitrate,
          framerate: fps,
        };
        if (cand.startsWith('avc1')) {
          configToCheck.avc = { format: 'avc' };
        }
        const res = await VideoEncoder.isConfigSupported(configToCheck);
        if (res.supported) {
          chosenVideoCodec = res.config?.codec || cand;
          break;
        }
      } catch {
        // try next candidate
      }
    }

    if (!chosenVideoCodec) {
      if (isWebm) {
        chosenVideoCodec = width >= 2560 ? 'vp09.00.50.08' : 'vp09.00.41.08';
      } else {
        chosenVideoCodec = width >= 2560 ? 'avc1.640033' : 'avc1.4d002a';
      }
    }

    // 3. Audio track preparation and validation
    let audioPlan: {
      encoderCodec: string;
      muxerCodec: 'aac' | 'opus';
      sampleRate: number;
      channels: number;
      buffer: AudioBuffer;
      chunkSize: number;
    } | null = null;

    if (audioBuffer && typeof AudioEncoder !== 'undefined' && typeof AudioData !== 'undefined') {
      const numChannels = Math.min(2, Math.max(1, audioBuffer.numberOfChannels));

      if (isWebm) {
        // WebM container requires Opus
        try {
          const opusCheck = await AudioEncoder.isConfigSupported({
            codec: 'opus',
            sampleRate: 48000,
            numberOfChannels: numChannels,
            bitrate: 192000,
          });
          if (opusCheck.supported) {
            const resampled = await this.resampleAudioBuffer(audioBuffer, 48000);
            audioPlan = {
              encoderCodec: opusCheck.config?.codec || 'opus',
              muxerCodec: 'opus',
              sampleRate: 48000,
              channels: numChannels,
              buffer: resampled,
              chunkSize: 960, // 20ms standard Opus frame at 48kHz
            };
          }
        } catch (e) {
          console.warn('WebCodecs Opus validation failed:', e);
        }
      } else {
        // MP4 container: try AAC first, fallback to Opus
        let aacSupported = false;
        try {
          const aacCheck = await AudioEncoder.isConfigSupported({
            codec: 'mp4a.40.2',
            sampleRate: audioBuffer.sampleRate,
            numberOfChannels: numChannels,
            bitrate: 192000,
          });
          if (aacCheck.supported) {
            audioPlan = {
              encoderCodec: aacCheck.config?.codec || 'mp4a.40.2',
              muxerCodec: 'aac',
              sampleRate: audioBuffer.sampleRate,
              channels: numChannels,
              buffer: audioBuffer,
              chunkSize: 1024, // 1024 samples standard AAC frame
            };
            aacSupported = true;
          }
        } catch {
          aacSupported = false;
        }

        if (!aacSupported) {
          try {
            const opusCheck = await AudioEncoder.isConfigSupported({
              codec: 'opus',
              sampleRate: 48000,
              numberOfChannels: numChannels,
              bitrate: 192000,
            });
            if (opusCheck.supported) {
              const resampled = await this.resampleAudioBuffer(audioBuffer, 48000);
              audioPlan = {
                encoderCodec: opusCheck.config?.codec || 'opus',
                muxerCodec: 'opus',
                sampleRate: 48000,
                channels: numChannels,
                buffer: resampled,
                chunkSize: 960,
              };
            }
          } catch (e) {
            console.warn('WebCodecs Opus in MP4 fallback check failed:', e);
          }
        }
      }
    }

    // 4. Configure VideoEncoder candidate FIRST so container muxer matches the exact codec
    let videoEncoderError: any = null;
    let muxer: any = null;

    this.activeVideoEncoder = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          if (!muxer) return;

          const dur = (chunk.duration && chunk.duration > 0) ? chunk.duration : frameDurationUs;
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);

          // Ensure colorSpace is present if VP9 track in MP4 requires it
          if (meta?.decoderConfig && !meta.decoderConfig.colorSpace) {
            meta.decoderConfig.colorSpace = {
              primaries: 'bt709',
              transfer: 'bt709',
              matrix: 'bt709',
              fullRange: false,
            };
          }

          if (isWebm) {
            if ('addVideoChunkRaw' in muxer) {
              (muxer as any).addVideoChunkRaw(data, chunk.type, chunk.timestamp, meta);
            } else {
              muxer.addVideoChunk(chunk, meta);
            }
          } else {
            if ('addVideoChunkRaw' in muxer) {
              (muxer as any).addVideoChunkRaw(data, chunk.type, chunk.timestamp, dur, meta);
            } else {
              muxer.addVideoChunk(chunk, meta);
            }
          }
        } catch (err) {
          console.error('Muxer addVideoChunk error:', err);
          videoEncoderError = err;
        }
      },
      error: (e) => {
        console.error('VideoEncoder error:', e);
        videoEncoderError = e;
      },
    });

    let configured = false;
    const candidatesToAttempt = [chosenVideoCodec, ...videoCandidates];
    for (const codecToTry of candidatesToAttempt) {
      if (!codecToTry) continue;
      const hwProfiles: HardwarePreference[] = ['prefer-hardware', 'no-preference', 'prefer-software'];
      for (const hwPref of hwProfiles) {
        try {
          const encoderConfig: any = {
            codec: codecToTry,
            width,
            height,
            bitrate: videoBitrate,
            framerate: fps,
            latencyMode: 'realtime',
            bitrateMode: 'variable',
            hardwareAcceleration: hwPref,
          };
          if (codecToTry.startsWith('avc1')) {
            encoderConfig.avc = { format: 'avc' };
          }
          this.activeVideoEncoder.configure(encoderConfig);
          chosenVideoCodec = codecToTry;
          configured = true;
          break;
        } catch (hwErr) {
          // Attempt next acceleration profile or candidate codec
        }
      }
      if (configured) break;
    }
    if (!configured) {
      throw new Error(`Failed to configure video encoder for ${width}x${height} (${format.toUpperCase()})`);
    }

    // 5. Initialize container Muxer matching the configured video codec
    if (isWebm) {
      muxer = new WebmMuxer({
        target: new WebmArrayBufferTarget(),
        video: {
          codec: chosenVideoCodec.startsWith('vp09') ? 'V_VP9' : (chosenVideoCodec.startsWith('avc') ? 'V_MPEG4/ISO/AVC' : 'V_VP8'),
          width,
          height,
          frameRate: fps,
        },
        audio: audioPlan
          ? {
              codec: 'A_OPUS',
              numberOfChannels: audioPlan.channels,
              sampleRate: audioPlan.sampleRate,
            }
          : undefined,
        firstTimestampBehavior: 'offset',
      });
    } else {
      const mp4VideoCodec = chosenVideoCodec.startsWith('av01')
        ? 'av1'
        : chosenVideoCodec.startsWith('vp0')
        ? 'vp9'
        : 'avc';
      muxer = new Mp4Muxer({
        target: new Mp4ArrayBufferTarget(),
        video: {
          codec: mp4VideoCodec,
          width,
          height,
          frameRate: fps,
        },
        audio: audioPlan
          ? {
              codec: audioPlan.muxerCodec,
              numberOfChannels: audioPlan.channels,
              sampleRate: audioPlan.sampleRate,
            }
          : undefined,
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      });
    }

    let savedAudioDecoderConfig: any = null;

    // 6. Configure AudioEncoder if audio plan is ready
    let audioEncoderError: any = null;
    let audioOffset = 0;
    let totalAudioSamples = 0;
    const audioChannelData: Float32Array[] = [];

    if (audioPlan) {
      const chunkDurationUs = Math.round((audioPlan.chunkSize / audioPlan.sampleRate) * 1_000_000);
      this.activeAudioEncoder = new AudioEncoder({
        output: (chunk, meta) => {
          try {
            if (!muxer) return;
            if (meta?.decoderConfig) {
              savedAudioDecoderConfig = meta.decoderConfig;
            }
            const activeMeta = meta?.decoderConfig
              ? meta
              : (savedAudioDecoderConfig ? { decoderConfig: savedAudioDecoderConfig } : undefined);

            const dur = (chunk.duration && chunk.duration > 0) ? chunk.duration : chunkDurationUs;
            const data = new Uint8Array(chunk.byteLength);
            chunk.copyTo(data);

            if (isWebm) {
              if ('addAudioChunkRaw' in muxer) {
                (muxer as any).addAudioChunkRaw(data, chunk.type, chunk.timestamp, activeMeta);
              } else {
                muxer.addAudioChunk(chunk, activeMeta);
              }
            } else {
              if ('addAudioChunkRaw' in muxer) {
                (muxer as any).addAudioChunkRaw(data, chunk.type, chunk.timestamp, dur, activeMeta);
              } else {
                muxer.addAudioChunk(chunk, activeMeta);
              }
            }
          } catch (err) {
            console.warn('Muxer addAudioChunk warning:', err);
          }
        },
        error: (err) => {
          console.error('AudioEncoder error:', err);
          audioEncoderError = err;
        },
      });

      try {
        this.activeAudioEncoder.configure({
          codec: audioPlan.encoderCodec,
          sampleRate: audioPlan.sampleRate,
          numberOfChannels: audioPlan.channels,
          bitrate: 192000,
        });

        totalAudioSamples = Math.min(
          audioPlan.buffer.length,
          Math.ceil(durationSec * audioPlan.sampleRate)
        );

        for (let c = 0; c < audioPlan.channels; c++) {
          audioChannelData.push(audioPlan.buffer.getChannelData(c));
        }
      } catch (aCfgErr) {
        console.warn('AudioEncoder.configure failed, continuing without audio:', aCfgErr);
        this.activeAudioEncoder = null;
        audioPlan = null;
      }
    }

    // 7. Setup dedicated capture canvas for guaranteed WebGL buffer snapshotting & text compositing
    const hasText = !!(
      textConfig?.songTitle?.trim() ||
      textConfig?.artist?.trim() ||
      textConfig?.customText?.trim() ||
      (textConfig?.enableLyrics && textConfig?.lyrics && textConfig.lyrics.length > 0)
    );

    // Always use a dedicated 2D canvas to capture the WebGL drawing buffer.
    // In Chromium, creating VideoFrame directly from an HTMLCanvasElement in the DOM
    // that is occluded by modals can capture a stale compositor texture rather than
    // the actively rendered WebGL buffer. 2D drawImage(webglCanvas) directly snapshots
    // the WebGL drawing buffer synchronously.
    const captureCanvas = document.createElement('canvas');
    captureCanvas.width = width;
    captureCanvas.height = height;
    const captureCtx = captureCanvas.getContext('2d', { alpha: false });

    const startTime = performance.now();
    let lastReportedProgress = -1;
    let lastProgressTime = 0;

    for (let f = 0; f < totalFrames; f++) {
      if (!this.isRecording) break;
      if (videoEncoderError) throw videoEncoderError;
      if (audioEncoderError) throw audioEncoderError;

      const simTime = f * delta;

      // Encode audio chunks up to the end of this frame interval (f + 1) * delta
      if (audioPlan && this.activeAudioEncoder && this.activeAudioEncoder.state === 'configured') {
        const targetAudioTime = (f + 1) * delta;
        const targetAudioSamples = Math.min(
          totalAudioSamples,
          Math.round(targetAudioTime * audioPlan.sampleRate)
        );

        while (audioOffset + audioPlan.chunkSize <= targetAudioSamples && this.isRecording) {
          const planarData = new Float32Array(audioPlan.chunkSize * audioPlan.channels);
          for (let c = 0; c < audioPlan.channels; c++) {
            const slice = audioChannelData[c].subarray(audioOffset, audioOffset + audioPlan.chunkSize);
            planarData.set(slice, c * audioPlan.chunkSize);
          }

          const audioTimestampUs = Math.round((audioOffset / audioPlan.sampleRate) * 1_000_000);
          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate: audioPlan.sampleRate,
            numberOfFrames: audioPlan.chunkSize,
            numberOfChannels: audioPlan.channels,
            timestamp: audioTimestampUs,
            data: planarData,
          });

          this.activeAudioEncoder.encode(audioData);
          audioData.close();
          audioOffset += audioPlan.chunkSize;
        }
      }

      // Render the visual frame deterministically at exact simTime
      const frameResult = await options.renderOfflineFrame!(simTime, delta);
      const frameBeatPulse =
        frameResult && typeof frameResult.beatPulse === 'number'
          ? frameResult.beatPulse
          : getBeatPulse
          ? getBeatPulse()
          : 0;

      if (captureCtx) {
        captureCtx.fillStyle = '#050608';
        captureCtx.fillRect(0, 0, width, height);
        captureCtx.drawImage(canvas, 0, 0, width, height);
        if (hasText && textConfig) {
          renderTextOverlayToCanvas(
            captureCtx,
            width,
            height,
            textConfig,
            frameBeatPulse,
            simTime
          );
        }
      }

      const canvasToEncode: CanvasImageSource = captureCtx ? captureCanvas : canvas;

      if (options.onFrameRendered) {
        options.onFrameRendered(canvasToEncode, simTime, frameResult);
      }

      const timestampUs = Math.round(f * frameDurationUs);
      // Keyframe every 1 second (fps frames) for solid seeking, temporal decode recovery, and level-compliant macroblock refresh
      const isKeyframe = f % fps === 0;

      const videoFrame = new VideoFrame(canvasToEncode, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      try {
        if (this.activeVideoEncoder && this.activeVideoEncoder.state === 'configured') {
          this.activeVideoEncoder.encode(videoFrame, { keyFrame: isKeyframe });
        } else {
          throw new Error('VideoEncoder closed unexpectedly during 1440p export loop');
        }
      } finally {
        videoFrame.close();
      }

      // Flow control backpressure: strictly regulate in-flight frames
      // Each 1440p frame consumes ~14.7 MB of GPU memory.
      // Capping encodeQueueSize to max 2 frames guarantees memory usage stays under 30MB,
      // preventing GPU process OOM, WebGL context loss, and encoder stalls.
      const maxQueue = width >= 2560 ? 2 : 4;
      while (
        this.activeVideoEncoder &&
        this.activeVideoEncoder.encodeQueueSize >= maxQueue &&
        this.isRecording
      ) {
        await new Promise<void>((resolve) => {
          const encoder = this.activeVideoEncoder;
          if (!encoder || encoder.encodeQueueSize < maxQueue || !this.isRecording) {
            return resolve();
          }
          let resolved = false;
          const onDone = () => {
            if (resolved) return;
            resolved = true;
            if (encoder && 'removeEventListener' in encoder) {
              encoder.removeEventListener('dequeue', onDone);
            }
            resolve();
          };
          if ('addEventListener' in encoder) {
            encoder.addEventListener('dequeue', onDone, { once: true });
          }
          setTimeout(onDone, 20);
        });
      }

      // Frame loop progress spans 0% to 94% smoothly
      const progress = Math.min(94, Math.round((f / totalFrames) * 94));
      const now = performance.now();
      if (
        progress !== lastReportedProgress &&
        (now - lastProgressTime >= 150 || progress - lastReportedProgress >= 1 || f === 0 || f === totalFrames - 1)
      ) {
        lastReportedProgress = progress;
        lastProgressTime = now;
        const currentSec = Math.round(simTime);
        const elapsed = (now - startTime) / 1000;
        const avgPerFrame = elapsed / Math.max(1, f + 1);
        const remainingFrames = totalFrames - (f + 1);
        const estimatedRemainingSec = Math.max(0, Math.round(remainingFrames * avgPerFrame));

        onProgress({
          progress,
          currentSec,
          totalSec: Math.round(durationSec),
          estimatedRemainingSec,
          isRendering: true,
          isComplete: false,
          mimeType: isWebm ? 'video/webm' : 'video/mp4',
          fileExtension: isWebm ? 'webm' : 'mp4',
          currentFrame: f + 1,
          totalFrames,
          activeFeatures: frameResult
            ? {
                bass: frameResult.bassValue ?? 0,
                mid: frameResult.midValue ?? 0,
                treble: frameResult.trebleValue ?? 0,
                beatPulse: frameResult.beatPulse ?? 0,
                energy: frameResult.energyValue ?? 0,
              }
            : undefined,
        });
      }

      // Micro-yield to macrotask queue every 10 frames so DOM & cancel controls stay responsive
      if (f % 10 === 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }

    if (!this.isRecording) {
      if (this.activeAudioEncoder) {
        try {
          this.activeAudioEncoder.close();
        } catch {}
        this.activeAudioEncoder = null;
      }
      if (this.activeVideoEncoder) {
        try {
          this.activeVideoEncoder.close();
        } catch {}
        this.activeVideoEncoder = null;
      }
      return '';
    }

    // Report finalization stage
    onProgress({
      progress: 96,
      currentSec: Math.round(durationSec),
      totalSec: Math.round(durationSec),
      estimatedRemainingSec: 0,
      isRendering: true,
      isComplete: false,
      mimeType: isWebm ? 'video/webm' : 'video/mp4',
      fileExtension: isWebm ? 'webm' : 'mp4',
      statusMessage: 'Encoding remaining audio samples...',
    });

    // Helper to safely flush an encoder without hanging forever (max 2.5s)
    const safeFlush = async (encoder: any, name: string, timeoutMs = 2500): Promise<void> => {
      if (!encoder || encoder.state !== 'configured') return;
      try {
        let timer: any = null;
        const timeoutPromise = new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            console.warn(`${name}.flush() exceeded ${timeoutMs}ms, resolving to finalize packaging.`);
            resolve();
          }, timeoutMs);
        });
        await Promise.race([
          encoder.flush().then(() => {
            if (timer) clearTimeout(timer);
          }),
          timeoutPromise,
        ]);
      } catch (err) {
        console.warn(`${name} flush error:`, err);
      }
    };

    // 7. Flush and close audio encoder if active
    if (audioPlan && this.activeAudioEncoder && this.activeAudioEncoder.state === 'configured') {
      while (audioOffset < totalAudioSamples && this.isRecording) {
        const remaining = totalAudioSamples - audioOffset;
        const framesToCopy = Math.min(audioPlan.chunkSize, remaining);
        if (framesToCopy <= 0) break;

        const planarData = new Float32Array(audioPlan.chunkSize * audioPlan.channels);
        for (let c = 0; c < audioPlan.channels; c++) {
          planarData.set(
            audioChannelData[c].subarray(audioOffset, audioOffset + framesToCopy),
            c * audioPlan.chunkSize
          );
        }

        const audioTimestampUs = Math.round((audioOffset / audioPlan.sampleRate) * 1_000_000);
        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate: audioPlan.sampleRate,
          numberOfFrames: audioPlan.chunkSize,
          numberOfChannels: audioPlan.channels,
          timestamp: audioTimestampUs,
          data: planarData,
        });

        this.activeAudioEncoder.encode(audioData);
        audioData.close();
        audioOffset += audioPlan.chunkSize;
      }

      await safeFlush(this.activeAudioEncoder, 'AudioEncoder', 2000);
      try {
        const aEnc = this.activeAudioEncoder as any;
        if (aEnc && aEnc.state !== 'closed') {
          aEnc.close();
        }
      } catch (e) {
        console.warn('AudioEncoder close warning:', e);
      }
      this.activeAudioEncoder = null;
    }

    // 8. Finalize video encoder
    onProgress({
      progress: 98,
      currentSec: Math.round(durationSec),
      totalSec: Math.round(durationSec),
      estimatedRemainingSec: 0,
      isRendering: true,
      isComplete: false,
      mimeType: isWebm ? 'video/webm' : 'video/mp4',
      fileExtension: isWebm ? 'webm' : 'mp4',
      statusMessage: 'Packaging & finalizing MP4...',
    });

    if (this.activeVideoEncoder && this.activeVideoEncoder.state === 'configured') {
      const flushTimeoutMs = width >= 2560 ? 20000 : 6000;
      await safeFlush(this.activeVideoEncoder, 'VideoEncoder', flushTimeoutMs);
      try {
        const vEnc = this.activeVideoEncoder as any;
        if (vEnc && vEnc.state !== 'closed') {
          vEnc.close();
        }
      } catch (e) {
        console.warn('VideoEncoder close warning:', e);
      }
      this.activeVideoEncoder = null;
    }

    try {
      muxer.finalize();
    } catch (finErr) {
      console.error('Muxer finalize error:', finErr);
      throw new Error(`Video muxing failed: ${finErr instanceof Error ? finErr.message : String(finErr)}`);
    }
    const { buffer } = muxer.target;
    const finalMime = isWebm ? 'video/webm' : 'video/mp4';
    const finalExt = isWebm ? 'webm' : 'mp4';
    const blob = new Blob([buffer], { type: finalMime });
    const url = URL.createObjectURL(blob);
    const sizeMb = Math.round((blob.size / (1024 * 1024)) * 100) / 100;

    onProgress({
      progress: 100,
      currentSec: Math.round(durationSec),
      totalSec: Math.round(durationSec),
      estimatedRemainingSec: 0,
      isRendering: false,
      isComplete: true,
      blobUrl: url,
      fileSizeMb: sizeMb,
      mimeType: finalMime,
      fileExtension: finalExt,
    });

    return url;
  }

  /**
   * MediaRecorder pipeline used for real-time capture and fallback environments
   */
  private async exportWithMediaRecorder(options: VideoExportOptions): Promise<string> {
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

      const hasText = !!(
        textConfig?.songTitle?.trim() ||
        textConfig?.artist?.trim() ||
        textConfig?.customText?.trim() ||
        (textConfig?.enableLyrics && textConfig?.lyrics && textConfig.lyrics.length > 0)
      );

      let streamToCapture: HTMLCanvasElement = canvas;
      let compCtx: CanvasRenderingContext2D | null = null;

      if (hasText) {
        this.compositeCanvas = document.createElement('canvas');
        this.compositeCanvas.width = width;
        this.compositeCanvas.height = height;
        compCtx = this.compositeCanvas.getContext('2d', { alpha: false });
        if (compCtx) {
          compCtx.fillStyle = '#050608';
          compCtx.fillRect(0, 0, width, height);
          try {
            compCtx.drawImage(canvas, 0, 0, width, height);
          } catch {}
        }
        streamToCapture = this.compositeCanvas;
      }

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

      const tracksToRecord: MediaStreamTrack[] = [videoTracks[0]];
      if (audioStream) {
        const audioTracks = audioStream.getAudioTracks();
        if (audioTracks.length > 0) {
          audioTracks[0].enabled = true;
          tracksToRecord.push(audioTracks[0]);
        }
      }

      const combinedStream = new MediaStream(tracksToRecord);

      let videoBitrate = 22000000;
      if (width >= 3840 || height >= 3840) {
        videoBitrate = 54000000;
      } else if (width >= 2560 || height >= 2560) {
        videoBitrate = 36000000;
      }
      if (fps === 60) {
        videoBitrate = Math.round(videoBitrate * 1.35);
      }

      const recorderOptions: MediaRecorderOptions = {
        mimeType: selectedMime,
        videoBitsPerSecond: videoBitrate,
        audioBitsPerSecond: 192000,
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

      this.mediaRecorder.start(100);

      const isOffline = options.exportMode === 'offline-deterministic' && !!options.renderOfflineFrame;

      if (isOffline && options.renderOfflineFrame) {
        const totalFrames = Math.ceil(durationSec * fps);
        const delta = 1 / fps;
        const frameMs = (1 / fps) * 1000;
        const exportStartTime = performance.now();
        let lastReportedProgress = -1;
        let lastProgressTime = 0;

        (async () => {
          for (let f = 0; f < totalFrames; f++) {
            if (!this.isRecording) break;

            const simTime = f * delta;
            const targetWallTime = exportStartTime + f * frameMs;

            const frameResult = await options.renderOfflineFrame!(simTime, delta);
            const frameBeatPulse =
              frameResult && typeof frameResult.beatPulse === 'number'
                ? frameResult.beatPulse
                : getBeatPulse
                ? getBeatPulse()
                : 0;

            if (compCtx && this.compositeCanvas) {
              compCtx.fillStyle = '#050608';
              compCtx.fillRect(0, 0, width, height);
              compCtx.drawImage(canvas, 0, 0, width, height);

              if (hasText && textConfig) {
                renderTextOverlayToCanvas(
                  compCtx,
                  width,
                  height,
                  textConfig,
                  frameBeatPulse,
                  simTime
                );
              }
            }

            if (options.onFrameRendered) {
              options.onFrameRendered(compCtx && this.compositeCanvas ? this.compositeCanvas : canvas, simTime, frameResult);
            }

            const progress = Math.min(99, Math.round((f / totalFrames) * 100));
            const now = performance.now();

            if (
              progress !== lastReportedProgress &&
              (now - lastProgressTime >= 180 || progress - lastReportedProgress >= 1 || f === 0 || f === totalFrames - 1)
            ) {
              lastReportedProgress = progress;
              lastProgressTime = now;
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
                currentFrame: f + 1,
                totalFrames,
                activeFeatures: frameResult
                  ? {
                      bass: frameResult.bassValue ?? 0,
                      mid: frameResult.midValue ?? 0,
                      treble: frameResult.trebleValue ?? 0,
                      beatPulse: frameResult.beatPulse ?? 0,
                      energy: frameResult.energyValue ?? 0,
                    }
                  : undefined,
              });
            }

            const renderEndTime = performance.now();
            const waitMs = targetWallTime - renderEndTime;

            if (waitMs > 1) {
              await new Promise((r) => setTimeout(r, waitMs));
            }

            if (f % 4 === 0) {
              await new Promise<void>((resolveYield) => {
                requestAnimationFrame(() => {
                  setTimeout(resolveYield, 0);
                });
              });
            }
          }

          if (this.isRecording) {
            this.stopRecording(onProgress, resolve, durationSec, selectedMime);
          }
        })().catch((err) => {
          this.cleanup();
          reject(err);
        });
      } else {
        const startTime = Date.now();

        const drawLoop = () => {
          if (!this.isRecording) return;
          if (compCtx && this.compositeCanvas) {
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

              if (options.onFrameRendered) {
                options.onFrameRendered(this.compositeCanvas, curTime);
              }
            } catch {}
          } else if (options.onFrameRendered) {
            const curTime = options.getCurrentTime
              ? options.getCurrentTime()
              : (Date.now() - startTime) / 1000;
            options.onFrameRendered(canvas, curTime);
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
    if (this.activeVideoEncoder) {
      try {
        this.activeVideoEncoder.close();
      } catch {}
      this.activeVideoEncoder = null;
    }
    if (this.activeAudioEncoder) {
      try {
        this.activeAudioEncoder.close();
      } catch {}
      this.activeAudioEncoder = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {}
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
    if (this.activeVideoEncoder) {
      try {
        this.activeVideoEncoder.close();
      } catch {}
      this.activeVideoEncoder = null;
    }
    if (this.activeAudioEncoder) {
      try {
        this.activeAudioEncoder.close();
      } catch {}
      this.activeAudioEncoder = null;
    }
    this.compositeCanvas = null;
  }
}
