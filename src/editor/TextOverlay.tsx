import React from 'react';
import { TextOverlayConfig } from '../types';

interface TextOverlayProps {
  config: TextOverlayConfig;
  beatPulse: number;
}

export const TextOverlay: React.FC<TextOverlayProps> = ({ config, beatPulse }) => {
  if (!config.artist && !config.songTitle && !config.customText) {
    return null;
  }

  // Positioning classes
  const getPositionClasses = () => {
    switch (config.position) {
      case 'bottom-center':
        return 'bottom-10 left-1/2 -translate-x-1/2 text-center';
      case 'top-left':
        return 'top-8 left-8 text-left';
      case 'center':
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
      case 'Plus Jakarta Sans':
      default:
        return 'font-sans-ui';
    }
  };

  // Beat animation scale
  const scale = config.animation === 'beat-pop' ? 1.0 + beatPulse * 0.08 : 1.0;
  const pulseOpacity =
    config.animation === 'fade-pulse'
      ? config.opacity * (0.8 + beatPulse * 0.2)
      : config.opacity;

  return (
    <div
      id="text-overlay-container"
      className={`absolute pointer-events-none z-10 transition-transform duration-75 select-none ${getPositionClasses()}`}
      style={{
        opacity: pulseOpacity,
        transform: config.position.includes('translate')
          ? undefined
          : `scale(${scale})`,
      }}
    >
      <div className={`space-y-1 ${getFontClass()}`}>
        {config.songTitle && (
          <h1
            className="font-bold tracking-tight text-white drop-shadow-lg"
            style={{ fontSize: `${config.size}px`, lineHeight: 1.15 }}
          >
            {config.songTitle}
          </h1>
        )}
        {config.artist && (
          <div
            className="text-neutral-300 font-medium tracking-wide drop-shadow"
            style={{ fontSize: `${Math.round(config.size * 0.55)}px` }}
          >
            {config.artist}
          </div>
        )}
        {config.customText && (
          <div
            className="text-neutral-400 uppercase tracking-widest text-[10px] font-mono drop-shadow pt-0.5"
          >
            {config.customText}
          </div>
        )}
      </div>

      {config.position === 'minimal-bottom' && config.showWatermark && (
        <div className="font-mono text-[10px] text-neutral-500 tracking-wider">
          RENDERED WITH AUDIOFLOW
        </div>
      )}
    </div>
  );
};
