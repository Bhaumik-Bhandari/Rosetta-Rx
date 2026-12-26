/**
 * @file client/src/features/elderly/SettingsPage.jsx - Controls patient display preferences.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Patients can select a language and simple mode. Browser reminders require an explicit choice on this device.
 * @dependsOn i18n, preferences.js and reminder preferences
 * @usedBy app/routes.jsx
 * @contract none
 * @status real
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LanguagePicker } from '../../i18n/LanguagePicker.jsx';
import { getSimpleMode, setSimpleMode } from './preferences.js';
import { ReadScheduleControls } from './ReadScheduleControls.jsx';
import { getReminderPreference, setReminderPreference } from '../reminders/browserReminders.js';

export function SettingsPage() {
  const { t } = useTranslation();
  const [simple, setSimple] = useState(getSimpleMode);
  const [reminders, setReminders] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { getReminderPreference().then(setReminders).catch(() => {}); }, []);
  async function toggleReminders() {
    setNotice('');
    try {
      if (reminders) {
        await setReminderPreference(false);
        setReminders(false);
        return;
      }
      if (!('Notification' in window) || await window.Notification.requestPermission() !== 'granted') {
        setNotice(t('settings.denied'));
        return;
      }
      await setReminderPreference(true);
      setReminders(true);
    } catch { setNotice(t('settings.denied')); }
  }
  return <section className="form-stack">
    <h1>{t('settings.title')}</h1>
    <div className="card form-stack">
      <label><input type="checkbox" checked={simple} onChange={(event) => {
        setSimple(event.target.checked); setSimpleMode(event.target.checked);
      }} /> {t('settings.display')}</label>
      <p>{t('settings.displayHelp')}</p>
    </div>
    <div className="card form-stack">
      <LanguagePicker />
      <p>{t('settings.translationNote')}</p>
    </div>
    <div className="card form-stack">
      <h2>{t('settings.reminders')}</h2><p>{t('settings.remindersHelp')}</p>
      <button className="button secondary" onClick={toggleReminders}>{t(reminders ? 'settings.disable' : 'settings.enable')}</button>
      {notice && <p role="status">{notice}</p>}
    </div>
    <div className="card form-stack"><h2>{t('settings.read')}</h2><ReadScheduleControls /></div>
    <div className="card"><h2>{t('settings.about')}</h2><p>{t('settings.aboutText')}</p></div>
  </section>;
}
