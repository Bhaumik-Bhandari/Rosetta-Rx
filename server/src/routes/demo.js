/** @file server/src/routes/demo.js - Provides the guarded demo history tamper operation. @owner A @author A (written with ChatGPT during the foundation task) @explain The endpoint is available only when DEMO_MODE is enabled and only to supervisors. It changes one stored hash so the audit screen can demonstrate failed verification. @dependsOn Change model and server config @usedBy server/src/app.js @contract shared/schemas/change.schema.json @status real @nextOwner B */
import { Router } from 'express';
import { Change } from '../models/Change.js';
import { config } from '../config/index.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';

export const demoRouter = Router();
demoRouter.post('/demo/tamper/:changeId', authenticate, requireRole('supervisor'), async (request, response, next) => {
  if (!config.demoMode) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Demo route is disabled.' } });
  try {
    const change = await Change.findOne({ id: request.params.changeId });
    if (!change) return response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Change not found.' } });
    change.hash = 'f'.repeat(64);
    await change.save();
    return response.json({ tampered: true });
  } catch (error) { return next(error); }
});
