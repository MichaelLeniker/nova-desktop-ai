import { BrowserWindow } from 'electron';
import { join } from 'node:path';
import { is } from '@electron-toolkit/utils';

export const createFirstRunWindow = async (): Promise<BrowserWindow> => {
  const window = new BrowserWindow({
    width: 520,
    height: 580,
    center: true,
    resizable: false,
    frame: false,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (e) => e.preventDefault());

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    await window.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/firstrun/index.html`);
  } else {
    await window.loadFile(join(__dirname, '../renderer/firstrun/index.html'));
  }

  return window;
};