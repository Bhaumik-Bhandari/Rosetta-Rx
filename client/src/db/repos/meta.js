/** @file client/src/db/repos/meta.js - Stores the device id and Lamport clock in IndexedDB. @owner A @author A (written with ChatGPT during the foundation task) @explain A stable device id identifies local changes. The clock increments inside a transaction so queued changes can be ordered consistently. @dependsOn db.js @usedBy patient repository and sync @contract change schema @status real */
import { db } from '../db.js';

export async function nextDeviceClock() {
  return db.transaction('rw', db.meta, async () => {
    let device = await db.meta.get('deviceId');
    if (!device) { device = { key: 'deviceId', value: crypto.randomUUID() }; await db.meta.put(device); }
    const clock = (await db.meta.get('lamport'))?.value || 0;
    await db.meta.put({ key: 'lamport', value: clock + 1 });
    return { deviceId: device.value, lamport: clock + 1 };
  });
}
