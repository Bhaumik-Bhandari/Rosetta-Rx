/**
 * @file client/src/features/safety/__tests__/MedicineReport.test.jsx - Checks the rendered patient report.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This test renders the patient report with a fictional saved schedule. It checks the visible labels and disabled sharing control.
 * @dependsOn MedicineReport.jsx, React server rendering, Vitest
 * @usedBy npm test
 * @contract SafetyReport and Prescription
 * @status real
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MedicineReport } from '../MedicineReport.jsx';

describe('MedicineReport', () => {
  it('renders a finding, schedule, demo badge and disabled sharing', () => {
    const record = {
      id: 'rx', items: [{ id: 'item', brandName: 'Demo item', resolvedDrugId: 'demo', dose: { perTakeCount: 1 } }],
      safety: {
        duplicates: [], interactions: [], allergyHits: [{ allergen: 'demo allergen' }], unresolved: [],
        schedule: [{ itemId: 'item', slot: 'morning', time: '08:00' }],
      },
    };
    const html = renderToStaticMarkup(<MedicineReport records={[record]} drugs={[{ drugId: 'demo', verified: false }]} />);
    expect(html).toContain('ASK SOON');
    expect(html).toContain('demo allergen');
    expect(html).toContain('Morning');
    expect(html).toContain('Demo data');
    expect(html).toContain('Print my schedule');
    expect(html).toContain('disabled=""');
  });
});
