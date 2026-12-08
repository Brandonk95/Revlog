// @vitest-environment jsdom
// The data layer's side effects, run against an in-memory stand-in for PocketBase.
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const db = { machines: [], entries: [], upgrades: [], schedules: [] };
  let n = 0;
  const calls = [];
  const collection = (name) => ({
    async getFullList() {
      return (db[name] || []).map((r) => ({ ...r }));
    },
    async create(body) {
      calls.push(['create', name, body]);
      const rec = { id: `${name}${++n}`, collectionId: `c_${name}`, collectionName: name, created: new Date().toISOString(), ...body };
      if (rec.photo instanceof Blob) rec.photo = 'photo_abc.jpg';
      if (Array.isArray(rec.receipts)) rec.receipts = [];
      db[name].push(rec);
      return { ...rec };
    },
    async update(id, body) {
      calls.push(['update', name, body]);
      const rec = db[name].find((r) => r.id === id);
      Object.assign(rec, body);
      if (body.photo instanceof Blob) rec.photo = 'photo_new.jpg';
      if (body.photo === null) rec.photo = '';
      return { ...rec };
    },
    async delete(id) {
      db[name] = db[name].filter((r) => r.id !== id);
      return true;
    },
    authRefresh: async () => ({}),
  });
  const reset = () => {
    for (const k of Object.keys(db)) db[k] = [];
    calls.length = 0;
    n = 0;
  };
  return { db, calls, collection, reset };
});

vi.mock('./pb.js', () => ({
  pb: {
    collection: fake.collection,
    authStore: { isValid: true, record: { id: 'u1', name: 'Tester', created: '2025-01-01T00:00:00Z' }, onChange: () => () => {} },
    files: { getURL: () => '', getToken: async () => 't' },
  },
  errorMessage: (e) => e?.message || 'error',
}));

const { AuthProvider, DataProvider, useData } = await import('./store.jsx');

async function setup() {
  const wrapper = ({ children }) => (
    <AuthProvider>
      <DataProvider>{children}</DataProvider>
    </AuthProvider>
  );
  const hook = renderHook(() => useData(), { wrapper });
  await waitFor(() => expect(hook.result.current.status).toBe('ready'));
  return hook;
}

const run = async (fn) => {
  let out;
  await act(async () => {
    out = await fn();
  });
  return out;
};

beforeEach(() => {
  fake.reset();
  fake.db.machines.push({ id: 'm1', owner: 'u1', name: 'Tacoma', kind: 'Truck', engine: '', trim: '', meter_unit: 'mi', current_reading: 84000, photo: '' });
  fake.db.schedules.push({ id: 's1', machine: 'm1', task: 'Oil & filter', interval_units: 5000, interval_months: 6, last_done_reading: 80000, last_done_date: '2026-06-01' });
});

describe('addEntry (service)', () => {
  it('bumps the machine reading and resets the matching schedule', async () => {
    const { result } = await setup();
    const id = await run(() =>
      result.current.addEntry({ machine: 'm1', type: 'Service', date: '2026-12-08', reading: 84500, cost: 60, items: ['oil & filter'], receipts: [] }),
    );
    expect(id).toBeTruthy();
    expect(fake.db.machines[0].current_reading).toBe(84500);
    expect(fake.db.schedules[0]).toMatchObject({ last_done_reading: 84500, last_done_date: '2026-12-08' });
  });

  it('starts a schedule with default intervals for a new job', async () => {
    const { result } = await setup();
    await run(() => result.current.addEntry({ machine: 'm1', type: 'Service', date: '2026-12-08', reading: 84000, items: ['Air filter'], receipts: [] }));
    expect(fake.db.schedules.find((s) => s.task === 'Air filter')).toMatchObject({ interval_units: 15000, interval_months: 12, last_done_reading: 84000 });
  });

  it('never moves a schedule backwards when back-logging an old entry', async () => {
    const { result } = await setup();
    await run(() => result.current.addEntry({ machine: 'm1', type: 'Service', date: '2026-01-10', reading: 76000, items: ['Oil & filter'], receipts: [] }));
    expect(fake.db.schedules[0]).toMatchObject({ last_done_reading: 80000, last_done_date: '2026-06-01' });
    expect(fake.db.machines[0].current_reading).toBe(84000);
  });
});

