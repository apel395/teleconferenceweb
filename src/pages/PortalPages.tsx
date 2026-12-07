import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api,API_URL} from '../lib/api';
import {useAuth} from '../hooks/useAuth';
import {ActionFeedback} from './UmrahTravelPages';
export const roleNames:Record<string,string>={operator:'Operator Kanwil',petugas_haji:'Operator Petugas Haji',admin:'Admin Kanwil',kabkota:'Operator Kemenhaj Kabupaten/Kota',travel:'Operator Travel PPIU/PIHK',kbihu:'Operator KBIHU',staff:'Staf (lama)',pengawas:'Pengawas',konsultan:'Konsultan',pengguna:'Jemaah'};
export const dashboardFor=(role?:string)=>role==='operator'?'/operator':role==='petugas_haji'?'/petugas-haji':role==='admin'?'/admin':role==='travel'?'/travel':role==='kbihu'?'/kbihu':role==='kabkota'?'/kabkota':role==='staff'?'/staff':role==='pengawas'?'/pengawas':role==='konsultan'?'/konsultan':'/dashboard';
export {default as KanwilOverview} from './MonitoringDashboard';
export type Organization={id:string;name:string;organization_type:string;nib:string;office_address:string;region:string;public_phone:string;license_status:string;license_number:string;license_valid_until:string;license_source:string;established_at?:string|null};
type TextForm=Record<string,string>;
type Material={id:string;category:string;title:string;body:string;source_url:string;video_url:string;published?:boolean;updated_at?:string};
const categoryNames:Record<string,string>={FIKIH:'Fikih Haji',MANASIK:'Tutorial Manasik',DOA:'Bacaan Doa'};
const err=(e:unknown)=>(e as Error).message;
const blank=(keys:string[])=>Object.fromEntries(keys.map(k=>[k,'']));
const format=(v:string)=>new Date(v).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'});
function TextFields({fields,value,set,locked=[],optional=[]}:{fields:[string,string,string?][];value:TextForm;set:(f:TextForm)=>void;locked?:string[];optional?:string[]}){
 return <div className="form-grid">{fields.map(([key,label,type])=><label key={key}>{label}{optional.includes(key)?' (opsional)':' *'}{type==='textarea'?<textarea required={!optional.includes(key)} readOnly={locked.includes(key)} rows={3} maxLength={4000} value={value[key]||''} onChange={e=>set({...value,[key]:e.target.value})}/>:<input required={!optional.includes(key)} type={type||'text'} min={type==='number'?1:undefined} maxLength={type==='date'?undefined:1000} value={value[key]||''} readOnly={locked.includes(key)} onChange={e=>set({...value,[key]:e.target.value})}/>}</label>)}</div>;
}
export function ProfilePage(){
 const [profile,setProfile]=useState<TextForm|null>(null),[org,setOrg]=useState<Organization|null>(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;api<{profile:TextForm;organization:Organization}>('/portal/profile').then(d=>{if(active){setProfile(d.profile);setOrg(d.organization)}}).catch(e=>{if(active)setError(err(e))});return()=>{active=false}},[]);
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setMessage('');try{const d=await api<{profile:TextForm}>('/portal/profile',{method:'PATCH',body:profile});setProfile(d.profile);setMessage('Identitas akun disimpan.')}catch(e){setError(err(e))}finally{setBusy(false)}}
 return <div className="managed-form"><h1>Profil & Identitas Akun</h1><ActionFeedback error={error} message={message}/>{profile?<><section className="dash-panel"><h2>{roleNames[profile.role]||profile.role}</h2><p>{profile.email}</p><p><strong>{org?.name||'Belum terhubung organisasi'}</strong></p><p>{org?.organization_type} · {org?.region}</p><p>{org?.office_address}</p><p>Peran dan organisasi ditentukan Admin Kanwil.</p></section><form className="dash-panel spaced-panel" onSubmit={save}><fieldset disabled={busy}><TextFields fields={[["name","Nama lengkap"],["phone","Telepon / WhatsApp","tel"],["address","Alamat penanggung jawab","textarea"],["position","Jabatan"]]} value={profile} set={setProfile}/><label>NIP / Nomor identitas pegawai (jika ada)<input maxLength={150} value={profile.employee_number||''} onChange={e=>setProfile({...profile,employee_number:e.target.value})}/></label><button className="btn primary">Simpan identitas</button></fieldset></form></>:error?<p role="alert">{error}</p>:<p>Memuat profil…</p>}</div>;
}
export function DirectoryPage({kind='travel'}:{kind?:'travel'|'kbihu'}){
 const isKBIHU=kind==='kbihu';
 const {user,can}=useAuth();
 const [rows,setRows]=useState<Organization[]>([]),[q,setQ]=useState(''),[type,setType]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [selected,setSelected]=useState<Organization|null>(null);
 const closeButton=useRef<HTMLButtonElement>(null),detailTrigger=useRef<HTMLElement|null>(null);
 useEffect(()=>{let active=true;setLoading(true);api<{companies:Organization[]}>('/portal/directory?type='+(isKBIHU?'KBIHU':'') ).then(d=>{if(active)setRows(d.companies)}).catch(e=>{if(active)setError(err(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[isKBIHU]);
 useEffect(()=>{
   if(!selected)return;
   const previousOverflow=document.body.style.overflow;
   document.body.style.overflow='hidden';
   closeButton.current?.focus();
   const keydown=(e:KeyboardEvent)=>{
     if(e.key==='Escape'){e.preventDefault();setSelected(null)}
     if(e.key!=='Tab')return;
     const dialog=document.querySelector<HTMLElement>('.public-directory-dialog');
     const focusable=dialog?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href]');
     if(!focusable?.length){e.preventDefault();return}
     const first=focusable[0],last=focusable[focusable.length-1];
     if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
     else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
   };
   document.addEventListener('keydown',keydown);
   return()=>{document.body.style.overflow=previousOverflow;document.removeEventListener('keydown',keydown);detailTrigger.current?.focus()};
 },[selected]);
 const filtered=rows.filter(r=>(isKBIHU?r.organization_type==='KBIHU':['PPIU','PIHK'].includes(r.organization_type))&&(!type||r.organization_type===type)&&`${r.name||''} ${r.nib||''}`.toLocaleLowerCase('id-ID').includes(q.trim().toLocaleLowerCase('id-ID')));
 const open=(row:Organization,trigger:HTMLElement)=>{detailTrigger.current=trigger;setSelected(row)};
 return <div className="container public-directory">
   <Link className="public-back-link" to="/layanan">← Kembali ke Layanan</Link>
   <div className="public-directory-heading"><div><h1>{isKBIHU?'Direktori KBIHU Riau':'Direktori PPIU / PIHK Riau'}</h1><p>Daftar {isKBIHU?'Kelompok Bimbingan Ibadah Haji dan Umrah (KBIHU)':'penyelenggara perjalanan haji dan umrah'} dengan izin terverifikasi yang masih berlaku. Tekan Lihat untuk detail organisasi.</p></div>{user?.role==='admin'&&can('accounts')&&<Link className="btn primary" to={isKBIHU?'/admin/data-kbihu':'/admin/data-travel'}>{isKBIHU?'Kelola KBIHU':'Tambah / Kelola Travel'}</Link>}</div>
   <div className="public-directory-toolbar"><label>Cari {isKBIHU?'KBIHU':'travel'} / NIB<input type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari nama organisasi atau NIB"/></label>{!isKBIHU&&<label>Jenis penyelenggara<select value={type} onChange={e=>setType(e.target.value)}><option value="">Semua</option><option value="PPIU">PPIU</option><option value="PIHK">PIHK</option></select></label>}</div>
   {error?<p role="alert" className="form-error">{error}</p>:loading?<p role="status" className="public-directory-count">Memuat direktori…</p>:<><p className="public-directory-count">{filtered.length} organisasi sesuai pencarian</p><div className="public-directory-table-wrap"><table className="public-directory-table"><thead><tr><th scope="col">{isKBIHU?'Nama KBIHU':'Nama Travel'}</th>{!isKBIHU&&<><th scope="col">PPIU</th><th scope="col">PIHK</th></>}<th scope="col">Tanggal Berdiri</th><th scope="col" className="public-directory-action-col">Lihat</th><th scope="col">NIB</th></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td><strong>{r.name}</strong></td>{!isKBIHU&&<><td>{r.organization_type==='PPIU'?'✓':'—'}</td><td>{r.organization_type==='PIHK'?'✓':'—'}</td></>}<td>{r.established_at?new Date(r.established_at+'T00:00:00').toLocaleDateString('id-ID',{day:'2-digit',month:'2-digit',year:'numeric'}):'Belum diisi'}</td><td className="public-directory-action-col"><button type="button" className="btn light public-directory-view" aria-label={`Lihat detail ${r.name}`} onClick={e=>open(r,e.currentTarget)}>Lihat</button></td><td>{r.nib||'—'}</td></tr>)}{!filtered.length&&<tr className="public-directory-empty"><td colSpan={isKBIHU?4:6}>Tidak ada organisasi yang sesuai dengan pencarian.</td></tr>}</tbody></table></div></>}
   {selected&&<div className="public-directory-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><div className="public-directory-dialog" role="dialog" aria-modal="true" aria-labelledby="travel-detail-title"><div className="public-directory-dialog-head"><div><span className="kicker">{selected.organization_type} · Riau</span><h2 id="travel-detail-title">{selected.name}</h2></div><button ref={closeButton} type="button" className="public-directory-dialog-close" aria-label="Tutup detail organisasi" onClick={()=>setSelected(null)}>×</button></div><div className="public-directory-dialog-body"><span className="public-directory-verified">Izin terverifikasi</span><dl className="public-directory-fields"><div><dt>Nomor Induk Berusaha (NIB)</dt><dd>{selected.nib||'—'}</dd></div><div><dt>Jenis organisasi</dt><dd>{selected.organization_type||'—'}</dd></div><div><dt>Tanggal berdiri</dt><dd>{selected.established_at||'Belum diisi'}</dd></div><div><dt>Nomor izin</dt><dd>{selected.license_number||'—'}</dd></div><div><dt>Alamat kantor</dt><dd>{selected.office_address||'—'}</dd></div><div><dt>Kontak</dt><dd>{selected.public_phone||'Tidak ditampilkan'}</dd></div><div><dt>Masa berlaku izin</dt><dd>{selected.license_valid_until||'Sesuai dokumen izin'}</dd></div></dl>{selected.license_source&&<a className="btn light" href={selected.license_source} target="_blank" rel="noopener noreferrer">Lihat sumber verifikasi</a>}</div><div className="public-directory-dialog-footer"><button type="button" className="btn light" onClick={()=>setSelected(null)}>Tutup</button></div></div></div>}
 </div>;
}
export {default as LicensingPage} from './LicensingPage';
export {default as ManasikPage} from './ManasikPage';
export {KnowledgePage,KnowledgeAdmin} from './KnowledgeServices';
export {ChatAdmin} from './SupportChat';
