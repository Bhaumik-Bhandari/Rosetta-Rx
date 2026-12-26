/**
 * @file client/src/features/elderly/__tests__/speech.test.js - Checks voice selection.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Speech prefers an exact language match and falls back to the same language. Missing voices remain unavailable.
 * @dependsOn speech.js and Vitest
 * @usedBy client test command
 * @contract none
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { matchingVoice } from '../speech.js';

describe('voice selection', () => {
  it('prefers the requested locale and accepts another regional voice', () => {
    const voices = [{ lang: 'hi-US' }, { lang: 'hi-IN' }, { lang: 'en-IN' }];
    expect(matchingVoice(voices, 'hi-IN')).toBe(voices[1]);
    expect(matchingVoice(voices, 'hi-GB')).toBe(voices[0]);
    expect(matchingVoice(voices, 'pa-IN')).toBeUndefined();
  });
});
