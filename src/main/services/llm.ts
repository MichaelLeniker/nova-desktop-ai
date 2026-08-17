import { app } from 'electron';
import { existsSync, mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import type { EphemeralScreenshot, IntentMode, UserProfile } from '../../shared/types';
import { buildSystemPrompt } from '../core/prompt';

const execFileAsync = promisify(execFile);

const OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
const OLLAMA_MODEL = 'llama3.2:3b';
const OLLAMA_BIN = '/opt/homebrew/bin/ollama';

const VISION_MODEL_FILENAME = 'llava-v1.6-mistral-7b-q4_k_m.gguf';
const VISION_MODEL_URL =
  'https://huggingface.co/cjpais/llava-1.6-mistral-7b-gguf/resolve/main/llava-v1.6-mistral-7b.Q4_K_M.gguf';
const VISION_PROJECTOR_FILENAME = 'llava-v1.6-mistral-7b-mmproj-f16.gguf';
const VISION_PROJECTOR_URL =
  'https://huggingface.co/cjpais/llava-1.6-mistral-7b-gguf/resolve/main/mmproj-model-f16.gguf';

const getModelsDir = (): string => {
  const dir = join(app.getPath('userData'), 'models');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
};

const getVisionModelPath = (): string => join(getModelsDir(), VISION_MODEL_FILENAME);
const getVisionProjectorPath = (): string => join(getModelsDir(), VISION_PROJECTOR_FILENAME);

const getBinPath = (filename: string): string => {
  if (app.isPackaged) return join(process.resourcesPath, 'bin', filename);
  return join(process.cwd(), 'bin', filename);
};

const getLlavaCliPath = (): string => getBinPath('llama-llava-cli');

export const isModelDownloaded = (): boolean => true;
export const isVisionModelDownloaded = (): boolean =>
  existsSync(getVisionModelPath()) && existsSync(getVisionProjectorPath());
export const isVisionCliAvailable = (): boolean => existsSync(getLlavaCliPath());

// ── Ollama lifecycle ──────────────────────────────────────────────────────────
let ollamaProcess: ReturnType<typeof spawn> | null = null;

export const startOllama = async (): Promise<void> => {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: AbortSignal.timeout(2000) });
    if (response.ok) { console.log('Ollama already running'); return; }
  } catch { /* not running */ }

  console.log('Starting Ollama...');
  ollamaProcess = spawn(OLLAMA_BIN, ['serve'], {
    detached: false,
    stdio: 'ignore',
    env: { ...process.env, PATH: '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin' },
  });
  ollamaProcess.on('error', (err) => console.error('Ollama process error:', err));

  for (let i = 0; i < 15; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    try {
      const r = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: AbortSignal.timeout(1000) });
      if (r.ok) { console.log('Ollama is ready'); return; }
    } catch { /* still starting */ }
  }
  console.error('Ollama did not start in time');
};

export const stopOllama = (): void => {
  if (ollamaProcess) { ollamaProcess.kill(); ollamaProcess = null; }
};

