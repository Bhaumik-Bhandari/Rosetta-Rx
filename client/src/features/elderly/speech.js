/**
 * @file client/src/features/elderly/speech.js - High-clarity multilingual voice ranking and chunked speech reader.
 * @explain Ranks Natural/Neural/Google/Microsoft voices ahead of legacy defaults, saves the user's preferred voice per language, splits long prescription text into short utterances to avoid Chromium's ~15s cutoff, and falls back honestly when a regional voice is missing.
 * @dependsOn browser speechSynthesis and i18n language config
 * @usedBy ReadScheduleControls.jsx, MedicineReport.jsx, SchedulePage.jsx, ReviewPage.jsx
 * @contract none
 * @status real
 */
import { languages } from '../../i18n/index.js';

const VOICE_PREF_PREFIX = 'rosetta_voice_uri:';

const QUALITY_PATTERNS = [
  { re: /\b(natural|neural|wavenet|chirp|multilingual)\b/i, score: 50 },
  { re: /\bonline\b/i, score: 35 },
  { re: /\b(enhanced|premium|studio)\b/i, score: 32 },
  { re: /\bgoogle\b/i, score: 28 },
  { re: /\bmicrosoft\b/i, score: 24 },
  { re: /\b(samantha|lekha|veena|rishi|neerja|prabhat|swara|madhur|kalpana|heera|karen|moira|tessa)\b/i, score: 18 },
];

export function voiceQualityScore(voice) {
  if (!voice) return -1;
  const label = `${voice.name || ''} ${voice.voiceURI || ''}`;
  let score = 0;
  for (const rule of QUALITY_PATTERNS) {
    if (rule.re.test(label)) score += rule.score;
  }
  if (voice.localService === false) score += 10;
  if (/\bespeak|compact\b/i.test(label)) score -= 25;
  return score;
}

export function matchingVoices(voices, language) {
  if (!Array.isArray(voices) || !voices.length || !language) return [];
  const target = language.toLowerCase();
  const prefix = target.split('-')[0];
  return voices
    .filter((voice) => {
      const lang = String(voice?.lang || '').toLowerCase();
      return lang === target || lang.split('-')[0] === prefix;
    })
    .sort((a, b) => {
      const aExact = String(a?.lang || '').toLowerCase() === target ? 1 : 0;
      const bExact = String(b?.lang || '').toLowerCase() === target ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      return voiceQualityScore(b) - voiceQualityScore(a);
    });
}

export function matchingVoice(voices, language, preferredUri = '') {
  if (!Array.isArray(voices) || !voices.length) return undefined;
  const target = String(language || '').toLowerCase();
  const prefix = target.split('-')[0];
  if (preferredUri) {
    const saved = voices.find((v) => v?.voiceURI === preferredUri || v?.name === preferredUri);
    if (saved) {
      const sLang = String(saved.lang || '').toLowerCase();
      if (sLang === target || sLang.split('-')[0] === prefix) return saved;
    }
  }
  return matchingVoices(voices, language)[0];
}

export function fallbackVoiceFor(voices, language) {
  if (!Array.isArray(voices) || !voices.length) return undefined;
  const target = String(language || '').toLowerCase();
  const candidates = target.startsWith('pa')
    ? ['hi-IN', 'en-IN', 'en-GB', 'en-US']
    : target.startsWith('hi')
      ? ['en-IN', 'en-GB', 'en-US']
      : ['en-IN', 'en-GB', 'en-US'];
  for (const lang of candidates) {
    const found = matchingVoices(voices, lang)[0];
    if (found) return found;
  }
  return voices[0];
}

