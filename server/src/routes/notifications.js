/** @file server/src/routes/notifications.js - Lists and marks the signed-in user's demo notices. @owner A @author A (written with ChatGPT during the foundation task) @explain Each user can see only their own inbox and set its read timestamp. All notifications remain in-app demo records. @dependsOn Notification model, auth middleware @usedBy server/src/app.js @contract shared/schemas/notification.schema.json @status real @nextOwner B */
import { Router } from 'express';
import { Notification } from '../models/Notification.js';
import { authenticate } from '../middleware/auth.js';

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);
notificationsRouter.get('/notifications', async (request, response, next) => {
  try { response.json({ notifications: await Notification.find({ userId: request.user.id }).sort({ createdAt: -1 }).lean() }); }
  catch (error) { next(error); }
});
notificationsRouter.post('/notifications/:id/read', async (request, response, next) => {
  try {
    const notification = await Notification.findOneAndUpdate({ id: request.params.id, userId: request.user.id }, { readAt: new Date().toISOString() }, { new: true });
    if (!notification) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Notification not found.' } });
    return response.json({ notification });
  } catch (error) { return next(error); }
});
