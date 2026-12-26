/**
 * @file server/src/seed/patientScenarios.js - Adds the four fictional patient examples.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This seed adds a saved demo prescription only when the matching demo patient has none. Reports are generated from the existing unverified demo knowledge base.
 * @dependsOn patient-scenarios.json, Patient and Prescription models
 * @usedBy seed.js
 * @contract Prescription and SafetyReport
 * @status real
 */
import { randomUUID } from 'node:crypto';
import scenarios from '../../../data/synthetic_prescriptions/patient-scenarios.json' with { type: 'json' };
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';

export async function seedPatientScenarios(workerId) {
  for (const scenario of scenarios) {
    if (scenario.verified !== false) continue;
    const patient = await Patient.findOne({ name: scenario.patientName, createdBy: workerId }).lean();
    if (!patient || await Prescription.exists({ patientId: patient.id })) continue;
    const now = new Date().toISOString();
    await Prescription.create({
      id: randomUUID(), patientId: patient.id, source: 'manual', items: scenario.items,
      safety: { ...scenario.safety, generatedAt: now }, status: 'confirmed',
      createdBy: workerId, createdAt: now, version: 1,
    });
  }
}
