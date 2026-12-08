// The meter-agnostic core: a schedule is "every X units OR every Y months,
// whichever comes first". This works the same for miles, km and engine hours.
//
// Status:
//   over: current reading or today's date is past due
//   soon: within 10% of the interval, or within 30 days
//   ok:   everything else

import { addMonths, daysBetween, fmtMonthYear, fmtReading, parseDate } from './format.js';

/** Sold and archived machines keep their history but leave the active garage. */
export const isActive = (machine) => !machine?.retired;

export const STATUS = {
  ok: { label: 'On track', rank: 0 },
  soon: { label: 'Due soon', rank: 1 },
  over: { label: 'Overdue', rank: 2 },
};

/**
 * Work out where a schedule stands for a machine.
 * Returns null when the schedule has neither interval set.
 */
export function scheduleStatus(schedule, machine, today = new Date()) {
  const unit = machine.meter_unit;
  const reading = Number(machine.current_reading) || 0;
  const hasUnits = Number(schedule.interval_units) > 0;
  const hasMonths = Number(schedule.interval_months) > 0;
  if (!hasUnits && !hasMonths) return null;

  let unitsLeft = null;
  let unitFrac = 0; // fraction of the interval used up
  let dueReading = null;
  if (hasUnits) {
    const last = Number(schedule.last_done_reading) || 0;
    dueReading = last + Number(schedule.interval_units);
    unitsLeft = dueReading - reading;
    unitFrac = (reading - last) / Number(schedule.interval_units);
  }

  let daysLeft = null;
  let dateFrac = 0;
  let dueDate = null;
  if (hasMonths) {
    const lastDate = parseDate(schedule.last_done_date) || today;
    dueDate = addMonths(lastDate, Number(schedule.interval_months));
    daysLeft = daysBetween(today, dueDate);
    const span = Math.max(1, daysBetween(lastDate, dueDate));
    dateFrac = daysBetween(lastDate, today) / span;
  }

  let status = 'ok';
  const over = (unitsLeft != null && unitsLeft < 0) || (daysLeft != null && daysLeft < 0);
  const soon =
    (unitsLeft != null && unitsLeft <= Number(schedule.interval_units) * 0.1) ||
    (daysLeft != null && daysLeft <= 30);
  if (over) status = 'over';
  else if (soon) status = 'soon';

  // Whichever limit is closer (by fraction of interval used) drives the label.
  const byDate = hasMonths && (!hasUnits || dateFrac > unitFrac);
  const pct = Math.max(0, Math.min(100, Math.round(Math.max(unitFrac, dateFrac) * 100)));

  let when;
  if (byDate) {
    if (daysLeft < 0) when = `${-daysLeft} days over`;
    else if (daysLeft <= 60) when = `in ${daysLeft} days`;
    else when = fmtMonthYear(dueDate);
  } else if (unitsLeft < 0) {
    when = `${fmtReading(-unitsLeft, unit)} ${unit} over`;
  } else {
    when = `in ${fmtReading(unitsLeft, unit)} ${unit}`;
  }

  return {
    status,
    pct,
    when,
    // shorter form for card corners ("412 mi", "12 hrs over", "Apr 2027")
    whenShort: when.replace(/^in /, ''),
    dueReading,
    dueDate,
    unitsLeft,
    daysLeft,
    urgency: Math.max(unitFrac, dateFrac) + STATUS[status].rank, // for sorting
  };
}

/** Every schedule for a machine with its status, most urgent first. */
export function machineSchedules(machine, schedules, today = new Date()) {
  return schedules
    .filter((s) => s.machine === machine.id)
    .map((s) => ({ schedule: s, ...scheduleStatus(s, machine, today) }))
    .filter((s) => s.status)
    .sort((a, b) => b.urgency - a.urgency);
}

/** The single most pressing item for a machine (drives the garage card). */
export function nextForMachine(machine, schedules, today = new Date()) {
  return machineSchedules(machine, schedules, today)[0] || null;
}

/** Preview of when a job will be due again if done now at `reading`. */
export function previewNextDue(schedule, reading, dateIso, unit) {
  const parts = [];
  if (Number(schedule.interval_units) > 0) {
    parts.push(`${fmtReading(Number(reading) + Number(schedule.interval_units), unit)} ${unit}`);
  }
  if (Number(schedule.interval_months) > 0) {
    parts.push(fmtMonthYear(addMonths(parseDate(dateIso) || new Date(), Number(schedule.interval_months))));
  }
  return parts.join(' or ');
}
