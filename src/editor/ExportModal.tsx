import React, { useState } from 'react';
import { X, Download, Film, CheckCircle2, AlertCircle, Loader2, Code, Play } from 'lucide-react';
import { ExportConfig, Project } from '../types';
import { ExportProgress, VideoExporter } from '../export/VideoExporter';
import { generateRemotionConfig } from '../remotion/remotionConfig';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  canvas: HTMLCanvasElement | null;
  onUpdateExportConfig: (cfg: Partial<ExportConfig>) => void;
  onPlayAudioForExport: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  project,
  canvas,
  onUpdateExportConfig,
  onPlayAudioForExport,
}) => {
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exporter, setExporter] = useState<VideoExporter | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [remotionJsonCopied, setRemotionJsonCopied] = useState(false);

  if (!isOpen) return null;

  const handleStartRender = async () => {
    if (!canvas) return;

    const newExporter = new VideoExporter();
    setExporter(newExporter);
    setIsDone(false);
    setDownloadUrl(null);

    // Ensure audio starts from beginning for export sync
    onPlayAudioForExport();

    const duration = project.exportConfig.durationSec || project.audioDuration || 15;
    const fps = project.exportConfig.fps || 30;

    try {
      const url = await newExporter.exportCanvasVideo(
        canvas,
        duration,
        fps,
        (progress) => {
          setExportProgress(progress);
          if (progress.isComplete && progress.blobUrl) {
            setDownloadUrl(progress.blobUrl);
            setIsDone(true);
          }
        }
      );
      setDownloadUrl(url);
      setIsDone(true);
    } catch (err) {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none"
    >
      <div className="bg-[#0f1218] border border-[#232936] rounded-xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col text-xs">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#1f2533] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Film size={18} className="text-sky-400" />
            <h2 className="text-sm font-semibold tracking-wide text-white uppercase font-display">
              Export Video & Remotion Pipeline
            </h2>
          </div>
          <button
            onClick={() => {
              handleCancelRender();
              onClose();
            }}
            className="p-1 rounded text-neutral-400 hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Active Render In Progress */}
          {exportProgress?.isRendering && (
            <div className="space-y-4 py-3">
              <div className="flex items-center justify-between text-neutral-300 font-medium">
                <span className="flex items-center gap-2">
                  <Loader2 size={16} className="animate-spin text-sky-400" />
                  Rendering Motion Frame Stream...
                </span>
                <span className="font-mono text-white text-sm">{exportProgress.progress}%</span>
              </div>

              {/* Progress Bar */}
              <div className="w-full h-2.5 bg-[#171b25] rounded-full overflow-hidden border border-[#232a39]">
                <div
                  className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 transition-all duration-200"
                  style={{ width: `${exportProgress.progress}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-neutral-400 text-[11px] font-mono">
                <span>
                  Elapsed: {exportProgress.currentSec}s / {exportProgress.totalSec}s
                </span>
                <span>Est. Remaining: {exportProgress.estimatedRemainingSec}s</span>
              </div>

              <div className="flex justify-center pt-2">
                <button
                  onClick={handleCancelRender}
                  className="px-3 py-1.5 rounded bg-rose-950/40 border border-rose-800 text-rose-300 hover:bg-rose-900/50 cursor-pointer"
                >
                  Cancel Rendering
                </button>
              </div>
            </div>
          )}

          {/* Render Complete State with Video Preview */}
          {isDone && downloadUrl && (
            <div className="space-y-4">
              <div className="p-3 bg-emerald-950/30 border border-emerald-800/60 rounded-lg flex items-center gap-2.5 text-emerald-300">
                <CheckCircle2 size={18} />
                <span className="font-medium">Video Render Successfully Completed!</span>
              </div>

              {/* Video Preview */}
              <div className="relative rounded-lg overflow-hidden border border-[#232936] bg-black aspect-video flex items-center justify-center">
                <video
                  src={downloadUrl}
                  controls
                  autoPlay
                  loop
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex items-center justify-between text-neutral-400 text-[11px]">
                <span>
                  Format: <strong className="text-white uppercase">{project.exportConfig.format}</strong>
                </span>
                <span>
                  Size: <strong className="text-white">{exportProgress?.fileSizeMb || '~4.5'} MB</strong>
                </span>
              </div>

              <div className="flex gap-2 pt-1">
                <a
                  href={downloadUrl}
                  download={`${project.name.toLowerCase().replace(/\s+/g, '-')}.${project.exportConfig.format}`}
                  className="flex-1 py-2.5 rounded bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-95 transition cursor-pointer shadow"
                >
                  <Download size={14} />
                  <span>Download Video</span>
                </a>

                <button
                  onClick={() => {
                    setIsDone(false);
                    setExportProgress(null);
                  }}
                  className="px-4 py-2.5 rounded bg-[#171b25] border border-[#242c3d] text-neutral-300 hover:text-white cursor-pointer"
                >
                  Render Again
                </button>
              </div>
            </div>
          )}

          {/* Configuration State before rendering */}
          {!exportProgress?.isRendering && !isDone && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 bg-[#13161f] p-3.5 rounded-lg border border-[#202635]">
                <div>
                  <span className="text-neutral-500 text-[10px] block uppercase">Aspect Ratio</span>
                  <span className="text-neutral-200 font-semibold">{project.exportConfig.aspectRatio}</span>
                </div>
                <div>
                  <span className="text-neutral-500 text-[10px] block uppercase">Resolution</span>
                  <span className="text-neutral-200 font-semibold">{project.exportConfig.resolution}</span>
                </div>
                <div>
                  <span className="text-neutral-500 text-[10px] block uppercase">Target FPS</span>
                  <span className="text-neutral-200 font-semibold">{project.exportConfig.fps} Frames / Sec</span>
                </div>
                <div>
                  <span className="text-neutral-500 text-[10px] block uppercase">Duration</span>
                  <span className="text-neutral-200 font-semibold">
                    {Math.round(project.audioDuration || 30)} Seconds
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  id="btn-confirm-start-render"
                  onClick={handleStartRender}
                  className="w-full py-3 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-semibold text-xs shadow-lg hover:opacity-95 active:scale-95 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play size={14} className="fill-white" />
                  <span>Start High-Definition Video Render</span>
                </button>

                <button
                  id="btn-download-remotion-config"
                  onClick={handleDownloadRemotionConfig}
                  className="w-full py-2.5 rounded-lg bg-[#141822] border border-[#232a3a] text-neutral-300 hover:text-white hover:border-neutral-500 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Code size={14} className="text-amber-400" />
                  <span>
                    {remotionJsonCopied
                      ? 'Remotion Config Downloaded!'
                      : 'Export Remotion Composition JSON (Deterministic)'}
                  </span>
                </button>
              </div>

              <p className="text-[10px] text-neutral-500 text-center leading-relaxed">
                Renders deterministic audio-reactive frames synchronized with Web Audio frequency features.
                Exports locally in-browser with zero watermark or server limits.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
