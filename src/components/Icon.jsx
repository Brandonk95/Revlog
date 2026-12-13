// Line icons from the design files. Usage: <Icon name="garage" size={18} />
const PATHS = {
  logo: (
    <>
      <path d="M2.5 8c3-2.5 16-2.5 19 0" />
      <path d="M3.5 11h17l-1.2 6.2A2.2 2.2 0 0 1 17.1 19H6.9a2.2 2.2 0 0 1-2.2-1.8z" />
      <path d="M10 14.5h4" />
    </>
  ),
  garage: (
    <>
      <path d="M3 10l9-6 9 6v10H3z" />
      <path d="M7 20v-6h10v6" />
    </>
  ),
  pen: <path d="M14 4l6 6-10 10H4v-6z" />,
  up: (
    <>
      <path d="M12 19V5" />
      <path d="M5 12l7-7 7 7" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M15 5l-7 7 7 7" />,
  chevronDown: <path d="M7 10l5 5 5-5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  truck: (
    <>
      <path d="M3 15l2-6h14l2 6v3H3z" />
      <circle cx="7" cy="18" r="1.5" />
      <circle cx="17" cy="18" r="1.5" />
    </>
  ),
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  boat: (
    <>
      <path d="M3 17l2 3h14l2-3z" />
      <path d="M12 3v12M12 4l6 9H12" />
    </>
  ),
  leaf: (
    <>
      <path d="M4 20c0-9 6-15 16-16-1 10-7 16-16 16z" />
      <path d="M4 20l8-8" />
    </>
  ),
  bike: (
    <>
      <circle cx="6" cy="16" r="3.5" />
      <circle cx="18" cy="16" r="3.5" />
      <path d="M6 16l4-7h5l3 7M10 9l-1-3h-2" />
    </>
  ),
  file: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12l5 5 9-10" />,
  edit: <path d="M14 4l6 6-10 10H4v-6z" />,
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8" />
      <path d="M4 3v5h5" />
      <path d="M4 13a8 8 0 0 0 14.6 4.5L20 16" />
      <path d="M20 21v-5h-5" />
    </>
  ),
  snow: (
    <>
      <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
      <path d="M9.5 4.5L12 6l2.5-1.5M9.5 19.5L12 18l2.5 1.5M4 10.5l2.6-.9-.5-2.7M20 13.5l-2.6.9.5 2.7M4 13.5l2.6.9-.5 2.7M20 10.5l-2.6-.9.5-2.7" />
    </>
  ),
  cart: (
    <>
      <path d="M4 5h14M6 5v9M16 5l2 9" />
      <path d="M3 14h18l-1 3H4z" />
      <circle cx="7" cy="18.5" r="1.5" />
      <circle cx="17" cy="18.5" r="1.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  'eye-off': (
    <>
      <path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-2.7 3.6M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
    </>
  ),
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
};

export default function Icon({ name, size = 18, stroke = 'currentColor', width = 2, style, className }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
      className={className}
    >
      {PATHS[name] || PATHS.file}
    </svg>
  );
}

/** A sensible icon for a machine kind. */
export function kindIcon(kind = '') {
  const k = kind.toLowerCase();
  if (k.includes('boat')) return 'boat';
  if (k.includes('generator')) return 'bolt';
  if (k.includes('snow')) return 'snow';
  if (k.includes('golf') || k.includes('cart')) return 'cart';
  if (k.includes('mower') || k.includes('chainsaw')) return 'leaf';
  if (k.includes('bike') || k.includes('motorcycle') || k.includes('atv')) return 'bike';
  return 'truck';
}
