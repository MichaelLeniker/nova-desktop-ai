import { app, BrowserWindow, Menu, nativeImage, screen, Tray } from 'electron';
import { join } from 'node:path';
import { rmSync, readdirSync } from 'node:fs';
import { electronApp, optimizer } from '@electron-toolkit/utils';
import { createFirstRunWindow } from './windows/firstrun';
import { createOverlayWindow } from './windows/overlay';
import { createPanelWindow } from './windows/panel';
import {
  getOrCreateResponseWindow,
  showResponseWindow,
  hideResponseWindow,
  getResponseWindow,
} from './windows/responseWindow';
import { registerWindowRole, wireIpc, setPendingAction } from './ipc';
import { registerActivationHotkey, unregisterActivationHotkey } from './services/hotkey';
import { getSettings } from './services/settings';
import { startRecording, stopRecording, deleteRecording, transcribeAudio } from './services/audio';
import { getSmartCorner } from './core/response-router';
import { classifyIntent, extractMemoryFromStatement } from './core/intent';
import { evaluateActionSafety, createPendingAction } from './core/safety';
import { extractAppNameFromTranscript } from './core/appNameExtractor';
import {
  addUserTurn,
  addAssistantTurn,
  clearSession,
  getMemoryFactsForPrompt,
} from './core/session';
import { saveMemoryFact, closeDb } from './services/memory';
import {
  isModelDownloaded,
  isVisionModelDownloaded,
  isVisionCliAvailable,
  downloadModel,
  downloadVisionModel,
  streamChat,
  startOllama,
  stopOllama,
} from './services/llm';
import {
  captureEphemeralScreenshots,
  captureCursorContextScreenshot,
  releaseEphemeralScreenshots,
  getActiveAppName,
} from './services/capture';
import { searchApprovedFolders, formatSearchResultsForPrompt } from './services/search';
import { speak, stopSpeaking } from './services/tts';
import type { EphemeralScreenshot } from '../shared/types';

// ── State ─────────────────────────────────────────────────────────────────────
let tray: Tray | null = null;
let overlayWindow: BrowserWindow | null = null;
let panelWindow: BrowserWindow | null = null;
let firstRunWindow: BrowserWindow | null = null;
let isListening = false;
let autoStopTimer: NodeJS.Timeout | null = null;
let guideTopic: string | null = null;

// ── Profile helper ────────────────────────────────────────────────────────────
const getProfile = async (): Promise<{
  name: string;
  useIntent: string;
  skillLevel: string;
  primaryLanguage: string;
}> => {
  const settings = await getSettings();
  const name = settings.profile?.name?.trim() ?? '';
  const isPlaceholder = !name || name === 'Friend' || name === 'there';
  console.log('[Profile] name from settings:', name, '| is placeholder:', isPlaceholder);
  return {
    name: isPlaceholder ? 'there' : name,
    useIntent: settings.profile?.useIntent ?? 'mixed',
    skillLevel: settings.profile?.skillLevel ?? 'comfortable',
    primaryLanguage: 'English',
  };
};

