import { describe, expect, it } from 'vitest';
import { sanitizeCodename, shouldShowPlayableHints } from '../unoRules';

describe('Level-gated hints & safe profile codename', () => {
  it('enables playable-card hints only for beginner levels 1 and 2', () => {
    expect(shouldShowPlayableHints(1)).toBe(true);
    expect(shouldShowPlayableHints(2)).toBe(true);
    expect(shouldShowPlayableHints(3)).toBe(false);
    expect(shouldShowPlayableHints(10)).toBe(false);
  });

  it('allows beginners to opt out of hints manually', () => {
    expect(shouldShowPlayableHints(1, true)).toBe(false);
    expect(shouldShowPlayableHints(2, true)).toBe(false);
    expect(shouldShowPlayableHints(4, false)).toBe(false);
  });

  it('sanitizes codename safely and falls back when empty', () => {
    expect(sanitizeCodename('  ace king  ', 'ACE-10')).toBe('ACE KING');
    expect(sanitizeCodename('   ', 'ACE-10')).toBe('ACE-10');
    expect(sanitizeCodename('superlongcodename12345', 'ACE-10')).toBe('SUPERLONGCODEN');
  });
});
