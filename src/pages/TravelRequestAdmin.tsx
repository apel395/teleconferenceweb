import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Copy, Eye, RefreshCw, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { IconButton } from '../components/IconButton';
import { useAuth } from '../hooks/useAuth';
import { api } from '../lib/api';
import { kanwilReceiptMessage, kanwilWhatsAppUrl } from '../lib/kanwilWhatsApp';
import { displayTime, safeDrive } from '../lib/operations';
import { StatusBadge, Tabs, WorkspaceDialog, useNarrowDirectory } from './OrganizationAccounts';
import { intakeFields, requestStatuses, type TravelRequest } from './TravelAccountRequest';
import { ActionFeedback } from './UmrahTravelPages';
import './travel-request-admin.css';

type QueueRow = Pick<TravelRequest, 'id'|'reference'|'company_name'|'organization_type'|'path'|'status'> & {created_at?: string};
type Queue = { requests: QueueRow[]; total: number };
type Detail = TravelRequest & {created_at?: string; updated_at?: string};
type Credentials = { email: string; password: string };
type ReviewResult = { request?: Detail; needs_verification_source?: boolean; credentials?: Credentials };
type Score = TravelRequest['assessment'][number];
type ReviewTab = 'review' | 'documents';
type Action = keyof typeof actionLabels;

const actionLabels = {
  IN_REVIEW: 'Mulai pemeriksaan',
  NEEDS_REVISION: 'Minta perbaikan',
  REJECTED: 'Tolak',
  SCHEDULE_VISIT: 'Jadwalkan visitasi',
  ASSESS: 'Simpan hasil visitasi',
  APPROVE: 'Setujui berkas untuk proses akun',
  APPROVE_ACCOUNT: 'Setujui dan buat akun',
};
const currentStep: Record<string,string> = {
  SUBMITTED: 'Kanwil · mulai pemeriksaan',
  IN_REVIEW: 'Kanwil · periksa data dan dokumen',
  NEEDS_REVISION: 'Pemohon · lengkapi perbaikan',
  VISIT_SCHEDULED: 'Kanwil · lakukan visitasi dan simpan hasil',
  VISIT_COMPLETED: 'Kanwil · tinjau hasil visitasi',
  APPROVED: 'Admin Kanwil · buat akun',
  REJECTED: 'Pengajuan selesai',
  ACCOUNT_CREATED: 'Akun tersedia',
};
const tabs = [{id:'review',label:'Pemeriksaan'}, {id:'documents',label:'Data & berkas'}] as const;
const requestIdFormat = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const pageSize = 50;
const emptyScores: Score[] = [{label:'',score:0,max:0}];

function reviewActions(request: Detail, admin: boolean): Action[] {
  const {status,path} = request;
  const actions: Action[] = [];
  const canCreate = status==='APPROVED'
    || (path==='LICENSED' && ['SUBMITTED','IN_REVIEW'].includes(status))
    || (path==='UNLICENSED' && status==='VISIT_COMPLETED');
  if (admin && canCreate) actions.push('APPROVE_ACCOUNT');
  if (status==='SUBMITTED' || status==='NEEDS_REVISION') actions.push('IN_REVIEW');
  if (status==='IN_REVIEW') actions.push(path==='LICENSED' ? 'APPROVE' : 'SCHEDULE_VISIT');
  if (status==='VISIT_SCHEDULED') actions.push('ASSESS','SCHEDULE_VISIT');
  if (status==='VISIT_COMPLETED') actions.push('APPROVE');
  if (!['REJECTED','ACCOUNT_CREATED'].includes(status)) actions.push('NEEDS_REVISION','REJECTED');
  return actions;
}

function RequestStatus({status}: {status: string}) {
  return <StatusBadge active={status==='ACCOUNT_CREATED'||status==='APPROVED'}>{requestStatuses[status] || status}</StatusBadge>;
}

