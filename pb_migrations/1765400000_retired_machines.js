/// <reference path="../pb_data/types.d.ts" />
// Sold / archived machines. Empty `retired` means the machine is in active use.
// Retired machines keep all their history; the app just moves them out of the way.
migrate(
  (app) => {
    const machines = app.findCollectionByNameOrId('machines');
    machines.fields.add(new SelectField({ name: 'retired', values: ['sold', 'archived'], maxSelect: 1 }));
    machines.fields.add(new TextField({ name: 'retired_date', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }));
    machines.fields.add(new NumberField({ name: 'sale_price', min: 0 }));
    machines.fields.add(new TextField({ name: 'retired_note', max: 2000 }));
    app.save(machines);
  },
  (app) => {
    const machines = app.findCollectionByNameOrId('machines');
    for (const name of ['retired', 'retired_date', 'sale_price', 'retired_note']) machines.fields.removeByName(name);
    app.save(machines);
  },
);
