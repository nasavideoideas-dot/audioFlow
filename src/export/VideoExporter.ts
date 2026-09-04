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
}

export class VideoExporter {
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecording = false;

  public async exportCanvasVideo(
    canvas: HTMLCanvasElement,
    durationSec: number,
    fps = 30,
    onProgress: (progress: ExportProgress) => void
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      this.recordedChunks = [];
      this.isRecording = true;

      // Select supported mime type
      const mimeTypes = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ];
      let selectedMime = '';
      for (const m of mimeTypes) {
        if (MediaRecorder.isTypeSupported(m)) {
          selectedMime = m;
          break;
        }
      }

      if (!selectedMime) {
        selectedMime = 'video/webm';
      }

      try {
        const stream = canvas.captureStream(fps);
        this.mediaRecorder = new MediaRecorder(stream, {
          mimeType: selectedMime,
          videoBitsPerSecond: 12000000, // 12 Mbps high quality
        });
      } catch (err) {
        reject(err);
        return;
      }

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      const startTime = Date.now();
      const interval = setInterval(() => {
        if (!this.isRecording) {
          clearInterval(interval);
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
        });

        if (elapsedSec >= durationSec) {
          clearInterval(interval);
          this.stopRecording(onProgress, resolve, reject, selectedMime);
        }
      }, 250);

      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: selectedMime });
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
        });

        resolve(url);
      };

      this.mediaRecorder.start(100); // 100ms slices
    });
  }

  private stopRecording(
    onProgress: (progress: ExportProgress) => void,
    resolve: (url: string) => void,
    reject: (err: unknown) => void,
    mimeType: string
  ) {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.isRecording = false;
      this.mediaRecorder.stop();
    }
  }

  public cancel() {
    this.isRecording = false;
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
  }
}
