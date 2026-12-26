/**
 * @file client/src/i18n/LanguagePicker.jsx - Selects the patient interface language.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The picker uses the same saved language preference on login and in Settings.
 * @dependsOn i18n/index.js and react-i18next
 * @usedBy LoginPage.jsx and SettingsPage.jsx
 * @contract none
 * @status real
 */
import { useTranslation } from 'react-i18next';
import { changeLanguage, languages } from './index.js';

export function LanguagePicker() {
  const { t, i18n } = useTranslation();
  return <label>{t('settings.language')}<select value={i18n.resolvedLanguage || 'en'} onChange={(event) => changeLanguage(event.target.value)}>
    {languages.map((language) => <option key={language.code} value={language.code}>{language.label}</option>)}
  </select></label>;
}
