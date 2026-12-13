import { describe, expect, it } from 'vitest';
import { kindIcon } from '../components/Icon.jsx';
import { MACHINE_KINDS } from './defaults.js';
import { defaultUnitFor, NAME_EXAMPLES } from './setup.js';

describe('machine kinds', () => {
  it('includes snowblowers and golf carts, on an hour meter', () => {
    expect(MACHINE_KINDS).toContain('Snowblower');
    expect(MACHINE_KINDS).toContain('Golf cart');
    expect(defaultUnitFor('Snowblower')).toBe('hrs');
    expect(defaultUnitFor('Golf cart')).toBe('hrs');
  });
  it('gives them their own icons', () => {
    expect(kindIcon('Snowblower')).toBe('snow');
    expect(kindIcon('Golf cart')).toBe('cart');
    expect(kindIcon('Truck')).toBe('truck');
  });
  it('has a name example for every kind', () => {
    for (const k of MACHINE_KINDS) expect(NAME_EXAMPLES[k]).toBeTruthy();
  });
});
