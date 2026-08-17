import { globalShortcut } from 'electron';

export const registerActivationHotkey = (onActivate: () => void): void => {
  globalShortcut.unregister('Alt+Space');
  globalShortcut.register('Alt+Space', onActivate);
};

export const unregisterActivationHotkey = (): void => {
  globalShortcut.unregister('Alt+Space');
};