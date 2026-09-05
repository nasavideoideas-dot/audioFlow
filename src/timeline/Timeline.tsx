import React, { useRef, useEffect, useState } from 'react';
import { Play, Pause, Repeat, Bookmark, Plus, Mic, MicOff, Upload } from 'lucide-react';
import { TimelineMarker } from '../types';

interface TimelineProps {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  isLooping: boolean;
  isMicActive?: boolean;
  waveformData: Float32Array | null;
  markers: TimelineMarker[];
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onToggleLoop: () => void;
  onToggleMic?: () => void;
  onUploadAudio?: () => void;
  onAddMarker: (timeSec: number) => void;
  onSelectMarker: (timeSec: number) => void;
}

export const Timeline: React.FC<TimelineProps> = ({
  currentTime,
  duration,
  isPlaying,
  isLooping,
  isMicActive = false,
  waveformData,
  markers,
  onTogglePlay,
  onSeek,
  onToggleLoop,
  onToggleMic,
  onUploadAudio,
  onAddMarker,
  onSelectMarker,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);

  // Draw waveform overview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const progress = duration > 0 ? currentTime / duration : 0;
    const progressX = progress * width;

    // Draw baseline
    ctx.fillStyle = '#181b22';
    ctx.fillRect(0, height / 2 - 0.5, width, 1);

    if (waveformData && waveformData.length > 0) {
      const step = waveformData.length / width;
      const midY = height / 2;

      for (let x = 0; x < width; x++) {
        const dataIdx = Math.floor(x * step);
        const amp = Math.min(1.0, waveformData[dataIdx] || 0.1);
        const barH = Math.max(2, amp * (height * 0.82));

        // Color based on whether it is past the playhead
        if (x <= progressX) {
          ctx.fillStyle = '#e2e8f0';
        } else {
          ctx.fillStyle = '#334155';
        }
        ctx.fillRect(x, midY - barH / 2, 1, barH);
      }
    } else {
      // Procedural fallback waveform aesthetic
      const midY = height / 2;
      for (let x = 0; x < width; x++) {
        const amp = 0.15 + Math.sin(x * 0.08) * 0.1 + Math.cos(x * 0.03) * 0.12;
        const barH = amp * height * 0.8;
        ctx.fillStyle = x <= progressX ? '#cbd5e1' : '#334155';
        ctx.fillRect(x, midY - barH / 2, 1, barH);
      }
    }

    // Playhead line
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(progressX - 1, 0, 2, height);
  }, [currentTime, duration, waveformData]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsScrubbing(true);
    handleSeek(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    handleSeek(e);
  };

  const handlePointerUp = () => {
    setIsScrubbing(false);
  };

  const handleSeek = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!containerRef.current || duration <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const ratio = clickX / rect.width;
    onSeek(ratio * duration);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <footer
      id="timeline-footer"
      className="h-20 bg-[#0d0f14] border-t border-[#1e232d] px-6 flex items-center gap-6 z-20 select-none"
    >
      {/* Play/Pause, Loop & Live Microphone Voice Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          id="btn-timeline-play-toggle"
          onClick={onTogglePlay}
          className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center hover:bg-neutral-200 transition-transform active:scale-95 shadow-md cursor-pointer"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause size={18} className="fill-black" /> : <Play size={18} className="fill-black ml-0.5" />}
        </button>

        <button
          id="btn-timeline-loop-toggle"
          onClick={onToggleLoop}
          className={`p-2 rounded-lg transition-colors cursor-pointer ${
            isLooping ? 'text-sky-400 bg-sky-950/40' : 'text-neutral-500 hover:text-neutral-300'
          }`}
          title={isLooping ? 'Loop Enabled' : 'Loop Disabled'}
        >
          <Repeat size={16} />
        </button>

        {/* Live Microphone Voice Input Button */}
        {onToggleMic && (
          <button
            id="btn-timeline-mic-toggle"
            onClick={onToggleMic}
            className={`px-3 py-2 rounded-xl border flex items-center gap-1.5 text-xs font-medium transition-all cursor-pointer ${
              isMicActive
                ? 'bg-rose-500/20 border-rose-500 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.35)] animate-pulse'
                : 'bg-[#161a22] border-[#232936] text-neutral-400 hover:text-white hover:border-neutral-500'
            }`}
            title={isMicActive ? 'Microphone Active (Click to Stop)' : 'Animate Voice with Live Microphone (Click to Start)'}
          >
            {isMicActive ? (
              <>
                <Mic size={15} className="text-rose-400" />
                <span className="font-mono text-[11px] font-bold text-rose-300 tracking-wider">
                  LIVE MIC
                </span>
                <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
              </>
            ) : (
              <>
                <Mic size={15} />
                <span className="hidden sm:inline text-[11px]">Voice / Mic</span>
              </>
            )}
          </button>
        )}

        {/* Upload Audio File Button */}
        {onUploadAudio && (
          <button
            id="btn-timeline-upload-audio"
            onClick={onUploadAudio}
            className="px-2.5 py-2 rounded-xl border border-[#232936] bg-[#161a22] text-neutral-300 hover:text-white hover:border-sky-500/70 hover:bg-[#1e2430] flex items-center gap-1.5 text-xs font-medium transition-all cursor-pointer shadow-sm active:scale-95"
            title="Upload custom audio file (MP3, WAV, FLAC, AAC, OGG)"
          >
            <Upload size={14} className="text-sky-400" />
            <span className="hidden lg:inline text-[11px]">Upload Audio</span>
          </button>
        )}
      </div>

      {/* Time Display */}
      <div className="font-mono text-xs text-neutral-400 min-w-[80px] tabular-nums">
        <span className="text-white font-medium">{formatTime(currentTime)}</span>
        <span className="text-neutral-600 mx-1">/</span>
        <span>{formatTime(duration)}</span>
      </div>

      {/* Waveform & Scrub Area */}
      <div
        ref={containerRef}
        id="timeline-track-container"
        className="relative flex-1 h-12 bg-[#12151c] rounded-md border border-[#1f2430] cursor-pointer overflow-hidden group py-1"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <canvas
          ref={canvasRef}
          width={800}
          height={40}
          className="w-full h-full block"
        />

        {/* Section Markers */}
        <div className="absolute inset-0 pointer-events-none">
          {markers.map((marker) => {
            const markerPct = duration > 0 ? (marker.time / duration) * 100 : 0;
            return (
              <div
                key={marker.id}
                className="absolute top-0 bottom-0 pointer-events-auto group/marker"
                style={{ left: `${markerPct}%` }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectMarker(marker.time);
                }}
                title={`${marker.label} (${formatTime(marker.time)})`}
              >
                <div
                  className="w-0.5 h-full opacity-60 group-hover/marker:opacity-100"
                  style={{ backgroundColor: marker.color }}
                />
                <span
                  className="absolute -top-1 -translate-x-1/2 text-[9px] font-mono px-1 py-0.5 rounded bg-[#161a23] border border-neutral-700 text-neutral-300 opacity-0 group-hover/marker:opacity-100 transition-opacity whitespace-nowrap shadow"
                  style={{ borderColor: marker.color }}
                >
                  {marker.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Marker Quick Actions */}
      <div className="flex items-center gap-2">
        <button
          id="btn-add-marker"
          onClick={() => onAddMarker(currentTime)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#161a22] border border-[#232936] text-xs text-neutral-300 hover:text-white hover:border-neutral-500 transition-colors cursor-pointer"
          title="Add Section Marker at Current Time"
        >
          <Bookmark size={13} className="text-amber-400" />
          <span className="hidden sm:inline">Add Marker</span>
          <Plus size={12} />
        </button>
      </div>
    </footer>
  );
};
