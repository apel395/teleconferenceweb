import { ServiceFeatureIcon } from '../components/ServiceFeatureIcon';
import PihkClaim from './PihkClaim';
import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api,API_URL} from '../lib/api';
import {useAuth} from '../hooks/useAuth';
import {ActionFeedback} from './UmrahTravelPages';
import {Eye,X} from 'lucide-react';
import {IconButton} from '../components/IconButton';
export const roleNames:Record<string,string>={admin:'Admin Kanwil (SuperAdmin)',operator:'Operator Kanwil (Admin)',kabkota:'Operator Kab/kota (User)',travel:'Travel PPIU/PIHK (User)',kbihu:'KBIHU (User)',petugas_haji:'Petugas Haji (User)',staff:'Staf (lama)',pengawas:'Pengawas',konsultan:'Konsultan',pengguna:'Jemaah'};
export const dashboardFor=(role?:string)=>role==='operator'?'/operator':role==='petugas_haji'?'/petugas-haji':role==='admin'?'/admin':role==='travel'?'/travel':role==='kbihu'?'/kbihu':role==='kabkota'?'/kabkota':role==='staff'?'/staff':role==='pengawas'?'/pengawas':role==='konsultan'?'/konsultan':'/dashboard';
export {default as KanwilOverview} from './MonitoringDashboard';
export type Organization={id:string;name:string;organization_type:string;nib:string;office_address:string;region:string;public_phone:string;license_status:string;license_number:string;license_valid_until:string;license_source:string};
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
 const {updateUser}=useAuth();
 const [profile,setProfile]=useState<TextForm|null>(null),[org,setOrg]=useState<Organization|null>(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [password,setPassword]=useState(''),[newPassword,setNewPassword]=useState(''),[photoBusy,setPhotoBusy]=useState(false);
 useEffect(()=>{let active=true;api<{profile:TextForm;organization:Organization}>('/portal/profile',{cache:'no-store'}).then(d=>{if(active){setProfile(d.profile);setOrg(d.organization)}}).catch(e=>{if(active)setError(err(e))});return()=>{active=false}},[]);
 async function save(e:React.FormEvent){e.preventDefault();if(!profile)return;setBusy(true);setError('');setMessage('');try{const d=await api<{profile:TextForm}>('/portal/profile',{method:'PATCH',body:profile});setProfile(d.profile);updateUser(d.profile as {name:string;phone?:string;address?:string;position?:string;employee_number?:string});setMessage('Identitas akun disimpan.')}catch(e){setError(err(e))}finally{setBusy(false)}}
 async function changePassword(e:React.FormEvent){e.preventDefault();if(newPassword!==password){setError('Konfirmasi kata sandi tidak sama.');return;}setBusy(true);setError('');setMessage('');try{await api('/users/me/password',{method:'PATCH',body:{password}});setPassword('');setNewPassword('');setMessage('Kata sandi berhasil diperbarui.')}catch(e){setError(err(e))}finally{setBusy(false)}}
 async function changePhoto(file?:File){if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2097152){setError('Foto harus JPG, PNG, atau WebP maksimal 2 MB.');return;}setPhotoBusy(true);setError('');setMessage('');try{const image=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Foto tidak dapat dibaca.'));reader.readAsDataURL(file)});const d=await api<{avatar_url:string}>('/portal/profile/avatar',{method:'POST',body:{image}});setProfile(p=>p?{...p,avatar_url:d.avatar_url}:p);updateUser({avatar_url:d.avatar_url});setMessage('Foto profil diperbarui.')}catch(e){setError(err(e))}finally{setPhotoBusy(false)}}
 return <div className="managed-form profile-settings-page"><h1>Profil & Pengaturan Akun</h1><p>Kelola identitas, foto profil, dan kata sandi akun Anda dalam satu halaman.</p><ActionFeedback error={error} message={message}/>{profile?<><section className="dash-panel spaced-panel"><div className="profile-avatar-editor">{profile.avatar_url?<img className="profile-avatar-photo" src={profile.avatar_url} alt="Foto profil akun"/>:<span className="profile-avatar-fallback" aria-hidden="true">{(profile.name||'P').slice(0,1).toUpperCase()}</span>}<div><h2>{profile.name}</h2><p>{roleNames[profile.role]||profile.role} · {profile.email}</p><p>{org?.name||'Belum terhubung organisasi'} · {org?.region||'—'}</p><label className="profile-photo-control">Ganti foto profil<input aria-label="Ganti foto profil" type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy||busy} onChange={e=>{void changePhoto(e.target.files?.[0]);e.target.value=''}}/></label><small>JPEG, PNG, atau WebP. Maksimal 2 MB.</small></div></div></section>{profile.role==='travel'&&org?.organization_type==='PPIU'&&<PihkClaim/>}<form className="dash-panel spaced-panel" onSubmit={save}><h2>Identitas akun</h2><fieldset disabled={busy||photoBusy}><TextFields fields={[["name","Nama lengkap"],["phone","Telepon / WhatsApp","tel"],["address","Alamat penanggung jawab","textarea"],["position","Jabatan"]]} value={profile} set={setProfile}/><label>NIP / Nomor identitas pegawai (jika ada)<input maxLength={150} value={profile.employee_number||''} onChange={e=>setProfile({...profile,employee_number:e.target.value})}/></label><p>Peran dan organisasi hanya dapat diubah Admin Kanwil.</p><button className="btn primary">Simpan identitas</button></fieldset></form><form className="dash-panel spaced-panel" onSubmit={changePassword}><h2>Ubah kata sandi</h2><fieldset disabled={busy||photoBusy}><div className="form-grid"><label>Kata sandi baru<input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Ulangi kata sandi baru<input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></label></div><button className="btn primary">Simpan kata sandi</button></fieldset></form></>:error?<p role="alert">{error}</p>:<p>Memuat profil…</p>}</div>;
}
export function DirectoryPage(){
 const {user,can}=useAuth();
 const [rows,setRows]=useState<Organization[]>([]),[q,setQ]=useState(''),[type,setType]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [selected,setSelected]=useState<Organization|null>(null);
 const closeButton=useRef<HTMLButtonElement>(null),detailTrigger=useRef<HTMLElement|null>(null);
 useEffect(()=>{let active=true;setLoading(true);api<{companies:Organization[]}>('/portal/directory').then(d=>{if(active)setRows(d.companies)}).catch(e=>{if(active)setError(err(e))}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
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
 const filtered=rows.filter(r=>(!type||r.organization_type===type)&&`${r.name||''} ${r.nib||''}`.toLocaleLowerCase('id-ID').includes(q.trim().toLocaleLowerCase('id-ID')));
 const open=(row:Organization,trigger:HTMLElement)=>{detailTrigger.current=trigger;setSelected(row)};
 return <div className="container public-directory">
   <Link className="public-back-link" to="/layanan">← Kembali ke Layanan</Link>
   <div className="public-directory-heading"><div><h1><ServiceFeatureIcon feature="informasi-umrah"/> Direktori PPIU / PIHK Riau</h1><p>Daftar penyelenggara dengan izin yang telah diverifikasi Admin Kanwil. Tekan tombol detail untuk membuka informasi lengkap travel.</p></div>{user?.role==='admin'&&can('accounts')&&<Link className="btn primary" to="/admin/data-travel">Tambah / Kelola Travel</Link>}</div>
   <div className="public-directory-toolbar"><label>Cari travel / NIB<input type="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Ketik nama travel atau NIB"/></label><label>Jenis penyelenggara<select value={type} onChange={e=>setType(e.target.value)}><option value="">Semua</option><option value="PPIU">PPIU</option><option value="PIHK">PIHK</option></select></label></div>
   {error?<p role="alert" className="form-error">{error}</p>:loading?<p role="status" className="public-directory-count">Memuat direktori…</p>:<><p className="public-directory-count">{filtered.length} penyelenggara sesuai pencarian</p><div className="public-directory-table-wrap"><table className="public-directory-table"><thead><tr><th scope="col">Nama Travel</th><th scope="col">NIB</th><th scope="col" className="public-directory-action-col">Detail</th></tr></thead><tbody>{filtered.map(r=><tr key={r.id}><td><strong>{r.name}</strong></td><td>{r.nib||'—'}</td><td className="public-directory-action-col"><IconButton label={`Lihat detail ${r.name}`} className="btn light public-directory-view" onClick={e=>open(r,e.currentTarget)}><Eye size={15} aria-hidden="true"/></IconButton></td></tr>)}{!filtered.length&&<tr className="public-directory-empty"><td colSpan={3}>Tidak ada travel yang sesuai dengan pencarian.</td></tr>}</tbody></table></div></>}
   {selected&&<div className="public-directory-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><div className="public-directory-dialog" role="dialog" aria-modal="true" aria-labelledby="travel-detail-title"><div className="public-directory-dialog-head"><div><span className="kicker">{selected.organization_type} · Riau</span><h2 id="travel-detail-title">{selected.name}</h2></div><IconButton ref={closeButton} label="Tutup detail travel" className="public-directory-dialog-close" onClick={()=>setSelected(null)}><X size={20} aria-hidden="true"/></IconButton></div><div className="public-directory-dialog-body"><span className="public-directory-verified">Izin terverifikasi</span><dl className="public-directory-fields"><div><dt>Nomor Induk Berusaha (NIB)</dt><dd>{selected.nib||'—'}</dd></div><div><dt>Jenis penyelenggara</dt><dd>{selected.organization_type||'—'}</dd></div><div><dt>Nomor izin</dt><dd>{selected.license_number||'—'}</dd></div><div><dt>Alamat kantor</dt><dd>{selected.office_address||'—'}</dd></div><div><dt>Kontak</dt><dd>{selected.public_phone||'Tidak ditampilkan'}</dd></div><div><dt>Masa berlaku izin</dt><dd>{selected.license_valid_until||'Sesuai dokumen izin'}</dd></div></dl>{selected.license_source&&<a className="btn light" href={selected.license_source} target="_blank" rel="noopener noreferrer">Lihat sumber verifikasi</a>}</div><div className="public-directory-dialog-footer"><IconButton label="Tutup" onClick={()=>setSelected(null)}><X size={16} aria-hidden="true"/></IconButton></div></div></div>}
 </div>;
}
export {default as LicensingPage} from './LicensingPage';
export {default as ManasikPage} from './ManasikPage';
export {KnowledgePage,KnowledgeAdmin} from './KnowledgeServices';
export {ChatAdmin} from './SupportChat';
