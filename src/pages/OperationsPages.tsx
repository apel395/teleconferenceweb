import { useEffect, useState } from 'react';
import {ArrowLeft,Copy,Eye,Plus,RefreshCw,Search} from 'lucide-react';
import {IconButton} from '../components/IconButton';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useFormDraft } from '../hooks/useFormDraft';
import { loginForForm } from '../lib/formDraft';
import {flightInstant,localFlightTime} from '../lib/flights';
import {hajjReturnReportText,type ReturnReportRecord,type ReturnDetails} from '../lib/hajjReturnReport';
import './hajj-returns.css';

type Application = { id:string; reference:string; company_name:string; applicant_name:string; applicant_email:string; applicant_phone?:string; nib?:string|null; office_address?:string; description?:string; status:string; review_notes?:string|null; created_at:string; updated_at?:string };
type Report = { id:string; reference:string; kloter_code:string; regions:string[]; flight_number?:string; total_people?:number; male_count?:number; female_count?:number; status:string; created_at:string; [key:string]:unknown };
const applicationLabels: Record<string,string> = {submitted:'Dikirim',in_review:'Diperiksa',needs_revision:'Perlu perbaikan',forwarded:'Diteruskan ke proses resmi',closed:'Ditutup'};
const returnStages = [
  ['DRAFT', 'Keberangkatan', 'Konfirmasi setelah kloter berangkat.'],
  ['DEPARTED', 'Sudah berangkat', 'Lengkapi jadwal tiba, lalu simpan proses kepulangan.'],
  ['RETURNING', 'Kepulangan', 'Konfirmasi setelah kloter tiba. Simpan catatan jika ada kendala.'],
  ['RETURN_NOTES', 'Kepulangan dengan catatan', 'Tinjau catatan, lalu konfirmasi setelah kloter tiba.'],
  ['CLOSED', 'Sudah pulang', 'Perjalanan selesai.'],
] as const;

const returnStage = (value: unknown) => String(value || 'DRAFT');
const returnStageLabel = (stage: string) => returnStages.find(([key]) => key === stage)?.[1] ?? stage;
const returnCount = new Intl.NumberFormat('id-ID');
const returnDate = (value: unknown, timeZone = 'Asia/Jakarta') => {
  if (!value) return '—';
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('id-ID', {timeZone, dateStyle:'medium', timeStyle:'short'});
};

function ReturnStageBadge({stage}:{stage:string}){
  return <span className="kloter-stage" data-stage={stage}>{returnStageLabel(stage)}</span>;
}

