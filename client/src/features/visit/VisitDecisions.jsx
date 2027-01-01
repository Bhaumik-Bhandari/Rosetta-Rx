import { useEffect, useState } from 'react';
import { db } from '../../db/db.js';
import { getSession } from '../../auth/session.js';
import { decideVisitChange } from './visitDecisions.js';

export function VisitDecisions({ note, data }) {
  const [decisions, setDecisions] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { db.meta.get('visitDecisions:' + note.id).then((entry) => setDecisions(entry?.value || {})); }, [note.id]);
  async function decide(index, accepted) {
    setBusy(true); setError('');
    try {
      const session = await getSession();
      if (!session) throw new Error('Sign in again.');
      await decideVisitChange(note, index, accepted, data.patient, data, session.user.id);
      setDecisions((await db.meta.get('visitDecisions:' + note.id))?.value || {});
    } catch (e) { setError(e.message || 'Could not apply the decision.'); }
    finally { setBusy(false); }
  }
  return <div className="form-stack">
    {note.changes.map((change, index) => <div key={index}>
      <p>{change.action} · {change.medicine?.brandName || change.medicine?.rawText ||
        data.items.find((m) => m.id === change.medicineId)?.rawText || change.medicineId}</p>
      {decisions[index] ? <p>{decisions[index]}</p> : <>
        <button className="button secondary" disabled={busy} onClick={() => decide(index, true)}>Accept</button>
        <button className="button secondary" disabled={busy} onClick={() => decide(index, false)}>Decline</button>
      </>}
    </div>)}
    {error && <p role="alert">{error}</p>}
  </div>;
}
