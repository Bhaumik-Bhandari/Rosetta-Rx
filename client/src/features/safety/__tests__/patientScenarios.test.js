/**
 * @file client/src/features/safety/__tests__/patientScenarios.test.js - Checks the four saved demo cases.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain These cases reuse the unverified demo knowledge base. They check the saved reports and a combined prescription view.
 * @dependsOn generated patient scenarios, safety engine, patientReport.js
 * @usedBy npm test
 * @contract Prescription and SafetyReport
 * @status real
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildSafetyReport } from '../../../engine/index.js';
import { patientReport } from '../patientReport.js';
import { medicineCards, medicineSchedule } from '../medicineCards.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const scenarios = read('../../../../../data/synthetic_prescriptions/patient-scenarios.json');
const drugs = read('../../../../public/data/drugs.json');
const interactions = read('../../../../public/data/interactions.json');

describe('four demo patient cases', () => {
  it('shows the requested findings and schedules from the existing engine', () => {
    const expected = [['soon'], ['soon'], ['soon'], ['space']];
    scenarios.forEach((scenario, index) => {
      const patient = { dob: '1980-01-01', allergies: index === 2 ? ['amoxicillin'] : [] };
      const rebuilt = buildSafetyReport([{ items: scenario.items }], patient, { drugs, interactions });
      expect(scenario.verified).toBe(false);
      expect(rebuilt.schedule).toEqual(scenario.safety.schedule);
      const record = { ...scenario, id: 'rx-' + index, status: 'confirmed' };
      expect(medicineCards([record]).map((card) => card.level)).toEqual(expect.arrayContaining(expected[index]));
      expect(Object.values(medicineSchedule([record], drugs)).flat().length + rebuilt.unresolved.length).toBeGreaterThan(0);
    });
  });

  it('includes findings across separate saved prescriptions', () => {
    const scenario = scenarios[1];
    const records = scenario.items.map((item, index) => ({ id: 'rx-' + index, status: 'confirmed', items: [item] }));
    const view = patientReport(records, { allergies: [] }, drugs, interactions);
    expect(view.report.interactions[0].severity).toBe('severe');
    expect(view.records.flatMap((record) => record.safety.schedule)).toHaveLength(view.report.schedule.length);
  });
});
