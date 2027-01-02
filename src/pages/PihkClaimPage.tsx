import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ClipboardPaste, Eye, Pencil, RefreshCw, Search, X} from 'lucide-react';
import {api,invalidateApiCache} from '../lib/api';
import {safeDrive,displayTime} from '../lib/operations';
import {useAuth} from '../hooks/useAuth';
import {IconButton} from '../components/IconButton';
import {ActionFeedback} from './UmrahTravelPages';
import {StatusBadge,WorkspaceDialog,useNarrowDirectory} from './OrganizationAccounts';
import './pihk-claim-inbox.css';

type Claim={id:string;reference:string;company_id:string;company_name:string;nib:string;license_number:string;license_drive_url:string;guarantee_drive_url:string;status:string;review_notes:string;version:number;created_at:string;updated_at:string;reviewed_at:string|null};
type Org={id:string;name:string;organization_type:string;nib:string};
type ClaimForm={license_number:string;license_drive_url:string;guarantee_drive_url:string};
const emptyForm:ClaimForm={license_number:'',license_drive_url:'',guarantee_drive_url:''};
export const pihkStatusLabels:Record<string,string>={
 SUBMITTED:'Menunggu pemeriksaan',
 IN_REVIEW:'Sedang diperiksa',
 NEEDS_REVISION:'Perlu perbaikan',
 REJECTED:'Ditolak',
 APPROVED:'Disetujui — organisasi kini terdaftar sebagai PIHK',
};
const reviewActions=(status:string)=>{
 if(status==='SUBMITTED')return ['IN_REVIEW','NEEDS_REVISION','REJECTED','APPROVE'];
 if(status==='IN_REVIEW')return ['NEEDS_REVISION','REJECTED','APPROVE'];
 return [];
};
const actionLabels:Record<string,string>={
 IN_REVIEW:'Mulai pemeriksaan',
 NEEDS_REVISION:'Minta perbaikan',
 REJECTED:'Tolak klaim',
 APPROVE:'Setujui kenaikan menjadi PIHK',
};

export default function PihkClaimPage(){
 const {user}=useAuth();
 const admin=user?.role==='admin',operator=user?.role==='operator',staff=admin||operator;
 return staff ? <ClaimInbox admin={admin}/> : <TravelClaimPage/>;
}