// ── Tray icon ─────────────────────────────────────────────────────────────────
const trayIcon = (): Electron.NativeImage => {
  const iconPath = app.isPackaged
    ? join(process.resourcesPath, 'tray-icon.png')
    : join(process.cwd(), 'assets', 'tray-icon.png');

  try {
    const img = nativeImage.createFromPath(iconPath);
    if (!img.isEmpty()) {
      img.setTemplateImage(true);
      return img.resize({ width: 16, height: 16 });
    }
  } catch { /* fall through */ }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="22" height="22">
    <text x="11" y="17" font-family="Helvetica" font-size="15" font-weight="bold"
      text-anchor="middle" fill="black">N</text>
  </svg>`;
  const img = nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
  );
  img.setTemplateImage(true);
  return img;
};

// ── Panel helpers ─────────────────────────────────────────────────────────────
const showPanel = (): void => {
  if (!panelWindow || !tray) return;
  const trayBounds = tray.getBounds();
  const panelBounds = panelWindow.getBounds();
  const display = screen.getDisplayNearestPoint({ x: trayBounds.x, y: trayBounds.y });
  const x = Math.round(trayBounds.x + trayBounds.width / 2 - panelBounds.width / 2);
  const y =
    process.platform === 'darwin'
      ? Math.round(trayBounds.y + trayBounds.height + 6)
      : Math.round(display.workArea.y + display.workArea.height - panelBounds.height - 12);
  panelWindow.setPosition(x, y, false);
  if (process.platform === 'darwin') {
    app.show();
    app.focus({ steal: true });
  }
  panelWindow.show();
  panelWindow.focus();
};

const getCursor = (): { x: number; y: number; screenW: number; screenH: number } => {
  const point = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(point);
  return {
    x: point.x - display.bounds.x,
    y: point.y - display.bounds.y,
    screenW: display.bounds.width,
    screenH: display.bounds.height,
  };
};

// ── Overlay ───────────────────────────────────────────────────────────────────
const sendOverlayState = (state: object): void => {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  overlayWindow.webContents.send('aura:overlay-state', state);
  overlayWindow.setIgnoreMouseEvents(true, { forward: true });
};

const showProcessing = (text = 'Thinking…'): void => {
  const cursor = getCursor();
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.showInactive();
  sendOverlayState({
    visible: true, orbState: 'processing',
    cursorX: cursor.x, cursorY: cursor.y,
    panel: null,
    micro: { id: crypto.randomUUID(), text, x: cursor.x + 18, y: cursor.y },
    proactive: null,
  });
};

const hideOverlay = (): void => {
  sendOverlayState({
    visible: false, orbState: 'idle', cursorX: 0, cursorY: 0,
    panel: null, micro: null, proactive: null,
  });
  setTimeout(() => {
    if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();
  }, 300);
};

// ── Response window ───────────────────────────────────────────────────────────
const sendToResponseWindow = (data: unknown): void => {
  const rw = getResponseWindow();
  if (rw && !rw.isDestroyed()) {
    rw.webContents.send('nova:response-panel', data);
  }
};

// ── Answer handler ────────────────────────────────────────────────────────────
const streamAnswerToPanel = async (
  transcript: string,
  screenshots: EphemeralScreenshot[],
): Promise<void> => {
  const cursor = getCursor();
  const corner = getSmartCorner(cursor.x, cursor.y, cursor.screenW, cursor.screenH);
  const panelId = crypto.randomUUID();
  let fullText = '';

  const respWin = await getOrCreateResponseWindow();
  showResponseWindow(corner);
  respWin.webContents.send('nova:response-panel', {
    id: panelId, corner, title: 'Nova', summary: '',
    steps: [], action: null, voiceActive: false,
  });
  sendOverlayState({
    visible: false, orbState: 'idle', cursorX: cursor.x, cursorY: cursor.y,
    panel: null, micro: null, proactive: null,
  });
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();

  addUserTurn(transcript);

  const activeApp = await getActiveAppName();
  console.log('Active app:', activeApp);

  try {
    await streamChat(
      {
        profile: await getProfile(),
        facts: getMemoryFactsForPrompt(),
        activeApp,
        mode: 'answer',
        transcript,
        screenshots,
      },
      (token) => {
        fullText += token;
        sendToResponseWindow({
          id: panelId, corner, title: 'Nova',
          summary: fullText, steps: [], action: null, voiceActive: false,
        });
      },
    );

    addAssistantTurn(fullText, transcript);

    const currentSettings = await getSettings();
if (currentSettings.voiceEnabled && fullText.trim()) {
  speak(fullText).catch(console.error);
}
  } catch (err) {
    console.error('AI response error:', err);
    sendToResponseWindow({
      id: panelId, corner, title: 'Nova',
      summary: 'Sorry, I had trouble answering that. Please try again.',
      steps: [], action: null, voiceActive: false,
    });
  } finally {
    releaseEphemeralScreenshots(screenshots);
  }
};

// ── Search handler ────────────────────────────────────────────────────────────
const handleSearchRequest = async (transcript: string): Promise<void> => {
  const cursor = getCursor();
  const corner = getSmartCorner(cursor.x, cursor.y, cursor.screenW, cursor.screenH);
  const panelId = crypto.randomUUID();

  sendOverlayState({
    visible: true, orbState: 'processing', cursorX: cursor.x, cursorY: cursor.y,
    panel: null,
    micro: { id: crypto.randomUUID(), text: 'Looking through your files…', x: cursor.x + 18, y: cursor.y },
    proactive: null,
  });

  const settings = await getSettings();
  const approvedPaths = settings.approvedSearchPaths ?? [];
  const outcome = await searchApprovedFolders(transcript, approvedPaths);
  const resultsSummary = formatSearchResultsForPrompt(outcome);

  console.log(`Nova Search: ${outcome.matchedResults.length} direct match(es)`);
  console.log('Search paths:', approvedPaths);
  console.log('Search results:', outcome.matchedResults.map((r) => r.name));

  const searchPrompt = `The user asked: "${transcript}"

${resultsSummary}

List the specific files found and which folder they are in. Be direct and factual — just report what was found. Do not evaluate whether the files seem legitimate. Keep the response to 2-3 sentences.`;

  const respWin = await getOrCreateResponseWindow();
  showResponseWindow(corner);
  respWin.webContents.send('nova:response-panel', {
    id: panelId, corner, title: 'Nova', summary: '',
    steps: [], action: null, voiceActive: false,
  });
  sendOverlayState({
    visible: false, orbState: 'idle', cursorX: cursor.x, cursorY: cursor.y,
    panel: null, micro: null, proactive: null,
  });
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();

  const activeApp = await getActiveAppName();
  let fullText = '';

  try {
    await streamChat(
      {
        profile: await getProfile(),
        facts: getMemoryFactsForPrompt(),
        activeApp,
        mode: 'search',
        transcript: searchPrompt,
        screenshots: [],
      },
      (token) => {
        fullText += token;
        sendToResponseWindow({
          id: panelId, corner, title: 'Nova',
          summary: fullText, steps: [], action: null, voiceActive: false,
        });
      },
    );
  } catch (err) {
    console.error('Search response error:', err);
    sendToResponseWindow({
      id: panelId, corner, title: 'Nova',
      summary: 'Sorry, I had trouble searching your files. Please try again.',
      steps: [], action: null, voiceActive: false,
    });
  }
};

// ── Guide handler ─────────────────────────────────────────────────────────────
const handleGuideRequest = async (transcript: string): Promise<void> => {
  const cursor = getCursor();
  const corner = getSmartCorner(cursor.x, cursor.y, cursor.screenW, cursor.screenH);
  const panelId = crypto.randomUUID();

  guideTopic = transcript;

  const respWin = await getOrCreateResponseWindow();
  showResponseWindow(corner);
  respWin.webContents.send('nova:response-panel', {
    id: panelId, corner, title: 'Nova',
    summary: 'Analyzing your setup…',
    steps: [], action: null, voiceActive: false,
  });
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();

  // Scan installed apps
  const installedApps: string[] = [];
  for (const dir of ['/Applications', '/System/Applications']) {
    try {
      readdirSync(dir)
        .filter((f) => f.endsWith('.app'))
        .forEach((f) => installedApps.push(f.replace('.app', '')));
    } catch { /* skip */ }
  }

  const browsers = installedApps.filter((a) =>
    ['Safari', 'Google Chrome', 'Firefox', 'Arc', 'Brave Browser', 'Microsoft Edge', 'Opera'].includes(a),
  );

  // Get active app and capture screen once
  const activeApp = await getActiveAppName();
  let screenDescription = `Active app: ${activeApp}.`;

  const guideShots: EphemeralScreenshot[] = [];
  try {
    const shots = await captureEphemeralScreenshots();
    const firstShot = shots[0];
    if (firstShot && isVisionModelDownloaded() && isVisionCliAvailable()) {
      guideShots.push(firstShot);
      let visionText = '';
      await streamChat(
        {
          profile: await getProfile(),
          facts: [],
          activeApp,
          mode: 'answer',
          transcript: 'What app, website, or window is on screen? Name it specifically.',
          screenshots: guideShots,
        },
        (token) => { visionText += token; },
      );
      if (visionText.trim()) {
        screenDescription = `Active app: ${activeApp}. ${visionText.trim()}`;
      }
    }
    releaseEphemeralScreenshots(shots);
  } catch (err) {
    console.error('Guide vision failed:', err);
  }
  releaseEphemeralScreenshots(guideShots);

  const planPrompt = `The user wants to: "${transcript}"

Active app right now: ${activeApp}
Installed browsers: ${browsers.length > 0 ? browsers.join(' or ') : 'Safari'}
Installed apps: ${installedApps.slice(0, 25).join(', ')}
Screen: ${screenDescription}

Write 3-5 numbered steps. Rules:
- Sound human, not robotic. Short sentences.
- Skip obvious details (don't say "press Enter", "click the address bar", "using your mouse")
- If a browser is needed, write "${browsers.length > 0 ? browsers.join(' or ') : 'Safari'}" not just one option
- If the active app is already the right one, skip "open X" step
- Never suggest Claude/Nova can do things like send email — route to correct apps

Example of good steps for "send email in Gmail":
1. Open Gmail in ${browsers.length > 0 ? browsers[0] : 'Safari'} — go to gmail.com
2. Click "Compose" (top left, blue button)
3. Fill in recipient, subject, and your message
4. Hit Send

Now write steps for: "${transcript}"
Output only the numbered steps, nothing else:`;

  let planText = '';
  try {
    await streamChat(
      {
        profile: await getProfile(),
        facts: getMemoryFactsForPrompt(),
        activeApp,
        mode: 'guide',
        transcript: planPrompt,
        screenshots: [],
      },
      (token) => { planText += token; },
    );

    const stepLines = planText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^\d+\./.test(l))
      .map((l) => l.replace(/^\d+\.\s*/, '').trim())
      .filter((l) => l.length > 0);

    if (stepLines.length === 0) {
      respWin.webContents.send('nova:response-panel', {
        id: panelId, corner, title: 'Nova',
        summary: "I couldn't plan those steps. Please be more specific.",
        steps: [], action: null, voiceActive: false,
      });
      return;
    }

    // Clean up summary title
    const displayTopic = transcript
      .replace(/^how do i /i, '')
      .replace(/^how can i /i, '')
      .replace(/^how to /i, '')
      .replace(/^help me /i, '')
      .replace(/\?$/, '')
      .trim();

    respWin.webContents.send('nova:response-panel', {
      id: panelId, corner, title: 'Nova',
      summary: `Here's how to ${displayTopic}:`,
      steps: stepLines,
      action: null, voiceActive: false,
    });

    addUserTurn(transcript);
    addAssistantTurn(planText, transcript);

    const currentSettings = await getSettings();
    if (currentSettings.voiceEnabled && stepLines.length > 0) {
      // Speak all steps naturally with pauses between them
      const fullSpeech = stepLines
        .map((step, i) => `Step ${i + 1}: ${step}`)
        .join('. ');
      speak(fullSpeech).catch(console.error);
    }
  } catch (err) {
    console.error('Guide plan error:', err);
    respWin.webContents.send('nova:response-panel', {
      id: panelId, corner, title: 'Nova',
      summary: 'Sorry, I had trouble planning those steps. Please try again.',
      steps: [], action: null, voiceActive: false,
    });
  }
};

