import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Download,
  Film,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Code,
  Play,
  Volume2,
  Sparkles,
  Sliders,
  Check,
  Activity,
} from 'lucide-react';
import { ExportConfig, Project } from '../types';
import { ExportProgress, VideoExporter, getExportDimensions } from '../export/VideoExporter';
import { generateRemotionConfig } from '../remotion/remotionConfig';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  canvas: HTMLCanvasElement | null;
  onUpdateExportConfig: (cfg: Partial<ExportConfig>) => void;
  onPlayAudioForExport: () => Promise<void> | void;
  onStopAudioForExport: () => void;
  getExportAudioStream: () => Promise<MediaStream | null> | MediaStream | null;
  getAudioBuffer?: () => AudioBuffer | null;
  onPrepareExportResolution: (width: number, height: number, isOffline?: boolean) => void;
  onResetPreviewResolution: () => void;
  getBeatPulse?: () => number;
  onRenderOfflineFrame?: (time: number, delta: number) => Promise<any> | any;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  project,
  canvas,
  onUpdateExportConfig,
  onPlayAudioForExport,
  onStopAudioForExport,
  getExportAudioStream,
  getAudioBuffer,
  onPrepareExportResolution,
  onResetPreviewResolution,
  getBeatPulse,
  onRenderOfflineFrame,
}) => {
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exporter, setExporter] = useState<VideoExporter | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [remotionJsonCopied, setRemotionJsonCopied] = useState(false);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Dispatch modal-active event so real-time preview animation loop is suspended
  useEffect(() => {
    if (isOpen) {
      window.dispatchEvent(
        new CustomEvent('audioflow:modal-active', { detail: { open: true } })
      );
    } else {
      window.dispatchEvent(
        new CustomEvent('audioflow:modal-active', { detail: { open: false } })
      );
    }
    return () => {
      window.dispatchEvent(
        new CustomEvent('audioflow:modal-active', { detail: { open: false } })
      );
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const currentDuration = project.exportConfig.durationSec || Math.round(project.audioDuration || 30);
  const { width, height } = getExportDimensions(
    project.exportConfig.aspectRatio,
    project.exportConfig.resolution
  );

  const handleStartRender = async () => {
    if (!canvas) return;

    const newExporter = new VideoExporter();
    setExporter(newExporter);
    setIsDone(false);
    setDownloadUrl(null);

    const isHighRes = project.exportConfig.resolution === '1440p' || project.exportConfig.resolution === '4K' || width >= 2560 || height >= 2560;
    const effectiveExportMode = (isHighRes || project.exportConfig.exportMode === 'offline-deterministic')
      ? 'offline-deterministic'
      : (project.exportConfig.exportMode || 'realtime');
    const isOffline = effectiveExportMode === 'offline-deterministic';
    const canUseWebCodecs =
      typeof window !== 'undefined' &&
      typeof (window as any).VideoEncoder !== 'undefined' &&
      isOffline;

    // 1. Lock the WebGL renderer buffer to exact target resolution (1080p / 1440p / 4K)
    onPrepareExportResolution(width, height, isOffline);

    // 2. Start audio playback ONLY if real-time recording is needed
    if (!canUseWebCodecs) {
      await onPlayAudioForExport();
    }

    // 3. Obtain the audio stream track safely from Web Audio API
    let audioStream: MediaStream | null = null;
    try {
      audioStream = await getExportAudioStream();
    } catch (err) {
      console.warn('Could not acquire export audio stream:', err);
    }

    const audioBuffer = getAudioBuffer ? getAudioBuffer() : null;
    const duration = currentDuration;
    const fps = project.exportConfig.fps || 30;

    try {
      const url = await newExporter.exportCanvasVideo({
        canvas,
        durationSec: duration,
        fps,
        width,
        height,
        format: project.exportConfig.format,
        exportMode: effectiveExportMode,
        audioStream,
        audioBuffer,
        textConfig: project.textConfig,
        getBeatPulse,
        renderOfflineFrame: onRenderOfflineFrame,
        onFrameRendered: (renderedSource) => {
          const previewCanvas = previewCanvasRef.current;
          if (previewCanvas) {
            const ctx = previewCanvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(renderedSource as any, 0, 0, previewCanvas.width, previewCanvas.height);
            }
          }
        },
        onProgress: (progress) => {
          setExportProgress(progress);
          if (progress.isComplete && progress.blobUrl) {
            setDownloadUrl(progress.blobUrl);
            setIsDone(true);
            onStopAudioForExport();
            onResetPreviewResolution();
          }
        },
      });

      setDownloadUrl(url);
      setIsDone(true);
      onStopAudioForExport();
      onResetPreviewResolution();
    } catch (err) {
      onStopAudioForExport();
      onResetPreviewResolution();
      setExportProgress({
        progress: 0,
        currentSec: 0,
        totalSec: duration,
        estimatedRemainingSec: 0,
        isRendering: false,
        isComplete: false,
        error: String(err),
      });
    }
  };

  const handleCancelRender = () => {
    if (exporter) {
      exporter.cancel();
      setExportProgress(null);
    }
    onStopAudioForExport();
    onResetPreviewResolution();
  };

  const handleClose = () => {
    handleCancelRender();
    onClose();
  };

  const handleDownloadRemotionConfig = () => {
    const config = generateRemotionConfig(project);
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, '-')}-remotion.json`;
    a.click();
    URL.revokeObjectURL(url);
    setRemotionJsonCopied(true);
    setTimeout(() => setRemotionJsonCopied(false), 3000);
  };

  return (
    <div
      id="modal-export-pipeline"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 select-none overflow-y-auto"
    >
      <div className="bg-[#0e1117] border border-[#232938] rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col text-xs my-auto">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#1c222e] flex items-center justify-between bg-[#121620]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <Film size={16} />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-wide text-white font-display">
                Render & Export Visualizer
              </h2>
              <p className="text-[10px] text-neutral-400">
                Native HD buffer with synchronized stereo studio audio
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Active Render In Progress */}
          {exportProgress?.isRendering && (
            <div className="space-y-4 py-4">
              <div className="flex items-center justify-between text-neutral-300 font-medium">
                <span className="flex items-center gap-2 text-white">
                  <Loader2 size={16} className="animate-spin text-sky-400" />
                  {exportProgress.statusMessage ||
                    (exportProgress.progress >= 95
                      ? `Finalizing ${width}×${height} video & audio sync...`
                      : `Recording Visualizer at ${width}×${height} (${project.exportConfig.fps} FPS)...`)}
                </span>
                <span className="font-mono text-sky-400 text-sm font-semibold">
                  {exportProgress.progress}%
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-3 bg-[#151922] rounded-full overflow-hidden border border-[#242b3b] p-0.5">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 via-indigo-500 to-purple-500 rounded-full transition-all duration-200"
                  style={{ width: `${exportProgress.progress}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-neutral-400 text-[11px] font-mono">
                <span>
                  Elapsed: <strong className="text-white">{exportProgress.currentSec}s</strong> / {exportProgress.totalSec}s
                </span>
                <span>
                  Est. Remaining: <strong className="text-white">{exportProgress.estimatedRemainingSec}s</strong>
                </span>
              </div>

              {/* Live Render Monitor Viewport */}
              <div className="relative rounded-xl overflow-hidden bg-black/95 border border-[#242b3b] shadow-2xl">
                <div className="aspect-video w-full flex items-center justify-center relative bg-[#050608]">
                  <canvas
                    ref={previewCanvasRef}
                    width={480}
                    height={270}
                    className="w-full h-full object-contain block"
                  />
                  {/* Live Recording HUD Badge */}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/80 border border-red-500/40 text-[10px] font-mono font-semibold text-red-400 backdrop-blur-md">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse inline-block" />
                    <span>RECORDER ACTIVE</span>
                  </div>
                  {/* Frame Counter HUD */}
                  <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/80 border border-white/10 text-[10px] font-mono text-neutral-300 backdrop-blur-md">
                    FRAME {exportProgress.currentFrame || Math.round((exportProgress.currentSec || 0) * (project.exportConfig.fps || 30))} / {exportProgress.totalFrames || Math.round((exportProgress.totalSec || 32) * (project.exportConfig.fps || 30))}
                  </div>
                  {/* Timestamp HUD */}
                  <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-black/80 text-[10px] font-mono text-neutral-400">
                    {Math.floor(exportProgress.currentSec / 60).toString().padStart(2, '0')}:{(exportProgress.currentSec % 60).toString().padStart(2, '0')} / {Math.floor(exportProgress.totalSec / 60).toString().padStart(2, '0')}:{(exportProgress.totalSec % 60).toString().padStart(2, '0')}
                  </div>
                </div>

                {/* Live Audio Reactivity VU Meters */}
                <div className="p-3 bg-[#0d1017] border-t border-[#1e232d] space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                    <span className="flex items-center gap-1.5 text-neutral-300">
                      <Activity size={12} className="text-sky-400" />
                      <span>Audio Reactivity Telemetry</span>
                    </span>
                    <span className="text-cyan-400 font-semibold">
                      Beat Pulse: {Math.round((exportProgress.activeFeatures?.beatPulse ?? (getBeatPulse ? getBeatPulse() : 0)) * 100)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {/* Bass */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] font-mono text-neutral-400">
                        <span>BASS</span>
                        <span className="text-sky-300">
                          {Math.round((exportProgress.activeFeatures?.bass ?? 0) * 100)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-400 rounded-full transition-all duration-75"
                          style={{ width: `${Math.min(100, Math.round((exportProgress.activeFeatures?.bass ?? 0) * 100))}%` }}
                        />
                      </div>
                    </div>
                    {/* Mid */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] font-mono text-neutral-400">
                        <span>MID</span>
                        <span className="text-indigo-300">
                          {Math.round((exportProgress.activeFeatures?.mid ?? 0) * 100)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-400 rounded-full transition-all duration-75"
                          style={{ width: `${Math.min(100, Math.round((exportProgress.activeFeatures?.mid ?? 0) * 100))}%` }}
                        />
                      </div>
                    </div>
                    {/* Treble */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] font-mono text-neutral-400">
                        <span>TREBLE</span>
                        <span className="text-purple-300">
                          {Math.round((exportProgress.activeFeatures?.treble ?? 0) * 100)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-purple-400 rounded-full transition-all duration-75"
                          style={{ width: `${Math.min(100, Math.round((exportProgress.activeFeatures?.treble ?? 0) * 100))}%` }}
                        />
                      </div>
                    </div>
                    {/* Energy */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[9px] font-mono text-neutral-400">
                        <span>ENERGY</span>
                        <span className="text-emerald-300">
                          {Math.round((exportProgress.activeFeatures?.energy ?? 0) * 100)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-400 rounded-full transition-all duration-75"
                          style={{ width: `${Math.min(100, Math.round((exportProgress.activeFeatures?.energy ?? 0) * 100))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Status Indicators */}
              <div className="grid grid-cols-2 gap-2 text-[10px] pt-1">
                <div className="p-2 rounded bg-sky-950/30 border border-sky-800/40 text-sky-300 flex items-center gap-1.5">
                  <Volume2 size={13} className="text-sky-400" />
                  <span>Audio Track: Active (48kHz Stereo)</span>
                </div>
                <div className="p-2 rounded bg-emerald-950/30 border border-emerald-800/40 text-emerald-300 flex items-center gap-1.5">
                  <Sparkles size={13} className="text-emerald-400" />
                  <span>Buffer: {width}×{height} (Sharp)</span>
                </div>
              </div>

              <div className="flex justify-center pt-3">
                <button
                  onClick={handleCancelRender}
                  className="px-4 py-2 rounded-lg bg-rose-950/40 border border-rose-800/80 text-rose-300 hover:bg-rose-900/60 transition cursor-pointer font-medium"
                >
                  Cancel Rendering
                </button>
              </div>
            </div>
          )}

          {/* Render Error */}
          {exportProgress?.error && !exportProgress.isRendering && (
            <div className="p-4 bg-rose-950/30 border border-rose-800/60 rounded-xl space-y-2 text-rose-300">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle size={16} />
                <span>Export Encountered An Issue</span>
              </div>
              <p className="text-[11px] text-rose-400">{exportProgress.error}</p>
              <button
                onClick={() => setExportProgress(null)}
                className="mt-2 px-3 py-1.5 rounded bg-rose-900/60 text-white font-medium hover:bg-rose-800 transition"
              >
                Dismiss & Retry
              </button>
            </div>
          )}

          {/* Render Complete State with Video Preview & Download */}
          {isDone && downloadUrl && (
            <div className="space-y-4">
              <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-xl flex items-center justify-between text-emerald-300">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 size={18} className="text-emerald-400" />
                  <span className="font-semibold text-white">
                    Video Render Complete with Synced Audio!
                  </span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-900/50 border border-emerald-700 text-emerald-200">
                  {width}×{height} • {exportProgress?.fileExtension?.toUpperCase() || 'VIDEO'}
                </span>
              </div>

              {/* Video Preview Player with Audio */}
              <div className="relative rounded-xl overflow-hidden border border-[#252c3c] bg-black aspect-video flex items-center justify-center shadow-inner">
                <video
                  src={downloadUrl}
                  controls
                  preload="metadata"
                  loop
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex items-center justify-between text-neutral-400 text-[11px] bg-[#12151e] p-2.5 rounded-lg border border-[#1e2330]">
                <div className="flex items-center gap-3">
                  <span>
                    Format: <strong className="text-white uppercase">{exportProgress?.fileExtension || project.exportConfig.format}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Audio: <strong className="text-emerald-400">Stereo 320 kbps</strong>
                  </span>
                </div>
                <span>
                  Size: <strong className="text-white">{exportProgress?.fileSizeMb || '~4.5'} MB</strong>
                </span>
              </div>

              <div className="flex gap-2 pt-1">
                <a
                  href={downloadUrl}
                  download={`${project.name.toLowerCase().replace(/\s+/g, '-')}.${exportProgress?.fileExtension || project.exportConfig.format}`}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-95 transition cursor-pointer shadow-lg"
                >
                  <Download size={15} />
                  <span>Download High-Definition Video ({exportProgress?.fileExtension?.toUpperCase()})</span>
                </a>

                <button
                  onClick={() => {
                    setIsDone(false);
                    setExportProgress(null);
                  }}
                  className="px-4 py-3 rounded-xl bg-[#171b25] border border-[#242c3d] text-neutral-300 hover:text-white transition cursor-pointer font-medium"
                >
                  Render Again
                </button>
              </div>
            </div>
          )}

          {/* Configuration State before rendering */}
          {!exportProgress?.isRendering && !isDone && (
            <div className="space-y-4">
              {/* Audio & Quality Assurance Badges */}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-[#121622] border border-sky-900/40 flex items-center gap-2 text-sky-200">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <div>
                    <span className="font-semibold block text-[11px]">Audio Included</span>
                    <span className="text-[10px] text-neutral-400">Stereo 320 kbps Synced</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#121622] border border-indigo-900/40 flex items-center gap-2 text-indigo-200">
                  <div className="w-2 h-2 rounded-full bg-sky-400" />
                  <div>
                    <span className="font-semibold block text-[11px]">Native Buffer</span>
                    <span className="text-[10px] text-neutral-400">{width} × {height} px (Sharp)</span>
                  </div>
                </div>
              </div>

              {/* Export Pipeline Mode (Offline Deterministic vs Realtime) */}
              <div>
                <label className="text-neutral-300 font-medium block mb-1.5 flex items-center justify-between">
                  <span>Rendering Pipeline</span>
                  <span className="text-sky-400 font-mono text-[10px] font-semibold">
                    {project.exportConfig.exportMode === 'offline-deterministic'
                      ? 'Deterministic Frame-by-Frame'
                      : 'Real-time Playback Stream'}
                  </span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {/* <button
                    type="button"
                    onClick={() => onUpdateExportConfig({ exportMode: 'offline-deterministic' })}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                      project.exportConfig.exportMode === 'offline-deterministic'
                        ? 'bg-sky-950/70 border-sky-400 text-sky-200 shadow-[0_0_15px_rgba(56,189,248,0.25)]'
                        : 'bg-[#151922] border-[#222838] text-neutral-400 hover:border-neutral-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Sparkles size={13} className="text-sky-400" />
                        Offline Deterministic
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30 font-semibold uppercase">
                        Studio 4K
                      </span>
                    </div>
                    <span className="text-[10px] text-neutral-400 leading-tight">
                      Exact delta rendering; bypasses GPU real-time load for zero dropped frames.
                    </span>
                  </button> */}

                  <button
                    type="button"
                    onClick={() => onUpdateExportConfig({ exportMode: 'realtime' })}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${
                      project.exportConfig.exportMode !== 'offline-deterministic'
                        ? 'bg-sky-950/70 border-sky-400 text-sky-200 shadow-[0_0_15px_rgba(56,189,248,0.25)]'
                        : 'bg-[#151922] border-[#222838] text-neutral-400 hover:border-neutral-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Play size={13} className="text-emerald-400" />
                        Real-Time Playback
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 uppercase font-semibold">
                        Standard
                      </span>
                    </div>
                    <span className="text-[10px] text-neutral-400 leading-tight">
                      Captures canvas directly in sync with live audio playback.
                    </span>
                  </button>
                </div>
              </div>

              {/* Aspect Ratio */}
              <div>
                <label className="text-neutral-300 font-medium block mb-1.5 flex items-center justify-between">
                  <span>Aspect Ratio</span>
                  <span className="text-neutral-500 font-mono text-[10px]">
                    {project.exportConfig.aspectRatio === '16:9'
                      ? 'Landscape (YouTube, Desktop)'
                      : project.exportConfig.aspectRatio === '9:16'
                      ? 'Vertical (TikTok, Reels, Shorts)'
                      : 'Square (Instagram Post)'}
                  </span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['16:9', '9:16', '1:1'] as const).map((ar) => (
                    <button
                      key={ar}
                      onClick={() => onUpdateExportConfig({ aspectRatio: ar })}
                      className={`py-2 rounded-lg border text-center font-medium transition cursor-pointer flex flex-col items-center justify-center ${
                        project.exportConfig.aspectRatio === ar
                          ? 'bg-sky-950/70 border-sky-400 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                          : 'bg-[#151922] border-[#222838] text-neutral-400 hover:border-neutral-600'
                      }`}
                    >
                      <span className="text-xs font-semibold">{ar}</span>
                      <span className="text-[9px] text-neutral-500">
                        {ar === '16:9' ? 'Landscape' : ar === '9:16' ? 'Vertical' : 'Square'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Resolution Selection with exact pixel badges */}
              <div>
                <label className="text-neutral-300 font-medium block mb-1.5 flex items-center justify-between">
                  <span>Resolution Output</span>
                  <span className="text-sky-400 font-mono text-[10px] font-semibold">
                    Native Buffer: {width}×{height}
                  </span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['1080p', '1440p', '4K'] as const).map((res) => (
                    <button
                      key={res}
                      onClick={() => {
                        const isHighRes = res === '1440p' || res === '4K';
                        onUpdateExportConfig({
                          resolution: res,
                          ...(isHighRes ? { exportMode: 'offline-deterministic' } : {}),
                        });
                      }}
                      className={`py-2 px-2 rounded-lg border text-center transition cursor-pointer flex flex-col items-center ${
                        project.exportConfig.resolution === res
                          ? 'bg-sky-950/70 border-sky-400 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                          : 'bg-[#151922] border-[#222838] text-neutral-400 hover:border-neutral-600'
                      }`}
                    >
                      <span className="text-xs font-semibold">{res}</span>
                      <span className="text-[9px] font-mono text-neutral-400">
                        {res === '1080p' ? 'Full HD' : res === '1440p' ? '2K QHD' : '4K UHD'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Frame Rate & Container Format */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-neutral-400 block mb-1">Frame Rate</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([30, 60] as const).map((fps) => (
                      <button
                        key={fps}
                        onClick={() => onUpdateExportConfig({ fps })}
                        className={`py-1.5 rounded-lg border text-center font-medium transition cursor-pointer ${
                          project.exportConfig.fps === fps
                            ? 'bg-sky-950/60 border-sky-400 text-sky-200'
                            : 'bg-[#151922] border-[#222838] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-neutral-400 block mb-1">Container</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['mp4', 'webm'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        onClick={() => onUpdateExportConfig({ format: fmt })}
                        className={`py-1.5 rounded-lg border text-center font-medium uppercase transition cursor-pointer ${
                          project.exportConfig.format === fmt
                            ? 'bg-sky-950/60 border-sky-400 text-sky-200'
                            : 'bg-[#151922] border-[#222838] text-neutral-400 hover:border-neutral-600'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Duration Slider */}
              <div>
                <div className="flex justify-between text-neutral-400 mb-1">
                  <span>Export Duration</span>
                  <span className="font-mono text-white font-semibold">
                    {currentDuration}s {currentDuration === Math.round(project.audioDuration || 30) ? '(Full Track)' : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={Math.max(15, Math.round(project.audioDuration || 60))}
                  step={1}
                  value={currentDuration}
                  onChange={(e) => onUpdateExportConfig({ durationSec: Number(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-neutral-500 font-mono mt-0.5">
                  <span>5s Teaser</span>
                  <button
                    onClick={() =>
                      onUpdateExportConfig({
                        durationSec: Math.round(project.audioDuration || 30),
                      })
                    }
                    className="text-sky-400 hover:underline cursor-pointer"
                  >
                    Set Full Track ({Math.round(project.audioDuration || 30)}s)
                  </button>
                </div>
              </div>

              {/* Text Overlay Info */}
              {project.textConfig.songTitle || project.textConfig.artist ? (
                <div className="p-2.5 rounded-lg bg-[#141824] border border-[#21293a] flex items-center justify-between text-neutral-300">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-semibold text-sky-400">Typography:</span>
                    <span className="text-white font-medium truncate max-w-[280px]">
                      {project.textConfig.songTitle} {project.textConfig.artist ? `— ${project.textConfig.artist}` : ''}
                    </span>
                  </div>
                  <span className="text-[10px] text-neutral-400 font-mono">
                    {project.textConfig.font}
                  </span>
                </div>
              ) : null}

              {/* Start Render Button */}
              <div className="space-y-2 pt-1">
                <button
                  id="btn-confirm-start-render"
                  onClick={handleStartRender}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-600 text-white font-semibold text-xs shadow-lg hover:opacity-95 active:scale-95 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play size={14} className="fill-white" />
                  <span>Start High-Definition Video Render ({width}×{height} • With Audio)</span>
                </button>

                {/* <button
                  id="btn-download-remotion-config"
                  onClick={handleDownloadRemotionConfig}
                  className="w-full py-2.5 rounded-xl bg-[#141822] border border-[#232a3a] text-neutral-300 hover:text-white hover:border-neutral-500 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Code size={14} className="text-amber-400" />
                  <span>
                    {remotionJsonCopied
                      ? 'Remotion Config Downloaded!'
                      : 'Export Remotion Composition JSON (Deterministic)'}
                  </span>
                </button> */}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