function ReturnRegister({base}:{base:string}){
  const [reports,setReports]=useState<Report[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(true);
  const [revision,setRevision]=useState(0);
  const [params,setParams]=useSearchParams();
  const query=params.get('kloter_q') || '';
  const stage=params.get('kloter_tahap') || '';
  const listPath=base+'/laporan-kloter';
  const listState={kloterFilters:{query,stage}};

  useEffect(()=>{
    let active=true;
    setBusy(true);
    setError('');
    api<{reports:Report[]}>('/operations/returns')
      .then(data=>{if(active)setReports(data.reports)})
      .catch(err=>{if(active)setError(err instanceof Error ? err.message : 'Gagal memuat laporan.')})
      .finally(()=>{if(active)setBusy(false)});
    return ()=>{active=false};
  },[revision]);

  function filter(nextQuery:string,nextStage:string){
    const next=new URLSearchParams(params);
    if(nextQuery)next.set('kloter_q',nextQuery);else next.delete('kloter_q');
    if(nextStage)next.set('kloter_tahap',nextStage);else next.delete('kloter_tahap');
    setParams(next,{replace:true,state:{preserveScroll:true}});
  }

  const needle=query.trim().toLowerCase();
  const filtered=reports.filter(report=>
    (!stage||returnStage(report.journey_status)===stage) &&
    [report.kloter_code,report.reference,report.flight_number,...(report.regions ?? [])]
      .some(value=>String(value ?? '').toLowerCase().includes(needle))
  );

  function reportLink(report:Report){
    return <Link className="btn light sm" to={listPath+'/'+report.id} state={listState}
      aria-label={`Buka laporan ${report.kloter_code}`}>Buka laporan</Link>;
  }

  return <div className="dash-page managed-forms kloter-page">
    <header className="kloter-header">
      <div><h1>Pemulangan Kloter</h1><p>Pantau jadwal tiba dan tindak lanjut kloter Haji Reguler.</p></div>
      <Link className="btn primary" to={listPath+'/baru'} state={listState}><Plus size={16} aria-hidden="true"/>Buat laporan</Link>
    </header>
    <section className="dash-panel kloter-register" aria-label="Daftar laporan kloter">
      <div className="kloter-filters">
        <label>Cari laporan
          <span className="kloter-search"><Search size={17} aria-hidden="true"/>
            <input type="search" placeholder="Kloter, referensi, penerbangan, atau wilayah" value={query}
              onChange={event=>filter(event.target.value,stage)}/>
          </span>
        </label>
        <label>Tahap perjalanan
          <select value={stage} onChange={event=>filter(query,event.target.value)}>
            <option value="">Semua tahap</option>
            {returnStages.map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {(query||stage)&&<button type="button" className="btn light" onClick={()=>filter('','')}>Reset filter</button>}
      </div>
      {busy ? <p className="kloter-result" role="status">Memuat laporan…</p> : error ?
        <div className="kloter-result"><p className="form-error" role="alert">{error}</p>
          <button type="button" className="btn light" onClick={()=>setRevision(value=>value+1)}>Muat ulang</button>
        </div> : <>
          <p className="kloter-result" role="status">{returnCount.format(filtered.length)} dari {returnCount.format(reports.length)} laporan</p>
          {!filtered.length ? <p className="kloter-empty">{reports.length
            ? 'Tidak ada laporan yang cocok dengan filter.' : 'Belum ada laporan kepulangan kloter.'}</p> : <>
            <div className="kloter-table table-wrap-live">
              <table className="table-live">
                <thead><tr><th scope="col">Kloter</th><th scope="col">Wilayah</th><th scope="col">Penerbangan</th>
                  <th scope="col">Estimasi tiba (WIB)</th><th scope="col">Jumlah</th>
                  <th scope="col">Tahap</th><th scope="col">Aksi</th></tr></thead>
                <tbody>{filtered.map(report=><tr key={report.id}>
                  <th scope="row"><strong>{report.kloter_code}</strong><small>{report.reference} · {String(report.hajj_year || '—')}</small></th>
                  <td>{report.regions?.join(', ') || '—'}</td><td>{report.flight_number || '—'}</td>
                  <td>{returnDate(report.arrival_at)}</td>
                  <td>{report.total_people==null ? '—' : returnCount.format(report.total_people)}</td>
                  <td><ReturnStageBadge stage={returnStage(report.journey_status)}/></td>
                  <td>{reportLink(report)}</td>
                </tr>)}</tbody>
              </table>
            </div>
            <ul className="kloter-list">
              {filtered.map(report=><li key={report.id}>
                <div className="kloter-list-head"><strong>{report.kloter_code}</strong>
                  <ReturnStageBadge stage={returnStage(report.journey_status)}/></div>
                <small>{report.reference} · {String(report.hajj_year || '—')}</small>
                <dl className="kloter-facts">
                  <div><dt>Penerbangan</dt><dd>{report.flight_number || '—'}</dd></div>
                  <div><dt>Estimasi tiba (WIB)</dt><dd>{returnDate(report.arrival_at)}</dd></div>
                  <div><dt>Wilayah</dt><dd>{report.regions?.join(', ') || '—'}</dd></div>
                  <div><dt>Jumlah</dt><dd>{report.total_people==null ? '—' : returnCount.format(report.total_people)}</dd></div>
                </dl>
                {reportLink(report)}
              </li>)}
            </ul>
          </>}
        </>}
    </section>
  </div>;
}

export function PpiuForm(){
  const [form,setForm]=useState({applicant_name:'',applicant_email:'',applicant_phone:'',company_name:'',nib:'',office_address:'',description:''});
  const [reference,setReference]=useState(''); const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  const fields: [keyof typeof form,string,boolean][] = [['applicant_name','Nama penanggung jawab',true],['applicant_email','Email aktif',true],['applicant_phone','Nomor telepon / WhatsApp',true],['company_name','Nama badan usaha PPIU',true],['nib','NIB (jika tersedia)',false],['office_address','Alamat kantor',true],['description','Uraian pengajuan dan dokumen yang tersedia',true]];
  async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{const result=await api<{application:{reference:string}}>('/operations/ppiu/public',{method:'POST',body:form});setReference(result.application.reference)}catch(err){setError(err instanceof Error?err.message:'Gagal mengirim.')}finally{setBusy(false)}}
  return <main className="login-section"><div className="login-card" style={{maxWidth:680}}><h1>Pengajuan awal izin PPIU</h1><p>Petugas Riau memeriksa informasi awal dan mengarahkan proses perizinan nasional. Pengiriman formulir ini belum menerbitkan izin.</p>{reference?<div role="status"><h2>Pengajuan diterima</h2><p>Simpan nomor referensi <strong>{reference}</strong>.</p><Link className="btn primary full" to={`/cek-izin-ppiu?ref=${encodeURIComponent(reference)}`}>Lihat status</Link></div>:<form onSubmit={submit}>{fields.map(([key,label,required])=><label key={key}>{label}{key==='description'?<textarea value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} required={required} rows={4} style={{width:'100%',padding:12}}/>:<input type={key==='applicant_email'?'email':'text'} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})} required={required}/>}</label>)}{error&&<p className="form-error" role="alert">{error}</p>}<button className="btn primary full" disabled={busy}>{busy?'Mengirim…':'Kirim pengajuan awal'}</button></form>}<p><Link to="/layanan/perizinan-ppiu">Kembali ke informasi layanan</Link></p></div></main>;
}

