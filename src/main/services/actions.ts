import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { PendingAction } from '../../shared/types';

const execFileAsync = promisify(execFile);

export const executeConfirmedAction = async (
  action: PendingAction,
  _typedConfirmation?: string,
): Promise<void> => {
  console.log('[Action] Executing:', action.type, action.payload);

  if (action.type === 'open') {
    const appName = action.payload?.appName as string | undefined;
    if (!appName) throw new Error('No app name provided');

    // Use macOS `open` command — works for any installed app, no native modules needed
    try {
      // First try opening by app name directly
      await execFileAsync('open', ['-a', appName]);
      console.log('[Action] Opened app:', appName);
    } catch {
      // Fallback: try opening as a URL or file
      await execFileAsync('open', [appName]);
    }
    return;
  }

  if (action.type === 'search') {
    const query = action.payload?.query as string | undefined;
    const browser = action.payload?.browser as string | undefined ?? 'Google Chrome';
    if (!query) throw new Error('No search query provided');

    const encodedQuery = encodeURIComponent(query);
    const url = `https://www.google.com/search?q=${encodedQuery}`;

    try {
      await execFileAsync('open', ['-a', browser, url]);
    } catch {
      // Fallback to default browser
      await execFileAsync('open', [url]);
    }
    console.log('[Action] Searched:', query);
    return;
  }

  throw new Error(`Unknown action type: ${action.type}`);
};