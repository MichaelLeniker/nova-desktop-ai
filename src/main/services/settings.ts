import { app } from 'electron';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import type { AuraSettings } from '../../shared/types';

const defaultSettings: AuraSettings = {
  wakeWordEnabled: true,
  voiceEnabled: true,
  proactiveEnabled: true,
  agentModeEnabled: false,
  memoryEnabled: true,
  onboardingComplete: false,
  profile: null,
  searchFolders: [
    { path: join(homedir(), 'Documents'), label: 'Documents', allowed: true },
    { path: join(homedir(), 'Desktop'), label: 'Desktop', allowed: true },
    { path: join(homedir(), 'Downloads'), label: 'Downloads', allowed: true },
  ],
  approvedSearchPaths: [
    join(homedir(), 'Documents'),
    join(homedir(), 'Desktop'),
    join(homedir(), 'Downloads'),
  ],
};

const getSettingsPath = (): string => join(app.getPath('userData'), 'settings.json');

const ensureSettingsFile = async (): Promise<void> => {
  const filePath = getSettingsPath();
  await mkdir(dirname(filePath), { recursive: true });

  try {
    await readFile(filePath, 'utf8');
  } catch {
    await writeFile(filePath, JSON.stringify(defaultSettings, null, 2), 'utf8');
  }
};

export const getSettings = async (): Promise<AuraSettings> => {
  await ensureSettingsFile();
  const raw = await readFile(getSettingsPath(), 'utf8');
  const parsed = JSON.parse(raw) as Partial<AuraSettings>;
  return { ...defaultSettings, ...parsed };
};

export const updateSettings = async (patch: Partial<AuraSettings>): Promise<AuraSettings> => {
  const next = { ...(await getSettings()), ...patch };
  await writeFile(getSettingsPath(), JSON.stringify(next, null, 2), 'utf8');
  return next;
};