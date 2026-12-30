/**
 * @file client/src/features/elderly/speech.js - Reads a schedule using an available device voice.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Speech is offered only when the selected language has a device voice. Callers show a fallback message when it is unavailable.
 * @dependsOn browser speech synthesis
 * @usedBy TodayPage.jsx
 * @contract none
 * @status real
 */
import { languages } from '../../i18n/index.js';

export function matchingVoice(voices, language) {
  const prefix = language.toLowerCase().split('-')[0];
  return voices.find((voice) => voice.lang.toLowerCase() === language.toLowerCase())
    || voices.find((voice) => voice.lang.toLowerCase().split('-')[0] === prefix);
}

export async function speakSchedule(text, code, options = {}) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
  const synth = window.speechSynthesis;
  const language = languages.find((item) => item.code === code)?.speech || 'en-IN';
  let voices = synth.getVoices();
  if (!voices.length) {
    await new Promise((resolve) => {
      const done = () => { window.clearTimeout(timer); synth.removeEventListener('voiceschanged', done); resolve(); };
      const timer = window.setTimeout(done, 1500);
      synth.addEventListener('voiceschanged', done);
    });
    voices = synth.getVoices();
  }
  const voice = matchingVoice(voices, language);
  if (!voice) return false;
  synth.cancel();
  const utterance = new window.SpeechSynthesisUtterance(text);
  utterance.lang = language;
  utterance.voice = voice;
  if (typeof options.rate === 'number' && Number.isFinite(options.rate)) {
    utterance.rate = Math.min(1.5, Math.max(0.6, options.rate));
  }
  if (typeof options.onEnd === 'function') {
    utterance.onend = options.onEnd;
    utterance.onerror = options.onEnd;
  }
  synth.speak(utterance);
  return true;
}

export function stopSpeech() { window.speechSynthesis?.cancel(); }
