// What's new, newest first. When you bump the version in package.json, add an
// entry here and signed-in users get a small "What's new" card once.
export const CHANGELOG = [
  {
    version: '0.6.3',
    date: '2026-12-13',
    notes: ['Print a service history or build sheet straight from Export, and tap Print again if it didn’t come out right. Downloaded PDFs get a Print button too.'],
  },
  {
    version: '0.6.2',
    date: '2026-12-12',
    notes: ['Snowblowers and golf carts are now machine types, each with its own icon.', 'Tap Show on the sign-in page to check the password you typed.'],
  },
  {
    version: '0.6.0',
    date: '2026-12-09',
    notes: [
      'Install Glovebox as an app: it gets its own icon on your home screen and opens full screen. Look for Install on the garage, or see Settings → Install the app.',
      'On iPhone: Safari → Share → Add to Home Screen.',
    ],
  },
  {
    version: '0.5.3',
    date: '2026-12-09',
    notes: ['Upload receipts straight from the Receipts page (or a machine’s Receipts tab). Crop the photo, then save it as a new note or attach it to an entry or part you already logged.'],
  },
  {
    version: '0.5.2',
    date: '2026-12-09',
    notes: ['Crop receipt photos before attaching: drag the corners to trim to just the receipt, and rotate sideways shots. PDFs attach as before.'],
  },
  {
    version: '0.5.1',
    date: '2026-12-09',
    notes: ['Frame your machine photos: after picking one, drag and zoom (or pinch on a phone) to crop it exactly how it shows on your garage. Tap Adjust to re-crop any time.'],
  },
  {
    version: '0.5.0',
    date: '2026-12-09',
    notes: [
      'Much better on phones and tablets: tabs along the bottom, a big + button to log an entry from anywhere, and dialogs that slide up from the bottom.',
      'Service logs, schedules and build sheets turn into easy-to-read cards on small screens. No more sideways scrolling.',
    ],
  },
  {
    version: '0.4.2',
    date: '2026-12-08',
    notes: ['Glovebox has its own icon now: a little glovebox under the dash, in the app and on your home screen.'],
  },
  {
    version: '0.4.1',
    date: '2026-12-08',
    notes: [
      'Revlog is now Glovebox. Same app, same garage: all your machines, entries and receipts are right where you left them.',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-08',
    notes: [
      'Sold it? Mark a machine sold (with the price) or archived from its page. It moves to “Sold & archived” on your garage and keeps all its history.',
      'Download the full service history PDF for the buyer right when you mark it sold.',
      'Changed your mind? Restore puts it back in your garage.',
    ],
  },
  {
    version: '0.3.0',
    date: '2026-12-08',
    notes: [
      'Mark a job done in one tap from Schedules, a machine’s Schedule tab, or Coming up on your garage. Changed your mind? Hit Undo.',
      'Your data is now backed up every night, keeping the last 7 days.',
      'A livelier look: things slide, count up and pop as you use them.',
    ],
  },
  {
    version: '0.2.0',
    date: '2026-12-08',
    notes: [
      'Machine photos: add one from Edit machine. Only you can see them.',
      'Edit any log entry or part after saving it.',
      'Export service history and build sheets as PDF, or entries and parts as CSV.',
      'Readings and costs get commas as you type.',
      'You’ll get a heads-up like this one whenever Glovebox updates.',
    ],
  },
];

/** -1, 0 or 1, comparing "1.2.3"-style versions. */
export function compareVersions(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * Notes for the "What's new" card: just the newest release up to `current`,
 * and only if it's newer than the version this browser last saw. Older
 * releases you missed aren't piled on; the latest one is what matters.
 */
export function latestNotes(current, seen, log = CHANGELOG) {
  if (seen && compareVersions(current, seen) <= 0) return [];
  const latest = log
    .filter((c) => compareVersions(c.version, current) <= 0)
    .sort((a, b) => compareVersions(b.version, a.version))[0];
  if (!latest || (seen && compareVersions(latest.version, seen) <= 0)) return [];
  return latest.notes;
}
