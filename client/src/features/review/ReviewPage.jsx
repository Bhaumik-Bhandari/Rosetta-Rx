/**
 * @file client/src/features/review/ReviewPage.jsx - Reviews reader suggestions beside the selected image.
 * @explain The screen asks the demo reader for suggestions and leaves every line pending. If it is unavailable, users can enter lines manually and confirm each one.
 * @dependsOn AI client, Dexie, demo knowledge base and engine
 * @usedBy app/routes.jsx
 * @contract prescription and prescriptionItem schemas
 * @status real
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { db } from '../../db/db.js';
import { getPhotoDraft, removePhotoDraft } from '../capture/photoDrafts.js';
import { listDrugs, listInteractions } from '../../db/repos/kb.js';
import { nextDeviceClock } from '../../db/repos/meta.js';
import { getPatient } from '../../db/repos/patients.js';
import { isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { getSession } from '../../auth/session.js';
import { loadReviewDraft, saveReviewDraft, clearReviewDraft } from './reviewDraft.js';
import { newReviewLine as blankLine, prepareReviewLines, recognizedStrength } from './readingLines.js';
import { ImageCropPreview } from './ImageCropPreview.jsx';
import { readPrescription, parsePrescription } from '../../services/aiClient.js';
import { buildSafetyReport, parseFrequency } from '../../engine/index.js';
import { allowSaveRetry, beginSave } from '../capture/saveGuard.js';
import { LineCrop } from './LineCrop.jsx';
import { speakSchedule } from '../elderly/speech.js';

export function ReviewPage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(null);
  const [imageUrl, setImageUrl] = useState('');
  const [sourceImage, setSourceImage] = useState(null);
  const [drugs, setDrugs] = useState([]);
  const [lines, setLines] = useState([]);
  const [diagnosis, setDiagnosis] = useState(null);
  const [readerInfo, setReaderInfo] = useState(null);
  const [readerFailed, setReaderFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [isSample, setIsSample] = useState(false);
  const [loadedId, setLoadedId] = useState('');
  const [draftSaveError, setDraftSaveError] = useState(false);
  const [message, setMessage] = useState('flow.reading');
  const saving = useRef(false);
  useEffect(() => {
    let url;
    let cancelled = false;
    async function load() {
      const memoryDraft = getPhotoDraft(id);
      const record = memoryDraft?.record || await db.prescriptions.get(id);
      if (!record) { setMessage('flow.draftMissing'); return; }
      setDraft(record);
      setDrugs(await listDrugs());
      const [image, snapshot] = await Promise.all([
        memoryDraft ? Promise.resolve({ blob: memoryDraft.image, isSample: memoryDraft.isSample }) : db.images.get(record.imageRef),
        memoryDraft ? Promise.resolve(null) : loadReviewDraft(id),
      ]);
      if (cancelled) return;
      setIsSample(Boolean(image?.isSample));
      if (image) {
        setSourceImage(image.blob);
        url = URL.createObjectURL(image.blob);
        setImageUrl(url);
      }
      if (snapshot) {
        setLines(snapshot.lines);
        setDiagnosis(snapshot.diagnosis || null);
        setReaderInfo(snapshot.readerInfo || null);
        const failed = Boolean(snapshot.readerFailed || snapshot.lines.every((line) => !line.text && !line.drugId && !line.frequency));
        setReaderFailed(failed);
        setMessage(failed ? 'flow.readerMissing' : 'flow.restored');
        setLoadedId(id);
        return;
      }
      if (!image) {
        setMessage('flow.imageMissing');
        setLines([blankLine()]);
        if (!memoryDraft) setLoadedId(id);
        return;
      }
      try {
        const reading = await readPrescription(image.blob, record.patientId);
        const result = await prepareReviewLines(reading.lines, parsePrescription);
        if (!cancelled) {
          setReaderInfo(reading.comparison || reading.engine === 'medgemma2' ? { engine: reading.engine, model: reading.model, comparison: reading.comparison || [] } : null);
          setDiagnosis(reading.extraction?.diagnosis || null);
          setLines(result.lines);
          setMessage(result.empty ? 'flow.noText' : result.parseFailed ? 'flow.parsePartial' : 'flow.suggestions');
          if (!memoryDraft) setLoadedId(id);
        }
      } catch {
        if (!cancelled) {
          setLines([blankLine()]);
          setReaderFailed(true);
          setMessage('flow.readerMissing');
          if (!memoryDraft) setLoadedId(id);
        }
      }
      if (!cancelled) setLoadedId(id);
    }
    load().catch(() => setMessage('flow.draftError'));
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [id]);

  useEffect(() => {
    if (loadedId !== id || getPhotoDraft(id)) return;
    let active = true;
    saveReviewDraft(id, lines, readerInfo, readerFailed, diagnosis)
      .then(() => { if (active) setDraftSaveError(false); })
      .catch(() => { if (active) setDraftSaveError(true); });
    return () => { active = false; };
  }, [id, loadedId, lines, readerInfo, readerFailed, diagnosis]);

  async function retryReading() {
    if (!draft || retrying) return;
    setRetrying(true);
    setMessage('flow.reading');
    try {
      const memoryDraft = getPhotoDraft(id);
      const image = memoryDraft ? { blob: memoryDraft.image } : await db.images.get(draft.imageRef);
      if (!image?.blob) { setMessage('flow.imageMissing'); return; }
      const reading = await readPrescription(image.blob, draft.patientId);
      const result = await prepareReviewLines(reading.lines, parsePrescription);
      setReaderInfo(reading.comparison || reading.engine === 'medgemma2' ? { engine: reading.engine, model: reading.model, comparison: reading.comparison || [] } : null);
      if (reading.extraction?.diagnosis) setDiagnosis(reading.extraction.diagnosis);
      // Preserve any lines entered manually while the reader was unavailable.
      setLines((current) => [...current.filter((line) => line.text || line.drugId || line.frequency), ...result.lines]);
      setReaderFailed(false);
      setMessage(result.empty ? 'flow.noText' : result.parseFailed ? 'flow.parsePartial' : 'flow.suggestions');
    } catch { setReaderFailed(true); setMessage('flow.readerMissing'); }
    finally { setRetrying(false); }
  }

  function update(index, fields) {
    setLines((current) => current.map((line, i) => i === index ? { ...line, ...fields, confirmed: fields.confirmed ?? false } : line));
  }
  const valid = (line) => drugs.some((drug) => drug.drugId === line.drugId) && Boolean(parseFrequency(line.frequency));
  async function save() {
    if (!beginSave(saving)) return;
    try {
      const items = lines.map((line) => {
        const drug = drugs.find((row) => row.drugId === line.drugId);
        const parsed = parseFrequency(line.frequency);
        return { id: line.id, status: line.status || 'unsure', rawText: line.text || drug.brand, resolvedDrugId: drug.drugId, brandName: drug.brand, salts: drug.salts,
          dose: { perTakeCount: parsed.perTakeCount, timesPerDay: parsed.timesPerDay, pattern: parsed.slots, asNeeded: parsed.asNeeded, ...(parsed.durationDays ? { durationDays: parsed.durationDays } : {}) },
          readConfidence: line.confidence, candidates: line.candidates, readStatus: 'confirmed' };
      });
      const patient = await getPatient(draft.patientId);
      const session = await getSession();
      const interactions = await listInteractions();
      const record = { ...draft, items, status: 'confirmed' };
      record.safety = buildSafetyReport([record], patient, { drugs, interactions });
      const memoryDraft = getPhotoDraft(id);
      async function saveImage() {
        if (!memoryDraft) return;
        await db.images.put({ id: record.imageRef, prescriptionId: id, blob: memoryDraft.image });
        await db.meta.put({ key: 'photoConsent:' + record.imageRef, value: memoryDraft.consentAt });
      }
      if (await isLocalFamilyProfile(draft.patientId)) {
        await db.transaction('rw', db.prescriptions, db.images, db.meta, async () => {
          await saveImage(); await db.prescriptions.put(record);
        });
        removePhotoDraft(id);
        await clearReviewDraft(id).catch(() => {});
        navigate('/medicines');
        return;
      }
      const clock = await nextDeviceClock();
      const change = { id: crypto.randomUUID(), entity: 'prescription', recordId: id, field: '*', value: record, op: 'create', ...clock, userId: session.user.id, baseVersion: 0, ts: new Date().toISOString(), priority: record.safety.overallSeverity === 'severe' ? 'urgent' : 'normal', synced: false };
      await db.transaction('rw', db.prescriptions, db.changes, db.images, db.meta, async () => {
        await saveImage(); await db.prescriptions.put(record); await db.changes.add(change);
      });
      removePhotoDraft(id);
      await clearReviewDraft(id).catch(() => {});
      window.dispatchEvent(new window.Event('rosetta-queued'));
      navigate(session.user.role === 'patient' ? '/medicines' : '/patients/' + draft.patientId + '/medicines');
    } catch { allowSaveRetry(saving); setMessage('flow.saveError'); }
  }
  return <section className="form-stack review-page"><h1>{t('flow.review')}</h1><p role="status">{t(message)}</p>
    {!readerFailed && lines.some((line) => line.confidence > 0 && line.text) && <p className="review-reading-help">{t('flow.readingNextStep')}</p>}
    {readerFailed && <button className="button secondary" type="button" disabled={retrying} onClick={retryReading}>{t(retrying ? 'flow.reading' : 'flow.retryReading')}</button>}
    {isSample && <p className="sample-reading-banner" role="note">{t('flow.sampleReading')}</p>}
    {draftSaveError && <p role="alert">{t('flow.draftStoreError')}</p>}
    {readerInfo && <details className="card">
      <summary>{t('flow.readerDetails')}</summary>
      <p>{t('flow.selectedReader', { engine: readerInfo.model ? `${readerInfo.engine} (${readerInfo.model})` : readerInfo.engine })}</p>
      {readerInfo.comparison?.length > 0 && <ul>{readerInfo.comparison.map((reader) => <li key={reader.engine}>
        {t('flow.readerScore', { engine: reader.engine, score: Math.round(reader.score * 100) })}
      </li>)}</ul>}
      <p>{t('flow.readerNote')}</p>
    </details>}
    {draft && <Link className="button secondary" to={'/patients/' + draft.patientId + '/prescription'}>Enter medicines manually</Link>}
    {draft && <Link className="button secondary" to={'/patients/' + draft.patientId + '/capture'}>{t('flow.scanAgain')}</Link>}
    <div className="review-layout">
    <div className="review-image">{imageUrl && <ImageCropPreview key={imageUrl} src={imageUrl} />}</div>
    <div className="form-stack">
    {diagnosis && (diagnosis.primary || diagnosis.secondary?.length > 0 || diagnosis.symptoms?.length > 0 || diagnosis.notes) && <div className="card form-stack">
      <h2>Extracted diagnosis (draft)</h2>
      <p>Verify against the prescription image. Unconfirmed draft only.</p>
      <label>Primary diagnosis<input value={diagnosis.primary || ''} onChange={(event) => setDiagnosis({ ...diagnosis, primary: event.target.value })} /></label>
      <label>Secondary conditions<input value={(diagnosis.secondary || []).join(', ')} onChange={(event) => setDiagnosis({ ...diagnosis, secondary: event.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} /></label>
      <label>Symptoms<input value={(diagnosis.symptoms || []).join(', ')} onChange={(event) => setDiagnosis({ ...diagnosis, symptoms: event.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} /></label>
      <label>Notes<input value={diagnosis.notes || ''} onChange={(event) => setDiagnosis({ ...diagnosis, notes: event.target.value })} /></label>
    </div>}
    {lines.map((line, index) => <div className="card form-stack" key={line.id}>
      {sourceImage && imageUrl && <LineCrop image={sourceImage} originalUrl={imageUrl} />}
      <label>{t('flow.written')}<input value={line.text} onChange={(event) => update(index, { text: event.target.value })} /></label>
            <p>{t('flow.confidence', { count: Math.round(line.confidence * 100) })} · {t(line.confidence >= 0.8 ? 'flow.high' : line.confidence >= 0.5 ? 'flow.medium' : 'flow.low')}{line.confidence < 0.5 ? ' · ' + t('flow.lowHelp') : ''}</p>
      {recognizedStrength(line) != null && <p>{t('flow.recognizedStrength', { strength: recognizedStrength(line) })}</p>}
      <label>{t('flow.drug')}<select value={line.drugId} onChange={(event) => update(index, { drugId: event.target.value })}>
        <option value="">{t('flow.chooseDrug')}</option>
        {[...line.candidates, ...drugs.filter((drug) => !line.candidates.some((candidate) => candidate.drugId === drug.drugId)).map((drug) => ({ drugId: drug.drugId, label: drug.brand }))].map((candidate) => <option key={candidate.drugId} value={candidate.drugId}>{candidate.label}{candidate.score !== undefined ? ` · ${Math.round(candidate.score * 100)}%` : ''}</option>)}
      </select></label>
      <label>{t('flow.frequency')}<input value={line.frequency} onChange={(event) => update(index, { frequency: event.target.value })} placeholder={t('flow.frequencyExample')} /></label>
      <label>Still taking this?<select value={line.status || 'unsure'} onChange={(event) => update(index, { status: event.target.value })}>
        <option value="active">Yes</option><option value="stopped">No</option><option value="unsure">Not sure</option>
      </select></label>
      <label><input type="checkbox" disabled={!valid(line)} checked={line.confirmed} onChange={(event) => update(index, { confirmed: event.target.checked })} /> {t('flow.confirmLine')}</label>
      <div className="action-row">
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            const drugLabel = drugs.find((d) => d.drugId === line.drugId)?.brand || line.text || '';
            const spoken = [drugLabel, line.frequency].filter(Boolean).join(', ');
            if (spoken) speakSchedule(spoken, i18n.resolvedLanguage || 'en', { allowFallback: true });
          }}
        >
          {t('settings.listenLine')}
        </button>
        <button type="button" className="button secondary" onClick={() => setLines(lines.filter((_, i) => i !== index))}>{t('flow.removeLine')}</button>
      </div>
    </div>)}
    <button className="button secondary" onClick={() => setLines([...lines, blankLine()])}>{t('flow.addManual')}</button>
    <button className="button" disabled={!draft || !lines.length || lines.some((line) => !line.confirmed || !valid(line))} onClick={save}>{t('flow.save')}</button>
    </div>
    </div>
  </section>;
}
