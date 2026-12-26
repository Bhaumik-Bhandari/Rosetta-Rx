/**
 * @file client/src/i18n/__tests__/locales.test.js - Checks patient locale coverage.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Draft translations retain the English keys and interpolation values. This keeps patient screens usable when the language changes.
 * @dependsOn locale files and i18n
 * @usedBy client test command
 * @contract none
 * @status real
 */
import { describe, expect, it } from 'vitest';
import en from '../locales/en.js';
import hi from '../locales/hi.js';
import pa from '../locales/pa.js';
import i18n, { changeLanguage } from '../index.js';

function placeholders(text) {
  return [...text.matchAll(/{([A-Za-z]+)}/g)].map((match) => match[1]).sort();
}

describe('patient locales', () => {
  it('keeps keys and interpolation fields in the draft translations', () => {
    for (const locale of [hi, pa]) {
      expect(Object.keys(locale).sort()).toEqual(Object.keys(en).sort());
      for (const section of Object.keys(en)) {
        expect(Object.keys(locale[section]).sort()).toEqual(Object.keys(en[section]).sort());
        for (const key of Object.keys(en[section])) {
          expect(placeholders(locale[section][key])).toEqual(placeholders(en[section][key]));
        }
      }
    }
  });
  it('switches language and interpolates patient values', async () => {
    await changeLanguage('hi');
    expect(i18n.t('today.morning', { name: 'Asha' })).toContain('Asha');
    expect(i18n.t('nav.today')).toBe(hi.nav.today);
    await changeLanguage('en');
    expect(i18n.t('today.morning', { name: 'Asha' })).toBe('Good morning, Asha');
  });
});