function TravelClaimPage(){
 const [claims,setClaims]=useState<Claim[]>([]),[org,setOrg]=useState<Org|null>(null),[form,setForm]=useState<ClaimForm>(emptyForm),[revision,setRevision]=useState<Claim|null>(null),[detail,setDetail]=useState<Claim|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function load(){
  setLoading(true);
  try{
   const [claimData,profile]=await Promise.all([
    api<{claims:Claim[]}>('/portal/pihk-claims',{cache:'no-store'}),
    api<{organization?:Org}>('/portal/profile',{cache:'no-store'}),
   ]);
   setClaims(claimData.claims||[]);
   setOrg(profile.organization||null);
   setError('');
  }catch(e){setError((e as Error).message)}
  finally{setLoading(false)}
 }
 useEffect(()=>{void load();},[]);
 function set(k:keyof ClaimForm,v:string){setForm(f=>({...f,[k]:v}))}
 async function paste(field:'license_drive_url'|'guarantee_drive_url'){
  try{
   if(!navigator.clipboard?.readText)throw Error('unsupported');
   const value=(await navigator.clipboard.readText()).trim();
   if(!/^https:\/\/(drive|docs)\.google\.com\//i.test(value))throw Error('invalid');
   set(field,value);setError('');
  }catch{setError('Tautan tidak tersedia di clipboard atau akses ditolak. Tempel tautan Google Drive secara manual.')}
 }
 async function submit(e:React.FormEvent){
  e.preventDefault();if(busy||!revision&&(!org||org.organization_type!=='PPIU'))return;
  setBusy(true);setError('');setMessage('');
  try{
   if(revision){
    await api('/portal/pihk-claims/'+revision.id,{method:'PATCH',body:{...form,version:revision.version}});
    setMessage('Perbaikan klaim PIHK dikirim. Tunggu pemeriksaan Admin Kanwil.');
   }else{
    await api('/portal/pihk-claims',{method:'POST',body:form});
    setMessage('Klaim PIHK dikirim. Tunggu pemeriksaan Admin Kanwil.');
   }
   setForm(emptyForm);setRevision(null);invalidateApiCache();await load();
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 function open(c:Claim){
  setDetail(c);
  setError('');setMessage('');
 }
 function startRevision(c:Claim){
  setRevision(c);setForm({license_number:c.license_number,license_drive_url:c.license_drive_url,guarantee_drive_url:c.guarantee_drive_url});
  setDetail(null);setError('');setMessage('');window.scrollTo({top:0,behavior:'smooth'});
 }
 const active=claims.find(c=>['SUBMITTED','IN_REVIEW'].includes(c.status));
 const needsFix=claims.find(c=>c.status==='NEEDS_REVISION');
 const canCreate=org?.organization_type==='PPIU'&&!active&&(!needsFix||!!revision);
 const showForm=canCreate||!!revision;
 return <div className="managed-form pihk-claim-page">
  <div className="dash-page-head">
   <div>
    <h1>Klaim PIHK</h1>
    <p>Ajukan kenaikan penyelenggara dari PPIU menjadi PIHK. Kenaikan tersedia setelah akun PPIU terdaftar dan izinnya terverifikasi.</p>
   </div>
   <IconButton label="Muat ulang klaim PIHK" disabled={loading||busy} onClick={()=>{invalidateApiCache();void load()}}><RefreshCw size={16} aria-hidden="true"/></IconButton>
  </div>
  <ActionFeedback error={error} message={message}/>
  {org&&<section className="dash-panel spaced-panel" aria-label="Identitas organisasi">
   <h2>{org.name}</h2>
   <p>Status organisasi saat ini: <strong>{org.organization_type}</strong> · NIB {org.nib}</p>
   {org.organization_type==='PIHK'&&<p>Organisasi sudah terdaftar sebagai PIHK, sehingga tidak memerlukan klaim baru.</p>}
   {org.organization_type==='PPIU'&&<p>Setelah klaim disetujui Admin Kanwil, klasifikasi organisasi berubah menjadi PIHK. Akun, riwayat pengajuan, dan data pelacakan tetap dipertahankan.</p>}
  </section>}
  {showForm&&<form className="dash-panel spaced-panel" onSubmit={submit}>
   <h2>{revision?'Perbaiki klaim '+revision.reference:'Ajukan klaim PIHK'}</h2>
   <p>Lengkapi tepat tiga data berikut. Nomor surat izin PIHK dan tautan Google Drive harus dapat diperiksa Admin Kanwil.</p>
   <fieldset disabled={busy||loading}>
    {revision?.review_notes&&<p role="status">Catatan Admin Kanwil: {revision.review_notes}</p>}
    <label>Nomor surat izin PIHK *<input required maxLength={150} value={form.license_number} onChange={e=>set('license_number',e.target.value)}/></label>
    <label>Link Google Drive surat izin PIHK *<input required type="url" maxLength={2000} value={form.license_drive_url} onChange={e=>set('license_drive_url',e.target.value)}/></label>
    <div className="airport-actions">
     <IconButton label="Tempel tautan surat izin PIHK" className="btn light sm" disabled={busy} onClick={()=>void paste('license_drive_url')}><ClipboardPaste size={15} aria-hidden="true"/></IconButton>
     <small>Gunakan tautan Google Drive/Docs berbagi lihat.</small>
    </div>
    <label>Link Google Drive surat bank garansi *<input required type="url" maxLength={2000} value={form.guarantee_drive_url} onChange={e=>set('guarantee_drive_url',e.target.value)}/></label>
    <div className="airport-actions">
     <IconButton label="Tempel tautan surat bank garansi" className="btn light sm" disabled={busy} onClick={()=>void paste('guarantee_drive_url')}><ClipboardPaste size={15} aria-hidden="true"/></IconButton>
     <small>Gunakan tautan Google Drive/Docs berbagi lihat.</small>
    </div>
    <div className="airport-actions">
     <button className="btn primary" disabled={busy||loading}>{busy?'Mengirim…':revision?'Kirim perbaikan klaim':'Kirim klaim PIHK'}</button>
     {revision&&<button type="button" className="btn light" disabled={busy} onClick={()=>{setRevision(null);setForm(emptyForm);setError('')}}>Batal</button>}
    </div>
   </fieldset>
  </form>}
  {org?.organization_type==='PPIU'&&!showForm&&<section className="dash-panel spaced-panel">
   {loading?<p role="status">Memuat klaim PIHK…</p>:needsFix?<><h2>Klaim PIHK perlu perbaikan</h2><p>Admin Kanwil meminta perbaikan atas klaim {needsFix.reference}. Buka perbaikan untuk melengkapi tiga data yang diminta.</p><IconButton label="Perbaiki klaim PIHK" className="btn primary" onClick={()=>startRevision(needsFix)}><Pencil size={16} aria-hidden="true"/></IconButton></>:active?<><h2>Klaim PIHK sedang diproses</h2><p>Klaim {active.reference} berstatus {pihkStatusLabels[active.status]}. Pantau halaman ini setelah Admin Kanwil menyelesaikan pemeriksaan.</p></>:<p>Belum ada klaim PIHK aktif.</p>}
  </section>}
  <section className="dash-panel spaced-panel" aria-label="Daftar klaim PIHK">
   <h2>Riwayat klaim PIHK</h2>
   {loading?<p role="status">Memuat klaim PIHK…</p>:!claims.length?<p>Belum ada klaim PIHK.</p>:<div className="table-wrap-live"><table className="table-live"><thead><tr><th>Referensi</th><th>Status</th><th>Diperbarui</th><th>Aksi</th></tr></thead><tbody>
    {claims.map(c=><tr key={c.id}><td><strong>{c.reference}</strong><small>{c.license_number}</small></td><td>{pihkStatusLabels[c.status]||c.status}</td><td>{displayTime(c.updated_at)}</td><td><IconButton label={`Lihat klaim ${c.reference}`} className="btn light sm" disabled={busy} onClick={()=>open(c)}><Eye size={15} aria-hidden="true"/></IconButton></td></tr>)}
   </tbody></table></div>}
  </section>
  {detail&&<section className="dash-panel spaced-panel" aria-label="Rincian klaim PIHK">
   <div className="dash-panel-head"><div><h2>{detail.reference}</h2><p>{detail.company_name} · NIB {detail.nib} · {pihkStatusLabels[detail.status]||detail.status}</p></div><IconButton label="Tutup rincian klaim" disabled={busy} onClick={()=>setDetail(null)}><X size={16} aria-hidden="true"/></IconButton></div>
   <dl className="manifest-details">
    <div><dt>Nomor surat izin PIHK</dt><dd>{detail.license_number}</dd></div>
    <div><dt>Link Google Drive surat izin PIHK</dt><dd>{safeDrive(detail.license_drive_url)?<a href={safeDrive(detail.license_drive_url)!} target="_blank" rel="noopener noreferrer">Buka surat izin PIHK</a>:detail.license_drive_url}</dd></div>
    <div><dt>Link Google Drive surat bank garansi</dt><dd>{safeDrive(detail.guarantee_drive_url)?<a href={safeDrive(detail.guarantee_drive_url)!} target="_blank" rel="noopener noreferrer">Buka surat bank garansi</a>:detail.guarantee_drive_url}</dd></div>
   </dl>
   {detail.review_notes&&<p>Catatan pemeriksaan: {detail.review_notes}</p>}
   {detail.status==='NEEDS_REVISION'&&<IconButton label="Perbaiki klaim PIHK" className="btn primary" disabled={busy} onClick={()=>startRevision(detail)}><Pencil size={16} aria-hidden="true"/></IconButton>}
  </section>}
 </div>;
}

function ClaimBadge({status}: {status: string}) {
 return <StatusBadge active={status==='APPROVED'}>{status==='APPROVED' ? 'Disetujui' : pihkStatusLabels[status] || status}</StatusBadge>;
}

function EvidenceLink({url,label}: {url: string; label: string}) {
 const href=safeDrive(url);
 return href ? <a href={href} target="_blank" rel="noopener noreferrer">{label}</a>
  : <span>Tautan dokumen tidak tersedia atau tidak valid.</span>;
}

function ClaimReviewForm({claim,busy,save}: {
 claim: Claim; busy: boolean; save: (action: string, notes: string) => Promise<void>;
}) {
 const actions=reviewActions(claim.status);
 const [action,setAction]=useState(claim.status==='IN_REVIEW'?'APPROVE':'IN_REVIEW');
 const [notes,setNotes]=useState('');
 const needsNotes=['NEEDS_REVISION','REJECTED'].includes(action);
 function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if(!busy&&actions.includes(action)&&(!needsNotes||notes.trim()))void save(action,notes.trim());
 }
 return <form onSubmit={submit}>
  <fieldset className="accounts-fields" disabled={busy}>
   <label>Tindakan pemeriksaan klaim<select aria-label="Tindakan pemeriksaan klaim" required value={action}
    onChange={event=>setAction(event.target.value)}>
    {actions.map(key=><option key={key} value={key}>{actionLabels[key]}</option>)}
   </select></label>
   <label>Catatan pemeriksaan {needsNotes?'*':'(opsional)'}
    <textarea required={needsNotes} rows={3} maxLength={4000} value={notes} onChange={event=>setNotes(event.target.value)}/>
   </label>
   {action==='APPROVE'&&<p className="accounts-hint">Persetujuan mengubah klasifikasi organisasi dari PPIU menjadi PIHK dan menetapkan nomor surat izin PIHK sebagai izin terverifikasi.</p>}
  </fieldset>
  <div className="accounts-form-actions">
   <button className="accounts-button accounts-primary" disabled={busy || (needsNotes&&!notes.trim())}>
    {busy?'Menyimpan…':'Simpan pemeriksaan klaim'}
   </button>
  </div>
 </form>;
}

async function fetchInbox() {
 const result=await api<{claims: Claim[]}>('/portal/pihk-claims',{cache:'no-store'});
 return result.claims || [];
}

function ClaimInbox({admin}: {admin: boolean}) {
 const narrow=useNarrowDirectory();
 const [claims,setClaims]=useState<Claim[]>([]);
 const [selectedId,setSelectedId]=useState<string|null>(null);
 const [query,setQuery]=useState('');
 const [status,setStatus]=useState('');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [reload,setReload]=useState(0);
 const [listError,setListError]=useState('');
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const saving=useRef(false);
 const panel=useRef<HTMLElement>(null);
 const trigger=useRef<HTMLButtonElement|null>(null);
 const search=useRef<HTMLInputElement>(null);

 useEffect(()=>{
  let active=true;
  setLoading(true);
  setListError('');
  fetchInbox().then(rows=>{if(active)setClaims(rows);})
   .catch((failure:Error)=>{if(active)setListError(failure.message);})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[reload]);

 useEffect(()=>{
  if(selectedId&&!narrow)panel.current?.focus({preventScroll:true});
 },[selectedId,narrow]);

 function open(claim: Claim,button: HTMLButtonElement) {
  trigger.current=button;
  setError('');
  setMessage('');
  setSelectedId(claim.id);
 }
 function close() {
  if(saving.current)return;
  setSelectedId(null);
  setError('');
  setMessage('');
  requestAnimationFrame(()=>{
   if(trigger.current?.isConnected)trigger.current.focus({preventScroll:true});
   else search.current?.focus({preventScroll:true});
  });
 }
 async function review(claim: Claim,action: string,notes: string) {
  if(!admin||saving.current||!reviewActions(claim.status).includes(action))return;
  saving.current=true;
  setBusy(true);
  setError('');
  setMessage('');
  try {
   const result=await api<{claim:Claim}>('/portal/pihk-claims/'+claim.id+'/review',{
    method:'PATCH',body:{version:claim.version,action,notes},
   });
   setClaims(current=>current.map(row=>row.id===claim.id ? result.claim : row));
   invalidateApiCache();
   setMessage(action==='APPROVE'?'Klaim PIHK disetujui. Organisasi kini terdaftar sebagai PIHK.':'Tindakan pemeriksaan klaim PIHK disimpan.');
  }catch(failure){
   setError(failure instanceof Error ? failure.message : 'Keputusan klaim belum dapat disimpan.');
  }finally{
   saving.current=false;
   setBusy(false);
  }
 }

 const term=query.trim().toLowerCase();
 const filtered=claims.filter(claim=>(!status||claim.status===status)&&
  [claim.company_name,claim.reference,claim.nib,claim.license_number].join(' ').toLowerCase().includes(term));
 const detail=claims.find(claim=>claim.id===selectedId);
 const actions=detail ? reviewActions(detail.status) : [];
 const detailBody=detail&&<div className="accounts-editor-body pihk-editor-body">
  <ActionFeedback error={error} message={message}/>
  <div className="pihk-claim-profile">
   <div><h3>{detail.reference}</h3><p>{detail.company_name} · NIB {detail.nib}</p></div>
   <ClaimBadge status={detail.status}/>
  </div>
  <section className="pihk-review-section" aria-label="Dokumen klaim">
   <h4>Dokumen klaim</h4>
   <dl>
    <div><dt>Nomor surat izin PIHK</dt><dd>{detail.license_number}</dd></div>
    <div><dt>Surat izin PIHK</dt><dd><EvidenceLink url={detail.license_drive_url} label="Buka surat izin PIHK"/></dd></div>
    <div><dt>Surat bank garansi</dt><dd><EvidenceLink url={detail.guarantee_drive_url} label="Buka surat bank garansi"/></dd></div>
   </dl>
  </section>
  <section className="pihk-review-section" aria-label="Catatan keputusan">
   <h4>Catatan keputusan</h4>
   <dl>
    <div><dt>Diterima</dt><dd>{displayTime(detail.created_at)}</dd></div>
    <div><dt>Diperbarui</dt><dd>{displayTime(detail.updated_at)}</dd></div>
    {detail.reviewed_at&&<div><dt>Ditinjau</dt><dd>{displayTime(detail.reviewed_at)}</dd></div>}
    <div><dt>Catatan pemeriksaan</dt><dd className="pihk-review-notes">{detail.review_notes || '—'}</dd></div>
   </dl>
  </section>
  {admin&&actions.length>0&&<section className="pihk-review-section" aria-label="Tindakan pemeriksaan">
   <h4>Keputusan pemeriksaan</h4>
   <ClaimReviewForm key={detail.id+'-'+detail.version} claim={detail} busy={busy}
    save={(action,notes)=>review(detail,action,notes)}/>
  </section>}
 </div>;

 return <section className="accounts-workspace pihk-inbox" aria-label="Antrean klaim PIHK Kanwil">
  <div className="accounts-page-heading">
   <h2>Klaim Kenaikan PIHK</h2>
   <button type="button" className="accounts-button" disabled={loading||busy} onClick={()=>{
    invalidateApiCache();setReload(value=>value+1);
   }}><RefreshCw size={16} aria-hidden="true"/>Muat ulang klaim PIHK</button>
  </div>
  {!admin&&<p className="accounts-hint">Akses operator untuk melihat berkas dan status klaim. Keputusan ditangani Admin Kanwil.</p>}
  <ActionFeedback error={listError} message=""/>
  <div className={'accounts-layout'+(detail&&!narrow?' accounts-layout-editing pihk-inbox-editing':'')}>
   <section className="accounts-surface" aria-label="Daftar klaim PIHK">
    <div className="accounts-toolbar pihk-inbox-toolbar">
     <label className="accounts-search"><Search size={16} aria-hidden="true"/>
      <input ref={search} type="search" aria-label="Cari klaim PIHK" placeholder="Cari travel, referensi, NIB, atau nomor izin"
       value={query} onChange={event=>setQuery(event.target.value)}/>
     </label>
     <select aria-label="Filter status klaim PIHK" value={status} onChange={event=>setStatus(event.target.value)}>
      <option value="">Semua status</option>
      {Object.entries(pihkStatusLabels).map(([key,label])=><option key={key} value={key}>{key==='APPROVED'?'Disetujui':label}</option>)}
     </select>
    </div>
    <div className="accounts-table-wrap"><table className="accounts-table pihk-inbox-table">
     <thead><tr><th>Travel / referensi</th><th className="pihk-inbox-nib">NIB</th><th>Status</th>
      <th className="pihk-inbox-updated">Diperbarui</th><th>Aksi</th></tr></thead>
     <tbody>
      {filtered.map(claim=><tr key={claim.id} data-selected={claim.id===selectedId}>
       <td><strong>{claim.company_name}</strong><small>{claim.reference}</small></td>
       <td className="pihk-inbox-nib">{claim.nib}</td>
       <td><ClaimBadge status={claim.status}/></td>
       <td className="pihk-inbox-updated">{displayTime(claim.updated_at)}</td>
       <td><IconButton label={'Lihat klaim '+claim.reference} className="accounts-icon" disabled={busy}
        aria-expanded={claim.id===selectedId} aria-controls={claim.id===selectedId?'pihk-review-detail':undefined}
        onClick={event=>open(claim,event.currentTarget)}><Eye size={15} aria-hidden="true"/></IconButton></td>
      </tr>)}
      {!filtered.length&&<tr><td colSpan={5} className="accounts-empty">{loading?'Memuat klaim PIHK…':
       listError?'Daftar klaim belum dapat dimuat.':term||status?'Tidak ada klaim yang sesuai filter.':'Belum ada klaim PIHK.'}</td></tr>}
     </tbody>
    </table></div>
    <div className="accounts-table-footer">
     <span aria-live="polite">{!loading&&(filtered.length+' dari '+claims.length+' klaim'+(claims.length===200?' terbaru':''))}</span>
     {(query||status)&&<button type="button" onClick={()=>{setQuery('');setStatus('');search.current?.focus();}}>Reset filter</button>}
    </div>
   </section>
   {detail&&!narrow&&<aside className="accounts-surface accounts-editor" ref={panel} tabIndex={-1} aria-labelledby="pihk-review-heading"
    onKeyDown={event=>{if(event.key==='Escape')close();}}>
    <div className="accounts-editor-heading"><h3 id="pihk-review-heading">Rincian klaim PIHK</h3>
     <IconButton label="Tutup rincian klaim" className="accounts-icon" disabled={busy} onClick={close}><X size={16} aria-hidden="true"/></IconButton>
    </div>
    <div id="pihk-review-detail">{detailBody}</div>
   </aside>}
  </div>
  {detail&&narrow&&<WorkspaceDialog title="Rincian klaim PIHK" titleId="pihk-review-heading" side busy={busy} close={close} closeLabel="Tutup rincian klaim">
   <div id="pihk-review-detail">{detailBody}</div>
  </WorkspaceDialog>}
 </section>;
}
