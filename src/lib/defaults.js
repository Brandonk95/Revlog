// Lists used by forms, plus default intervals for common jobs.
// When a service job is logged for the first time on a machine,
// a schedule is created from these defaults (editable on the Schedule tab).

export const MACHINE_KINDS = [
  'Truck', 'Car', 'Motorcycle', 'Dirt bike', 'ATV / UTV', 'Boat',
  'Riding mower', 'Push mower', 'Snowblower', 'Golf cart', 'Generator', 'Chainsaw', 'Other',
];

export const ENTRY_TYPES = ['Service', 'Upgrade', 'Fuel', 'Note'];

export const UPGRADE_CATEGORIES = [
  'Suspension', 'Wheels & tires', 'Armor', 'Lighting', 'Engine',
  'Exhaust', 'Electrical', 'Interior', 'Exterior', 'Storage', 'Other',
];

export const CATEGORY_COLORS = {
  Suspension: 'var(--accent)',
  'Wheels & tires': '#4EA8FF',
  Armor: '#C9CED6',
  Lighting: '#8B6CF0',
  Engine: '#3DD68C',
  Exhaust: '#FF9F6B',
  Electrical: '#F0D06C',
  Interior: '#5F6873',
  Exterior: '#6CC9F0',
  Storage: '#B08968',
  Other: '#8B939E',
};

export const PRIORITIES = ['High', 'Medium', 'Low'];

// Chips shown on the quick logger, depending on the machine's meter.
// Road vehicles (mi/km) and hour-meter machines get different common jobs.
const ROAD_JOBS = ['Oil & filter', 'Tire rotation', 'Air filter', 'Cabin filter', 'Brakes', 'Coolant', 'Spark plugs'];
const HOUR_JOBS = ['Oil change', 'Air filter', 'Spark plug', 'Fuel filter', 'Blade sharpen', 'Impeller', 'Grease'];

export function chipsFor(unit) {
  return unit === 'hrs' ? HOUR_JOBS : ROAD_JOBS;
}

// [units, months] per job. Miles values; km is converted below.
const MILE_INTERVALS = {
  'Oil & filter': [5000, 6],
  'Oil change': [5000, 6],
  'Tire rotation': [5000, 6],
  'Air filter': [15000, 12],
  'Cabin filter': [15000, 12],
  Brakes: [30000, 24],
  Coolant: [60000, 60],
  'Spark plugs': [60000, 60],
  'Spark plug': [60000, 60],
  'Valve check': [3000, 24],
};

const HOUR_INTERVALS = {
  'Oil change': [100, 12],
  'Oil & filter': [100, 12],
  'Air filter': [50, 12],
  'Spark plug': [100, 12],
  'Spark plugs': [100, 12],
  'Fuel filter': [100, 12],
  'Blade sharpen': [25, 12],
  Impeller: [100, 24],
  Grease: [25, 6],
};

export function defaultInterval(task, unit) {
  if (unit === 'hrs') {
    const [u, m] = HOUR_INTERVALS[task] || [50, 12];
    return { interval_units: u, interval_months: m };
  }
  const [u, m] = MILE_INTERVALS[task] || [5000, 12];
  return { interval_units: unit === 'km' ? Math.round((u * 1.609) / 500) * 500 : u, interval_months: m };
}