// handleAgentRequest
const handleAgentRequest = async (
  transcript: string,
  screenshots: EphemeralScreenshot[],
): Promise<void> => {
  const cursor = getCursor();
  const corner = getSmartCorner(cursor.x, cursor.y, cursor.screenW, cursor.screenH);
  const panelId = crypto.randomUUID();

  releaseEphemeralScreenshots(screenshots);

  const stripBrowserFromQuery = (q: string): string =>
    q
      .replace(/\s+in\s+(google\s+chrome|safari|firefox|arc|brave|chrome|opera)\s*$/i, '')
      .replace(/\s+on\s+(google\s+chrome|safari|firefox|arc|brave|chrome|opera)\s*$/i, '')
      .replace(/\s+using\s+(google\s+chrome|safari|firefox|arc|brave|chrome|opera)\s*$/i, '')
      .trim();

  // If transcript is primarily a search request (not an app-open command),
  // route directly to browser search without trying to open an app
  const isSearchFirst = /\b(?:look up|search for|google|find|check)\b/i.test(transcript) &&
    !/^(?:open|launch|start|go into|enter)\s/i.test(transcript.trim());

  if (isSearchFirst) {
    const queryMatch = transcript.match(
      /(?:look up|search for|google|find|check)\s+(?:the\s+)?(.+?)(?:\s+(?:in|on|using)\s+[\w\s]+)?$/i,
    );
    const rawQuery = queryMatch?.[1]?.trim();
    const cleanQuery = rawQuery ? stripBrowserFromQuery(rawQuery) : undefined;

    if (cleanQuery) {
      const pendingAction = createPendingAction(
        'search',
        `Search for "${cleanQuery}" in Chrome`,
        { appName: 'Google Chrome', query: cleanQuery, browser: 'Google Chrome' },
      );
      if (pendingAction) {
        setPendingAction(pendingAction);
        const respWin = await getOrCreateResponseWindow();
        showResponseWindow(corner);
        respWin.webContents.send('nova:response-panel', {
          id: panelId, corner, title: 'Nova',
          summary: `Search for "${cleanQuery}" in Chrome?`,
          steps: [], action: pendingAction, voiceActive: false,
        });
        if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();
        return;
      }
    }
  }

  // Otherwise: extract the app name and optionally a search query
  const directAppName = extractAppNameFromTranscript(transcript);

  if (directAppName) {
    console.log(`Direct app-open: "${directAppName}"`);

    // Check if there's a search action after the app name
    const searchMatch = transcript.match(
      /\b(?:search|look up|find|google|check)\s+(?:for\s+)?([^.]+?)(?:\s*\.)?$/i,
    );
    const rawSearchQuery = searchMatch?.[1]?.trim();
    // Remove the app name itself if it leaked into the query
    const cleanSearchQuery = rawSearchQuery
      ? stripBrowserFromQuery(rawSearchQuery)
          .replace(new RegExp(`^${directAppName}\\s+and\\s+(?:search|look up|find)\\s+(?:for\\s+)?`, 'i'), '')
          .trim()
      : undefined;

    const description = cleanSearchQuery
      ? `Open ${directAppName} and search for "${cleanSearchQuery}"`
      : `Open ${directAppName}`;

    const payload = cleanSearchQuery
      ? { appName: directAppName, query: cleanSearchQuery, browser: directAppName }
      : { appName: directAppName };

    const actionType = cleanSearchQuery ? 'search' : 'open';
    const pendingAction = createPendingAction(actionType, description, payload);

    if (!pendingAction) {
      const safety = evaluateActionSafety('open', description);
      const respWin = await getOrCreateResponseWindow();
      showResponseWindow(corner);
      respWin.webContents.send('nova:response-panel', {
        id: panelId, corner, title: 'Nova',
        summary: safety.reason, steps: [], action: null, voiceActive: false,
      });
      if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();
      return;
    }

    setPendingAction(pendingAction);
    const respWin = await getOrCreateResponseWindow();
    showResponseWindow(corner);
    respWin.webContents.send('nova:response-panel', {
      id: panelId, corner, title: 'Nova',
      summary: description,
      steps: [], action: pendingAction, voiceActive: false,
    });
    if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();
    return;
  }

  // No app detected
  const respWin = await getOrCreateResponseWindow();
  showResponseWindow(corner);
  respWin.webContents.send('nova:response-panel', {
    id: panelId, corner, title: 'Nova',
    summary: "I can open apps for you — just say 'open [app name]'.",
    steps: [], action: null, voiceActive: false,
  });
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();
};