export function PpiuTrack(){
  const [ref,setRef]=useState(new URLSearchParams(window.location.search).get('ref')||'');const [email,setEmail]=useState('');const [item,setItem]=useState<Application|null>(null);const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');setItem(null);try{const result=await api<{application:Application}>(`/operations/ppiu/track?reference=${encodeURIComponent(ref.trim())}&email=${encodeURIComponent(email.trim())}`);setItem(result.application)}catch(err){setError(err instanceof Error?err.message:'Gagal memeriksa status.')}finally{setBusy(false)}}
  return <main className="login-section"><div className="login-card"><h1>Status pengajuan PPIU</h1><p>Masukkan referensi dan email yang dipakai saat pengajuan.</p><form onSubmit={submit}><label>Nomor referensi<input required value={ref} onChange={e=>setRef(e.target.value)}/></label><label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>{error&&<p className="form-error" role="alert">{error}</p>}<button className="btn primary full" disabled={busy}>{busy?'Memeriksa…':'Cek status'}</button></form>{item&&<section role="status"><h2>{item.company_name}</h2><p>{item.reference} · {applicationLabels[item.status]||item.status}</p>{item.review_notes&&<p>Catatan petugas: {item.review_notes}</p>}</section>}</div></main>;
}

export function OperationsDashboard({base,kind}:{base:string;kind:'returns'|'ppiu'}){
  return kind==='returns' ? <ReturnRegister base={base}/> : <PpiuOperationsDashboard/>;
}

