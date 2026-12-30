import {useEffect,useState} from 'react';
import {api} from '../lib/api';

const emptyClaim={license_number:'',drive_url:'',bank_guarantee_drive_url:''};
const statuses:Record<string,string>={
 submitted:'Menunggu pemeriksaan',in_review:'Sedang diperiksa',needs_revision:'Perlu perbaikan',
 forwarded:'Diteruskan ke proses resmi',closed:'Ditutup',
};

type Claim={
 id:string;
 reference:string;
 status:string;
 updated_at:string;
 review_notes?:string;
 form_data:typeof emptyClaim;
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
  api<{applications:Claim[]}>('/portal/licenses?claim=PIHK',{cache:'no-store'}).then(({applications})=>{
   if(!active)return;
   const latest=applications[0];
   if(latest){
    setClaim(latest);
    setForm({
     license_number:latest.form_data.license_number,
     drive_url:latest.form_data.drive_url,
     bank_guarantee_drive_url:latest.form_data.bank_guarantee_drive_url,
    });
   }
   setLoading(false);
  }).catch(e=>{if(active)setError((e as Error).message)});
  return()=>{active=false};
 },[]);

 const revision=claim?.status==='needs_revision'?claim:null;
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(busy||loading)return;
  setBusy(true);setError('');setMessage('');
  try{
   const {application}=await api<{application:Pick<Claim,'id'|'reference'|'status'>}>(
    revision?'/portal/licenses/'+revision.id:'/portal/licenses',
    {
     method:revision?'PATCH':'POST',
     body:{...form,claim_kind:'PIHK',application_type:'PIHK',updated_at:revision?.updated_at},
    },
   );
   setClaim({...application,form_data:form,updated_at:''});
   setMessage('Klaim PIHK dikirim ke Kanwil.');
  }catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }

 return <section className="dash-panel spaced-panel">
  <h2>Klaim PIHK</h2>
  <p>Jika perusahaan Anda sudah memiliki izin PIHK, kirim bukti untuk diperiksa Kanwil.</p>
  {error&&<p role="alert">{error}</p>}
  {message&&<p role="status">{message}</p>}
  {loading&&!error&&<p>Memuat klaim PIHK…</p>}
  {claim&&<p><strong>{claim.reference}</strong> · {statuses[claim.status]||claim.status}</p>}
  {claim?.review_notes&&<p>Catatan Kanwil: {claim.review_notes}</p>}
  {!loading&&(!claim||revision)&&<form onSubmit={submit}>
   <fieldset className="form-grid" disabled={busy}>
    <label>Nomor surat izin PIHK
     <input required maxLength={500} value={form.license_number} onChange={e=>setForm({...form,license_number:e.target.value})}/>
    </label>
    <label>Link Google Drive surat izin PIHK
     <input required type="url" maxLength={2000} value={form.drive_url} onChange={e=>setForm({...form,drive_url:e.target.value})}/>
    </label>
    <label>Link Google Drive surat bank garansi
     <input required type="url" maxLength={2000} value={form.bank_guarantee_drive_url} onChange={e=>setForm({...form,bank_guarantee_drive_url:e.target.value})}/>
    </label>
    <p>Berikan akses lihat kedua dokumen kepada petugas Kanwil.</p>
    <button className="btn primary">{busy?'Mengirim…':revision?'Kirim perbaikan klaim PIHK':'Kirim klaim PIHK'}</button>
   </fieldset>
  </form>}
 </section>;
}
