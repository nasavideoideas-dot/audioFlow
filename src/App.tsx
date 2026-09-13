import React, { useState } from 'react';
import { WorldId } from './types';
import { LandingView } from './components/LandingView';
import { EditorView } from './editor/EditorView';
import { BrowserRouter, Routes, Route, useNavigate } from './site/router';
import { AboutPage } from './site/AboutPage';
import { ContactPage } from './site/ContactPage';
import { TermsPage } from './site/TermsPage';
import { DocsPage } from './site/DocsPage';
import { NotFoundPage } from './site/NotFoundPage';
import { Analytics } from "@vercel/analytics/react"

/**
 * The landing page and the editor share state (the chosen track and world), so they stay in one
 * component and the router only decides which of the two is on screen. A `File` object cannot
 * survive a page load, so hitting /editor directly starts empty — the same as entering the
 * editor from the landing page without picking a track, which is already a supported path.
 */
function StudioRoutes() {
  const navigate = useNavigate();
  const [selectedWorld, setSelectedWorld] = useState<WorldId>('orbital');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [selectedDemoId, setSelectedDemoId] = useState<string | null>(null);

  const handleAudioFileSelected = (file: File) => {
    setUploadedFile(file);
    setSelectedDemoId(null);
    navigate('/editor');
  };

  const handleDemoTrackSelected = (demoId: string) => {
    setSelectedDemoId(demoId);
    setUploadedFile(null);
    navigate('/editor');
  };

  const handleSelectWorldAndEnter = (worldId: WorldId) => {
    setSelectedWorld(worldId);
    navigate('/editor');
  };

  const handleEnterEditorDirectly = () => {
    navigate('/editor');
  };

  return (
    <Routes>
      <Route
        path="/"
        element={
          <LandingView
            onAudioFileSelected={handleAudioFileSelected}
            onDemoTrackSelected={handleDemoTrackSelected}
            onSelectWorldAndEnter={handleSelectWorldAndEnter}
            onEnterEditorDirectly={handleEnterEditorDirectly}
          />
        }
      />
      <Route
        path="/editor"
        element={
          <EditorView
            initialWorldId={selectedWorld}
            initialAudioFile={uploadedFile}
            initialDemoId={selectedDemoId}
          />
        }
      />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/docs" element={<DocsPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Analytics />
      <StudioRoutes />
    </BrowserRouter>
  );
}

export default App;
