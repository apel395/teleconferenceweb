import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { jakartaDay } from '../lib/flights';
import { IconButton } from '../components/IconButton';
import { FormActions, LicenseEditor, StatusBadge, Tabs, WorkspaceDialog, useNarrowDirectory } from './OrganizationAccounts';
import { ActionFeedback } from './UmrahTravelPages';
import type { Organization } from './PortalPages';

type TravelIdentity = Pick<Organization, 'name' | 'nib' | 'office_address' | 'public_phone'>;
type TravelDraft = TravelIdentity & Pick<Organization, 'organization_type' | 'region'>;
type EditorTab = 'identity' | 'license';

const statusNames: Record<string, string> = {
  UNVERIFIED: 'Belum diverifikasi', VERIFIED: 'Terverifikasi', SUSPENDED: 'Ditangguhkan', EXPIRED: 'Kedaluwarsa',
};
const editorTabs = [
  { id: 'identity', label: 'Identitas' },
  { id: 'license', label: 'Verifikasi izin' },
] as const;
const newTravel: TravelDraft = {
  name: '', organization_type: 'PPIU', nib: '', office_address: '', region: 'Riau', public_phone: '',
};
function identityFor(org: Organization): TravelIdentity {
  return { name: org.name, nib: org.nib || '', office_address: org.office_address || '', public_phone: org.public_phone || '' };
}

function licenseStatus(org: Organization) {
  if (org.license_status === 'VERIFIED' && org.license_valid_until && org.license_valid_until < jakartaDay()) return 'EXPIRED';
  return org.license_status;
}

function publicVisible(org: Organization, status: string) {
  return org.region === 'Riau' && status === 'VERIFIED';
}

async function fetchTravels() {
  const { companies } = await api<{ companies: Organization[] }>('/users/companies');
  return companies.filter(org => ['PPIU', 'PIHK'].includes(org.organization_type));
}

function TravelIdentityFields({ value, change }: { value: TravelIdentity; change: (value: TravelIdentity) => void }) {
  return <>
    <label>Nama travel *<input required maxLength={200} value={value.name}
      onChange={event => change({ ...value, name: event.target.value })}/></label>
    <label>NIB travel (13 digit) *<input required inputMode="numeric" pattern="[0-9]{13}" minLength={13} maxLength={13}
      value={value.nib} onChange={event => change({ ...value, nib: event.target.value })}/></label>
    <label className="accounts-span">Alamat kantor travel *<textarea required rows={3} maxLength={1000}
      value={value.office_address} onChange={event => change({ ...value, office_address: event.target.value })}/></label>
    <label>Telepon publik travel<input type="tel" maxLength={40} value={value.public_phone}
      onChange={event => change({ ...value, public_phone: event.target.value })}/></label>
  </>;
}

function NewTravelForm({ busy, close, save }: {
  busy: boolean; close: () => void; save: (draft: TravelDraft) => Promise<void>;
}) {
  const [draft, setDraft] = useState(newTravel);
  return <form onSubmit={event => { event.preventDefault(); void save(draft); }}>
    <fieldset className="accounts-fields accounts-fields-grid" disabled={busy}>
      <label>Jenis travel *<select aria-label="Jenis travel *" value={draft.organization_type}
        onChange={event => setDraft({ ...draft, organization_type: event.target.value })}>
        <option>PPIU</option><option>PIHK</option>
      </select></label>
      <label>Provinsi wilayah layanan<input readOnly value={draft.region}/></label>
      <TravelIdentityFields value={draft} change={value => setDraft({ ...draft, ...value })}/>
      <p className="accounts-hint accounts-span">Travel baru berstatus belum diverifikasi. Akun login dibuat melalui pengajuan akun travel.</p>
    </fieldset>
    <FormActions busy={busy} close={close} label="Simpan data travel"/>
  </form>;
}

