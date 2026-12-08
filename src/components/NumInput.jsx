// Number field that adds thousands commas while you type ("140000" -> "140,000")
// and keeps the cursor next to the digit you just typed.
import { useLayoutEffect, useRef } from 'react';

/** Format what's been typed so far. Keeps a trailing "." so "12." can become "12.5". */
export function formatTyping(raw, decimals = 2) {
  const cleaned = String(raw ?? '').replace(/[^0-9.]/g, '');
  if (cleaned === '') return '';
  const [intPart, ...rest] = cleaned.split('.');
  const int = intPart.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (decimals === 0 || rest.length === 0) return int;
  return `${int || '0'}.${rest.join('').slice(0, decimals)}`;
}

const countKept = (s) => s.replace(/[^0-9.]/g, '').length;

/**
 * Drop-in for <input> holding a number as a formatted string.
 * value: string ("84,212"); onChange: called with the new formatted string.
 * decimals: how many decimal places can be typed (0 for whole numbers).
 */
export default function NumInput({ value, onChange, decimals = 2, className = 'num', ...props }) {
  const ref = useRef(null);
  const caret = useRef(null);

  function handle(e) {
    const el = e.target;
    // remember how many digits sit left of the cursor, so it lands in the same place after commas move
    caret.current = countKept(el.value.slice(0, el.selectionStart ?? el.value.length));
    onChange(formatTyping(el.value, decimals));
  }

  useLayoutEffect(() => {
    const el = ref.current;
    if (caret.current == null || !el || document.activeElement !== el) return;
    let pos = 0;
    let seen = 0;
    while (pos < el.value.length && seen < caret.current) {
      if (/[0-9.]/.test(el.value[pos])) seen++;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    caret.current = null;
  }, [value]);

  return (
    <input
      ref={ref}
      type="text"
      inputMode={decimals ? 'decimal' : 'numeric'}
      autoComplete="off"
      className={className}
      value={value ?? ''}
      onChange={handle}
      {...props}
    />
  );
}
