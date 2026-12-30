import {useEffect,useState} from 'react';
import {ClipboardPaste, Eye, Pencil, RefreshCw, X} from 'lucide-react';
import {api,invalidateApiCache} from '../lib/api';
import {safeDrive,displayTime} from '../lib/operations';
import {useAuth} from '../hooks/useAuth';
import {IconButton} from '../components/IconButton';
import {ActionFeedback} from './UmrahTravelPages';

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
 const [claims,setClaims]=useState<Claim[]>([]),[org,setOrg]=useState<Org|null>(null),[form,setForm]=useState<ClaimForm>(emptyForm),[revision,setRevision]=useState<Claim|null>(null),[detail,setDetail]=useState<Claim|null>(null),[action,setAction]=useState('IN_REVIEW'),[notes,setNotes]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function load(){
  setLoading(true);
  try{
   const tasks:[Promise<{claims:Claim[]}>,Promise<{organization?:Org}>|null]=[api<{claims:Claim[]}>('/portal/pihk-claims',{cache:'no-store'}),staff?null:api<{organization?:Org}>('/portal/profile',{cache:'no-store'})];
   const [claimData,profile]=await Promise.all(tasks);
   setClaims(claimData.claims||[]);
   if(profile)setOrg(profile.organization||null);
   setError('');
  }catch(e){setError((e as Error).message)}
  finally{setLoading(false)}
 }
 useEffect(()=>{void load();},[staff]);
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
  setDetail(c);setNotes(c.review_notes||'');
  setAction(c.status==='SUBMITTED'?'IN_REVIEW':c.status==='IN_REVIEW'?'APPROVE':'IN_REVIEW');
  setError('');setMessage('');
 }
 function startRevision(c:Claim){
  setRevision(c);setForm({license_number:c.license_number,license_drive_url:c.license_drive_url,guarantee_drive_url:c.guarantee_drive_url});
  setDetail(null);setError('');setMessage('');window.scrollTo({top:0,behavior:'smooth'});
 }
 async function review(e:React.FormEvent){
  e.preventDefault();if(!detail||busy)return;
  setBusy(true);setError('');setMessage('');
  try{
   await api('/portal/pihk-claims/'+detail.id+'/review',{method:'PATCH',body:{version:detail.version,action,notes}});
   setDetail(null);invalidateApiCache();await load();
   setMessage(action==='APPROVE'?'Klaim PIHK disetujui. Organisasi kini terdaftar sebagai PIHK.':'Tindakan pemeriksaan klaim PIHK disimpan.');
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 const active=claims.find(c=>['SUBMITTED','IN_REVIEW'].includes(c.status));
 const needsFix=claims.find(c=>c.status==='NEEDS_REVISION');
 const canCreate=!staff&&org?.organization_type==='PPIU'&&!active&&(!needsFix||!!revision);
 const showForm=canCreate||!!revision;
 const actions=detail?reviewActions(detail.status):[];
 return <div className="managed-form pihk-claim-page">
  <div className="dash-page-head">
   <div>
    <h1>{staff?'Klaim Kenaikan PIHK':'Klaim PIHK'}</h1>
    <p>{admin?'Periksa klaim dari travel PPIU terdaftar. Hanya Admin Kanwil yang dapat menyetujui, menolak, atau meminta perbaikan.':operator?'Lihat klaim kenaikan PIHK dari travel PPIU terdaftar. Persetujuan dan perubahan status hanya dapat dilakukan Admin Kanwil.':'Ajukan kenaikan penyelenggara dari PPIU menjadi PIHK. Kenaikan tersedia setelah akun PPIU terdaftar dan izinnya terverifikasi.'}</p>
   </div>
   <IconButton label="Muat ulang klaim PIHK" disabled={loading||busy} onClick={()=>{invalidateApiCache();void load()}}><RefreshCw size={16} aria-hidden="true"/></IconButton>
  </div>
  <ActionFeedback error={error} message={message}/>
  {!staff&&org&&<section className="dash-panel spaced-panel" aria-label="Identitas organisasi">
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
  {!staff&&org?.organization_type==='PPIU'&&!showForm&&<section className="dash-panel spaced-panel">
   {loading?<p role="status">Memuat klaim PIHK…</p>:needsFix?<><h2>Klaim PIHK perlu perbaikan</h2><p>Admin Kanwil meminta perbaikan atas klaim {needsFix.reference}. Buka perbaikan untuk melengkapi tiga data yang diminta.</p><IconButton label="Perbaiki klaim PIHK" className="btn primary" onClick={()=>startRevision(needsFix)}><Pencil size={16} aria-hidden="true"/></IconButton></>:active?<><h2>Klaim PIHK sedang diproses</h2><p>Klaim {active.reference} berstatus {pihkStatusLabels[active.status]}. Pantau halaman ini setelah Admin Kanwil menyelesaikan pemeriksaan.</p></>:<p>Belum ada klaim PIHK aktif.</p>}
  </section>}
  <section className="dash-panel spaced-panel" aria-label="Daftar klaim PIHK">
   <h2>{staff?'Daftar klaim PIHK masuk':'Riwayat klaim PIHK'}</h2>
   {loading?<p role="status">Memuat klaim PIHK…</p>:!claims.length?<p>Belum ada klaim PIHK.</p>:<div className="table-wrap-live"><table className="table-live"><thead><tr><th>Referensi</th>{staff&&<th>Travel</th>}<th>Status</th><th>Diperbarui</th><th>Aksi</th></tr></thead><tbody>
    {claims.map(c=><tr key={c.id}><td><strong>{c.reference}</strong><small>{c.license_number}</small></td>{staff&&<td>{c.company_name}<small>NIB {c.nib}</small></td>}<td>{pihkStatusLabels[c.status]||c.status}</td><td>{displayTime(c.updated_at)}</td><td><IconButton label={`Lihat klaim ${c.reference}`} className="btn light sm" disabled={busy} onClick={()=>open(c)}><Eye size={15} aria-hidden="true"/></IconButton></td></tr>)}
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
   {!staff&&detail.status==='NEEDS_REVISION'&&<IconButton label="Perbaiki klaim PIHK" className="btn primary" disabled={busy} onClick={()=>startRevision(detail)}><Pencil size={16} aria-hidden="true"/></IconButton>}
   {admin&&actions.length>0&&<form className="spaced-panel" onSubmit={review}>
    <fieldset disabled={busy}>
     <label>Tindakan pemeriksaan klaim<select aria-label="Tindakan pemeriksaan klaim" required value={action} onChange={e=>setAction(e.target.value)}>{actions.map(a=><option key={a} value={a}>{actionLabels[a]}</option>)}</select></label>
     <label>Catatan pemeriksaan {['NEEDS_REVISION','REJECTED'].includes(action)?'*':'(opsional)'}<textarea required={['NEEDS_REVISION','REJECTED'].includes(action)} rows={3} maxLength={4000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
     <p>{action==='APPROVE'?'Persetujuan akan mengubah klasifikasi organisasi dari PPIU menjadi PIHK dan menetapkan nomor surat izin PIHK sebagai izin terverifikasi. Riwayat data tetap tersimpan.':'Tindakan ini akan dicatat dalam riwayat pemeriksaan.'}</p>
     <button className="btn primary" disabled={busy}>{busy?'Menyimpan…':'Simpan pemeriksaan klaim'}</button>
    </fieldset>
   </form>}
  </section>}
 </div>;
}