describe('addEntry (upgrade)', () => {
  it('logs an installed part linked to its entry', async () => {
    const { result } = await setup();
    const id = await run(() =>
      result.current.addEntry({
        machine: 'm1', type: 'Upgrade', date: '2026-12-08', reading: 84000, cost: 650, receipts: [],
        upgrade: { installed: true, part: 'Bilstein 5100', brand: 'Bilstein', category: 'Suspension' },
      }),
    );
    expect(fake.db.upgrades[0]).toMatchObject({ status: 'installed', entry: id, cost: 650, installed_reading: 84000 });
  });

  it('records a planned part without a log entry', async () => {
    const { result } = await setup();
    await run(() =>
      result.current.addEntry({
        machine: 'm1', type: 'Upgrade', date: '2026-12-08', cost: 300, receipts: [],
        upgrade: { installed: false, part: 'Light bar', category: 'Lighting' },
      }),
    );
    expect(fake.db.entries).toHaveLength(0);
    expect(fake.db.upgrades[0]).toMatchObject({ status: 'planned', est_cost: 300 });
  });
});

describe('quick Done and Undo', () => {
  it('logs the job today, then Undo restores the schedule', async () => {
    const { result } = await setup();
    const before = { last_done_reading: 80000, last_done_date: '2026-06-01' };
    const entryId = await run(() =>
      result.current.addEntry({ machine: 'm1', type: 'Service', date: '2099-01-01', reading: 84000, cost: 0, items: ['Oil & filter'], receipts: [] }),
    );
    expect(fake.db.schedules[0].last_done_reading).toBe(84000);

    await run(() => result.current.deleteEntry(entryId));
    await run(() => result.current.saveSchedule({ id: 's1', ...before }));
    expect(fake.db.entries).toHaveLength(0);
    expect(fake.db.schedules[0]).toMatchObject(before);
  });
});

describe('saveMachine photos', () => {
  it('uploads a picked photo and clears a removed one', async () => {
    const { result } = await setup();
    const file = new File(['x'], 'truck.jpg', { type: 'image/jpeg' });
    await run(() => result.current.saveMachine({ ...result.current.machines[0], photoFile: file }));
    expect(fake.calls.at(-1)[2].photo).toBe(file);
    expect(result.current.machines[0].photo).toMatchObject({ name: 'photo_new.jpg' });

    await run(() => result.current.saveMachine({ ...result.current.machines[0], removePhoto: true }));
    expect(fake.calls.at(-1)[2].photo).toBeNull();
    expect(result.current.machines[0].photo).toBeNull();
  });

  it('never sends UI-only fields', async () => {
    const { result } = await setup();
    await run(() => result.current.saveMachine({ ...result.current.machines[0], name: 'Taco', bogus: 1 }));
    const body = fake.calls.at(-1)[2];
    expect(body.name).toBe('Taco');
    expect(body).not.toHaveProperty('bogus');
    expect(body).not.toHaveProperty('photo');
  });
});

describe('sold / archived machines', () => {
  it('marks a machine sold with its price and final reading, then restores it', async () => {
    const { result } = await setup();
    await run(() =>
      result.current.retireMachine('m1', { retired: 'sold', retired_date: '2026-12-08', sale_price: 18500, retired_note: 'Neighbor', final_reading: 84250 }),
    );
    expect(result.current.machines[0]).toMatchObject({ retired: 'sold', retired_date: '2026-12-08', sale_price: 18500, retired_note: 'Neighbor', current_reading: 84250 });

    await run(() => result.current.restoreMachine('m1'));
    expect(result.current.machines[0]).toMatchObject({ retired: null, retired_date: null, sale_price: null, retired_note: '' });
  });

  it('archiving ignores a sale price and never lowers the reading', async () => {
    const { result } = await setup();
    await run(() => result.current.retireMachine('m1', { retired: 'archived', retired_date: '2026-12-08', sale_price: 500, final_reading: 100 }));
    expect(result.current.machines[0]).toMatchObject({ retired: 'archived', sale_price: null, current_reading: 84000 });
  });
});
