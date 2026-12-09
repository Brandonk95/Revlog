import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon, { kindIcon } from '../components/Icon.jsx';
import MachinePhoto from '../components/MachinePhoto.jsx';
import NumInput from '../components/NumInput.jsx';
import { chipsFor, defaultInterval, MACHINE_KINDS } from '../lib/defaults.js';
import { usePhotoCrop } from '../components/PhotoCropper.jsx';
import { fmtReading, parseNum, todayISO, UNITS } from '../lib/format.js';
import { defaultUnitFor, markSetupDone, NAME_EXAMPLES } from '../lib/setup.js';
import { useAuth, useData } from '../lib/store.jsx';

// welcome -> kind -> name -> meter -> photo -> services -> done
const STEPS = ['welcome', 'kind', 'name', 'meter', 'photo', 'services', 'done'];
const PROGRESS_STEPS = STEPS.slice(1, -1);

const UNIT_TILES = [
  { u: 'mi', label: 'Miles', hint: 'Odometer in miles' },
  { u: 'km', label: 'Kilometers', hint: 'Odometer in km' },
  { u: 'hrs', label: 'Engine hours', hint: 'Hour meter' },
];

export default function Setup() {
  const { user } = useAuth();
  const { saveMachine, saveSchedule, loadSample } = useData();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1); // 1 = forward, -1 = back (for the slide direction)
  const [m, setM] = useState({ kind: '', name: '', engine: '', meter_unit: 'mi', current_reading: '' });
  const [unitTouched, setUnitTouched] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [picked, setPicked] = useState({}); // { [unit]: string[] }
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null); // { id, services }

  const name = STEPS[step];
  const firstName = (user?.name || '').split(' ')[0];
  const jobs = chipsFor(m.meter_unit);
  const chosen = picked[m.meter_unit] ?? jobs.slice(0, 3);

  const go = (to) => {
    setError('');
    setDir(to > step ? 1 : -1);
    setStep(to);
    window.scrollTo({ top: 0 });
  };
  const next = () => go(step + 1);
  const back = () => go(step - 1);

  function finishLater() {
    markSetupDone(user.id);
    navigate('/', { replace: true });
  }

  function pickKind(kind) {
    setM((prev) => ({ ...prev, kind, meter_unit: unitTouched ? prev.meter_unit : defaultUnitFor(kind) }));
    setTimeout(() => go(2), 380); // let the tile's pop play first
  }

  function validate() {
    if (name === 'name' && !m.name.trim()) return 'Give it a name. Anything works, even a nickname.';
    if (name === 'meter' && parseNum(m.current_reading) == null) return `What does the ${UNITS[m.meter_unit].meter.toLowerCase()} say right now?`;
    return '';
  }

  async function submitStep(e) {
    e?.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);
    if (name === 'services') return save();
    next();
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    const reading = parseNum(m.current_reading);
    const id = await saveMachine({
      name: m.name.trim(),
      kind: m.kind || 'Other',
      engine: m.engine.trim(),
      trim: '',
      meter_unit: m.meter_unit,
      current_reading: reading,
      photoFile: photo || undefined,
    });
    if (!id) {
      setSaving(false);
      return setError('Couldn’t save that. Check your connection and try again.');
    }
    // Counting starts today: each tracked job is "last done" at the current reading.
    for (const task of chosen) {
      await saveSchedule({ machine: id, task, ...defaultInterval(task, m.meter_unit), last_done_reading: reading, last_done_date: todayISO() });
    }
    markSetupDone(user.id);
    setSaved({ id, services: chosen });
    setSaving(false);
    go(STEPS.indexOf('done'));
  }

  function addAnother() {
    setM({ kind: '', name: '', engine: '', meter_unit: 'mi', current_reading: '' });
    setPhoto(null);
    setPicked({});
    setUnitTouched(false);
    setSaved(null);
    go(1);
  }

  const progressIndex = PROGRESS_STEPS.indexOf(name);

  return (
    <div className="setup">
      <div className="setup-bg" aria-hidden="true">
        <span className="glow g1" />
        <span className="glow g2" />
        <span className="grid" />
      </div>

      <header className="setup-top">
        <span className="setup-logo">
          <Icon name="logo" size={22} stroke="var(--accent)" />
          Glovebox
        </span>
        {progressIndex >= 0 && (
          <ol className="setup-progress" aria-label={`Step ${progressIndex + 1} of ${PROGRESS_STEPS.length}`}>
            {PROGRESS_STEPS.map((s, i) => (
              <li key={s} className={i < progressIndex ? 'done' : i === progressIndex ? 'current' : ''}>
                <span />
              </li>
            ))}
          </ol>
        )}
        {name !== 'done' && (
          <button type="button" className="link-btn setup-skip" onClick={finishLater}>
            Skip setup
          </button>
        )}
      </header>

      <main className="setup-stage">
        <form key={step} onSubmit={submitStep} className={`setup-step ${dir > 0 ? 'fwd' : 'back'}`} noValidate>
          {name === 'welcome' && (
            <Welcome
              firstName={firstName}
              onStart={next}
              onSample={async () => {
                markSetupDone(user.id);
                await loadSample();
                navigate('/', { replace: true });
              }}
            />
          )}

          {name === 'kind' && (
            <>
              <StepHead kicker="Step 1" title="What are we keeping alive?" sub="Pick the closest match. You can change it later." />
              <div className="kind-grid">
                {MACHINE_KINDS.map((k, i) => (
                  <button
                    key={k}
                    type="button"
                    className={`kind-tile${m.kind === k ? ' picked' : ''}`}
                    style={{ '--i': i }}
                    aria-pressed={m.kind === k}
                    onClick={() => pickKind(k)}
                  >
                    <span className="kind-ico">
                      <Icon name={kindIcon(k)} size={26} stroke="currentColor" />
                    </span>
                    <b>{k}</b>
                    <small>{defaultUnitFor(k) === 'hrs' ? 'engine hours' : 'miles'}</small>
                  </button>
                ))}
              </div>
            </>
          )}

          {name === 'name' && (
            <>
              <StepHead kicker="Step 2" title="What do you call it?" sub="Year, make and model works great. So does “The Beast”." />
              <PreviewCard m={m} photo={photo} />
              <label className="field">
                <span>Name</span>
                <input
                  autoFocus
                  value={m.name}
                  onChange={(e) => setM({ ...m, name: e.target.value })}
                  placeholder={`e.g. ${NAME_EXAMPLES[m.kind] || NAME_EXAMPLES.Other}`}
                />
              </label>
              <label className="field">
                <span>Engine (optional)</span>
                <input value={m.engine} onChange={(e) => setM({ ...m, engine: e.target.value })} placeholder="e.g. 3.5L V6 · gas" />
              </label>
            </>
          )}

          {name === 'meter' && (
            <>
              <StepHead kicker="Step 3" title="How does it keep score?" sub="Intervals count in whatever this machine uses." />
              <div className="unit-tiles" role="group" aria-label="Meter unit">
                {UNIT_TILES.map((t, i) => (
                  <button
                    key={t.u}
                    type="button"
                    style={{ '--i': i }}
                    aria-pressed={m.meter_unit === t.u}
                    onClick={() => {
                      setUnitTouched(true);
                      setM({ ...m, meter_unit: t.u, current_reading: '' });
                    }}
                  >
                    <b>{t.label}</b>
                    <small>{t.hint}</small>
                  </button>
                ))}
              </div>
              <Odometer text={m.current_reading} unit={m.meter_unit} />
              <label className="field">
                <span>Current {UNITS[m.meter_unit].meter.toLowerCase()} reading ({m.meter_unit})</span>
                <NumInput
                  autoFocus
                  className="num big"
                  inputMode="decimal"
                  decimals={UNITS[m.meter_unit].decimals}
                  value={m.current_reading}
                  onChange={(v) => setM({ ...m, current_reading: v })}
                  placeholder="0"
                />
              </label>
            </>
          )}

          {name === 'photo' && (
            <>
              <StepHead kicker="Step 4" title="Show it off" sub="Optional. A photo makes it easy to spot in your garage. Only you can see it." />
              <PhotoDrop m={m} photo={photo} setPhoto={setPhoto} setError={setError} />
            </>
          )}

          {name === 'services' && (
            <>
              <StepHead
                kicker="Step 5"
                title="What should Glovebox watch?"
                sub="Each one is “every X or Y months, whichever comes first”. Counting starts today, and you can fine-tune intervals later."
              />
              <div className="svc-list">
                {jobs.map((job, i) => {
                  const on = chosen.includes(job);
                  const iv = defaultInterval(job, m.meter_unit);
                  return (
                    <button
                      key={job}
                      type="button"
                      className={`svc${on ? ' on' : ''}`}
                      style={{ '--i': i }}
                      aria-pressed={on}
                      onClick={() =>
                        setPicked({ ...picked, [m.meter_unit]: on ? chosen.filter((j) => j !== job) : [...chosen, job] })
                      }
                    >
                      <span className="svc-check">
                        <Icon name="check" size={14} width={3} />
                      </span>
                      <b>{job}</b>
                      <span className="num svc-iv">
                        {fmtReading(iv.interval_units, m.meter_unit)} {m.meter_unit} · {iv.interval_months} mo
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="setup-note">
                {chosen.length ? `Tracking ${chosen.length} ${chosen.length === 1 ? 'job' : 'jobs'}.` : 'Nothing picked. That’s fine, a schedule starts the first time you log a service.'}
              </p>
            </>
          )}

          {name === 'done' && saved && (
            <Done
              m={m}
              photo={photo}
              services={saved.services}
              onOpen={() => navigate('/', { replace: true })}
              onLog={() => navigate(`/log/new?machine=${saved.id}`, { replace: true })}
              onAnother={addAnother}
            />
          )}

          {error && (
            <div className="form-error setup-error" role="alert">
              {error}
            </div>
          )}

          {progressIndex >= 0 && (
            <div className="setup-nav">
              <button type="button" className="btn ghost" onClick={back}>
                <Icon name="back" size={16} />
                Back
              </button>
              {name !== 'kind' && (
                <button type="submit" className="btn primary setup-next" disabled={saving}>
                  {name === 'services' ? (saving ? 'Revving up…' : 'Finish setup') : name === 'photo' && !photo ? 'Skip for now' : 'Continue'}
                  {!saving && <Icon name="back" size={16} width={2.5} style={{ transform: 'rotate(180deg)' }} />}
                </button>
              )}
            </div>
          )}
        </form>
      </main>
    </div>
  );
}

function StepHead({ kicker, title, sub }) {
  return (
    <div className="step-head">
      <span className="kicker">{kicker}</span>
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>
  );
}

function Welcome({ firstName, onStart, onSample }) {
  const [loading, setLoading] = useState(false);
  return (
    <div className="welcome">
      <Gauge />
      <h1 className="welcome-title">
        {firstName ? (
          <>
            Hey {firstName}.<br />
          </>
        ) : null}
        Let’s get your garage running.
      </h1>
      <p className="welcome-sub">
        Five quick steps to add your first machine. Trucks, bikes, boats, mowers, chainsaws: if it has an engine, Glovebox
        keeps track of what it needs and when.
      </p>
      <div className="welcome-actions">
        <button type="button" className="btn primary big" autoFocus onClick={onStart}>
          Let’s go
          <Icon name="back" size={18} width={2.5} style={{ transform: 'rotate(180deg)' }} />
        </button>
        <button
          type="button"
          className="link-btn"
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            await onSample();
          }}
        >
          {loading ? 'Loading the sample garage…' : 'Just looking? Explore a sample garage'}
        </button>
      </div>
    </div>
  );
}

/** Tachometer that revs on load, then idles with a little needle shake. */
function Gauge() {
  const cx = 100;
  const cy = 108;
  const r = 78;
  const pt = (deg, rad = r) => {
    const a = (deg * Math.PI) / 180;
    return [cx + rad * Math.sin(a), cy - rad * Math.cos(a)];
  };
  const arc = (from, to, rad = r) => {
    const [x1, y1] = pt(from, rad);
    const [x2, y2] = pt(to, rad);
    return `M ${x1} ${y1} A ${rad} ${rad} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
  };
  const ticks = Array.from({ length: 9 }, (_, i) => -120 + i * 30);
  return (
    <svg className="gauge" viewBox="0 0 200 150" role="img" aria-label="Glovebox tachometer revving">
      <defs>
        <radialGradient id="gauge-glow" cx="50%" cy="72%" r="55%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="gauge-glow" cx={cx} cy={cy} r="90" fill="url(#gauge-glow)" />
      <path className="gauge-track" d={arc(-120, 120)} />
      <path className="gauge-arc" d={arc(-120, 60)} pathLength="100" />
      <path className="gauge-red" d={arc(60, 120)} pathLength="100" />
      {ticks.map((t, i) => {
        const [x1, y1] = pt(t, r - 10);
        const [x2, y2] = pt(t, r - 20);
        const [tx, ty] = pt(t, r - 32);
        return (
          <g key={t} className="gauge-tick" style={{ '--i': i }}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} />
            <text x={tx} y={ty + 4}>
              {i}
            </text>
          </g>
        );
      })}
      <g className="gauge-needle">
        <line x1={cx} y1={cy + 10} x2={cx} y2={cy - r + 14} />
      </g>
      <circle className="gauge-hub" cx={cx} cy={cy} r="7" />
      <text className="gauge-label" x={cx} y={cy + 40}>
        ×1000 r/min
      </text>
    </svg>
  );
}

/** Live preview of the machine card while you type its name. */
function PreviewCard({ m, photo }) {
  return (
    <div className="preview-card" aria-hidden="true">
      <div className="pc-photo">
        <MachinePhoto machine={m} photo={photo} thumb="800x400" iconSize={30} />
      </div>
      <div className="pc-text">
        <span className="kind">{m.kind || 'Machine'}</span>
        <span className="pc-name">
          {m.name || <span className="faint">{NAME_EXAMPLES[m.kind] || 'Your machine'}</span>}
          <span className="caret" />
        </span>
        <span className="pc-engine">{m.engine || ' '}</span>
      </div>
    </div>
  );
}

/** Mechanical odometer: each digit is a drum that rolls to its value. */
function Odometer({ text, unit }) {
  const shown = text || '0';
  const chars = shown.split('');
  const minDigits = unit === 'hrs' ? 4 : 6;
  const digitCount = chars.filter((c) => /\d/.test(c)).length;
  const pad = Math.max(0, minDigits - digitCount);
  return (
    <div className="odo" aria-hidden="true">
      {Array.from({ length: pad }, (_, i) => (
        <span key={`p${i}`} className="odo-digit dim">
          <span className="odo-strip" style={{ '--d': 0 }}>
            {DIGITS}
          </span>
        </span>
      ))}
      {chars.map((c, i) => {
        const key = chars.length - i; // keyed from the right so existing drums roll instead of remounting
        return /\d/.test(c) ? (
          <span key={key} className={`odo-digit${unit === 'hrs' && i > shown.indexOf('.') && shown.includes('.') ? ' tenth' : ''}`}>
            <span className="odo-strip" style={{ '--d': Number(c) }}>
              {DIGITS}
            </span>
          </span>
        ) : (
          <span key={key} className="odo-sep">
            {c}
          </span>
        );
      })}
      <span className="odo-unit">{unit}</span>
    </div>
  );
}
const DIGITS = '0123456789'.split('').map((d) => <span key={d}>{d}</span>);

function PhotoDrop({ m, photo, setPhoto, setError }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const crop = usePhotoCrop({ photo, setPhoto, setError });
  const take = crop.take;
  return (
    <>
      <button
        type="button"
        className={`photo-drop${over ? ' over' : ''}${photo ? ' has' : ''}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files?.[0]);
        }}
      >
        {photo ? (
          <span className="photo-pop" key={photo.name + photo.size}>
            <MachinePhoto machine={m} photo={photo} thumb="800x400" />
            <span className="shine" />
          </span>
        ) : (
          <span className="photo-empty">
            <span className="cam">
              <Icon name="plus" size={28} width={2.5} stroke="var(--accent)" />
            </span>
            <b>Tap to add a photo</b>
            <small>or drag one here · JPG, PNG, WebP, HEIC</small>
          </span>
        )}
      </button>
      {photo && (
        <div className="actions" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn small" onClick={() => input.current?.click()}>
            Change photo
          </button>
          <button type="button" className="btn small" onClick={crop.adjust}>
            Adjust
          </button>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => {
              setPhoto(null);
              crop.clearSource();
            }}
          >
            Remove
          </button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {crop.cropper}
    </>
  );
}

