import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../lib/api';

const emptyClaim={license_number:'',license_drive_url:'',guarantee_drive_url:''};
const statuses:Record<string,string>={
 SUBMITTED:'Menunggu pemeriksaan',NEEDS_REVISION:'Perlu perbaikan',APPROVED:'Disetujui',REJECTED:'Ditolak',
};

type Claim={
 id:string;
 reference:string;
 status:string;
 version:number;
 review_notes?:string;
 license_number:string;
 license_drive_url:string;
 guarantee_drive_url:string;
};

export default function PihkClaim(){
 const [form,setForm]=useState(emptyClaim);
 const [claim,setClaim]=useState<Claim|null>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');

 useEffect(()=>{
  let active=true;
  api<{claims:Claim[]}>('/portal/pihk-claims',{cache:'no-store'}).then(({claims})=>{
   if(!active)return;
   const latest=claims[0];
   if(latest){
    setClaim(latest);
    setForm({
     license_number:latest.license_number||'',
     license_drive_url:latest.license_drive_url||'',
     guarantee_drive_url:latest.guarantee_drive_url||'',
    });
   }
   setLoading(false);
  }).catch(e=>{if(active){setError((e as Error).message);setLoading(false)}});
  return()=>{active=false};
 },[]);

 const revision=claim?.status==='NEEDS_REVISION'?claim:null;
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(busy||loading)return;
  setBusy(true);setError('');setMessage('');
  try{
   const {claim:next}=await api<{claim:Claim}>(
    revision?'/portal/pihk-claims/'+revision.id:'/portal/pihk-claims',
    {method:revision?'PATCH':'POST',body:revision?{...form,version:revision.version}:form},
   );
   setClaim(next);
   setMessage(revision?'Perbaikan klaim PIHK dikirim. Tunggu pemeriksaan Admin Kanwil.':'Klaim PIHK dikirim. Tunggu pemeriksaan Admin Kanwil.');
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }

 return <section className="dash-panel spaced-panel">
  <h2>Klaim PIHK</h2>
  <p>Ajukan kenaikan dari PPIU menjadi PIHK dengan tiga data berikut. Setelah disetujui Admin Kanwil, organisasi terdaftar sebagai PIHK.</p>
  {error&&<p role="alert">{error}</p>}
  {message&&<p role="status">{message}</p>}
  {loading&&!error&&<p>Memuat klaim PIHK…</p>}
  {claim&&<p><strong>{claim.reference}</strong> · {statuses[claim.status]||claim.status}</p>}
  {claim?.review_notes&&<p>Catatan Admin Kanwil: {claim.review_notes}</p>}
  {!loading&&(!claim||revision)&&<form onSubmit={submit}>
   <fieldset className="form-grid" disabled={busy}>
    <label>Nomor surat izin PIHK
     <input required maxLength={150} value={form.license_number} onChange={e=>setForm({...form,license_number:e.target.value})}/>
    </label>
    <label>Link Google Drive surat izin PIHK
     <input required type="url" maxLength={2000} value={form.license_drive_url} onChange={e=>setForm({...form,license_drive_url:e.target.value})}/>
    </label>
    <label>Link Google Drive surat bank garansi
     <input required type="url" maxLength={2000} value={form.guarantee_drive_url} onChange={e=>setForm({...form,guarantee_drive_url:e.target.value})}/>
    </label>
    <p>Berikan akses lihat kedua dokumen kepada Admin Kanwil.</p>
    <button className="btn primary" disabled={busy}>{busy?'Mengirim…':revision?'Kirim perbaikan klaim':'Kirim klaim PIHK'}</button>
   </fieldset>
  </form>}
  <p><Link to="/travel/klaim-pihk">Buka halaman Klaim PIHK</Link></p>
 </section>;
}
