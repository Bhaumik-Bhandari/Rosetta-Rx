/** @file server/src/models/Notification.js - Stores in-app demo notifications. @owner A @author A (written with ChatGPT during the foundation task) @explain Notifications have a user id and optional read time so the inbox can list and mark them read. No SMS is sent by this model. @dependsOn mongoose @usedBy notification service and notification routes @contract shared/schemas/notification.schema.json @status real @nextOwner B */
import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  type: { type: String, enum: ['appointment', 'urgent', 'reminder', 'conflict', 'system'], required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  channel: { type: String, enum: ['inapp', 'sms-sim'], default: 'inapp' },
  createdAt: { type: String, required: true },
  readAt: String,
  link: String,
}, { versionKey: false });

import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const Notification = usingMemoryDb
  ? createMemoryModel('Notification', { defaults: { channel: 'inapp' }, uniqueIndexes: [['id']] })
  : (mongoose.models.Notification || mongoose.model('Notification', notificationSchema));