const CONFETTI_COLORS = ['var(--accent)', '#FFD27A', '#3DD68C', '#4EA8FF', '#FF9F6B', '#E7E9EC'];

function Done({ m, photo, services, onOpen, onLog, onAnother }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        x: Math.round(Math.random() * 100),
        drift: Math.round((Math.random() - 0.5) * 160),
        delay: Math.round(Math.random() * 500),
        dur: 1600 + Math.round(Math.random() * 1400),
        rot: Math.round(Math.random() * 720 - 360),
        w: 6 + Math.round(Math.random() * 6),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        round: i % 4 === 0,
      })),
    [],
  );
  const openRef = useRef(null);
  useEffect(() => openRef.current?.focus(), []);
  return (
    <div className="setup-done">
      <div className="confetti" aria-hidden="true">
        {pieces.map((p, i) => (
          <i
            key={i}
            style={{
              left: `${p.x}%`,
              width: p.w,
              height: p.round ? p.w : p.w * 0.45,
              borderRadius: p.round ? '50%' : 2,
              background: p.color,
              '--drift': `${p.drift}px`,
              '--rot': `${p.rot}deg`,
              animationDelay: `${p.delay}ms`,
              animationDuration: `${p.dur}ms`,
            }}
          />
        ))}
      </div>
      <svg className="done-check" viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="34" pathLength="100" />
        <path d="M25 41l10 10 20-22" pathLength="100" />
      </svg>
      <h1 className="done-title">{m.name.trim()} is in the garage.</h1>
      <p className="welcome-sub">
        {services.length
          ? 'Glovebox is counting from today. When something comes due, it shows up on your garage.'
          : 'Log a service and Glovebox starts a schedule for it automatically.'}
      </p>

      <div className="done-card">
        <PreviewCard m={m} photo={photo} />
        {services.length > 0 && (
          <ul className="done-svcs">
            {services.map((s, i) => {
              const iv = defaultInterval(s, m.meter_unit);
              return (
                <li key={s} style={{ '--i': i }}>
                  <Icon name="check" size={14} width={3} stroke="var(--accent)" />
                  <span>{s}</span>
                  <span className="num faint">
                    every {fmtReading(iv.interval_units, m.meter_unit)} {m.meter_unit} or {iv.interval_months} mo
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="welcome-actions">
        <button ref={openRef} type="button" className="btn primary big" onClick={onOpen}>
          Open my garage
        </button>
        <div className="actions" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn" onClick={onLog}>
            Log a first entry
          </button>
          <button type="button" className="btn" onClick={onAnother}>
            Add another machine
          </button>
        </div>
      </div>
    </div>
  );
}