function VisitAssessment({scores, setScores, grade, setGrade, reference, setReference}: {
  scores: Score[]; setScores: (scores: Score[]) => void;
  grade: string; setGrade: (grade: string) => void;
  reference: string; setReference: (reference: string) => void;
}) {
  function updateScore(index: number, update: Partial<Score>) {
    setScores(scores.map((score,i) => index===i ? {...score,...update} : score));
  }
  return <>
    <p className="accounts-hint">Gunakan butir penilaian dan akreditasi dari instrumen resmi.</p>
    {scores.map((score,i) => <div className="intake-score-fields" key={i}>
      <label>Butir penilaian {i+1}<input required maxLength={300} value={score.label}
        onChange={event => updateScore(i,{label:event.target.value})}/></label>
      <label>Nilai<input required type="number" min="0" max={score.max} step="any" value={score.score}
        onChange={event => updateScore(i,{score:Number(event.target.value)})}/></label>
      <label>Nilai maksimal<input required type="number" min="0.01" step="any" value={score.max}
        onChange={event => updateScore(i,{max:Number(event.target.value)})}/></label>
    </div>)}
    <button type="button" className="accounts-button" disabled={scores.length>=100}
      onClick={() => setScores([...scores,{label:'',score:0,max:0}])}>Tambah butir penilaian</button>
    <label>Akreditasi yang disahkan<select aria-label="Akreditasi yang disahkan" required value={grade} onChange={event => setGrade(event.target.value)}>
      <option value="">Pilih A–E</option>{['A','B','C','D','E'].map(value => <option key={value}>{value}</option>)}
    </select></label>
    <label>Referensi instrumen / berita acara<input required maxLength={2000} value={reference}
      onChange={event => setReference(event.target.value)}/></label>
  </>;
}

function RequestDocuments({request}: {request: Detail}) {
  const drive = safeDrive(request.form_data.drive_url);
  const sections = [
    {label:'Identitas travel', fields:intakeFields.slice(0,5)},
    {label:'Penanggung jawab akun', fields:intakeFields.slice(5,9)},
    {label:'Legalitas', fields:intakeFields.slice(9).filter(([key]) => key!=='drive_url')},
  ];
  return <div className="intake-document-groups">
    {drive && <a className="accounts-button" href={drive} target="_blank" rel="noopener noreferrer">Buka berkas travel</a>}
    {sections.map(section => <section className="intake-summary" key={section.label}>
      <h3>{section.label}</h3>
      <dl>{section.fields.map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{request.form_data[key] || '—'}</dd></div>)}</dl>
    </section>)}
  </div>;
}

function RequestSummary({request}: {request: Detail}) {
  return <section className="intake-summary" aria-label="Ringkasan pemeriksaan">
    <dl>
      <div><dt>Tindakan berikutnya</dt><dd>{currentStep[request.status] || 'Periksa status pengajuan'}</dd></div>
      {request.created_at && <div><dt>Diterima</dt><dd>{displayTime(request.created_at)}</dd></div>}
      {request.updated_at && <div><dt>Pembaruan terakhir</dt><dd>{displayTime(request.updated_at)}</dd></div>}
      <div><dt>Jadwal visitasi</dt><dd>{request.visit_at ? displayTime(request.visit_at) : 'Belum dijadwalkan'}</dd></div>
      {request.visit_location && <div><dt>Lokasi visitasi</dt><dd>{request.visit_location}</dd></div>}
      <div><dt>Catatan pemeriksaan</dt><dd>{request.review_notes || '—'}</dd></div>
      {request.grade && <div><dt>Akreditasi</dt><dd>{request.grade} · {request.assessment_reference}</dd></div>}
    </dl>
    {request.grade && request.assessment?.length>0 && <ul>
      {request.assessment.map((score,i) => <li key={i}>{score.label}: {score.score}/{score.max}</li>)}
    </ul>}
  </section>;
}

