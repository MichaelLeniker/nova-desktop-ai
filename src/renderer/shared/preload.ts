import { contextBridge, ipcRenderer } from 'electron';
import type { AuraApi, AuraSettings, OverlayState, ResponsePanelState, UserProfile } from '../../shared/types';

const api: AuraApi = {
  getSettings: () =>
    new Promise<AuraSettings>((resolve, reject) => {
      const attempt = (retries: number): void => {
        ipcRenderer.invoke('settings:get')
          .then(resolve)
          .catch((err) => {
            if (retries > 0) setTimeout(() => attempt(retries - 1), 200);
            else reject(err);
          });
      };
      attempt(5);
    }),

  moveResponseWindow: (x: number, y: number) =>
    ipcRenderer.send('response-window:move', x, y),
    
  startWindowDrag: () =>
    ipcRenderer.send('response-window:start-drag'),
    
  stopWindowDrag: () =>
    ipcRenderer.send('response-window:stop-drag'),
    
  updateSettings: (patch: Partial<AuraSettings>) =>
    ipcRenderer.invoke('settings:update', patch) as Promise<AuraSettings>,

  finishOnboarding: (profile: UserProfile) =>
    ipcRenderer.invoke('onboarding:finish', profile) as Promise<AuraSettings>,

  startActivation: () =>
    ipcRenderer.invoke('activation:start') as Promise<void>,

  cancelActivation: () =>
    ipcRenderer.invoke('activation:cancel') as Promise<void>,

  showPanel: () =>
    ipcRenderer.invoke('panel:show') as Promise<void>,

  quit: () =>
    ipcRenderer.invoke('app:quit') as Promise<void>,

  confirmAction: (actionId: string, accepted: boolean, typedConfirmation?: string) =>
    ipcRenderer.invoke('action:confirm', actionId, accepted, typedConfirmation) as Promise<void>,

  stopSpeaking: () => ipcRenderer.send('tts:stop'),

  setOverlayClickable: (clickable: boolean) =>
    ipcRenderer.send('overlay:set-clickable', clickable),

  dismissResponsePanel: () =>
    ipcRenderer.send('response-panel:dismiss'),

  onOverlayState: (handler: (state: OverlayState) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: OverlayState): void => handler(state);
    ipcRenderer.on('aura:overlay-state', listener);
    return () => ipcRenderer.removeListener('aura:overlay-state', listener);
  },

  onSettingsChanged: (handler: (settings: AuraSettings) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, settings: AuraSettings): void => handler(settings);
    ipcRenderer.on('aura:settings-changed', listener);
    return () => ipcRenderer.removeListener('aura:settings-changed', listener);
  },

  onResponsePanel: (handler) => {
    ipcRenderer.on('nova:response-panel', handler);
  },
};

contextBridge.exposeInMainWorld('aura', api);