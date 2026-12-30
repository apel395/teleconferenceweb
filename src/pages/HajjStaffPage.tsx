import {useEffect,useRef,useState} from 'react';
import {api} from '../lib/api';
import {useAuth} from '../hooks/useAuth';
import {flightInstant,localFlightTime} from '../lib/flights';
import {displayTime,safeDrive,statuses,type Pilgrim} from '../lib/operations';
import {Pager} from '../components/OperationalFields';
import {IconButton} from '../components/IconButton';
import {Eye,RefreshCw,X} from 'lucide-react';
import {StaffScope} from './AccessSettings';
type Staff={id:string;name:string;email:string;account_provisioned:boolean};
type Group={id:string;kloter_code:string;import:{hajj_year:number;source_title:string}};
type Assignment={id:string;user_id:string;hajj_year:number;group_id:string;group?:{kloter_code:string};duty_role:string;starts_at:string;ends_at:string;revoked_at:string|null;can_view_health:boolean;can_report_conditions:boolean};
export default function HajjStaffPage(){const {user}=useAuth();return <div className="managed-form">{user?.role==='admin'?<StaffAdministration/>:<StaffScope/>}</div>;}
function StaffAdministration(){
 const [year,setYear]=useState(String(new Date().getFullYear()));
 const [reload,setReload]=useState(0);
 const [options,setOptions]=useState<{staff:Staff[];groups:Group[]}>({staff:[],groups:[]});
 const [rows,setRows]=useState<Assignment[]>([]);
 const [error,setError]=useState(''),[message,setMessage]=useState('');
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 const [userId,setUserId]=useState(''),[groupId,setGroupId]=useState('');
 const [starts,setStarts]=useState(''),[ends,setEnds]=useState('');
 const [duty,setDuty]=useState('Petugas kloter');
 const [viewHealth,setViewHealth]=useState(false),[report,setReport]=useState(true);
 const staff=options.staff.find(s=>s.id===userId);
 const currentAssignments=rows.filter(a=>a.hajj_year===Number(year));
 useEffect(()=>{
  let alive=true;setLoading(true);setRows([]);setError('');
  Promise.all([api<typeof options>('/hajj-staff/admin/options?year='+encodeURIComponent(year)),api<{assignments:Assignment[]}>('/hajj-staff/assignments')])
   .then(([o,a])=>{if(alive){setOptions(o);setRows(a.assignments)}})
   .catch(e=>{if(alive){setOptions({staff:[],groups:[]});setError(e.message)}})
   .finally(()=>{if(alive)setLoading(false)});
  return()=>{alive=false};
 },[year,reload]);
 async function action(fn:()=>Promise<unknown>,success:string){
  setBusy(true);setError('');setMessage('');
  try{await fn();setMessage(success);setReload(v=>v+1)}
  catch(e){setError((e as Error).message)}
  finally{setBusy(false)}
 }
 async function submit(e:React.FormEvent){
  e.preventDefault();
  await action(async()=>{
   await api('/hajj-staff/assignments',{method:'POST',body:{
    user_id:userId,group_id:groupId,hajj_year:Number(year),
    starts_at:flightInstant(starts,'Asia/Jakarta'),ends_at:flightInstant(ends,'Asia/Jakarta'),
    duty_role:duty,can_view_health:viewHealth,can_report_conditions:report
   }});
   setGroupId('');setStarts('');setEnds('');
  },'Penugasan kloter berhasil disimpan.');
 }
 return <div className="staff-assignment-page">
  <div className="dash-page-head staff-assignment-heading">
   <div><h1>Petugas Haji & Penugasan Kloter</h1><p>Akun Petugas Haji dibuat dan dikelola oleh Admin Kanwil. Tetapkan kloter, masa tugas, serta hak akses sesuai kebutuhan.</p></div>
   <IconButton label="Muat ulang" disabled={busy||loading} onClick={()=>setReload(v=>v+1)}><RefreshCw size={16} aria-hidden="true"/></IconButton>
  </div>
  {error&&<p className="form-error" role="alert">{error}</p>}
  {message&&<p className="form-success" role="status">{message}</p>}
  <div className="staff-assignment-controls">
   <label>Tahun penugasan<input type="number" min={2000} max={2200} required disabled={busy} value={year} onChange={e=>{setYear(e.target.value);setGroupId('')}}/></label>
   <span className="staff-assignment-summary">{loading?'Memuat…':currentAssignments.length+' penugasan pada tahun ini'}</span>
  </div>
  <section className="dash-panel staff-assignment-panel">
   <div className="staff-assignment-panel-head"><div><h2>Tambah penugasan</h2><p>Pilih akun yang sudah dibuat Kanwil, kemudian tetapkan kloter dan periode tugas.</p></div></div>
   <form onSubmit={submit}>
    <fieldset disabled={busy||loading} className="staff-assignment-fields">
     <div className="form-grid">
      <label>Petugas Haji *<select required aria-label="Pilih akun Petugas Haji" value={userId} onChange={e=>setUserId(e.target.value)}><option value="">Pilih petugas aktif</option>{options.staff.map(s=><option key={s.id} value={s.id} disabled={!s.account_provisioned}>{s.name} · {s.email}{!s.account_provisioned?' (nonaktif)':''}</option>)}</select></label>
      <label>Kloter *<select required aria-label="Kloter *" value={groupId} onChange={e=>setGroupId(e.target.value)}><option value="">Pilih kloter</option>{options.groups.map(g=><option key={g.id} value={g.id}>{g.kloter_code} · {g.import.source_title}</option>)}</select></label>
      <label>Mulai tugas (WIB) *<input required type="datetime-local" value={starts} onChange={e=>setStarts(e.target.value)}/></label>
      <label>Akhir tugas (WIB) *<input required type="datetime-local" min={starts} value={ends} onChange={e=>setEnds(e.target.value)}/></label>
      <label>Jabatan tugas *<input required maxLength={150} value={duty} onChange={e=>setDuty(e.target.value)}/></label>
     </div>
     {userId&&!staff?.account_provisioned&&<p role="alert">Akun petugas belum aktif. Aktifkan terlebih dahulu melalui Akun & Organisasi.</p>}
     {!options.groups.length&&<p role="status">Belum ada kloter aktif dari manifest yang selesai diimpor pada tahun ini.</p>}
     <div className="staff-assignment-access"><h3>Hak akses petugas</h3>
      <label className="staff-assignment-check"><input type="checkbox" checked={viewHealth} onChange={e=>setViewHealth(e.target.checked)}/><span>Boleh melihat rincian kesehatan dan tindak lanjut jemaah</span></label>
      <label className="staff-assignment-check"><input type="checkbox" checked={report} onChange={e=>setReport(e.target.checked)}/><span>Boleh melaporkan kondisi jemaah</span></label>
     </div>
     <div className="staff-assignment-actions"><button type="submit" className="btn primary" disabled={!staff?.account_provisioned||!groupId||!starts||!ends}>Simpan penugasan kloter</button><p>Penugasan dapat dicabut oleh Admin Kanwil kapan saja.</p></div>
    </fieldset>
   </form>
  </section>
  <section className="dash-panel staff-assignment-panel">
   <div className="staff-assignment-panel-head"><div><h2>Daftar penugasan</h2><p>Riwayat tidak dihapus saat akses dicabut.</p></div></div>
   <div className="table-wrap-live"><table className="table-live staff-assignment-table"><thead><tr><th>Petugas</th><th>Kloter / Tahun</th><th>Masa tugas</th><th>Akses kesehatan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{currentAssignments.map(a=><tr key={a.id}>
    <td><strong>{options.staff.find(s=>s.id===a.user_id)?.name||a.user_id}</strong><small>{a.duty_role}</small></td>
    <td>{a.group?.kloter_code||'—'} <small>{a.hajj_year}</small></td>
    <td>{displayTime(a.starts_at)}<small>sampai {displayTime(a.ends_at)}</small></td>
    <td>Rincian: {a.can_view_health?'Ya':'Tidak'}<small>Laporan: {a.can_report_conditions?'Ya':'Tidak'}</small></td>
    <td>{a.revoked_at?'Dicabut':!options.staff.find(s=>s.id===a.user_id)?.account_provisioned?'Akun nonaktif':Date.parse(a.starts_at)>Date.now()?'Belum mulai':Date.parse(a.ends_at)<=Date.now()?'Selesai':'Aktif'}</td>
    <td>{!a.revoked_at&&<button type="button" className="btn light sm" disabled={busy} onClick={()=>{if(window.confirm('Cabut penugasan ini? Akses jemaah terkait akan dihentikan.'))void action(()=>api('/hajj-staff/assignments/'+a.id,{method:'DELETE'}),'Penugasan dicabut.')}}>Cabut</button>}</td>
   </tr>)}</tbody></table></div>
   {!currentAssignments.length&&!loading&&<p className="staff-assignment-empty">Belum ada penugasan untuk tahun ini.</p>}
  </section>
 </div>;
}

