import { app } from 'electron';
import { createWriteStream, existsSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import record from 'node-record-lpcm16';

const execFileAsync = promisify(execFile);

export interface RecordingResult {
  filePath: string;
  durationMs: number;
}

export interface TranscriptResult {
  text: string;
  durationMs: number;
}

let currentRecording: ReturnType<typeof record.record> | null = null;
let recordingStartTime = 0;
let currentFilePath = '';
let fileStream: ReturnType<typeof createWriteStream> | null = null;

export const startRecording = (): string => {
  const filePath = join(tmpdir(), `aura_${Date.now()}.wav`);
  currentFilePath = filePath;
  recordingStartTime = Date.now();

  currentRecording = record.record({
    sampleRate: 16000,
    channels: 1,
    audioType: 'wav',
    recorder: 'sox',
    silence: 0,
  });

  fileStream = createWriteStream(filePath);

  // Suppress write-after-end errors that occur when sox sends
  // a final flush after stop() has already closed the stream
  fileStream.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code !== 'ERR_STREAM_WRITE_AFTER_END') {
      console.error('File stream error:', err);
    }
  });

  const recStream = currentRecording.stream();
  recStream.on('error', () => {
    // Suppress stream errors after recording stops
  });

  recStream.pipe(fileStream);
  return filePath;
};;

export const stopRecording = (): Promise<RecordingResult | null> => {
  return new Promise((resolve) => {
    if (!currentRecording || !currentFilePath) {
      resolve(null);
      return;
    }

    const durationMs = Date.now() - recordingStartTime;
    const filePath = currentFilePath;

    try {
      currentRecording.stop();
    } catch {
      // ignore stop errors
    }

    currentRecording = null;
    currentFilePath = '';

    const fs = fileStream;
    fileStream = null;

    if (fs) {
      fs.end(() => {
        setTimeout(() => resolve({ filePath, durationMs }), 400);
      });
    } else {
      setTimeout(() => resolve({ filePath, durationMs }), 400);
    }
  });
};

export const deleteRecording = (filePath: string): void => {
  try {
    if (existsSync(filePath)) {
      unlinkSync(filePath);
    }
  } catch {
    // ignore
  }
};

const getWhisperBin = (): string => {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'bin', 'whisper-cli-standalone');
  }
  return join(
    process.cwd(),
    'node_modules/nodejs-whisper/cpp/whisper.cpp/build/bin/whisper-cli',
  );
};

const getWhisperModel = (): string => {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'whisper-models', 'ggml-base.en.bin');
  }
  return join(
    process.cwd(),
    'node_modules/nodejs-whisper/cpp/whisper.cpp/models/ggml-base.en.bin',
  );
};

const convertToCleanWav = async (inputPath: string): Promise<string> => {
  const outputPath = inputPath.replace('.wav', '_clean.wav');
  try {
    await execFileAsync('sox', [
      inputPath,
      '-r', '16000',
      '-c', '1',
      '-b', '16',
      outputPath,
    ]);
    if (!existsSync(outputPath)) {
      throw new Error(`sox did not produce output file at ${outputPath}`);
    }
    return outputPath;
  } catch (err) {
    console.error('[Audio] sox conversion failed:', err);
    // Return the original file if conversion fails
    return inputPath;
  }
};

export const transcribeAudio = async (filePath: string): Promise<TranscriptResult> => {
  const start = Date.now();
  let cleanPath = '';

  const whisperBin = getWhisperBin();
  const modelPath = getWhisperModel();

  console.log('[Audio] whisperBin:', whisperBin);
  console.log('[Audio] whisperBin exists:', existsSync(whisperBin));
  console.log('[Audio] modelPath:', modelPath);
  console.log('[Audio] modelPath exists:', existsSync(modelPath));
  console.log('[Audio] input filePath:', filePath);
  console.log('[Audio] input exists:', existsSync(filePath));

  try {
    cleanPath = await convertToCleanWav(filePath);
    console.log('[Audio] cleanPath:', cleanPath);
    console.log('[Audio] cleanPath exists:', existsSync(cleanPath));

    if (!existsSync(cleanPath)) {
      throw new Error(`Audio file not found: ${cleanPath}`);
    }

    // Build args as explicit separate strings — never concatenate
    const args: string[] = [
      '-m', modelPath,
      '-f', cleanPath,
      '-l', 'en',
      '--no-timestamps',
    ];

    console.log('[Audio] execFileAsync args:', JSON.stringify(args));

    const { stdout, stderr } = await execFileAsync(whisperBin, args, {
      timeout: 30000,
      maxBuffer: 5 * 1024 * 1024,
    });

    console.log('[Audio] stdout:', JSON.stringify(stdout.slice(0, 300)));
    if (stderr) console.log('[Audio] stderr:', JSON.stringify(stderr.slice(0, 100)));

    const lines = stdout
      .split('\n')
      .map((line: string) => line.trim())
      .filter((line: string) => {
        if (!line) return false;
        if (line.startsWith('[')) return false;
        if (line === '[BLANK_AUDIO]') return false;
        return true;
      });

    const text = lines.join(' ').trim();
    console.log('[Audio] final transcript:', JSON.stringify(text));
    return { text, durationMs: Date.now() - start };
  } catch (err) {
    const e = err as { message?: string; stderr?: string; stdout?: string; code?: number };
    console.error('[Audio] transcription error message:', e.message);
    console.error('[Audio] transcription error code:', e.code);
    console.error('[Audio] transcription stderr:', e.stderr?.slice(0, 300));
    throw err;
  } finally {
    deleteRecording(filePath);
    if (cleanPath && cleanPath !== filePath) deleteRecording(cleanPath);
  }
};