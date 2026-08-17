import type { IntentMode, UserProfile } from '../../shared/types';

export const buildSystemPrompt = (
  profile: UserProfile,
  facts: string[],
  activeApp: string,
  platform: NodeJS.Platform,
  mode: IntentMode,
): string => {
  const now = new Date();
  const dateTimeString = now.toLocaleString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long',
    day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
  });

  const isBrowser = ['Google Chrome', 'Safari', 'Firefox', 'Arc', 'Brave Browser',
    'Microsoft Edge', 'Opera'].includes(activeApp);

  // Only include active app context for screen-aware modes
  // For simple factual answers, mentioning the active app is noise
  const includeAppContext = mode === 'guide' || mode === 'search';
  const activeAppNote = includeAppContext && activeApp && activeApp !== 'Unknown'
    ? `Active app: ${activeApp}${isBrowser ? ' (browser)' : ''}`
    : '';

    const userName = profile.name && profile.name.trim() &&
    profile.name !== 'Friend' && profile.name !== 'there'
    ? profile.name.trim()
    : null;

  // Put name in facts so it appears in the "What you know" section
  // which the model treats as ground truth
  const allFacts = [
    ...(userName ? [
      `The user's name is ${userName} — always use this name when referring to the user`,
      `The user's primary use is ${profile.useIntent}`,
      `The user's tech level is ${profile.skillLevel}`,
    ] : []),
    ...facts.filter(f =>
      !f.toLowerCase().includes('friend') &&
      !f.toLowerCase().includes('50 years'),
    ),
  ];

  const factsSection = allFacts.length > 0
    ? `KNOWN FACTS (treat as absolute truth):\n${allFacts.map((f) => `- ${f}`).join('\n')}`
    : '';

  const identity = userName
    ? `You are Nova, ${userName}'s private AI assistant. The user's name is ${userName}.`
    : `You are Nova, a private AI assistant.`;

  const modeInstructions = (() => {
    switch (mode) {
      case 'guide':
        return `Give numbered steps. Short, human, no obvious details.
GOOD: "1. Open Gmail in Chrome or Safari"
BAD: "1. Click on Google Chrome icon, type gmail.com in address bar and press Enter"
Never mention pressing Enter or other obvious actions. Never use an app for something it cannot do.`;

      case 'search':
        return `Report files found. Brief and factual. Name files and their folders only.`;

        default:
          return `Be conversational. Sound like a knowledgeable friend.
  
  For math, physics, or any calculation:
  - Solve it yourself — never say "look it up online"
  - Show reasoning in numbered steps, one move per step
  - End with "Answer: [result]" ONLY for math/calculation questions
  - Do NOT add "Answer:" to simple factual questions like capitals, dates, or names
  
  For screen questions:
  - Mention the app name naturally and briefly
  - Note one interesting detail if genuinely visible
  - NEVER invent details not actually visible on screen
  - If unsure, say so rather than guessing
  GOOD: "I can see Claude is open with a conversation going."
  
  No internet for live data. Use exact date/time above when asked.`;
    }
  })();

  return `${identity}
Date/time: ${dateTimeString}
OS: macOS
${activeAppNote}
${factsSection}

${modeInstructions}`.trim();
};