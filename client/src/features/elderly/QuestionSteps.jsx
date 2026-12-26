/**
 * @file client/src/features/elderly/QuestionSteps.jsx - Displays forms one question at a time in simple mode.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Normal mode shows all questions. Simple mode validates each visible question before advancing.
 * @dependsOn preferences.js and react-i18next
 * @usedBy patient and prescription forms
 * @contract none
 * @status real
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSimpleMode } from './preferences.js';

export function QuestionSteps({ questions, onSubmit, submitLabel }) {
  const { t } = useTranslation();
  const [simple] = useState(getSimpleMode);
  const [index, setIndex] = useState(0);
  function submit(event) {
    event.preventDefault();
    if (simple && index < questions.length - 1) { setIndex(index + 1); return; }
    onSubmit(event);
    if (simple) setIndex(0);
  }
  return <form className="form-stack" onSubmit={submit}>
    {simple && <p className="small" aria-live="polite">{t('common.step', { current: index + 1, total: questions.length })}</p>}
    {questions.map((question, position) => (!simple || position === index) && <div key={position}>{question}</div>)}
    <div className="medicine-actions">
      {simple && index > 0 && <button type="button" className="button secondary" onClick={() => setIndex(index - 1)}>{t('common.back')}</button>}
      <button className="button" type="submit">{simple && index < questions.length - 1 ? t('common.next') : submitLabel}</button>
    </div>
  </form>;
}
