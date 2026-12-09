/// <reference path="../pb_data/types.d.ts" />

// Machine photos are cropped to 2:1 banners; add a matching thumbnail size.
migrate(
  (app) => {
    const machines = app.findCollectionByNameOrId('machines');
    const photo = machines.fields.getByName('photo');
    photo.thumbs = ['800x400', '600x400', '160x160'];
    app.save(machines);
  },
  (app) => {
    const machines = app.findCollectionByNameOrId('machines');
    const photo = machines.fields.getByName('photo');
    photo.thumbs = ['600x400', '160x160'];
    app.save(machines);
  },
);
