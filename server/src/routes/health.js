/** @file server/src/routes/health.js - Exposes a small service health response. @owner A @author A (written with ChatGPT during the foundation task) @explain The endpoint lets local tooling verify that Express is listening without exposing environment secrets. @dependsOn Express @usedBy server/src/app.js @contract docs/CONTRACTS.md @status real @nextOwner B */
import { Router } from 'express';

export const healthRouter = Router();
healthRouter.get('/health', (_request, response) => response.json({ status: 'ok', service: 'rosetta-rx-server' }));
