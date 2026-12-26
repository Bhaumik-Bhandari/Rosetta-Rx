/**
 * @file client/src/features/safety/patientReport.js - Combines saved prescriptions for display.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The existing safety engine can review more than one prescription. This helper uses that output for the patient view and keeps each schedule row with its prescription.
 * @dependsOn client/src/engine/index.js
 * @usedBy MedicinesPage.jsx and TodayPage.jsx
 * @contract SafetyReport and Prescription
 * @status real
 */
import { buildSafetyReport } from '../../engine/index.js';

export function patientReport(records, patient, drugs, interactions) {
  const confirmed = records.filter((record) => record.status === 'confirmed');
  if (!patient || !drugs.length || !interactions.length || !confirmed.length) {
    return { records: confirmed, report: null };
  }
  const report = buildSafetyReport(confirmed, patient, { drugs, interactions });
  const displayRecords = confirmed.map((record) => {
    const itemIds = new Set((record.items || []).map((item) => item.id));
    return { ...record, safety: { ...record.safety, schedule: report.schedule.filter((entry) => itemIds.has(entry.itemId)) } };
  });
  return { records: displayRecords, report };
}
