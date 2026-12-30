import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../lib/api';
import { departureDate, departureDateInput, departureTime } from '../lib/departureTime';
import { types, type OrganizationOption } from '../lib/operations';
import { Pencil } from 'lucide-react';
import './departureSchedules.css';

type Schedule = {
  id: string;
  hajj_year: number;
  hajj_type: string;
  kloter_code: string;
  company_id: string | null;
  departure_at: string;
  published: boolean;
  version: number;
};

type ScheduleForm = {
  hajj_year: string;
  hajj_type: string;
  kloter_code: string;
  company_id: string;
  date: string;
  time: string;
  published: boolean;
};

type Editor = { initial: ScheduleForm; schedule?: Schedule };

const validYear = (value: string) => /^(20\d{2}|21\d{2}|2200)$/.test(value);
const columns = ['Kloter', 'Jenis layanan', 'Travel / Penyelenggara', 'Tanggal keberangkatan', 'Jam (WIB)', 'Status publikasi', 'Aksi'];

function ScheduleCell({ column, children }: { column: number; children: ReactNode }) {
  return <td role="cell"><span className="departure-mobile-label" aria-hidden="true">{columns[column]}</span>{children}</td>;
}

export default function DepartureSchedules({ organizations, initialYear }: { organizations: OrganizationOption[]; initialYear: string }) {
  const [year, setYear] = useState(initialYear);
  const [search, setSearch] = useState('');
  const [service, setService] = useState('');
  const [publication, setPublication] = useState('');
  const [rows, setRows] = useState<Schedule[]>([]);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!validYear(year)) return;
    let current = true;
    api<{ schedules: Schedule[] }>('/data/schedules?year=' + year)
      .then(data => { if (current) setRows(data.schedules); })
      .catch(error => { if (current) setError(error.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [year, revision]);

  function changeYear(value: string) {
    setYear(value);
    setRows([]);
    setError('');
    setLoading(validYear(value));
  }

  const rowsShown = rows.filter(row =>
    row.hajj_year === Number(year)
    && row.kloter_code.toLowerCase().includes(search.trim().toLowerCase())
    && (!service || row.hajj_type === service)
    && (!publication || row.published === (publication === 'published'))
  );

  function openEditor(schedule?: Schedule) {
    setMessage('');
    setEditor({
      schedule,
      initial: {
        hajj_year: schedule ? String(schedule.hajj_year) : validYear(year) ? year : initialYear,
        hajj_type: schedule?.hajj_type ?? 'REGULER',
        kloter_code: schedule?.kloter_code ?? '',
        company_id: schedule?.company_id ?? '',
        date: schedule ? departureDateInput(schedule.departure_at) : '',
        time: schedule ? departureTime(schedule.departure_at) : '',
        published: schedule?.published ?? false
      }
    });
  }

  function saved(schedule: Schedule) {
    changeYear(String(schedule.hajj_year));
    setRevision(value => value + 1);
    setEditor(null);
    setMessage(schedule.published
      ? 'Jadwal tersimpan dengan status Dipublikasikan.'
      : 'Jadwal tersimpan dengan status Belum dipublikasikan.');
  }

  return <section className="dash-panel departure-schedules" aria-labelledby="departure-heading">
    <header className="departure-header">
      <div>
        <h2 id="departure-heading">Jadwal Keberangkatan</h2>
        <p>Kelola jadwal keberangkatan per kloter. Jadwal yang dipublikasikan dapat dilihat jemaah melalui pencarian nomor porsi.</p>
      </div>
      <button className="btn primary" type="button" onClick={() => openEditor()}>Tambah Jadwal</button>
    </header>

    <div className="departure-filters">
      <label>Cari kloter<input type="search" placeholder="Contoh BTH-04" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <label>Jenis layanan<select value={service} onChange={event => setService(event.target.value)}>
        <option value="">Semua layanan</option>
        {Object.entries(types).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Status publikasi<select value={publication} onChange={event => setPublication(event.target.value)}>
        <option value="">Semua status</option>
        <option value="published">Dipublikasikan</option>
        <option value="draft">Belum dipublikasikan</option>
      </select></label>
      <label>Tahun haji<input type="number" inputMode="numeric" min="2000" max="2200" value={year} onChange={event => changeYear(event.target.value)} /></label>
    </div>

    {message && <p className="departure-feedback" role="status">{message}</p>}
    {error && <div className="departure-feedback" role="alert">{error} <button type="button" className="btn light" onClick={() => {
      changeYear(year);
      setRevision(value => value + 1);
    }}>Coba lagi</button></div>}
    {!validYear(year) ? <p role="status">Masukkan tahun haji antara 2000 dan 2200.</p>
      : loading ? <p className="departure-feedback" role="status">Memuat jadwal keberangkatan…</p>
      : !error && !rowsShown.length ? <p className="departure-feedback" role="status">
        {rows.length ? 'Tidak ada jadwal yang cocok dengan filter.' : 'Belum ada jadwal keberangkatan pada tahun ini.'}
      </p>
      : !error && <div className="departure-table">
        <table role="table" aria-label="Jadwal keberangkatan">
          <thead role="rowgroup"><tr role="row">{columns.map(label => <th key={label} scope="col" role="columnheader">{label}</th>)}</tr></thead>
          <tbody role="rowgroup">{rowsShown.map(row => <tr key={row.id} role="row">
            <ScheduleCell column={0}><strong>{row.kloter_code}</strong></ScheduleCell>
            <ScheduleCell column={1}>{types[row.hajj_type] ?? row.hajj_type}</ScheduleCell>
            <ScheduleCell column={2}>{organizations.find(org => org.id === row.company_id)?.name ?? (row.hajj_type === 'REGULER' ? 'Kanwil' : '—')}</ScheduleCell>
            <ScheduleCell column={3}>{departureDate(row.departure_at)}</ScheduleCell>
            <ScheduleCell column={4}>{departureTime(row.departure_at)}</ScheduleCell>
            <ScheduleCell column={5}><span className={'departure-status ' + (row.published ? 'is-published' : '')}>
              {row.published ? 'Dipublikasikan' : 'Belum dipublikasikan'}
            </span></ScheduleCell>
            <ScheduleCell column={6}><button className="btn light departure-edit icon-btn" type="button" aria-label={'Edit jadwal ' + row.kloter_code} title={'Edit jadwal ' + row.kloter_code} onClick={() => openEditor(row)}><Pencil size={15} aria-hidden="true"/></button></ScheduleCell>
          </tr>)}</tbody>
        </table>
      </div>}
    {editor && <ScheduleEditor editor={editor} organizations={organizations} onClose={() => setEditor(null)} onSaved={saved} />}
  </section>;
}

function ScheduleEditor({ editor, organizations, onClose, onSaved }: {
  editor: Editor;
  organizations: OrganizationOption[];
  onClose: () => void;
  onSaved: (schedule: Schedule) => void;
}) {
  const [form, setForm] = useState(editor.initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [kloters, setKloters] = useState<string[]>([]);
  const [kloterHint, setKloterHint] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const saving = useRef(false);
  const dirty = JSON.stringify(editor.initial) !== JSON.stringify(form);
  const isRegular = form.hajj_type === 'REGULER';

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);

  useEffect(() => {
    if (!dirty && !busy) return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [dirty, busy]);

  useEffect(() => {
    setKloters([]);
    setKloterHint('');
    if (editor.schedule || !validYear(form.hajj_year) || (!isRegular && !form.company_id)) return;
    let current = true;
    const query = new URLSearchParams({ year: form.hajj_year, type: form.hajj_type, company_id: form.company_id });
    setKloterHint('Memuat pilihan kloter…');
    api<{ kloters: string[] }>('/data/schedules/kloters?' + query)
      .then(data => {
        if (current) {
          setKloters(data.kloters);
          setKloterHint(data.kloters.length ? '' : 'Belum ada kloter untuk lingkup ini.');
        }
      })
      .catch(() => { if (current) setKloterHint('Daftar kloter belum dapat dimuat.'); });
    return () => { current = false; };
  }, [editor.schedule, form.hajj_year, form.hajj_type, form.company_id, isRegular]);

  function close() {
    if (!saving.current && (!dirty || window.confirm('Batalkan perubahan yang belum disimpan?'))) onClose();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const savedTime = form.date === editor.initial.date && form.time === editor.initial.time
        ? editor.schedule?.departure_at : undefined;
      const { schedule } = await api<{ schedule: Schedule }>('/data/schedules', {
        method: 'POST',
        body: {
          id: editor.schedule?.id,
          version: editor.schedule?.version,
          hajj_year: Number(form.hajj_year),
          hajj_type: form.hajj_type,
          company_id: isRegular ? null : form.company_id,
          kloter_code: form.kloter_code.trim(),
          departure_at: savedTime ?? (form.date + 'T' + form.time + ':00+07:00'),
          published: form.published
        }
      });
      if (!schedule?.id || typeof schedule.published !== 'boolean') throw Error('Status penyimpanan belum dapat dikonfirmasi. Periksa daftar jadwal sebelum mencoba lagi.');
      onSaved(schedule);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <dialog className="departure-dialog" ref={dialog} aria-labelledby="departure-editor-heading" onCancel={event => {
    event.preventDefault();
    close();
  }}>
    <form onSubmit={save}>
      <h3 id="departure-editor-heading">{editor.schedule ? 'Edit jadwal' : 'Tambah jadwal'}</h3>
      {error && <p className="form-error" role="alert">{error}</p>}
      <fieldset disabled={busy}>
        <div className="departure-fields">
          <label>Tahun haji<input required type="number" min="2000" max="2200" disabled={!!editor.schedule} value={form.hajj_year} onChange={event => setForm({ ...form, hajj_year: event.target.value, kloter_code: '' })} /></label>
          <label>Jenis layanan<select disabled={!!editor.schedule} value={form.hajj_type} onChange={event => setForm({ ...form, hajj_type: event.target.value, company_id: '', kloter_code: '' })}>
            {Object.entries(types).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          {!isRegular && <label className="departure-wide">Travel / Penyelenggara<select required disabled={!!editor.schedule} value={form.company_id} onChange={event => setForm({ ...form, company_id: event.target.value, kloter_code: '' })}>
            <option value="">Pilih penyelenggara</option>
            {organizations.filter(org => org.organization_type === (form.hajj_type === 'UMRAH' ? 'PPIU' : 'PIHK'))
              .map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
          </select></label>}
          <div className="departure-wide">
            <label htmlFor="departure-kloter">Kloter</label>
            <input id="departure-kloter" required maxLength={30} disabled={!!editor.schedule} list="departure-kloter-options" aria-describedby={editor.schedule ? undefined : 'departure-kloter-hint'} value={form.kloter_code}
              onChange={event => setForm({ ...form, kloter_code: event.target.value.toUpperCase() })} />
            <datalist id="departure-kloter-options">{kloters.map(code => <option key={code} value={code} />)}</datalist>
            {!editor.schedule && <small id="departure-kloter-hint">
              {kloterHint && kloterHint + ' '}{isRegular ? 'Pilih kloter yang tersedia atau masukkan kode lengkap, seperti BTH-04.' : 'Pilih kloter yang tersedia atau masukkan kode dari penyelenggara.'}
            </small>}
          </div>
          <label>Tanggal keberangkatan<input required type="date" value={form.date} onChange={event => setForm({ ...form, date: event.target.value })} /></label>
          <label>Jam (WIB)<input required type="time" value={form.time} onChange={event => setForm({ ...form, time: event.target.value })} /></label>
        </div>
        <label className="departure-publish"><input type="checkbox" checked={form.published} onChange={event => setForm({ ...form, published: event.target.checked })} /> Publikasikan jadwal</label>
        <div className="departure-dialog-actions">
          <button className="btn light" type="button" onClick={close}>Batal</button>
          <button className="btn primary" type="submit">{busy ? 'Menyimpan…' : editor.schedule ? 'Perbarui Jadwal' : 'Simpan Jadwal'}</button>
        </div>
      </fieldset>
    </form>
  </dialog>;
}
