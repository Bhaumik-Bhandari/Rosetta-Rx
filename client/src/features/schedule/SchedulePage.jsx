/**
 * @file client/src/features/schedule/SchedulePage.jsx - Shows a printable saved schedule.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This view displays saved schedule entries in the selected language. Printing uses the browser dialog.
 * @dependsOn prescription repository, React Router and patient translations
 * @usedBy app/routes.jsx
 * @contract safetyReport.schedule
 * @status real
 */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getPrescription } from '../../db/repos/prescriptions.js';
import { message } from '../safety/messages.js';
import './print.css';

const slots = new Set(['morning', 'afternoon', 'evening', 'night']);

export function SchedulePage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [record, setRecord] = useState(undefined);
  useEffect(() => {
    let active = true;
    getPrescription(id).then((value) => { if (active) setRecord(value || null); })
      .catch(() => { if (active) setRecord(null); });
    return () => { active = false; };
  }, [id]);
  if (record === undefined) return <p role="status">{t('schedule.loading')}</p>;
  if (!record?.safety) return <p>{t('schedule.unavailable')}</p>;
  return <section className="schedule-print"><h1>{t('schedule.title')}</h1>
    <table><thead><tr><th>{t('schedule.time')}</th><th>{t('schedule.slot')}</th><th>{t('schedule.item')}</th></tr></thead>
      <tbody>{record.safety.schedule.map((entry, index) => <tr key={index}>
        <td>{entry.time}</td><td>{slots.has(entry.slot) ? message(entry.slot) : entry.slot}</td><td>{record.items.find((item) => item.id === entry.itemId)?.brandName || t('schedule.unresolved')}</td>
      </tr>)}</tbody></table>
    <button className="button no-print" onClick={() => window.print()}>{t('schedule.print')}</button>
  </section>;
}
