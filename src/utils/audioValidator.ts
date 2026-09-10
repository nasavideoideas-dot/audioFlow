/**
 * Audio File Validation Utility
 *
 * Inspects file size and binary magic bytes (header signatures) to ensure only valid,
 * non-corrupted audio files (WAV, MP3, FLAC, OGG, M4A/AAC) are processed.
 * Prevents memory exhaustion, decoding crashes, and disguised non-audio binary ingestion.
 */

export interface AudioValidationResult {
  valid: boolean;
  error?: string;
  format?: string;
}

const MAX_AUDIO_SIZE = 150 * 1024 * 1024; // 150MB

/**
 * Validates an uploaded audio file against size limits and header magic numbers.
 */
export async function validateAudioFile(file: File): Promise<AudioValidationResult> {
  if (!file) {
    return { valid: false, error: 'No audio file provided.' };
  }

  // 1. Enforce file size limit
  if (file.size > MAX_AUDIO_SIZE) {
    return {
      valid: false,
      error: `Audio file (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the 150MB limit to prevent browser memory exhaustion.`,
    };
  }

  if (file.size < 12) {
    return { valid: false, error: 'File is too small to be a valid audio track.' };
  }

  // 2. Read first 64 bytes for magic header identification
  try {
    const slice = file.slice(0, 64);
    const buffer = await slice.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    // ASCII helper
    const getAscii = (start: number, length: number) => {
      let str = '';
      for (let i = 0; i < length; i++) {
        str += String.fromCharCode(bytes[start + i] || 0);
      }
      return str;
    };

    // WAV: "RIFF" .... "WAVE"
    if (getAscii(0, 4) === 'RIFF' && getAscii(8, 4) === 'WAVE') {
      return { valid: true, format: 'WAV' };
    }

    // MP3 with ID3v2 tag: "ID3"
    if (getAscii(0, 3) === 'ID3') {
      return { valid: true, format: 'MP3 (ID3)' };
    }

    // MP3 raw frame sync: 0xFF followed by 0xE0+ (MPEG audio sync word)
    if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
      return { valid: true, format: 'MP3' };
    }

    // FLAC: "fLaC"
    if (getAscii(0, 4) === 'fLaC') {
      return { valid: true, format: 'FLAC' };
    }

    // Ogg: "OggS"
    if (getAscii(0, 4) === 'OggS') {
      return { valid: true, format: 'OGG' };
    }

    // M4A / MP4 / AAC container: "ftyp" at offset 4
    if (getAscii(4, 4) === 'ftyp') {
      return { valid: true, format: 'M4A/AAC' };
    }

    // ADTS AAC: 0xFFF sync word (0xFF 0xF1 / 0xFF 0xF9)
    if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) {
      return { valid: true, format: 'AAC' };
    }

    // Check for dangerous binary formats disguised as audio (e.g. Windows PE 'MZ', Zip 'PK')
    if (getAscii(0, 2) === 'MZ') {
      return { valid: false, error: 'Invalid file format: Executable binary detected.' };
    }
    if (getAscii(0, 2) === 'PK') {
      return { valid: false, error: 'Invalid file format: Compressed archive detected.' };
    }

    // Fallback: Check standard audio MIME type and extension if custom stream/header
    const validExtensions = ['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac', '.weba'];
    const nameLower = file.name.toLowerCase();
    const hasValidExt = validExtensions.some((ext) => nameLower.endsWith(ext));
    const isAudioMime = file.type ? file.type.startsWith('audio/') : false;

    if (hasValidExt || isAudioMime) {
      return { valid: true, format: 'Audio Stream' };
    }

    return {
      valid: false,
      error: 'Unrecognized audio format. Please upload a valid MP3, WAV, FLAC, OGG, or AAC file.',
    };
  } catch (err: any) {
    return {
      valid: false,
      error: 'Could not read audio file header: ' + (err?.message || 'Unknown error'),
    };
  }
}
