import { useState } from 'react';
import { todayISO } from '../lib/format.js';
import { useData } from '../lib/store.jsx';
import Icon from './Icon.jsx';
import { toast } from './Toaster.jsx';

/**
 * One tap: "I did this job today at the current reading."
 * Logs a Service entry for the job (so it's in the history, and editable there),
 * which resets the schedule. Undo deletes that entry and puts the schedule back.
 */
export default function DoneButton({ schedule, machine, compact }) {
  const { addEntry, deleteEntry, saveSchedule } = useData();
  const [state, setState] = useState('idle'); // idle | busy | done

  if (machine.retired) return null; // nothing is due on a sold or archived machine

  async function run(e) {
    e.preventDefault();
    e.stopPropagation();
    if (state !== 'idle') return;
    setState('busy');
    const before = { last_done_reading: schedule.last_done_reading, last_done_date: schedule.last_done_date };
    const entryId = await addEntry({
      machine: machine.id,
      type: 'Service',
      date: todayISO(),
      reading: machine.current_reading,
      cost: 0,
      items: [schedule.task],
      notes: 'Marked done from the schedule.',
      receipts: [],
    });
    if (!entryId) return setState('idle'); // error toast already shown
    setState('done');
    setTimeout(() => setState('idle'), 1800);
    toast(`${schedule.task} done on ${machine.name}`, {
      label: 'Undo',
      run: async () => {
        await deleteEntry(entryId);
        await saveSchedule({ id: schedule.id, ...before });
        toast(`${schedule.task} put back`);
      },
    });
  }

  return (
    <button
      type="button"
      className={`done-btn ${state}${compact ? ' compact' : ''}`}
      onClick={run}
      disabled={state === 'busy'}
      aria-label={`Mark ${schedule.task} done today on ${machine.name}`}
      title="Done today at the current reading"
    >
      <span className="done-ico">
        <Icon name="check" size={14} width={3} />
      </span>
      {!compact && <span>{state === 'done' ? 'Done!' : 'Done'}</span>}
    </button>
  );
}
