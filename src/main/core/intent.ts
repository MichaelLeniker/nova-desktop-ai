import type { IntentMode } from '../../shared/types';

const repeatPatterns = [
  /\bsay that again\b/i,
  /\brepeat that\b/i,
  /\bwhat did you say\b/i,
];

const searchPatterns = [
  /\bdo i have\b/i,
  /\bfind\b/i,
  /\bsearch\b/i,
  /\banything related\b/i,
  /\bhelp me find\b/i,
  /\bdo i have anything\b/i,
  /\blook for\b/i,
];

// These are knowledge/explanation questions — should be answered directly
// even though they start with "how". Do NOT classify as guide.
const knowledgePatterns = [
  /\bhow do(es)? .+ work\b/i,
  /\bwhat is (a |an |the )?\w+\b/i,
  /\bsolve\b/i,
  /\bintegral\b/i,
  /\bderivative\b/i,
  /\bequation\b/i,
  /\bcalculate\b/i,
  /\bformula\b/i,
  /\bprove\b/i,
  /\bexplain (what|why|how)\b/i,
  /\bwhat('s| is) the (answer|result|solution|value|difference|meaning)\b/i,
  /\bwhy (does|is|are|do)\b/i,
  /\btell me (about|what|why|how)\b/i,
  /\bwhat (causes|happens|is the)\b/i,
];

// Computer-use guide patterns — actions on THIS device
const guidePatterns = [
  /\bhow do i\b.*(open|create|send|make|add|delete|change|edit|set|find|move|copy|download|upload|install|uninstall|connect|disconnect|enable|disable|turn on|turn off|log in|sign in|log out|sign out)\b/i,
  /\bhow can i\b.*(open|create|send|make|add|delete|change|edit|set)\b/i,
  /\bshow me how to\b/i,
  /\bwalk me through\b/i,
  /\bguide me\b/i,
  /\bstep by step.*(open|create|send|make)\b/i,
  /\bcan you (show|help) me (how to|with)\b/i,
  /\bcan you tell me how (to|i can)\b.*(open|create|send|make|use|access|find)\b/i,
  /\bhow (do|can|should) (i|you|one|we) (open|create|send|make|access|use|find|set up)\b/i,
];

const agentPatterns = [
  /^open\b/i,
  /\bopen (apple |the )?\w+/i,
  /\blaunch\b/i,
  /\bstart\b.*\bapp\b/i,
  /^look up\b/i,
  /\bcan you look up\b/i,
  /\bcan you search\b/i,
  /^search for\b/i,
  /\bcan you find\b/i,
  /\bgoogle\b.*\bfor\b/i,
  /\bclick (it|that|this|the)\b/i,
  /\btype (this|that|it)\b/i,
  /\bdo it for me\b/i,
  /\bcan you (click|press)\b/i,
];

export const classifyIntent = (transcript: string): IntentMode => {
  const cleaned = transcript.trim();

  if (repeatPatterns.some((p) => p.test(cleaned))) return 'repeat';
  if (agentPatterns.some((p) => p.test(cleaned))) return 'agent';
  if (searchPatterns.some((p) => p.test(cleaned))) return 'search';

  // Check knowledge patterns BEFORE guide — prevents math/science from
  // being misclassified as computer-use guidance
  if (knowledgePatterns.some((p) => p.test(cleaned))) return 'answer';

  if (guidePatterns.some((p) => p.test(cleaned))) return 'guide';

  return 'answer';
};

export const extractMemoryFromStatement = (text: string): string | null => {
  const t = text.trim();
  const patterns: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
    [/i(?:'m| am)\s+(\d{1,3})\s+years?\s+old/i, (m) => `User is ${m[1]} years old`],
    [/my name is\s+([A-Za-z]+)/i, (m) => `User's name is ${m[1]}`],
    [/i(?:'m| am) called\s+([A-Za-z]+)/i, (m) => `User's name is ${m[1]}`],
    [/i(?:'m| am) from\s+([A-Za-z\s]+?)(?:\.|,|$)/i, (m) => `User is from ${m[1]?.trim()}`],
    [/i live in\s+([A-Za-z\s]+?)(?:\.|,|$)/i, (m) => `User lives in ${m[1]?.trim()}`],
    [/i(?:'m| am) an?\s+([a-z][a-z\s]{2,30}?)(?:\.|,|$)/i, (m) => `User is a ${m[1]?.trim()}`],
    [/i (?:really )?(?:like|love|enjoy)\s+([a-z][a-z\s]{2,40}?)(?:\.|,|$)/i, (m) => `User likes ${m[1]?.trim()}`],
    [/my (?:favorite|favourite)\s+(\w+)\s+is\s+([a-z][a-z\s]{1,30}?)(?:\.|,|$)/i, (m) => `User's favorite ${m[1]} is ${m[2]?.trim()}`],
    [/i (?:prefer|use|work with)\s+([a-z][a-z\s]{2,40}?)(?:\.|,|$)/i, (m) => `User prefers ${m[1]?.trim()}`],
    [/i study\s+([a-z][a-z\s]{2,40}?)(?:\.|,|$)/i, (m) => `User studies ${m[1]?.trim()}`],
    [/i work (?:at|for)\s+([A-Za-z][A-Za-z\s]{2,40}?)(?:\.|,|$)/i, (m) => `User works at ${m[1]?.trim()}`],
    [/remember (?:that )?(.{5,100})/i, (m) => m[1]?.trim() ?? ''],
    [/don't forget (?:that )?(.{5,100})/i, (m) => m[1]?.trim() ?? ''],
  ];
  for (const [pattern, builder] of patterns) {
    const match = t.match(pattern);
    if (match) {
      const fact = builder(match);
      if (fact && fact.length > 3 && fact.length < 150) return fact;
    }
  }
  return null;
};