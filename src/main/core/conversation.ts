import type { OverlayState } from '../../shared/types';
import { getSmartCorner } from './response-router';

export const createInitialOverlayState = (cursorX = 0, cursorY = 0): OverlayState => ({
  visible: false,
  orbState: 'idle',
  cursorX,
  cursorY,
  panel: null,
  micro: null,
  proactive: null,
});

export const createListeningOverlayState = (
  cursorX: number,
  cursorY: number,
  screenW: number,
  screenH: number,
): OverlayState => ({
  visible: true,
  orbState: 'listening',
  cursorX,
  cursorY,
  micro: {
    id: crypto.randomUUID(),
    text: 'Listening',
    x: cursorX + 18,
    y: cursorY + 14,
  },
  panel: {
    id: crypto.randomUUID(),
    corner: getSmartCorner(cursorX, cursorY, screenW, screenH),
    title: 'Aura',
    summary: 'Listening for your request.',
    steps: [],
    action: null,
    voiceActive: false,
  },
  proactive: null,
});

export const createAnswerPanelState = (
  cursorX: number,
  cursorY: number,
  screenW: number,
  screenH: number,
  summary: string,
): OverlayState => ({
  visible: true,
  orbState: 'responding',
  cursorX,
  cursorY,
  micro: null,
  panel: {
    id: crypto.randomUUID(),
    corner: getSmartCorner(cursorX, cursorY, screenW, screenH),
    title: 'Aura',
    summary,
    steps: [],
    action: null,
    voiceActive: false,
  },
  proactive: null,
});