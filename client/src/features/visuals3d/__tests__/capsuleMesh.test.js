/**
 * @file client/src/features/visuals3d/__tests__/capsuleMesh.test.js - Checks the decorative mesh.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The mesh contains finite positions, unit normals and material colours.
 * @dependsOn capsuleMesh.js and Vitest
 * @usedBy client test command
 * @contract none
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { capsuleMesh } from '../capsuleMesh.js';

describe('capsule mesh', () => {
  it('produces finite vertices and unit normals', () => {
    const mesh = capsuleMesh(8, 3);
    expect(mesh.length % 9).toBe(0);
    expect(mesh.length).toBeGreaterThan(0);
    for (let i = 0; i < mesh.length; i += 9) {
      expect([...mesh.slice(i, i + 9)].every(Number.isFinite)).toBe(true);
      expect(Math.hypot(...mesh.slice(i + 3, i + 6))).toBeCloseTo(1);
    }
  });
});