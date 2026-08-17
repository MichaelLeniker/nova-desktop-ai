import { describe, expect, it } from 'vitest';
import { classifyIntent } from './intent';

describe('classifyIntent', () => {
  it('detects repeat requests', () => {
    expect(classifyIntent('Can you say that again?')).toBe('repeat');
  });

  it('detects search requests', () => {
    expect(classifyIntent('Do I have anything related to my presentation?')).toBe('search');
  });

  it('detects agent requests', () => {
    expect(classifyIntent('Click the export button')).toBe('agent');
  });

  it('defaults to answer mode', () => {
    expect(classifyIntent('Where is the export button?')).toBe('answer');
  });
});