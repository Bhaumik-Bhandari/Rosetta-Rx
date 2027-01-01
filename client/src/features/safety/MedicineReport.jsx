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
  const { t } = useTranslation();
  const cards = medicineCards(report ? [{ id: 'combined', items: records.flatMap((record) => record.items || []), safety: report }] : records);
  const schedule = medicineSchedule(records, drugs);
  const hasReport = Boolean(report || records.some((record) => record.safety));
  const hasSchedule = Object.values(schedule).some((rows) => rows.length);
  return <section className="medicine-page">
    <header className="page-header no-print">
      <div>
        <p className="page-kicker">{message('demo')}</p>
        <h1>{message('title')}</h1>
        <p className="page-lead">{message('savedNote')}</p>
      </div>
      <MedicineIllustration />
    </header>
    <div className="medicine-columns">
      <section className="medicine-findings no-print">
        <div className="section-heading">
          <h2>{message('findings')}</h2>
          <span className="meta-muted tabular-nums">{cards.length}</span>
        </div>
        {!records.length && <p className="empty-note">{message('empty')}</p>}
        {records.length > 0 && !hasReport && <p className="empty-note">{message('noReport')}</p>}
        {hasReport && !cards.length && <p className="empty-note">{message('noFindings')}</p>}
        {cards.map((card) => (
          <article className={'finding-item level-' + card.level} key={card.id}>
            <div className="finding-meta">
              <strong className="finding-level"><span aria-hidden="true">{levels[card.level].icon} </span>{message(levels[card.level].label)}</strong>
              <span aria-hidden="true">·</span>
              <span className="demo-tag">{message('demo')}</span>
            </div>
            <p>{card.text}</p>
            {card.why && (
              <details className="why-details">
                <summary>{t('bagCheck.showWhy')}</summary>
                <div className="why-body">
                  <p>{card.why.detail}</p>
                  <p className="small">{t('bagCheck.whySource', { source: card.why.source })} · {t('bagCheck.whyUnverified')}</p>
                </div>
              </details>
            )}
          </article>
        ))}
      </section>
      <section className="schedule-print surface-panel">
        <h2>{message('schedule')}</h2>
        {!hasSchedule && <p className="empty-note">{message('noSchedule')}</p>}
        {Object.entries(schedule).filter(([, rows]) => rows.length).map(([slot, rows]) => (
          <div className="schedule-group" key={slot}>
            <h3>{message(slot)}</h3>
            <ul className="hairline-list">
              {rows.map((row) => (
                <li key={row.id} className="hairline-row schedule-row">
                  <time className="row-time tabular-nums">{row.time}</time>
                  <div className="row-body">
                    <strong>{row.name}</strong>
                    <span className="row-sub">{row.amount}{row.demo ? ` · ${message('demo')}` : ''}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="medicine-actions no-print">
          <button className="button" disabled={!hasSchedule} onClick={() => window.print()}>{message('print')}</button>
          <button className="button secondary" disabled>{message('share')}</button>
        </div>
      </section>
    </div>
  </section>;
}
