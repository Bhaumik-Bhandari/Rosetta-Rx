import { describe, expect, it } from 'vitest';
import { cropRectangle } from '../photoCrop.js';

describe('photo crop', () => {
  it('maps the selected area to image pixels and stays within bounds', () => {
    expect(cropRectangle(1000, 500, { x: 10, y: 20, width: 50, height: 40 }))
      .toEqual({ x: 100, y: 100, width: 500, height: 200 });
    expect(cropRectangle(1000, 500, { x: 90, y: 90, width: 50, height: 50 }))
      .toEqual({ x: 900, y: 450, width: 100, height: 50 });
    expect(cropRectangle(0, 20, {})).toBeNull();
  });
});
