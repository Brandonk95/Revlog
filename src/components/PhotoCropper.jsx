import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Dialog } from './ui.jsx';

// Machine photos show as wide banners, so they're cropped to 2:1.
export const PHOTO_ASPECT = 2;
const OUT_WIDTH = 1600;
const MAX_ZOOM = 5;

/** Decode an image file (honouring EXIF rotation). Null if the browser can't (e.g. HEIC on Chrome). */
async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return null;
  }
}

/** Crop rect (in image pixels) -> JPEG File. */
async function render(bitmap, rect, name) {
  const w = Math.min(OUT_WIDTH, Math.round(rect.w));
  const h = Math.round(w / PHOTO_ASPECT);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, rect.x, rect.y, rect.w, rect.h, 0, 0, w, h);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.86));
  return new File([blob], `${(name || 'photo').replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
}

/**
 * Crop dialog for machine photos: drag to move, pinch / scroll / slider to zoom.
 * file: the picked image. onDone(croppedFile). onCancel().
 * If the browser can't decode the file, onDone gets the original back untouched.
 */
export default function PhotoCropper({ file, onDone, onCancel }) {
  const frameRef = useRef(null);
  const [bitmap, setBitmap] = useState(null);
  const [url, setUrl] = useState(null);
  const [frame, setFrame] = useState({ w: 0, h: 0 });
  // view: zoom (1 = image just covers the frame) and image top-left offset inside the frame, in CSS px
  const [view, setView] = useState({ z: 1, x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  useEffect(() => {
    let alive = true;
    decode(file).then((b) => {
      if (!alive) return;
      if (!b) return onDone(file); // can't crop it here: keep the original
      setBitmap(b);
    });
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => {
      alive = false;
      URL.revokeObjectURL(u);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const measure = () => setFrame({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [bitmap]);

  const base = bitmap && frame.w ? Math.max(frame.w / bitmap.width, frame.h / bitmap.height) : 1;

  /** Keep the image covering the frame. */
  const clamp = useCallback(
    (v) => {
      if (!bitmap) return v;
      const z = Math.min(MAX_ZOOM, Math.max(1, v.z));
      const s = base * z;
      const minX = frame.w - bitmap.width * s;
      const minY = frame.h - bitmap.height * s;
      return { z, x: Math.min(0, Math.max(minX, v.x)), y: Math.min(0, Math.max(minY, v.y)) };
    },
    [bitmap, base, frame],
  );

  // centre the image whenever it (or the frame size) changes
  useEffect(() => {
    if (!bitmap || !frame.w) return;
    const s = base;
    setView(clamp({ z: 1, x: (frame.w - bitmap.width * s) / 2, y: (frame.h - bitmap.height * s) / 2 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bitmap, frame.w, frame.h]);

  /** Zoom to z, keeping the frame point (px, py) still. */
  const zoomAt = useCallback(
    (v, z, px, py) => {
      const s0 = base * v.z;
      const s1 = base * Math.min(MAX_ZOOM, Math.max(1, z));
      const ix = (px - v.x) / s0;
      const iy = (py - v.y) / s0;
      return clamp({ z, x: px - ix * s1, y: py - iy * s1 });
    },
    [base, clamp],
  );

  const local = (e) => {
    const r = frameRef.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function onPointerDown(e) {
    frameRef.current.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    gesture.current = null;
  }
  function onPointerMove(e) {
    if (!pointers.current.has(e.pointerId)) return;
    const prev = pointers.current.get(e.pointerId);
    const now = local(e);
    pointers.current.set(e.pointerId, now);
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      setView((v) => clamp({ ...v, x: v.x + now.x - prev.x, y: v.y + now.y - prev.y }));
    } else if (pts.length === 2) {
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const g = gesture.current;
      if (g) {
        setView((v) => {
          const moved = { ...v, x: v.x + mid.x - g.mid.x, y: v.y + mid.y - g.mid.y };
          return zoomAt(moved, v.z * (dist / g.dist), mid.x, mid.y);
        });
      }
      gesture.current = { dist, mid };
    }
  }
  function onPointerUp(e) {
    pointers.current.delete(e.pointerId);
    gesture.current = null;
  }

  // wheel zoom needs a non-passive listener so the page doesn't scroll
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const p = local(e);
      setView((v) => zoomAt(v, v.z * Math.exp(-e.deltaY * 0.0015), p.x, p.y));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt, bitmap]);

  function onKeyDown(e) {
    const step = e.shiftKey ? 40 : 10;
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) {
      e.preventDefault();
      const [dx, dy] = moves[e.key];
      setView((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }));
    } else if (e.key === '+' || e.key === '=' || e.key === '-') {
      e.preventDefault();
      setView((v) => zoomAt(v, v.z * (e.key === '-' ? 1 / 1.15 : 1.15), frame.w / 2, frame.h / 2));
    }
  }

  async function save() {
    if (!bitmap || saving) return;
    setSaving(true);
    const s = base * view.z;
    const rect = { x: -view.x / s, y: -view.y / s, w: frame.w / s, h: frame.h / s };
    onDone(await render(bitmap, rect, file.name));
  }

  const s = base * view.z;
  return (
    <Dialog title="Frame your photo" onClose={onCancel} className="cropper">
      <p className="faint" style={{ margin: 0, fontSize: 13 }}>
        Drag to move. Pinch, scroll or use the slider to zoom. This is how it shows on your garage.
      </p>
      <div
        ref={frameRef}
        className="crop-frame"
        tabIndex={0}
        role="application"
        aria-label="Photo crop area. Arrow keys move, plus and minus zoom."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        {bitmap && url ? (
          <img
            src={url}
            alt=""
            draggable={false}
            style={{ width: bitmap.width, height: bitmap.height, transform: `translate(${view.x}px, ${view.y}px) scale(${s})` }}
          />
        ) : (
          <span className="crop-loading">Loading photo…</span>
        )}
        <span className="crop-grid" aria-hidden="true" />
      </div>
      <label className="crop-zoom">
        <span aria-hidden="true">−</span>
        <input
          type="range"
          min="1"
          max={MAX_ZOOM}
          step="0.01"
          value={view.z}
          aria-label="Zoom"
          onChange={(e) => setView((v) => zoomAt(v, Number(e.target.value), frame.w / 2, frame.h / 2))}
        />
        <span aria-hidden="true">+</span>
      </label>
      <div className="actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn primary" onClick={save} disabled={!bitmap || saving}>
          {saving ? 'Cropping…' : 'Use photo'}
        </button>
      </div>
    </Dialog>
  );
}

/**
 * Pick -> crop flow shared by the machine form and the guided setup.
 * Returns { take(file), adjust(), canAdjust, cropper } where `cropper` is the dialog to render.
 */
export function usePhotoCrop({ photo, setPhoto, setError }) {
  const [source, setSource] = useState(null); // the uncropped original, for re-cropping
  const [cropping, setCropping] = useState(null);

  function take(file) {
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) return setError('That file isn’t a photo.');
    if (file.size > 40 * 1024 * 1024) return setError('That photo is too big (40 MB max).');
    setError('');
    setCropping(file);
  }

  async function adjust() {
    if (source) return setCropping(source);
    if (photo && !(photo instanceof Blob)) {
      try {
        const { fileUrl } = await import('../lib/files.js');
        const blob = await fetch(await fileUrl(photo.rec, photo.name)).then((r) => r.blob());
        setCropping(new File([blob], photo.name, { type: blob.type || 'image/jpeg' }));
      } catch {
        setError('Couldn’t load the saved photo to adjust it.');
      }
    }
  }

  const cropper = cropping && (
    <PhotoCropper
      file={cropping}
      onCancel={() => setCropping(null)}
      onDone={(out) => {
        if (out.size > 10 * 1024 * 1024) {
          setCropping(null);
          return setError('That photo is too big (10 MB max).');
        }
        setSource(cropping);
        setCropping(null);
        setPhoto(out);
      }}
    />
  );

  return { take, adjust, canAdjust: !!photo, cropper, clearSource: () => setSource(null) };
}