// ── Screen question detection ─────────────────────────────────────────────────
const looksLikeScreenQuestion = (text: string): boolean =>
  [/\bwhere is\b/i, /\bwhat does this\b/i, /\bon (my |the )?screen\b/i,
   /\bwhat can you see\b/i, /\bwhat do you see\b/i, /\bwhat('s| is) on my screen\b/i,
   /\bshow\b/i, /\bthis (error|button|page|app|window|text|image)\b/i, /\blook at\b/i,
  ].some((p) => p.test(text));

const isThisAndThatRequest = (text: string): boolean =>
  [/\bwhat is this\b/i, /\bwhat('s| is) that\b/i, /\bexplain this\b/i,
   /\bcan you explain this\b/i, /\bfix this\b/i, /\bwhat does this mean\b/i,
   /\bwhat does this say\b/i, /\btranslate this\b/i, /\bsummarise this\b/i,
   /\bsummarize this\b/i, /\bwhat('s| is) here\b/i, /\bwhat am i looking at\b/i,
   /\bwhat('s| is) this\b/i,
  ].some((p) => p.test(text));

// ── Main activation loop ──────────────────────────────────────────────────────
const stopListening = (): void => {
  if (!isListening) return;
  isListening = false;

  if (autoStopTimer) {
    clearTimeout(autoStopTimer);
    autoStopTimer = null;
  }

  showProcessing('Thinking…');

  stopRecording()
    .then((result) => {
      if (!result || result.durationMs < 500) {
        console.log('Recording too short, ignoring');
        hideOverlay();
        if (result) deleteRecording(result.filePath);
        return undefined;
      }

      console.log(`Recording stopped: ${result.durationMs}ms — transcribing...`);

      return transcribeAudio(result.filePath).then(async (transcript) => {
        if (!transcript.text) {
          console.log('No speech detected');
          hideOverlay();
          return;
        }

        console.log(`Transcript: "${transcript.text}"`);

        const intent = classifyIntent(transcript.text);
        console.log(`Classified intent: ${intent}`);

        const memoryFact = extractMemoryFromStatement(transcript.text);
        if (memoryFact) {
          saveMemoryFact(memoryFact, 'user-statement');
          console.log(`Memory saved: "${memoryFact}"`);
        }

        if (intent === 'search') return handleSearchRequest(transcript.text);
        if (intent === 'guide') return handleGuideRequest(transcript.text);

        const settings = await getSettings();

        if (intent === 'agent') {
          if (!settings.agentModeEnabled) {
            return streamAnswerToPanel('Agent mode is off. Enable it in Nova settings.', []);
          }
          showProcessing('Figuring out what to do…');
          const quickAppCheck = extractAppNameFromTranscript(transcript.text);
          if (quickAppCheck) return handleAgentRequest(transcript.text, []);
          let agentShots: EphemeralScreenshot[] = [];
          try { agentShots = await captureEphemeralScreenshots(); } catch { /* ignore */ }
          return handleAgentRequest(transcript.text, agentShots);
        }

        let screenshots: EphemeralScreenshot[] = [];

        if (
          (looksLikeScreenQuestion(transcript.text) || isThisAndThatRequest(transcript.text)) &&
          isVisionModelDownloaded()
        ) {
          showProcessing('Looking at your screen…');
          try {
            if (isThisAndThatRequest(transcript.text)) {
              const c = getCursor();
              const shot = await captureCursorContextScreenshot(c.x, c.y, c.screenW, c.screenH);
              screenshots = shot ? [shot] : await captureEphemeralScreenshots();
            } else {
              screenshots = await captureEphemeralScreenshots();
            }
          } catch (err) {
            console.error('Screenshot capture failed:', err);
          }
        }

        showProcessing('Thinking…');
        return streamAnswerToPanel(transcript.text, screenshots);
      });
    })
    .catch((err) => {
      console.error('Error during transcription:', err);
      const error = err as { message?: string };
      const c = getCursor();
      const corner = getSmartCorner(c.x, c.y, c.screenW, c.screenH);
      getOrCreateResponseWindow().then((respWin) => {
        showResponseWindow(corner);
        respWin.webContents.send('nova:response-panel', {
          id: crypto.randomUUID(), corner, title: 'Nova',
          summary: `Error: ${error.message?.slice(0, 150) ?? 'Unknown error'}`,
          steps: [], action: null, voiceActive: false,
        });
        if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.hide();
      }).catch(console.error);
    });
};

const activateListening = (): void => {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;

  stopSpeaking();
  hideResponseWindow();

  if (isListening) {
    stopListening();
    return;
  }

  isListening = true;
  const cursor = getCursor();

  try {
    startRecording();
    console.log('Microphone recording started');
  } catch (err) {
    console.error('Failed to start recording:', err);
    isListening = false;
    return;
  }

  overlayWindow.showInactive();
  sendOverlayState({
    visible: true, orbState: 'listening',
    cursorX: cursor.x, cursorY: cursor.y,
    panel: null,
    micro: { id: crypto.randomUUID(), text: 'Listening…', x: cursor.x + 18, y: cursor.y },
    proactive: null,
  });

  autoStopTimer = setTimeout(() => {
    console.log('Auto-stopping after 30 seconds');
    stopListening();
  }, 30000);
};

// ── Tray ──────────────────────────────────────────────────────────────────────
const createTray = (): void => {
  tray = new Tray(trayIcon());
  tray.setToolTip('Nova');
  tray.on('click', () => {
    if (panelWindow && panelWindow.isVisible()) {
      panelWindow.hide();
    } else {
      showPanel();
    }
  });
  tray.on('right-click', () => {
    tray?.popUpContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open Nova', click: showPanel },
        { type: 'separator' },
        { label: 'Quit Nova', click: () => app.quit() },
      ]),
    );
  });
};

// ── Models ────────────────────────────────────────────────────────────────────
const ensureModelsReady = async (): Promise<void> => {
  if (!isModelDownloaded()) {
    await downloadModel((p) => { if (p % 10 === 0) console.log(`Model: ${p}%`); });
  } else {
    console.log('Text AI model ready');
  }
  if (!isVisionModelDownloaded()) {
    console.log('Downloading vision AI model (~5GB)...');
    await downloadVisionModel((p) => { if (p % 10 === 0) console.log(`Vision: ${p}%`); });
  } else {
    console.log('Vision AI model ready');
  }
};

// ── Bootstrap ─────────────────────────────────────────────────────────────────
const bootstrap = async (): Promise<void> => {
  app.setPath('userData', join(app.getPath('appData'), 'aura-app'));

  for (const subdir of ['Cache', 'Shared Dictionary']) {
    try {
      rmSync(join(app.getPath('userData'), subdir), { recursive: true, force: true });
    } catch { /* ignore */ }
  }

  if (app.isPackaged) {
    const unpackedModules = join(process.resourcesPath, 'app.asar.unpacked', 'node_modules');
    const cur = process.env['NODE_PATH'] ?? '';
    process.env['NODE_PATH'] = cur ? `${unpackedModules}:${cur}` : unpackedModules;
  }

  process.env['PATH'] = [
    '/opt/homebrew/bin', '/usr/local/bin', '/opt/homebrew/sbin', '/usr/local/sbin',
    process.env['PATH'] ?? '',
  ].join(':');

  electronApp.setAppUserModelId('com.nova.desktop');
  if (process.platform === 'darwin') app.dock?.hide();
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w));

  createTray();

  overlayWindow = await createOverlayWindow();
  panelWindow = await createPanelWindow();
  registerWindowRole(overlayWindow, 'overlay');
  registerWindowRole(panelWindow, 'panel');

  const settings = await getSettings();
  if (!settings.onboardingComplete) {
    firstRunWindow = await createFirstRunWindow();
    registerWindowRole(firstRunWindow, 'firstrun');
  }

  wireIpc({
    overlay: overlayWindow,
    panel: panelWindow,
    firstrun: firstRunWindow,
    showPanel,
    quit: () => app.quit(),
    getCursor,
  });

  await getOrCreateResponseWindow();
  registerActivationHotkey(activateListening);

  startOllama().catch((err) => console.error('Ollama start failed:', err));
  ensureModelsReady().catch((err) => console.error('Model download failed:', err));
};

// ── Lifecycle ─────────────────────────────────────────────────────────────────
app.whenReady().then(bootstrap).catch((error) => {
  console.error('Bootstrap error:', error);
  app.quit();
});

app.on('window-all-closed', () => {
  // Tray app — do not quit when windows close
});

app.on('will-quit', () => {
  unregisterActivationHotkey();
  clearSession();
  closeDb();
  stopOllama();
});