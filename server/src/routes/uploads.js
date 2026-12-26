/** @file server/src/routes/uploads.js - Stores bounded prescription image uploads. @owner A @author A (written with ChatGPT during the foundation task) @explain Multer accepts only common image formats and caps each file at five megabytes. The endpoint returns an opaque reference and never logs image bytes or names. @dependsOn multer and server config @usedBy server/src/app.js @contract uploads API in docs/CONTRACTS.md @status real @nextOwner B */
import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { config } from '../config/index.js';
import { authenticate } from '../middleware/auth.js';

export const uploadsRouter = Router();
const storage = multer.diskStorage({
  destination: async (_request, _file, callback) => {
    try { const path = resolve(config.uploadDir); await mkdir(path, { recursive: true }); callback(null, path); }
    catch (error) { callback(error); }
  },
  filename: (_request, file, callback) => callback(null, `${randomUUID()}${file.mimetype === 'image/png' ? '.png' : '.jpg'}`),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024, files: 1 }, fileFilter: (_request, file, callback) => callback(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) });

uploadsRouter.post('/uploads', authenticate, (request, response, next) => {
  upload.single('image')(request, response, (error) => {
    if (error) return response.status(400).json({ error: { code: 'UPLOAD_INVALID', message: 'Upload one JPEG, PNG, or WebP image no larger than 5 MB.' } });
    if (!request.file) return response.status(400).json({ error: { code: 'UPLOAD_REQUIRED', message: 'An image file is required.' } });
    return response.status(201).json({ imageRef: request.file.filename });
  });
});
