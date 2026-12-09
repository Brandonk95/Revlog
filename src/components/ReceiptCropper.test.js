import { describe, expect, it } from 'vitest';
import { dragRect } from './ReceiptCropper.jsx';

const full = { x: 0, y: 0, w: 1, h: 1 };
const close = (r, e) => Object.keys(e).forEach((k) => expect(r[k]).toBeCloseTo(e[k], 6));

describe('dragRect', () => {
  it('drags a corner inward', () => {
    close(dragRect(full, 'nw', 0.2, 0.1), { x: 0.2, y: 0.1, w: 0.8, h: 0.9 });
    close(dragRect(full, 'se', -0.3, -0.25), { x: 0, y: 0, w: 0.7, h: 0.75 });
  });
  it('never leaves the image', () => {
    close(dragRect(full, 'nw', -0.5, -0.5), full);
    close(dragRect({ x: 0.5, y: 0.5, w: 0.2, h: 0.2 }, 'move', 1, 1), { x: 0.8, y: 0.8, w: 0.2, h: 0.2 });
  });
  it('keeps a minimum size', () => {
    const r = dragRect(full, 'w', 2, 0);
    expect(r.w).toBeGreaterThan(0.05);
    expect(r.x + r.w).toBeCloseTo(1, 6);
  });
  it('edges only move one side', () => {
    close(dragRect(full, 'n', 0.3, 0.3), { x: 0, y: 0.3, w: 1, h: 0.7 });
  });
});
