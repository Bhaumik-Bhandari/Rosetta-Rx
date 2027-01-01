/**
 * @file client/src/sync/__tests__/priority.test.js - Checks prescription sync priority rules.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Priority tests keep severe safety findings ahead of images and place other image uploads in the bulk queue.
 * @dependsOn priority.js and Vitest
 * @usedBy client test command
 * @contract Change.priority
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { prescriptionPriority } from '../priority.js';

describe('prescription change priority', () => {
  it('keeps severe prescriptions urgent even when they include an image', () => {
    expect(prescriptionPriority({ imageRef: 'local-image', safety: { overallSeverity: 'severe' } })).toBe('urgent');
  });

  it('puts other image-backed prescriptions in the bulk queue', () => {
    expect(prescriptionPriority({ imageRef: 'local-image', safety: { overallSeverity: 'none' } })).toBe('bulk');
  });

  it('keeps manual prescriptions in the normal queue', () => {
    expect(prescriptionPriority({ safety: { overallSeverity: 'moderate' } })).toBe('normal');
  });
});
