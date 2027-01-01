import { useState } from 'react';
import { getSession } from '../../auth/session.js';
import { setMedicineStatus } from '../../db/repos/medicineStatus.js';

export function MedicineStatusControls({ records, patient, drugs, interactions, onChange }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function update(record, item, status) {
    setBusy(true); setError('');
    try {
      const session = await getSession();
      if (!session || !patient) throw new Error();
      await setMedicineStatus(record.id, item.id, status, patient, { drugs, interactions }, session.user.id);
      await onChange();
    } catch { setError('Could not update medicine status.'); }
    finally { setBusy(false); }
  }
  return <details className="card no-print"><summary>Still taking these medicines?</summary>
    {records.flatMap((record) => (record.items || []).map((item) => <label key={record.id + item.id}>
      {item.brandName || item.rawText}
      <select disabled={busy} value={item.status || 'unsure'} onChange={(e) => update(record, item, e.target.value)}>
        <option value="active">Yes</option><option value="stopped">No</option><option value="unsure">Not sure</option>
      </select>
    </label>))}
    {error && <p role="alert">{error}</p>}
  </details>;
}