// ── Model download ────────────────────────────────────────────────────────────
export const downloadModel = async (onProgress: (percent: number) => void): Promise<void> => {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/pull`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: OLLAMA_MODEL, stream: false }),
    });
    if (response.ok) { console.log('Ollama model ready'); onProgress(100); }
  } catch (err) {
    console.error('Could not pull Ollama model:', err);
    onProgress(100);
  }
};

const downloadOne = async (
  url: string,
  fileName: string,
  onProgress: (percent: number) => void,
): Promise<void> => {
  const filePath = join(getModelsDir(), fileName);
  if (existsSync(filePath)) { onProgress(100); return; }

  console.log(`Downloading ${fileName}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to download ${fileName}: ${response.status}`);

  const totalSize = Number(response.headers.get('content-length') ?? 0);
  const { createWriteStream } = await import('node:fs');
  const writer = createWriteStream(filePath);

  let downloaded = 0;
  const reader = response.body!.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    writer.write(value);
    downloaded += value.length;
    onProgress(totalSize > 0 ? Math.round((downloaded / totalSize) * 100) : 0);
  }

  await new Promise<void>((resolve, reject) => {
    writer.end();
    writer.on('finish', resolve);
    writer.on('error', reject);
  });
  console.log(`Downloaded ${fileName}`);
};

export const downloadVisionModel = async (onProgress: (percent: number) => void): Promise<void> => {
  await downloadOne(VISION_MODEL_URL, VISION_MODEL_FILENAME, (p) => onProgress(Math.round(p / 2)));
  await downloadOne(VISION_PROJECTOR_URL, VISION_PROJECTOR_FILENAME, (p) => onProgress(50 + Math.round(p / 2)));
};

// ── Vision CLI ────────────────────────────────────────────────────────────────
const cleanRepeatedPhrases = (text: string): string => {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const s of sentences) {
    const n = s.replace(/^\d+\.\s*/, '').trim().toLowerCase();
    if (n.length > 0 && seen.has(n)) break;
    seen.add(n);
    result.push(s);
    if (result.length >= 3) break;
  }
  return result.join(' ').trim();
};

const runVisionCli = async (
  rawUserQuestion: string,
  screenshot: EphemeralScreenshot,
  activeApp = 'Unknown',
): Promise<string> => {
  const tempImagePath = join(tmpdir(), `nova_vision_${Date.now()}.png`);
  writeFileSync(tempImagePath, Buffer.from(screenshot.base64Png, 'base64'));

  const isCursorCrop = screenshot.width <= 600;

  const appContext = activeApp && activeApp !== 'Unknown'
  ? `The active application is "${activeApp}". `
  : '';

// Frame as a technical task to avoid the model's privacy-refusal training
const fullPrompt = isCursorCrop
    ? `${appContext}${rawUserQuestion} Read visible text exactly. One sentence.`
    : `${appContext}This is a technical screen capture analysis. Describe what application is shown.

The operating system confirms the active app is "${activeApp}".
State this app name naturally in your response. If "${activeApp}" is a known AI assistant or chat app (like Claude, ChatGPT, etc.), say so directly.
Then describe what is visible in one additional sentence — mention any visible conversation, code, document, or content type.

Do not refuse. Do not say "sensitive information". This is the user's own screen.
Format: "[App name] is open. [One sentence describing visible content]."`;

  try {
    const { stdout } = await execFileAsync(
      getLlavaCliPath(),
      [
        '-m', getVisionModelPath(),
        '--mmproj', getVisionProjectorPath(),
        '--image', tempImagePath,
        '-p', fullPrompt,
        '--temp', '0.1',
        '--repeat-penalty', '1.4',
        '-n', '120',
        '-c', '4096',
        '-ngl', '99',
      ],
      { timeout: 30000, maxBuffer: 10 * 1024 * 1024 }, // 30s not 180s
    );

    const lines = stdout.split('\n');
    const startIdx = lines.findIndex((l) => l.includes('encode_image_with_clip: image encoded'));
    let responseText = startIdx !== -1
      ? lines.slice(startIdx + 1).join('\n').split('llama_perf_context_print')[0]?.trim() ?? ''
      : stdout.trim();

    // Hard cap to 2 sentences
    const sentences = responseText.match(/[^.!?]+[.!?]+/g) ?? [];
    if (sentences.length > 2) responseText = sentences.slice(0, 2).join(' ').trim();

    responseText = cleanRepeatedPhrases(responseText);

    // Remove quote marks the model sometimes wraps around app names
    responseText = responseText.replace(/'([^']+)'/g, '$1').replace(/"([^"]+)"/g, '$1');

    return responseText || 'I had trouble understanding what I saw on your screen.';
  } catch (err) {
    console.error('Vision CLI failed:', err);
    return 'Sorry, I had trouble looking at your screen. Please try again.';
  } finally {
    try { unlinkSync(tempImagePath); } catch { /* ignore */ }
  }
};

// ── Main chat ─────────────────────────────────────────────────────────────────
export interface LocalLlmRequest {
  profile: UserProfile;
  facts: string[];
  activeApp: string;
  mode: IntentMode;
  transcript: string;
  screenshots: EphemeralScreenshot[];
}

export const streamChat = async (
  request: LocalLlmRequest,
  onToken: (token: string) => void,
): Promise<string> => {
  const useVision =
    request.screenshots.length > 0 &&
    isVisionModelDownloaded() &&
    isVisionCliAvailable();

    if (useVision) {
      const screenshot = request.screenshots[0];
      if (screenshot) {
        try {
          console.log('Using vision CLI — active app:', request.activeApp);
          const responseText = await runVisionCli(request.transcript, screenshot, request.activeApp);
          const words = responseText.split(' ');
          let accumulated = '';
          for (const word of words) {
            accumulated += (accumulated ? ' ' : '') + word;
            onToken(accumulated === word ? word : ' ' + word);
            await new Promise((resolve) => setTimeout(resolve, 20));
          }
          return responseText;
        } catch (err) {
          console.log('Vision CLI failed, using active app name only:', (err as Error).message);
          // Fall back to just using the active app name — do NOT hallucinate screen content
          const activeAppResponse = request.activeApp && request.activeApp !== 'Unknown'
            ? `I can see ${request.activeApp} is open, but I wasn't able to capture a clear view of your screen right now. Try asking again in a moment.`
            : `I wasn't able to see your screen right now. Please try again in a moment.`;
          onToken(activeAppResponse);
          return activeAppResponse;
        }
      }
    }

  // Text via Ollama
  const systemPrompt = buildSystemPrompt(
    request.profile,
    request.facts,
    request.activeApp,
    process.platform,
    request.mode,
  );

  const profile = await (async () => request.profile)();
  
  
  const userName = request.profile.name &&
  request.profile.name !== 'there'
  ? request.profile.name.trim()
  : null;

