import { BrowserWindow, screen } from 'electron';
import { join } from 'node:path';
import { is } from '@electron-toolkit/utils';
import type { Corner } from '../../shared/types';

let responseWindow: BrowserWindow | null = null;

const PANEL_WIDTH = 300;
const PANEL_MARGIN = 16;

export const getOrCreateResponseWindow = async (): Promise<BrowserWindow> => {
  if (responseWindow && !responseWindow.isDestroyed()) {
    return responseWindow;
  }

  responseWindow = new BrowserWindow({
    width: PANEL_WIDTH,
    height: 400,
    show: false,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: true,
    transparent: true,
    hasShadow: true,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (process.platform === 'darwin') {
    responseWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    responseWindow.setAlwaysOnTop(true, 'screen-saver');
  }

  responseWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  responseWindow.webContents.on('will-navigate', (e) => e.preventDefault());

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    await responseWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/response/index.html`);
  } else {
    await responseWindow.loadFile(join(__dirname, '../renderer/response/index.html'));
  }

  return responseWindow;
};

export const showResponseWindow = (corner: Corner): void => {
  if (!responseWindow || responseWindow.isDestroyed()) return;

  const display = screen.getPrimaryDisplay();
  const { width: sw, height: sh } = display.workArea;
  const { x: wx, y: wy } = display.workArea;

  let x: number;
  let y: number;

  if (corner === 'top-right') {
    x = wx + sw - PANEL_WIDTH - PANEL_MARGIN;
    y = wy + PANEL_MARGIN;
  } else if (corner === 'top-left') {
    x = wx + PANEL_MARGIN;
    y = wy + PANEL_MARGIN;
  } else if (corner === 'bottom-right') {
    x = wx + sw - PANEL_WIDTH - PANEL_MARGIN;
    y = wy + sh - 400 - PANEL_MARGIN;
  } else {
    x = wx + PANEL_MARGIN;
    y = wy + sh - 400 - PANEL_MARGIN;
  }

  responseWindow.setPosition(x, y, false);
  responseWindow.showInactive();
};

export const hideResponseWindow = (): void => {
  if (!responseWindow || responseWindow.isDestroyed()) return;
  responseWindow.hide();
};

export const sendToResponseWindow = (channel: string, data: unknown): void => {
  if (!responseWindow || responseWindow.isDestroyed()) return;
  if (!responseWindow.isVisible()) return;
  responseWindow.webContents.send(channel, data);
};

export const getResponseWindow = (): BrowserWindow | null => responseWindow;