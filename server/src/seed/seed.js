/** @file server/src/seed/seed.js - Seeds fake users, patients, and doctor slots. @explain This reusable seed function creates synthetic demo accounts with bcrypt hashes and four fictional patients. The command wrapper connects and disconnects, while the dev server can call the function against its own in-memory database. @dependsOn database, User, Patient and Slot models, bcryptjs @usedBy npm run seed and server/src/index.js @contract docs/CONTRACTS.md @status real */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { connectDatabase, closeDatabase } from '../db.js';
import { User } from '../models/User.js';
import { Patient } from '../models/Patient.js';
import { Slot } from '../models/Slot.js';
import { Appointment } from '../models/Appointment.js';
import { bookAppointment } from '../services/bookingService.js';
import { seedCaregiverDemo } from './caregiverDemo.js';
import { seedPatientScenarios } from './patientScenarios.js';
import { seedSupervisorDemo } from './supervisorDemo.js';

const userRows = [
  ['supervisor@demo.test', 'Demo Supervisor', 'supervisor'],
  ['worker1@demo.test', 'Demo Worker 1', 'worker'],
  ['worker2@demo.test', 'Demo Worker 2', 'worker'],
  ['dr.asha@demo.test', 'Demo Doctor Asha', 'doctor'],
  ['dr.ravi@demo.test', 'Demo Doctor Ravi', 'doctor'],
  ['dr.meera@demo.test', 'Demo Doctor Meera', 'doctor'],
  ['patient1@demo.test', 'Demo Patient 1', 'patient'],
];

export async function seedDemoData() {
  const passwordHash = await bcrypt.hash('demo1234', 10);
  const users = new Map();
  for (const [email, name, role] of userRows) {
    const user = await User.findOneAndUpdate(
      { email },
      { $set: { name, role, passwordHash }, $setOnInsert: { id: randomUUID() } },
      { upsert: true, new: true },
    );
    users.set(email, user);
  }

  const worker = users.get('worker1@demo.test');
  if (await Patient.countDocuments() === 0) {
    const rows = [
      ['Demo Patient One', '1980-04-12', 'Sample Village', []],
      ['Demo Patient Two', '1981-05-13', 'Example Village', []],
      ['Demo Patient Three', '1982-06-14', 'Demo Hamlet', ['amoxicillin']],
      ['Demo Patient Four', '1983-07-15', 'Practice Town', []],
    ];
    await Patient.insertMany(rows.map(([name, dob, village, allergies]) => ({
      id: randomUUID(), name, dob, village, allergies, conditions: [], createdBy: worker.id,
      version: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    })));
  }
  await seedPatientScenarios(worker.id);

  const firstPatient = await Patient.findOne({ name: 'Demo Patient One' }) || await Patient.findOne().sort({ createdAt: 1 });
  if (firstPatient) {
    await User.updateOne({ email: 'patient1@demo.test' }, { $set: { patientId: firstPatient.id } });
  }

  for (const doctor of [...users.values()].filter((user) => user.role === 'doctor')) {
    for (let dayOffset = 1; dayOffset <= 7; dayOffset += 1) {
      const date = new Date();
      date.setDate(date.getDate() + dayOffset);
      if (date.getDay() === 0 || date.getDay() === 6) continue;
      for (const hour of [8, 9, 10, 14, 15]) {
        const start = new Date(date);
        start.setHours(hour, 0, 0, 0);
        const end = new Date(start.getTime() + 30 * 60 * 1000);
        await Slot.updateOne({ doctorId: doctor.id, start: start.toISOString() }, {
          $setOnInsert: { doctorId: doctor.id, start: start.toISOString(), end: end.toISOString(), mode: 'inperson' },
        }, { upsert: true });
      }
    }
  }

  const demoDoctor = users.get('dr.asha@demo.test');
  const demoPatientUser = users.get('patient1@demo.test');
  if (firstPatient && demoDoctor && demoPatientUser && await Appointment.countDocuments() === 0) {
    const firstSlot = await Slot.findOne({ doctorId: demoDoctor.id }).sort({ start: 1 });
    if (firstSlot) {
      await bookAppointment({
        patientId: firstPatient.id,
        doctorId: demoDoctor.id,
        slotStart: firstSlot.start,
        slotEnd: firstSlot.end,
        mode: 'inperson',
        reason: 'Demo follow-up: review saved prescription flags',
      }, { id: demoPatientUser.id });
    }
  }
  await seedCaregiverDemo(worker.id, passwordHash);
  await seedSupervisorDemo(users);
  return { users: await User.countDocuments(), patients: await Patient.countDocuments() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await connectDatabase();
    const summary = await seedDemoData();
    console.log(`Seeded ${summary.users} demo users and ${summary.patients} synthetic patients.`);
  } finally {
    await closeDatabase();
  }
}
