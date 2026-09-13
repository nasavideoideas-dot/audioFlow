import React, { useState, useRef } from 'react';
import { Upload, Music, ArrowRight, Sparkles, Disc, Play, AlertCircle } from 'lucide-react';
import { WorldId } from '../types';
import { VISUAL_WORLDS } from '../scenes/sceneRegistry';
import { DEMO_TRACKS } from '../audio/demoTracks';
import { validateAudioFile } from '../utils/audioValidator';
import { Link } from '../site/router';

interface LandingViewProps {
  onAudioFileSelected: (file: File) => void;
  onDemoTrackSelected: (demoId: string) => void;
  onSelectWorldAndEnter: (worldId: WorldId) => void;
  onEnterEditorDirectly: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onAudioFileSelected,
  onDemoTrackSelected,
  onSelectWorldAndEnter,
  onEnterEditorDirectly,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedWorld, setSelectedWorld] = useState<WorldId>('orbital');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const processSelectedFile = async (file: File) => {
    const validation = await validateAudioFile(file);
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid audio file.');
      setTimeout(() => setUploadError(null), 5000);
      return;
    }
    setUploadError(null);
    onAudioFileSelected(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      processSelectedFile(file);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      processSelectedFile(file);
    }
  };

  return (
    <div
      id="landing-view-container"
      className="min-h-screen bg-[#08090c] text-white flex flex-col justify-between selection:bg-sky-500 selection:text-black select-none"
    >
      {/* Top Header */}
      <header className="h-20 px-8 flex items-center justify-between border-b border-[#141822]">
        <div className="flex items-center gap-2.5">
            <img src="/icon-192.png" alt="AudioFlow Logo" className="w-10 h-10" />
          <span className="font-display font-bold text-sm tracking-widest uppercase">
            AUDIOFLOW
          </span>
        </div>

        <button
          onClick={onEnterEditorDirectly}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#131620] border border-[#212736] text-xs font-medium text-neutral-300 hover:text-white hover:border-neutral-500 transition cursor-pointer"
        >
          <span>Launch Motion Studio</span>
          <ArrowRight size={13} />
        </button>
      </header>

      {/* Main Hero & Upload Area */}
      <main className="max-w-5xl mx-auto px-6 py-12 flex-1 flex flex-col justify-center items-center text-center">
        {/* Editorial Heading */}
        <div className="space-y-3 mb-10">
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight font-display text-white">
            Turn Music Into Motion.
          </h1>
          <p className="text-base sm:text-xl text-neutral-400 font-light max-w-2xl mx-auto">
            Create cinematic audio-reactive visuals from any track.
          </p>
        </div>

        {/* Upload Error Banner */}
        {uploadError && (
          <div
            id="landing-upload-error"
            className="w-full max-w-2xl px-4 py-3 bg-red-950/70 border border-red-500/40 rounded-xl flex items-center gap-3 text-xs text-red-200"
          >
            <AlertCircle size={16} className="text-red-400 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Large Drag & Drop Audio Upload Area */}
        <div
          id="dropzone-audio-upload"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`w-full max-w-2xl p-10 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-4 ${
            isDragging
              ? 'border-sky-400 bg-sky-950/20 scale-[1.01]'
              : 'border-[#1f2535] bg-[#0e1117] hover:border-[#313a50] hover:bg-[#12151e]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/mp3,audio/wav,audio/flac,audio/x-m4a,audio/aac,audio/*"
            onChange={handleFileInputChange}
            className="hidden"
          />

          <div className="w-14 h-14 rounded-full bg-[#181c26] border border-[#283144] flex items-center justify-center text-sky-400 shadow-inner">
            <Upload size={24} />
          </div>

          <div className="space-y-1">
            <div className="text-sm font-semibold text-neutral-200">
              Drop an audio file here, or click to browse
            </div>
            <div className="text-xs text-neutral-500 font-mono tracking-wider uppercase">
              Supported Formats: MP3 • WAV • M4A • FLAC
            </div>
          </div>

          {/* Or instant demo tracks */}
          <div
            className="pt-2 flex flex-wrap items-center justify-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-[11px] text-neutral-500 mr-1">Or test with demo music:</span>
            {DEMO_TRACKS.map((track) => (
              <button
                key={track.id}
                onClick={() => onDemoTrackSelected(track.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#171b25] border border-[#262f40] text-[11px] text-neutral-300 hover:text-white hover:border-sky-400 transition cursor-pointer"
              >
                <Play size={10} className="fill-sky-400 text-sky-400" />
                <span>{track.title}</span>
                <span className="text-[9px] text-neutral-500 font-mono">({track.genre})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Visual Worlds Showcase Collection */}
        <div className="w-full max-w-4xl mt-14 text-left">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs uppercase font-mono tracking-widest text-neutral-400 font-semibold">
              Visual Worlds Collection
            </h2>
            <span className="text-[11px] text-neutral-500">
              {VISUAL_WORLDS.length} Reusable Shader & Motion Scenes
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {VISUAL_WORLDS.map((w) => {
              const isSelected = selectedWorld === w.id;
              return (
                <button
                  key={w.id}
                  onClick={() => {
                    setSelectedWorld(w.id);
                    onSelectWorldAndEnter(w.id);
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between h-32 cursor-pointer group ${
                    isSelected
                      ? 'bg-[#151a26] border-sky-500/80 ring-1 ring-sky-500/40'
                      : 'bg-[#0f1219] border-[#1c2230] hover:border-neutral-600 hover:bg-[#131722]'
                  }`}
                >
                  <div>
                    <span className="text-[9px] font-mono text-neutral-500 uppercase tracking-wider block mb-1">
                      {w.category}
                    </span>
                    <h3 className="font-semibold text-xs text-white group-hover:text-sky-300 transition-colors">
                      {w.name}
                    </h3>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-neutral-400">
                    <span className="truncate pr-1">{w.audioSignature.split('•')[0]}</span>
                    <ArrowRight size={11} className="opacity-0 group-hover:opacity-100 transition-opacity text-sky-400" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-8 py-5 border-t border-[#141822] flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
        <div>AUDIOFLOW • Open-Source Motion Design Engine</div>
        <nav className="flex items-center gap-5 flex-wrap justify-center">
          <Link to="/about" className="hover:text-neutral-300 transition">About</Link>
          <Link to="/docs" className="hover:text-neutral-300 transition">Documentation</Link>
          <Link to="/contact" className="hover:text-neutral-300 transition">Contact</Link>
          <Link to="/terms" className="hover:text-neutral-300 transition">Terms</Link>
        </nav>
        <div className="font-mono text-[11px]">Three.js • Web Audio API • WebGL Shaders</div>
      </footer>
    </div>
  );
};
