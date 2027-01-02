/** @file server/src/routes/auth.js - Handles demo user login and current-user lookup. @explain Login compares the supplied password with a bcrypt hash and issues a short-lived JWT. The route never returns the stored password hash. @dependsOn Express, bcryptjs, jsonwebtoken, User model @usedBy server/src/app.js @contract docs/CONTRACTS.md @status real */
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { config } from '../config/index.js';
import { authenticate } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/auth/login', async (request, response, next) => {
  try {
    const email = String(request.body?.email || '').trim().toLowerCase();
    const password = String(request.body?.password || '');
    if (!email || !password) return response.status(400).json({ error: { code: 'LOGIN_FIELDS_REQUIRED', message: 'Email and password are required.' } });
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return response.status(401).json({ error: { code: 'LOGIN_FAILED', message: 'Email or password is incorrect.' } });
    }
    if (user.disabled) {
      return response.status(403).json({ error: { code: 'ACCOUNT_DISABLED', message: 'This account has been disabled by a supervisor.' } });
    }
    const claims = { id: user.id, role: user.role, name: user.name, patientId: user.patientId };
    const token = jwt.sign(claims, config.jwtSecret, { expiresIn: '12h' });
    return response.json({ token, expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(), user: claims });
  } catch (error) { return next(error); }
});

authRouter.get('/me', authenticate, (request, response) => response.json({ user: request.user }));