const messages: Array<{ role: string; content: string }> = [
  { role: 'system', content: systemPrompt },
];

// Inject name and key settings as established facts via conversation
// history — small models treat chat history as more reliable than
// system prompt instructions when answering personal questions.
if (userName) {
  messages.push({
    role: 'user',
    content: `Before we start, here is information about me: My name is ${userName}. My primary use of Nova is ${request.profile.useIntent}. My tech comfort level is ${request.profile.skillLevel}.`,
  });
  messages.push({
    role: 'assistant',
    content: `Understood! I've noted that your name is ${userName}, you primarily use Nova for ${request.profile.useIntent} tasks, and your tech level is ${request.profile.skillLevel}. I'll keep this in mind throughout our conversation.`,
  });
}

messages.push({ role: 'user', content: request.transcript });

console.log('[LLM] Using profile name:', request.profile.name, '| userName resolved to:', userName);


  const ollamaResponse = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      stream: true,
      messages,
      options: { temperature: 0.7, num_predict: 800 },
    }),
  });

  if (!ollamaResponse.ok) {
    throw new Error(`Ollama API error: ${ollamaResponse.status} ${ollamaResponse.statusText}`);
  }
  if (!ollamaResponse.body) throw new Error('Ollama returned no response body');

  const reader = ollamaResponse.body.getReader();
  const decoder = new TextDecoder();
  let fullResponse = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    for (const line of chunk.split('\n').filter((l) => l.trim())) {
      try {
        const parsed = JSON.parse(line) as { message?: { content?: string } };
        if (parsed.message?.content) {
          fullResponse += parsed.message.content;
          onToken(parsed.message.content);
        }
      } catch { /* skip malformed lines */ }
    }
  }

  return fullResponse.trim();
};