function ReviewForm({request, admin, busy, save}: {
  request: Detail; admin: boolean; busy: boolean;
  save: (path: string, method: 'POST'|'PATCH', body: Record<string,unknown>) => Promise<ReviewResult | undefined>;
}) {
  const actions = reviewActions(request,admin);
  const [action,setAction] = useState<Action|''>(actions[0] || '');
  const [notes,setNotes] = useState('');
  const [visit,setVisit] = useState('');
  const [location,setLocation] = useState(request.visit_location || '');
  const [scores,setScores] = useState(request.assessment?.length ? request.assessment : emptyScores);
  const [grade,setGrade] = useState(request.grade || '');
  const [reference,setReference] = useState(request.assessment_reference || '');
  const [source,setSource] = useState('');
  const [needsSource,setNeedsSource] = useState(false);
  if (!actions.length) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !action || !actions.includes(action)) return;
    const endpoint = '/travel-requests/'+request.id;
    if (action==='APPROVE_ACCOUNT') {
      const result = await save(endpoint+'/approve-account','POST',{version:request.version,notes,verification_source:source});
      if (result?.needs_verification_source) setNeedsSource(true);
      return;
    }
    await save(endpoint,'PATCH',{
      version:request.version, action, notes,
      visit_at: visit ? visit+':00+07:00' : undefined, visit_location:location,
      assessment:scores, grade, assessment_reference:reference,
    });
  }

  return <form onSubmit={event => void submit(event)}>
    <fieldset className="accounts-fields" disabled={busy}>
      <label>Tindakan<select aria-label="Tindakan pengajuan akun" value={action} required onChange={event => setAction(event.target.value as Action|'')}>
        <option value="">Pilih tindakan</option>{actions.map(key => <option key={key} value={key}>{actionLabels[key]}</option>)}
      </select></label>
      {action==='SCHEDULE_VISIT' && <>
        <label>Tanggal dan jam visitasi (WIB)<input required type="datetime-local" value={visit} onChange={event => setVisit(event.target.value)}/></label>
        <label>Lokasi visitasi<input required maxLength={2000} value={location} onChange={event => setLocation(event.target.value)}/></label>
      </>}
      {action==='ASSESS' && <VisitAssessment {...{scores,setScores,grade,setGrade,reference,setReference}}/>}
      {action==='APPROVE_ACCOUNT' && <>
        <p className="accounts-hint">Akun menggunakan email pengajuan. Periksa berkas serta izin resmi sebelum membuat akun.</p>
        {needsSource && <label>Tautan sumber resmi verifikasi izin *
          <input type="url" required maxLength={2000} aria-label="Tautan sumber resmi verifikasi izin *" aria-describedby="travel-verification-source-help"
            value={source} onChange={event => setSource(event.target.value)}/>
          <small id="travel-verification-source-help">Gunakan sumber resmi yang dapat diakses publik. Tautan akan tampil di direktori travel.</small>
        </label>}
      </>}
      <label>{action==='APPROVE_ACCOUNT' ? 'Catatan pemeriksaan (opsional)' : 'Catatan pemeriksaan untuk pemohon *'}
        <textarea rows={3} required={action!=='APPROVE_ACCOUNT'} maxLength={4000} value={notes}
          onChange={event => setNotes(event.target.value)}/>
      </label>
    </fieldset>
    <div className="accounts-form-actions">
      <button className="accounts-button accounts-primary" disabled={busy || !action || (action!=='APPROVE_ACCOUNT'&&!notes.trim())}>
        {action==='APPROVE_ACCOUNT' ? 'Setujui dan buat akun' : 'Simpan tindakan pengajuan akun'}
      </button>
    </div>
  </form>;
}

