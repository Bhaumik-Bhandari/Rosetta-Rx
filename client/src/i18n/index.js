/**
 * @file client/src/i18n/index.js - Initializes patient translations.
 * @explain The selected interface language is stored on the device. English is used when a translation is missing.
 * @dependsOn i18next, react-i18next and locale files
 * @usedBy main.jsx and patient screens
 * @contract none
 * @status real
 */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.js';
import hi from './locales/hi.js';
import pa from './locales/pa.js';
import { patientWork } from './patientWork.js';

export const languages = [
  { code: 'en', label: 'English', speech: 'en-IN' },
  { code: 'hi', label: 'हिंदी', speech: 'hi-IN' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ', speech: 'pa-IN' },
];

function savedLanguage() {
  try {
    const code = typeof window !== 'undefined' && window.localStorage.getItem('rosettaLanguage');
    return languages.some((language) => language.code === code) ? code : 'en';
  } catch { return 'en'; }
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: { ...en, cWork: patientWork.en } },
    hi: { translation: { ...hi, cWork: patientWork.hi } }, pa: { translation: { ...pa, cWork: patientWork.pa } } },
  lng: savedLanguage(), fallbackLng: 'en', initImmediate: false,
  interpolation: { prefix: '{', suffix: '}', escapeValue: false },
});

export function changeLanguage(code) {
  if (!languages.some((language) => language.code === code)) return;
  try { window.localStorage.setItem('rosettaLanguage', code); } catch { /* The current session can still change language. */ }
  return i18n.changeLanguage(code);
}

function updateDocumentLanguage(language) {
  if (typeof document !== 'undefined') document.documentElement.lang = language || 'en';
}
i18n.on('languageChanged', updateDocumentLanguage);
updateDocumentLanguage(i18n.resolvedLanguage);
export default i18n;
