/**
 * @file scripts/build_patient_scenarios.js - Builds the four illustrative patient cases.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The cases reuse the existing engine test examples and unverified demo knowledge base. The generated reports come from the same engine used by the client.
 * @dependsOn client/src/engine/index.js and client/public/data
 * @usedBy server/src/seed/patientScenarios.js
 * @contract Prescription and SafetyReport
 * @status real
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { buildSafetyReport } from '../client/src/engine/index.js';

const readData = (name) => JSON.parse(readFileSync(new URL('../client/public/data/' + name + '.json', import.meta.url), 'utf8'));
const kb = { drugs: readData('drugs'), interactions: readData('interactions') };
const cases = [
  { patientName: 'Demo Patient One', lines: [['demo-001', 4, 2], ['demo-002', 2, 1]], allergies: [] },
  { patientName: 'Demo Patient Two', lines: [['demo-007', 1, 1], ['demo-008', 1, 1]], allergies: [] },
  { patientName: 'Demo Patient Three', lines: [['demo-004', 1, 1]], allergies: ['amoxicillin'] },
  { patientName: 'Demo Patient Four', lines: [['demo-006', 2, 1], ['demo-005', 3, 1]], allergies: [] },
];
const scenarios = cases.map((scenario, caseIndex) => {
  const items = scenario.lines.map(([drugId, timesPerDay, perTakeCount], lineIndex) => {
    const drug = kb.drugs.find((row) => row.drugId === drugId);
    if (!drug || drug.verified !== false) throw new Error('Expected an unverified demo row.');
    const suffix = String(caseIndex * 10 + lineIndex + 1).padStart(12, '0');
    return {
      id: '00000000-0000-4000-8000-' + suffix,
      rawText: drug.brand, resolvedDrugId: drugId, brandName: drug.brand, salts: drug.salts,
      dose: { perTakeCount, timesPerDay, asNeeded: false }, readConfidence: 1,
      candidates: [{ drugId, label: drug.brand, score: 1 }], readStatus: 'confirmed',
    };
  });
  const safety = buildSafetyReport([{ items }], { dob: '1980-01-01', allergies: scenario.allergies }, kb);
  safety.generatedAt = '2026-12-21T00:00:00.000Z';
  return { patientName: scenario.patientName, verified: false, items, safety };
});
writeFileSync(new URL('../data/synthetic_prescriptions/patient-scenarios.json', import.meta.url), JSON.stringify(scenarios, null, 2) + '\n');
