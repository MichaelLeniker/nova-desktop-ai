import { BrowserWindow, ipcMain } from 'electron';
import type { AuraSettings, OverlayState, PendingAction, UserProfile, WindowRole } from '../shared/types';
import { createInitialOverlayState, createListeningOverlayState } from './core/conversation';
import { executeConfirmedAction } from './services/actions';
import { getSettings, updateSettings } from './services/settings';
import { stopSpeaking } from './services/tts';
import { hideResponseWindow, getResponseWindow } from './windows/responseWindow';

const windowRoles = new Map<number, WindowRole>();
let overlayState: OverlayState = createInitialOverlayState();
let currentPendingAction: PendingAction | null = null;
let isDraggingWindow = false;

export interface IpcWindowRegistry {
  overlay: BrowserWindow;
  panel: BrowserWindow;
  firstrun: BrowserWindow | null;
  showPanel: () => void;
  quit: () => void;
  getCursor: () => { x: number; y: number; screenW: number; screenH: number };
}

export const registerWindowRole = (window: BrowserWindow, role: WindowRole): void => {
  windowRoles.set(window.webContents.id, role);
  window.on('closed', () => windowRoles.delete(window.webContents.id));
};

export const setPendingAction = (action: PendingAction): void => {
  currentPendingAction = action;
};

const assertSender = (senderId: number, allowed: WindowRole[]): void => {
  const role = windowRoles.get(senderId);
  if (!role || !allowed.includes(role)) {
    throw new Error(`IPC sender not allowed. Role: ${role ?? 'unknown'}`);
  }
};

const broadcastSettings = (windows: BrowserWindow[], settings: AuraSettings): void => {
  for (const win of windows) {
    if (!win.isDestroyed()) win.webContents.send('aura:settings-changed', settings);
  }
};

const sendOverlayState = (overlay: BrowserWindow): void => {
  if (!overlay.isDestroyed()) overlay.webContents.send('aura:overlay-state', overlayState);
};

export const wireIpc = (registry: IpcWindowRegistry): void => {

  ipcMain.handle('settings:get', async (event) => {
    assertSender(event.sender.id, ['overlay', 'panel', 'firstrun']);
    return getSettings();
  });

  ipcMain.handle('settings:update', async (event, patch: Partial<AuraSettings>) => {
    assertSender(event.sender.id, ['panel', 'firstrun']);
    const settings = await updateSettings(patch);
    const wins = [registry.overlay, registry.panel, registry.firstrun].filter(
      (w): w is BrowserWindow => w !== null && !w.isDestroyed(),
    );
    broadcastSettings(wins, settings);
    return settings;
  });

  ipcMain.handle('onboarding:finish', async (event, profile: UserProfile) => {
    assertSender(event.sender.id, ['overlay', 'panel', 'firstrun']);
    try {
      const settings = await updateSettings({
        onboardingComplete: true,
        profile: { ...profile, primaryLanguage: 'English' },
      });
      const wins = [registry.overlay, registry.panel, registry.firstrun].filter(
        (w): w is BrowserWindow => w !== null && !w.isDestroyed(),
      );
      broadcastSettings(wins, settings);
      registry.showPanel();
      if (registry.firstrun && !registry.firstrun.isDestroyed()) {
        setTimeout(() => registry.firstrun?.close(), 1500);
      }
      return settings;
    } catch (err) {
      console.error('onboarding:finish error:', err);
      throw err;
    }
  });

  ipcMain.handle('activation:start', async (event) => {
    assertSender(event.sender.id, ['overlay', 'panel', 'firstrun']);
    const cursor = registry.getCursor();
    overlayState = createListeningOverlayState(cursor.x, cursor.y, cursor.screenW, cursor.screenH);
    registry.overlay.showInactive();
    sendOverlayState(registry.overlay);
  });

  ipcMain.handle('activation:cancel', async (event) => {
    assertSender(event.sender.id, ['overlay', 'panel']);
    overlayState = createInitialOverlayState(overlayState.cursorX, overlayState.cursorY);
    sendOverlayState(registry.overlay);
    registry.overlay.hide();
  });

  ipcMain.handle('panel:show', async (event) => {
    assertSender(event.sender.id, ['overlay', 'panel', 'firstrun']);
    registry.showPanel();
  });

  ipcMain.handle('app:quit', async (event) => {
    assertSender(event.sender.id, ['panel']);
    registry.quit();
  });

  ipcMain.handle(
    'action:confirm',
    async (_event, actionId: string, accepted: boolean, typedConfirmation?: string) => {
      // No sender check here — this can legitimately come from the response window
      if (!currentPendingAction || currentPendingAction.id !== actionId) {
        console.warn('No matching pending action found for id:', actionId);
        return;
      }
      const action = currentPendingAction;
      currentPendingAction = null;
      if (!accepted) { console.log('User declined action'); return; }
      try {
        await executeConfirmedAction(action, typedConfirmation);
      } catch (err) {
        console.error('Action execution failed:', err);
        throw err;
      }
    },
  );

  ipcMain.on('tts:stop', () => {
    stopSpeaking();
  });

  ipcMain.on('response-panel:dismiss', () => {
    hideResponseWindow();
  });

  // ── Window dragging ─────────────────────────────────────────────────────────
  // During drag: move window freely to follow cursor
  ipcMain.on('response-window:move', (_event, screenX: number, screenY: number) => {
    if (!isDraggingWindow) return;
    const rw = getResponseWindow();
    if (!rw || rw.isDestroyed()) return;
    const PANEL_W = 300;
    // Follow cursor during drag (offset so cursor is in header area)
    rw.setPosition(screenX - PANEL_W / 2, screenY - 10, false);
  });

  // On drag start: just mark as dragging
  ipcMain.on('response-window:start-drag', () => {
    isDraggingWindow = true;
  });

  // On drag end: snap to nearest corner using actual cursor position
  ipcMain.on('response-window:stop-drag', () => {
    isDraggingWindow = false;
    const rw = getResponseWindow();
    if (!rw || rw.isDestroyed()) return;
  
    const { screen } = require('electron') as typeof import('electron');
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor);
    const wa = display.workArea;
  
    const PANEL_W = 300;
    const MARGIN = 16;
  
    // Use actual rendered height so bottom snap lands correctly
    const bounds = rw.getBounds();
    const PANEL_H = bounds.height > 50 ? bounds.height : 300;
  
    const snapLeft = cursor.x < wa.x + wa.width / 2;
    const snapTop = cursor.y < wa.y + wa.height / 2;
  
    const finalX = snapLeft
      ? wa.x + MARGIN
      : wa.x + wa.width - PANEL_W - MARGIN;
  
    const finalY = snapTop
      ? wa.y + MARGIN
      : Math.max(wa.y + MARGIN, wa.y + wa.height - PANEL_H - MARGIN);
  
    console.log(`Drag snap: cursor(${cursor.x},${cursor.y}) workArea(${wa.x},${wa.y},${wa.width}x${wa.height}) panelH:${PANEL_H} -> (${finalX},${finalY}) snapTop:${snapTop}`);
  
    rw.setPosition(finalX, finalY, false);
  });

  // Always click-through unless panel is visible
  ipcMain.on('overlay:set-clickable', (event, clickable: boolean) => {
    try { assertSender(event.sender.id, ['overlay']); } catch { return; }
    if (!registry.overlay.isDestroyed()) {
      registry.overlay.setIgnoreMouseEvents(!clickable, { forward: true });
    }
  });
};