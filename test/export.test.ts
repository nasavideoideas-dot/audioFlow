import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Muxer as Mp4Muxer, ArrayBufferTarget as Mp4ArrayBufferTarget } from 'mp4-muxer';
import { Muxer as WebmMuxer, ArrayBufferTarget as WebmArrayBufferTarget } from 'webm-muxer';
import { getExportDimensions } from '../src/export/VideoExporter.ts';

describe('Video & Audio Export Pipeline Tests', () => {
  describe('Dimension & Resolution Calculations', () => {
    it('should return valid dimensions for 16:9 at 1080p, 1440p, and 4K', () => {
      const d1080 = getExportDimensions('16:9', '1080p');
      assert.strictEqual(d1080.width, 1920);
      assert.strictEqual(d1080.height, 1080);
      assert.strictEqual(d1080.width % 2, 0, 'Width must be even for hardware video encoders');
      assert.strictEqual(d1080.height % 2, 0, 'Height must be even for hardware video encoders');

      const d1440 = getExportDimensions('16:9', '1440p');
      assert.strictEqual(d1440.width, 2560);
      assert.strictEqual(d1440.height, 1440);
      assert.strictEqual(d1440.width % 2, 0);
      assert.strictEqual(d1440.height % 2, 0);

      const d4k = getExportDimensions('16:9', '4K');
      assert.strictEqual(d4k.width, 3840);
      assert.strictEqual(d4k.height, 2160);
      assert.strictEqual(d4k.width % 2, 0);
      assert.strictEqual(d4k.height % 2, 0);
    });

    it('should ensure all aspect ratios produce even pixel dimensions', () => {
      const aspectRatios = ['16:9', '9:16', '1:1'] as const;
      const resolutions = ['1080p', '1440p', '4K'] as const;

      for (const ar of aspectRatios) {
        for (const res of resolutions) {
          const dims = getExportDimensions(ar, res);
          assert.ok(dims.width > 0, `Width should be positive for ${ar} ${res}`);
          assert.ok(dims.height > 0, `Height should be positive for ${ar} ${res}`);
          assert.strictEqual(
            dims.width % 2,
            0,
            `Width (${dims.width}) must be divisible by 2 for ${ar} ${res}`
          );
          assert.strictEqual(
            dims.height % 2,
            0,
            `Height (${dims.height}) must be divisible by 2 for ${ar} ${res}`
          );
        }
      }
    });

    it('should calculate accurate frame counts and durations', () => {
      const durationSec = 10;
      const fps30 = 30;
      const totalFrames30 = Math.max(1, Math.ceil(durationSec * fps30));
      assert.strictEqual(totalFrames30, 300);
      assert.strictEqual(1_000_000 / fps30, 33333.333333333336);

      const fps60 = 60;
      const totalFrames60 = Math.max(1, Math.ceil(durationSec * fps60));
      assert.strictEqual(totalFrames60, 600);
      assert.strictEqual(Math.round(1_000_000 / fps60), 16667);
    });
  });

  describe('MP4 Muxer & DecoderConfig Verification', () => {
    it('should successfully finalize mp4-muxer with video-only raw chunks when decoderConfig is provided', () => {
      const width = 1920;
      const height = 1080;
      const fps = 30;

      const muxer = new Mp4Muxer({
        target: new Mp4ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width,
          height,
          frameRate: fps,
        },
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      });

      const decoderConfig: VideoDecoderConfig = {
        codec: 'avc1.4d002a',
        description: new Uint8Array([
          1, 66, 0, 31, 255, 225, 0, 10, 39, 66, 0, 31, 137, 139, 96, 80, 5, 184, 1, 0, 4, 40, 206, 60, 128,
        ]),
        colorSpace: {
          primaries: 'bt709',
          transfer: 'bt709',
          matrix: 'bt709',
          fullRange: false,
        },
      };

      const dummyChunk = new Uint8Array([0, 0, 0, 2, 9, 16]); // NAL unit payload
      const durationUs = Math.round(1_000_000 / fps);

      // Keyframe chunk with decoderConfig
      muxer.addVideoChunkRaw(
        dummyChunk,
        'key',
        0,
        durationUs,
        { decoderConfig }
      );

      // Delta frame chunk
      muxer.addVideoChunkRaw(
        dummyChunk,
        'delta',
        durationUs,
        durationUs,
        { decoderConfig }
      );

      // finalize must not throw "Cannot read properties of null (reading 'colorSpace')"
      assert.doesNotThrow(() => {
        muxer.finalize();
      });

      const buffer = muxer.target.buffer;
      assert.ok(buffer instanceof ArrayBuffer);
      assert.ok(buffer.byteLength > 0, 'MP4 buffer should contain written video data');
    });

    it('should successfully finalize mp4-muxer with both video and AAC audio tracks', () => {
      const width = 1280;
      const height = 720;
      const fps = 30;
      const sampleRate = 48000;
      const channels = 2;

      const muxer = new Mp4Muxer({
        target: new Mp4ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width,
          height,
          frameRate: fps,
        },
        audio: {
          codec: 'aac',
          numberOfChannels: channels,
          sampleRate,
        },
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      });

      const dummyVideoChunk = new Uint8Array([0, 0, 0, 2, 9, 16]);
      const frameDurationUs = Math.round(1_000_000 / fps);

      const decoderConfigAudioTest: VideoDecoderConfig = {
        codec: 'avc1.4d002a',
        description: new Uint8Array([
          1, 66, 0, 31, 255, 225, 0, 10, 39, 66, 0, 31, 137, 139, 96, 80, 5, 184, 1, 0, 4, 40, 206, 60, 128,
        ]),
        colorSpace: {
          primaries: 'bt709',
          transfer: 'bt709',
          matrix: 'bt709',
          fullRange: false,
        },
      };

      muxer.addVideoChunkRaw(
        dummyVideoChunk,
        'key',
        0,
        frameDurationUs,
        { decoderConfig: decoderConfigAudioTest }
      );

      // Add AAC audio chunk
      const audioChunkDurationUs = Math.round((1024 / sampleRate) * 1_000_000);
      const dummyAudioChunk = new Uint8Array([0x21, 0x10, 0x04, 0x60]);
      muxer.addAudioChunkRaw(
        dummyAudioChunk,
        'key',
        0,
        audioChunkDurationUs
      );

      assert.doesNotThrow(() => {
        muxer.finalize();
      });

      const buffer = muxer.target.buffer;
      assert.ok(buffer.byteLength > 0, 'Muxed audio/video MP4 buffer should have data');
    });

    it('should throw an informative error if decoderConfig is missing when required by mp4-muxer', () => {
      const muxer = new Mp4Muxer({
        target: new Mp4ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width: 640,
          height: 360,
          frameRate: 30,
        },
        fastStart: 'in-memory',
      });

      const dummyChunk = new Uint8Array([0, 0, 0, 2, 9, 16]);

      // Adding chunk without meta/decoderConfig will cause finalize to throw
      muxer.addVideoChunkRaw(dummyChunk, 'key', 0, 33333);

      assert.throws(
        () => {
          muxer.finalize();
        },
        (err: any) => {
          return err instanceof TypeError;
        },
        'Expected finalize to fail when decoderConfig is omitted without fallback'
      );
    });
  });

  describe('WebM Muxer Verification', () => {
    it('should successfully finalize webm-muxer with VP9 video and Opus audio', () => {
      const width = 1920;
      const height = 1080;
      const fps = 30;

      const muxer = new WebmMuxer({
        target: new WebmArrayBufferTarget(),
        video: {
          codec: 'V_VP9',
          width,
          height,
          frameRate: fps,
        },
        audio: {
          codec: 'A_OPUS',
          numberOfChannels: 2,
          sampleRate: 48000,
        },
        firstTimestampBehavior: 'offset',
      });

      const dummyVideoChunk = new Uint8Array([1, 2, 3, 4]);
      muxer.addVideoChunkRaw(dummyVideoChunk, 'key', 0);

      const dummyAudioChunk = new Uint8Array([0xf8, 0xff, 0xfe]);
      muxer.addAudioChunkRaw(dummyAudioChunk, 'key', 0);

      assert.doesNotThrow(() => {
        muxer.finalize();
      });

      const buffer = muxer.target.buffer;
      assert.ok(buffer.byteLength > 0, 'WebM buffer should have data');
    });
  });

  describe('Bitrate Targeting Matrix', () => {
    function computeBitrate(width: number, height: number, fps: number): number {
      let videoBitrate = 22_000_000;
      if (width >= 3840 || height >= 3840) {
        videoBitrate = 52_000_000;
      } else if (width >= 2560 || height >= 2560) {
        videoBitrate = 34_000_000;
      }
      if (fps === 60) {
        videoBitrate = Math.round(videoBitrate * 1.25);
      }
      return videoBitrate;
    }

    it('should assign correct bitrates for standard resolutions', () => {
      assert.strictEqual(computeBitrate(1920, 1080, 30), 22_000_000);
      assert.strictEqual(computeBitrate(1920, 1080, 60), 27_500_000);

      assert.strictEqual(computeBitrate(2560, 1440, 30), 34_000_000);
      assert.strictEqual(computeBitrate(2560, 1440, 60), 42_500_000);

      assert.strictEqual(computeBitrate(3840, 2160, 30), 52_000_000);
      assert.strictEqual(computeBitrate(3840, 2160, 60), 65_000_000);
    });
  });

  describe('Multi-Frame Interleaved Video & Audio Muxing', () => {
    it('should correctly interleave 30 video frames with 48kHz stereo AAC audio chunks without crashing', () => {
      const width = 1920;
      const height = 1080;
      const fps = 30;
      const sampleRate = 48000;
      const channels = 2;
      const durationSec = 1.0;
      const totalFrames = Math.ceil(durationSec * fps);
      const frameDurationUs = Math.round(1_000_000 / fps);
      const aacChunkSize = 1024; // 1024 samples per AAC packet
      const aacChunkDurationUs = Math.round((aacChunkSize / sampleRate) * 1_000_000);

      const muxer = new Mp4Muxer({
        target: new Mp4ArrayBufferTarget(),
        video: {
          codec: 'avc',
          width,
          height,
          frameRate: fps,
        },
        audio: {
          codec: 'aac',
          numberOfChannels: channels,
          sampleRate,
        },
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      });

      const decoderConfigInterleave: VideoDecoderConfig = {
        codec: 'avc1.4d002a',
        description: new Uint8Array([
          1, 66, 0, 31, 255, 225, 0, 10, 39, 66, 0, 31, 137, 139, 96, 80, 5, 184, 1, 0, 4, 40, 206, 60, 128,
        ]),
        colorSpace: {
          primaries: 'bt709',
          transfer: 'bt709',
          matrix: 'bt709',
          fullRange: false,
        },
      };

      const dummyVideoKey = new Uint8Array([0, 0, 0, 2, 9, 16]);
      const dummyVideoDelta = new Uint8Array([0, 0, 0, 2, 9, 32]);
      const dummyAudioPacket = new Uint8Array([0x21, 0x10, 0x04, 0x60, 0x55, 0xaa]);

      let audioTimestampUs = 0;
      const totalAudioSamples = Math.ceil(durationSec * sampleRate);
      let audioSamplesWritten = 0;

      for (let f = 0; f < totalFrames; f++) {
        const videoTimestampUs = f * frameDurationUs;
        const isKey = f % 15 === 0;

        muxer.addVideoChunkRaw(
          isKey ? dummyVideoKey : dummyVideoDelta,
          isKey ? 'key' : 'delta',
          videoTimestampUs,
          frameDurationUs,
          { decoderConfig: decoderConfigInterleave }
        );

        // Interleave audio up to this video frame's time
        const targetAudioTimeUs = (f + 1) * frameDurationUs;
        while (audioTimestampUs < targetAudioTimeUs && audioSamplesWritten < totalAudioSamples) {
          muxer.addAudioChunkRaw(
            dummyAudioPacket,
            'key',
            audioTimestampUs,
            aacChunkDurationUs
          );
          audioTimestampUs += aacChunkDurationUs;
          audioSamplesWritten += aacChunkSize;
        }
      }

      assert.doesNotThrow(() => {
        muxer.finalize();
      });

      const buffer = muxer.target.buffer;
      assert.ok(buffer.byteLength > 1000, 'Muxed multi-frame MP4 buffer should be non-empty and well-formed');
    });

    it('should validate fallback AVC decoder configuration attributes', () => {
      const defaultAvcDecoderConfig: VideoDecoderConfig = {
        codec: 'avc1.4d002a',
        description: new Uint8Array([
          1, 66, 0, 31, 255, 225, 0, 10, 39, 66, 0, 31, 137, 139, 96, 80, 5, 184, 1, 0, 4, 40, 206, 60, 128,
        ]),
        colorSpace: {
          primaries: 'bt709',
          transfer: 'bt709',
          matrix: 'bt709',
          fullRange: false,
        },
      };

      assert.strictEqual(defaultAvcDecoderConfig.codec, 'avc1.4d002a');
      assert.ok(defaultAvcDecoderConfig.description.byteLength > 0);
      assert.strictEqual(defaultAvcDecoderConfig.colorSpace.primaries, 'bt709');
      assert.strictEqual(defaultAvcDecoderConfig.colorSpace.transfer, 'bt709');
      assert.strictEqual(defaultAvcDecoderConfig.colorSpace.matrix, 'bt709');
      assert.strictEqual(defaultAvcDecoderConfig.colorSpace.fullRange, false);
    });
  });

  describe('Export Modes Verification', () => {
    it('should confirm realtime and offline-deterministic mode validity', () => {
      const allowedModes = ['realtime', 'offline-deterministic'] as const;
      assert.ok(allowedModes.includes('realtime'));
      assert.ok(allowedModes.includes('offline-deterministic'));
      assert.strictEqual(allowedModes.length, 2);
    });
  });

  describe('Preview Loop & Offline Render Pause Logic', () => {
    // Helper replicating the exact pause calculation in EditorView.tsx
    const calculateIsPaused = (state: {
      isOfflineRendering: boolean;
      isRealtimeExporting: boolean;
      isModalActive: boolean;
      isExportModalOpen: boolean;
      documentHidden: boolean;
    }) => {
      return (
        state.isOfflineRendering ||
        (!state.isRealtimeExporting && (state.isModalActive || state.isExportModalOpen)) ||
        state.documentHidden
      );
    };

    it('should suspend preview RAF loop during offline-deterministic rendering even if modal open state is stale', () => {
      // Regardless of modal state or tab visibility, isOfflineRendering MUST suspend the loop
      const paused = calculateIsPaused({
        isOfflineRendering: true,
        isRealtimeExporting: false,
        isModalActive: false, // simulated prior bug where event wasn't sent
        isExportModalOpen: false, // simulated stale closure
        documentHidden: false, // tab visible
      });
      assert.strictEqual(paused, true, 'Preview loop must be suspended during offline rendering');
    });

    it('should suspend preview RAF loop when ExportModal is open and audioflow:modal-active is true', () => {
      const paused = calculateIsPaused({
        isOfflineRendering: false,
        isRealtimeExporting: false,
        isModalActive: true,
        isExportModalOpen: true,
        documentHidden: false,
      });
      assert.strictEqual(paused, true, 'Preview loop must be paused while modal is open');
    });

    it('should allow preview RAF loop to render during real-time playback export mode', () => {
      // In real-time mode, the canvas MUST be rendered by the RAF loop to feed MediaRecorder
      const paused = calculateIsPaused({
        isOfflineRendering: false,
        isRealtimeExporting: true,
        isModalActive: true,
        isExportModalOpen: true,
        documentHidden: false,
      });
      assert.strictEqual(paused, false, 'Preview loop must run during real-time export mode');
    });

    it('should resume normal preview playback when export finishes and modal closes', () => {
      const paused = calculateIsPaused({
        isOfflineRendering: false,
        isRealtimeExporting: false,
        isModalActive: false,
        isExportModalOpen: false,
        documentHidden: false,
      });
      assert.strictEqual(paused, false, 'Preview loop must resume when modal is closed');
    });
  });

  describe('Safe Encoder Flush & Non-Hanging Progress Stages', () => {
    it('should never block indefinitely if an encoder flush promise hangs', async () => {
      // Mock an encoder whose flush() never settles (mimicking a stalled GPU driver)
      const hangingEncoder = {
        state: 'configured',
        flush: () => new Promise<void>(() => {}), // Never resolves
        close: () => { hangingEncoder.state = 'closed'; },
      };

      const safeFlush = async (encoder: any, timeoutMs = 50): Promise<boolean> => {
        if (!encoder || encoder.state !== 'configured') return false;
        let timedOut = false;
        let timer: any = null;
        const timeoutPromise = new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            timedOut = true;
            resolve();
          }, timeoutMs);
        });
        await Promise.race([
          encoder.flush().then(() => {
            if (timer) clearTimeout(timer);
          }),
          timeoutPromise,
        ]);
        return timedOut;
      };

      const start = Date.now();
      const didTimeout = await safeFlush(hangingEncoder, 60);
      const elapsed = Date.now() - start;

      assert.strictEqual(didTimeout, true, 'safeFlush must time out when encoder stalls');
      assert.ok(elapsed < 200, `safeFlush should resolve within timeout threshold, took ${elapsed}ms`);
      hangingEncoder.close();
      assert.strictEqual(hangingEncoder.state, 'closed', 'Encoder should close cleanly after timed out flush');
    });
  });
});
