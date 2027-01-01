/**
 * @file client/src/features/elderly/QuestionSteps.jsx - Displays forms one question at a time in simple mode.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Normal mode shows all questions. Simple mode shows one question at a time and reacts immediately when the active patient's simple-mode setting changes.
 * @dependsOn preferences.js and react-i18next
 * @usedBy patient and prescription forms
 * @contract none
 * @status real
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SIMPLE_MODE_EVENT, isSimpleModeActive } from './preferences.js';

export function QuestionSteps({ questions, onSubmit, submitLabel }) {
  const { t } = useTranslation();
  const [simple, setSimple] = useState(isSimpleModeActive);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const sync = () => setSimple(isSimpleModeActive());
    sync();
    window.addEventListener(SIMPLE_MODE_EVENT, sync);
    return () => window.removeEventListener(SIMPLE_MODE_EVENT, sync);
  }, []);

  const currentIndex = Math.min(index, Math.max(0, questions.length - 1));

  function submit(event) {
    event.preventDefault();
    if (simple && currentIndex < questions.length - 1) { setIndex(currentIndex + 1); return; }
    onSubmit(event);
    if (simple) setIndex(0);
  }
  return <form className="form-stack" onSubmit={submit}>
    {simple && <p className="small" aria-live="polite">{t('common.step', { current: currentIndex + 1, total: questions.length })}</p>}
    {questions.map((question, position) => (!simple || position === currentIndex) && <div key={position}>{question}</div>)}
    <div className="medicine-actions">
      {simple && currentIndex > 0 && <button type="button" className="button secondary" onClick={() => setIndex(currentIndex - 1)}>{t('common.back')}</button>}
      <button className="button" type="submit">{simple && currentIndex < questions.length - 1 ? t('common.next') : submitLabel}</button>
    </div>
  </form>;
}
