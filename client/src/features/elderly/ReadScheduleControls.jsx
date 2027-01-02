/**
 * @file client/src/features/elderly/ReadScheduleControls.jsx - Reads schedules or custom prescription text aloud with natural voice selection.
 * @explain Ranks Neural/Natural/Google/Microsoft voices first, supports choosing a voice per language, testing the voice, adjusting speed, and reading aloud in English, Hindi, or Punjabi.
 * @dependsOn speech.js, patient repositories, todaySchedule.js, i18n
 * @usedBy TodayPage.jsx, SettingsPage.jsx, MedicineReport.jsx, SchedulePage.jsx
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
import { languages } from '../../i18n/index.js';
import { patientReport } from '../safety/patientReport.js';
import { buildTodayView } from '../today/todaySchedule.js';
import {
  getSavedVoiceUri,
  languageToSpeechCode,
  loadAvailableVoices,
  matchingVoices,
  setSavedVoiceUri,
  speakSchedule,
  stopSpeech,
} from './speech.js';

async function loadEntries() {
  const patientId = await getActivePatientId(await getSession());
  if (!patientId) return [];
  const [patient, records, logs, drugs, interactions, ingredients] = await Promise.all([
    getPatient(patientId), listPatientPrescriptions(patientId), listDoseLogs(patientId),
    listDrugs(), listInteractions(), listIngredients(),
  ]);
  return buildTodayView(patientReport(records, patient, drugs, interactions, ingredients).records, logs, new Date()).entries;
}

export function ReadScheduleControls({
  entries,
  customText,
  buttonLabelKey = 'settings.read',
  showVoicePicker = false,
  showLanguagePicker = false,
  languageOverride,
  onLanguageChange,
}) {
  const { t, i18n } = useTranslation();
  const activeLang = languageOverride || i18n.resolvedLanguage || 'en';
  const [notice, setNotice] = useState('');
  const [noticeValues, setNoticeValues] = useState({});
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState(0.9);
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(() => getSavedVoiceUri(activeLang));
  const [progress, setProgress] = useState(null);
  const started = useRef(false);

  useEffect(() => {
    setSelectedVoice(getSavedVoiceUri(activeLang));
  }, [activeLang]);

  useEffect(() => {
    let mounted = true;
    loadAvailableVoices().then((loaded) => {
      if (mounted) setVoices(loaded);
    }).catch(() => {});
    return () => {
      mounted = false;
      if (started.current) stopSpeech();
    };
  }, []);

  const speechCode = languageToSpeechCode(activeLang);
  const matchedVoices = matchingVoices(voices, speechCode);

  async function runSpeech(textToRead) {
    setNotice('');
    setNoticeValues({});
    setProgress(null);
    try {
      const result = await speakSchedule(textToRead, activeLang, {
        rate,
        voiceUri: selectedVoice,
        allowFallback: true,
        onProgress: (info) => setProgress(info),
        onEnd: () => {
          started.current = false;
          setSpeaking(false);
          setProgress(null);
        },
      });
      started.current = result.started;
      setSpeaking(result.started);
      if (!result.started) {
        setNotice('settings.voiceMissing');
      } else if (result.usedFallback) {
        setNotice('settings.voiceFallback');
        setNoticeValues({ voice: result.voiceName });
      } else {
        setNotice('settings.readingNow');
        setNoticeValues({ voice: result.voiceName });
      }
    } catch {
      started.current = false;
      setSpeaking(false);
      setProgress(null);
      setNotice('settings.voiceMissing');
    }
  }

  async function read() {
    if (typeof customText === 'string') {
      await runSpeech(customText.trim() || t('today.spokenEmpty'));
      return;
    }
    const rows = entries || await loadEntries();
    const spoken = rows.map((entry) => t('today.spokenEntry', {
      time: entry.scheduled.time,
      name: entry.item.brandName || entry.item.rawText,
      amount: Number.isFinite(entry.item.dose?.perTakeCount)
        ? t('today.amount', { count: entry.item.dose.perTakeCount })
        : t('today.amountUnknown'),
    })).join(' ');
    await runSpeech(spoken ? t('today.spoken', { entries: spoken }) : t('today.spokenEmpty'));
  }

  async function testVoice() {
    const sample = t('settings.voiceTestSample');
    await runSpeech(sample);
  }

  function stop() {
    stopSpeech();
    started.current = false;
    setSpeaking(false);
    setProgress(null);
    setNotice('');
    setNoticeValues({});
  }

  return (
    <div className="read-controls-bar">
      {showLanguagePicker && onLanguageChange && (
        <div className="read-rate-row" role="group" aria-label={t('settings.readLanguage')}>
          <span className="small">{t('settings.readLanguage')}:</span>
          {languages.map((lang) => (
            <button
              key={lang.code}
              type="button"
              className={'button secondary read-chip' + (activeLang === lang.code ? ' is-active' : '')}
              aria-pressed={activeLang === lang.code}
              onClick={() => onLanguageChange(lang.code)}
            >
              {lang.label}
            </button>
          ))}
        </div>
      )}

      <div className="medicine-actions">
        <button type="button" className="button secondary" onClick={read}>
          {t(buttonLabelKey)}
        </button>
        <button type="button" className="button secondary" onClick={stop} disabled={!speaking}>
          {t('settings.stop')}
        </button>
        {showVoicePicker && (
          <button type="button" className="button secondary" onClick={testVoice}>
            {t('settings.testVoice')}
          </button>
        )}
      </div>

      <div className="read-rate-row" role="group" aria-label={t('settings.readSpeed')}>
        <span className="small">{t('settings.readSpeed')}:</span>
        <button type="button" className={'button secondary read-chip' + (rate === 0.75 ? ' is-active' : '')} aria-pressed={rate === 0.75} onClick={() => setRate(0.75)}>
          {t('settings.speedSlow')}
        </button>
        <button type="button" className={'button secondary read-chip' + (rate === 0.9 ? ' is-active' : '')} aria-pressed={rate === 0.9} onClick={() => setRate(0.9)}>
          {t('settings.speedNormal')}
        </button>
        <button type="button" className={'button secondary read-chip' + (rate === 1.05 ? ' is-active' : '')} aria-pressed={rate === 1.05} onClick={() => setRate(1.05)}>
          {t('settings.speedClear')}
        </button>
      </div>

      {showVoicePicker && (
        <label className="voice-picker-field">
          <span className="small">{t('settings.voiceChoice')}</span>
          <select
            className="voice-select"
            value={selectedVoice}
            onChange={(event) => {
              const uri = event.target.value;
              setSelectedVoice(uri);
              setSavedVoiceUri(activeLang, uri);
            }}
          >
            <option value="">{t('settings.voiceAuto')}</option>
            {matchedVoices.map((voice) => (
              <option key={voice.voiceURI || voice.name} value={voice.voiceURI || voice.name}>
                {voice.name} ({voice.lang})
              </option>
            ))}
          </select>
        </label>
      )}

      {notice && (
        <p role="status" aria-live="polite" className="small read-status-note">
          {t(notice, noticeValues)}
          {progress && progress.total > 1 ? ` (${progress.index}/${progress.total})` : ''}
        </p>
      )}
    </div>
  );
}
