import { Project } from '../types';

export interface RemotionCompositionProps {
  project: Project;
  audioDataUrl?: string;
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
}

export function generateRemotionConfig(project: Project) {
  const { aspectRatio, resolution, fps } = project.exportConfig;

  let width = 1920;
  let height = 1080;

  if (aspectRatio === '9:16') {
    width = 1080;
    height = 1920;
  } else if (aspectRatio === '1:1') {
    width = 1080;
    height = 1080;
  }

  if (resolution === '1440p') {
    width = Math.round(width * 1.333);
    height = Math.round(height * 1.333);
  } else if (resolution === '4K') {
    width = Math.round(width * 2.0);
    height = Math.round(height * 2.0);
  }

  const durationInFrames = Math.max(1, Math.round(project.audioDuration * fps));

  const compositionProps: RemotionCompositionProps = {
    project,
    fps,
    width,
    height,
    durationInFrames,
  };

  const remotionManifest = {
    version: '1.0.0',
    generator: 'AUDIOFLOW Remotion Architecture',
    composition: {
      id: `AudioFlow_${project.name.replace(/\s+/g, '_')}`,
      fps,
      width,
      height,
      durationInFrames,
      defaultProps: compositionProps,
    },
    projectConfig: project,
  };

  return remotionManifest;
}
