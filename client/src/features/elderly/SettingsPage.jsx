/**
 * @file client/src/features/elderly/SettingsPage.jsx - Controls patient display preferences.
 * @explain Patients can select a language and per-patient simple mode saved strictly for the active profile. Browser reminders require an explicit choice on this device.
 * @dependsOn i18n, preferences.js, familyProfiles.js, patients.js, and reminder preferences
 * @usedBy app/routes.jsx
 * @contract none
 * @status real
 */
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../../i18n/index.js';
import { LanguagePicker } from '../../i18n/LanguagePicker.jsx';
import { getSession } from '../../auth/session.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';
import { getPatient } from '../../db/repos/patients.js';
import { getSimpleMode, setSimpleMode } from './preferences.js';
import { ReadScheduleControls } from './ReadScheduleControls.jsx';
import { PrivacyPanel } from './PrivacyPanel.jsx';
import { getReminderPreference, setReminderPreference } from '../reminders/browserReminders.js';

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const [role, setRole] = useState('');
  const [activePatientId, setActivePatientId] = useState('');
  const [activePatientName, setActivePatientName] = useState('');
  const [simple, setSimple] = useState(false);
  const [reminders, setReminders] = useState(false);
  const [notice, setNotice] = useState('');

  const loadContext = useCallback(async () => {
    const session = await getSession();
    const userRole = session?.user?.role || '';
    setRole(userRole);
    if (userRole === 'patient') {
      const patientId = await getActivePatientId(session);
      setActivePatientId(patientId || '');
      setSimple(getSimpleMode(patientId));
      const record = patientId ? await getPatient(patientId) : null;
      setActivePatientName(record?.name || '');
    } else {
      setActivePatientId('');
      setActivePatientName('');
      setSimple(false);
    }
  }, []);

  useEffect(() => {
    loadContext().catch(() => {});
    getReminderPreference().then(setReminders).catch(() => {});
    const onPatientChange = () => { loadContext().catch(() => {}); };
    window.addEventListener('rosetta-patient-change', onPatientChange);
    window.addEventListener('rosetta-sync', onPatientChange);
    return () => {
      window.removeEventListener('rosetta-patient-change', onPatientChange);
      window.removeEventListener('rosetta-sync', onPatientChange);
    };
  }, [loadContext]);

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

  const isPatient = role === 'patient' && Boolean(activePatientId);

  return <section className="workspace-stack">
    <header className="page-header">
      <div>
        <h1>{t('settings.title')}</h1>
        <p className="page-lead">{t('settings.aboutText')}</p>
      </div>
    </header>
    <div className="split-panels settings-grid">
      <section className="surface-panel panel-fill">
        <h2>{t('settings.display')}</h2>
        {isPatient ? (
          <div className="panel-body">
            <label className="check-card">
              <input type="checkbox" checked={simple} onChange={(event) => {
                const enabled = event.target.checked;
                setSimple(enabled);
                setSimpleMode(enabled, activePatientId);
              }} />
              <span>{t('settings.display')}</span>
            </label>
            <p className="small">{t('settings.displayHelp')}</p>
            <p className="small">{t('settings.displayScope', { name: activePatientName || t('family.myProfile') })}</p>
          </div>
        ) : (
          <p className="small">{t('settings.displayPatientOnly')}</p>
        )}
      </section>
      <section className="surface-panel panel-fill">
        <h2>{t('settings.language')}</h2>
        <div className="panel-body">
          <LanguagePicker />
          <p className="small">{t('settings.translationNote')}</p>
        </div>
      </section>
      <section className="surface-panel panel-fill">
        <h2>{t('settings.reminders')}</h2>
        <div className="panel-body">
          <p className="small">{t('settings.remindersHelp')}</p>
          <div className="panel-actions">
            <button type="button" className="button secondary" onClick={toggleReminders}>{t(reminders ? 'settings.disable' : 'settings.enable')}</button>
          </div>
          {notice && <p role="status" className="inline-notice">{notice}</p>}
        </div>
      </section>
      <section className="surface-panel panel-fill">
        <h2>{t('settings.read')}</h2>
        <div className="panel-body">
          <ReadScheduleControls showVoicePicker showLanguagePicker languageOverride={i18n.resolvedLanguage || 'en'} onLanguageChange={changeLanguage} />
        </div>
      </section>
    </div>
    <PrivacyPanel />
    <section className="surface-panel panel-compact">
      <h2>{t('settings.about')}</h2>
      <p className="small">{t('settings.aboutText')}</p>
    </section>
  </section>;
}
