import { medicineCards } from '../safety/medicineCards.js';

export function VisitSummary({ data, share, question, className = '' }) {
  const findings = share.warnings && data.report
    ? medicineCards([{ id: 'visit', items: data.items, safety: data.report }]) : [];
  return <section className={'card form-stack visit-summary ' + className}>
    <h2>Shared visit summary</h2>
    {share.allergies && <p><strong>Allergies</strong> · {data.patient?.allergies?.join(', ') || 'None recorded'}</p>}
    {share.medicines && <div><h3>Medicines</h3>{data.items.length ? <ul>{data.items.map((m) =>
      <li key={m.id}>{m.brandName || m.rawText} · {m.dose?.asNeeded ? 'As needed' : m.dose?.pattern?.join(', ') || 'Schedule unknown'}
        {' · '}{m.dose?.perTakeCount} units · {m.status || 'unsure'}</li>)}</ul> : <p>No current medicines recorded.</p>}</div>}
    {share.warnings && <div><h3>Warnings and unchecked items</h3>
      {findings.length ? <ul>{findings.map((f) => <li key={f.id}>{f.text}</li>)}</ul> : <p>No findings in the available demo checks.</p>}
    </div>}
    {share.question && <p><strong>Patient’s question</strong> · {question || 'None entered'}</p>}
    <p>Demo information. Confirm with a doctor or pharmacist.</p>
  </section>;
}
