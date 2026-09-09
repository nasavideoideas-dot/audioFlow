import React from 'react';
import { TextOverlayConfig, LyricCard } from '../types';

interface TextOverlayProps {
  config: TextOverlayConfig;
  beatPulse: number;
  currentTime?: number;
}

export const TextOverlay: React.FC<TextOverlayProps> = React.memo(({ config, beatPulse, currentTime = 0 }) => {
  const hasMetadata = !!(config.artist || config.songTitle || config.customText);
  const hasLyrics = !!(config.enableLyrics && config.lyrics && config.lyrics.length > 0);

  if (!hasMetadata && !hasLyrics) {
    return null;
  }

  // Positioning classes
  const getPositionClasses = () => {
    switch (config.position) {
      case 'bottom-center':
        return 'bottom-10 left-1/2 -translate-x-1/2 text-center';
      case 'top-left':
        return 'top-8 left-8 text-left';
      case 'top-center':
        return 'top-8 left-1/2 -translate-x-1/2 text-center';
      case 'center':
      case 'kinetic-3d':
        return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center';
      case 'minimal-bottom':
        return 'bottom-6 left-8 right-8 flex items-center justify-between';
      case 'bottom-left':
      default:
        return 'bottom-10 left-10 text-left';
    }
  };

  // Font class
  const getFontClass = () => {
    switch (config.font) {
      case 'Space Grotesk':
        return 'font-display';
      case 'Cinzel':
        return 'font-serif-cinzel';
      case 'monospace':
        return 'font-mono';
      case 'Syne':
      case 'Cabinet Grotesk':
      case 'Plus Jakarta Sans':
      default:
        return 'font-sans-ui';
    }
  };

  // Beat animation scale & 3D perspective rotation
  let scale = config.animation === 'beat-pop' ? 1.0 + beatPulse * 0.08 : 1.0;
  if (config.animation === '3d-floating-cards') {
    scale = 1.0 + Math.sin(currentTime * 2) * 0.03 + beatPulse * 0.05;
  }

  const pulseOpacity =
    config.animation === 'fade-pulse'
      ? config.opacity * (0.8 + beatPulse * 0.2)
      : config.opacity;

  // Active synchronized lyric card
  const activeLyric: LyricCard | undefined = hasLyrics
    ? config.lyrics?.find((l) => currentTime >= l.time && currentTime < l.time + l.duration)
    : undefined;

  // 3D perspective rotation calculations
  const depth = (config.depthPerspective ?? 35) / 100;
  const rotY = config.position === 'kinetic-3d' || config.animation === '3d-floating-cards'
    ? Math.sin(currentTime * 1.5) * 14 * depth
    : 0;
  const rotX = config.position === 'kinetic-3d' || config.animation === '3d-floating-cards'
    ? Math.cos(currentTime * 1.2) * 8 * depth
    : 0;

  const watermarkPosClass = () => {
    switch (config.watermarkPosition) {
      case 'top-right':
        return 'top-6 right-6';
      case 'top-left':
        return 'top-6 left-6';
      case 'bottom-left':
        return 'bottom-6 left-6';
      case 'bottom-right':
      default:
        return 'bottom-6 right-6';
    }
  };

  return (
    <>
      {/* Primary 3D Track Title & Artist Overlay */}
      {hasMetadata && (
        <div
          id="text-overlay-container"
          className={`absolute pointer-events-none z-10 select-none ${getPositionClasses()}`}
          style={{
            opacity: pulseOpacity,
            perspective: '1000px',
            transform: `scale(${scale}) rotateY(${rotY}deg) rotateX(${rotX}deg)`,
            transition: 'transform 0.08s ease-out',
          }}
        >
          <div
            className={`space-y-1.5 ${getFontClass()} ${
              config.animation === 'neon-glow'
                ? 'drop-shadow-[0_0_20px_rgba(99,102,241,0.85)]'
                : 'drop-shadow-2xl'
            }`}
          >
            {config.songTitle && (
              <h1
                id="text-overlay-title"
                className="font-bold tracking-tight text-white transition-all"
                style={{
                  fontSize: `${config.size}px`,
                  lineHeight: 1.15,
                  textShadow: config.animation === 'neon-glow'
                    ? '0 0 25px rgba(129, 140, 248, 0.9), 0 0 50px rgba(99, 102, 241, 0.5)'
                    : '0 4px 18px rgba(0, 0, 0, 0.85)',
                }}
              >
                {config.songTitle}
              </h1>
            )}
            {config.artist && (
              <div
                id="text-overlay-artist"
                className="text-neutral-200 font-medium tracking-wide"
                style={{ fontSize: `${Math.round(config.size * 0.55)}px` }}
              >
                {config.artist}
              </div>
            )}
            {config.customText && (
              <div
                id="text-overlay-custom"
                className="text-neutral-400 uppercase tracking-widest text-[11px] font-mono pt-0.5"
              >
                {config.customText}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Synchronized 3D Lyric Cards reacting to Beat Drops */}
      {activeLyric && (
        <div
          id="lyric-card-overlay"
          className="absolute pointer-events-none z-20 bottom-14 left-1/2 -translate-x-1/2 select-none"
          style={{
            perspective: '800px',
            transform: `translate(-50%, 0) scale(${1.0 + beatPulse * 0.05}) rotateX(${beatPulse * -3}deg)`,
            transition: 'transform 0.08s cubic-bezier(0.2, 0.8, 0.2, 1)',
          }}
        >
          <div
            className={`px-7 py-3.5 rounded-2xl backdrop-blur-xl border transition-all duration-150 text-center max-w-xl ${
              beatPulse > 0.6
                ? 'bg-neutral-950/80 border-indigo-500/80 shadow-[0_0_35px_rgba(99,102,241,0.45)]'
                : 'bg-neutral-950/65 border-white/10 shadow-2xl'
            }`}
          >
            <div
              className="text-lg md:text-xl font-bold tracking-tight text-white drop-shadow"
              style={{
                color: config.lyricHighlightColor || '#ffffff',
                textShadow: beatPulse > 0.6 ? '0 0 15px rgba(255,255,255,0.7)' : 'none',
              }}
            >
              {activeLyric.text}
            </div>
            {activeLyric.secondaryText && (
              <div className="text-xs md:text-sm text-neutral-300/85 font-medium mt-0.5">
                {activeLyric.secondaryText}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Independent Watermark Overlay */}
      {config.showWatermark && (
        <div
          id="text-overlay-watermark"
          className={`absolute pointer-events-none z-10 font-mono text-[10px] text-neutral-400/70 tracking-widest uppercase select-none ${watermarkPosClass()}`}
        >
          {config.watermarkText || 'RENDERED WITH AUDIOFLOW'}
        </div>
      )}
    </>
  );
});

