import { describe, expect, it } from 'vitest';
import { parseDate } from './format.js';
import { machineSchedules, nextForMachine, previewNextDue, scheduleStatus } from './status.js';

const today = parseDate('2026-12-08');
const truck = { id: 'm1', meter_unit: 'mi', current_reading: 84000 };
const sched = (over) => ({
  id: 's1', machine: 'm1', task: 'Oil & filter', interval_units: 5000, interval_months: 6,
  last_done_reading: 80000, last_done_date: '2026-10-01', ...over,
});

describe('scheduleStatus: every X units or Y months, whichever comes first', () => {
  it('is on track with plenty left on both limits', () => {
    const s = scheduleStatus(sched(), truck, today);
    expect(s.status).toBe('ok');
    expect(s.when).toBe('in 1,000 mi');
    expect(s.pct).toBe(80);
  });

  it('is due soon within 10% of the distance', () => {
    // 10% of 5,000 mi is 500 mi
    expect(scheduleStatus(sched({ last_done_reading: 79600 }), truck, today).status).toBe('ok');
    const s = scheduleStatus(sched({ last_done_reading: 79500 }), truck, today);
    expect(s.status).toBe('soon');
    expect(s.unitsLeft).toBe(500);
    expect(s.when).toBe('in 500 mi');
  });

  it('is overdue by distance even when the date is fine', () => {
    const s = scheduleStatus(sched({ last_done_reading: 78000 }), truck, today);
    expect(s.status).toBe('over');
    expect(s.when).toBe('1,000 mi over');
  });

  it('is overdue by date even when the distance is fine', () => {
    const s = scheduleStatus(sched({ last_done_reading: 83900, last_done_date: '2026-05-01' }), truck, today);
    expect(s.status).toBe('over');
    expect(s.when).toMatch(/days over$/);
  });

  it('is due soon within 30 days of the date', () => {
    const s = scheduleStatus(sched({ last_done_reading: 83900, last_done_date: '2026-06-20' }), truck, today);
    expect(s.status).toBe('soon');
    expect(s.when).toBe('in 12 days');
  });

  it('works with only a time interval', () => {
    const s = scheduleStatus(sched({ interval_units: 0, last_done_date: '2026-11-08' }), truck, today);
    expect(s.status).toBe('ok');
    expect(s.dueReading).toBeNull();
  });

  it('works with engine hours', () => {
    const mower = { id: 'm2', meter_unit: 'hrs', current_reading: 193 };
    const s = scheduleStatus(sched({ machine: 'm2', interval_units: 25, interval_months: 0, last_done_reading: 170 }), mower, today);
    expect(s.status).toBe('soon');
    expect(s.when).toBe('in 2.0 hrs');
  });

  it('ignores schedules with no interval at all', () => {
    expect(scheduleStatus(sched({ interval_units: 0, interval_months: 0 }), truck, today)).toBeNull();
  });
});

describe('machineSchedules / nextForMachine', () => {
  it('sorts the most urgent first and skips other machines', () => {
    const list = [
      sched({ id: 'a', task: 'Air filter', interval_units: 15000, interval_months: 12 }),
      sched({ id: 'b', task: 'Brakes', last_done_reading: 78000 }),
      sched({ id: 'c', machine: 'other' }),
    ];
    const out = machineSchedules(truck, list, today);
    expect(out.map((s) => s.schedule.id)).toEqual(['b', 'a']);
    expect(nextForMachine(truck, list, today).schedule.task).toBe('Brakes');
  });
});

describe('previewNextDue', () => {
  it('shows the next due reading and month', () => {
    expect(previewNextDue(sched(), 84000, '2026-12-08', 'mi')).toBe('89,000 mi or Jun 2027');
  });
});
