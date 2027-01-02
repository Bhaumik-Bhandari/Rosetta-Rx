/**
 * @file client/src/features/elderly/__tests__/speech.test.js - Checks voice ranking, selection, fallback, and chunking.
 * @explain Verifies exact locale preference, Neural/Natural/Google ranking ahead of legacy voices, safe fallback when Punjabi/Hindi is absent, and sentence chunking for Chromium playback.
 * @dependsOn speech.js and Vitest
 * @usedBy client test command
 * @contract none
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { fallbackVoiceFor, matchingVoice, matchingVoices, splitSpeechChunks } from '../speech.js';

describe('voice selection and ranking', () => {
  it('prefers the requested locale and accepts another regional voice', () => {
    const voices = [{ lang: 'hi-US', name: 'Basic' }, { lang: 'hi-IN', name: 'Basic' }, { lang: 'en-IN', name: 'Basic' }];
    expect(matchingVoice(voices, 'hi-IN')).toBe(voices[1]);
    expect(matchingVoice(voices, 'hi-GB')).toBe(voices[0]);
    expect(matchingVoice(voices, 'pa-IN')).toBeUndefined();
  });

  it('ranks Neural/Natural and Google voices ahead of legacy eSpeak defaults', () => {
    const voices = [
      { lang: 'hi-IN', name: 'eSpeak Hindi', voiceURI: 'espeak-hi', localService: true },
      { lang: 'hi-IN', name: 'Google हिन्दी', voiceURI: 'google-hi', localService: false },
      { lang: 'hi-IN', name: 'Microsoft Swara Online (Natural)', voiceURI: 'ms-swara', localService: false },
    ];
    const ranked = matchingVoices(voices, 'hi-IN');
    expect(ranked[0].name).toBe('Microsoft Swara Online (Natural)');
    expect(ranked[1].name).toBe('Google हिन्दी');
    expect(ranked[2].name).toBe('eSpeak Hindi');
  });

  it('falls back cleanly when Punjabi voice is missing', () => {
    const voices = [
      { lang: 'en-US', name: 'Basic US' },
      { lang: 'hi-IN', name: 'Google हिन्दी', localService: false },
    ];
    expect(fallbackVoiceFor(voices, 'pa-IN')).toBe(voices[1]);
  });

  it('splits long prescription text into short chunks cleanly', () => {
    const long = 'First dose at eight AM. '.repeat(12);
    const chunks = splitSpeechChunks(long, 120);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 120)).toBe(true);
  });
});
