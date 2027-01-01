/**
 * @file server/src/seed/caregiverDemo.js - Seeds a second fictional patient account.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This account can receive a consented caregiver view during a demo. It has its own patient profile and uses the existing demo password hash.
 * @dependsOn User and Patient models
 * @usedBy seed.js
 * @contract existing patient account
 * @status real
 */
import { randomUUID } from 'node:crypto';
import { User } from '../models/User.js';
import { Patient } from '../models/Patient.js';

export async function seedCaregiverDemo(workerId, passwordHash) {
  const email = 'caregiver@demo.test';
  const existing = await User.findOne({ email });
  if (existing) return;
  const now = new Date().toISOString();
  const patient = await Patient.create({
    id: randomUUID(), name: 'Demo Caregiver Profile', dob: '1984-01-01', village: 'Example Village',
    allergies: [], conditions: [], createdBy: workerId, createdAt: now, updatedAt: now, version: 1,
  });
  await User.create({
    id: randomUUID(), email, name: 'Demo Caregiver', role: 'patient', passwordHash, patientId: patient.id,
  });
}
