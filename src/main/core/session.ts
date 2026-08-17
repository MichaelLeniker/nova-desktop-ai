import {
  saveConversationTurn,
  loadRecentConversationTurns,
  saveMemoryFact,
  loadMemoryFacts,
  extractFactsFromConversation,
  clearAllMemory,
} from '../services/memory';

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

// In-memory cache for the current session — still fast for real-time
// use, but now backed by SQLite so it survives app restarts.
let sessionCache: ConversationTurn[] = [];
let sessionLoaded = false;

const ensureLoaded = (): void => {
  if (sessionLoaded) return;
  // Do NOT load old conversation turns — they confuse the model by making
  // it think it's continuing a previous conversation. Only memory facts
  // (age, name, preferences) are loaded across sessions.
  sessionCache = [];
  sessionLoaded = true;
};

export const addUserTurn = (content: string): void => {
  ensureLoaded();
  const turn: ConversationTurn = { role: 'user', content, timestamp: Date.now() };
  sessionCache.push(turn);
  if (sessionCache.length > 10) sessionCache = sessionCache.slice(-10);
  saveConversationTurn('user', content);
};

export const addAssistantTurn = (content: string, userMessage = ''): void => {
  ensureLoaded();
  const turn: ConversationTurn = { role: 'assistant', content, timestamp: Date.now() };
  sessionCache.push(turn);
  if (sessionCache.length > 10) sessionCache = sessionCache.slice(-10);
  saveConversationTurn('assistant', content);

  // Extract and save any interesting facts from this exchange
  if (userMessage) {
    const facts = extractFactsFromConversation(userMessage, content);
    for (const fact of facts) {
      saveMemoryFact(fact, 'conversation');
      console.log(`Memory: saved fact — "${fact}"`);
    }
  }
};

export const getRecentHistory = (): ConversationTurn[] => {
  ensureLoaded();
  return [...sessionCache];
};

export const clearSession = (): void => {
  sessionCache = [];
  sessionLoaded = false;
};

export const getMemoryFactsForPrompt = (): string[] => {
  return loadMemoryFacts().map((f) => f.fact);
};

export const formatHistoryForPrompt = (): string => {
  ensureLoaded();
  if (sessionCache.length === 0) return '';

  const formatted = sessionCache
    .map((t) => `${t.role === 'user' ? 'User' : 'Aura'}: ${t.content}`)
    .join('\n');

  return `\nRECENT CONVERSATION (for context):\n${formatted}\n`;
};