import { Router } from 'express';
import multer from 'multer';
import { mockReading } from './ai.js';
import { authenticate } from '../middleware/auth.js';
import { accessiblePatient, mayManagePatient, notFound } from '../services/patientAccess.js';

export const photoRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 },
  fileFilter: (_req, file, cb) => cb(null, ['image/jpeg','image/png','image/webp'].includes(file.mimetype)) });

photoRouter.post('/read-photo', authenticate, (req, res, next) => {
  upload.single('image')(req, res, async (error) => {
    try {
      if (error || !req.file) return res.status(400).json({ error: { code: 'INVALID_IMAGE', message: 'Choose a JPEG, PNG or WebP up to 5 MB.' } });
      if (req.body.consent !== 'true') return res.status(400).json({ error: { code: 'CONSENT_REQUIRED', message: 'Photo consent is required.' } });
      const patient = await accessiblePatient(req.user, req.body.patientId);
      if (!mayManagePatient(req.user, patient)) return notFound(res);
      let reading;
      if (process.env.MOCK_AI === 'true') reading = mockReading();
      else {
      const form = new globalThis.FormData();
      form.append('image', new globalThis.Blob([req.file.buffer], { type: req.file.mimetype }), 'demo-image');
      const result = await globalThis.fetch((process.env.READER_URL || process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000') + '/ocr/read', {
        method: 'POST', body: form, signal: globalThis.AbortSignal.timeout(60000)
      });
      if (!result.ok) throw new Error('Reader unavailable');
      reading = await result.json();
      }
      // The current reader does not return line coordinates. Mark the full image
      // as uncertain rather than inventing a bounding box for a line.
      const draftLines = (reading.lines || []).map((line) => ({
        rawText: line.text, box: { x: 0, y: 0, w: 1, h: 1 }, uncertain: ['region', 'name', 'strength', 'frequency']
      }));
      return res.json({ ...reading, draftLines });
    } catch {
      return res.status(503).json({ error: { code: 'READER_UNAVAILABLE', message: 'Reader unavailable. Use manual entry.' } });
    }
  });
});
