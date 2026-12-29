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
  return <section className="workspace-stack">
    <header className="page-header">
      <div>
        <h1>{t('settings.title')}</h1>
        <p className="page-lead">{t('settings.aboutText')}</p>
      </div>
    </header>
    <div className="split-panels">
      <section className="surface-panel form-stack">
        <h2>{t('settings.display')}</h2>
        <label>
          <input type="checkbox" checked={simple} onChange={(event) => {
            setSimple(event.target.checked); setSimpleMode(event.target.checked);
          }} />
          <span>{t('settings.display')}</span>
        </label>
        <p className="small">{t('settings.displayHelp')}</p>
      </section>
      <section className="surface-panel form-stack">
        <h2>{t('settings.language')}</h2>
        <LanguagePicker />
        <p className="small">{t('settings.translationNote')}</p>
      </section>
      <section className="surface-panel form-stack">
        <h2>{t('settings.reminders')}</h2>
        <p className="small">{t('settings.remindersHelp')}</p>
        <div>
          <button className="button secondary" onClick={toggleReminders}>{t(reminders ? 'settings.disable' : 'settings.enable')}</button>
        </div>
        {notice && <p role="status" className="inline-notice">{notice}</p>}
      </section>
      <section className="surface-panel form-stack">
        <h2>{t('settings.read')}</h2>
        <ReadScheduleControls />
      </section>
    </div>
    <section className="surface-panel">
      <h2>{t('settings.about')}</h2>
      <p>{t('settings.aboutText')}</p>
    </section>
  </section>;
}
