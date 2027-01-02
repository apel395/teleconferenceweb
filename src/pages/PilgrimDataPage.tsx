import DepartureSchedules from './DepartureSchedules';
import {useSearchParams} from 'react-router-dom';
import {useEffect,useRef,useState} from 'react';
import {useAuth} from '../hooks/useAuth';
import {api,invalidateApiCache} from '../lib/api';
import {changeTypes,flattenPilgrim,displayTime,journeyLabel,pilgrimLabels,statuses,types,type Pilgrim,type OrganizationOption} from '../lib/operations';
import {emptyPilgrim,PilgrimFields,Pager} from '../components/OperationalFields';
import {PilgrimPager} from '../components/PilgrimPager';
import ManifestSnapshots from './ManifestSnapshots';
import LegacyManifest from './ManifestPage';
import HajjManifestImport from './HajjManifestImport';
import {IconButton} from '../components/IconButton';
import {Eye,Pencil,RefreshCw,Search} from 'lucide-react';
import {PilgrimDetailDialog} from '../components/PilgrimDetailDialog';
import './pilgrim-workspace.css';
type Change={id:string;participation_id:string;request_type:string;changes:Record<string,string>;base_version:number;version:number;reason:string;evidence_url:string;status:string;review_notes:string;requested_by:string;created_at:string};
type Audit={id:string;created_at:string;reason:string;old_value:unknown;new_value:unknown};
const identityFields=['full_name','phone','gender','birth_date'];
const transferFields=['kloter_code','company_id','kbihu_id','regional_office_id'];
function draft(p:Pilgrim){return Object.fromEntries(Object.keys(emptyPilgrim).map(k=>[k,String((p.person as unknown as Record<string,unknown>)?.[k]??(p as unknown as Record<string,unknown>)[k]??'')]));}
function changeValue(key:string,value:unknown,organizations:OrganizationOption[]){
 if(value===null||value===undefined||value==='')return '—';
 if(key.endsWith('_id'))return organizations.find(o=>o.id===value)?.name||String(value);
 return String(value);
}
export function ChangeComparison({person,changes,organizations}:{person:Pilgrim;changes:Record<string,unknown>;organizations:OrganizationOption[]}){
 const current=flattenPilgrim(person) as unknown as Record<string,unknown>;
 const rows=Object.entries(changes);
 return <section className="change-comparison" aria-label="Perbandingan perubahan jemaah">
  <h4>Data saat ini dan usulan</h4>
  {rows.length?<div className="change-comparison-list">{rows.map(([key,after])=><div className="change-comparison-row" key={key}>
   <strong>{pilgrimLabels[key]||key}</strong>
   <dl className="pilgrim-before-after"><div><dt>Data saat ini</dt><dd>{changeValue(key,current[key],organizations)}</dd></div><div><dt>Usulan</dt><dd>{changeValue(key,after,organizations)}</dd></div></dl>
  </div>)}</div>:<p>Belum ada kolom yang diubah. Untuk pembatalan, data keikutsertaan akan diperiksa berdasarkan alasan yang diajukan.</p>}
 </section>;
}
export function ChangeQueueMobileCards({rows,onOpen,busy}:{rows:Change[];onOpen:(request:Change)=>void;busy:boolean}){
 return <div className="change-queue-mobile-list" aria-label="Daftar pengajuan perubahan">
  {rows.map(r=><article className="change-queue-mobile-card" key={r.id}><div className="change-queue-mobile-head"><strong>{changeTypes[r.request_type]||r.request_type}</strong><span>{statuses[r.status]||r.status}</span></div><p>{r.reason}</p><small>{displayTime(r.created_at)}</small><IconButton label="Buka pengajuan" className="btn light sm" disabled={busy} onClick={()=>onOpen(r)}><Eye size={15} aria-hidden="true"/></IconButton></article>)}
  {!rows.length&&<p className="pilgrim-mobile-empty">Belum ada pengajuan perubahan.</p>}
 </div>;
}
export function ChangeReviewControls({decision,onDecision,notes,onNotes,confirmed,onConfirmed,busy}:{decision:string;onDecision:(value:string)=>void;notes:string;onNotes:(value:string)=>void;confirmed:boolean;onConfirmed:(value:boolean)=>void;busy:boolean}){
 return <fieldset className="change-review-controls" disabled={busy}>
  <h4>Keputusan Admin Kanwil</h4><p>Periksa data saat ini dan usulan di atas sebelum menentukan hasil pemeriksaan.</p>
  <label>Hasil pemeriksaan *<select aria-label="Hasil pemeriksaan" required value={decision} onChange={e=>{onDecision(e.target.value);onConfirmed(false)}}><option value="">Pilih hasil pemeriksaan</option>{['APPROVED','REJECTED','NEEDS_REVISION'].map(s=><option key={s} value={s}>{statuses[s]}</option>)}</select></label>
  {decision&&<p className="change-decision-hint">{decision==='APPROVED'?'Persetujuan memproses perubahan yang diajukan ke data master.':decision==='REJECTED'?'Penolakan tidak menerapkan perubahan ke data master.':'Pengajuan dikembalikan agar pemohon melengkapinya.'}</p>}
  <label>Catatan pemeriksaan *<textarea required rows={3} maxLength={2000} value={notes} onChange={e=>onNotes(e.target.value)} placeholder="Tuliskan alasan keputusan dengan jelas"/></label>
  <label className="change-review-confirmation"><input type="checkbox" required checked={confirmed} onChange={e=>onConfirmed(e.target.checked)}/> Saya sudah membandingkan data saat ini, usulan, dan alasan perubahan.</label>
  <button className="btn primary" type="submit" disabled={busy||!decision||!notes.trim()||!confirmed}>Simpan hasil pemeriksaan</button>
 </fieldset>;
}
export function PilgrimMobileCards({rows,organizationName,onOpen,busy}:{rows:Pilgrim[];organizationName:(id:string|null)=>string;onOpen:(pilgrim:Pilgrim)=>void;busy:boolean}){
 return <div className="pilgrim-mobile-list" aria-label="Daftar jemaah">
  {rows.map(p=><article key={p.id} className="pilgrim-mobile-card">
   <div className="pilgrim-mobile-card-head"><div><h3>{p.full_name}</h3><small>Nomor porsi: {p.porsi_number||'—'}</small></div><span className="pilgrim-mobile-status">{journeyLabel(p)}</span></div>
   <dl className="pilgrim-mobile-data"><div><dt>Kloter</dt><dd>{p.kloter_code||'—'}</dd></div><div><dt>Jenis</dt><dd>{types[p.hajj_type]||p.hajj_type||'—'}</dd></div><div><dt>Nomor HP</dt><dd>{p.phone||'—'}</dd></div><div><dt>Travel PPIU / PIHK</dt><dd>{organizationName(p.company_id)}</dd></div><div><dt>KBIHU</dt><dd>{organizationName(p.kbihu_id)}</dd></div></dl>
   <IconButton label="Lihat jemaah" className="btn light pilgrim-mobile-detail" disabled={busy} onClick={()=>onOpen(p)}><Eye size={15} aria-hidden="true"/></IconButton>
  </article>)}
  {!rows.length&&<p className="pilgrim-mobile-empty">Belum ada data jemaah sesuai filter.</p>}
 </div>;
}
export default function PilgrimDataPage(){
 const {user}=useAuth(),manager=['admin','operator'].includes(user?.role||'');
 const [params,setParams]=useSearchParams();
 const requested=params.get('tab');
 const rawYear=requested==='legacy'?'2026':params.get('year');
 const year=rawYear&&/^(20|21)\d{2}$/.test(rawYear)?rawYear:String(new Date().getFullYear());
 const years=[...new Set([2026,2027,new Date().getFullYear(),new Date().getFullYear()+1,Number(year)])].sort((a,b)=>b-a);
 const allowed=['master','manifest',...(user?.role!=='petugas_haji'?['changes']:[]),...(manager?['schedules']:[])];
 const tab=requested==='legacy'?'master':allowed.includes(requested||'')?requested!:'master';
 const setTab=(value:string)=>setParams(prev=>{const next=new URLSearchParams(prev);next.set('tab',value);return next});
 const [organizations,setOrganizations]=useState<OrganizationOption[]>([]);
 useEffect(()=>{let alive=true;api<{companies:OrganizationOption[]}>('/data/options').then(d=>{if(alive)setOrganizations(d.companies)}).catch(()=>{});return()=>{alive=false}},[]);
 return <div className="managed-form pilgrim-data-page">
  <header className="pilgrim-workspace-head">
   <div><h1>Data Jemaah</h1><p>Daftar jemaah sesuai tahun dan hak akses Anda.</p></div>
  {tab!=='schedules'&&<div className="pilgrim-year-filter"><label>Tahun
   <select aria-label="Tahun" value={year} onChange={e=>setParams(prev=>{const next=new URLSearchParams(prev);next.set('year',e.target.value);next.set('tab','master');return next})}>
    {years.map(value=><option key={value} value={value}>{value}</option>)}
   </select>
  </label></div>}
  </header>
  <div className="operational-tabs pilgrim-workspace-tabs" role="group" aria-label="Bagian data jemaah">
   {[['master','Daftar jemaah'],['manifest','Impor & verifikasi'],...(user?.role!=='petugas_haji'?[['changes','Pengajuan perubahan']]:[]),...(manager?[['schedules','Jadwal keberangkatan publik']]:[])].map(([key,label])=><button className={'btn '+(tab===key?'primary':'light')} key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}
  </div>
  {tab==='master'?(manager?<LegacyManifest key={year} year={year} embedded/>:<PilgrimMaster key={year} year={year} organizations={organizations}/>):tab==='manifest'?(manager?<HajjManifestImport key={year} year={year} onView={()=>setTab('master')}/>:<ManifestSnapshots key={year} year={year} organizations={organizations}/>):tab==='changes'?<ChangeQueue organizations={organizations}/>:<DepartureSchedules initialYear={year} organizations={organizations}/>}
 </div>;
}
function PilgrimMaster({organizations,year}:{organizations:OrganizationOption[];year:string}){
 const {user}=useAuth(),manager=['admin','operator'].includes(user?.role||''),canChange=user?.role!=='petugas_haji';
 const [filters,setFilters]=useState({year,q:'',kloter:'',type:''}),[applied,setApplied]=useState(filters),[page,setPage]=useState(1),[reload,setReload]=useState(0);
 const [shownPage,setShownPage]=useState(1);const [rows,setRows]=useState<Pilgrim[]>([]),[total,setTotal]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[showCreate,setShowCreate]=useState(false),[form,setForm]=useState<Record<string,string>>({...emptyPilgrim}),[reason,setReason]=useState('');
 const [detail,setDetail]=useState<Pilgrim|null>(null),[history,setHistory]=useState<Audit[]>([]),[detailLoading,setDetailLoading]=useState(false),[change,setChange]=useState(false);const request=useRef(0);
 useEffect(()=>{let alive=true;setLoading(true);setError('');api<{entries:Pilgrim[];total:number}>('/data/pilgrims?'+new URLSearchParams({...applied,page:String(page),size:'50'})).then(d=>{if(alive){setRows(d.entries);setTotal(d.total);setShownPage(page)}}).catch(e=>{if(alive){setRows([]);setTotal(0);setError(e.message)}}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[applied,page,reload]);
 useEffect(()=>()=>{request.current++},[]);
 async function open(p:Pilgrim){const seq=++request.current;setDetail(null);setChange(false);setDetailLoading(true);setError('');try{const [d,h]=await Promise.all([api<{entry:Pilgrim}>('/data/pilgrims/'+p.id),api<{history:Audit[]}>('/data/pilgrims/'+p.id+'/history')]);if(seq===request.current){setDetail(flattenPilgrim(d.entry));setHistory(h.history)}}catch(e){if(seq===request.current)setError((e as Error).message)}finally{if(seq===request.current)setDetailLoading(false)}}
 async function create(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setMessage('');try{await api('/data/pilgrims',{method:'POST',body:{hajj_year:Number(applied.year),data:form,reason}});setShowCreate(false);setForm({...emptyPilgrim});setReason('');setReload(x=>x+1);setMessage('Jemaah ditambahkan.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 function changePage(next:number){if(next===page)return;request.current++;setDetail(null);setChange(false);setDetailLoading(false);setPage(next)}
 function applyFilters(){const changed=JSON.stringify(filters)!==JSON.stringify(applied);if(changed||page!==1){request.current++;setDetail(null);setChange(false);setDetailLoading(false);setPage(1);if(changed)setApplied({...filters})}}
 function resetFilters(){const next={...filters,q:'',kloter:'',type:''};const changed=JSON.stringify(next)!==JSON.stringify(applied);setFilters(next);if(changed||page!==1){request.current++;setDetail(null);setChange(false);setDetailLoading(false);setPage(1);if(changed)setApplied(next)}}
 function closeDetail(){request.current++;setDetail(null);setChange(false);setDetailLoading(false)}
 const name=(id:string|null)=>organizations.find(o=>o.id===id)?.name||id||'—';
 return <>
 <section className="dash-panel pilgrim-worklist" aria-label="Pencarian jemaah">
  <form className="pilgrim-search-form" onSubmit={event=>{event.preventDefault();applyFilters()}}>
   <label>Nama / nomor porsi<input type="search" maxLength={100} value={filters.q} onChange={event=>setFilters({...filters,q:event.target.value})}/></label>
   <label>Kloter<input placeholder="BTH-01" value={filters.kloter} maxLength={30} onChange={event=>setFilters({...filters,kloter:event.target.value.toUpperCase()})}/></label>
   <label>Jenis haji / umrah<select aria-label="Jenis haji / umrah" value={filters.type} onChange={event=>setFilters({...filters,type:event.target.value})}>
    <option value="">Semua</option>{Object.entries(types).map(([key,label])=><option key={key} value={key}>{label}</option>)}
   </select></label>
   <div className="pilgrim-toolbar-actions">
    <button className="btn primary" type="submit"><Search size={16} aria-hidden="true"/>Cari jemaah</button>
    {(filters.q||filters.kloter||filters.type||applied.q||applied.kloter||applied.type)&&<button className="btn light" type="button" onClick={resetFilters}>Reset filter</button>}
    <IconButton label="Muat ulang data" disabled={loading} onClick={()=>{invalidateApiCache();setReload(value=>value+1)}}><RefreshCw size={16} aria-hidden="true"/></IconButton>
   </div>
  </form>
  {manager&&<button className="btn light" onClick={()=>setShowCreate(value=>!value)}>{showCreate?'Tutup formulir':'Tambah jemaah'}</button>}
 </section>
 {error&&<p role="alert" className="form-error">{error}</p>}{message&&<p role="status">{message}</p>}
 {showCreate&&<form onSubmit={create} className="dash-panel spaced-panel"><h2>Tambah jemaah · {applied.year}</h2><fieldset disabled={busy}><PilgrimFields form={form} onChange={setForm} organizations={organizations}/><label>Alasan penambahan *<textarea required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></label><button className="btn primary">Simpan jemaah</button></fieldset></form>}
 <section className="dash-panel spaced-panel" aria-busy={loading}>{loading&&!rows.length?<p role="status">Memuat data jemaah…</p>:<>{loading?<p className="pilgrim-result-count" role="status">Memuat halaman {page}… Hasil sebelumnya ditampilkan sementara.</p>:<p className="pilgrim-result-count" role="status">{total.toLocaleString('id-ID')} jemaah ditemukan · Halaman {shownPage}{(applied.q||applied.kloter||applied.type)?' · Filter aktif':''}</p>}<div className="table-wrap-live pilgrim-desktop-table"><table className="table-live"><thead><tr><th>Kloter</th><th>Jemaah / nomor porsi</th><th>Jenis</th><th>Nomor HP</th><th>Travel PPIU / PIHK</th><th>KBIHU</th><th>Status perjalanan</th><th>Aksi</th></tr></thead><tbody>{rows.map(p=><tr key={p.id}><td>{p.kloter_code}</td><td><strong>{p.full_name}</strong><small>{p.porsi_number}</small></td><td>{types[p.hajj_type]}</td><td>{p.phone||'—'}</td><td>{name(p.company_id)}</td><td>{name(p.kbihu_id)}</td><td>{journeyLabel(p)}</td><td><IconButton label="Lihat jemaah" className="btn light sm" disabled={loading} onClick={()=>void open(p)}><Eye size={15} aria-hidden="true"/></IconButton></td></tr>)}{!rows.length&&<tr><td colSpan={8}>Belum ada data jemaah sesuai filter. </td></tr>}</tbody></table></div><PilgrimMobileCards rows={rows} organizationName={name} onOpen={p=>{void open(p)}} busy={loading}/><PilgrimPager page={shownPage} total={total} busy={loading} onChange={changePage}/></>}</section>
 {(detail||detailLoading)&&<PilgrimDetailDialog title={detail?.full_name||'Rincian jemaah'} closeLabel="Tutup rincian" onClose={closeDetail}>
  {detailLoading?<p role="status">Memuat rincian jemaah…</p>:detail&&<><p className="pilgrim-detail-meta">Porsi {detail.porsi_number||'—'} · {detail.kloter_code||'Kloter belum ditetapkan'} · {journeyLabel(detail)}</p><dl className="manifest-details">{Object.entries(pilgrimLabels).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{key.endsWith('_id')?name((detail as unknown as Record<string,string>)[key]):changeValue(key,(detail as unknown as Record<string,unknown>)[key],organizations)}</dd></div>)}</dl>{canChange&&['ACTIVE','RETURNED'].includes(detail.status)&&<IconButton label="Ajukan perubahan data" className="btn primary" onClick={()=>setChange(v=>!v)}><Pencil size={16} aria-hidden="true"/></IconButton>}{change&&<ChangeForm key={detail.id} person={detail} organizations={organizations} onSaved={()=>{setChange(false);setMessage('Pengajuan dikirim. Data master berubah setelah disetujui Kanwil.');setReload(v=>v+1)}}/>}<details className="spaced-panel"><summary>Riwayat perubahan ({history.length})</summary>{history.length?history.map(h=><article key={h.id}><h3>{displayTime(h.created_at)}</h3><p>{h.reason}</p><details><summary>Data sebelum dan sesudah</summary><pre className="operational-json">{JSON.stringify({sebelum:h.old_value,sesudah:h.new_value},null,2)}</pre></details></article>):<p>Belum ada perubahan.</p>}</details></>}
 </PilgrimDetailDialog>}
 </>;
}
function ChangeForm({person,organizations,onSaved,request:existing}:{person:Pilgrim;organizations:OrganizationOption[];onSaved:()=>void;request?:Change}){
 const [kind,setKind]=useState(existing?.request_type||'CORRECTION'),[form,setForm]=useState<Record<string,string>>({...draft(person),...existing?.changes}),[reason,setReason]=useState(existing?.reason||''),[evidence,setEvidence]=useState(existing?.evidence_url||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const fields=kind==='CANCEL'?[]:kind==='TRANSFER'?transferFields:kind==='REPLACEMENT'?identityFields:[...identityFields,...transferFields];
 const original=draft(person),proposed=Object.fromEntries(fields.filter(k=>kind==='REPLACEMENT'||existing||String(form[k]||'')!==String(original[k]||'')).map(k=>[k,k.endsWith('_id')?(form[k]||null):form[k]]));
 async function save(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{const original=draft(person);const changes=Object.fromEntries(fields.filter(k=>kind==='REPLACEMENT'||existing||String(form[k]||'')!==String(original[k]||'')).map(k=>[k,k.endsWith('_id')?(form[k]||null):form[k]]));if(kind!=='CANCEL'&&!Object.keys(changes).length)throw Error('Ubah sedikitnya satu kolom.');await api(existing?'/data/changes/'+existing.id+'/resubmit':'/data/pilgrims/'+person.id+'/changes',{method:existing?'PATCH':'POST',body:{request_type:kind,base_version:person.version,version:existing?.version,changes,reason,evidence_url:evidence}});onSaved()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <form onSubmit={save} className="spaced-panel"><h3>{existing?'Perbaiki pengajuan':'Pengajuan perubahan jemaah'}</h3><p>Nomor porsi {person.porsi_number} tetap tercatat. Penggantian membuat identitas baru dan mempertahankan riwayat jemaah sebelumnya.</p>{error&&<p role="alert">{error}</p>}<fieldset disabled={busy}><label>Jenis perubahan<select aria-label="Jenis perubahan" value={kind} disabled={!!existing} onChange={e=>{setKind(e.target.value);setForm(draft(person))}}>{Object.entries(changeTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>{kind==='CANCEL'?<p>Pengajuan ini akan membatalkan keikutsertaan jemaah setelah disetujui.</p>:<PilgrimFields form={form} onChange={setForm} organizations={organizations} fields={fields}/>}<ChangeComparison person={person} changes={proposed} organizations={organizations}/><label>Alasan perubahan *<textarea required rows={3} maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)}/></label><label>Link Google Drive bukti (opsional)<input type="url" value={evidence} onChange={e=>setEvidence(e.target.value)}/></label><button className="btn primary">{existing?'Kirim ulang perubahan':'Kirim pengajuan perubahan'}</button></fieldset></form>;
}
function ChangeQueue({organizations}:{organizations:OrganizationOption[]}){
 const {user}=useAuth(),manager=['admin','operator'].includes(user?.role||'');const [rows,setRows]=useState<Change[]>([]),[page,setPage]=useState(1),[total,setTotal]=useState(0),[reload,setReload]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState(''),[selected,setSelected]=useState<Change|null>(null),[person,setPerson]=useState<Pilgrim|null>(null),[busy,setBusy]=useState(false),[decision,setDecision]=useState(''),[notes,setNotes]=useState(''),[reviewConfirmed,setReviewConfirmed]=useState(false);const seq=useRef(0);
 useEffect(()=>{let alive=true;setLoading(true);setRows([]);api<{requests:Change[];total:number}>('/data/changes?'+new URLSearchParams({page:String(page),size:'50'})).then(d=>{if(alive){setRows(d.requests);setTotal(d.total)}}).catch(e=>{if(alive)setError(e.message)}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[page,reload]);useEffect(()=>()=>{seq.current++},[]);
 async function open(r:Change){const s=++seq.current;setSelected(r);setPerson(null);setBusy(true);setNotes('');setDecision('');setReviewConfirmed(false);setError('');try{const d=await api<{entry:Pilgrim}>('/data/pilgrims/'+r.participation_id);if(s===seq.current){setPerson(flattenPilgrim(d.entry))}}catch(e){if(s===seq.current)setError((e as Error).message)}finally{if(s===seq.current)setBusy(false)}}
 async function review(e:React.FormEvent){e.preventDefault();if(!selected||!decision||!notes.trim()||!reviewConfirmed)return;setBusy(true);setError('');try{await api('/data/changes/'+selected.id+'/review',{method:'PATCH',body:{version:selected.version,status:decision,notes}});setSelected(null);setReload(v=>v+1);setMessage('Pemeriksaan disimpan.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <section className="dash-panel spaced-panel"><div className="dash-panel-head"><h2>Pengajuan Perubahan Data</h2><IconButton label="Muat ulang pengajuan" onClick={()=>{invalidateApiCache();setReload(x=>x+1)}}><RefreshCw size={16} aria-hidden="true"/></IconButton></div>{error&&!selected&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}{loading?<p role="status">Memuat pengajuan…</p>:<><p className="pilgrim-result-count" role="status">{total.toLocaleString('id-ID')} pengajuan perubahan · Halaman {page}</p><div className="table-wrap-live change-queue-desktop-table"><table className="table-live"><thead><tr><th>Tanggal</th><th>Jenis perubahan</th><th>Alasan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{displayTime(r.created_at)}</td><td>{changeTypes[r.request_type]}</td><td>{r.reason}</td><td>{statuses[r.status]}</td><td><IconButton label="Buka pengajuan" className="btn light sm" onClick={()=>void open(r)}><Eye size={15} aria-hidden="true"/></IconButton></td></tr>)}{!rows.length&&<tr><td colSpan={5}>Belum ada pengajuan perubahan.</td></tr>}</tbody></table></div><ChangeQueueMobileCards rows={rows} onOpen={r=>{void open(r)}} busy={false}/><Pager page={page} total={total} busy={loading} onChange={p=>{seq.current++;setSelected(null);setPage(p)}}/></>}{selected&&<PilgrimDetailDialog title={person?.full_name||'Rincian pengajuan'} closeLabel="Tutup pengajuan"
  busy={busy&&person!==null} onClose={()=>{seq.current++;setSelected(null);setBusy(false);setError('')}}>
  {error&&<p role="alert" className="form-error">{error}</p>}
  {!person&&busy&&<p role="status">Memuat data pembanding…</p>}
  {person&&<><p className="pilgrim-detail-meta">Porsi {person.porsi_number} · {changeTypes[selected.request_type]} · {statuses[selected.status]}</p><p><strong>Alasan pengajuan</strong><br/>{selected.reason}</p><ChangeComparison person={person} changes={selected.changes} organizations={organizations}/>{selected.evidence_url&&<DriveLink url={selected.evidence_url}/>}<p>Catatan Kanwil: {selected.review_notes||'—'}</p>{manager&&selected.status==='SUBMITTED'&&<form onSubmit={review}><ChangeReviewControls decision={decision} onDecision={setDecision} notes={notes} onNotes={setNotes} confirmed={reviewConfirmed} onConfirmed={setReviewConfirmed} busy={busy}/></form>}{selected.status==='NEEDS_REVISION'&&selected.requested_by===user?.id&&<ChangeForm key={selected.id} person={person} request={selected} organizations={organizations} onSaved={()=>{setSelected(null);setReload(x=>x+1);setMessage('Pengajuan dikirim ulang.')}}/>}</>}</PilgrimDetailDialog>}</section>;
}
import {safeDrive} from '../lib/operations';
export function DriveLink({url}:{url:string}){const safe=safeDrive(url);return safe?<a className="btn light" href={safe} target="_blank" rel="noopener noreferrer">Buka dokumen Drive</a>:<p>Tautan dokumen tidak valid.</p>;}
