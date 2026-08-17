import { BrowserWindow } from 'electron';
import { join } from 'node:path';
import { is } from '@electron-toolkit/utils';

export const createPanelWindow = async (): Promise<BrowserWindow> => {
  const window = new BrowserWindow({
    width: 300,
    height: 520,
    show: false,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (process.platform === 'darwin') {
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    window.setAlwaysOnTop(true, 'floating');
  }

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (e) => e.preventDefault());

  let blurTimer: NodeJS.Timeout | null = null;

  window.on('blur', () => {
    if (!window.isDestroyed()) {
      blurTimer = setTimeout(() => {
        if (!window.isDestroyed() && !window.isFocused()) {
          window.hide();
        }
      }, 150);
    }
  });

  window.on('focus', () => {
    if (blurTimer) {
      clearTimeout(blurTimer);
      blurTimer = null;
    }
  });

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    await window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/panel/index.html`);
  } else {
    await window.loadFile(join(__dirname, '../renderer/panel/index.html'));
  }

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    await window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/panel/index.html`);
  } else {
    await window.loadFile(join(__dirname, '../renderer/panel/index.html'));
  }
  
  // Reset zoom and prevent user from zooming the settings panel
  window.webContents.setZoomLevel(0);
  window.webContents.setZoomFactor(1);
  window.webContents.on('zoom-changed', () => {
    window.webContents.setZoomFactor(1);
  });

  return window;
};