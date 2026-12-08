/// <reference path="../pb_data/types.d.ts" />

// Machine photos are private like receipts: viewing one needs a short-lived file token.
// Also allow HEIC from phones and a larger thumbnail for the machine page.
migrate(
  (app) => {
    const machines = app.findCollectionByNameOrId('machines');
    const photo = machines.fields.getByName('photo');
    photo.protected = true;
    photo.mimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
    photo.thumbs = ['600x400', '160x160'];
    app.save(machines);
  },
  (app) => {
    const machines = app.findCollectionByNameOrId('machines');
    const photo = machines.fields.getByName('photo');
    photo.protected = false;
    photo.mimeTypes = ['image/jpeg', 'image/png', 'image/webp'];
    photo.thumbs = ['600x400'];
    app.save(machines);
  },
);
