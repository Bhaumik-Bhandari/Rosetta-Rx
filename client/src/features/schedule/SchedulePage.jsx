/**
 * @file client/src/features/schedule/SchedulePage.jsx - Shows a printable saved schedule with multilingual read-aloud.
 * @explain Displays saved schedule entries in the selected language, supports reading aloud in English, Hindi, or Punjabi, and prints via the browser dialog.
 * @dependsOn prescription repository, ReadScheduleControls, React Router, patient translations
 * @usedBy app/routes.jsx
 * @contract safetyReport.schedule
 * @status real
 */
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../../i18n/index.js';
import { getPrescription } from '../../db/repos/prescriptions.js';
import { ReadScheduleControls } from '../elderly/ReadScheduleControls.jsx';
import { message } from '../safety/messages.js';
import './print.css';

const slots = new Set(['morning', 'afternoon', 'evening', 'night']);

export function SchedulePage() {
  const { t, i18n } = useTranslation();
  const activeLang = i18n.resolvedLanguage || 'en';
  const { id } = useParams();
  const [record, setRecord] = useState(undefined);
  useEffect(() => {
    let active = true;
    getPrescription(id).then((value) => { if (active) setRecord(value || null); })
      .catch(() => { if (active) setRecord(null); });
    return () => { active = false; };
  }, [id]);

  const spokenText = useMemo(() => {
    if (!record?.safety?.schedule?.length) return '';
    return record.safety.schedule.map((entry) => {
      const slotLabel = slots.has(entry.slot) ? message(entry.slot) : entry.slot;
      const itemName = record.items.find((item) => item.id === entry.itemId)?.brandName || t('schedule.unresolved');
      return `${slotLabel}, ${entry.time}, ${itemName}.`;
    }).join(' ');
  }, [record, activeLang, t]);

  if (record === undefined) return <p role="status">{t('schedule.loading')}</p>;
  if (!record?.safety) return <p>{t('schedule.unavailable')}</p>;
  return (
    <section className="schedule-print workspace-stack">
      <h1>{t('schedule.title')}</h1>
      <div className="surface-panel no-print">
        <ReadScheduleControls
          customText={spokenText}
          buttonLabelKey="settings.readPrescription"
          showLanguagePicker
          languageOverride={activeLang}
          onLanguageChange={changeLanguage}
        />
      </div>
      <table>
        <thead><tr><th>{t('schedule.time')}</th><th>{t('schedule.slot')}</th><th>{t('schedule.item')}</th></tr></thead>
        <tbody>
          {record.safety.schedule.map((entry, index) => (
            <tr key={index}>
              <td>{entry.time}</td>
              <td>{slots.has(entry.slot) ? message(entry.slot) : entry.slot}</td>
              <td>{record.items.find((item) => item.id === entry.itemId)?.brandName || t('schedule.unresolved')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="button no-print self-start" onClick={() => window.print()}>{t('schedule.print')}</button>
    </section>
  );
}
