import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Building2, Pencil, Plus, Search, Users, X } from 'lucide-react';
import { IconButton } from '../components/IconButton';
import { useAuth } from '../hooks/useAuth';
import { api } from '../lib/api';
import { jakartaDay } from '../lib/flights';
import { roleNames, type Organization } from './PortalPages';
import { ActionFeedback } from './UmrahTravelPages';
import './organization-accounts.css';

type Account = {
  id: string;
  name: string;
  email: string;
  role: string;
  company_id: string | null;
  phone: string;
  address: string;
  position: string;
  access_version: number;
  account_provisioned: boolean;
};
type AccountDraft = {
  name: string; email: string; password: string; role: string; company_id: string;
  phone: string; address: string; position: string; employee_number: string;
};
type OrganizationDraft = Pick<Organization, 'name' | 'organization_type' | 'nib' | 'office_address' | 'region' | 'public_phone'>;
type StatusFilter = 'active' | 'inactive' | 'all';
type PageTab = 'accounts' | 'organizations';
type EditorTab = 'role' | 'status' | 'password' | 'delete';
type OrganizationTab = 'identity' | 'license';
type SaveAction = (operation: () => Promise<unknown>, success: string) => Promise<boolean>;

const operationalRoles = ['admin', 'operator', 'kabkota', 'travel', 'kbihu', 'petugas_haji'];
const roleDescriptions:Record<string,string>={admin:'Admin Kanwil — administrasi dan pengawasan (SuperAdmin)',operator:'Operator Kanwil — pelaksana layanan (Admin)',kabkota:'Operator Kab/kota — pengguna layanan kabupaten/kota (User)',travel:'Travel PPIU/PIHK — pengguna terdaftar (User)',kbihu:'KBIHU — pengguna terdaftar (User)',petugas_haji:'Petugas Haji — pengguna sesuai penugasan kloter (User)',pengawas:'Peran lama — akses mengikuti hak yang berlaku',konsultan:'Peran lama — akses mengikuti hak yang berlaku',staff:'Peran lama — akses mengikuti hak yang berlaku',pengguna:'Jemaah — pengguna layanan publik'};
const organizationTypes = ['KANWIL', 'KABKOTA', 'PPIU', 'PIHK', 'KBIHU'];
const rolesWithOrganization: Record<string, string[]> = {
  operator: ['KANWIL'], admin: ['KANWIL'], kabkota: ['KABKOTA'], travel: ['PPIU', 'PIHK'], kbihu: ['KBIHU'],
};
const licenseLabels: Record<string, string> = {
  UNVERIFIED: 'Belum diverifikasi', VERIFIED: 'Terverifikasi / aktif', SUSPENDED: 'Ditangguhkan', EXPIRED: 'Kedaluwarsa',
};
const newAccount: AccountDraft = {
  name: '', email: '', password: '', role: 'travel', company_id: '', phone: '', address: '', position: '', employee_number: '',
};
const newOrganization: OrganizationDraft = {
  name: '', organization_type: 'PPIU', nib: '', office_address: '', region: 'Riau', public_phone: '',
};
const pageTabs = [
  { id: 'accounts', label: 'Akun', icon: Users },
  { id: 'organizations', label: 'Organisasi', icon: Building2 },
] as const;
const editorTabs = [
  { id: 'role', label: 'Peran' }, { id: 'status', label: 'Status akun' }, { id: 'password', label: 'Kata sandi' },
] as const;
const organizationTabs = [
  { id: 'identity', label: 'Identitas' }, { id: 'license', label: 'Verifikasi izin' },
] as const;
const narrowWorkspace = '(max-width: 1100px)';

