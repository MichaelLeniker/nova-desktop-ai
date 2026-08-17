import { desktopCapturer, screen } from 'electron';
import type { EphemeralScreenshot } from '../../shared/types';

const MAX_CAPTURE_WIDTH = 1280;
const MAX_CAPTURE_HEIGHT = 800;

// Size of the cropped region around the cursor for "show and tell"
// context-aware capture. 600×400 gives enough context to understand
// what the user is pointing at without overwhelming the vision model
// with irrelevant parts of the screen.
const CURSOR_CROP_WIDTH = 600;
const CURSOR_CROP_HEIGHT = 400;

export const captureEphemeralScreenshots = async (): Promise<EphemeralScreenshot[]> => {
  const displays = screen.getAllDisplays();
  const primaryWidth = displays[0]?.size.width ?? 1280;
  const primaryHeight = displays[0]?.size.height ?? 800;

  const aspectRatio = primaryWidth / primaryHeight;
  let thumbWidth = MAX_CAPTURE_WIDTH;
  let thumbHeight = Math.round(MAX_CAPTURE_WIDTH / aspectRatio);

  if (thumbHeight > MAX_CAPTURE_HEIGHT) {
    thumbHeight = MAX_CAPTURE_HEIGHT;
    thumbWidth = Math.round(MAX_CAPTURE_HEIGHT * aspectRatio);
  }

  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: thumbWidth, height: thumbHeight },
    fetchWindowIcons: false,
  });

  return sources.map((source) => ({
    displayId: source.display_id || source.id,
    width: source.thumbnail.getSize().width,
    height: source.thumbnail.getSize().height,
    base64Png: source.thumbnail.toPNG().toString('base64'),
  }));
};

// Captures a focused region around the cursor position — implements the
// Magic Pointer "show and tell" principle. The AI receives only the area
// the user is actually pointing at, not the entire screen.
export const captureCursorContextScreenshot = async (
  cursorX: number,
  cursorY: number,
  screenW: number,
  screenH: number,
): Promise<EphemeralScreenshot | null> => {
  try {
    // Capture at full resolution first so we can crop precisely
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: screenW, height: screenH },
      fetchWindowIcons: false,
    });

    const source = sources[0];
    if (!source) return null;

    const fullSize = source.thumbnail.getSize();

    // Scale factor between the actual display pixels and our captured size
    const scaleX = fullSize.width / screenW;
    const scaleY = fullSize.height / screenH;

    // Convert cursor position to captured image coordinates
    const scaledCursorX = Math.round(cursorX * scaleX);
    const scaledCursorY = Math.round(cursorY * scaleY);

    const cropW = Math.round(CURSOR_CROP_WIDTH * scaleX);
    const cropH = Math.round(CURSOR_CROP_HEIGHT * scaleY);

    // Center the crop on the cursor, clamped to image bounds
    const cropX = Math.max(0, Math.min(scaledCursorX - cropW / 2, fullSize.width - cropW));
    const cropY = Math.max(0, Math.min(scaledCursorY - cropH / 2, fullSize.height - cropH));

    // Crop the image using Electron's NativeImage crop
    const cropped = source.thumbnail.crop({
      x: Math.round(cropX),
      y: Math.round(cropY),
      width: Math.min(cropW, fullSize.width - Math.round(cropX)),
      height: Math.min(cropH, fullSize.height - Math.round(cropY)),
    });

    // Resize the crop down to a reasonable size for the vision model
    const resized = cropped.resize({ width: CURSOR_CROP_WIDTH, height: CURSOR_CROP_HEIGHT });
    const croppedSize = resized.getSize();

    return {
      displayId: source.display_id || source.id,
      width: croppedSize.width,
      height: croppedSize.height,
      base64Png: resized.toPNG().toString('base64'),
    };
  } catch (err) {
    console.error('Cursor-context capture failed:', err);
    return null;
  }
};

export const releaseEphemeralScreenshots = (captures: EphemeralScreenshot[]): void => {
  for (const capture of captures) {
    capture.base64Png = '';
  }
  captures.length = 0;

  
};

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const getActiveAppName = async (): Promise<string> => {
  if (process.platform !== 'darwin') return 'Unknown';
  try {
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const execFileAsync = promisify(execFile);
    const { stdout } = await execFileAsync('osascript', [
      '-e',
      'tell application "System Events" to get name of first application process whose frontmost is true',
    ], { timeout: 2000 });

    const raw = stdout.trim();

    // Map process names to friendly app names
    const NAME_MAP: Record<string, string> = {
      'Code': 'Visual Studio Code',
      'Electron': 'Visual Studio Code',
      'Terminal': 'Terminal',
      'iTerm2': 'Terminal',
      'Google Chrome': 'Google Chrome',
      'Safari': 'Safari',
      'Firefox': 'Firefox',
      'Arc': 'Arc',
      'Mail': 'Mail',
      'Slack': 'Slack',
      'Notion': 'Notion',
      'Xcode': 'Xcode',
      'Finder': 'Finder',
      'Notes': 'Notes',
      'Calendar': 'Calendar',
      'Messages': 'Messages',
      'Spotify': 'Spotify',
      'zoom.us': 'Zoom',
      'Discord': 'Discord',
    };

    return NAME_MAP[raw] ?? raw ?? 'Unknown';
  } catch {
    return 'Unknown';
  }
};