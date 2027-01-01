/** @file client/src/features/safety/bagCheckData.js - Read-only load of the active patient's saved medicines. */
import { getSession } from '../../auth/session.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';
import { getPatient } from '../../db/repos/patients.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { listDrugs, listInteractions, listIngredients } from '../../db/repos/kb.js';
import { savedItems } from './bagCheck.js';

export async function loadBagCheckData() {
  const [drugs, interactions, ingredients, session] = await Promise.all(
    [listDrugs(), listInteractions(), listIngredients(), getSession()]);
  const patientId = session ? await getActivePatientId(session) : null;
  const patient = patientId ? await getPatient(patientId) : null;
  const saved = patient ? savedItems(await listPatientPrescriptions(patient.id)) : [];
  return { patient: patient || null, saved, kb: { drugs, interactions, ingredients } };
}
