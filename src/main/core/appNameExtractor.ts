// Known installed Mac apps — multi-word names must come before single words
// so they match first. Add any apps you use regularly.
const KNOWN_APPS = [
  'Apple Music',
  'Apple TV',
  'Apple Maps',
  'App Store',
  'Google Chrome',
  'Microsoft Edge',
  'Brave Browser',
  'Visual Studio Code',
  'System Preferences',
  'System Settings',
  'Activity Monitor',
  'Finder',
  'Safari',
  'Firefox',
  'Arc',
  'Opera',
  'Mail',
  'Messages',
  'FaceTime',
  'Calendar',
  'Reminders',
  'Notes',
  'Maps',
  'Photos',
  'Music',
  'Podcasts',
  'TV',
  'Books',
  'News',
  'Stocks',
  'Weather',
  'Clock',
  'Calculator',
  'Dictionary',
  'Preview',
  'TextEdit',
  'Terminal',
  'Xcode',
  'Slack',
  'Discord',
  'Zoom',
  'Spotify',
  'Notion',
  'Obsidian',
  'Figma',
  'Chrome',
];

// Phrases that introduce the app name
const OPEN_TRIGGERS = [
  /^open\s+/i,
  /^launch\s+/i,
  /^start\s+/i,
  /^go (?:into|to|in)\s+/i,
  /^enter\s+/i,
  /^switch to\s+/i,
  /^pull up\s+/i,
  /^bring up\s+/i,
  /^take me to\s+/i,
];

export const extractAppNameFromTranscript = (transcript: string): string | null => {
  const t = transcript.trim();

  for (const trigger of OPEN_TRIGGERS) {
    if (trigger.test(t)) {
      const afterTrigger = t.replace(trigger, '').trim();

      // Try to match a known app name at the start of what follows the trigger
      // Sort by length descending so "Apple Music" matches before "Music"
      const sortedApps = [...KNOWN_APPS].sort((a, b) => b.length - a.length);

      for (const app of sortedApps) {
        const pattern = new RegExp(`^${app}`, 'i');
        if (pattern.test(afterTrigger)) {
          return app;
        }
      }

      // No known app matched — extract the first 1-3 words as the app name
      // but only if they don't look like a search query
      const words = afterTrigger.split(/\s+/);
      const stopWords = new Set(['and', 'then', 'to', 'the', 'a', 'an', 'in', 'on', 'at', 'for', 'with', 'search', 'look', 'find', 'google', 'check']);

      const appWords: string[] = [];
      for (const word of words) {
        if (stopWords.has(word.toLowerCase())) break;
        appWords.push(word);
        if (appWords.length === 3) break;
      }

      if (appWords.length > 0) {
        return appWords.join(' ');
      }
    }
  }

  return null;
};