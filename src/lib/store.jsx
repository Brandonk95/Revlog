// Data + auth layer (Phase 2: PocketBase).
//
// <AuthProvider> knows who is signed in. <DataProvider> loads that user's garage
// and exposes the same actions the Phase 1 prototype had, now backed by the API.
// PocketBase API rules make sure each user only ever sees their own records.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { defaultInterval } from './defaults.js';
import { photoOf, receiptsOf } from './files.js';
import { errorMessage, pb } from './pb.js';

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(pb.authStore.isValid ? pb.authStore.record : null);

  useEffect(() => {
    const unsubscribe = pb.authStore.onChange(() => setUser(pb.authStore.isValid ? pb.authStore.record : null));
    // Refresh a saved session on load; if it's no longer valid, sign out.
    if (pb.authStore.isValid) {
      pb.collection('users').authRefresh().catch((err) => {
        if (err.status === 401 || err.status === 403 || err.status === 404) pb.authStore.clear();
      });
    }
    return unsubscribe;
  }, []);

  const value = useMemo(
    () => ({
      user,
      async login(email, password) {
        await pb.collection('users').authWithPassword(email.trim(), password);
      },
      async signup(name, email, password) {
        await pb.collection('users').create({ name: name.trim(), email: email.trim(), password, passwordConfirm: password });
        await pb.collection('users').authWithPassword(email.trim(), password);
      },
      logout() {
        pb.authStore.clear();
      },
      async updateName(name) {
        await pb.collection('users').update(user.id, { name: name.trim() });
      },
      async changePassword(oldPassword, password) {
        await pb.collection('users').update(user.id, { oldPassword, password, passwordConfirm: password });
        // changing the password invalidates the token, so sign in again
        await pb.collection('users').authWithPassword(user.email, password);
      },
      async requestPasswordReset(email) {
        await pb.collection('users').requestPasswordReset(email.trim());
      },
    }),
    [user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

// ---------------------------------------------------------------------------
// Records <-> UI shapes
// ---------------------------------------------------------------------------

// PocketBase stores empty numbers as 0 and empty relations/selects as "".
const orNull = (v) => (v === '' || v === undefined ? null : v);
const numOrNull = (v) => (v === 0 || v === '' || v == null ? null : v);

const normalize = {
  machines: (r) => ({
    id: r.id, name: r.name, kind: r.kind, engine: r.engine, trim: r.trim,
    meter_unit: r.meter_unit, current_reading: r.current_reading || 0, created: r.created,
    photo: photoOf(r),
    retired: orNull(r.retired), retired_date: orNull(r.retired_date),
    sale_price: numOrNull(r.sale_price), retired_note: r.retired_note || '',
  }),
  entries: (r) => ({
    id: r.id, machine: r.machine, type: r.type, date: r.date, reading: r.reading, cost: r.cost,
    items: Array.isArray(r.items) ? r.items : [], notes: r.notes,
    gallons: numOrNull(r.gallons), price_per: numOrNull(r.price_per), receipts: receiptsOf(r),
  }),
  upgrades: (r) => {
    const planned = r.status === 'planned';
    return {
      id: r.id, machine: r.machine, part: r.part, brand: r.brand, category: r.category, status: r.status,
      installed_reading: planned ? null : r.installed_reading, installed_date: orNull(r.installed_date),
      cost: planned ? null : r.cost, est_cost: planned ? r.est_cost : numOrNull(r.est_cost),
      priority: orNull(r.priority), entry: orNull(r.entry), notes: r.notes, receipts: receiptsOf(r),
    };
  },
  schedules: (r) => ({
    id: r.id, machine: r.machine, task: r.task,
    interval_units: numOrNull(r.interval_units), interval_months: numOrNull(r.interval_months),
    last_done_reading: r.last_done_reading, last_done_date: orNull(r.last_done_date),
  }),
};

const filesOf = (receipts = []) => receipts.filter((r) => r.file).map((r) => r.file);

/** Only send fields PocketBase knows about; strip UI-only keys. */
function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

const FIELDS = {
  machines: ['name', 'kind', 'engine', 'trim', 'meter_unit', 'current_reading', 'retired', 'retired_date', 'sale_price', 'retired_note'],
  entries: ['machine', 'type', 'date', 'reading', 'cost', 'items', 'notes', 'gallons', 'price_per'],
  upgrades: ['machine', 'part', 'brand', 'category', 'status', 'installed_reading', 'installed_date', 'cost', 'est_cost', 'priority', 'entry', 'notes'],
  schedules: ['machine', 'task', 'interval_units', 'interval_months', 'last_done_reading', 'last_done_date'],
};

function clean(collection, obj) {
  const body = pick(obj, FIELDS[collection]);
  // nulls: numbers -> 0 (PocketBase's "empty"), everything else -> ""
  for (const [k, v] of Object.entries(body)) if (v === null) body[k] = '';
  return body;
}

// Run async jobs a few at a time (used by import).
async function inBatches(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

const DataContext = createContext(null);
const EMPTY = { machines: [], entries: [], upgrades: [], schedules: [] };

export function DataProvider({ children }) {
  const { user } = useAuth();
  const [data, setData] = useState(EMPTY);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    const [machines, entries, upgrades, schedules] = await Promise.all([
      pb.collection('machines').getFullList({ sort: 'created' }),
      pb.collection('entries').getFullList({ sort: '-date,-created' }),
      pb.collection('upgrades').getFullList({ sort: 'created' }),
      pb.collection('schedules').getFullList({ sort: 'created' }),
    ]);
    setData({
      machines: machines.map(normalize.machines),
      entries: entries.map(normalize.entries),
      upgrades: upgrades.map(normalize.upgrades),
      schedules: schedules.map(normalize.schedules),
    });
  }, []);

  useEffect(() => {
    setStatus('loading');
    refresh()
      .then(() => setStatus('ready'))
      .catch((err) => {
        setError(errorMessage(err));
        setStatus('error');
      });
  }, [refresh, user?.id]);

  /** Run a mutation, then reload. Returns the result, or undefined on failure (error is shown). */
  const act = useCallback(
    async (fn) => {
      try {
        const result = await fn();
        await refresh();
        return result ?? true;
      } catch (err) {
        console.error(err);
        setError(errorMessage(err));
        await refresh().catch(() => {});
        return undefined;
      }
    },
    [refresh],
  );

  const col = (name) => pb.collection(name);

  // ---- machines -----------------------------------------------------------
  const saveMachine = useCallback(
    (m) =>
      act(async () => {
        const body = clean('machines', { ...m, current_reading: Number(m.current_reading) || 0 });
        // photoFile: a new File to upload; removePhoto: clear the current one
        if (m.photoFile) body.photo = m.photoFile;
        else if (m.removePhoto) body.photo = null;
        const rec = m.id ? await col('machines').update(m.id, body) : await col('machines').create({ ...body, owner: user.id });
        return rec.id;
      }),
    [act, user?.id],
  );

  const deleteMachine = useCallback((id) => act(() => col('machines').delete(id)), [act]);

  /**
   * Mark a machine sold or archived. Its history stays; it just leaves the active garage.
   * A final reading higher than the current one is recorded on the machine.
   */
  const retireMachine = useCallback(
    (id, { retired, retired_date, sale_price, retired_note, final_reading }) =>
      act(async () => {
        const machine = data.machines.find((m) => m.id === id);
        const body = clean('machines', {
          retired, retired_date, retired_note: retired_note || '',
          sale_price: retired === 'sold' ? sale_price ?? null : null,
        });
        if (final_reading != null && final_reading > (Number(machine?.current_reading) || 0)) body.current_reading = final_reading;
        await col('machines').update(id, body);
        return id;
      }),
    [act, data.machines],
  );

  /** Bring a sold or archived machine back into the active garage. */
  const restoreMachine = useCallback(
    (id) => act(() => col('machines').update(id, { retired: '', retired_date: '', sale_price: 0, retired_note: '' })),
    [act],
  );

  // ---- entries --------------------------------------------------------------
  /**
   * Log an entry, with the same side effects as the prototype:
   *  - bumps the machine's current reading if this one is higher
   *  - Service: resets (or creates) a schedule for each job ticked
   *  - Upgrade: creates an installed part (or a planned one if not installed yet)
   */
  const addEntry = useCallback(
    (input) =>
      act(async () => {
        const machine = data.machines.find((m) => m.id === input.machine);
        if (!machine) throw new Error('Machine not found');
        const reading = input.reading == null ? machine.current_reading : Number(input.reading);
        const files = filesOf(input.receipts);

        // Planned upgrade: nothing was done yet, so there's no log entry.
        if (input.type === 'Upgrade' && input.upgrade && !input.upgrade.installed) {
          const up = input.upgrade;
          await col('upgrades').create({
            ...clean('upgrades', {
              machine: machine.id, part: up.part, brand: up.brand, category: up.category, status: 'planned',
              est_cost: input.cost ?? 0, priority: up.priority || 'Medium', notes: input.notes || '',
            }),
            receipts: files,
          });
          return true;
        }

        const entry = await col('entries').create({
          ...clean('entries', {
            machine: machine.id, type: input.type, date: input.date, reading, cost: input.cost ?? 0,
            items: input.items || [], notes: input.notes || '',
            gallons: input.type === 'Fuel' ? input.gallons ?? 0 : 0,
            price_per: input.type === 'Fuel' ? input.price_per ?? 0 : 0,
          }),
          receipts: files,
        });

        if (reading > (Number(machine.current_reading) || 0)) {
          await col('machines').update(machine.id, { current_reading: reading });
        }

        if (input.type === 'Service') {
          for (const task of entry.items || []) {
            const existing = data.schedules.find(
              (s) => s.machine === machine.id && s.task.toLowerCase() === task.toLowerCase(),
            );
            if (existing) {
              // only move a schedule forward, never back (when back-logging old entries)
              if (!existing.last_done_date || input.date >= existing.last_done_date) {
                await col('schedules').update(existing.id, { last_done_reading: reading, last_done_date: input.date });
              }
            } else {
              await col('schedules').create(
                clean('schedules', {
                  machine: machine.id, task, ...defaultInterval(task, machine.meter_unit),
                  last_done_reading: reading, last_done_date: input.date,
                }),
              );
            }
          }
        }

        if (input.type === 'Upgrade' && input.upgrade) {
          const up = input.upgrade;
          const installed = {
            status: 'installed', installed_reading: reading, installed_date: input.date,
            cost: input.cost ?? 0, entry: entry.id, part: up.part, brand: up.brand, category: up.category,
          };
          if (up.fromPlanned) {
            await col('upgrades').update(up.fromPlanned, clean('upgrades', installed));
          } else {
            await col('upgrades').create(clean('upgrades', { ...installed, machine: machine.id }));
          }
        }
        return entry.id;
      }),
    [act, data.machines, data.schedules],
  );

  /**
   * Edit an entry. Keeps the rest of the garage consistent:
   *  - a higher reading bumps the machine's current reading
   *  - schedules for the jobs on it follow the latest service entry for that job
   *  - a part installed by this entry gets the new date, reading and cost
   * `receipts` is the full new list: pending ones are uploaded, missing saved ones removed.
   */
  const updateEntry = useCallback(
    (id, patch, receipts) =>
      act(async () => {
        const old = data.entries.find((e) => e.id === id);
        if (!old) throw new Error('Entry not found');
        const machine = data.machines.find((m) => m.id === old.machine);
        const next = { ...old, ...patch };

        const body = clean('entries', patch);
        delete body.machine;
        delete body.type;
        if (receipts) {
          const keep = new Set(receipts.filter((r) => !r.file).map((r) => r.id));
          const removed = (old.receipts || []).filter((r) => !keep.has(r.id)).map((r) => r.id);
          const added = filesOf(receipts);
          if (removed.length) body['receipts-'] = removed;
          if (added.length) body['receipts+'] = added;
        }
        await col('entries').update(id, body);

        if (machine && Number(next.reading) > (Number(machine.current_reading) || 0)) {
          await col('machines').update(machine.id, { current_reading: Number(next.reading) });
        }

        if (old.type === 'Service' && machine) {
          const entries = data.entries.map((e) => (e.id === id ? next : e));
          const tasks = new Set([...(old.items || []), ...(next.items || [])].map((t) => t.toLowerCase()));
          for (const task of tasks) {
            const schedule = data.schedules.find((s) => s.machine === machine.id && s.task.toLowerCase() === task);
            const latest = entries
              .filter((e) => e.machine === machine.id && e.type === 'Service' && e.items.some((t) => t.toLowerCase() === task))
              .sort((a, b) => b.date.localeCompare(a.date) || b.reading - a.reading)[0];
            if (!schedule) {
              if (latest?.id === id) {
                const name = next.items.find((t) => t.toLowerCase() === task) || task;
                await col('schedules').create(
                  clean('schedules', {
                    machine: machine.id, task: name,
                    ...defaultInterval(name, machine.meter_unit),
                    last_done_reading: next.reading, last_done_date: next.date,
                  }),
                );
              }
              continue;
            }
            // Only touch schedules this entry drove before, or drives now; leave manual ones alone.
            const wasFromOld = schedule.last_done_date === old.date && Number(schedule.last_done_reading) === Number(old.reading);
            if (latest && (wasFromOld || latest.id === id)) {
              await col('schedules').update(schedule.id, { last_done_reading: latest.reading, last_done_date: latest.date });
            }
          }
        }

        const part = data.upgrades.find((u) => u.entry === id);
        if (part) {
          await col('upgrades').update(
            part.id,
            clean('upgrades', { installed_date: next.date, installed_reading: next.reading, cost: next.cost }),
          );
        }
        return id;
      }),
    [act, data.entries, data.machines, data.schedules, data.upgrades],
  );

  // Deleting an entry also deletes an upgrade it installed (cascade in the schema).
  const deleteEntry = useCallback((id) => act(() => col('entries').delete(id)), [act]);

  const addReceiptsTo = useCallback(
    (collection, id, receipts) => act(() => col(collection).update(id, { 'receipts+': filesOf(receipts) })),
    [act],
  );

  const removeReceipt = useCallback(
    (collection, id, filename) => act(() => col(collection).update(id, { 'receipts-': [filename] })),
    [act],
  );

  // ---- upgrades -------------------------------------------------------------
  /** Create or edit a part. An installed part that came from a log entry keeps that entry in sync. */
  const saveUpgrade = useCallback(
    (u) =>
      act(async () => {
        const body = clean('upgrades', u);
        if (!u.id) return (await col('upgrades').create(body)).id;
        delete body.machine;
        delete body.entry;
        const rec = await col('upgrades').update(u.id, body);
        const old = data.upgrades.find((x) => x.id === u.id);
        if (old?.entry && u.status === 'installed') {
          await col('entries').update(
            old.entry,
            clean('entries', {
              date: u.installed_date, reading: u.installed_reading, cost: u.cost, items: [u.part],
            }),
          );
          const machine = data.machines.find((m) => m.id === old.machine);
          if (machine && Number(u.installed_reading) > (Number(machine.current_reading) || 0)) {
            await col('machines').update(machine.id, { current_reading: Number(u.installed_reading) });
          }
        }
        return rec.id;
      }),
    [act, data.upgrades, data.machines],
  );
  const deleteUpgrade = useCallback((id) => act(() => col('upgrades').delete(id)), [act]);

  // ---- schedules ------------------------------------------------------------
  const saveSchedule = useCallback(
    (s) =>
      act(async () => {
        const body = clean('schedules', s);
        if (s.id) {
          delete body.machine; // can't move a schedule between machines
          return (await col('schedules').update(s.id, body)).id;
        }
        return (await col('schedules').create(body)).id;
      }),
    [act],
  );
  const deleteSchedule = useCallback((id) => act(() => col('schedules').delete(id)), [act]);

  // ---- import / export ------------------------------------------------------
  /** Create everything in a Glovebox backup (or the sample garage) under this account. */
  const importAll = useCallback(
    async (json) => {
      if (!json || !Array.isArray(json.machines)) throw new Error('Not a Glovebox backup file');
      const machineIds = {};
      await inBatches(json.machines, 4, async (m) => {
        const rec = await col('machines').create({ ...clean('machines', m), owner: user.id });
        machineIds[m.id] = rec.id;
      });
      const entryIds = {};
      const mapMachine = (r) => ({ ...r, machine: machineIds[r.machine] });
      const valid = (r) => machineIds[r.machine];
      await inBatches((json.entries || []).filter(valid), 6, async (e) => {
        const rec = await col('entries').create(clean('entries', mapMachine(e)));
        entryIds[e.id] = rec.id;
      });
      await inBatches((json.schedules || []).filter(valid), 6, (s) => col('schedules').create(clean('schedules', mapMachine(s))));
      await inBatches((json.upgrades || []).filter(valid), 6, (u) =>
        col('upgrades').create(clean('upgrades', { ...mapMachine(u), entry: u.entry ? entryIds[u.entry] || null : null })),
      );
    },
    [user?.id],
  );

  const importData = useCallback((json) => act(() => importAll(json)), [act, importAll]);

  const clearAll = useCallback(
    () => act(() => inBatches(data.machines, 4, (m) => col('machines').delete(m.id))),
    [act, data.machines],
  );

  const loadSample = useCallback(
    () =>
      act(async () => {
        const { seedData } = await import('./seed.js');
        await inBatches(data.machines, 4, (m) => col('machines').delete(m.id));
        await importAll(seedData());
      }),
    [act, data.machines, importAll],
  );

  const exportData = useCallback(
    () => ({
      app: 'glovebox',
      version: 2,
      exported: new Date().toISOString(),
      ...data,
      // receipt files aren't included in the JSON backup
      entries: data.entries.map((e) => ({ ...e, receipts: [] })),
      upgrades: data.upgrades.map((u) => ({ ...u, receipts: [] })),
    }),
    [data],
  );

  const value = useMemo(
    () => ({
      ...data,
      status,
      error,
      clearError: () => setError(null),
      refresh,
      saveMachine, deleteMachine, retireMachine, restoreMachine,
      addEntry, updateEntry, deleteEntry, addReceiptsTo, removeReceipt,
      saveUpgrade, deleteUpgrade,
      saveSchedule, deleteSchedule,
      importData, clearAll, loadSample, exportData,
    }),
    [data, status, error, refresh, saveMachine, deleteMachine, retireMachine, restoreMachine, addEntry, updateEntry, deleteEntry, addReceiptsTo, removeReceipt,
      saveUpgrade, deleteUpgrade, saveSchedule, deleteSchedule, importData, clearAll, loadSample, exportData],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>');
  return ctx;
}

export function useMachine(id) {
  const { machines } = useData();
  return machines.find((m) => m.id === id) || null;
}
