// The guided setup (/welcome) runs once for brand-new accounts with an empty garage.
// "Done" is remembered per user in this browser; it's also reachable from the
// empty garage at any time.

const key = (userId) => `revlog.setupDone.${userId}`; // pre-rename key, kept on purpose
const DAY = 24 * 60 * 60 * 1000;

export function markSetupDone(userId) {
  localStorage.setItem(key(userId), '1');
}

export function needsSetup(user, machines) {
  if (!user || machines.length) return false;
  if (localStorage.getItem(key(user.id))) return false;
  return Date.now() - new Date(user.created).getTime() < DAY;
}

// Hour-meter machines; everything else defaults to miles.
const HOUR_KINDS = ['Boat', 'Riding mower', 'Push mower', 'Snowblower', 'Golf cart', 'Generator', 'Chainsaw'];
export const defaultUnitFor = (kind) => (HOUR_KINDS.includes(kind) ? 'hrs' : 'mi');

export const NAME_EXAMPLES = {
  Truck: '2019 Toyota Tacoma',
  Car: '2016 Honda Civic',
  Motorcycle: '2021 Triumph Bonneville',
  'Dirt bike': '2008 Yamaha WR250R',
  'ATV / UTV': '2020 Polaris Ranger',
  Boat: '2015 Yamaha 242X',
  'Riding mower': 'John Deere X350',
  'Push mower': 'Honda HRX217',
  Snowblower: 'Ariens Deluxe 28',
  'Golf cart': '2018 Club Car Onward',
  Generator: 'Honda EU2200i',
  Chainsaw: 'Stihl MS 271',
  Other: 'My machine',
};
