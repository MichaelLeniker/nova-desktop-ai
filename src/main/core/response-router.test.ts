import { describe, expect, it } from 'vitest';
import { classifyResponseSurface, getSmartCorner } from './response-router';

describe('response-router', () => {
  it('moves away from the top-right target area', () => {
    expect(getSmartCorner(900, 100, 1200, 800)).toBe('bottom-right');
  });

  it('prefers top-right for common positions', () => {
    expect(getSmartCorner(100, 100, 1200, 800)).toBe('top-right');
    expect(getSmartCorner(500, 500, 1200, 800)).toBe('top-right');
  });

  it('uses a micro surface for very short answers', () => {
    expect(classifyResponseSurface('File menu')).toBe('micro');
  });

  it('uses a panel for longer answers', () => {
    expect(
      classifyResponseSurface('Open File, choose Export, then select PNG from the format menu.'),
    ).toBe('panel');
  });
});