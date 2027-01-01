import { describe, expect, it } from 'vitest';
import { cropRegion } from '../ImageCropPreview.jsx';

describe('crop preview region', () => {
  it('keeps the selected region within the image', () => {
    const region = cropRegion({ x: 0.2, y: 0.3, w: 0.5, h: 0.5 }, 'x', 0.9);
    expect(region.x + region.w).toBeLessThanOrEqual(1);
    expect(region.y + region.h).toBeLessThanOrEqual(1);
  });

  it('keeps the preview dimensions positive', () => {
    const region = cropRegion({ x: 0, y: 0, w: 1, h: 1 }, 'w', 0);
    expect(region.w).toBe(0.1);
  });
});
