import {useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {RefreshCw} from 'lucide-react';
import {api,invalidateApiCache,configureApiCache,primeDashboardCache,getToken,type CacheContext} from '../lib/api';
import {useAuth} from '../hooks/useAuth';
import {roleNames} from './PortalPages';
import MonitoringDashboard from './MonitoringDashboard';
import {AccountRequestSummary} from './TravelAccountRequest';
import JourneyDashboard from './JourneyDashboard';
import {jakartaDay} from '../lib/flights';
type Diff={before_count:number;after_count:number;added:number;removed:number;changed:number;identity_review:number};
type Summary={pilgrims?:{participations:number;unique_people:number;active:number;cancelled:number;regular:number;special:number;umrah:number;kloters:number};kloters?:{kloter_code:string;participations:number;unique_people:number}[];data_changes?:{submitted:number;needs_revision:number};manifest_comparison?:{pre_departure:Diff|null;departure_return:Diff|null};journeys?:Record<string,number>;licenses?:Record<string,number>;manasik?:{reports:number;sessions:number;attendance_count:number;unique_participants:null};conditions?:Record<string,number>;complaints?:Record<string,number>;system?:{accounts:number;unprovisioned:number}};
type Dashboard={role:string;year:number;summary:Summary;cache?:CacheContext};
const actions=[['journeys','tiket-perjalanan','Laporan Perjalanan Jemaah'],['manifests','jemaah','Data Jemaah'],['manasik','manasik','Pelaporan Manasik'],['licenses','perizinan','Pengajuan Perizinan'],['hajj_staff','kondisi-jemaah','Kondisi Jemaah'],['complaints','pengaduan','Pengaduan Jemaah'],['chat','chat','Chat Jemaah'],['materials','materi','Materi, FAQ & Bantuan'],['accounts','akun','Akun & Organisasi'],['supervision','pengawasan','Pengawasan'],['consultations','layanan-konsultasi','Konsultasi / Video Call']];
const count=(n?:number)=>Number(n||0).toLocaleString('id-ID');
const labels:Record<string,string>={DRAFT:'Draft',PENDING_REVIEW:'Menunggu pemeriksaan',SUBMITTED:'Siap berangkat',DEPARTED:'Sudah berangkat',RETURNING:'Persiapan kepulangan',RETURN_NOTES:'Kepulangan dengan catatan',CLOSED:'Sudah pulang',submitted:'Menunggu pemeriksaan',in_review:'Diperiksa',needs_revision:'Perlu perbaikan',forwarded:'Diteruskan',closed:'Ditutup',OPEN:'Terbuka',IN_PROGRESS:'Ditangani',RESOLVED:'Selesai',menunggu:'Menunggu',diproses:'Diproses',selesai:'Selesai',dikembalikan:'Perlu dilengkapi'};
export function RoleDashboardPanels({summary:s,base,can}:{summary:Summary;base:string;can:(module:string)=>boolean}){
 const cards:[string,number|undefined,string,string][]=[];
 if(s.pilgrims&&can('manifests'))cards.push(['Jemaah aktif',s.pilgrims.active,'jemaah','manifests'],['Kloter',s.pilgrims.kloters,'jemaah','manifests'],['Perubahan menunggu',s.data_changes?.submitted,'jemaah?tab=changes','manifests']);
 if(s.licenses&&can('licenses'))cards.push(['Perizinan menunggu',(s.licenses.submitted||0)+(s.licenses.in_review||0),'perizinan','licenses']);
 if(s.conditions&&can('hajj_staff'))cards.push(['Kondisi perlu tindak lanjut',(s.conditions.OPEN||0)+(s.conditions.IN_PROGRESS||0),'kondisi-jemaah','hajj_staff']);
 if(s.complaints&&can('complaints'))cards.push(['Pengaduan aktif',(s.complaints.menunggu||0)+(s.complaints.diproses||0),'pengaduan','complaints']);
 if(s.system&&can('accounts'))cards.push(['Akun terdaftar',s.system.accounts,'akun','accounts']);
 return <>{cards.length>0&&<div className="role-stat-grid">{cards.map(([label,value,path])=><Link to={`${base}/${path}`} className="role-stat" key={label}><span>{label}</span><strong>{count(value)}</strong></Link>)}</div>}<div className="role-dashboard-grid">{s.pilgrims&&can('manifests')&&<section className="dash-panel"><h2>Jemaah berdasarkan layanan</h2>{[['Haji reguler',s.pilgrims.regular],['Haji khusus',s.pilgrims.special],['Umrah',s.pilgrims.umrah],['Jemaah batal',s.pilgrims.cancelled]].map(([label,n])=><div className="role-metric" key={label}><span>{label}</span><strong>{count(Number(n))}</strong></div>)}<p>{count(s.pilgrims.participations)} keikutsertaan · {count(s.pilgrims.unique_people)} orang unik.</p></section>}{[['licenses','Status perizinan',s.licenses,'perizinan'],['complaints','Status pengaduan',s.complaints,'pengaduan'],['hajj_staff','Laporan kondisi jemaah',s.conditions,'kondisi-jemaah']].map(([module,title,values,path])=>values&&can(String(module))?<section className="dash-panel" key={String(module)}><h2>{String(title)}</h2>{Object.entries(values).length?Object.entries(values).map(([key,n])=><div key={key} className="role-metric"><span>{labels[key]||key}</span><strong>{count(n)}</strong></div>):<p>Belum ada data pada tahun ini.</p>}<Link to={`${base}/${path}`}>Lihat rincian</Link></section>:null)}{s.manasik&&can('manasik')&&<section className="dash-panel"><h2>Manasik</h2><div className="role-metric"><span>Laporan kegiatan</span><strong>{count(s.manasik.reports)}</strong></div><div className="role-metric"><span>Sesi di berbagai lokasi</span><strong>{count(s.manasik.sessions)}</strong></div><div className="role-metric"><span>Total kehadiran</span><strong>{count(s.manasik.attendance_count)}</strong></div><p>Kehadiran dapat berulang antar sesi. Jumlah peserta unik belum dihitung.</p><Link to={`${base}/manasik`}>Lihat laporan manasik</Link></section>}</div>{s.manifest_comparison&&can('manifests')&&<section className="dash-panel spaced-panel"><h2>Perbandingan Manifest Terbaru</h2>{([['Pramanifest → Keberangkatan',s.manifest_comparison.pre_departure],['Keberangkatan → Kepulangan',s.manifest_comparison.departure_return]] as [string,Diff|null][]).map(([title,d])=><article key={title} className="spaced-panel"><h3>{title}</h3>{d?<p>{count(d.before_count)} → {count(d.after_count)} jemaah · Tambah {count(d.added)} · Tidak tercantum {count(d.removed)} · Berubah {count(d.changed)} · Identitas perlu diperiksa {count(d.identity_review)}</p>:<p>Lengkapi kedua tahap manifest untuk menampilkan perbandingan.</p>}</article>)}<Link to={`${base}/jemaah?tab=manifest`}>Buka manifest</Link></section>}{s.kloters&&can('manifests')&&<section className="dash-panel spaced-panel"><h2>Rekap per Kloter</h2><div className="table-wrap-live"><table className="table-live"><thead><tr><th>Kloter</th><th>Keikutsertaan</th><th>Orang unik</th></tr></thead><tbody>{s.kloters.map(k=><tr key={k.kloter_code}><td>{k.kloter_code}</td><td>{count(k.participations)}</td><td>{count(k.unique_people)}</td></tr>)}</tbody></table></div>{!s.kloters.length&&<p>Belum ada data kloter pada tahun ini.</p>}</section>}</>;
}
export default function RoleDashboard({base}:{base:string}){
 const {user,can,scopeKey}=useAuth();
 const [params,setParams]=useSearchParams();
 const currentYear=jakartaDay().slice(0,4);
 const selectedYear=params.get('year');
 const year=selectedYear && /^(20\d{2}|21\d{2}|2200)$/.test(selectedYear) ? selectedYear : currentYear;
 const years=Array.from({length:Math.max(Number(year),Number(currentYear)+1)-1999},(_,i)=>2000+i).reverse();
 const [data,setData]=useState<Dashboard|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[reload,setReload]=useState(0),[advanced,setAdvanced]=useState(false);
 const travel=user?.role==='travel';
 const allowed=(module:string)=>can(module)&&!(travel&&module==='licenses')&&!(module==='consultations'&&!['admin','operator','konsultan','pengguna'].includes(user?.role||''));
 const kanwil=user?.role==='admin'||user?.role==='operator';
 const showJourneys=(travel||kanwil)&&can('journeys');
 const showSchedules=kanwil&&can('manifests');
 const showReturns=kanwil&&can('regular');

 useEffect(()=>{
  let active=true;
  const token=getToken(),path='/workspace/dashboard?year='+encodeURIComponent(year);
  setLoading(true);setError('');setData(null);
  api<{dashboard:Dashboard}>(path).then(({dashboard})=>{
   if(!active)return;
   if(dashboard.role!==user?.role)throw Error('Cakupan dashboard berubah. Muat ulang akun.');
   if(token&&dashboard.cache){configureApiCache(dashboard.cache,token);primeDashboardCache(path,{dashboard},token);}
   setData(dashboard);
  }).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[year,reload,user?.role,user?.id]);

 return <div className="managed-form role-dashboard">
  <header className="dash-page-head summary-page-head">
   <h1>{kanwil?'Dashboard Kanwil':travel?'Dashboard Travel':`Dashboard ${roleNames[user?.role||'']||''}`}</h1>
   <div className="summary-header-actions">
    <label htmlFor="dashboard-report-year">Tahun</label><select id="dashboard-report-year" value={year} onChange={event=>setParams(previous=>{
     const next=new URLSearchParams(previous);
     next.set('year',event.target.value);
     next.delete('start');next.delete('end');
     return next;
    })}>{years.map(value=><option key={value}>{value}</option>)}</select>
    <button className="btn light" type="button" aria-label="Muat ulang dashboard" title="Muat ulang dashboard" disabled={loading} onClick={()=>{invalidateApiCache();setReload(value=>value+1);}}><RefreshCw size={16} aria-hidden="true"/></button>
   </div>
  </header>

  {showJourneys&&<JourneyDashboard base={base} year={year} refresh={reload} travel={travel} scope={scopeKey||user?.id||''}/>}
  {(showSchedules||showReturns)&&<section className="summary-hajj" aria-label="Haji Reguler">
   <h2>Haji Reguler</h2>
   <div className="summary-hajj-links">
    {showSchedules&&<Link to={`${base}/jemaah?tab=schedules&year=${year}`}>Jadwal kloter</Link>}
    {showReturns&&<Link to={`${base}/laporan-kloter`}>Laporan pemulangan</Link>}
   </div>
  </section>}
  {kanwil&&showJourneys&&<section className="summary-journeys">
   <button className="btn light" type="button" aria-expanded={advanced} onClick={()=>setAdvanced(value=>!value)}>
    {advanced?'Tutup monitoring lengkap':'Monitoring lengkap'}
   </button>
   {advanced&&<MonitoringDashboard base={base}/>}
  </section>}

  {error?<p role="alert" className="form-error">{error}</p>:loading?<p role="status">Memuat dashboard…</p>:data&&<RoleDashboardPanels summary={data.summary} base={base} can={allowed}/>}
  {kanwil&&can('licenses')&&<AccountRequestSummary base={base}/>}
  <section className="dash-panel spaced-panel role-information-panel">
   <h2>Informasi Kemenhaj Riau</h2>
   <div className="role-information-links"><a className="btn light" href="https://riau.haji.go.id" target="_blank" rel="noopener noreferrer">Situs resmi Kanwil Riau</a><Link className="btn light" to="/tentang">Profil Kanwil</Link><Link className="btn light" to="/bantuan">Panduan layanan</Link></div>
  </section>
  <section className="dash-panel spaced-panel"><h2>Layanan Anda</h2><div className="operational-tabs">{actions.filter(([module])=>allowed(module)&&(!showJourneys||module!=='journeys')).map(([,path,label])=><Link className="btn light" key={path} to={`${base}/${path}`}>{label}</Link>)}{['admin','operator','travel'].includes(user?.role||'')&&can('licenses')&&<Link className="btn light" to={`${base}/klaim-pihk`}>Klaim PIHK</Link>}<Link className="btn light" to={`${base}/notifikasi`}>Notifikasi</Link></div></section>
 </div>;
}
