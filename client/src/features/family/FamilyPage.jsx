/**
 * @file client/src/features/family/FamilyPage.jsx - Manages device-local family profiles.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Patients can switch between their own profile and additional profiles saved on this device. Family profiles and their prescriptions remain local.
 * @dependsOn familyProfiles.js, session service and React Router
 * @usedBy app/routes.jsx
 * @contract Patient fields
 * @status real
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QuestionSteps } from '../elderly/QuestionSteps.jsx';
import { getSession } from '../../auth/session.js';
import { createFamilyProfile, getActivePatientId, listFamilyProfiles, selectFamilyProfile } from '../../db/repos/familyProfiles.js';
import { listDoseLogs } from '../../db/repos/doseLogs.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { readSyncStatus } from '../../sync/syncStatus.js';
import { buildTodayView } from '../today/todaySchedule.js';

export function FamilyPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [active, setActive] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', dob: '', village: '' });
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    let mounted = true;
    async function load() {
      const current = await getSession();
      if (!current?.user.patientId) { if (mounted) setError(t('family.patientOnly')); return; }
      const [family, selected] = await Promise.all([listFamilyProfiles(current.user.id), getActivePatientId(current)]);
      const [records, logs, sync] = await Promise.all([listPatientPrescriptions(selected), listDoseLogs(selected), readSyncStatus(current)]);
      const { entries } = buildTodayView(records, logs, new Date());
      if (mounted) setSummary({ total: entries.length, unrecorded: entries.filter((entry) => !['taken', 'skipped'].includes(entry.log?.status)).length, lastSync: sync.lastSync });
      if (mounted) { setSession(current); setProfiles(family); setActive(selected); }
    }
    load().catch(() => { if (mounted) setError(t('family.error')); });
    return () => { mounted = false; };
  }, [t]);
  async function select(id) {
    try { await selectFamilyProfile(session, id); setActive(id); navigate('/today'); }
    catch { setError(t('family.error')); }
  }
  async function add(event) {
    event.preventDefault();
    try {
      const profile = await createFamilyProfile(session, { ...form, allergies: [], conditions: [] });
      setProfiles([...profiles, profile]); setAdding(false); setForm({ name: '', dob: '', village: '' });
    } catch { setError(t('family.error')); }
  }
  function change(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  return <section className="form-stack">
    <h1>{t('family.title')}</h1><p>{t('family.localNote')}</p>
    {error && <p role="alert">{error}</p>}
    {summary && <section className="card form-stack">
      <h2>{t('family.dailySummaryTitle')}</h2>
      <p>{t('family.dailySummaryBody', { unrecorded: summary.unrecorded, total: summary.total })}</p>
      <p>{t('family.offlineSyncNote', { date: summary.lastSync ? new Date(summary.lastSync).toLocaleString() : t('sync.never') })}</p>
    </section>}
    {session && <div className="card form-stack">
      <h2>{t('family.profiles')}</h2>
      <div><strong>{t('family.myProfile')}</strong> {active === session.user.patientId && <span> · {t('family.active')}</span>}
        <button className="button secondary" onClick={() => select(session.user.patientId)}>{t('family.open')}</button></div>
      {profiles.map((profile) => <div className="family-row" key={profile.id}>
        <strong>{profile.name}</strong> {active === profile.id && <span> · {t('family.active')}</span>}
        <div className="medicine-actions"><button className="button secondary" onClick={() => select(profile.id)}>{t('family.open')}</button>
          <Link className="button secondary" to={'/patients/' + profile.id + '/edit'}>{t('family.edit')}</Link></div>
      </div>)}
      {!adding && <button className="button" onClick={() => setAdding(true)}>{t('family.add')}</button>}
    </div>}
    {adding && <div className="card form-stack">
      <h2>{t('family.add')}</h2>
      <QuestionSteps questions={[
        <label>{t('family.name')}<input required name="name" value={form.name} onChange={change} /></label>,
        <label>{t('family.dob')}<input required type="date" name="dob" value={form.dob} onChange={change} /></label>,
        <label>{t('family.village')}<input required name="village" value={form.village} onChange={change} /></label>,
      ]} onSubmit={add} submitLabel={t('family.save')} />
      <button type="button" className="button secondary" onClick={() => setAdding(false)}>{t('family.cancel')}</button>
    </div>}
    <section className="card form-stack"><p>{t('caregiver.note')}</p>
      <Link className="button secondary" to="/caregiver">{t('caregiver.title')}</Link>
    </section>
  </section>;
}
