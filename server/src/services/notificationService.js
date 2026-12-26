/** @file server/src/services/notificationService.js - Creates user-visible in-app notices. @owner A @author A (written with ChatGPT during the foundation task) @explain Appointment workflows use this service so notification creation happens with the business action. It stores demo inbox items and never sends SMS. @dependsOn Notification model @usedBy appointment route @contract shared/schemas/notification.schema.json @status real @nextOwner B */
import { randomUUID } from 'node:crypto';
import { Notification } from '../models/Notification.js';

export function createNotification({ userId, type, title, body, link }) {
  return Notification.create({ id: randomUUID(), userId, type, title, body, link, channel: 'inapp', createdAt: new Date().toISOString() });
}
