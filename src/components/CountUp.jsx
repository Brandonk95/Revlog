import { useEffect, useRef, useState } from 'react';

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Animates the number inside a formatted string, keeping its formatting:
 * "$3,870" counts up as "$1,204" ... "$3,870"; "401.4" keeps one decimal.
 * On later changes it rolls from the old value to the new one.
 * Anything without a number (e.g. "—", "Dec 8") is shown as is.
 */
export default function CountUp({ value, duration = 900 }) {
  const text = String(value ?? '');
  const match = text.match(/-?[\d,]*\.?\d+/);
  const target = match ? Number(match[0].replace(/,/g, '')) : null;
  // Dates like "Dec 8" contain a number but shouldn't count.
  const countable = match && target != null && !/[a-z]{3}\s*\d/i.test(text);
  const decimals = match && match[0].includes('.') ? match[0].split('.')[1].length : 0;
  const grouped = match ? match[0].includes(',') || Math.abs(target) >= 1000 : false;

  const from = useRef(0);
  const cur = useRef(0); // where the count actually is, so an interrupted run resumes from there
  const [shown, setShown] = useState(() => (countable && !reduceMotion() ? 0 : target));

  useEffect(() => {
    if (!countable) return undefined;
    if (reduceMotion()) {
      setShown(target);
      return undefined;
    }
    const start = performance.now();
    const a = from.current;
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      cur.current = a + (target - a) * eased;
      setShown(cur.current);
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = cur.current;
    };
  }, [target, countable, duration]);

  if (!countable) return text;
  const n = Number(shown).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: grouped,
  });
  return (
    <>
      {text.slice(0, match.index)}
      {n}
      {text.slice(match.index + match[0].length)}
    </>
  );
}
