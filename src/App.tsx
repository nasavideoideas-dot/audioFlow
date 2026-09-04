import React, { useState } from 'react';
import { WorldId } from './types';
import { LandingView } from './components/LandingView';
import { EditorView } from './editor/EditorView';

export function App() {
  const [view, setView] = useState<'landing' | 'editor'>('landing');
  const [selectedWorld, setSelectedWorld] = useState<WorldId>('orbital');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [selectedDemoId, setSelectedDemoId] = useState<string | null>(null);

  const handleAudioFileSelected = (file: File) => {
    setUploadedFile(file);
    setSelectedDemoId(null);
    setView('editor');
  };

  const handleDemoTrackSelected = (demoId: string) => {
    setSelectedDemoId(demoId);
    setUploadedFile(null);
    setView('editor');
  };

  const handleSelectWorldAndEnter = (worldId: WorldId) => {
    setSelectedWorld(worldId);
    setView('editor');
  };

  const handleEnterEditorDirectly = () => {
    setView('editor');
  };

  if (view === 'landing') {
    return (
      <LandingView
        onAudioFileSelected={handleAudioFileSelected}
        onDemoTrackSelected={handleDemoTrackSelected}
        onSelectWorldAndEnter={handleSelectWorldAndEnter}
        onEnterEditorDirectly={handleEnterEditorDirectly}
      />
    );
  }

  return (
    <EditorView
      initialWorldId={selectedWorld}
      initialAudioFile={uploadedFile}
      initialDemoId={selectedDemoId}
    />
  );
}

export default App;
