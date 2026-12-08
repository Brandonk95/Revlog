import { describe, expect, it } from 'vitest';
import { addMonths, daysBetween, fmtMoney, fmtReading, fmtReadingUnit, parseDate, parseNum, toISODate } from './format.js';

describe('fmtReading', () => {
  it('adds commas and no decimals for miles and km', () => {
    expect(fmtReading(84212, 'mi')).toBe('84,212');
    expect(fmtReading(1500.6, 'km')).toBe('1,501');
  });
  it('keeps one decimal for engine hours', () => {
    expect(fmtReading(401.4, 'hrs')).toBe('401.4');
    expect(fmtReading(186, 'hrs')).toBe('186.0');
  });
  it('shows a dash for missing values', () => {
    expect(fmtReading(null, 'mi')).toBe('—');
    expect(fmtReading('', 'mi')).toBe('—');
  });
  it('appends the unit', () => {
    expect(fmtReadingUnit(5000, 'mi')).toBe('5,000 mi');
  });
});

describe('parseNum', () => {
  it('reads formatted input', () => {
    expect(parseNum('1,234.50')).toBe(1234.5);
    expect(parseNum('$12')).toBe(12);
    expect(parseNum('140,000')).toBe(140000);
  });
  it('returns null for empty input', () => {
    expect(parseNum('')).toBeNull();
    expect(parseNum(null)).toBeNull();
    expect(parseNum('.')).toBeNull();
  });
});

describe('fmtMoney', () => {
  it('formats dollars', () => {
    expect(fmtMoney(68.4)).toBe('$68.40');
    expect(fmtMoney(1240.2, true)).toBe('$1,240');
    expect(fmtMoney('')).toBe('$0.00');
  });
});

describe('dates', () => {
  it('round-trips YYYY-MM-DD as a local date', () => {
    expect(toISODate(parseDate('2026-02-03'))).toBe('2026-02-03');
  });
  it('adds months without spilling into the next month', () => {
    expect(toISODate(addMonths(parseDate('2026-01-31'), 1))).toBe('2026-02-28');
    expect(toISODate(addMonths(parseDate('2026-06-15'), 6))).toBe('2026-12-15');
  });
  it('counts whole days across DST changes', () => {
    expect(daysBetween(parseDate('2026-03-01'), parseDate('2026-04-01'))).toBe(31);
  });
});
