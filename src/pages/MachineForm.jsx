import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { confirmDelete } from '../components/ui.jsx';
import { MACHINE_KINDS } from '../lib/defaults.js';
import MachinePhoto from '../components/MachinePhoto.jsx';
import { usePhotoCrop } from '../components/PhotoCropper.jsx';
import NumInput from '../components/NumInput.jsx';
import { fmtReading, parseNum, UNITS } from '../lib/format.js';
import { useData, useMachine } from '../lib/store.jsx';
import NotFound from './NotFound.jsx';

export default function MachineForm() {
  const { id } = useParams();
  const existing = useMachine(id);
  const { saveMachine, deleteMachine } = useData();
  const navigate = useNavigate();
  const [f, setF] = useState(
    existing
      ? { ...existing, current_reading: fmtReading(existing.current_reading, existing.meter_unit) }
      : { name: '', kind: 'Truck', engine: '', trim: '', meter_unit: 'mi', current_reading: '' },
  );
  // photo: the saved photo ({ name, rec }), a newly picked File, or null for none
  const [photo, setPhoto] = useState(existing?.photo || null);
  const fileInput = useRef(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const crop = usePhotoCrop({ photo, setPhoto, setError });

  if (id && !existing) return <NotFound what="machine" />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    crop.take(file);
  }

  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    if (!f.name.trim()) return setError('Give it a name, e.g. “2019 Toyota Tacoma”.');
    const reading = parseNum(f.current_reading);
    if (reading == null) return setError('Enter the current reading.');
    setSaving(true);
    const newId = await saveMachine({
      ...f,
      name: f.name.trim(),
      current_reading: reading,
      photoFile: photo instanceof File ? photo : undefined,
      removePhoto: !!existing?.photo && !photo,
    });
    setSaving(false);
    if (newId) navigate(`/machines/${newId}`);
  }

  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <header className="page-head">
        <div className="titles">
          <nav aria-label="Breadcrumb" className="crumbs">
            <Link to="/">Garage</Link>
            <span aria-hidden="true">/</span>
            <span>{existing ? existing.name : 'New machine'}</span>
          </nav>
          <h1>{existing ? 'Edit machine' : 'Add a machine'}</h1>
          <p>Anything with an engine. Pick the meter it uses: miles, km or engine hours.</p>
        </div>
      </header>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="photo-field">
          <MachinePhoto machine={f} photo={photo} thumb="800x400" iconSize={36} className="preview" />
          <div className="photo-actions">
            <span className="section-label">Photo (optional)</span>
            <div className="actions">
              <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
                {photo ? 'Change photo' : 'Add photo'}
              </button>
              {photo && (
                <button type="button" className="btn" onClick={crop.adjust}>
                  Adjust
                </button>
              )}
              {photo && (
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    setPhoto(null);
                    crop.clearSource();
                  }}
                >
                  Remove
                </button>
              )}
            </div>
            <small className="faint">Only you can see it. JPG, PNG, WebP or HEIC.</small>
          </div>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={pickPhoto} />
          {crop.cropper}
        </div>
        <label className="field">
          <span>Name</span>
          <input autoFocus value={f.name} onChange={set('name')} placeholder="e.g. 2019 Toyota Tacoma" />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Kind</span>
            <select value={f.kind} onChange={set('kind')}>
              {MACHINE_KINDS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Trim / model (optional)</span>
            <input value={f.trim || ''} onChange={set('trim')} placeholder="e.g. TRD Off-Road" />
          </label>
        </div>
        <label className="field">
          <span>Engine</span>
          <input value={f.engine} onChange={set('engine')} placeholder="e.g. 3.5L V6 · gas" />
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="section-label">Meter</span>
          <div role="group" aria-label="Meter unit" className="segmented" style={{ '--n': 3 }}>
            {Object.entries({ mi: 'Miles', km: 'Kilometers', hrs: 'Engine hours' }).map(([u, label]) => (
              <button key={u} type="button" aria-pressed={f.meter_unit === u} onClick={() => setF({ ...f, meter_unit: u })}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>
            Current {UNITS[f.meter_unit].meter.toLowerCase()} reading ({f.meter_unit})
          </span>
          <NumInput
            className="num big"
            decimals={UNITS[f.meter_unit].decimals}
            value={f.current_reading}
            onChange={(v) => setF({ ...f, current_reading: v })}
            placeholder="0"
          />
        </label>

        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <div className="actions" style={{ justifyContent: 'space-between' }}>
          {existing ? (
            <button
              type="button"
              className="btn danger"
              onClick={async () => {
                if (confirmDelete(`${existing.name} and all its entries, parts and receipts`)) {
                  if (await deleteMachine(existing.id)) navigate('/');
                }
              }}
            >
              Delete machine
            </button>
          ) : (
            <span />
          )}
          <div className="actions">
            <button type="button" className="btn" onClick={() => navigate(-1)}>
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={saving}>
              {saving ? 'Saving…' : existing ? 'Save changes' : 'Add machine'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