function subscribeToWidth(callback: () => void) {
  const media = window.matchMedia(narrowWorkspace);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

export function useNarrowDirectory() {
  return useSyncExternalStore(subscribeToWidth, () => window.matchMedia(narrowWorkspace).matches, () => false);
}

function roleLabel(role: string) {
  return roleNames[role] || 'Peran khusus';
}

function travelReady(org: Organization) {
  return /^\d{13}$/.test(org.nib || '') && org.license_status === 'VERIFIED'
    && Boolean(org.license_number && org.license_source)
    && (!org.license_valid_until || org.license_valid_until >= jakartaDay());
}

export function StatusBadge({ active, children }: { active: boolean; children: ReactNode }) {
  return <span className="accounts-status" data-active={active}>{children}</span>;
}

function AccountBadge({ active }: { active: boolean }) {
  return <StatusBadge active={active}>{active ? 'Aktif' : 'Nonaktif'}</StatusBadge>;
}

function AccountIdentity({ account, self = false }: { account: Account; self?: boolean }) {
  const name = account.name || account.email;
  const letters = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  return <div className="accounts-identity">
    <span className="accounts-initials" aria-hidden="true">{letters}</span>
    <div>
      <strong>{name}{self && ' (Anda)'}</strong>
      {account.name && <small>{account.email}</small>}
      <span className="accounts-mobile-role">{roleLabel(account.role)}</span>
    </div>
  </div>;
}

export function Tabs<T extends string>({
  id, label, tabs, value, change,
}: {
  id: string; label: string; tabs: readonly { id: T; label: string; icon?: typeof Users }[];
  value: T; change: (value: T) => void;
}) {
  return <div className="accounts-tabs" role="tablist" aria-label={label}>
    {tabs.map(({ id: tab, label: tabLabel, icon: Icon }, index) => <button
      key={tab} type="button" role="tab" id={id+'-'+tab} aria-selected={value===tab}
      aria-controls={id+'-panel'} tabIndex={value===tab ? 0 : -1} onClick={() => change(tab)}
      onKeyDown={event => {
        const keys: Record<string, number> = {
          ArrowLeft: (index+tabs.length-1)%tabs.length, ArrowRight: (index+1)%tabs.length,
          Home: 0, End: tabs.length-1,
        };
        const next = keys[event.key];
        if (next === undefined) return;
        event.preventDefault();
        change(tabs[next].id);
        document.getElementById(id+'-'+tabs[next].id)?.focus();
      }}
    >{Icon && <Icon size={16} aria-hidden="true"/>}{tabLabel}</button>)}
  </div>;
}

export function WorkspaceDialog({
  title, titleId, side = false, busy, close, closeLabel = 'Tutup', children,
}: {
  title: string; titleId: string; side?: boolean; busy: boolean; close: () => void; closeLabel?: string; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className={'accounts-dialog'+(side ? ' accounts-dialog-side' : '')}
    aria-labelledby={titleId} onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <div className="accounts-editor-heading">
      <h2 id={titleId}>{title}</h2>
      <IconButton label={closeLabel} className="accounts-icon" disabled={busy} onClick={close}><X size={17} aria-hidden="true"/></IconButton>
    </div>
    {children}
  </dialog>;
}

function OrganizationChoice({ organizations, role, value, change, creating = false }: {
  organizations: Organization[]; role: string; value: string; change: (id: string) => void; creating?: boolean;
}) {
  const types = rolesWithOrganization[role];
  if (!types) return null;
  return <label>Organisasi<select required value={value} onChange={event => change(event.target.value)}>
    <option value="">Pilih organisasi</option>
    {organizations.filter(org => types.includes(org.organization_type)).map(org => {
      const unavailable = creating && role === 'travel' && !travelReady(org);
      return <option key={org.id} value={org.id} disabled={unavailable}>
        {org.name}{unavailable ? ' — verifikasi NIB/izin dahulu' : ''}
      </option>;
    })}
  </select></label>;
}

export function FormActions({ close, label, disabled = false, busy }: {
  close: () => void; label: string; disabled?: boolean; busy: boolean;
}) {
  return <div className="accounts-form-actions">
    <button type="button" className="accounts-button" onClick={close} disabled={busy}>Batal</button>
    <button type="submit" className="accounts-button accounts-primary" disabled={disabled || busy}>{busy ? 'Menyimpan…' : label}</button>
  </div>;
}

function RoleEditor({ account, organizations, self, busy, close, save }: {
  account: Account; organizations: Organization[]; self: boolean; busy: boolean; close: () => void;
  save: (role: string, company: string, reason: string) => Promise<void>;
}) {
  const [role, setRole] = useState(account.role);
  const [company, setCompany] = useState(account.company_id || '');
  const [reason, setReason] = useState('');
  const currentOrganization = organizations.find(org => org.id === account.company_id);
  return <form onSubmit={event => { event.preventDefault(); void save(role, company, reason.trim()); }}>
    <dl className="accounts-facts">
      <dt>Peran saat ini</dt><dd>{roleLabel(account.role)}</dd>
      <dt>Organisasi</dt><dd>{currentOrganization?.name || '—'}</dd>
      {account.position && <><dt>Jabatan</dt><dd>{account.position}</dd></>}
      {account.phone && <><dt>Telepon</dt><dd>{account.phone}</dd></>}
      {account.address && <><dt>Alamat</dt><dd>{account.address}</dd></>}
    </dl>
    <fieldset className="accounts-fields" disabled={busy}>
      <label>Peran<select value={role} onChange={event => { setRole(event.target.value); setCompany(''); }}>
        {[...new Set([...operationalRoles, account.role])].map(option => <option key={option} value={option} disabled={self && option !== 'admin'}>{roleLabel(option)}</option>)}
      </select></label>
      <p className="accounts-hint">{roleDescriptions[role] || 'Peran khusus'}</p>
      <OrganizationChoice organizations={organizations} role={role} value={company} change={setCompany}/>
      <label>Alasan perubahan <textarea required maxLength={1000} rows={3} value={reason}
        onChange={event => setReason(event.target.value)}/></label>
    </fieldset>
    <FormActions close={close} label="Simpan peran" busy={busy}
      disabled={!reason.trim() || (role===account.role && company===(account.company_id || ''))}/>
  </form>;
}

function AccountStatus({ account, self, busy, close, save }: {
  account: Account; self: boolean; busy: boolean; close: () => void; save: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const active = account.account_provisioned;
  return <form onSubmit={event => { event.preventDefault(); if (!self) void save(reason.trim()); }}>
    <p className="accounts-hint">{self ? 'Status akun Anda hanya dapat diubah oleh admin lain.' :
      active ? 'Akun ini kehilangan akses setelah dinonaktifkan.' : 'Peran dan organisasi akan diperiksa sebelum akun diaktifkan.'}</p>
    <fieldset className="accounts-fields" disabled={busy || self}>
      <label>Alasan perubahan status <textarea required maxLength={1000} rows={3} value={reason}
        onChange={event => setReason(event.target.value)}/></label>
    </fieldset>
    <FormActions close={close} label={active ? 'Nonaktifkan akun' : 'Aktifkan akun'} busy={busy}
      disabled={self || !reason.trim()}/>
  </form>;
}

function PasswordEditor({ busy, close, save }: {
  busy: boolean; close: () => void; save: (password: string) => Promise<void>;
}) {
  const [password, setPassword] = useState('');
  return <form onSubmit={event => { event.preventDefault(); void save(password); }}>
    <fieldset className="accounts-fields" disabled={busy}>
      <label>Kata sandi pengganti<input required type="password" minLength={8} maxLength={128} autoComplete="new-password"
        value={password} onChange={event => setPassword(event.target.value)}/><small>8–128 karakter.</small></label>
    </fieldset>
    <FormActions close={close} label="Reset kata sandi" busy={busy} disabled={password.length < 8}/>
  </form>;
}
function DeleteAccount({ account, busy, close, save }: {
  account: Account; busy: boolean; close: () => void; save: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  return <form onSubmit={event => { event.preventDefault(); if (reason.trim()) void save(reason.trim()); }}>
    <p className="accounts-hint">
      Hapus <strong>{account.name || account.email}</strong> dari Daftar Akun dan cabut akses masuk.
      Riwayat yang terkait dengan akun tetap tersimpan.
    </p>
    <fieldset className="accounts-fields" disabled={busy}>
      <label>Alasan penghapusan<textarea required maxLength={1000} rows={3} value={reason}
        onChange={event => setReason(event.target.value)}/></label>
    </fieldset>
    <div className="accounts-form-actions">
      <button type="button" className="accounts-button" disabled={busy} onClick={close}>Batal</button>
      <button type="submit" className="accounts-button accounts-danger" disabled={busy || !reason.trim()}>
        {busy ? 'Menghapus…' : 'Hapus akun'}
      </button>
    </div>
  </form>;
}

export function LicenseEditor({org,save}:{org:Organization;save:(id:string,data:unknown)=>Promise<void>}){
 const [f,setF]=useState({nib:org.nib||'',license_status:org.license_status,license_number:org.license_number||'',license_valid_until:org.license_valid_until||'',license_source:org.license_source||'',public_phone:org.public_phone||''}),[busy,setBusy]=useState(false);
 return <form onSubmit={async e=>{e.preventDefault();setBusy(true);try{await save(org.id,f)}finally{setBusy(false)}}}><fieldset disabled={busy}><label>NIB *<input required inputMode="numeric" pattern="[0-9]{13}" minLength={13} maxLength={13} value={f.nib} onChange={e=>setF({...f,nib:e.target.value})}/></label><label>Status izin<select aria-label="Status izin" value={f.license_status} onChange={e=>setF({...f,license_status:e.target.value})}>{['UNVERIFIED','VERIFIED','SUSPENDED','EXPIRED'].map(s=><option key={s} value={s}>{({UNVERIFIED:'Belum diverifikasi',VERIFIED:'Terverifikasi / aktif',SUSPENDED:'Ditangguhkan',EXPIRED:'Kedaluwarsa'} as Record<string,string>)[s]}</option>)}</select></label><label>Nomor izin<input required={f.license_status==='VERIFIED'} value={f.license_number} onChange={e=>setF({...f,license_number:e.target.value})}/></label><label>Berlaku sampai (jika tercantum)<input type="date" value={f.license_valid_until} onChange={e=>setF({...f,license_valid_until:e.target.value})}/></label><label>Sumber verifikasi / dokumen izin (HTTPS)<input required={f.license_status==='VERIFIED'} type="url" value={f.license_source} onChange={e=>setF({...f,license_source:e.target.value})}/></label><label>Telepon publik organisasi<input type="tel" value={f.public_phone} onChange={e=>setF({...f,public_phone:e.target.value})}/></label><button className="btn primary">Simpan verifikasi izin</button></fieldset></form>;
}
function NewAccountForm({ organizations, busy, close, action }: {
  organizations: Organization[]; busy: boolean; close: () => void; action: SaveAction;
}) {
  const [draft, setDraft] = useState(newAccount);
  return <form onSubmit={async event => {
    event.preventDefault();
    if (await action(() => api('/users', { method: 'POST', body: draft }), 'Akun dibuat.')) close();
  }}>
    <fieldset className="accounts-fields accounts-fields-grid" disabled={busy}>
      {([
        ['name','Nama lengkap'], ['email','Email'], ['phone','Telepon / WhatsApp'], ['position','Jabatan'],
        ['address','Alamat penanggung jawab'], ['employee_number','NIP / Nomor pegawai (opsional)'],
      ] as const).map(([key,label]) => <label key={key}>{label}<input
        required={key!=='employee_number'} type={key==='email'?'email':key==='phone'?'tel':'text'}
        maxLength={key==='address'?1000:150} value={draft[key]}
        onChange={event => setDraft({ ...draft, [key]: event.target.value })}/></label>)}
      <label>Peran<select value={draft.role} onChange={event => setDraft({ ...draft, role: event.target.value, company_id: '' })}>
        {operationalRoles.map(role => <option key={role} value={role}>{roleLabel(role)}</option>)}
      </select></label>
      <OrganizationChoice organizations={organizations} role={draft.role} value={draft.company_id}
        change={company_id => setDraft({ ...draft, company_id })} creating/>
      <label>Kata sandi awal<input required type="password" minLength={8} maxLength={128} autoComplete="new-password"
        value={draft.password} onChange={event => setDraft({ ...draft, password: event.target.value })}/></label>
      {draft.role==='travel' && <p className="accounts-hint accounts-span">Akun travel memerlukan NIB 13 digit dan izin terverifikasi yang masih berlaku.</p>}
    </fieldset>
    <FormActions close={close} label="Buat akun" busy={busy}/>
  </form>;
}

function OrganizationForm({ org, busy, close, save }: {
  org?: Organization; busy: boolean; close: () => void; save: (draft: OrganizationDraft) => Promise<void>;
}) {
  const [draft, setDraft] = useState<OrganizationDraft>(() => org ? {
    name: org.name, organization_type: org.organization_type, nib: org.nib || '',
    office_address: org.office_address || '', region: org.region, public_phone: org.public_phone || '',
  } : newOrganization);
  const requiresNib = ['PPIU', 'PIHK', 'KBIHU'].includes(draft.organization_type);
  return <form onSubmit={event => { event.preventDefault(); void save(draft); }}>
    <fieldset className={'accounts-fields'+(org ? '' : ' accounts-fields-grid')} disabled={busy}>
      {!org && <label>Jenis organisasi<select value={draft.organization_type}
        onChange={event => setDraft({ ...draft, organization_type: event.target.value })}>
        {organizationTypes.map(type => <option key={type}>{type}</option>)}
      </select></label>}
      <label>Nama organisasi<input required maxLength={1000} value={draft.name}
        onChange={event => setDraft({ ...draft, name: event.target.value })}/></label>
      <label>NIB{requiresNib && ' (13 digit)'}<input required={requiresNib} pattern={requiresNib ? '[0-9]{13}' : undefined}
        inputMode="numeric" maxLength={13} value={draft.nib} onChange={event => setDraft({ ...draft, nib: event.target.value })}/></label>
      <label>Alamat kantor<input required maxLength={1000} value={draft.office_address}
        onChange={event => setDraft({ ...draft, office_address: event.target.value })}/></label>
      {!org && <label>Provinsi wilayah layanan<input required maxLength={1000} value={draft.region}
        onChange={event => setDraft({ ...draft, region: event.target.value })}/></label>}
      <label>{org ? 'Telepon publik' : 'Telepon organisasi'}<input type="tel" maxLength={1000} value={draft.public_phone}
        onChange={event => setDraft({ ...draft, public_phone: event.target.value })}/></label>
    </fieldset>
    <FormActions close={close} label={org ? 'Simpan identitas organisasi' : 'Simpan organisasi'} busy={busy}/>
  </form>;
}

export function OrganizationAccounts() {
  const { user } = useAuth();
  const narrow = useNarrowDirectory();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [tab, setTab] = useState<PageTab>('accounts');
  const [editor, setEditor] = useState<EditorTab>('role');
  const [organizationEditor, setOrganizationEditor] = useState<OrganizationTab>('identity');
  const [selected, setSelected] = useState<string | null>(null);
  const [create, setCreate] = useState(false);
  const [query, setQuery] = useState('');
  const [organizationQuery, setOrganizationQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const accountPanel = useRef<HTMLElement>(null);
  const editorTrigger = useRef<HTMLElement | null>(null);
  const search = useRef<HTMLInputElement>(null);

  async function load() {
    const [organizationData, accountData] = await Promise.all([
      api<{ companies: Organization[] }>('/users/companies'), api<{ users: Account[] }>('/users'),
    ]);
    setOrganizations(organizationData.companies);
    setAccounts(accountData.users);
  }

  useEffect(() => {
    void load().catch((failure: Error) => setError(failure.message)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (selected && tab==='accounts' && !narrow) accountPanel.current?.focus({ preventScroll: true });
  }, [selected, tab, narrow]);

  const action: SaveAction = async (operation, success) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await operation();
      setMessage(success);
      try {
        await load();
      } catch {
        setError('Perubahan tersimpan, tetapi daftar gagal dimuat ulang. Muat ulang halaman.');
      }
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Perubahan gagal disimpan.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  function clearFeedback() {
    setError('');
    setMessage('');
  }

  function closeEditor() {
    setCreate(false);
    setSelected(null);
    requestAnimationFrame(() => {
      const target = editorTrigger.current;
      if (target?.isConnected) target.focus({ preventScroll: true });
      else search.current?.focus({ preventScroll: true });
    });
  }

  function changePage(next: PageTab) {
    setTab(next);
    setSelected(null);
    clearFeedback();
  }

  function openEditor(id: string, trigger: HTMLElement) {
    editorTrigger.current = trigger;
    clearFeedback();
    setEditor('role');
    setOrganizationEditor('identity');
    setSelected(id);
  }

  const companyNames = new Map(organizations.map(org => [org.id, org.name]));
  const selectedAccount = tab==='accounts' ? accounts.find(account => account.id===selected) : undefined;
  const canDelete = user?.role==='admin' && selectedAccount && selectedAccount.id!==user.id;
  const availableEditorTabs = canDelete ? [...editorTabs, { id: 'delete' as const, label: 'Hapus' }] : editorTabs;
  const selectedOrg = tab==='organizations' ? organizations.find(org => org.id===selected) : undefined;
  const searchTerm = query.trim().toLowerCase();
  const filteredAccounts = accounts.filter(account =>
    (!roleFilter || roleFilter===account.role)
    && (statusFilter==='all' || account.account_provisioned===(statusFilter==='active'))
    && [account.name, account.email, roleLabel(account.role), companyNames.get(account.company_id || '')]
      .join(' ').toLowerCase().includes(searchTerm));
  const filteredOrgs = organizations.filter(org =>
    [org.name, org.organization_type, org.nib].join(' ').toLowerCase().includes(organizationQuery.trim().toLowerCase()));
  const roleOptions = [...new Set([...operationalRoles, ...accounts.map(account => account.role)])];
  const hasLicense = selectedOrg && ['PPIU', 'PIHK'].includes(selectedOrg.organization_type);
  const feedback = <ActionFeedback error={error} message={message}/>;
  const showMainFeedback = !create && !selectedAccount && !selectedOrg;

  const accountDetails = selectedAccount && <div key={selectedAccount.id}>
    <div className="accounts-profile">
      <AccountIdentity account={selectedAccount} self={selectedAccount.id===user?.id}/>
      <AccountBadge active={selectedAccount.account_provisioned}/>
    </div>
    <Tabs id="accounts-editor" label="Pengaturan akun" tabs={availableEditorTabs} value={editor} change={next => {
      if (!busy) { setEditor(next); clearFeedback(); }
    }}/>
    <div className="accounts-editor-body" id="accounts-editor-panel" role="tabpanel" aria-labelledby={'accounts-editor-'+editor}>
      {feedback}
      {editor==='role' && <RoleEditor account={selectedAccount} organizations={organizations} self={selectedAccount.id===user?.id}
        busy={busy} close={closeEditor} save={async (role, company, reason) => {
          if (await action(() => api('/users/'+selectedAccount.id+'/role', { method: 'PATCH',
            body: { role, company_id: company || null, access_version: selectedAccount.access_version, reason },
          }), 'Peran dan organisasi disimpan.')) closeEditor();
        }}/>}
      {editor==='status' && <AccountStatus account={selectedAccount} self={selectedAccount.id===user?.id}
        busy={busy} close={closeEditor} save={async reason => {
          if (await action(() => api('/users/'+selectedAccount.id+'/active', { method: 'PATCH',
            body: { active: !selectedAccount.account_provisioned, access_version: selectedAccount.access_version, reason },
          }), 'Status akun diperbarui.')) closeEditor();
        }}/>}
      {editor==='password' && <PasswordEditor busy={busy} close={closeEditor} save={async password => {
        if (await action(() => api('/users/'+selectedAccount.id+'/password', {
          method: 'PATCH', body: { password },
        }), 'Kata sandi diperbarui.')) closeEditor();
      }}/>}
      {editor==='delete' && canDelete && <DeleteAccount account={selectedAccount} busy={busy} close={closeEditor}
        save={async reason => {
          if (await action(() => api('/users/'+selectedAccount.id, { method: 'DELETE',
            body: { remove_from_directory: true, access_version: selectedAccount.access_version, reason },
          }), 'Akun dihapus dari daftar.')) closeEditor();
        }}/>}
    </div>
  </div>;

  return <section className="accounts-workspace" aria-label="Akun dan organisasi">
    <div className="accounts-page-heading">
      <h2>Akun &amp; Organisasi</h2>
      <button className="accounts-button accounts-primary" type="button" disabled={loading || busy} onClick={event => {
        editorTrigger.current = event.currentTarget;
        setSelected(null);
        clearFeedback();
        setCreate(true);
      }}><Plus size={17} aria-hidden="true"/>{tab==='accounts' ? 'Tambah akun' : 'Tambah organisasi'}</button>
    </div>
    <Tabs id="accounts-section" label="Akun dan organisasi" tabs={pageTabs} value={tab} change={changePage}/>
    {showMainFeedback && feedback}
    <div id="accounts-section-panel" role="tabpanel" aria-labelledby={'accounts-section-'+tab}
      className={'accounts-layout'+(selectedAccount&&!narrow ? ' accounts-layout-editing' : '')}>
      {tab==='accounts' ? <section className="accounts-surface" aria-label="Daftar akun">
        <div className="accounts-toolbar">
          <label className="accounts-search"><Search size={17} aria-hidden="true"/>
            <input ref={search} type="search" aria-label="Cari akun" placeholder="Cari nama, email, peran atau organisasi"
              value={query} onChange={event => setQuery(event.target.value)}/>
          </label>
          <select aria-label="Filter peran" value={roleFilter} onChange={event => setRoleFilter(event.target.value)}>
            <option value="">Semua peran</option>{roleOptions.map(role => <option key={role} value={role}>{roleLabel(role)}</option>)}
          </select>
          <select aria-label="Filter status akun" value={statusFilter} onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
            <option value="active">Status: Aktif</option><option value="inactive">Status: Nonaktif</option><option value="all">Semua status</option>
          </select>
        </div>
        <div className="accounts-table-wrap"><table className="accounts-table accounts-table-users">
          <thead><tr><th>Nama / email</th><th className="accounts-org-col">Organisasi</th><th className="accounts-role-col">Peran</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>{filteredAccounts.map(account => <tr key={account.id} data-selected={selected===account.id}>
            <td><AccountIdentity account={account} self={account.id===user?.id}/></td>
            <td className="accounts-org-col">{companyNames.get(account.company_id || '') || '—'}</td>
            <td className="accounts-role-col">{roleLabel(account.role)}</td>
            <td><AccountBadge active={account.account_provisioned}/></td>
            <td><IconButton label={'Kelola akun '+(account.name || account.email)} className="accounts-icon"
              onClick={event => openEditor(account.id, event.currentTarget)}><Pencil size={15} aria-hidden="true"/></IconButton></td>
          </tr>)}
          {!filteredAccounts.length && <tr><td colSpan={5} className="accounts-empty">{loading ? 'Memuat data akun…' : 'Tidak ada akun sesuai filter.'}</td></tr>}</tbody>
        </table></div>
        <div className="accounts-table-footer">
          <span aria-live="polite">{!loading && (filteredAccounts.length+' akun'+(statusFilter==='all' ? '' : statusFilter==='active' ? ' aktif' : ' nonaktif'))}</span>
          {(query || roleFilter || statusFilter!=='active') && <button type="button" onClick={() => {
            setQuery(''); setRoleFilter(''); setStatusFilter('active'); search.current?.focus();
          }}>Reset filter</button>}
        </div>
      </section> : <section className="accounts-surface" aria-label="Daftar organisasi">
        <div className="accounts-toolbar">
          <label className="accounts-search"><Search size={17} aria-hidden="true"/>
            <input type="search" aria-label="Cari organisasi" placeholder="Cari nama, jenis, atau NIB"
              value={organizationQuery} onChange={event => setOrganizationQuery(event.target.value)}/>
          </label>
        </div>
        <div className="accounts-table-wrap"><table className="accounts-table accounts-table-orgs">
          <thead><tr><th>Organisasi</th><th>Jenis</th><th>Status izin</th><th>Aksi</th></tr></thead>
          <tbody>{filteredOrgs.map(org => <tr key={org.id}>
            <td><strong>{org.name}</strong>{org.nib && <small>NIB {org.nib}</small>}</td>
            <td>{org.organization_type}</td>
            <td>{['PPIU','PIHK'].includes(org.organization_type) ?
              <StatusBadge active={travelReady(org)}>{licenseLabels[org.license_status] || '—'}</StatusBadge> : '—'}</td>
            <td><IconButton label={'Kelola organisasi '+org.name} className="accounts-icon" onClick={event => openEditor(org.id, event.currentTarget)}>
              <Pencil size={15} aria-hidden="true"/></IconButton></td>
          </tr>)}
          {!filteredOrgs.length && <tr><td colSpan={4} className="accounts-empty">{loading ? 'Memuat organisasi…' : 'Tidak ada organisasi sesuai pencarian.'}</td></tr>}</tbody>
        </table></div>
        <div className="accounts-table-footer"><span aria-live="polite">{!loading && filteredOrgs.length+' organisasi'}</span></div>
      </section>}
      {selectedAccount && !narrow && <aside ref={accountPanel} tabIndex={-1} className="accounts-surface accounts-editor"
        aria-labelledby="accounts-detail-heading" onKeyDown={event => { if (event.key==='Escape'&&!busy) closeEditor(); }}>
        <div className="accounts-editor-heading"><h3 id="accounts-detail-heading">Kelola akun</h3>
          <IconButton label="Tutup" className="accounts-icon" disabled={busy} onClick={closeEditor}><X size={17} aria-hidden="true"/></IconButton></div>
        {accountDetails}
      </aside>}
    </div>
    {selectedAccount && narrow && <WorkspaceDialog title="Kelola akun" titleId="accounts-detail-heading" side busy={busy} close={closeEditor}>
      {accountDetails}
    </WorkspaceDialog>}
    {create && <WorkspaceDialog title={tab==='accounts' ? 'Buat akun admin organisasi' : 'Tambah organisasi'}
      titleId="accounts-create-heading" busy={busy} close={closeEditor}>
      <div className="accounts-dialog-body">{feedback}
        {tab==='accounts' ? <NewAccountForm organizations={organizations} busy={busy} close={closeEditor} action={action}/> :
          <OrganizationForm busy={busy} close={closeEditor} save={async draft => {
            if (await action(() => api('/users/companies', { method: 'POST', body: draft }), 'Organisasi ditambahkan.')) closeEditor();
          }}/>}
      </div>
    </WorkspaceDialog>}
    {selectedOrg && <WorkspaceDialog title={selectedOrg.name} titleId="accounts-org-heading" busy={busy} close={closeEditor}>
      {hasLicense && <Tabs id="accounts-org-editor" label="Pengaturan organisasi" tabs={organizationTabs}
        value={organizationEditor} change={next => { if (!busy) { setOrganizationEditor(next); clearFeedback(); } }}/>}
      <div className="accounts-dialog-body" id="accounts-org-editor-panel" role={hasLicense ? 'tabpanel' : undefined}
        aria-labelledby={hasLicense ? 'accounts-org-editor-'+organizationEditor : undefined}>
        {feedback}
        {organizationEditor==='identity' ? <OrganizationForm key={selectedOrg.id} org={selectedOrg} busy={busy} close={closeEditor}
          save={async ({ name, nib, office_address, public_phone }) => {
            if (await action(() => api('/users/companies/'+selectedOrg.id+'/identity', { method: 'PATCH',
              body: { name, nib, office_address, public_phone },
            }), 'Identitas organisasi disimpan.')) closeEditor();
          }}/> : <div className="accounts-license-editor">
          <p className="accounts-hint">Direktori publik menampilkan penyelenggara Riau dengan izin terverifikasi dan masih berlaku.</p>
          <LicenseEditor key={selectedOrg.id} org={selectedOrg} save={async (id,data) => {
            if (await action(() => api('/users/companies/'+id, { method: 'PATCH', body: data }), 'Verifikasi izin disimpan.')) closeEditor();
          }}/>
        </div>}
      </div>
    </WorkspaceDialog>}
  </section>;
}
