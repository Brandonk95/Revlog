import { beforeEach, describe, expect, it } from 'vitest';
import { compareVersions } from './changelog.js';
import { chipsFor, defaultInterval } from './defaults.js';
import { defaultUnitFor, markSetupDone, needsSetup } from './setup.js';

describe('defaultInterval', () => {
  it('uses miles for road machines', () => {
    expect(defaultInterval('Oil & filter', 'mi')).toEqual({ interval_units: 5000, interval_months: 6 });
  });
  it('converts to round km', () => {
    expect(defaultInterval('Oil & filter', 'km')).toEqual({ interval_units: 8000, interval_months: 6 });
  });
  it('uses hours for hour-meter machines', () => {
    expect(defaultInterval('Grease', 'hrs')).toEqual({ interval_units: 25, interval_months: 6 });
  });
  it('falls back for unknown jobs', () => {
    expect(defaultInterval('Winch service', 'mi')).toEqual({ interval_units: 5000, interval_months: 12 });
    expect(defaultInterval('Winch service', 'hrs')).toEqual({ interval_units: 50, interval_months: 12 });
  });
  it('offers different chips for hour meters', () => {
    expect(chipsFor('hrs')).toContain('Blade sharpen');
    expect(chipsFor('mi')).toContain('Tire rotation');
  });
});

describe('compareVersions', () => {
  it('compares numerically, not as text', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBe(1);
    expect(compareVersions('0.2.0', '0.2')).toBe(0);
    expect(compareVersions('0.1.9', '0.2.0')).toBe(-1);
  });
});

describe('guided setup', () => {
  const store = {};
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    globalThis.localStorage = {
      getItem: (k) => store[k] ?? null,
      setItem: (k, v) => {
        store[k] = String(v);
      },
    };
  });
  const fresh = { id: 'u1', created: new Date().toISOString() };
  const old = { id: 'u2', created: '2025-01-01T00:00:00Z' };

  it('runs for a brand-new account with an empty garage', () => {
    expect(needsSetup(fresh, [])).toBe(true);
  });
  it('skips accounts that already have machines, are older, or finished it', () => {
    expect(needsSetup(fresh, [{ id: 'm1' }])).toBe(false);
    expect(needsSetup(old, [])).toBe(false);
    markSetupDone('u1');
    expect(needsSetup(fresh, [])).toBe(false);
  });
  it('defaults hour-meter kinds to hours', () => {
    expect(defaultUnitFor('Chainsaw')).toBe('hrs');
    expect(defaultUnitFor('Truck')).toBe('mi');
  });
});

describe('isActive', () => {
  it('treats only unretired machines as active', async () => {
    const { isActive } = await import('./status.js');
    expect(isActive({ retired: null })).toBe(true);
    expect(isActive({ retired: 'sold' })).toBe(false);
    expect(isActive({ retired: 'archived' })).toBe(false);
  });
});
