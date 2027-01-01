/** @file server/src/routes/uploads.js - Stores bounded prescription image uploads. @explain Multer accepts only common image formats and caps each file at five megabytes. The endpoint returns an opaque reference and never logs image bytes or names. @dependsOn multer and server config @usedBy server/src/app.js @contract uploads API in docs/CONTRACTS.md @status real */
import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { config } from '../config/index.js';
import { authenticate } from '../middleware/auth.js';
import { accessiblePatient, mayManagePatient, notFound } from '../services/patientAccess.js';
import { UploadedImage } from '../models/UploadedImage.js';

export const uploadsRouter = Router();
const extensions = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' };
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 3 },
  fileFilter: (_req, file, cb) => cb(null, Boolean(extensions[file.mimetype])) });

// Only persist an image after consent, line confirmation and patient access checks.
uploadsRouter.post('/uploads', authenticate, (req, res, next) => {
  upload.single('image')(req, res, async (error) => {
    let path;
    try {
      if (error || !req.file) return res.status(400).json({ error: { code: 'UPLOAD_INVALID', message: 'Choose one JPEG, PNG or WebP image up to 5 MB.' } });
      if (req.body.consent !== 'true' || req.body.confirmed !== 'true')
        return res.status(400).json({ error: { code: 'CONFIRMATION_REQUIRED', message: 'Consent and line confirmation are required.' } });
      const patient = await accessiblePatient(req.user, req.body.patientId);
      if (!mayManagePatient(req.user, patient)) return notFound(res);
      const filename = randomUUID() + extensions[req.file.mimetype];
      const directory = resolve(config.uploadDir);
      await mkdir(directory, { recursive: true });
      path = resolve(directory, filename);
      await writeFile(path, req.file.buffer, { flag: 'wx' });
      await UploadedImage.create({ filename, patientId: patient.id, consentAt: new Date() });
      return res.status(201).json({ imageRef: filename });
    } catch (failure) {
      if (path) await unlink(path).catch(() => {});
      return next(failure);
    }
  });
});
