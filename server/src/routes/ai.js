import { Router } from 'express';
import multer from 'multer';
import drugs from '../../../client/public/data/drugs.json' with { type: 'json' };

export const aiRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => callback(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)),
});

const FREQUENCIES = { OD: 1, BD: 2, BID: 2, TDS: 3, TID: 3, QID: 4, HS: 1 };

function normalize(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function scoreMatch(query, candidate) {
  const q = normalize(query);
  const c = normalize(candidate);
  if (!q || !c) return 0;
  if (q === c) return 1;
  if (c.includes(q) || q.includes(c)) return Math.min(0.95, Math.min(q.length, c.length) / Math.max(q.length, c.length) + 0.25);
  const qTokens = new Set(q.split(' ').filter(Boolean));
  const cTokens = new Set(c.split(' ').filter(Boolean));
  let overlap = 0;
  for (const token of qTokens) if (cTokens.has(token)) overlap += 1;
  return overlap / Math.max(1, new Set([...qTokens, ...cTokens]).size);
}

function matchDrug(text) {
  const query = normalize(text);
  if (!query) return [];
  return drugs
    .map((drug) => {
      const candidates = [drug.brand, ...(drug.aliases || []), ...(drug.salts || [])];
      const best = Math.max(...candidates.map((label) => scoreMatch(query, label)));
      return { drugId: drug.drugId, label: drug.brand, score: Number(best.toFixed(4)) };
    })
    .filter((item) => item.score >= 0.25)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

function parsePrescriptionText(text) {
  const raw = String(text || '');
  const upper = raw.toUpperCase();
  const frequency = upper.match(/\b(OD|BD|BID|TDS|TID|QID|HS)\b/);
  const pattern = upper.match(/\b\d+(?:-\d+){2,3}\b/);
  const strength = upper.match(/\b(\d+(?:\.\d+)?)\s*MG\b/);
  const duration = upper.match(/\bX\s*(\d+)\s*DAYS?\b/);
  let name = raw.split(/\b(?:OD|BD|BID|TDS|TID|QID|HS|X)\b|\b\d+(?:\.\d+)?\s*MG\b|\b\d+(?:-\d+){2,3}\b/i)[0] || '';
  name = name.replace(/^\s*(TAB|CAP)\s+/i, '').trim();
  const candidates = matchDrug(name);
  const top = candidates[0]?.score ?? 0;
  const gap = top - (candidates[1]?.score ?? 0);
  const tier = top >= 0.85 && gap >= 0.12 ? 'high' : top < 0.5 ? 'low' : 'review';
  const unresolved = [];
  if (!frequency && !pattern) unresolved.push('Frequency could not be parsed.');
  if (!strength) unresolved.push('Strength could not be parsed.');
  return {
    name: name || null,
    strengthMg: strength ? Number(strength[1]) : null,
    timesPerDay: frequency ? FREQUENCIES[frequency[1]] : null,
    pattern: pattern ? pattern[0] : null,
    durationDays: duration ? Number(duration[1]) : null,
    candidates,
    tier,
    unresolved,
    parseTrace: {
      frequency: frequency ? frequency[1] : null,
      pattern: pattern ? pattern[0] : null,
    },
  };
}

aiRouter.get('/ocr/health', (_request, response) => {
  response.json({ status: 'ok', models: { ocr: 'mock', ocrComparison: false, ranker: false, duplicates: false }, kbRows: drugs.length });
});

export function mockReading() {
  return { engine: 'mock', lines: [
    { text: 'Tab FeverEase 500 mg BD x 5 days', confidence: 0.82 },
    { text: 'Tab ColdAway Plus 1-0-1', confidence: 0.68 },
    { text: 'Tab PainGo 400 mg OD', confidence: 0.74 }
  ] };
}

aiRouter.post('/ocr/read', (request, response) => {
  upload.single('image')(request, response, (error) => {
    if (error || !request.file) {
      return response.status(400).json({ error: { code: 'INVALID_IMAGE', message: 'Choose a JPEG, PNG, or WebP image.' } });
    }
    return response.json(mockReading());
  });
});

aiRouter.post('/match/drug', (request, response) => {
  response.json({ candidates: matchDrug(request.body?.text) });
});

aiRouter.post('/parse/prescription', (request, response) => {
  response.json(parsePrescriptionText(request.body?.text));
});
