// File exports: PDFs (service history, build sheet) and CSVs (entries, parts).
// jsPDF is loaded only when someone exports, so it doesn't slow the app down.

import { entryTitle } from '../components/EntriesTable.jsx';
import { fmtMoney, fmtReading, fmtReadingUnit, todayISO } from './format.js';
import { machineSchedules, STATUS } from './status.js';

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Download a finished PDF, or print it. Either way the toast offers the other / a retry. */
async function deliver(doc, filename, label, { print } = {}) {
  const blob = doc.output('blob');
  const { printPdf } = await import('./print.js');
  if (print) return printPdf(blob, label);
  save(blob, filename);
  const { toast } = await import('../components/Toaster.jsx');
  toast(`Downloaded ${label}`, { label: 'Print', run: () => printPdf(blob, label) }, { duration: 10000 });
}

function save(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Full date for documents: "Dec 4, 2026" */
function longDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// The standard PDF fonts only cover Latin-1; swap a few common characters.
function pdfText(s) {
  return String(s ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/–|—/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x00-\xFF]/g, '');
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------

function csvCell(v) {
  if (v == null) return '';
  const s = String(v);
  // guard against spreadsheet formula injection from user-entered text
  const safe = /^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function toCsv(header, rows) {
  // BOM so Excel opens UTF-8 correctly
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export function exportEntriesCsv(entries, machines, name = 'all') {
  const byId = Object.fromEntries(machines.map((m) => [m.id, m]));
  const rows = [...entries]
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .map((e) => {
      const m = byId[e.machine];
      return [
        e.date, m?.name ?? '', e.type, entryTitle(e), e.reading, m?.meter_unit ?? '',
        Number(e.cost || 0).toFixed(2), e.gallons ?? '', e.price_per ?? '', e.notes ?? '', (e.receipts || []).length,
      ];
    });
  const csv = toCsv(['Date', 'Machine', 'Type', 'Entry', 'Reading', 'Unit', 'Cost', 'Fuel volume', 'Price per unit', 'Notes', 'Receipts'], rows);
  save(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `glovebox-entries-${slug(name)}-${todayISO()}.csv`);
}

export function exportPartsCsv(upgrades, machines, name = 'all') {
  const byId = Object.fromEntries(machines.map((m) => [m.id, m]));
  const rows = upgrades.map((u) => {
    const m = byId[u.machine];
    return [
      m?.name ?? '', u.status === 'planned' ? 'Planned' : 'Installed', u.part, u.brand ?? '', u.category ?? '',
      u.installed_date ?? '', u.installed_reading ?? '', m?.meter_unit ?? '',
      u.cost != null ? Number(u.cost).toFixed(2) : '', u.est_cost != null ? Number(u.est_cost).toFixed(2) : '',
      u.priority ?? '', u.notes ?? '', (u.receipts || []).length,
    ];
  });
  const csv = toCsv(
    ['Machine', 'Status', 'Part', 'Brand', 'Category', 'Installed on', 'Installed at', 'Unit', 'Cost', 'Estimate', 'Priority', 'Notes', 'Receipts'],
    rows,
  );
  save(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `glovebox-parts-${slug(name)}-${todayISO()}.csv`);
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

const INK = [20, 22, 26];
const MUTED = [110, 117, 128];
const RULE = [222, 225, 230];
const AMBER = [214, 140, 16]; // slightly deeper than the screen amber so it reads on paper

async function newDoc(title, machine) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const W = doc.internal.pageSize.getWidth();
  const M = 44;

  // header: brand mark, title, machine
  doc.setDrawColor(...AMBER);
  doc.setLineWidth(2);
  doc.line(M, 40, M + 28, 40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...AMBER);
  doc.text('GLOVEBOX', M + 36, 43);
  doc.setTextColor(...MUTED);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated ${longDate(todayISO())}`, W - M, 43, { align: 'right' });

  doc.setTextColor(...INK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(pdfText(title), M, 78);
  doc.setFontSize(13);
  doc.text(pdfText([machine.name, machine.trim].filter(Boolean).join(' ')), M, 100);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  const sub = [machine.kind, machine.engine].filter(Boolean).join('  |  ');
  doc.text(pdfText(sub), M, 116);
  doc.setFont('courier', 'bold');
  doc.setTextColor(...INK);
  doc.text(`Current reading: ${fmtReadingUnit(machine.current_reading, machine.meter_unit)}`, W - M, 116, { align: 'right' });

  return { doc, autoTable, W, M, y: 136 };
}

/** A row of label/value boxes, values in monospace. */
function statRow(ctx, stats) {
  const { doc, W, M } = ctx;
  const gap = 10;
  const w = (W - 2 * M - gap * (stats.length - 1)) / stats.length;
  stats.forEach(([label, value], i) => {
    const x = M + i * (w + gap);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.75);
    doc.roundedRect(x, ctx.y, w, 46, 4, 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), x + 10, ctx.y + 16);
    doc.setFont('courier', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...INK);
    doc.text(pdfText(value), x + 10, ctx.y + 35);
  });
  ctx.y += 64;
}

function heading(ctx, text) {
  const { doc, M } = ctx;
  if (ctx.y > doc.internal.pageSize.getHeight() - 120) {
    doc.addPage();
    ctx.y = 50;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...INK);
  doc.text(pdfText(text), M, ctx.y);
  ctx.y += 8;
}

/** A table; `mono` lists the column indexes that hold numbers. */
function table(ctx, head, body, { mono = [], right = [], widths = {} } = {}) {
  const { doc, autoTable, M } = ctx;
  const columnStyles = {};
  head.forEach((_, i) => {
    columnStyles[i] = {
      ...(mono.includes(i) ? { font: 'courier', fontStyle: 'bold' } : {}),
      ...(right.includes(i) ? { halign: 'right' } : {}),
      ...(widths[i] ? { cellWidth: widths[i] } : {}),
    };
  });
  autoTable(doc, {
    startY: ctx.y,
    margin: { left: M, right: M, top: 50, bottom: 50 },
    head: [head.map(pdfText)],
    body: body.length ? body.map((r) => r.map(pdfText)) : [[{ content: 'None', colSpan: head.length, styles: { textColor: MUTED } }]],
    theme: 'plain',
    styles: { font: 'helvetica', fontSize: 9, textColor: INK, cellPadding: { top: 5, bottom: 5, left: 4, right: 4 }, overflow: 'linebreak', valign: 'top' },
    headStyles: { fontStyle: 'bold', fontSize: 8, textColor: MUTED, lineColor: RULE, lineWidth: { bottom: 0.75 } },
    bodyStyles: { lineColor: RULE, lineWidth: { bottom: 0.5 } },
    columnStyles,
    didParseCell: (data) => {
      if (data.section === 'head' && right.includes(data.column.index)) data.cell.styles.halign = 'right';
    },
  });
  ctx.y = doc.lastAutoTable.finalY + 26;
}

function footer(doc) {
  const n = doc.getNumberOfPages();
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(`Page ${i} of ${n}`, W - 44, H - 26, { align: 'right' });
    doc.text('Glovebox maintenance record', 44, H - 26);
  }
}

/** Maintenance history: schedule status plus every log entry. Handy when selling. */
export async function exportServiceHistoryPdf(machine, { entries, schedules }, opts) {
  const unit = machine.meter_unit;
  const list = entries
    .filter((e) => e.machine === machine.id)
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.reading - a.reading);
  const services = list.filter((e) => e.type === 'Service');
  const spent = list.reduce((s, e) => s + (Number(e.cost) || 0), 0);
  const first = list[list.length - 1];

  const ctx = await newDoc('Service history', machine);
  statRow(ctx, [
    ['Entries', String(list.length)],
    ['Services', String(services.length)],
    ['Total spent', fmtMoney(spent, true)],
    ['Records since', first ? longDate(first.date) : '-'],
  ]);

  const sched = machineSchedules(machine, schedules);
  heading(ctx, 'Service intervals');
  table(
    ctx,
    ['Task', 'Every', 'Last done', 'Status', 'Due'],
    sched.map((s) => [
      s.schedule.task,
      [s.schedule.interval_units ? `${fmtReading(s.schedule.interval_units, unit)} ${unit}` : null, s.schedule.interval_months ? `${s.schedule.interval_months} mo` : null]
        .filter(Boolean)
        .join(' / '),
      `${fmtReadingUnit(s.schedule.last_done_reading, unit)}\n${longDate(s.schedule.last_done_date)}`,
      STATUS[s.status].label,
      s.when,
    ]),
    { mono: [1, 2, 4], right: [4] },
  );

  heading(ctx, 'Log');
  table(
    ctx,
    ['Date', 'Type', 'Work done', 'Reading', 'Cost'],
    list.map((e) => [
      longDate(e.date),
      e.type,
      [entryTitle(e), e.notes && e.items?.length ? e.notes : null, e.receipts?.length ? `Receipts on file: ${e.receipts.length}` : null]
        .filter(Boolean)
        .join('\n'),
      fmtReadingUnit(e.reading, unit),
      e.type === 'Note' && !e.cost ? '-' : fmtMoney(e.cost),
    ]),
    { mono: [0, 3, 4], right: [3, 4], widths: { 0: 78, 1: 54, 3: 84, 4: 64 } },
  );

  footer(ctx.doc);
  await deliver(ctx.doc, `${slug(machine.name)}-service-history-${todayISO()}.pdf`, 'service history', opts);
}

/** Build sheet: installed parts, spend by category, planned parts. */
export async function exportBuildSheetPdf(machine, { upgrades }, opts) {
  const unit = machine.meter_unit;
  const mine = upgrades.filter((u) => u.machine === machine.id);
  const installed = mine
    .filter((u) => u.status === 'installed')
    .sort((a, b) => (Number(b.installed_reading) || 0) - (Number(a.installed_reading) || 0));
  const planned = mine.filter((u) => u.status === 'planned');
  const invested = installed.reduce((s, u) => s + (Number(u.cost) || 0), 0);
  const plannedTotal = planned.reduce((s, u) => s + (Number(u.est_cost) || 0), 0);
  const byCat = Object.entries(
    installed.reduce((acc, u) => ({ ...acc, [u.category || 'Other']: (acc[u.category || 'Other'] || 0) + (Number(u.cost) || 0) }), {}),
  ).sort((a, b) => b[1] - a[1]);

  const ctx = await newDoc('Build sheet', machine);
  statRow(ctx, [
    ['Invested', fmtMoney(invested, true)],
    ['Installed', String(installed.length)],
    ['Planned', `${planned.length} | ${fmtMoney(plannedTotal, true)}`],
  ]);

  heading(ctx, 'Installed parts');
  table(
    ctx,
    ['Part', 'Category', 'Installed', 'Cost'],
    installed.map((u) => [
      [u.part, u.brand].filter(Boolean).join('\n'),
      u.category || '',
      `${fmtReadingUnit(u.installed_reading, unit)}\n${longDate(u.installed_date)}`,
      fmtMoney(u.cost, true),
    ]),
    { mono: [2, 3], right: [2, 3], widths: { 2: 100, 3: 70 } },
  );

  heading(ctx, 'Spend by category');
  table(
    ctx,
    ['Category', 'Share', 'Spent'],
    byCat.map(([cat, amt]) => [cat, invested ? `${Math.round((amt / invested) * 100)}%` : '-', fmtMoney(amt, true)]),
    { mono: [1, 2], right: [1, 2] },
  );

  heading(ctx, 'Planned');
  const order = { High: 0, Medium: 1, Low: 2 };
  table(
    ctx,
    ['Part', 'Priority', 'Estimate'],
    planned
      .sort((a, b) => (order[a.priority] ?? 3) - (order[b.priority] ?? 3))
      .map((u) => [[u.part, u.brand].filter(Boolean).join('\n'), u.priority || 'Medium', fmtMoney(u.est_cost, true)]),
    { mono: [2], right: [2] },
  );

  footer(ctx.doc);
  await deliver(ctx.doc, `${slug(machine.name)}-build-sheet-${todayISO()}.pdf`, 'build sheet', opts);
}
