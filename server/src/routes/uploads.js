import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { config } from '../config/index.js';
import { authenticate } from '../middleware/auth.js';
import { accessiblePatient, mayManagePatient, notFound } from '../services/patientAccess.js';
import { UploadedImage } from '../models/UploadedImage.js';

export const uploadsRouter = Router();
const storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    try { const dir = resolve(config.uploadDir); await mkdir(dir, { recursive: true }); cb(null, dir); }
    catch (error) { cb(error); }
  },
  filename: (_req, file, cb) => cb(null, randomUUID() + ({ 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' }[file.mimetype] || '.bin'))
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 },
  fileFilter: (_req, file, cb) => cb(null, ['image/jpeg','image/png','image/webp'].includes(file.mimetype)) });
uploadsRouter.post('/uploads', authenticate, (req, res, next) => {
  upload.single('image')(req, res, async (error) => {
    try {
      if (error || !req.file) return res.status(400).json({ error: { code: 'UPLOAD_INVALID', message: 'Choose one JPEG, PNG or WebP image up to 5 MB.' } });
      const patient = await accessiblePatient(req.user, req.body.patientId);
      if (req.body.consent !== 'true' || !mayManagePatient(req.user, patient)) {
        await unlink(req.file.path).catch(() => {});
        return notFound(res);
      }
      await UploadedImage.create({ filename: req.file.filename, patientId: patient.id, consentAt: new Date() });
      return res.status(201).json({ imageRef: req.file.filename });
    } catch (failure) {
      if (req.file) await unlink(req.file.path).catch(() => {});
      return next(failure);
    }
  });
});