function AccountCredentials({credentials}: {credentials: Credentials}) {
  const [copyStatus,setCopyStatus] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText('Email: '+credentials.email+'\nKata sandi awal: '+credentials.password);
      setCopyStatus('Informasi akun tersalin');
    } catch {
      setCopyStatus('Salin email dan kata sandi secara manual.');
    }
  }
  return <section className="intake-credentials" aria-label="Informasi akun baru">
    <h3>Akun travel berhasil dibuat</h3>
    <p className="accounts-hint">Kata sandi awal hanya ditampilkan di sini. Sampaikan secara privat kepada penanggung jawab.</p>
    <dl><div><dt>Email</dt><dd>{credentials.email}</dd></div><div><dt>Kata sandi awal</dt><dd><code>{credentials.password}</code></dd></div></dl>
    <button type="button" className="accounts-button" onClick={() => void copy()}><Copy size={15} aria-hidden="true"/>Salin informasi akun</button>
    <span role="status">{copyStatus}</span>
  </section>;
}

export function TravelRequestAdmin() {
  const {user} = useAuth();
  const narrow = useNarrowDirectory();
  const [params,setParams] = useSearchParams();
  const searchText = params.get('q') || '';
  const filter = params.get('status') || '';
  const status = Object.prototype.hasOwnProperty.call(requestStatuses,filter) ? filter : '';
  const parsedPage = Number(params.get('page') || 1);
  const page = Number.isSafeInteger(parsedPage) && parsedPage>0 && parsedPage<=10000 ? parsedPage : 1;
  const rawId = params.get('request') || '';
  const selected = requestIdFormat.test(rawId) ? rawId : '';
  const listParams = new URLSearchParams({page:String(page)});
  if (status) listParams.set('status',status);
  if (searchText) listParams.set('q',searchText);
  const listKey = listParams.toString();

  const [search,setSearch] = useState(searchText);
  const [queue,setQueue] = useState<(Queue & { key: string }) | null>(null);
  const [loading,setLoading] = useState(true);
  const [listError,setListError] = useState('');
  const [reload,setReload] = useState(0);
  const [detailReload,setDetailReload] = useState(0);
  const [detail,setDetail] = useState<Detail | null>(null);
  const [detailLoading,setDetailLoading] = useState(false);
  const [detailError,setDetailError] = useState('');
  const [message,setMessage] = useState('');
  const [credentials,setCredentials] = useState<Credentials | null>(null);
  const [tab,setTab] = useState<ReviewTab>('review');
  const [busy,setBusy] = useState(false);
  const saving = useRef(false);
  const panel = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const activeRequest = useRef(selected);
  useLayoutEffect(() => { activeRequest.current=selected; },[selected]);

  useEffect(() => { setSearch(searchText); },[searchText]);
  useEffect(() => {
    let current=true;
    setLoading(true);
    setListError('');
    api<Queue>('/travel-requests?'+listKey).then(result => {
      if (current) setQueue({...result,key:listKey});
    }).catch((failure:Error) => {
      if (current) setListError(failure.message);
    }).finally(() => { if (current) setLoading(false); });
    return () => { current=false; };
  },[listKey,reload]);

  useEffect(() => {
    let current=true;
    setDetail(null);
    setDetailError('');
    setMessage('');
    setCredentials(null);
    setTab('review');
    if (!selected) return;
    setDetailLoading(true);
    api<{request: Detail}>('/travel-requests/'+selected)
      .then(result => { if (current) setDetail(result.request); })
      .catch((failure:Error) => { if (current) setDetailError(failure.message); })
      .finally(() => { if (current) setDetailLoading(false); });
    return () => { current=false; };
  },[selected,detailReload]);

  useEffect(() => {
    if (selected&&!narrow) panel.current?.focus({preventScroll:true});
  },[selected,narrow]);

  function updateParams(values: Record<string,string>, replace = true) {
    if (saving.current) return;
    const next = new URLSearchParams(params);
    for (const [key,value] of Object.entries(values)) {
      if (value) next.set(key,value);
      else next.delete(key);
    }
    if (next.toString()!==params.toString()) setParams(next,{replace,state:{preserveScroll:true}});
  }

  function close() {
    if (saving.current) return;
    setCredentials(null);
    updateParams({request:''});
    requestAnimationFrame(() => {
      const target=trigger.current;
      if (target?.isConnected) target.focus({preventScroll:true});
      else searchInput.current?.focus({preventScroll:true});
    });
  }

  async function save(endpoint:string,method:'POST'|'PATCH',body:Record<string,unknown>) {
    if (saving.current) return;
    saving.current=true;
    setBusy(true);
    setDetailError('');
    setMessage('');
    try {
      const result=await api<ReviewResult>(endpoint,{method,body});
      if (result.needs_verification_source) return activeRequest.current===selected ? result : undefined;
      if (!result.request) throw Error('Hasil pemeriksaan belum tersedia. Muat ulang pengajuan.');
      setReload(value => value+1);
      if (activeRequest.current!==selected) return;
      setDetail(result.request);
      setCredentials(result.credentials || null);
      setMessage(result.credentials ? 'Akun travel berhasil dibuat.' : 'Tindakan pengajuan disimpan.');
      return result;
    } catch (failure) {
      if (activeRequest.current===selected) setDetailError(failure instanceof Error ? failure.message : 'Tindakan belum dapat disimpan.');
    } finally {
      saving.current=false;
      setBusy(false);
    }
  }

  const shown = detail?.id===selected ? detail : null;
  const rows = queue?.key===listKey ? queue.requests : [];
  const total = queue?.key===listKey ? queue.total : 0;
  const rowStart = rows.length ? (page-1)*pageSize+1 : 0;
  const rowEnd = rows.length ? rowStart+rows.length-1 : 0;
  const phoneMessage = shown && kanwilWhatsAppUrl(shown.form_data.contact_phone,kanwilReceiptMessage({
    service:'Pengajuan Akun Travel', reference:shown.reference, trackingType:'travel-account',
    name:shown.form_data.contact_name || shown.company_name, status:requestStatuses[shown.status] || shown.status,
    schedule:shown.visit_at ? displayTime(shown.visit_at) : null,
    nextStep:shown.review_notes || 'Silakan pantau status pengajuan akun.',
  }));
  const detailContents = <>
    <div className="accounts-editor-body">
      <ActionFeedback error={detailError} message={message}/>
      {!shown && detailLoading && <p role="status">Memuat rincian pengajuan…</p>}
      {!shown && detailError && <button type="button" className="accounts-button"
        onClick={() => setDetailReload(value => value+1)}>Muat ulang rincian</button>}
      {shown && <div className="intake-profile">
        <div><h3>{shown.reference}</h3><p>{shown.company_name} · {shown.organization_type}</p></div>
        <RequestStatus status={shown.status}/>
      </div>}
    </div>
    {shown && <>
      {credentials && <AccountCredentials credentials={credentials}/>}
      <Tabs id="intake-editor" label="Rincian pengajuan" tabs={tabs} value={tab} change={setTab}/>
      <div className="accounts-editor-body" id="intake-editor-panel" role="tabpanel" aria-labelledby={'intake-editor-'+tab}>
        <div hidden={tab!=='review'}>
          <RequestSummary request={shown}/>
          <ReviewForm key={shown.id+'-'+shown.version} request={shown} admin={user?.role==='admin'} busy={busy} save={save}/>
          {phoneMessage && <div className="intake-contact">
            <a className="accounts-button" href={phoneMessage} target="_blank" rel="noopener noreferrer">Kirim WhatsApp ke pemohon</a>
            <small>Template memakai status, catatan, dan jadwal yang sudah disimpan.</small>
          </div>}
        </div>
        {tab==='documents' && <RequestDocuments request={shown}/>}
      </div>
    </>}
  </>;

  return <section className="accounts-workspace intake-workspace" aria-label="Pengajuan akun travel dan visitasi">
    <div className="accounts-page-heading">
      <h2>Pengajuan Akun Travel &amp; Visitasi</h2>
      <button className="accounts-button" type="button" disabled={loading} onClick={() => setReload(value => value+1)}>
        <RefreshCw size={16} aria-hidden="true"/>Muat ulang antrean
      </button>
    </div>
    <ActionFeedback error={listError} message=""/>
    <div className={'accounts-layout'+(selected&&!narrow?' accounts-layout-editing intake-layout-editing':'')}>
      <section className="accounts-surface" aria-label="Antrean pengajuan akun travel">
        <form className="accounts-toolbar intake-toolbar" onSubmit={event => {
          event.preventDefault();
          updateParams({q:search.trim(),page:'',request:''});
        }}>
          <label className="accounts-search"><Search size={16} aria-hidden="true"/>
            <input ref={searchInput} type="search" aria-label="Cari pengajuan" placeholder="Nama travel, referensi, atau NIB"
              value={search} maxLength={120} onChange={event => setSearch(event.target.value)}/>
          </label>
          <button className="accounts-button" type="submit">Cari</button>
          <select aria-label="Filter status pengajuan" value={status} onChange={event => updateParams({status:event.target.value,page:'',request:''})}>
            <option value="">Semua status</option>
            {Object.entries(requestStatuses).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </form>
        <div className="accounts-table-wrap"><table className="accounts-table intake-queue-table">
          <thead><tr><th>Travel / referensi</th><th className="intake-queue-path">Jalur</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.id} data-selected={selected===row.id}>
            <td><strong>{row.company_name}</strong><small>{row.reference}</small></td>
            <td className="intake-queue-path">{row.path==='LICENSED' ? 'Sudah berizin' : 'Belum berizin'}</td>
            <td><RequestStatus status={row.status}/></td>
            <td><IconButton className="accounts-icon" label="Lihat pengajuan akun" disabled={busy}
              aria-expanded={selected===row.id} aria-controls={selected===row.id?'intake-editor-panel':undefined}
              onClick={event => { trigger.current=event.currentTarget; updateParams({request:row.id},false); }}>
              <Eye size={16} aria-hidden="true"/>
            </IconButton></td>
          </tr>)}
          {!rows.length && <tr><td colSpan={4} className="accounts-empty">
            {loading ? 'Memuat pengajuan…' : listError ? 'Antrean belum dapat dimuat.' :
              searchText || status ? 'Tidak ada pengajuan yang sesuai filter.' : 'Belum ada pengajuan akun.'}
          </td></tr>}</tbody>
        </table></div>
        <div className="accounts-table-footer intake-queue-footer">
          <span aria-live="polite">{total ? `${rowStart}–${rowEnd} dari ${total} pengajuan` : '0 pengajuan'}</span>
          <div>
            {(status || searchText) && <button type="button" onClick={() => updateParams({q:'',status:'',page:'',request:''})}>Reset filter</button>}
            <button type="button" disabled={loading || page===1} onClick={() => updateParams({page:String(page-1),request:''})}>Sebelumnya</button>
            <button type="button" disabled={loading || page*pageSize>=total} onClick={() => updateParams({page:String(page+1),request:''})}>Berikutnya</button>
          </div>
        </div>
      </section>
      {selected && !narrow && <aside className="accounts-surface accounts-editor" ref={panel} tabIndex={-1} aria-labelledby="intake-detail"
        onKeyDown={event => { if (event.key==='Escape') close(); }}>
        <div className="accounts-editor-heading"><h3 id="intake-detail">Rincian pengajuan akun</h3>
          <IconButton className="accounts-icon" label="Tutup rincian" onClick={close} disabled={busy}><X size={16} aria-hidden="true"/></IconButton>
        </div>{detailContents}
      </aside>}
    </div>
    {selected && narrow && <WorkspaceDialog title="Rincian pengajuan akun" titleId="intake-detail" close={close} side busy={busy} closeLabel="Tutup rincian">
      {detailContents}
    </WorkspaceDialog>}
  </section>;
}
