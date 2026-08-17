import { app } from 'electron';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import Database from 'better-sqlite3';

let db: Database.Database | null = null;

const getDb = (): Database.Database => {
  if (db) return db;

  // Use a consistent path that works in both dev and production
  const dbDir = app.getPath('userData');
  mkdirSync(dbDir, { recursive: true });
  const dbPath = join(dbDir, 'aura-memory.db');

  console.log('[Memory] Database path:', dbPath);

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('synchronous = FULL'); // ensure writes flush to disk

  db.exec(`
    CREATE TABLE IF NOT EXISTS conversation_turns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS memory_facts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fact TEXT NOT NULL UNIQUE,
      source TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      name TEXT,
      use_intent TEXT,
      skill_level TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Verify the DB is writable with a test write
  try {
    db.prepare('INSERT OR IGNORE INTO memory_facts (fact, source) VALUES (?, ?)').run(
      '__aura_init__',
      'system',
    );
    console.log('[Memory] Database is writable and ready');
  } catch (err) {
    console.error('[Memory] Database write test FAILED:', err);
  }

  return db;
};

export interface StoredTurn {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface MemoryFact {
  id: number;
  fact: string;
  source: string;
  createdAt: string;
}

// Conversation history — persisted across sessions
export const saveConversationTurn = (
  role: 'user' | 'assistant',
  content: string,
): void => {
  try {
    const database = getDb();
    database
      .prepare('INSERT INTO conversation_turns (role, content) VALUES (?, ?)')
      .run(role, content);

    // Keep only the last 200 turns to prevent unbounded growth
    database.exec(`
      DELETE FROM conversation_turns
      WHERE id NOT IN (
        SELECT id FROM conversation_turns
        ORDER BY id DESC LIMIT 200
      )
    `);
  } catch (err) {
    console.error('Failed to save conversation turn:', err);
  }
};

export const loadRecentConversationTurns = (limit = 10): StoredTurn[] => {
  try {
    const database = getDb();
    const rows = database
      .prepare(`
        SELECT id, role, content, created_at as createdAt
        FROM conversation_turns
        ORDER BY id DESC
        LIMIT ?
      `)
      .all(limit) as StoredTurn[];
    return rows.reverse(); // chronological order
  } catch (err) {
    console.error('Failed to load conversation turns:', err);
    return [];
  }
};

const extractTopicKeywords = (fact: string): string[] => {
  const lower = fact.toLowerCase();
  // Extract meaningful nouns/topics for comparison
  const stopWords = new Set(['user', 'is', 'a', 'an', 'the', 'has', 'have', 'was', 'were', 'are', 'likes', 'loves', 'prefers', 'from', 'in', 'at', 'of', 'and', 'or', 'but', 'for', 'with']);
  return lower.split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w));
};

// Memory facts — things Aura remembers about the user
export const saveMemoryFact = (fact: string, source: string): void => {
  const db = getDb();

  // Extract topic keywords to detect duplicates (e.g. "favorite color")
  const topicKeywords = extractTopicKeywords(fact);

  // Delete any existing facts about the same topic
  if (topicKeywords.length > 0) {
    const existing = db.prepare('SELECT id, fact FROM memory_facts').all() as Array<{id: number; fact: string}>;
    for (const row of existing) {
      if (row.fact === '__aura_init__') continue;
      const rowKeywords = extractTopicKeywords(row.fact);
      const overlap = topicKeywords.filter(k => rowKeywords.includes(k));
      if (overlap.length >= 2) {
        db.prepare('DELETE FROM memory_facts WHERE id = ?').run(row.id);
        console.log(`[Memory] Replaced old fact: "${row.fact}"`);
      }
    }
  }

  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO memory_facts (fact, source, created_at, updated_at) VALUES (?, ?, ?, ?)'
  ).run(fact, source, now, now);

  console.log(`[Memory] Saved fact: "${fact}"`);
};

export const loadMemoryFacts = (): MemoryFact[] => {
  try {
    const database = getDb();
    return database
      .prepare(`
        SELECT id, fact, source, created_at as createdAt
        FROM memory_facts
        ORDER BY last_seen_at DESC
        LIMIT 50
      `)
      .all() as MemoryFact[];
  } catch (err) {
    console.error('Failed to load memory facts:', err);
    return [];
  }
};

export const deleteMemoryFact = (id: number): void => {
  try {
    getDb().prepare('DELETE FROM memory_facts WHERE id = ?').run(id);
  } catch (err) {
    console.error('Failed to delete memory fact:', err);
  }
};

export const clearAllMemory = (): void => {
  try {
    const database = getDb();
    database.exec('DELETE FROM conversation_turns; DELETE FROM memory_facts;');
  } catch (err) {
    console.error('Failed to clear memory:', err);
  }
};

export const closeDb = (): void => {
  try {
    db?.close();
    db = null;
  } catch {
    // ignore
  }
};

export const extractFactsFromConversation = (
  userMessage: string,
  assistantResponse: string,
): string[] => {
  const facts: string[] = [];
  const combined = `${userMessage} ${assistantResponse}`;
  const userLower = userMessage.toLowerCase();

  // Name
  const nameMatch = combined.match(
    /(?:my name is|i'm called|call me|i am called)\s+([A-Z][a-z]+)/,
  );
  if (nameMatch?.[1]) facts.push(`User's name is ${nameMatch[1]}`);

  // Age
  const ageMatch = userLower.match(
    /i(?:'m| am)\s+(\d{1,3})\s+years?\s+old/,
  );
  if (ageMatch?.[1]) facts.push(`User is ${ageMatch[1]} years old`);

  // Job/role
  const jobMatch = combined.match(
    /(?:i(?:'m| am) an?|i work as an?|my job is|my profession is)\s+([a-z][a-z\s]{2,40}?)(?:\.|,|\s+and\s|\s+at\s|$)/i,
  );
  if (jobMatch?.[1] && jobMatch[1].trim().length < 50) {
    facts.push(`User works as ${jobMatch[1].trim()}`);
  }

  // Location
  const locationMatch = combined.match(
    /(?:i(?:'m| am) (?:in|from)|i live in|i'm based in)\s+([A-Z][a-zA-Z\s]{2,30}?)(?:\.|,|$)/,
  );
  if (locationMatch?.[1]) facts.push(`User is based in ${locationMatch[1].trim()}`);

  // Preferences
  const likeMatch = userLower.match(
    /i (?:really )?(?:like|love|enjoy|prefer)\s+([a-z][a-z\s]{2,40}?)(?:\.|,|$)/,
  );
  if (likeMatch?.[1] && likeMatch[1].trim().length < 50) {
    facts.push(`User likes ${likeMatch[1].trim()}`);
  }

  return facts;
};