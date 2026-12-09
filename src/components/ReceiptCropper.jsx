import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { Dialog } from './ui.jsx';

const MAX_SIDE = 2400; // plenty for reading small print
const MIN = 0.06; // smallest crop, as a fraction of each side
const FULL = { x: 0, y: 0, w: 1, h: 1 };

/** Decode (honouring EXIF rotation) into a canvas, shrunk to MAX_SIDE. Null if the browser can't decode it. */
async function toCanvas(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return null;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * scale);
  c.height = Math.round(bitmap.height * scale);
  c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close?.();
  return c;
}

/** Rotate a canvas 90° clockwise. */
function rotate(src) {
  const c = document.createElement('canvas');
  c.width = src.height;
  c.height = src.width;
  const ctx = c.getContext('2d');
  ctx.translate(c.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(src, 0, 0);
  return c;
}

async function exportCrop(src, r, name) {
  const sx = Math.round(r.x * src.width);
  const sy = Math.round(r.y * src.height);
  const sw = Math.max(1, Math.round(r.w * src.width));
  const sh = Math.max(1, Math.round(r.h * src.height));
  const c = document.createElement('canvas');
  c.width = sw;
  c.height = sh;
  c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
  return new File([blob], `${(name || 'receipt').replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
}

/** Apply a handle drag (dx, dy as fractions of the image) to the start rect. */
export function dragRect(start, handle, dx, dy) {
  let { x, y, w, h } = start;
  if (handle === 'move') {
    x = Math.min(1 - w, Math.max(0, x + dx));
    y = Math.min(1 - h, Math.max(0, y + dy));
    return { x, y, w, h };
  }
  const right = x + w;
  const bottom = y + h;
  if (handle.includes('w')) x = Math.min(right - MIN, Math.max(0, x + dx));
  if (handle.includes('e')) w = Math.min(1 - x, Math.max(MIN, w + dx));
  if (handle.includes('n')) y = Math.min(bottom - MIN, Math.max(0, y + dy));
  if (handle.includes('s')) h = Math.min(1 - y, Math.max(MIN, h + dy));
  if (handle.includes('w')) w = right - x;
  if (handle.includes('n')) h = bottom - y;
  return { x, y, w, h };
}

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

/**
 * Free-form crop + rotate for receipt photos.
 * onDone(file) with the cropped JPEG, or the original if it can't be decoded or "Use as is" is picked.
 * onSkip() drops this photo. `step` / `total` label multi-photo batches.
 */
export default function ReceiptCropper({ file, onDone, onSkip, step = 1, total = 1 }) {
  const stageRef = useRef(null);
  const viewRef = useRef(null);
  const [src, setSrc] = useState(null);
  const [rect, setRect] = useState(FULL);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [busy, setBusy] = useState(false);
  const drag = useRef(null);

  useEffect(() => {
    let alive = true;
    setSrc(null);
    setRect(FULL);
    toCanvas(file).then((c) => {
      if (!alive) return;
      if (!c) return onDone(file); // e.g. HEIC on Chrome: attach as-is
      setSrc(c);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  // fit the image inside the stage
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el || !src) return undefined;
    const fit = () => {
      const maxW = el.clientWidth - 32; // stage padding
      const maxH = Math.max(220, Math.min(window.innerHeight * 0.58, 640));
      const s = Math.min(maxW / src.width, maxH / src.height);
      setBox({ w: Math.round(src.width * s), h: Math.round(src.height * s) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [src]);

  // draw the preview
  useEffect(() => {
    const c = viewRef.current;
    if (!c || !src || !box.w) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(box.w * dpr);
    c.height = Math.round(box.h * dpr);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, c.width, c.height);
  }, [src, box]);

  function down(handle) {
    return (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { handle, start: rect, x: e.clientX, y: e.clientY, id: e.pointerId };
    };
  }
  function move(e) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !box.w) return;
    setRect(dragRect(d.start, d.handle, (e.clientX - d.x) / box.w, (e.clientY - d.y) / box.h));
  }
  function up(e) {
    if (drag.current?.id === e.pointerId) drag.current = null;
  }

  function onKeyDown(e) {
    const step = e.shiftKey ? 0.05 : 0.01;
    const k = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!k) return;
    e.preventDefault();
    setRect((r) => dragRect(r, e.altKey ? 'se' : 'move', k[0], k[1]));
  }

  async function finish(useCrop) {
    if (!src || busy) return;
    setBusy(true);
    const whole = rect.x < 0.002 && rect.y < 0.002 && rect.w > 0.996 && rect.h > 0.996;
    onDone(useCrop && !whole ? await exportCrop(src, rect, file.name) : await exportCrop(src, FULL, file.name));
    setBusy(false);
  }

  const pct = (v) => `${v * 100}%`;
  return (
    <Dialog title={total > 1 ? `Crop receipt ${step} of ${total}` : 'Crop receipt'} onClose={onSkip} className="cropper receipt-cropper">
      <div className="rc-tools">
        <p className="faint" style={{ margin: 0, fontSize: 13 }}>
          Drag the corners to trim to just the receipt.
        </p>
        <div className="actions">
          <button type="button" className="btn small" onClick={() => setRect(FULL)} disabled={!src}>
            Reset
          </button>
          <button
            type="button"
            className="btn small"
            disabled={!src}
            onClick={() => {
              setSrc(rotate(src));
              setRect((r) => ({ x: 1 - r.y - r.h, y: r.x, w: r.h, h: r.w }));
            }}
          >
            <Icon name="refresh" size={14} /> Rotate
          </button>
        </div>
      </div>
      <div className="rc-stage" ref={stageRef}>
        {!src && <span className="crop-loading">Loading photo…</span>}
        {src && (
          <div className="rc-image" style={{ width: box.w, height: box.h }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <canvas ref={viewRef} style={{ width: box.w, height: box.h }} />
            <div
              className="rc-rect"
              style={{ left: pct(rect.x), top: pct(rect.y), width: pct(rect.w), height: pct(rect.h) }}
              onPointerDown={down('move')}
              tabIndex={0}
              role="application"
              aria-label="Crop box. Arrow keys move it, Alt plus arrows resize."
              onKeyDown={onKeyDown}
            >
              <span className="rc-grid" aria-hidden="true" />
              {HANDLES.map((h) => (
                <span key={h} className={`rc-h rc-${h}`} onPointerDown={down(h)} aria-hidden="true" />
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="actions">
        <button type="button" className="btn ghost" onClick={onSkip}>
          {total > 1 ? 'Skip this one' : 'Cancel'}
        </button>
        <button type="button" className="btn" onClick={() => finish(false)} disabled={!src || busy}>
          Use whole photo
        </button>
        <button type="button" className="btn primary" onClick={() => finish(true)} disabled={!src || busy}>
          {busy ? 'Cropping…' : 'Crop'}
        </button>
      </div>
    </Dialog>
  );
}