function IdentityEditor({ org, busy, close, save }: {
  org: Organization; busy: boolean; close: () => void; save: (data: TravelIdentity) => Promise<void>;
}) {
  const [identity, setIdentity] = useState(() => identityFor(org));
  return <form onSubmit={async event => { event.preventDefault(); await save(identity); }}>
    <fieldset className="accounts-fields" disabled={busy}>
      <TravelIdentityFields value={identity} change={setIdentity}/>
    </fieldset>
    <FormActions busy={busy} close={close} label="Simpan identitas travel"/>
  </form>;
}

export default function TravelDirectoryAdmin() {
  const narrow = useNarrowDirectory();
  const [rows, setRows] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [editorTab, setEditorTab] = useState<EditorTab>('identity');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Organization | null>(null);
  const saving = useRef(false);
  const editor = useRef<HTMLElement>(null);
  const editorTrigger = useRef<HTMLElement | null>(null);
  const deleteTrigger = useRef<HTMLElement | null>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetchTravels().then(data => { if (active) setRows(data); })
      .catch((failure: Error) => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (selectedId && !narrow) editor.current?.focus({ preventScroll: true });
  }, [selectedId, narrow]);

  function clearFeedback() {
    setError('');
    setMessage('');
  }

  function openEditor(id: string, trigger: HTMLElement) {
    editorTrigger.current = trigger;
    clearFeedback();
    setEditorTab('identity');
    setSelectedId(id);
  }

  function restoreFocus(target: HTMLElement | null) {
    requestAnimationFrame(() => {
      if (target?.isConnected) target.focus({ preventScroll: true });
      else search.current?.focus({ preventScroll: true });
    });
  }

  function closeEditor() {
    setCreating(false);
    setSelectedId(null);
    clearFeedback();
    restoreFocus(editorTrigger.current);
  }

  function closeDelete() {
    setDeleting(null);
    clearFeedback();
    restoreFocus(deleteTrigger.current);
  }

  function remember(org: Organization) {
    setRows(current => [...current.filter(row => row.id !== org.id), org]);
  }

  async function save(operation: () => Promise<void>) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    clearFeedback();
    try {
      await operation();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Perubahan belum dapat disimpan.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const selected = rows.find(org => org.id === selectedId);
  const searchTerm = query.trim().toLowerCase();
  const travels = rows.map(org => {
    const currentStatus = licenseStatus(org);
    return { org, currentStatus, visible: publicVisible(org, currentStatus) };
  });
  const results = travels.filter(({ org, currentStatus }) =>
    (!type || org.organization_type === type) && (!status || currentStatus === status)
    && [org.name, org.nib, org.license_number, org.office_address].join(' ').toLowerCase().includes(searchTerm))
    .sort((a,b) => a.org.name.localeCompare(b.org.name, 'id'));

  async function confirmDelete() {
    if (!deleting) return;
    const target = deleting;
    await save(async () => {
      const response = await api<{ deleted: boolean; name: string }>(`/users/companies/${target.id}`, { method: 'DELETE' });
      if (!response.deleted) throw new Error('Data travel belum dapat dihapus.');
      setRows(current => current.filter(org => org.id !== target.id));
      setSelectedId(null);
      setDeleting(null);
      setMessage(`Data travel ${response.name || target.name} telah dihapus.`);
      restoreFocus(deleteTrigger.current);
      try {
        setRows(await fetchTravels());
      } catch {
        setError('Data travel telah dihapus, tetapi daftar gagal dimuat ulang. Muat ulang halaman.');
      }
    });
  }

  const feedback = <ActionFeedback error={error} message={message}/>;
  const selectedTravel = travels.find(({ org }) => org.id === selectedId);
  const details = selected && selectedTravel && <div key={selected.id}>
    <div className="accounts-profile travel-editor-profile">
      <div><strong>{selected.name}</strong><small>{selected.organization_type} · {selected.region}</small></div>
      <StatusBadge active={selectedTravel.visible}>{selectedTravel.visible ? 'Tampil' : 'Belum tampil'}</StatusBadge>
    </div>
    <Tabs id="travel-editor" label="Pengaturan travel" tabs={editorTabs} value={editorTab}
      change={next => { if (!busy) { clearFeedback(); setEditorTab(next); } }}/>
    <div className="accounts-editor-body" id="travel-editor-panel" role="tabpanel" aria-labelledby={'travel-editor-'+editorTab}>
      {!deleting && feedback}
      {editorTab === 'identity' ? <>
        <h4 className="travel-editor-section-heading">Identitas travel</h4>
        <IdentityEditor key={JSON.stringify(identityFor(selected))} org={selected} busy={busy} close={closeEditor} save={data => save(async () => {
          const { company } = await api<{ company: Organization }>(`/users/companies/${selected.id}/identity`, { method: 'PATCH', body: data });
          remember(company);
          setMessage('Identitas travel diperbarui.');
        })}/>
      </> : <div className="accounts-license-editor">
        <h4 className="travel-editor-section-heading">Verifikasi izin travel</h4>
        <p className="accounts-hint">Verifikasi memakai nomor izin dan tautan HTTPS ke dokumen resmi. Izin aktif untuk wilayah Riau tampil di direktori publik.</p>
        <LicenseEditor key={[selected.id, selected.nib, selected.license_status, selected.license_number, selected.license_valid_until, selected.license_source, selected.public_phone].join('|')}
          org={selected} save={(id,data) => save(async () => {
            const { company } = await api<{ company: Organization }>(`/users/companies/${id}`, { method: 'PATCH', body: data });
            remember(company);
            setMessage('Verifikasi izin travel disimpan.');
          })}/>
      </div>}
    </div>
  </div>;

  return <section className="accounts-workspace travel-workspace" aria-label="Data Travel PPIU/PIHK">
    <div className="accounts-page-heading travel-page-heading">
      <h2>Data Travel PPIU/PIHK</h2>
      <div className="travel-page-actions">
        <Link className="accounts-button" to="/direktori-travel" target="_blank" rel="noopener noreferrer">Lihat direktori publik</Link>
        <Link className="accounts-button" to="/admin/akun">Kelola akun admin travel</Link>
        <button className="accounts-button accounts-primary" type="button" disabled={busy || loading}
          onClick={event => { editorTrigger.current=event.currentTarget; clearFeedback(); setSelectedId(null); setCreating(true); }}>
          <Plus size={17} aria-hidden="true"/>Tambah Travel
        </button>
      </div>
    </div>
    {!deleting && !creating && !selected && feedback}
    <div className={'accounts-layout'+(selected && !narrow ? ' accounts-layout-editing' : '')}>
      <section className="accounts-surface" aria-label="Daftar travel">
        <div className="accounts-toolbar">
          <label className="accounts-search"><Search size={17} aria-hidden="true"/>
            <input type="search" ref={search} aria-label="Cari travel" value={query} onChange={event => setQuery(event.target.value)}
              placeholder="Cari nama, NIB, nomor izin atau alamat"/>
          </label>
          <select aria-label="Jenis travel" value={type} onChange={event => setType(event.target.value)}>
            <option value="">Semua jenis</option><option>PPIU</option><option>PIHK</option>
          </select>
          <select aria-label="Status izin travel" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">Semua status izin</option>
            {Object.entries(statusNames).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="accounts-table-wrap">
          <table className="accounts-table travel-directory-table">
            <thead><tr><th>Travel</th><th className="travel-license-number">NIB / nomor izin</th><th>Status izin</th>
              <th className="travel-public-col">Direktori publik</th><th>Aksi</th></tr></thead>
            <tbody>{results.map(({ org, currentStatus, visible }) => <tr key={org.id} data-selected={org.id === selectedId}>
              <td><strong>{org.name}</strong><small>{org.organization_type==='PIHK' ? 'Terdaftar sebagai PIHK' : org.organization_type} · {org.region}</small></td>
              <td className="travel-license-number">{org.nib || '—'}<small>{org.license_number || 'Belum ada nomor izin'}</small></td>
              <td><StatusBadge active={visible}>{statusNames[currentStatus] || '—'}</StatusBadge>
                {org.license_valid_until && <small>Berlaku sampai {org.license_valid_until}</small>}
                <small className="travel-public-inline">Direktori: {visible ? 'Tampil' : 'Belum tampil'}</small></td>
              <td className="travel-public-col">{visible ? 'Tampil' : 'Belum tampil'}</td>
              <td><div className="travel-row-actions">
                <IconButton className="accounts-icon" label={'Kelola travel '+org.name} disabled={busy} aria-expanded={org.id === selectedId}
                  aria-controls={org.id === selectedId ? 'travel-editor-panel' : undefined}
                  onClick={event => openEditor(org.id,event.currentTarget)}><Pencil size={15} aria-hidden="true"/></IconButton>
                <IconButton className="accounts-icon travel-delete-icon" label={'Hapus travel '+org.name} disabled={busy}
                  onClick={event => { deleteTrigger.current=event.currentTarget; clearFeedback(); setDeleting(org); }}>
                  <Trash2 size={15} aria-hidden="true"/>
                </IconButton>
              </div></td>
            </tr>)}
            {!results.length && <tr><td colSpan={5} className="accounts-empty">
              {loading ? 'Memuat data travel…' : rows.length ? 'Tidak ada travel yang sesuai filter.' :
                error ? 'Daftar travel belum dapat dimuat.' : 'Belum ada data travel. Klik Tambah Travel untuk mengisi data.'}
            </td></tr>}</tbody>
          </table>
        </div>
        <div className="accounts-table-footer">
          <span aria-live="polite">{!loading && results.length+' dari '+rows.length+' travel'}</span>
          {(query || type || status) && <button type="button" onClick={() => {
            setQuery(''); setType(''); setStatus(''); search.current?.focus();
          }}>Reset filter</button>}
        </div>
      </section>
      {selected && !narrow && <aside ref={editor} tabIndex={-1} className="accounts-surface accounts-editor" aria-labelledby="travel-detail-heading"
        onKeyDown={event => { if (event.key==='Escape' && !busy && !deleting) closeEditor(); }}>
        <div className="accounts-editor-heading"><h3 id="travel-detail-heading">Kelola travel</h3>
          <IconButton className="accounts-icon" label="Tutup" disabled={busy} onClick={closeEditor}><X size={17} aria-hidden="true"/></IconButton>
        </div>
        {details}
      </aside>}
    </div>
    {selected && narrow && <WorkspaceDialog title="Kelola travel" titleId="travel-detail-heading" side busy={busy} close={closeEditor}>
      {details}
    </WorkspaceDialog>}
    {creating && <WorkspaceDialog title="Tambah Travel" titleId="travel-create-heading" busy={busy} close={closeEditor}>
      <div className="accounts-dialog-body">{feedback}
        <NewTravelForm busy={busy} close={closeEditor} save={draft => save(async () => {
          const { company } = await api<{ company: Organization }>('/users/companies', { method: 'POST', body: draft });
          remember(company);
          setCreating(false);
          setEditorTab('identity');
          setSelectedId(company.id);
          setMessage('Data travel disimpan. Lengkapi verifikasi izin agar travel dapat tampil di direktori publik.');
        })}/>
      </div>
    </WorkspaceDialog>}
    {deleting && <WorkspaceDialog title="Hapus data travel?" titleId="travel-delete-heading" busy={busy} close={closeDelete}>
      <div className="accounts-dialog-body">
        <p className="accounts-hint"><strong>{deleting.name}</strong> akan dihapus permanen dari direktori Kanwil.</p>
        <p className="accounts-hint">Penghapusan hanya dapat dilakukan bila tidak ada akun, laporan, jadwal, pengajuan, atau data lain yang terkait.</p>
        {feedback}
        <div className="accounts-form-actions">
          <button type="button" className="accounts-button" onClick={closeDelete} disabled={busy}>Batal</button>
          <button type="button" className="accounts-button accounts-danger" onClick={() => void confirmDelete()} disabled={busy}>
            {busy ? 'Menghapus…' : 'Hapus travel'}
          </button>
        </div>
      </div>
    </WorkspaceDialog>}
  </section>;
}
