/** @file server/src/middleware/auth.js - Verifies bearer JWTs and attaches the user claims. @owner A @author A (written with ChatGPT during the foundation task) @explain Protected routes use this middleware to reject missing or invalid tokens before reading data. JWT secrets come from server configuration. @dependsOn jsonwebtoken, server/src/config/index.js @usedBy server/src/app.js, protected routes @contract docs/CONTRACTS.md @status real @nextOwner B */
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { User } from '../models/User.js';

export async function authenticate(request, response, next) {
  const token = request.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return response.status(401).json({ error: { code: 'AUTH_REQUIRED', message: 'Sign in is required.' } });
  try {
    const claims = jwt.verify(token, config.jwtSecret);
    const exists = await User.findOne({ id: claims.id }).lean();
    if (!exists) return response.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Your session is invalid or expired.' } });
    request.user = claims;
    return next();
  } catch {
    return response.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Your session is invalid or expired.' } });
  }
}
