/**
 * @file client/src/features/elderly/ReadScheduleControls.jsx - Reads the selected patient's schedule.
 * @explain The controls can use the Today entries or load them from the local cache. A missing device voice produces a visible message.
 * @dependsOn speech.js, patient repositories and todaySchedule.js
 * @usedBy TodayPage.jsx and SettingsPage.jsx
 * @contract DoseLog and SafetyReport
 * @status real
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSession } from '../../auth/session.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';
import { getPatient } from '../../db/repos/patients.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { listDoseLogs } from '../../db/repos/doseLogs.js';
import { listDrugs, listInteractions, listIngredients } from '../../db/repos/kb.js';
import { patientReport } from '../safety/patientReport.js';
import { buildTodayView } from '../today/todaySchedule.js';
import { speakSchedule, stopSpeech } from './speech.js';

async function loadEntries() {
  const patientId = await getActivePatientId(await getSession());
  if (!patientId) return [];
  const [patient, records, logs, drugs, interactions, ingredients] = await Promise.all([
    getPatient(patientId), listPatientPrescriptions(patientId), listDoseLogs(patientId),
    listDrugs(), listInteractions(), listIngredients(),
  ]);
  return buildTodayView(patientReport(records, patient, drugs, interactions, ingredients).records, logs, new Date()).entries;
}

export function ReadScheduleControls({ entries }) {
  const { t, i18n } = useTranslation();
  const [notice, setNotice] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState(0.9);
  const started = useRef(false);
  useEffect(() => () => { if (started.current) stopSpeech(); }, []);
  async function read() {
    setNotice('');
    try {
      const rows = entries || await loadEntries();
      const spoken = rows.map((entry) => t('today.spokenEntry', {
        time: entry.scheduled.time, name: entry.item.brandName || entry.item.rawText,
        amount: Number.isFinite(entry.item.dose?.perTakeCount)
          ? t('today.amount', { count: entry.item.dose.perTakeCount }) : t('today.amountUnknown'),
      })).join(' ');
      const available = await speakSchedule(
        spoken ? t('today.spoken', { entries: spoken }) : t('today.spokenEmpty'),
        i18n.resolvedLanguage || 'en',
        { rate, onEnd: () => { started.current = false; setSpeaking(false); } },
      );
      started.current = available;
      setSpeaking(available);
      setNotice(available ? 'settings.readingNow' : 'settings.voiceMissing');
    } catch {
      started.current = false;
      setSpeaking(false);
      setNotice('settings.voiceMissing');
    }
  }
  function stop() {
    stopSpeech();
    started.current = false;
    setSpeaking(false);
    setNotice('');
  }
  return <div className="read-controls-bar">
    <div className="medicine-actions">
      <button type="button" className="button secondary" onClick={read}>{t('settings.read')}</button>
      <button type="button" className="button secondary" onClick={stop} disabled={!speaking}>{t('settings.stop')}</button>
    </div>
    <div className="read-rate-row" role="group" aria-label={t('settings.readSpeed')}>
      <span className="small">{t('settings.readSpeed')}:</span>
      <button type="button" className={'button secondary' + (rate === 0.75 ? ' is-active' : '')} aria-pressed={rate === 0.75} onClick={() => setRate(0.75)}>{t('settings.speedSlow')}</button>
      <button type="button" className={'button secondary' + (rate === 0.9 ? ' is-active' : '')} aria-pressed={rate === 0.9} onClick={() => setRate(0.9)}>{t('settings.speedNormal')}</button>
    </div>
    {notice && <p role="status" aria-live="polite" className="small">{t(notice)}</p>}
  </div>;
}
