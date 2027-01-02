import {ArrowLeft,ClipboardPaste,Copy,Eye,Pencil,X} from 'lucide-react';
import './travel-account-request.css';
import {normalizeTravelReference,travelTrackingPath,travelTrackingRoute} from '../lib/travelTracking';
import {useState,useEffect} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api} from '../lib/api';
import {safeDrive,displayTime} from '../lib/operations';
import {IconButton} from '../components/IconButton';
export function AccountRequestSummary({base}:{base:string}){
 const [data,setData]=useState<{requests:{id:string;reference:string;company_name:string}[];total:number}|null>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;async function load(){try{const d=await api<NonNullable<typeof data>>('/travel-requests?status=SUBMITTED');if(active){setData(d);setError('');}}catch(e){if(active)setError((e as Error).message);}}
 void load();const refresh=()=>{if(!document.hidden)void load();};window.addEventListener('focus',refresh);const timer=window.setInterval(refresh,30000);return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',refresh);};},[]);
 return <section className="dash-panel spaced-panel"><h2>Pengajuan Pembuatan Akun Travel</h2>{error?<p role="alert">{error}</p>:!data?<p role="status">Memuat pengajuan akun…</p>:<><p><strong>{data.total}</strong> pengajuan menunggu pemeriksaan</p>{data.requests.slice(0,3).map(r=><p key={r.id}><Link to={`${base}/pengajuan-akun-travel?request=${encodeURIComponent(r.id)}`}>{r.reference} · {r.company_name}</Link></p>)}</>}<Link className="btn light" to={`${base}/pengajuan-akun-travel`}>Lihat semua pengajuan akun</Link></section>;
}
export const intakeFields:[string,string,string?][]=[['company_name','Nama perusahaan'],['nib','NIB (13 digit)'],['office_address','Alamat kantor','textarea'],['district','Kabupaten / kota'],['postal_code','Kode pos'],['director_name','Nama pimpinan'],['contact_name','Nama penanggung jawab akun'],['contact_phone','No. HP / WhatsApp','tel'],['contact_email','Email calon akun admin travel','email'],['npwp','NPWP'],['deed_number','Nomor akta pendirian'],['deed_date','Tanggal akta','date'],['notary_name','Nama notaris'],['legal_entity_number','Nomor pengesahan badan hukum'],['license_number','Nomor izin terbit'],['drive_url','Link folder Google Drive seluruh berkas','url']];
const intakeSections = [
 {title:'Identitas travel',keys:['company_name','nib','office_address','district','postal_code']},
 {title:'Penanggung jawab akun',keys:['director_name','contact_name','contact_phone','contact_email']},
 {title:'Legalitas dan berkas',keys:['npwp','deed_number','deed_date','notary_name','legal_entity_number','license_number','drive_url']}
] as const;
const intakeFieldSizes:Record<string,string>={
 company_name:'travel-request-span-7',
 nib:'travel-request-span-5',
 office_address:'travel-request-span-7',
 district:'travel-request-span-3',
 postal_code:'travel-request-span-2',
 npwp:'travel-request-span-4',
 deed_number:'travel-request-span-4',
 deed_date:'travel-request-span-4',
 notary_name:'travel-request-span-4',
 legal_entity_number:'travel-request-span-4',
 license_number:'travel-request-span-4',
};
export const requestStatuses:Record<string,string>={SUBMITTED:'Menunggu pemeriksaan',IN_REVIEW:'Sedang diperiksa',NEEDS_REVISION:'Perlu perbaikan',VISIT_SCHEDULED:'Visitasi dijadwalkan',VISIT_COMPLETED:'Visitasi selesai',APPROVED:'Disetujui untuk proses akun',REJECTED:'Ditolak',ACCOUNT_CREATED:'Akun telah dibuat'};
const nextStatusSteps:Record<string,string>={
 SUBMITTED:'Pengajuan sudah diterima. Tunggu pemeriksaan berkas oleh Kanwil.',
 IN_REVIEW:'Kanwil sedang memeriksa berkas. Pantau halaman ini untuk mengetahui hasilnya.',
 NEEDS_REVISION:'Kanwil meminta perbaikan berkas. Buka rincian untuk melihat catatan pemeriksaan.',
 VISIT_SCHEDULED:'Visitasi sudah dijadwalkan. Buka rincian untuk melihat waktu dan lokasi, atau hubungi Admin Kanwil.',
 VISIT_COMPLETED:'Visitasi selesai. Tunggu keputusan Kanwil.',
 APPROVED:'Pengajuan disetujui. Admin Kanwil akan membuat akun dan menghubungi Anda melalui kontak pengajuan.',
 REJECTED:'Pengajuan ditolak. Buka rincian untuk membaca catatan pemeriksaan atau hubungi Admin Kanwil.',
 ACCOUNT_CREATED:'Akun sudah dibuat. Masuk setelah Anda menerima informasi akun dari Kanwil.',
};
type Data=Record<string,string>;
type PublicStatus={reference:string;status:string};
export type TravelRequest={id:string;reference:string;path:string;organization_type:string;company_name:string;nib:string;contact_email:string;status:string;version:number;form_data:Data;review_notes:string;visit_at:string|null;visit_location:string;grade:string|null;assessment:{label:string;score:number;max:number}[];assessment_reference:string;account_id:string|null};
export default function TravelAccountRequest({trackingOnly=false}:{trackingOnly?:boolean}){
 const [params]=useSearchParams();
 const [form,setForm]=useState<Data>({path:'LICENSED'}),[copied,setCopied]=useState(false),[declaration,setDeclaration]=useState(false),[receipt,setReceipt]=useState<{request:PublicStatus;tracking_token:string}|null>(null),[lookup,setLookup]=useState({reference:trackingOnly?normalizeTravelReference(params.get('ref')||''):'',email:''}),[tracked,setTracked]=useState<TravelRequest|null>(null),[revision,setRevision]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [publicStatus,setPublicStatus]=useState<PublicStatus|null>(null);
 const [showDetails,setShowDetails]=useState(false);
 const [key,setKey]=useState('');
 const [driveError,setDriveError]=useState('');
 const [travelMatch,setTravelMatch]=useState<{name:string;organization_type:string;region:string;license_status:string;license_number?:string}|null>(null);
 const [matchChecked,setMatchChecked]=useState(false);
 const [matchAmbiguous,setMatchAmbiguous]=useState(false);
 const set=(k:string,v:string)=>setForm(f=>({...f,[k]:v}));
 useEffect(()=>{
  const nib=(form.nib||'').trim();
  setTravelMatch(null);setMatchChecked(false);setMatchAmbiguous(false);
  if(!/^\d{13}$/.test(nib))return;
  let active=true;
  const timer=window.setTimeout(async()=>{try{
   const d=await api<{travel:{name:string;organization_type:string;region:string;license_status:string;license_number?:string}|null;ambiguous:boolean}>('/travel-requests/match',{method:'POST',body:{nib}});
   if(active){setTravelMatch(d.travel);setMatchAmbiguous(!!d.ambiguous);setMatchChecked(true);}
  }catch{if(active){setTravelMatch(null);setMatchAmbiguous(false);setMatchChecked(false);}}},250);
  return()=>{active=false;window.clearTimeout(timer);};
 },[form.nib]);
 async function pasteDrive(){
  try{
   const value=(await navigator.clipboard?.readText())?.trim();
   if(!value||!safeDrive(value))throw Error('invalid Drive link');
   set('drive_url',value);
   setDriveError('');
  }catch{
   setDriveError('Tautan tidak tersedia di clipboard atau akses ditolak. Tempel tautan Google Drive secara manual.');
  }
 }
 async function copyReceipt(){
  if(!receipt)return;
  try{await navigator.clipboard.writeText('Nomor pengajuan: '+receipt.request.reference+'\nKunci pelacakan: '+receipt.tracking_token);setCopied(true);}
  catch{setError('Salin nomor dan kunci pelacakan secara manual, lalu simpan di tempat aman.');}
 }
 async function submit(e:React.FormEvent){
  e.preventDefault();if(busy)return;setBusy(true);setError('');
  try{
   if(revision&&tracked){
    const {request}=await api<{request:PublicStatus}>('/travel-requests/resubmit',{method:'PATCH',body:{tracking_token:key.trim(),reference:tracked.reference,version:tracked.version,data:{...form,declaration}}});
    setPublicStatus(request);setRevision(false);setTracked(null);setShowDetails(false);setKey('');setDeclaration(false);
   }else{
    const d=await api<{request:PublicStatus;tracking_token:string}>('/travel-requests/public',{method:'POST',body:{...form,organization_type:'PPIU',declaration}});
    setReceipt(d);setCopied(false);setLookup({reference:d.request.reference,email:form.contact_email||''});setPublicStatus(null);setTracked(null);setShowDetails(false);setKey('');
   }
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 function updateLookup(field:'reference'|'email',value:string){
  setLookup(current=>({...current,[field]:value}));
  setError('');setPublicStatus(null);setTracked(null);setShowDetails(false);setKey('');
 }
 async function checkStatus(e:React.FormEvent){
  e.preventDefault();if(busy)return;
  setBusy(true);setError('');setPublicStatus(null);setTracked(null);setShowDetails(false);setKey('');
  try{
   const {request}=await api<{request:PublicStatus}>('/travel-requests/status',{method:'POST',body:{reference:normalizeTravelReference(lookup.reference),email:lookup.email.trim()}});
   setPublicStatus(request);
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 async function openDetails(e:React.FormEvent){
  e.preventDefault();if(busy||!publicStatus)return;
  setBusy(true);setError('');setTracked(null);
  try{
   const {request}=await api<{request:TravelRequest}>('/travel-requests/track',{method:'POST',body:{tracking_token:key.trim(),reference:publicStatus.reference}});
   setTracked(request);setPublicStatus({reference:request.reference,status:request.status});
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 const showForm=(!trackingOnly&&!receipt)||revision;
 return <section className="travel-request-page">
  <div className={'travel-request-card'+(trackingOnly&&!revision?' travel-request-card--tracking':'')}>
   <header className="travel-request-heading">
    <Link to="/masuk" className="travel-request-back">
     <ArrowLeft size={15} aria-hidden="true"/> Kembali ke halaman login
    </Link>
    <h1>{trackingOnly?'Lacak Pengajuan Akun Travel':'Pengajuan Akun Travel'}</h1>
    <p>{trackingOnly
     ?'Masukkan nomor referensi dan email yang digunakan saat mengajukan akun.'
     :'Pengajuan akun baru khusus PPIU. Setelah akun aktif, travel yang sudah memiliki izin PIHK dapat mengajukan klaim melalui profil.'}</p>
   </header>
   {error&&<p role="alert" className="form-error">{error}</p>}
   {showForm&&<form onSubmit={submit}>
    <fieldset className="travel-request-fields" disabled={busy}>
     {revision&&<legend>Perbaiki berkas pengajuan</legend>}
     <label className="travel-request-license">Kepemilikan izin
      <select aria-label="Kepemilikan izin" disabled={revision} value={form.path} onChange={e=>set('path',e.target.value)}>
       <option value="LICENSED">Sudah memiliki izin</option>
       <option value="UNLICENSED">Belum memiliki izin</option>
      </select>
     </label>
     <p className="travel-request-note">{form.path==='LICENSED'
      ?'Sertakan izin PPIU yang sudah terbit dalam folder berkas untuk diperiksa Kanwil.'
      :'Sertakan seluruh persyaratan izin. Operator akan menjadwalkan visitasi setelah berkas lengkap.'}</p>
     {intakeSections.map(section=><section className="travel-request-section" key={section.title} aria-label={section.title}>
      <h2>{section.title}</h2>
      <div className="travel-request-grid">
       {intakeFields.filter(([key])=>section.keys.some(field=>field===key)&&(key!=='license_number'||form.path==='LICENSED')).map(([key,label,type])=>{
        const optional=key==='postal_code'||key==='deed_date';
        const labelText=label+(optional?' (opsional)':' *');
        if(key==='drive_url')return <div className="travel-request-drive" key={key}>
         <label htmlFor="travel-request-drive-url">{labelText}</label>
         <div className="travel-request-drive-control">
          <input id="travel-request-drive-url" type="url" required maxLength={2000}
           placeholder="https://drive.google.com/…" value={form.drive_url||''}
           onChange={e=>{set('drive_url',e.target.value);setDriveError('')}}
           aria-describedby={driveError?'travel-request-drive-help travel-request-drive-error':'travel-request-drive-help'}/>
          <button type="button" aria-label="Tempel tautan" title="Tempel tautan" onClick={()=>void pasteDrive()}>
           <ClipboardPaste size={17} aria-hidden="true"/>
          </button>
         </div>
         <p id="travel-request-drive-help" className="travel-request-note">Gunakan satu folder dan berikan akses lihat kepada petugas Kanwil.</p>
         {driveError&&<p id="travel-request-drive-error" className="form-error" role="alert">{driveError}</p>}
        </div>;
        return <label key={key} className={intakeFieldSizes[key]}>
         {labelText}
         {type==='textarea'
          ?<textarea required rows={2} maxLength={2000} value={form[key]||''} onChange={e=>set(key,e.target.value)}/>
          :<input type={type||'text'} required={!optional} readOnly={revision&&['nib','contact_email'].includes(key)}
           autoComplete={key==='contact_email'?'email':key==='contact_phone'?'tel':key==='contact_name'?'name':undefined}
           inputMode={key==='nib'||key==='postal_code'?'numeric':undefined} pattern={key==='nib'?'[0-9]{13}':undefined}
           maxLength={key==='nib'?13:300} value={form[key]||''} onChange={e=>set(key,e.target.value)}/>}
        </label>;
       })}
      </div>
      {section.title==='Identitas travel'&&matchChecked&&<p className="travel-request-note" role="status">{matchAmbiguous
       ?'NIB ini tercatat pada lebih dari satu data travel. Hubungi Admin Kanwil untuk merapikan direktori sebelum mengirim pengajuan.'
       :travelMatch
        ?<>NIB terdaftar pada direktori: <strong>{travelMatch.name}</strong> ({travelMatch.organization_type}, {travelMatch.region}). Akun baru akan ditautkan ke data travel tersebut tanpa membuat data ganda.</>
        :'NIB belum ada di direktori. Data travel baru akan dibuat saat pengajuan disetujui.'}</p>}
     </section>)}
     <label className="travel-request-declaration">
      <input required type="checkbox" checked={declaration} onChange={e=>setDeclaration(e.target.checked)}/>
      <span>Saya menyatakan data dan berkas benar serta dapat diperiksa Kanwil.</span>
     </label>
     <div className="travel-request-actions">
      {!trackingOnly&&<p>Sudah mengajukan? <Link to={travelTrackingRoute}>Cek status pengajuan</Link></p>}
      <button className="btn primary">{busy?'Mengirim…':revision?'Kirim perbaikan':'Kirim pengajuan'}</button>
     </div>
    </fieldset>
   </form>}
   {receipt&&<section className="travel-request-section travel-request-receipt" role="status">
    <h2>Pengajuan tersimpan</h2>
    <p>Simpan nomor referensi untuk mengecek status. Kunci pelacakan hanya ditampilkan saat pengajuan dan digunakan untuk membuka rincian atau mengirim perbaikan.</p>
    <label>Nomor pengajuan<input readOnly value={receipt.request.reference}/></label>
    <label>Kunci pelacakan<input readOnly value={receipt.tracking_token}/></label>
    <div className="travel-request-actions">
     <IconButton label={copied?'Tersalin — simpan di tempat aman':'Salin nomor dan kunci pelacakan'} className="btn primary" onClick={()=>void copyReceipt()}><Copy size={16} aria-hidden="true"/></IconButton>
     <Link className="btn light" to={travelTrackingPath(receipt.request.reference)}>Buka Cek Status pengajuan</Link>
    </div>
    <p>Selanjutnya, tunggu pemeriksaan petugas Kanwil.</p>
   </section>}
   {trackingOnly&&<section className="travel-request-section travel-request-tracking">
     <h2>Cek status / perbaiki pengajuan</h2>
     <form onSubmit={checkStatus}>
      <fieldset disabled={busy||revision}>
       <label>Nomor referensi<input required value={lookup.reference} onChange={e=>updateLookup('reference',e.target.value)}/></label>
       <label>Email pengajuan<input required type="email" autoComplete="email" maxLength={300} value={lookup.email} onChange={e=>updateLookup('email',e.target.value)}/></label>
       <button className="btn primary">Cek pengajuan akun</button>
      </fieldset>
     </form>
     {publicStatus&&<article aria-labelledby="travel-request-status">
      <h3 id="travel-request-status">{requestStatuses[publicStatus.status]}</h3>
      <p>{nextStatusSteps[publicStatus.status]}</p>
      {publicStatus.status==='ACCOUNT_CREATED'&&<Link className="btn primary" to="/masuk">Masuk ke aplikasi</Link>}
      <p><Link to="/hubungi-admin" style={{textDecoration:'underline'}}>Hubungi Admin Kanwil</Link> jika Anda memerlukan bantuan dengan pengajuan ini.</p>
      {!showDetails&&!tracked&&<IconButton label={publicStatus.status==='NEEDS_REVISION'?'Buka rincian dan perbaikan':'Buka rincian pengajuan (opsional)'} disabled={busy} onClick={()=>{setKey(receipt?.request.reference===publicStatus.reference?receipt.tracking_token:'');setShowDetails(true)}}><Eye size={16} aria-hidden="true"/></IconButton>}
      {showDetails&&!tracked&&<form onSubmit={openDetails}>
       <fieldset disabled={busy}>
        <legend>Rincian pengajuan</legend>
        <label>Kunci pelacakan<input required type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)}/></label>
        <p>Gunakan kunci dari bukti pengajuan untuk melihat catatan atau jadwal visitasi.</p>
        <IconButton label="Buka rincian" type="submit" disabled={busy}><Eye size={16} aria-hidden="true"/></IconButton>{' '}
        <IconButton label="Kembali ke status" disabled={busy} onClick={()=>{setShowDetails(false);setKey('');setError('')}}><X size={16} aria-hidden="true"/></IconButton>
       </fieldset>
      </form>}
      {tracked&&<>
       {tracked.review_notes&&<p>{tracked.review_notes}</p>}
       {tracked.visit_at&&<p>Visitasi: {displayTime(tracked.visit_at)} · {tracked.visit_location}</p>}
       {tracked.grade&&<p>Hasil akreditasi dari Kanwil: {tracked.grade}</p>}
       {tracked.status==='NEEDS_REVISION'&&!revision&&<IconButton label="Perbaiki berkas pengajuan" className="btn primary" onClick={()=>{setForm(tracked.form_data);setDriveError('');setRevision(true);setDeclaration(false);window.scrollTo({top:0})}}><Pencil size={16} aria-hidden="true"/></IconButton>}
      </>}
     </article>}
   </section>}
  </div>
 </section>;
}
