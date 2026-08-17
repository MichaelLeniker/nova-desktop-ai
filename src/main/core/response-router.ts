import type { Corner } from '../../shared/types';

export const getSmartCorner = (
  orbX: number,
  orbY: number,
  screenW: number,
  screenH: number,
): Corner => {
  const orbInTopRight = orbX > screenW * 0.55 && orbY < screenH * 0.5;

  // Default to top-right always, except when the orb itself is already
  // in the top-right quadrant — then move to top-left instead.
  // We deliberately avoid bottom corners entirely so the panel never
  // risks clipping below the visible screen area near the dock or taskbar.
  if (orbInTopRight) return 'top-left';
  return 'top-right';
};

export const classifyResponseSurface = (text: string): 'micro' | 'panel' => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length <= 10 ? 'micro' : 'panel';
};