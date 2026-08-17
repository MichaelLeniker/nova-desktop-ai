import type { AuraSettings } from '../../shared/types';

const MIN_PROACTIVE_INTERVAL_MS = 3 * 60 * 1000;

let lastCheckAt = 0;

export const shouldRunProactiveCheck = (
  settings: AuraSettings,
  screenContext = '',
): boolean => {
  if (!settings.proactiveEnabled) return false;
  if (/password|bank|medical|legal|payment|card|tax/i.test(screenContext)) return false;
  if (Date.now() - lastCheckAt < MIN_PROACTIVE_INTERVAL_MS) return false;
  lastCheckAt = Date.now();
  return true;
};