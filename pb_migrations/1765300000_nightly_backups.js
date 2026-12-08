/// <reference path="../pb_data/types.d.ts" />
// Turn on PocketBase's built-in backups: every night at 03:00 (server time),
// keeping the last 7. Backups are zip files in pb_data/backups, so they live on
// the same volume as the data: copy them off the server too for real safety.
// Change or turn off in the admin UI under Settings → Backups. If a schedule
// was already set there, it's left alone.
migrate(
  (app) => {
    const settings = app.settings();
    if (!settings.backups.cron) {
      settings.backups.cron = '0 3 * * *';
      settings.backups.cronMaxKeep = 7;
      app.save(settings);
    }
  },
  (app) => {
    const settings = app.settings();
    if (settings.backups.cron === '0 3 * * *') {
      settings.backups.cron = '';
      app.save(settings);
    }
  },
);