const categories:Record<string,string>={ILL:'Sakit',ADMITTED:'Dirawat',AID:'Membutuhkan bantuan',REFERRAL:'Rujukan',DECEASED:'Meninggal',OTHER:'Kondisi lainnya'};
type Condition={id:string;participation_id:string;full_name:string;kloter_code:string;hajj_year:number;category:string;occurred_at:string;location:string;status:string;version:number;detail_allowed:boolean;details?:string;initial_action?:string;evidence_url?:string;followups?:{at:string;response:string;status:string}[]};
export function ConditionsPage(){
 const {can}=useAuth();const [year,setYear]=useState(String(new Date().getFullYear())),[status,setStatus]=useState(''),[page,setPage]=useState(1),[reload,setReload]=useState(0),[rows,setRows]=useState<Condition[]>([]),[total,setTotal]=useState(0),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[selected,setSelected]=useState<Condition|null>(null),[response,setResponse]=useState(''),[decision,setDecision]=useState('IN_PROGRESS'),[creating,setCreating]=useState(false),[search,setSearch]=useState(''),[people,setPeople]=useState<Pilgrim[]>([]),[person,setPerson]=useState<Pilgrim|null>(null),[finding,setFinding]=useState(false);const seq=useRef(0);
 const [form,setForm]=useState({category:'ILL',occurred_at:localFlightTime(new Date().toISOString(),'Asia/Jakarta'),location:'',details:'',initial_action:'',evidence_url:''});
 useEffect(()=>{let alive=true;async function load(){setLoading(true);try{const d=await api<{reports:Condition[];total:number}>('/workspace/conditions?'+new URLSearchParams({year,status,page:String(page),size:'50'}));if(alive){setRows(d.reports);setTotal(d.total);setSelected(previous=>previous?d.reports.find(r=>r.id===previous.id)||null:null)}}catch(e){if(alive){setRows([]);setSelected(null);setError((e as Error).message)}}finally{if(alive)setLoading(false)}}void load();const refresh=()=>{if(!document.hidden)void load()};window.addEventListener('focus',refresh);const timer=setInterval(refresh,30000);return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',refresh)}},[year,status,page,reload]);useEffect(()=>()=>{seq.current++},[]);
 async function save(e:React.FormEvent){e.preventDefault();if(!person)return;setBusy(true);setError('');setMessage('');try{await api('/workspace/conditions',{method:'POST',body:{...form,participation_id:person.id,occurred_at:flightInstant(form.occurred_at,'Asia/Jakarta')}});setMessage('Laporan kondisi jemaah dikirim.');setCreating(false);setPerson(null);setPeople([]);setReload(x=>x+1)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function follow(e:React.FormEvent){e.preventDefault();if(!selected)return;setBusy(true);setError('');try{const d=await api<{report:Condition}>('/workspace/conditions/'+selected.id,{method:'PATCH',body:{version:selected.version,status:decision,response}});setSelected({...selected,...d.report});setResponse('');setMessage('Tindak lanjut disimpan.');setReload(x=>x+1)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <div className="managed-form"><h1>Laporan Kondisi Jemaah</h1><p>Laporan sakit, perawatan, bantuan, rujukan, dan kondisi khusus sesuai jemaah terkait. Rincian mengikuti izin kesehatan penugasan.</p>{error&&<p className="form-error" role="alert">{error}</p>}{message&&<p role="status">{message}</p>}<div className="airport-actions"><button className="btn primary" disabled={!can('manifests')} onClick={()=>setCreating(v=>!v)}>{creating?'Tutup laporan baru':'Buat laporan kondisi'}</button><IconButton label="Muat ulang laporan" disabled={loading} onClick={()=>{setSelected(null);setReload(x=>x+1)}}><RefreshCw size={16} aria-hidden="true"/></IconButton></div><div className="form-grid"><label>Tahun haji<input type="number" min={2000} max={2200} value={year} disabled={busy} onChange={e=>{seq.current++;setYear(e.target.value);setPage(1);setRows([]);setSelected(null);setPerson(null);setPeople([])}}/></label><label>Status laporan<select aria-label="Status laporan" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);setRows([]);setSelected(null)}}><option value="">Semua status</option>{['OPEN','IN_PROGRESS','RESOLVED'].map(s=><option key={s} value={s}>{statuses[s]}</option>)}</select></label></div>
 {creating&&<section className="dash-panel spaced-panel"><h2>Laporan kondisi baru</h2><form onSubmit={async e=>{e.preventDefault();const s=++seq.current;setFinding(true);setError('');setPeople([]);setPerson(null);try{const d=await api<{entries:Pilgrim[]}>('/data/pilgrims?'+new URLSearchParams({year,q:search,size:'50'}));if(s===seq.current)setPeople(d.entries)}catch(e){if(s===seq.current)setError((e as Error).message)}finally{if(s===seq.current)setFinding(false)}}}><label>Cari jemaah terkait dengan nama / porsi<input required type="search" value={search} onChange={e=>setSearch(e.target.value)} maxLength={100}/></label><button className="btn light" disabled={finding||busy}>Cari jemaah untuk laporan</button></form>{finding&&<p role="status">Mencari jemaah…</p>}{people.length>0&&<label>Pilih jemaah terkait<select required aria-label="Pilih jemaah terkait" value={person?.id||''} onChange={e=>setPerson(people.find(p=>p.id===e.target.value)||null)}><option value="">Pilih jemaah</option>{people.map(p=><option key={p.id} value={p.id}>{p.kloter_code} · {p.full_name} · {p.porsi_number}</option>)}</select></label>}{person&&<form onSubmit={save}><fieldset disabled={busy}><h3>{person.full_name} · {person.kloter_code}</h3><div className="form-grid"><label>Kategori kondisi<select aria-label="Kategori kondisi" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{Object.entries(categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>Waktu kejadian (WIB) *<input required type="datetime-local" max={localFlightTime(new Date().toISOString(),'Asia/Jakarta')} value={form.occurred_at} onChange={e=>setForm({...form,occurred_at:e.target.value})}/></label><label>Lokasi kejadian *<input required maxLength={500} value={form.location} onChange={e=>setForm({...form,location:e.target.value})}/></label></div><label>Rincian kondisi *<textarea required rows={3} maxLength={4000} value={form.details} onChange={e=>setForm({...form,details:e.target.value})}/></label><label>Penanganan awal *<textarea required rows={3} maxLength={4000} value={form.initial_action} onChange={e=>setForm({...form,initial_action:e.target.value})}/></label><label>Link Google Drive bukti (opsional)<input type="url" value={form.evidence_url} onChange={e=>setForm({...form,evidence_url:e.target.value})}/></label><button className="btn primary">Kirim laporan kondisi</button></fieldset></form>}</section>}
 <section className="dash-panel spaced-panel">{loading?<p role="status">Memuat laporan kondisi…</p>:<><div className="table-wrap-live"><table className="table-live"><thead><tr><th>Jemaah</th><th>Kloter</th><th>Kondisi</th><th>Waktu</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.full_name}</td><td>{r.kloter_code}</td><td>{categories[r.category]}</td><td>{displayTime(r.occurred_at)}</td><td>{statuses[r.status]}</td><td><button className="btn light" onClick={()=>{setSelected(r);setResponse('');setDecision(r.status==='OPEN'?'IN_PROGRESS':r.status)}}>Lihat laporan</button></td></tr>)}{!rows.length&&<tr><td colSpan={6}>Belum ada laporan kondisi sesuai filter.</td></tr>}</tbody></table></div><Pager page={page} total={total} busy={loading} onChange={p=>{setPage(p);setSelected(null)}}/></>}{selected&&<article className="spaced-panel"><h2>{selected.full_name} · {categories[selected.category]}</h2><p>{selected.location} · {displayTime(selected.occurred_at)}</p>{selected.detail_allowed?<><h3>Rincian kondisi</h3><p className="operational-text">{selected.details}</p><h3>Penanganan awal</h3><p className="operational-text">{selected.initial_action}</p>{safeDrive(selected.evidence_url)&&<a className="btn light" href={safeDrive(selected.evidence_url)!} target="_blank" rel="noopener noreferrer">Buka bukti Drive</a>}<h3>Riwayat tindak lanjut</h3>{selected.followups?.length?selected.followups.map((f,i)=><article key={i}><p>{displayTime(f.at)} · {statuses[f.status]}</p><p className="operational-text">{f.response}</p></article>):<p>Belum ada tindak lanjut.</p>}<form onSubmit={follow}><fieldset disabled={busy}><label>Status tindak lanjut<select aria-label="Status tindak lanjut" value={decision} onChange={e=>setDecision(e.target.value)}>{['OPEN','IN_PROGRESS','RESOLVED'].map(s=><option key={s} value={s}>{statuses[s]}</option>)}</select></label><label>Respon / tindak lanjut *<textarea required rows={3} maxLength={4000} value={response} onChange={e=>setResponse(e.target.value)}/></label><button className="btn primary">Simpan tindak lanjut kondisi</button></fieldset></form></>:<p>Akun ini hanya mendapat ringkasan. Rincian kesehatan memerlukan izin pada penugasan.</p>}<IconButton label="Tutup laporan" onClick={()=>setSelected(null)}><X size={16} aria-hidden="true"/></IconButton></article>}</section></div>;
}
