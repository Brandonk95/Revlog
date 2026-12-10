import { describe, expect, it } from 'vitest';
import { latestNotes } from './changelog.js';

const log = [
  { version: '0.6.0', notes: ['six'] },
  { version: '0.5.3', notes: ['five-three'] },
  { version: '0.5.2', notes: ['five-two'] },
];

describe('latestNotes', () => {
  it('shows only the newest release, not everything you missed', () => {
    expect(latestNotes('0.6.0', '0.4.0', log)).toEqual(['six']);
  });
  it('shows nothing once the current version was seen', () => {
    expect(latestNotes('0.6.0', '0.6.0', log)).toEqual([]);
  });
  it('ignores releases newer than the running build', () => {
    expect(latestNotes('0.5.3', '0.5.0', log)).toEqual(['five-three']);
  });
  it('shows nothing when the newest note is older than what was seen (patch with no entry)', () => {
    expect(latestNotes('0.6.1', '0.6.0', log)).toEqual([]);
  });
  it('first visit on an old account gets the latest notes', () => {
    expect(latestNotes('0.6.0', null, log)).toEqual(['six']);
  });
});
