/**
 * @file client/src/features/safety/__tests__/MedicineReport.test.jsx - Checks the rendered patient report.
 * @explain Renders the patient report with a fictional saved schedule inside MemoryRouter, verifying safety findings, multilingual read-aloud controls, demo badge, print button, and Show doctor link.
 * @dependsOn MedicineReport.jsx, react-router-dom, React server rendering, Vitest
 * @usedBy npm test
 * @contract SafetyReport and Prescription
 * @status real
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { MedicineReport } from '../MedicineReport.jsx';

describe('MedicineReport', () => {
  it('renders a finding, schedule, demo badge, read-aloud controls, and Show doctor link', () => {
    const record = {
      id: 'rx',
      items: [{ id: 'item', brandName: 'Demo item', resolvedDrugId: 'demo', dose: { perTakeCount: 1 } }],
      safety: {
        duplicates: [],
        interactions: [],
        allergyHits: [{ allergen: 'demo allergen' }],
        unresolved: [],
        schedule: [{ itemId: 'item', slot: 'morning', time: '08:00' }],
      },
    };
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MedicineReport records={[record]} drugs={[{ drugId: 'demo', verified: false }]} />
      </MemoryRouter>,
    );
    expect(html).toContain('ASK SOON');
    expect(html).toContain('demo allergen');
    expect(html).toContain('Morning');
    expect(html).toContain('Demo data');
    expect(html).toContain('Print my schedule');
    expect(html).toContain('Read prescription aloud');
    expect(html).toContain('/doctor-mode');
  });
});