export function splitSpeechChunks(text, maxLength = 170) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const rawParts = cleaned.split(/(?<=[.!?।])\s+/);
  const chunks = [];
  let current = '';
  for (const part of rawParts) {
    if (!part) continue;
    if (part.length > maxLength) {
      if (current) { chunks.push(current); current = ''; }
      const words = part.split(' ');
      let buf = '';
      for (const word of words) {
        if ((buf + ' ' + word).trim().length > maxLength && buf) {
          chunks.push(buf);
          buf = word;
        } else {
          buf = (buf + ' ' + word).trim();
        }
      }
      if (buf) chunks.push(buf);
    } else if ((current + ' ' + part).trim().length > maxLength && current) {
      chunks.push(current);
      current = part;
    } else {
      current = (current + ' ' + part).trim();
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export function languageToSpeechCode(code) {
  return languages.find((item) => item.code === code)?.speech || 'en-IN';
}

export function getSavedVoiceUri(code) {
  try {
    return window.localStorage.getItem(`${VOICE_PREF_PREFIX}${code || 'en'}`) || '';
  } catch {
    return '';
  }
}

export function setSavedVoiceUri(code, uri) {
  try {
    const key = `${VOICE_PREF_PREFIX}${code || 'en'}`;
    if (uri) window.localStorage.setItem(key, uri);
    else window.localStorage.removeItem(key);
  } catch { /* Ignore storage errors */ }
}

export async function loadAvailableVoices() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return [];
  const synth = window.speechSynthesis;
  let voices = synth.getVoices();
  if (!voices.length) {
    await new Promise((resolve) => {
      const done = () => {
        window.clearTimeout(timer);
        synth.removeEventListener('voiceschanged', done);
        resolve();
      };
      const timer = window.setTimeout(done, 1500);
      synth.addEventListener('voiceschanged', done);
    });
    voices = synth.getVoices();
  }
  return voices;
}

let activeRunId = 0;

export function stopSpeech() {
  activeRunId += 1;
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

export async function speakSchedule(text, code = 'en', options = {}) {
  if (typeof window === 'undefined' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    return { started: false, usedFallback: false, voiceName: '' };
  }
  const synth = window.speechSynthesis;
  const language = languageToSpeechCode(code);
  const voices = await loadAvailableVoices();
  const preferredUri = options.voiceUri ?? getSavedVoiceUri(code);
  let voice = matchingVoice(voices, language, preferredUri);
  let usedFallback = false;

  if (!voice && options.allowFallback) {
    voice = fallbackVoiceFor(voices, language);
    usedFallback = Boolean(voice);
  }
  if (!voice) return { started: false, usedFallback: false, voiceName: '' };

  const chunks = splitSpeechChunks(text);
  if (!chunks.length) return { started: false, usedFallback: false, voiceName: '' };

  const runId = ++activeRunId;
  synth.cancel();
  if (typeof synth.resume === 'function') synth.resume();

  const rate = typeof options.rate === 'number' && Number.isFinite(options.rate)
    ? Math.min(1.5, Math.max(0.6, options.rate))
    : 0.9;
  const pitch = typeof options.pitch === 'number' && Number.isFinite(options.pitch)
    ? Math.min(1.3, Math.max(0.75, options.pitch))
    : 1.0;

  let index = 0;
  const speakNext = () => {
    if (runId !== activeRunId) return;
    if (index >= chunks.length) {
      if (typeof options.onEnd === 'function') options.onEnd();
      return;
    }
    const currentIndex = index;
    const chunkText = chunks[currentIndex];
    index += 1;
    if (typeof options.onProgress === 'function') {
      options.onProgress({ index: currentIndex + 1, total: chunks.length, text: chunkText });
    }
    const utterance = new window.SpeechSynthesisUtterance(chunkText);
    utterance.lang = usedFallback ? voice.lang : language;
    utterance.voice = voice;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.onend = () => {
      if (runId !== activeRunId) return;
      speakNext();
    };
    utterance.onerror = () => {
      if (runId !== activeRunId) return;
      if (typeof options.onEnd === 'function') options.onEnd();
    };
    synth.speak(utterance);
  };

  speakNext();
  return { started: true, usedFallback, voiceName: voice.name || voice.lang || '' };
}
