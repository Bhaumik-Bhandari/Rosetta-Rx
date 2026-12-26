/**
 * @file client/src/features/safety/messages.js - Translates patient safety wording.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The English templates remain available to tests and other callers. The active locale supplies the displayed wording.
 * @dependsOn i18n and the English locale
 * @usedBy patient medicine reports
 * @contract SafetyReport
 * @status real
 */
import i18n from '../../i18n/index.js';
import en from '../../i18n/locales/en.js';

export const messages = en.safety;
export function message(key, values = {}) {
  if (!(key in messages)) return '';
  return i18n.t('safety.' + key, values);
}
