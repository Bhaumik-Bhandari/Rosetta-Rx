/**
 * @file client/src/features/supervisor/SupervisorDashboardPage.jsx - Tabbed Clinic Lead & Safety Reviewer workspace.
 * @owner A
 * @author A (written with AI assistance)
 * @explain Provides clinic oversight across urgent flagged prescriptions, live SHA-256 audit hash-chain verification, privacy access logs, per-worker sync/conflict metrics, staff account create/disable controls, and patient delete/tombstone management.
 * @dependsOn apiClient.js, session.js, react-router-dom
 * @usedBy app/routes.jsx
 * @contract /api/supervisor/* and DELETE /api/patients/:id
 * @status real
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../services/apiClient.js';
import { getSession } from '../../auth/session.js';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'urgent', label: 'Urgent queue' },
  { id: 'audit', label: 'Audit & privacy' },
  { id: 'staff', label: 'Sync & staff' },
  { id: 'patients', label: 'Patients & tombstones' },
];

const ACTION_FILTERS = [
  { value: '', label: 'All actions' },
  { value: 'view_patient', label: 'View patient' },
  { value: 'view_timeline', label: 'View timeline' },
  { value: 'audit_verify', label: 'Audit verify' },
  { value: 'audit_verify_all', label: 'Verify all' },
  { value: 'patient_deleted', label: 'Patient deleted' },
  { value: 'staff_created', label: 'Staff created' },
  { value: 'staff_disabled', label: 'Staff disabled' },
  { value: 'staff_enabled', label: 'Staff enabled' },
];

function formatDate(value) {
  if (!value) return 'Never';
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toLocaleString() : String(value);
}

export function SupervisorDashboardPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState('overview');
  const [session, setSession] = useState(null);
  const [summary, setSummary] = useState(null);
  const [urgent, setUrgent] = useState([]);
  const [timelines, setTimelines] = useState([]);
  const [brokenCount, setBrokenCount] = useState(0);
  const [auditChecked, setAuditChecked] = useState(false);
  const [logs, setLogs] = useState([]);
  const [actionFilter, setActionFilter] = useState('');
  const [workers, setWorkers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [patientRows, setPatientRows] = useState([]);
  const [tombstones, setTombstones] = useState([]);
  const [patientQuery, setPatientQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [staffForm, setStaffForm] = useState({ name: '', email: '', role: 'worker', password: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dash, urgentRes, workersRes, staffRes, mgrRes, logsRes] = await Promise.all([
        apiRequest('/supervisor/dashboard'),
        apiRequest('/supervisor/urgent'),
        apiRequest('/supervisor/workers'),
        apiRequest('/supervisor/staff'),
        apiRequest('/supervisor/patients-manager'),
        apiRequest('/supervisor/access-logs?limit=50'),
      ]);
      setSummary(dash);
      setUrgent(urgentRes.urgent || []);
      setWorkers(workersRes.workers || []);
      setStaff(staffRes.staff || []);
      setPatientRows(mgrRes.patients || []);
      setTombstones(mgrRes.tombstones || []);
      setLogs(logsRes.logs || []);
    } catch (failure) {
      setError(failure.message || t('supervisor.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    getSession().then(setSession).catch(() => {});
    loadSummary();
  }, [loadSummary]);

  async function runAuditVerifyAll() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/supervisor/audit-overview');
      setTimelines(res.timelines || []);
      setBrokenCount(res.brokenCount || 0);
      setAuditChecked(true);
      setNotice(
        res.brokenCount
          ? `Verification flagged ${res.brokenCount} timeline mismatch(es).`
          : `All ${res.timelines?.length || 0} patient timelines passed integrity verification.`
      );
      const logsRes = await apiRequest('/supervisor/access-logs?limit=50' + (actionFilter ? '&action=' + encodeURIComponent(actionFilter) : ''));
      setLogs(logsRes.logs || []);
    } catch (failure) {
      setError(failure.message || 'Could not verify patient timelines.');
    } finally {
      setBusy(false);
    }
  }

  async function filterLogs(nextAction) {
    setActionFilter(nextAction);
    try {
      const res = await apiRequest('/supervisor/access-logs?limit=50' + (nextAction ? '&action=' + encodeURIComponent(nextAction) : ''));
      setLogs(res.logs || []);
    } catch (failure) {
      setError(failure.message || 'Could not load access logs.');
    }
  }

  async function createStaff(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest('/supervisor/staff', {
        method: 'POST',
        body: JSON.stringify(staffForm),
      });
      setStaffForm({ name: '', email: '', role: 'worker', password: '' });
      setNotice(`Created ${res.user.role} account for ${res.user.email}.`);
      await loadSummary();
    } catch (failure) {
      setError(failure.message || 'Could not create staff account.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleStaffDisabled(user) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const nextDisabled = !user.disabled;
      await apiRequest('/supervisor/staff/' + encodeURIComponent(user.id), {
        method: 'PATCH',
        body: JSON.stringify({ disabled: nextDisabled }),
      });
      setNotice(`${user.email} is now ${nextDisabled ? 'disabled' : 'active'}.`);
      await loadSummary();
    } catch (failure) {
      setError(failure.message || 'Could not update staff account.');
    } finally {
      setBusy(false);
    }
  }

  async function deletePatient(patient) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiRequest('/patients/' + encodeURIComponent(patient.id), { method: 'DELETE' });
      setConfirmDeleteId('');
      setNotice(`Deleted ${patient.name} and recorded a sync tombstone for offline devices.`);
      await loadSummary();
    } catch (failure) {
      setError(failure.message || 'Could not delete patient.');
    } finally {
      setBusy(false);
    }
  }

  const filteredPatients = useMemo(() => {
    const q = patientQuery.trim().toLowerCase();
    if (!q) return patientRows;
    return patientRows.filter((p) => (
      (p.name || '').toLowerCase().includes(q)
      || (p.village || '').toLowerCase().includes(q)
      || (p.createdByName || '').toLowerCase().includes(q)
    ));
  }, [patientRows, patientQuery]);

  if (loading && !summary) return <p role="status">{t('supervisor.loading')}</p>;

  return <section className="workspace-stack">
    <header className="page-header">
      <div>
        <h1>{t('supervisor.title')}</h1>
        <p className="page-lead">Clinic safety review, timeline integrity, privacy logs, sync oversight, and staff access.</p>
      </div>
      <div className="page-header-actions">
        <button type="button" className="button secondary" disabled={busy} onClick={loadSummary}>{t('supervisor.refresh')}</button>
      </div>
    </header>

    <div className="sup-tabs" role="tablist" aria-label="Supervisor workspace sections">
      {TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={tab === item.id}
          className={tab === item.id ? 'sup-tab active' : 'sup-tab'}
          onClick={() => setTab(item.id)}
        >
          {item.label}
          {item.id === 'urgent' && urgent.length > 0 && <span className="sup-count">{urgent.length}</span>}
        </button>
      ))}
    </div>

    {error && <p role="alert" className="inline-error">{error}</p>}
    {notice && <p role="status" className="inline-notice">{notice}</p>}

    {tab === 'overview' && summary && (
      <>
        <dl className="kpi-strip">
          <div>
            <dt>{t('supervisor.patients')}</dt>
            <dd className="kpi-num tabular-nums">{summary.patients}</dd>
          </div>
          <div>
            <dt>{t('supervisor.urgent')}</dt>
            <dd className={'kpi-num tabular-nums' + (summary.urgentPrescriptions > 0 ? ' tone-amber' : '')}>{summary.urgentPrescriptions}</dd>
          </div>
          <div>
            <dt>{t('supervisor.conflicts')}</dt>
            <dd className={'kpi-num tabular-nums' + (summary.openConflicts > 0 ? ' tone-rose' : '')}>{summary.openConflicts}</dd>
          </div>
          <div>
            <dt>Active staff</dt>
            <dd className="kpi-num tabular-nums">{summary.activeStaff ?? 0}</dd>
          </div>
        </dl>

        <div className="split-panels">
          <section className="surface-panel form-stack">
            <h2>Safety review queue</h2>
            <p className="small">{urgent.length} prescription(s) flagged for review across clinic patients.</p>
            <button type="button" className="button secondary self-start" onClick={() => setTab('urgent')}>Open urgent queue</button>
          </section>
          <section className="surface-panel form-stack">
            <h2>Sync & conflicts</h2>
            <p className="small">
              {summary.lastSync?.time
                ? `Last sync ${formatDate(summary.lastSync.time)} · Device: ${summary.lastSync.deviceId || 'unknown'}`
                : t('supervisor.never')}
            </p>
            <div className="medicine-actions">
              <Link className="button secondary" to="/conflicts">{t('supervisor.reviewConflicts')}</Link>
              <button type="button" className="button secondary" onClick={() => setTab('staff')}>Worker breakdown</button>
            </div>
          </section>
          <section className="surface-panel form-stack">
            <h2>Audit & privacy</h2>
            <p className="small">{summary.accessEvents24h ?? 0} access event(s) in the last 24 hours. Verify hash chains in one click.</p>
            <button type="button" className="button secondary self-start" onClick={() => { setTab('audit'); runAuditVerifyAll(); }}>Verify all timelines</button>
          </section>
          <section className="surface-panel form-stack">
            <h2>Deletions & tombstones</h2>
            <p className="small">{summary.deletedPatients ?? 0} deleted-patient tombstone(s) active for offline device sync.</p>
            <button type="button" className="button secondary self-start" onClick={() => setTab('patients')}>Manage patients</button>
          </section>
        </div>
      </>
    )}

    {tab === 'urgent' && (
      <section className="surface-panel form-stack">
        <div className="section-heading">
          <h2>Urgent flagged prescriptions</h2>
          <span className="small tabular-nums">{urgent.length} flagged</span>
        </div>
        {urgent.length === 0 ? (
          <p className="small">No prescriptions are currently flagged for urgent review.</p>
        ) : (
          <ul className="hairline-list">
            {urgent.map((item) => (
              <li key={item.id} className="hairline-row">
                <div className="row-body">
                  <strong>{item.patientName}{item.village ? ` · ${item.village}` : ''}</strong>
                  <span className="row-sub">{item.brands.join(', ') || 'Prescription items'} — {item.summary}</span>
                  <span className="row-sub">Flagged {formatDate(item.createdAt)}{item.createdByName ? ` · By ${item.createdByName}` : ''}</span>
                </div>
                <span className={'sup-severity ' + (item.severity === 'severe' ? 'sev-high' : 'sev-warn')}>
                  {item.severity === 'severe' ? 'ASK SOON' : 'REVIEW'}
                </span>
                <div className="medicine-actions">
                  <Link className="button secondary" to={`/prescriptions/${item.id}/safety`}>Open report</Link>
                  <Link className="button secondary" to={`/patients/${item.patientId}`}>Patient</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    )}

    {tab === 'audit' && (
      <div className="workspace-stack">
        <section className="surface-panel form-stack">
          <div className="section-heading">
            <h2>Timeline hash-chain verifier</h2>
            <button type="button" className="button" disabled={busy} onClick={runAuditVerifyAll}>
              {busy ? 'Verifying…' : 'Verify all timelines'}
            </button>
          </div>
          {!auditChecked ? (
            <p className="small">Run a live SHA-256 verification across every patient’s synced change history.</p>
          ) : (
            <>
              <p className="small">
                {brokenCount === 0
                  ? `All ${timelines.length} timeline(s) verified intact.`
                  : `${brokenCount} mismatch(es) detected — review immediately.`}
              </p>
              <ul className="hairline-list">
                {timelines.map((row) => (
                  <li key={row.patientId} className="hairline-row">
                    <div className="row-body">
                      <strong>{row.patientName}{row.village ? ` · ${row.village}` : ''}</strong>
                      <span className="row-sub">{row.changeCount} change(s) · Last updated {formatDate(row.lastChangedAt)}</span>
                    </div>
                    <span className={row.valid ? 'sup-status ok' : 'sup-status bad'}>
                      {row.valid ? `Verified (${row.checked})` : `Broken at ${row.brokenAt}`}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="surface-panel form-stack">
          <div className="section-heading">
            <h2>Privacy & access logs</h2>
            <select aria-label="Filter access log action" value={actionFilter} onChange={(e) => filterLogs(e.target.value)}>
              {ACTION_FILTERS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
          </div>
          {logs.length === 0 ? (
            <p className="small">No access log entries match this filter.</p>
          ) : (
            <div className="sup-table-wrap">
              <table className="sup-table">
                <thead>
                  <tr><th>Time</th><th>Actor</th><th>Action</th><th>Patient</th><th>Detail</th></tr>
                </thead>
                <tbody>
                  {logs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="tabular-nums">{formatDate(entry.createdAt)}</td>
                      <td>{entry.actorName} <span className="small">({entry.actorRole})</span></td>
                      <td><code>{entry.action}</code></td>
                      <td>{entry.patientName || '—'}</td>
                      <td className="small">{entry.detail || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    )}

    {tab === 'staff' && (
      <div className="workspace-stack">
        <section className="surface-panel form-stack">
          <h2>Per-worker sync & conflict breakdown</h2>
          <div className="sup-table-wrap">
            <table className="sup-table">
              <thead>
                <tr><th>Worker</th><th>Patients</th><th>Prescriptions</th><th>Open conflicts</th><th>Last sync</th><th>Status</th></tr>
              </thead>
              <tbody>
                {workers.map((w) => (
                  <tr key={w.id}>
                    <td><strong>{w.name}</strong><div className="small">{w.email}</div></td>
                    <td className="tabular-nums">{w.patientsCount}</td>
                    <td className="tabular-nums">{w.prescriptionsCount}</td>
                    <td className="tabular-nums">{w.openConflicts}</td>
                    <td className="small">{w.lastSyncAt ? `${formatDate(w.lastSyncAt)} (${w.lastDeviceId || 'device'})` : 'Never'}</td>
                    <td><span className={w.disabled ? 'sup-status bad' : 'sup-status ok'}>{w.disabled ? 'Disabled' : 'Active'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="split-panels">
          <section className="surface-panel form-stack">
            <h2>Create staff account</h2>
            <form className="form-stack" onSubmit={createStaff}>
              <label>Full name<input required value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} placeholder="Nurse Kavita" /></label>
              <label>Email<input type="email" required value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} placeholder="kavita@demo.test" /></label>
              <label>Role
                <select value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}>
                  <option value="worker">Health worker</option>
                  <option value="doctor">Doctor</option>
                  <option value="supervisor">Supervisor</option>
                </select>
              </label>
              <label>Temporary password (min 8 chars)<input type="password" required minLength={8} value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} /></label>
              <button type="submit" className="button self-start" disabled={busy}>Create account</button>
            </form>
          </section>

          <section className="surface-panel form-stack">
            <h2>Staff directory ({staff.length})</h2>
            <ul className="hairline-list">
              {staff.map((member) => {
                const isSelf = session?.user?.id === member.id;
                return (
                  <li key={member.id} className="hairline-row">
                    <div className="row-body">
                      <strong>{member.name}</strong>
                      <span className="row-sub">{member.email} · {member.role}</span>
                    </div>
                    <span className={member.disabled ? 'sup-status bad' : 'sup-status ok'}>
                      {member.disabled ? 'Disabled' : 'Active'}
                    </span>
                    {!isSelf && (
                      <button
                        type="button"
                        className="button secondary"
                        disabled={busy}
                        onClick={() => toggleStaffDisabled(member)}
                      >
                        {member.disabled ? 'Enable' : 'Disable'}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    )}

    {tab === 'patients' && (
      <div className="workspace-stack">
        <section className="surface-panel form-stack">
          <div className="section-heading">
            <h2>Active patients ({filteredPatients.length})</h2>
            <input
              type="search"
              className="search-input"
              value={patientQuery}
              onChange={(e) => setPatientQuery(e.target.value)}
              placeholder="Search name, village, or worker…"
            />
          </div>
          {filteredPatients.length === 0 ? (
            <p className="small">No active patients match your search.</p>
          ) : (
            <ul className="hairline-list">
              {filteredPatients.map((p) => (
                <li key={p.id} className="hairline-row">
                  <div className="row-body">
                    <strong>{p.name}{p.village ? ` · ${p.village}` : ''}</strong>
                    <span className="row-sub">{p.prescriptionCount} prescription(s) · {p.openConflicts} open conflict(s){p.createdByName ? ` · Worker: ${p.createdByName}` : ''}</span>
                  </div>
                  <div className="medicine-actions">
                    <Link className="button secondary" to={`/patients/${p.id}`}>Open</Link>
                    {confirmDeleteId === p.id ? (
                      <>
                        <button type="button" className="button danger-btn" disabled={busy} onClick={() => deletePatient(p)}>Confirm delete</button>
                        <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirmDeleteId('')}>Cancel</button>
                      </>
                    ) : (
                      <button type="button" className="button secondary" disabled={busy} onClick={() => setConfirmDeleteId(p.id)}>Delete</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface-panel form-stack">
          <h2>Deleted-patient tombstones ({tombstones.length})</h2>
          <p className="small">Tombstones ensure offline devices remove deleted records on their next sync and reject stale edits.</p>
          {tombstones.length === 0 ? (
            <p className="small">No tombstones recorded yet.</p>
          ) : (
            <ul className="hairline-list">
              {tombstones.map((tomb) => (
                <li key={tomb.id} className="hairline-row">
                  <div className="row-body">
                    <strong><code>{tomb.id}</code></strong>
                    <span className="row-sub">Deleted {formatDate(tomb.deletedAt)}{tomb.deletedByName ? ` by ${tomb.deletedByName}` : ''}{tomb.createdByName ? ` · Created by ${tomb.createdByName}` : ''}</span>
                  </div>
                  <span className="sup-status ok">Synced tombstone</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    )}
  </section>;
}