function PpiuOperationsDashboard(){
  const [applications,setApplications]=useState<Application[]>([]);
  const [error,setError]=useState(''),[message,setMessage]=useState('');
  const [busy,setBusy]=useState(true),[saving,setSaving]=useState(false);
  const [query,setQuery]=useState(''),[statusFilter,setStatusFilter]=useState('');
  const [params,setParams]=useSearchParams();
  const selectedId=params.get('pengajuan');
  const selected=applications.find(item=>item.id===selectedId);
  const [reviewStatus,setReviewStatus]=useState(''),[reviewNotes,setReviewNotes]=useState('');
  async function load(){setBusy(true);setError('');try{const d=await api<{applications:Application[]}>('/operations/ppiu');setApplications(d.applications)}catch(err){setError(err instanceof Error?err.message:'Gagal memuat data.')}finally{setBusy(false)}}
  useEffect(()=>{void load()},[]);
  useEffect(()=>{setReviewStatus(selected?.status||'');setReviewNotes(selected?.review_notes||'')},[selected?.id,selected?.status,selected?.review_notes]);
  const filtered=applications.filter(item=>(!statusFilter||item.status===statusFilter)&&`${item.reference} ${item.company_name} ${item.applicant_name} ${item.applicant_email} ${item.applicant_phone||''}`.toLowerCase().includes(query.toLowerCase().trim()));
  function openApplication(id:string|null){const next=new URLSearchParams(params);if(id)next.set('pengajuan',id);else next.delete('pengajuan');setError('');setMessage('');setParams(next)}
  async function saveReview(e:React.FormEvent){e.preventDefault();if(!selected||saving)return;setSaving(true);setError('');setMessage('');try{const d=await api<{application:Application}>(`/operations/ppiu/${selected.id}`,{method:'PATCH',body:{status:reviewStatus,review_notes:reviewNotes}});setApplications(items=>items.map(item=>item.id===d.application.id?d.application:item));setMessage('Status dan catatan petugas berhasil disimpan.')}catch(err){setError(err instanceof Error?err.message:'Gagal menyimpan.')}finally{setSaving(false)}}
  const date=(value?:string)=>value?new Date(value).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}):'—';
  if(selectedId){
    return <div className="dash-page managed-forms"><div className="dash-page-head"><h2>Detail pengajuan PPIU</h2><IconButton label="Kembali ke daftar" disabled={saving} onClick={()=>openApplication(null)}><ArrowLeft size={16} aria-hidden="true"/></IconButton></div>{error&&<p className="form-error" role="alert">{error}</p>}{busy?<p role="status">Memuat pengajuan…</p>:!selected?<div className="dash-panel"><p>Pengajuan tidak ditemukan dalam daftar.</p><IconButton label="Muat ulang" onClick={()=>void load()}><RefreshCw size={16} aria-hidden="true"/></IconButton></div>:<><section className="dash-panel"><h3>{selected.company_name}</h3><p>{selected.reference} · <span className={`status-pill ${selected.status}`}>{applicationLabels[selected.status]||selected.status}</span></p><dl className="form-grid">{[['Nama penanggung jawab',selected.applicant_name],['Email',selected.applicant_email],['Nomor telepon / WhatsApp',selected.applicant_phone],['NIB',selected.nib],['Alamat kantor',selected.office_address],['Tanggal pengajuan',date(selected.created_at)],['Terakhir diperbarui',date(selected.updated_at)]].map(([label,value])=><div key={label}><dt><strong>{label}</strong></dt><dd style={{margin:'6px 0 18px',whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{value||'—'}</dd></div>)}</dl><h3>Uraian pengajuan dan dokumen yang tersedia</h3><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{selected.description||'Tidak ada uraian.'}</p></section><form className="dash-panel managed-form spaced-panel" onSubmit={saveReview}><h3>Tindak lanjut petugas</h3><label>Status pengajuan<select required disabled={saving} value={reviewStatus} onChange={e=>setReviewStatus(e.target.value)}>{Object.entries(applicationLabels).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label><label>Catatan petugas<textarea rows={5} maxLength={4000} disabled={saving} value={reviewNotes} onChange={e=>setReviewNotes(e.target.value)}/></label>{message&&<p className="form-notice" role="status">{message}</p>}<button type="submit" className="btn primary" disabled={saving}>{saving?'Menyimpan…':'Simpan tindak lanjut'}</button></form></>}</div>;
  }
  return <div className="dash-page managed-forms"><div className="dash-page-head"><div><h2>Pengajuan awal PPIU</h2><p>Pemeriksaan awal administrasi; penerbitan izin mengikuti sistem nasional.</p></div><IconButton label="Muat ulang" disabled={busy} onClick={()=>void load()}><RefreshCw size={16} aria-hidden="true"/></IconButton></div>{error&&<p className="form-error" role="alert">{error}</p>}<div className="dash-panel"><div className="form-grid"><label>Cari pengajuan<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Referensi, perusahaan, pemohon, atau kontak"/></label><label>Status<select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="">Semua status</option>{Object.entries(applicationLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div>{busy?<p role="status">Memuat…</p>:<><p>{filtered.length} pengajuan</p><div className="table-wrap-live"><table className="table-live"><caption style={{textAlign:'left',paddingBottom:12}}>Daftar pengajuan perizinan PPIU</caption><thead><tr><th scope="col">Referensi</th><th scope="col">Perusahaan</th><th scope="col">Penanggung jawab</th><th scope="col">Kontak</th><th scope="col">Tanggal pengajuan</th><th scope="col">Status</th><th scope="col">Aksi</th></tr></thead><tbody>{filtered.map(item=><tr key={item.id}><td style={{overflowWrap:'anywhere'}}>{item.reference}</td><td><strong>{item.company_name}</strong></td><td>{item.applicant_name}</td><td>{item.applicant_email}<br/>{item.applicant_phone||'—'}</td><td>{date(item.created_at)}</td><td><span className={`status-pill ${item.status}`}>{applicationLabels[item.status]||item.status}</span></td><td><IconButton label={`Lihat pengajuan ${item.reference}`} className="btn light sm" onClick={()=>openApplication(item.id)}><Eye size={15} aria-hidden="true"/></IconButton></td></tr>)}{!filtered.length&&<tr><td colSpan={7}>{applications.length?'Tidak ada pengajuan yang sesuai pencarian.':'Belum ada pengajuan PPIU.'}</td></tr>}</tbody></table></div></>}</div></div>;
}

export function ReturnReportEditor({base='/staff',publicEntry=false}:{base?:string;publicEntry?:boolean}){
  const {id}=useParams();
  const nav=useNavigate();
  const location=useLocation();
  const {isAuth,user}=useAuth();
  const isNew=publicEntry||id==='baru';
  const allowed=isAuth&&user?.role==='admin';
  const targetBase=user?.role==='admin'?'/admin':base;
  const listFilters=location.state?.kloterFilters;
  const listParams=new URLSearchParams();
  if(typeof listFilters?.query==='string'&&listFilters.query)listParams.set('kloter_q',listFilters.query);
  if(typeof listFilters?.stage==='string'&&listFilters.stage)listParams.set('kloter_tahap',listFilters.stage);
  const backTo=publicEntry?'/layanan?category=Pelaporan':`${base}/laporan-kloter${listParams.size?'?'+listParams:''}`;

  const {value:report,setValue:setReport,persist,clear,storageAvailable}=useFormDraft<Partial<Report>>(
    'return-kloter',publicEntry,
    ()=>({hajj_year:new Date().getFullYear(),kloter_code:'',regions:[],status:'draft',report_details:{}}),
    value=>Boolean(value&&typeof value==='object'&&typeof (value as Partial<Report>).kloter_code==='string'&&Array.isArray((value as Partial<Report>).regions))
  );
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [savedReport,setSavedReport]=useState<Report|null>(null);
  const [returnNotes,setReturnNotes]=useState('');
  const [revision,setRevision]=useState(0);
  const loaded=!isNew&&savedReport?.id===id;
  const dirty=loaded&&report!==savedReport;

  useEffect(()=>{
    if(isNew)return;
    let active=true;
    setError('');
    setNotice('');
    api<{report:Report}>(`/operations/returns/${id}`)
      .then(({report:record})=>{
        if(!active)return;
        setReport(record);
        setSavedReport(record);
        setReturnNotes(String(record.return_notes ?? ''));
      })
      .catch(err=>{if(active)setError(err instanceof Error?err.message:'Gagal memuat laporan.')});
    return ()=>{active=false};
  },[id,isNew,revision,setReport]);
  const fields:[string,string,string][]=[['hajj_year','Tahun Haji','number'],['kloter_code','Kode kloter','text'],['regions','Kabupaten/kota (pisahkan koma)','text'],['wave','Gelombang','number'],['flight_number','Nomor penerbangan','text'],['origin','Bandara asal','text'],['destination','Bandara tujuan','text'],['departure_at','Estimasi Take Off (WAS - Saudi)','datetime-local'],['arrival_at','Estimasi Landing (WIB - Indonesia)','datetime-local'],['total_people','Total jemaah dan petugas','number'],['male_count','Laki-laki','number'],['female_count','Perempuan','number'],['risk_high','Risti berat','number'],['risk_medium','Risti sedang','number'],['risk_low','Risti ringan','number'],['non_risk','Non risti','number'],['under_60','Usia di bawah 60','number'],['age_60_plus','Usia 60 ke atas','number'],['wheelchair_count','Membutuhkan kursi roda','number'],['hospitalized_count','Masih dirawat','number'],['death_count','Meninggal','number']];
  const details=(report.report_details||{}) as ReturnDetails;
  const extraCounts:[keyof ReturnDetails,string][]=[
   ['risk_total','Jumlah Risti'],['risk_male','Risti Laki-laki'],['risk_female','Risti Perempuan'],
   ['mutation_out_count','Mutasi keluar'],['mutation_in_count','Mutasi masuk / Tanazul'],
   ['supervision_count','Perlu pengawasan'],['ambulance_count','Memerlukan ambulans']
  ];
  const extraTexts:[keyof ReturnDetails,string][]=[
   ['origin_airport','Nama bandara asal'],['destination_airport','Nama bandara tujuan'],
   ['inflight_handling','Penanganan selama penerbangan'],['ambulance_details','Keterangan ambulans'],
   ['all_indonesia_url','Link All Indonesia (Google Drive)'],['important_notes','Catatan untuk PPIH Embarkasi']
  ];
  function setExtra(key:keyof ReturnDetails,value:string,numeric=false){
   setReport(old=>({...old,report_details:{...((old.report_details||{}) as ReturnDetails),[key]:numeric?(value===''?null:Number(value)):value}}));
  }
  async function copyReport(internal:boolean){
   if(internal&&!window.confirm('Laporan internal memuat identitas dan kondisi kesehatan. Bagikan hanya kepada petugas berwenang melalui jalur resmi yang aman. Lanjutkan?'))return;
   try{await navigator.clipboard.writeText(hajjReturnReportText(report as unknown as ReturnReportRecord,internal));setError('')}
   catch{setError('Izin clipboard ditolak. Silakan salin dari pratinjau.')}
  }
  const groups:{key:string;title:string;labels:string[]}[]=[
    {key:'staff',title:'Petugas kloter',labels:['Jabatan','Nama','Kontak']},
    {key:'accommodation',title:'Penempatan hotel',labels:['Kota','Sektor','Hotel']},
    {key:'disease_counts',title:'Penyakit terbanyak (agregat)',labels:['Kode / penyakit','Jumlah']},
    {key:'sensitive_cases',title:'Kasus khusus (rahasia petugas)',labels:['Jenis kasus','Nama jemaah','Nomor porsi','Usia','Diagnosis','Asal kloter','Catatan']},
  ];
  const stage=returnStage(report.journey_status);
  const editable=stage!=='CLOSED';
  const stageInfo=returnStages.find(([key])=>key===stage);
  const inReturn=['DEPARTED','RETURNING','RETURN_NOTES'].includes(stage);
  const history=(report.journey_history ?? []) as {at:string;actor_name:string;state:string;details:string}[];
  function items(key:string):Record<string,string>[]{return Array.isArray(report[key])?report[key] as Record<string,string>[]:[]}
  function setItem(key:string,index:number,field:string,value:string){setReport(old=>({...old,[key]:items(key).map((item,i)=>i===index?{...item,[field]:value}:item)}))}
  function addItem(key:string){setReport(old=>({...old,[key]:[...items(key),{}]}))}
  function removeItem(key:string,index:number){setReport(old=>({...old,[key]:items(key).filter((_,i)=>i!==index)}))}
  function setField(key:string,value:string,type:string){setReport(old=>({...old,[key]:key==='regions'?value.split(',').map(s=>s.trim()).filter(Boolean):type==='number'?(value===''?null:Number(value)):type==='datetime-local'?(value?flightInstant(value,key==='departure_at'?'Asia/Riyadh':'Asia/Jakarta'):null):value}))}
  async function save(event:React.FormEvent){
    event.preventDefault();
    if(busy||!editable)return;
    if(!isAuth){
      if(persist())nav(loginForForm(location.pathname));
      else setError('Penyimpanan sementara browser tidak tersedia. Aktifkan penyimpanan browser sebelum login agar isian tidak hilang.');
      return;
    }
    if(!allowed){setError('Laporan kloter hanya dapat dikirim dengan akun Admin Kanwil. Isian tetap tersimpan.');return}
    setBusy(true);
    setError('');
    setNotice('');
    try{
      const body={...report};
      for(const key of ['id','reference','status','created_at','created_by','updated_at','submitted_at','reviewed_at','reviewed_by'])delete body[key];
      const {report:record}=await api<{report:Report}>(isNew?'/operations/returns':`/operations/returns/${id}`,{method:isNew?'POST':'PATCH',body});
      clear();
      setReport(record);
      setSavedReport(record);
      setNotice('Laporan tersimpan.');
      if(isNew)nav(`${targetBase}/laporan-kloter/${record.id}`,{replace:true,state:location.state});
    }catch(err){setError(err instanceof Error?err.message:'Gagal menyimpan.')}
    finally{setBusy(false)}
  }

  async function changeJourney(nextStage:string){
    if(busy||dirty||!loaded)return;
    setBusy(true);
    setError('');
    setNotice('');
    try{
      const {report:record}=await api<{report:Report}>(`/operations/returns/${id}/journey`,{
        method:'PATCH',
        body:{journey_status:nextStage,return_notes:returnNotes,updated_at:report.updated_at,confirmed_arrived:nextStage==='CLOSED'},
      });
      setReport(record);
      setSavedReport(record);
      setReturnNotes(String(record.return_notes ?? ''));
      setNotice('Tahap perjalanan diperbarui.');
    }catch(err){setError(err instanceof Error?err.message:'Gagal mengubah status.')}
    finally{setBusy(false)}
  }

  const back=<Link className="kloter-back" to={backTo}><ArrowLeft size={16} aria-hidden="true"/>Kembali ke {publicEntry?'layanan':'daftar'}</Link>;
  if(!isNew&&!loaded)return <div className="dash-page kloter-page">{back}
    {error ? <section className="dash-panel">
      <p className="form-error" role="alert">{error}</p>
      <button type="button" className="btn light" onClick={()=>setRevision(value=>value+1)}>Muat ulang</button>
    </section> : <p role="status">Memuat laporan kloter…</p>}
  </div>;

  return <div className="dash-page managed-forms kloter-page">
    {back}
    <header className="kloter-header">
      <div><h1>{isNew?'Buat laporan kloter':`Kloter ${report.kloter_code || '—'}`}</h1>
        {report.reference&&<p>{report.reference} · {String(report.hajj_year || '—')}</p>}
      </div>
      <ReturnStageBadge stage={stage}/>
    </header>
    {loaded&&<section className="dash-panel kloter-summary" aria-label="Ringkasan kloter">
      <dl className="kloter-facts">
        <div><dt>Wilayah</dt><dd>{report.regions?.join(', ') || '—'}</dd></div>
        <div><dt>Penerbangan</dt><dd>{report.flight_number || '—'}</dd></div>
        <div><dt>Estimasi berangkat (WAS)</dt><dd>{returnDate(report.departure_at,'Asia/Riyadh')}</dd></div>
        <div><dt>Estimasi tiba (WIB)</dt><dd>{returnDate(report.arrival_at)}</dd></div>
        <div><dt>Jemaah dan petugas</dt><dd>{report.total_people==null?'—':returnCount.format(report.total_people)}</dd></div>
      </dl>
    </section>}
    {publicEntry&&!isAuth&&<p className="form-notice">Login Admin Kanwil diperlukan saat menyimpan. Isian sementara tersimpan di tab ini.</p>}
    {publicEntry&&!storageAvailable&&<p className="form-error" role="alert">Penyimpanan sementara browser tidak tersedia. Simpan sebelum meninggalkan halaman.</p>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    {notice&&<p className="form-notice" role="status">{notice}</p>}
    <div className={loaded?'kloter-layout':undefined}>
      {loaded&&<aside className="dash-panel kloter-actions" aria-labelledby="kloter-stage-title">
        <h2 id="kloter-stage-title">Tahap perjalanan kloter</h2>
        <ol className="kloter-progress" aria-label="Urutan tahap perjalanan">
          {returnStages.filter(([key])=>key!==(stage==='RETURN_NOTES'?'RETURNING':'RETURN_NOTES')).map(([key,label])=>
            <li key={key} aria-current={key===stage?'step':undefined}>{label}</li>
          )}
        </ol>
        <h3>Tindak lanjut</h3>
        {stageInfo&&<p>{stageInfo[2]}</p>}
        {dirty&&editable&&<p className="form-notice">Simpan perubahan laporan sebelum mengubah tahap.</p>}
        {Boolean(report.return_notes)&&<p className="kloter-note"><strong>Catatan tersimpan</strong>{String(report.return_notes)}</p>}
        {(stage==='DRAFT'||inReturn)&&<label>Catatan kendala / kondisi khusus
          <textarea rows={3} maxLength={4000} value={returnNotes} disabled={busy} onChange={event=>setReturnNotes(event.target.value)}/>
        </label>}
        <div className="kloter-action-buttons">
          {stage==='DRAFT'&&<button type="button" className="btn primary" disabled={busy||dirty}
            onClick={()=>void changeJourney('DEPARTED')}>Konfirmasi Sudah Berangkat</button>}
          {inReturn&&<>
            <button type="button" className={stage==='DEPARTED'?'btn primary':'btn light'} disabled={busy||dirty}
              onClick={()=>void changeJourney(returnNotes.trim()?'RETURN_NOTES':'RETURNING')}>Simpan proses kepulangan</button>
            {stage!=='DEPARTED'&&<button type="button" className="btn primary" disabled={busy||dirty} onClick={()=>{
              if(window.confirm('Pastikan jemaah telah tiba. Tandai Sudah Pulang dan tutup tiket kloter?'))void changeJourney('CLOSED');
            }}>Konfirmasi Sudah Pulang</button>}
          </>}
        </div>
        <details className="kloter-disclosure">
          <summary>Riwayat perjalanan ({history.length})</summary>
          {history.length ? <ol className="kloter-history">{history.map((item,index)=><li key={index}>
            <strong>{returnStageLabel(item.state)}</strong>
            <small>{returnDate(item.at)} WIB · {item.actor_name}</small>
            {item.details&&<p>{item.details}</p>}
          </li>)}</ol> : <p>Belum ada perubahan tahap.</p>}
        </details>
      </aside>}
      <div className="kloter-editor-main">
        <form className="dash-panel managed-form hajj-return-editor" onSubmit={save} aria-label="Data laporan kloter">
          <fieldset className="kloter-editor-fields" disabled={busy}>

 <section><h2>1. Informasi Penerbangan</h2><div className="form-grid">{fields.slice(0,9).map(([key,label,type])=><label key={key}>{label}<input type={type} min={type==='number'?0:undefined} required={key==='kloter_code'} disabled={!editable} value={key==='regions'?(report.regions||[]).join(', '):type==='datetime-local'?localFlightTime(String(report[key]||''),key==='departure_at'?'Asia/Riyadh':'Asia/Jakarta'):String(report[key]??'')} onChange={e=>setField(key,e.target.value,type)}/></label>)}{extraTexts.slice(0,2).map(([key,label])=><label key={key}>{label}<input maxLength={500} disabled={!editable} value={String(details[key]??'')} onChange={e=>setExtra(key,e.target.value)}/></label>)}</div><p>Berangkat: WAS (Asia/Riyadh). Tiba: WIB (Asia/Jakarta). Waktu dikonversi sesuai zona bandara, bukan zona komputer.</p></section>
 {groups.filter(g=>['staff','accommodation'].includes(g.key)).map((group,index)=><fieldset key={group.key} className="operations-group"><legend>{index===0?'2. Informasi Petugas Kloter':'3. Informasi Penempatan Kloter'}</legend>{items(group.key).map((item,i)=><div key={i} className="operations-row">{group.labels.map(label=><label key={label}>{label}<input value={item[label]||''} disabled={!editable} onChange={e=>setItem(group.key,i,label,e.target.value)}/></label>)}{editable&&<button className="btn light sm" type="button" onClick={()=>removeItem(group.key,i)}>Hapus</button>}</div>)}{editable&&<button className="btn light sm" type="button" onClick={()=>addItem(group.key)}>Tambah baris</button>}</fieldset>)}
 <section><h2>4. Informasi Kondisi Jemaah</h2><div className="form-grid">{fields.slice(9).map(([key,label,type])=><label key={key}>{label}<input type={type} min={0} disabled={!editable} value={String(report[key]??'')} onChange={e=>setField(key,e.target.value,type)}/></label>)}{extraCounts.map(([key,label])=><label key={key}>{label}<input type="number" min={0} disabled={!editable} value={String(details[key]??'')} onChange={e=>setExtra(key,e.target.value,true)}/></label>)}</div>{report.total_people!=null&&report.male_count!=null&&report.female_count!=null&&Number(report.total_people)!==Number(report.male_count)+Number(report.female_count)&&<p role="status" className="form-notice">Periksa total jemaah: laki-laki + perempuan tidak sesuai jumlah keseluruhan.</p>}</section>
 {groups.filter(g=>g.key==='disease_counts').map(group=><fieldset key={group.key} className="operations-group"><legend>5. Top 10 Penyakit (Agregat)</legend>{items(group.key).map((item,i)=><div key={i} className="operations-row">{group.labels.map(label=><label key={label}>{label}<input value={item[label]||''} disabled={!editable} onChange={e=>setItem(group.key,i,label,e.target.value)}/></label>)}{editable&&<button type="button" className="btn light sm" onClick={()=>removeItem(group.key,i)}>Hapus</button>}</div>)}{editable&&items(group.key).length<10&&<button type="button" className="btn light sm" onClick={()=>addItem(group.key)}>Tambah penyakit</button>}</fieldset>)}
 {groups.filter(g=>g.key==='sensitive_cases').map(group=><fieldset key={group.key} className="operations-group"><legend>6. Informasi Kondisi Khusus (Rahasia Petugas)</legend><p>Rincian hanya untuk akses operasional berwenang. Masukkan nama, porsi, diagnosis, asal kloter, serta catatan seperlunya.</p>{items(group.key).map((item,i)=><div key={i} className="operations-row">{group.labels.map(label=><label key={label}>{label}{label==='Jenis kasus'?<select disabled={!editable} value={item[label]||''} onChange={e=>setItem(group.key,i,label,e.target.value)}><option value="">Pilih kasus</option>{['Kursi roda','Dirawat','Mutasi masuk','Mutasi keluar','Pengawasan','Rujukan','Ambulans','Meninggal','Lainnya'].map(v=><option key={v}>{v}</option>)}</select>:<input value={item[label]||''} disabled={!editable} onChange={e=>setItem(group.key,i,label,e.target.value)}/>}</label>)}{editable&&<button className="btn light sm" type="button" onClick={()=>removeItem(group.key,i)}>Hapus</button>}</div>)}{editable&&<button className="btn light sm" type="button" onClick={()=>addItem(group.key)}>Tambah kasus khusus</button>}</fieldset>)}
 <section><h2>7. Keterangan Kepulangan</h2><div className="form-grid">{extraTexts.slice(2).map(([key,label])=><label key={key}>{label}{key==='all_indonesia_url'?<input type="url" maxLength={2048} disabled={!editable} value={String(details[key]??'')} onChange={e=>setExtra(key,e.target.value)}/>:<textarea rows={2} maxLength={2000} disabled={!editable} value={String(details[key]??'')} onChange={e=>setExtra(key,e.target.value)}/>}</label>)}</div><label>Catatan operasional<textarea rows={3} maxLength={8000} disabled={!editable} value={String(report.notes||'')} onChange={e=>setField('notes',e.target.value,'text')}/></label></section>
 {editable&&<button className="btn primary" disabled={busy}>{busy?'Menyimpan…':!isAuth?'Login untuk simpan':'Simpan laporan'}</button>}
          </fieldset>
        </form>
        <details className="dash-panel kloter-disclosure kloter-preview">
          <summary>Pratinjau dan salin laporan</summary>
          <p>Ringkasan koordinasi menyembunyikan nama dan diagnosis kasus khusus. Simpan formulir sebelum membagikan isian terbaru.</p>
          <div className="kloter-action-buttons">
            <button type="button" className="btn light" onClick={()=>void copyReport(false)}><Copy size={16} aria-hidden="true"/>Salin ringkasan</button>
            {allowed&&<button type="button" className="btn light" onClick={()=>void copyReport(true)}><Copy size={16} aria-hidden="true"/>Salin laporan internal</button>}
          </div>
          <pre className="hajj-return-preview">{hajjReturnReportText(report as unknown as ReturnReportRecord,false)}</pre>
        </details>
      </div>
    </div>
  </div>;
}
