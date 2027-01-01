/**
 * @file client/src/features/qr/__tests__/cardText.test.js - Checks demo card text.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The tests check selected fields and the QR text size limit.
 * @dependsOn cardText.js and qrcode
 * @usedBy client tests
 * @contract Prescription
 * @status real
 */
import { describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import { buildCardText, cardFits } from '../cardText.js';

const labels = { title: 'Demo card', patient: 'Patient', lines: 'Saved lines', printed: 'Print date' };
const record = { status: 'confirmed', items: [{ rawText: 'Tab FeverEase 500 mg BD' }] };

describe('demo QR card', () => {
  it('includes only confirmed lines, print date when supplied, and the name when selected', () => {
    expect(buildCardText({ ...record, status: 'draft' }, 'Demo Patient', true, labels, '2026-12-28')).toBe('');
    const withoutName = buildCardText(record, 'Demo Patient', false, labels, '2026-12-28');
    expect(withoutName).not.toContain('Demo Patient');
    expect(withoutName).toContain('Print date: 2026-12-28');
    expect(withoutName).toContain(record.items[0].rawText);
    expect(buildCardText(record, 'Demo Patient', true, labels, '2026-12-28')).toContain('Patient: Demo Patient');
  });

  it('checks byte length and generates an image for a short card', async () => {
    const text = buildCardText(record, '', false, labels);
    expect(cardFits(text)).toBe(true);
    expect(cardFits('ਪ'.repeat(500))).toBe(false);
    expect(cardFits('')).toBe(false);
    expect(await QRCode.toDataURL(text)).toMatch(/^data:image\/png;base64,/);
  });
});
