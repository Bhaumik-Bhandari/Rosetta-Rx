/**
 * @file client/src/features/safety/refreshMedicineData.js - Keeps cached medicine views available.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The local view is loaded before a remote refresh. A failed refresh leaves that view available for retry.
 * @dependsOn supplied cache and refresh callbacks
 * @usedBy MedicinesPage.jsx
 * @contract none
 * @status real
 */
export async function refreshMedicineData(readCache, refreshRemote) {
  await readCache();
  if (!refreshRemote) return true;
  try {
    const refreshed = await refreshRemote();
    await readCache();
    return refreshed !== false;
  } catch {
    return false;
  }
}
