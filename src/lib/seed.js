// Sample garage so the prototype has something to show on first run.
// Loaded into a new account from Settings or the empty garage (ids are remapped on import).

export function seedData() {
  const machines = [
    { id: 'tacoma', name: '2019 Toyota Tacoma', kind: 'Truck', engine: '3.5L V6 · gas', trim: 'TRD Off-Road', meter_unit: 'mi', current_reading: 84212 },
    { id: 'wr250r', name: '2008 Yamaha WR250R', kind: 'Dirt bike', engine: '250cc single · gas', trim: '', meter_unit: 'mi', current_reading: 11940 },
    { id: 'eu2200i', name: 'Honda EU2200i', kind: 'Generator', engine: '121cc GXR120', trim: '', meter_unit: 'hrs', current_reading: 401.4 },
    { id: 'mower', name: 'Husqvarna YTH24V48', kind: 'Riding mower', engine: '24 HP V-twin', trim: '', meter_unit: 'hrs', current_reading: 186.0 },
    { id: 'bayliner', name: '1998 Bayliner 1950', kind: 'Boat', engine: 'MerCruiser 4.3L V6', trim: '', meter_unit: 'hrs', current_reading: 253.5 },
  ].map((m) => ({ ...m, created: '2026-01-01' }));

  const schedules = [
    { id: 's1', machine: 'tacoma', task: 'Tire rotation', interval_units: 5000, interval_months: 6, last_done_reading: 79624, last_done_date: '2026-07-10' },
    { id: 's2', machine: 'tacoma', task: 'Oil & filter', interval_units: 5000, interval_months: 6, last_done_reading: 84180, last_done_date: '2026-12-04' },
    { id: 's3', machine: 'tacoma', task: 'Air filter', interval_units: 15000, interval_months: 12, last_done_reading: 76010, last_done_date: '2026-03-14' },
    { id: 's4', machine: 'wr250r', task: 'Valve check', interval_units: 3000, interval_months: 24, last_done_reading: 10000, last_done_date: '2026-01-20' },
    { id: 's5', machine: 'wr250r', task: 'Oil & filter', interval_units: 2000, interval_months: 12, last_done_reading: 11100, last_done_date: '2026-08-02' },
    { id: 's6', machine: 'eu2200i', task: 'Oil change', interval_units: 50, interval_months: 12, last_done_reading: 365.0, last_done_date: '2026-01-02' },
    { id: 's7', machine: 'eu2200i', task: 'Spark plug', interval_units: 100, interval_months: 12, last_done_reading: 398.0, last_done_date: '2026-11-15' },
    { id: 's8', machine: 'mower', task: 'Blade sharpen', interval_units: 25, interval_months: 12, last_done_reading: 175.0, last_done_date: '2026-04-12' },
    { id: 's9', machine: 'mower', task: 'Oil change', interval_units: 50, interval_months: 12, last_done_reading: 160.0, last_done_date: '2026-04-12' },
    { id: 's10', machine: 'bayliner', task: 'Impeller', interval_units: 100, interval_months: 24, last_done_reading: 141.5, last_done_date: '2025-06-01' },
  ];

  const entries = [
    { id: 'e1', machine: 'tacoma', type: 'Service', date: '2026-12-04', reading: 84180, cost: 68.4, items: ['Oil & filter'], notes: 'Oil + filter, 0W-20. Toyota 90915-YZZD1.' },
    { id: 'e2', machine: 'wr250r', type: 'Service', date: '2026-11-29', reading: 11902, cost: 0, items: ['Chain clean + adjust'], notes: '' },
    { id: 'e3', machine: 'tacoma', type: 'Upgrade', date: '2026-11-22', reading: 83950, cost: 612, items: ['Bilstein 5100 shocks'], notes: '' },
    { id: 'e4', machine: 'eu2200i', type: 'Service', date: '2026-11-15', reading: 398.0, cost: 9.2, items: ['Spark plug'], notes: 'NGK CR5HSB' },
    { id: 'e5', machine: 'bayliner', type: 'Service', date: '2026-11-02', reading: 241.5, cost: 46.1, items: ['Winterize: fogging oil, stabilizer'], notes: '' },
    { id: 'e6', machine: 'tacoma', type: 'Fuel', date: '2026-10-28', reading: 83610, cost: 71.25, items: ['Fuel'], gallons: 19.8, price_per: 3.599, notes: '' },
    { id: 'e7', machine: 'tacoma', type: 'Upgrade', date: '2026-11-22', reading: 83950, cost: 808, items: ['Upper control arms'], notes: '' },
    { id: 'e8', machine: 'tacoma', type: 'Service', date: '2026-07-10', reading: 79624, cost: 0, items: ['Tire rotation'], notes: 'Did it in the driveway.' },
    { id: 'e9', machine: 'mower', type: 'Service', date: '2026-04-12', reading: 175.0, cost: 32.5, items: ['Blade sharpen', 'Oil change'], notes: '' },
    { id: 'e10', machine: 'tacoma', type: 'Upgrade', date: '2026-02-18', reading: 74120, cost: 520, items: ['Front skid plate'], notes: '' },
  ].map((e) => ({ receipts: [], ...e }));

  const u = (id, part, brand, category, installed_reading, installed_date, cost, entry = null) => ({
    id, machine: 'tacoma', part, brand, category, status: 'installed', installed_reading, installed_date, cost, est_cost: null, priority: null, entry, receipts: [],
  });
  const p = (id, part, category, est_cost, priority) => ({
    id, machine: 'tacoma', part, brand: '', category, status: 'planned', installed_reading: null, installed_date: null, cost: null, est_cost, priority, entry: null, receipts: [],
  });

  const upgrades = [
    u('u1', 'Bilstein 5100 shocks', 'Bilstein · 0–2.5" adj.', 'Suspension', 83950, '2026-11-22', 612, 'e3'),
    u('u2', 'Upper control arms', 'Total Chaos', 'Suspension', 83950, '2026-11-22', 808, 'e7'),
    u('u3', 'All-terrain tires 285/70R17', 'BFGoodrich KO2', 'Wheels & tires', 78400, '2026-06-05', 1240),
    u('u4', 'TPMS sensors', 'OEM', 'Wheels & tires', 78400, '2026-06-05', 240),
    u('u5', 'Wheel spacers 1.25"', 'Spidertrax', 'Wheels & tires', 78400, '2026-06-05', 160),
    u('u6', 'Front skid plate', 'RCI · aluminum', 'Armor', 74120, '2026-02-18', 520, 'e10'),
    u('u7', 'Ditch lights + mounts', 'Baja Designs', 'Lighting', 71800, '2025-12-02', 300),
    u('u8', 'LED fog bulbs', 'Diode Dynamics', 'Lighting', 71800, '2025-12-02', 88),
    u('u9', 'Floor liners', 'WeatherTech', 'Interior', 66050, '2025-08-14', 210),
    u('u10', 'MOLLE seat-back panels', 'Cali Raised', 'Interior', 66050, '2025-08-14', 140),
    p('u11', 'Rock sliders', 'Armor', 650, 'High'),
    p('u12', 'Bed rack', 'Storage', 900, 'Medium'),
    p('u13', 'Onboard air compressor', 'Electrical', 420, 'Low'),
    p('u14', 'High-clearance rear bumper', 'Armor', 1100, 'Low'),
  ];

  return {
    version: 1,
    machines,
    schedules,
    entries,
    upgrades,
  };
}

export function emptyData() {
  return { version: 1, machines: [], schedules: [], entries: [], upgrades: [] };
}
