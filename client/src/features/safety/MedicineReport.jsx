/**
 * @file client/src/features/safety/MedicineReport.jsx - Displays patient safety cards and a printable schedule.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This view uses saved report fields and the shared patient wording. Printing focuses on the schedule and preserves the demo labels.
 * @dependsOn medicineCards.js, messages.js, schedule print styles
 * @usedBy MedicinesPage.jsx and SafetyPage.jsx
 * @contract SafetyReport and Prescription
 * @status real
 */
import { useTranslation } from 'react-i18next';
import { MedicineIllustration } from '../visuals3d/MedicineIllustration.jsx';
import { medicineCards, medicineSchedule } from './medicineCards.js';
import { message } from './messages.js';
import '../schedule/print.css';

const levels = {
  soon: { label: 'askSoon', icon: '!' },
  space: { label: 'space', icon: '↔' },
  ask: { label: 'pharmacist', icon: '?' },
  good: { label: 'good', icon: 'i' },
};

export function MedicineReport({ records, drugs, report }) {
  useTranslation();
  const cards = medicineCards(report ? [{ id: 'combined', items: records.flatMap((record) => record.items || []), safety: report }] : records);
  const schedule = medicineSchedule(records, drugs);
  const hasReport = Boolean(report || records.some((record) => record.safety));
  const hasSchedule = Object.values(schedule).some((rows) => rows.length);
  return <section className="medicine-page">
    <header className="medicine-heading no-print"><div><h1>{message('title')}</h1><p>{message('savedNote')}</p></div><MedicineIllustration /></header>
    <div className="medicine-columns">
      <section className="medicine-findings no-print">
        <h2>{message('findings')}</h2>
        {!records.length && <p className="card">{message('empty')}</p>}
        {records.length > 0 && !hasReport && <p className="card">{message('noReport')}</p>}
        {hasReport && !cards.length && <p className="card">{message('noFindings')}</p>}
        {cards.map((card) => <article className={'card medicine-card level-' + card.level} key={card.id}>
          <strong><span aria-hidden="true">{levels[card.level].icon} </span>{message(levels[card.level].label)}</strong>
          <p>{card.text}</p><span className="demo-badge">{message('demo')}</span>
        </article>)}
      </section>
      <section className="schedule-print">
        <h2>{message('schedule')}</h2>
        {!hasSchedule && <p>{message('noSchedule')}</p>}
        {Object.entries(schedule).filter(([, rows]) => rows.length).map(([slot, rows]) => <div className="card schedule-group" key={slot}>
          <h3>{message(slot)}</h3><ul>{rows.map((row) => <li key={row.id}>
            <strong>{row.time} · {row.name}</strong> <span>{row.amount}</span> {row.demo && <span className="demo-badge">{message('demo')}</span>}
          </li>)}</ul>
        </div>)}
        <div className="medicine-actions no-print">
          <button className="button" disabled={!hasSchedule} onClick={() => window.print()}>{message('print')}</button>
          <button className="button secondary" disabled>{message('share')}</button>
        </div>
      </section>
    </div>
  </section>;
}
