/// <reference path="../pb_data/types.d.ts" />

// Revlog schema: machines -> (entries, upgrades, schedules).
// Every user only ever sees records that belong to their own machines.
// Dates are stored as "YYYY-MM-DD" text so they never shift with time zones.

const DATE_PATTERN = '^\\d{4}-\\d{2}-\\d{2}$';

const OWNED = 'owner = @request.auth.id';
const VIA_MACHINE = 'machine.owner = @request.auth.id';

const RECEIPTS = {
  type: 'file',
  name: 'receipts',
  maxSelect: 20,
  maxSize: 15 * 1024 * 1024,
  mimeTypes: [
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
    'application/pdf',
  ],
  thumbs: ['400x300'],
  protected: true, // receipts need a short-lived file token to view
};

const timestamps = [
  { type: 'autodate', name: 'created', onCreate: true, onUpdate: false },
  { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
];

function childRules(extraCreate = '') {
  return {
    listRule: VIA_MACHINE,
    viewRule: VIA_MACHINE,
    createRule: `@request.auth.id != "" && ${VIA_MACHINE}${extraCreate}`,
    // a record can't be moved onto another machine
    updateRule: `${VIA_MACHINE} && @request.body.machine:isset = false`,
    deleteRule: VIA_MACHINE,
  };
}

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');

    const machines = new Collection({
      type: 'base',
      name: 'machines',
      listRule: OWNED,
      viewRule: OWNED,
      createRule: `@request.auth.id != "" && ${OWNED}`,
      updateRule: `${OWNED} && @request.body.owner:isset = false`,
      deleteRule: OWNED,
      fields: [
        { type: 'relation', name: 'owner', required: true, collectionId: users.id, maxSelect: 1, cascadeDelete: true },
        { type: 'text', name: 'name', required: true, max: 120 },
        { type: 'text', name: 'kind', max: 60 },
        { type: 'text', name: 'engine', max: 120 },
        { type: 'text', name: 'trim', max: 120 },
        { type: 'select', name: 'meter_unit', required: true, values: ['mi', 'km', 'hrs'], maxSelect: 1 },
        { type: 'number', name: 'current_reading', min: 0 },
        { type: 'file', name: 'photo', maxSelect: 1, maxSize: 10 * 1024 * 1024, mimeTypes: ['image/jpeg', 'image/png', 'image/webp'], thumbs: ['600x400'] },
        ...timestamps,
      ],
      indexes: ['CREATE INDEX idx_machines_owner ON machines (owner)'],
    });
    app.save(machines);

    const entries = new Collection({
      type: 'base',
      name: 'entries',
      ...childRules(),
      fields: [
        { type: 'relation', name: 'machine', required: true, collectionId: machines.id, maxSelect: 1, cascadeDelete: true },
        { type: 'select', name: 'type', required: true, values: ['Service', 'Upgrade', 'Fuel', 'Note'], maxSelect: 1 },
        { type: 'text', name: 'date', required: true, pattern: DATE_PATTERN },
        { type: 'number', name: 'reading', min: 0 },
        { type: 'number', name: 'cost' },
        { type: 'json', name: 'items', maxSize: 20000 },
        { type: 'text', name: 'notes', max: 5000 },
        { type: 'number', name: 'gallons', min: 0 },
        { type: 'number', name: 'price_per', min: 0 },
        RECEIPTS,
        ...timestamps,
      ],
      indexes: ['CREATE INDEX idx_entries_machine_date ON entries (machine, date)'],
    });
    app.save(entries);

    const upgrades = new Collection({
      type: 'base',
      name: 'upgrades',
      // an upgrade can only link to an entry on one of your own machines
      ...childRules(' && (entry = "" || entry.machine.owner = @request.auth.id)'),
      fields: [
        { type: 'relation', name: 'machine', required: true, collectionId: machines.id, maxSelect: 1, cascadeDelete: true },
        { type: 'text', name: 'part', required: true, max: 200 },
        { type: 'text', name: 'brand', max: 200 },
        { type: 'text', name: 'category', max: 60 },
        { type: 'select', name: 'status', required: true, values: ['installed', 'planned'], maxSelect: 1 },
        { type: 'number', name: 'installed_reading', min: 0 },
        { type: 'text', name: 'installed_date', pattern: DATE_PATTERN },
        { type: 'number', name: 'cost' },
        { type: 'number', name: 'est_cost' },
        { type: 'select', name: 'priority', values: ['High', 'Medium', 'Low'], maxSelect: 1 },
        // deleting the log entry that installed a part also removes the part
        { type: 'relation', name: 'entry', collectionId: entries.id, maxSelect: 1, cascadeDelete: true },
        { type: 'text', name: 'notes', max: 5000 },
        RECEIPTS,
        ...timestamps,
      ],
      indexes: ['CREATE INDEX idx_upgrades_machine ON upgrades (machine)'],
    });
    app.save(upgrades);

    const schedules = new Collection({
      type: 'base',
      name: 'schedules',
      ...childRules(),
      fields: [
        { type: 'relation', name: 'machine', required: true, collectionId: machines.id, maxSelect: 1, cascadeDelete: true },
        { type: 'text', name: 'task', required: true, max: 120 },
        { type: 'number', name: 'interval_units', min: 0 },
        { type: 'number', name: 'interval_months', min: 0, onlyInt: true },
        { type: 'number', name: 'last_done_reading', min: 0 },
        { type: 'text', name: 'last_done_date', pattern: DATE_PATTERN },
        ...timestamps,
      ],
      indexes: ['CREATE INDEX idx_schedules_machine ON schedules (machine)'],
    });
    app.save(schedules);
  },
  (app) => {
    for (const name of ['schedules', 'upgrades', 'entries', 'machines']) {
      app.delete(app.findCollectionByNameOrId(name));
    }
  },
);
