export type WakeWordEngine = 'openwakeword' | 'porcupine';

export interface WakeWordStatus {
  enabled: boolean;
  engine: WakeWordEngine;
  modelLoaded: boolean;
}

export const getWakeWordStatus = (): WakeWordStatus => ({
  enabled: false,
  engine: 'openwakeword',
  modelLoaded: false,
});

export const startWakeWordDetection = async (_onDetected: () => void): Promise<void> => {
  throw new Error('Local wake-word engine is not connected yet.');
};

export const stopWakeWordDetection = async (): Promise<void> => {
  return Promise.resolve();
};