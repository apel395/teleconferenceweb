import { Clock3, FileText, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import './journeyReports.css';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { api,invalidateApiCache } from '../lib/api';
import allChecklist from '../lib/airportChecklist.json';
import { useFormDraft } from '../hooks/useFormDraft';
import JourneyTicketView from './JourneyTicketView';
import { loginForForm } from '../lib/formDraft';
import {canonicalFlights,jakartaDay,type FlightSegment} from '../lib/flights';
import {FlightSegmentsEditor} from '../components/FlightSegmentsEditor';
const root='/operations/umrah-travel';
type Kind='DEPARTURE'|'RETURN';
export type Phase='DRAFT'|'PENDING_REVIEW'|'SUBMITTED'|'DEPARTED'|'RETURNING'|'RETURN_NOTES'|'CLOSED';
type Item={code:string;result:'YES'|'NO'|null;notes:string;drive_url?:string};
export type Form={flight_segments?:FlightSegment[];journey_type?:'UMRAH'|'HAJI_KHUSUS';airport:string;inspection_date:string;ppiu_name:string;ppiu_license_number:string;ppiu_officer_name:string;ppiu_address:string;flight_number:string;airline:string;route:string;flight_type:string;travel_date:string;travel_time:string;pilgrim_count:string|number|null;officer_count:string|number|null;officer_names:string[];findings:string;return_notes:string;supervised_party:string;items:Item[];drive_url:string};
type Check={code:string;result:'YES'|'NO'|null};
type Review={notes:string;supervisor_1:string;supervisor_2:string;supervised_party:string;verification_items:Check[];reviewer_name?:string};
export type History={at:string;actor_id?:string;actor_name:string;role:string;action:string;state:Phase;details?:string;section?:string;changes?:{field:string;before:unknown;after:unknown}[]};
export type Ticket={id:string;reference:string;kind:Kind;status:string;journey_status:Phase;form_data:Form;return_form_data:Partial<Form>;review_data:Partial<Review>;journey_history:History[];updated_at:string;created_at:string;departure_confirmed_at?:string;departure_scheduled_at?:string;return_scheduled_at?:string;return_submitted_at?:string;departed_at?:string;closed_at?:string;departure_report_id?:string};
const phases:Record<Phase,string>={DRAFT:'Draft',PENDING_REVIEW:'Menunggu Pemeriksaan',SUBMITTED:'Siap Berangkat',DEPARTED:'Sudah Berangkat',RETURNING:'Kepulangan',RETURN_NOTES:'Kepulangan dengan Catatan',CLOSED:'Sudah Pulang'};
const extraPhases:Record<string,string>={DEPARTURE:'Keberangkatan',IN_TRANSIT:'Dalam perjalanan',DRAFT_NEW:'Draf',NEEDS_REVISION:'Perlu perbaikan'};
const returnPhases:Phase[]=['DEPARTED','RETURNING','RETURN_NOTES'];
const returnGuidance={code:'RET-01',section:'IV. Pengawasan Bimbingan',indicator:'Jemaah telah menerima sosialisasi/edukasi persiapan kepulangan Umrah dari PPIU.',evidence:'Wawancara jemaah/petugas'};
const checklist=(kind:Kind)=>kind==='RETURN'?[...allChecklist.filter(x=>x.code!=='DOC-05'&&!x.code.startsWith('BIM-')),returnGuidance]:allChecklist.filter(x=>x.code!=='DOC-05');
const today=jakartaDay;
const makeForm=(kind:Kind,source?:Form):Form=>({airport:'',inspection_date:today(),ppiu_name:source?.ppiu_name||'',ppiu_license_number:source?.ppiu_license_number||'',ppiu_address:source?.ppiu_address||'',ppiu_officer_name:source?.ppiu_officer_name||'',supervised_party:source?.supervised_party||'',flight_number:'',airline:'',route:'',flight_type:'',travel_date:'',travel_time:'',pilgrim_count:source?.pilgrim_count??'',officer_count:source?.officer_count??'',officer_names:source?.officer_names||[],findings:'',return_notes:'',journey_type:source?.journey_type||'UMRAH',drive_url:'',items:checklist(kind).map(x=>({code:x.code,result:null,notes:''}))});
const hydrate=(value:Partial<Form>,kind:Kind):Form=>({...makeForm(kind),...value,officer_names:Array.isArray(value.officer_names)?value.officer_names:[],items:checklist(kind).map(x=>value.items?.find(i=>i.code===x.code)||{code:x.code,result:null,notes:''})});
const makeReview=(value:Partial<Review>={},party=''):Review=>({notes:'',supervisor_1:'',supervisor_2:'',supervised_party:party,...value,verification_items:checklist('DEPARTURE').map(x=>value.verification_items?.find(i=>i.code===x.code)||{code:x.code,result:null})});
function roleBase(role?:string){return role==='operator'?'/operator':role==='admin'?'/admin':role==='staff'?'/staff':role==='pengawas'?'/pengawas':'/travel'}
const airlines=['Saudia','Garuda Indonesia','Lion Air','Batik Air','Citilink','Qatar Airways','Emirates','Etihad Airways','Oman Air','AirAsia'];
const routes=['Pekanbaru → Jeddah','Pekanbaru → Madinah','Jakarta → Jeddah','Jakarta → Madinah','Batam → Jeddah','Batam → Madinah','Kuala Lumpur → Jeddah','Jeddah → Pekanbaru','Madinah → Pekanbaru','Jeddah → Jakarta','Madinah → Jakarta','Jeddah → Batam','Madinah → Batam'];
function validDriveLink(value:string){try{const u=new URL(value.trim());return u.protocol==='https:'&&['drive.google.com','docs.google.com'].includes(u.hostname)&&!u.username&&!u.password}catch{return false}}
const date=(value?:string)=>value?new Date(value).toLocaleString('id-ID'):'—';
function Choice({label,value,options,onChange}:{label:string;value:string;options:string[];onChange:(v:string)=>void}){
 const [custom,setCustom]=useState(false);const other=custom||Boolean(value&&!options.includes(value));
 return <label>{label} *<select aria-label={label} required value={other?'OTHER':value} onChange={e=>{setCustom(e.target.value==='OTHER');onChange(e.target.value==='OTHER'?'':e.target.value)}}><option value="">Pilih {label.toLowerCase()}</option>{options.map(x=><option key={x}>{x}</option>)}<option value="OTHER">Lainnya — isi sesuai dokumen</option></select>{other&&<input aria-label={`${label} lainnya`} required maxLength={500} value={value} placeholder={`Isi ${label.toLowerCase()} sesuai dokumen`} onChange={e=>onChange(e.target.value)}/>}</label>;
}
export function ActionFeedback({error,message}:{error:string;message:string}) {
 const [dismissed,setDismissed]=useState(false);
 useEffect(()=>setDismissed(false),[error,message]);
 const notice=error||message;
 if(!notice||dismissed)return null;
 return <aside aria-label="Notifikasi laporan" style={{position:'fixed',right:16,bottom:24,width:'min(540px, calc(100vw - 32px))',maxHeight:'40vh',overflowY:'auto',zIndex:2000,padding:20,borderRadius:12,boxShadow:'0 8px 32px #0003',background:error?'#fff1f0':'#eef7ef',color:error?'#8f211c':'#245a32',border:'1px solid '+(error?'#efb8b4':'#bed9c2'),fontSize:16,lineHeight:1.6}}>
  <button type="button" aria-label="Tutup notifikasi" onClick={()=>setDismissed(true)} style={{float:'right',marginLeft:12,padding:'4px 8px',background:'transparent',border:'1px solid currentColor',borderRadius:6,color:'inherit',cursor:'pointer'}}>Tutup</button>
  <div role={error?'alert':'status'} aria-live={error?'assertive':'polite'} aria-atomic="true"><strong>{error?'Perlu perhatian':'Berhasil'}</strong><p style={{margin:'8px 0 0',overflowWrap:'anywhere'}}>{notice}</p></div>
 </aside>;
}

export function EvidenceUpload({indicator,disabled,onFile,label='Unggah bukti (JPG/PNG/PDF, maksimal 8 MB)',accept='image/jpeg,image/png,application/pdf'}:{indicator:string;disabled:boolean;onFile:(file:File)=>void;label?:string;accept?:string}) {
 const input=useRef<HTMLInputElement>(null);
 return <div><p>{label}</p><button type="button" className="btn light" disabled={disabled} onClick={()=>input.current?.click()} style={{display:'inline-flex',minHeight:48,fontSize:16}}>Pilih berkas</button><input ref={input} type="file" aria-label={`Unggah bukti ${indicator}`} hidden style={{display:'none'}} accept={accept} disabled={disabled} onChange={e=>{const file=e.target.files?.[0];if(file)onFile(file);e.target.value=''}}/></div>;
}

type JourneyListSource = { pathname: string; search: string };
function journeyListSource(value: unknown, base: string): JourneyListSource | undefined {
  if (!value || typeof value !== 'object' || !('pathname' in value) || !('search' in value)) return;
  if ((value.pathname===base+'/tiket-perjalanan'||value.pathname===base+'/riwayat-perjalanan')
      && typeof value.search==='string' && (!value.search || value.search.startsWith('?'))) {
    return { pathname:value.pathname, search:value.search };
  }
}

export function UmrahTravelList({ base, history = false }: { base: string; history?: boolean }) {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const [options, setOptions] = useState<{ airlines: string[]; routes: string[] }>({ airlines: [], routes: [] });
  const [optionsError, setOptionsError] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [retryOptions, setRetryOptions] = useState(0);

  const term = params.get('q') || '';
  const year = params.get('year') || '';
  const phase = history ? 'CLOSED' : params.get('phase') === 'CLOSED' ? '' : params.get('phase') || '';
  const airline = params.get('airline') || '';
  const route = params.get('route') || '';
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;

  const [query, setQuery] = useState(term);
  useEffect(() => setQuery(term), [term]);

  const request = root + '?' + new URLSearchParams({
    page: String(page), q: term, phase, airline, route, ...(year ? { year } : {}), scope: history ? 'history' : 'active'
  });
  const [result, setResult] = useState<{ request: string; rows: Ticket[]; total: number; error?: string }>();
  const current = result?.request === request ? result : undefined;

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setRefresh(value => value + 1);
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    api<typeof options>(root + '/options')
      .then(data => { if (active) { setOptions(data); setOptionsError(false); } })
      .catch(() => { if (active) setOptionsError(true); });
    return () => { active = false; };
  }, [retryOptions]);

  useEffect(() => {
    let active = true;
    api<{ reports: Ticket[]; total: number }>(request)
      .then(data => { if (active) setResult({ request, rows: data.reports, total: data.total }); })
      .catch(error => { if (active) setResult({ request, rows: [], total: 0, error: error.message }); });
    return () => { active = false; };
  }, [request, refresh]);

  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('view');
    if (key !== 'page') next.delete('page');
    setParams(next,{state:{preserveScroll:true}});
  }

  function reset() {
    setQuery('');
    setParams({},{state:{preserveScroll:true}});
  }

  const activeFilters = [
    { key: 'q', label: term },
    { key: 'year', label: year ? `Tahun ${year}` : '' },
    { key: 'phase', label: history ? '' : extraPhases[phase] ?? phases[phase as Phase] },
    { key: 'airline', label: airline },
    { key: 'route', label: route }
  ].filter(item => item.label);
  const filterCount = activeFilters.filter(item => item.key !== 'q').length;
  const title = history ? 'Riwayat Perjalanan' : 'Laporan Perjalanan Jemaah';
  const commonFilters = new URLSearchParams();
  for (const key of ['q','year','airline','route']) {
    const value=params.get(key);
    if(value)commonFilters.set(key,value);
  }
  const sharedSearch=commonFilters.size ? '?'+commonFilters : '';
  const listSource={pathname:location.pathname,search:location.search};

  return <div className="managed-form journey-page journey-report-list">
    <header className="journey-list-header">
      <div>
        <h2>{title}</h2>
        <p>{history ? 'Laporan selesai dengan dokumen dan riwayat aktivitas.' : 'Pantau laporan Umrah dan Haji Khusus dari keberangkatan hingga kepulangan.'}</p>
      </div>
      {!history && user?.role === 'travel' && <Link className="btn primary journey-create" to={`${base}/laporan-umrah/baru`} state={{journeyListSource:listSource}}><Plus size={16} aria-hidden="true"/>Buat Laporan Perjalanan</Link>}
    </header>
    <nav className="journey-scope-nav" aria-label="Daftar perjalanan">
      <Link to={base+'/tiket-perjalanan'+(history?sharedSearch:location.search)} aria-current={!history?'page':undefined}><FileText size={16} aria-hidden="true"/>Tiket aktif</Link>
      <Link to={base+'/riwayat-perjalanan'+(history?location.search:sharedSearch)} aria-current={history?'page':undefined}><Clock3 size={16} aria-hidden="true"/>Riwayat Perjalanan</Link>
    </nav>

    <section className="dash-panel journey-list-panel" aria-label={history ? 'Daftar riwayat perjalanan' : 'Daftar laporan perjalanan'}>
      <div className="journey-search-toolbar">
        <form role="search" onSubmit={event => { event.preventDefault(); filter('q', query.trim()); }}>
          <label className="sr-only" htmlFor="journey-search">Cari laporan perjalanan</label>
          <div className="journey-search-field"><Search size={17} aria-hidden="true"/>
            <input id="journey-search" type="search" maxLength={120} placeholder="Nomor laporan, penyelenggara, maskapai, atau rute" value={query} onChange={event => setQuery(event.target.value)} />
          </div>
          <button type="submit" className="btn primary">Cari</button>
        </form>
        <button type="button" className="btn light" aria-expanded={filtersOpen} aria-controls="journey-filters" onClick={() => setFiltersOpen(value => !value)}>
          <SlidersHorizontal size={15} aria-hidden="true" /> Filter{filterCount ? ` (${filterCount})` : ''}
        </button>
      </div>

      <div id="journey-filters" hidden={!filtersOpen} className="journey-filter-panel">
        <div className="journey-filter-grid">
          {!history && <label>Status laporan<select value={phase} onChange={event => filter('phase', event.target.value)}>
            <option value="">Semua status aktif</option>
            {Object.entries(extraPhases).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            {Object.entries(phases).filter(([key]) => key !== 'CLOSED').map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>}
          <label>Maskapai<select value={airline} onChange={event => filter('airline', event.target.value)}>
            <option value="">Semua maskapai</option>
            {[...new Set([...options.airlines, ...(airline ? [airline] : [])])].map(value => <option key={value}>{value}</option>)}
          </select></label>
          <label>Rute penerbangan<select value={route} onChange={event => filter('route', event.target.value)}>
            <option value="">Semua rute</option>
            {[...new Set([...options.routes, ...(route ? [route] : [])])].map(value => <option key={value}>{value}</option>)}
          </select></label>
        </div>
        {optionsError && <p role="status">Pilihan maskapai dan rute belum dapat dimuat. <button type="button" className="journey-clear-filters" onClick={() => setRetryOptions(value => value + 1)}>Coba lagi</button></p>}
      </div>

      {activeFilters.length > 0 && <div className="journey-applied-filters" aria-label="Pencarian dan filter aktif">
        {activeFilters.map(({ key, label }) => <button key={key} className="journey-filter-chip" type="button" aria-label={`Hapus filter ${label}`} onClick={() => { if (key === 'q') setQuery(''); filter(key, ''); }}>
          {label}<X size={14} aria-hidden="true" />
        </button>)}
        <button className="journey-clear-filters" type="button" onClick={reset}>Reset semua</button>
      </div>}

      {!current ? <p className="journey-result-count" role="status">Memuat laporan perjalanan…</p>
        : current.error ? <div className="journey-list-state" role="alert">
          <p>{current.error}</p><button className="btn light" type="button" onClick={() => { setResult(undefined); setRefresh(value => value + 1); }}>Coba lagi</button>
        </div>
        : <>
          <p role="status" className="journey-result-count">{current.total.toLocaleString('id-ID')} laporan{current.total > 25 ? ` · Halaman ${page}` : ''}</p>
          {current.rows.length ? <JourneyTicketTable rows={current.rows} base={base} history={history} listSource={listSource}/>
            : <div className="journey-list-state">
              <p>{activeFilters.length ? 'Tidak ada laporan yang sesuai dengan pencarian atau filter.' : history ? 'Belum ada laporan perjalanan yang selesai.' : 'Belum ada laporan perjalanan aktif.'}</p>
              {activeFilters.length > 0 && <button className="btn light" type="button" onClick={reset}>Reset pencarian dan filter</button>}
            </div>}
          {(page > 1 || current.total > 25) && <div className="manifest-pagination">
            <button type="button" disabled={page === 1} onClick={() => filter('page', String(page - 1))}>Sebelumnya</button>
            <span>Halaman {page}</span>
            <button type="button" disabled={page * 25 >= current.total} onClick={() => filter('page', String(page + 1))}>Berikutnya</button>
          </div>}
        </>}
    </section>
  </div>;
}
function JourneyTicketStatus({report}:{report:Ticket}){
 return <>
  <span className={`journey-status phase-${report.journey_status.toLowerCase()}`}>{phases[report.journey_status]}</span>
  {report.journey_status==='SUBMITTED'&&<small className="journey-table-sub">{report.departure_confirmed_at?'Terkonfirmasi · menunggu jam berangkat':'Konfirmasi Kanwil pada hari keberangkatan'}</small>}
  {['RETURNING','RETURN_NOTES'].includes(report.journey_status)&&<small className="journey-table-sub">{report.return_submitted_at?'Jadwal tiba terkirim':'Persiapan belum dikirim'}</small>}
 </>;
}
export function JourneyTicketTable({rows,base,history=false,listSource}:{rows:Ticket[];base:string;history?:boolean;listSource?:JourneyListSource}){
 const dateLabel = (value?: string) => value && /^\d{4}-\d{2}-\d{2}$/.test(value)
   ? new Date(value + 'T00:00:00Z').toLocaleDateString('id-ID', { dateStyle: 'medium', timeZone: 'UTC' })
   : value;
 const ticketHref=(r:Ticket)=>`${base}/${history?'riwayat-perjalanan':'laporan-umrah'}/${r.id}`;
 const ticketState=listSource ? {journeyListSource:listSource} : undefined;
 return <>
  <div className="table-wrap-live journey-desktop-table">
   <table className="table-live">
    <thead><tr>{['Nomor Laporan','Penyelenggara','Maskapai / Rute','Keberangkatan (WIB)','Tiba kembali (WIB)','Status','Aksi'].map(x=><th key={x} scope="col">{x}</th>)}</tr></thead>
    <tbody>{rows.map(r=><tr key={r.id}>
     <td><strong className="journey-list-reference">{r.reference}</strong></td>
     <td>{r.form_data.ppiu_name || '—'}{r.form_data.journey_type && <small className="journey-table-sub">{r.form_data.journey_type === 'HAJI_KHUSUS' ? 'Haji Khusus' : 'Umrah'}</small>}</td>
     <td>{r.form_data.airline || '—'}{r.form_data.route && <small className="journey-table-sub">{r.form_data.route}</small>}</td>
     <td>{dateLabel(r.form_data.travel_date)||'—'}<small className="journey-table-sub">{r.form_data.travel_time||'Jam belum diisi'}</small></td>
     <td>{dateLabel(r.return_form_data?.travel_date)||'Belum disiapkan'}<small className="journey-table-sub">{r.return_form_data?.travel_time||''}</small></td>
     <td><JourneyTicketStatus report={r}/></td>
     <td><Link className="btn light sm" to={ticketHref(r)} state={ticketState}>{history?'Lihat riwayat':'Lihat Laporan'}</Link></td>
    </tr>)}{!rows.length&&<tr><td colSpan={7}>Tidak ada laporan sesuai pencarian.</td></tr>}</tbody>
   </table>
  </div>
  <div className="journey-mobile-list" aria-label={history?'Daftar riwayat perjalanan':'Daftar laporan perjalanan'}>
   {rows.map(r=><article className="journey-ticket-card" key={r.id}>
    <div className="journey-ticket-card-head">
     <div><span className="journey-ticket-card-label">Nomor Laporan</span><strong className="journey-ticket-reference">{r.reference}</strong></div>
     <JourneyTicketStatus report={r}/>
    </div>
    <dl className="journey-ticket-card-data">
     <div><dt>Penyelenggara</dt><dd>{r.form_data.ppiu_name||'—'}</dd></div>
     <div><dt>Maskapai / rute</dt><dd>{[r.form_data.airline,r.form_data.route].filter(Boolean).join(' · ')||'—'}</dd></div>
     <div><dt>Berangkat (WIB)</dt><dd>{dateLabel(r.form_data.travel_date)||'—'} <span>{r.form_data.travel_time||'Jam belum diisi'}</span></dd></div>
     <div><dt>Tiba kembali (WIB)</dt><dd>{dateLabel(r.return_form_data?.travel_date)||'Belum disiapkan'}{r.return_form_data?.travel_time&&<span> {r.return_form_data.travel_time}</span>}</dd></div>
    </dl>
    <Link className="btn light journey-ticket-card-action" to={ticketHref(r)} state={ticketState}>{history?'Lihat riwayat':'Lihat Laporan'}</Link>
   </article>)}
   {!rows.length&&<p className="journey-ticket-empty">Tidak ada laporan sesuai pencarian.</p>}
  </div>
 </>;
}
export function TicketFormFields({form,onChange,kind,disabled,lockCompany}:{form:Form;onChange:(f:Form)=>void;kind:Kind;disabled:boolean;lockCompany:boolean}){
 const set=<K extends keyof Form>(key:K,value:Form[K])=>onChange({...form,[key]:value});
 const field=(key:keyof Form,label:string,type='text',required=true)=><label>{label}{required?' *':''}<input type={type} required={required&&!(form.flight_segments?.length&&['travel_date','travel_time','flight_number'].includes(key))} value={String(form[key]??'')} maxLength={key==='ppiu_address'?1000:500} min={type==='number'?0:undefined} readOnly={(lockCompany||kind==='RETURN')&&['ppiu_name','ppiu_address','ppiu_license_number'].includes(key)} onChange={e=>set(key,e.target.value as Form[typeof key])}/></label>;
 const count=Math.min(200,Math.max(0,Math.floor(Number(form.officer_count)||0)));
 return <fieldset className="complaint-fields" disabled={disabled}><fieldset className="operations-group"><legend>Identitas Penyelenggara</legend><div className="form-grid">{field('ppiu_name','Nama Penyelenggara PPIU/PIHK')}{field('ppiu_license_number','Nomor Izin Berusaha PPIU/PIHK')}{field('ppiu_address','Alamat kantor PPIU/PIHK')}{field('ppiu_officer_name','Nama pimpinan/petugas PPIU/PIHK')}{field('supervised_party','Nama perwakilan PPIU')}</div></fieldset><fieldset className="operations-group"><legend>{kind==='DEPARTURE'?'Data Keberangkatan':'Data Kepulangan'}</legend><div className="form-grid">{field('airport','Bandara')}{field('inspection_date','Tanggal pelaporan','date')}{!form.flight_segments?.length&&<>{field('travel_date',kind==='DEPARTURE'?'Tanggal keberangkatan':'Tanggal tiba di Indonesia','date')}{field('travel_time',kind==='DEPARTURE'?'Jam keberangkatan (WIB)':'Jam tiba di Indonesia (WIB)','time')}</>}{!form.flight_segments?.length&&<>{field('flight_number','Nomor penerbangan')}<Choice label="Maskapai" options={airlines} value={form.airline} onChange={v=>set('airline',v)}/><Choice label="Rute penerbangan" options={routes} value={form.route} onChange={v=>set('route',v)}/><label>Jenis penerbangan *<select aria-label="Jenis penerbangan" required value={form.flight_type} onChange={e=>set('flight_type',e.target.value)}><option value="">Pilih jenis penerbangan</option><option value="DIRECT">Langsung</option><option value="TRANSIT">Transit</option><option value="MULTICITY">Beberapa kota / negara</option></select></label></>}{field('pilgrim_count','Jumlah jemaah','number')}<label>Jumlah petugas *<input required type="number" min={0} max={200} step={1} value={form.officer_count??''} onChange={e=>{const value=e.target.value;const n=Math.min(200,Math.max(0,Math.floor(Number(value)||0)));onChange({...form,officer_count:value,officer_names:Array.from({length:n},(_,i)=>form.officer_names[i]||'')})}}/></label></div><FlightSegmentsEditor segments={form.flight_segments||[]} kind={kind} onChange={segments=>set('flight_segments',segments)}/><div className="form-grid">{Array.from({length:count},(_,i)=><label key={i}>Nama petugas {i+1} *<input required maxLength={150} value={form.officer_names[i]||''} onChange={e=>set('officer_names',Array.from({length:count},(_,j)=>j===i?e.target.value:form.officer_names[j]||''))}/></label>)}</div><p>Total {Number(form.pilgrim_count||0)+count} jemaah dan petugas.</p></fieldset><fieldset className="operations-group"><legend>Dokumen Pendukung</legend><label>Link folder Google Drive<input type="url" maxLength={2000} inputMode="url" value={form.drive_url||''} placeholder="https://drive.google.com/drive/folders/..." onChange={e=>set('drive_url',e.target.value)}/></label><p>Satu folder untuk dokumen perjalanan. Berikan akses lihat kepada petugas.</p>{form.drive_url&&validDriveLink(form.drive_url)&&<a className="btn light" href={form.drive_url.trim()} target="_blank" rel="noopener noreferrer">Buka folder dokumen</a>}{form.items.some(x=>x.drive_url)&&<details><summary>Dokumen per indikator dari laporan lama</summary>{form.items.filter(x=>x.drive_url&&validDriveLink(x.drive_url)).map(x=><p key={x.code}><a href={x.drive_url} target="_blank" rel="noopener noreferrer">{x.code}</a></p>)}</details>}</fieldset>{[...new Set(checklist(kind).map(x=>x.section))].map(section=><fieldset key={section} className="operations-group"><legend>{section}</legend>{checklist(kind).filter(x=>x.section===section).map(x=><label className="airport-indicator" key={x.code}><strong>{form.journey_type==='HAJI_KHUSUS'?x.indicator.replaceAll('Umrah','Haji Khusus').replaceAll('PPIU','PIHK'):x.indicator}</strong><select required value={form.items.find(i=>i.code===x.code)?.result||''} onChange={e=>set('items',form.items.map(i=>i.code===x.code?{...i,result:e.target.value as Item['result']}:i))}><option value="">Pilih Iya / Tidak</option><option value="YES">Iya</option><option value="NO">Tidak</option></select><small>{x.evidence}</small></label>)}</fieldset>)}{kind==='RETURN'&&<fieldset className="operations-group"><legend>Catatan Kepulangan</legend><label>Kendala atau kondisi khusus (opsional)<textarea rows={4} maxLength={4000} value={form.return_notes||''} onChange={e=>set('return_notes',e.target.value)} placeholder="Isi jika ada kendala atau kondisi khusus saat kepulangan"/></label><p>Jika diisi, status laporan menjadi Kepulangan dengan Catatan. Catatan tetap tersimpan setelah Sudah Pulang.</p></fieldset>}</fieldset>;
}
function JourneyFormGuide({form,kind,correction}:{form:Form;kind:Kind;correction:boolean}){
 const items=checklist(kind),completed=items.filter(item=>['YES','NO'].includes(form.items.find(value=>value.code===item.code)?.result||'')).length;
 return <section className="journey-form-guide" aria-label="Panduan pengisian laporan">
  <div className="journey-form-guide-heading">
   <div><span className="journey-form-guide-kicker">Panduan pengisian</span><h2>{kind==='RETURN'?'Persiapan kepulangan':'Laporan keberangkatan'}</h2></div>
   <span className="journey-form-guide-count">{completed} dari {items.length} pemeriksaan terisi</span>
  </div>
  <progress aria-label="Kemajuan pemeriksaan" value={completed} max={items.length}/>
  <p>Isi identitas, jadwal perjalanan, dokumen, lalu jawab setiap pemeriksaan. Kolom bertanda * wajib dilengkapi sebelum pengiriman.</p>
  <p className="journey-form-guide-hint">{correction?'Simpan koreksi beserta alasannya setelah data diperiksa.':kind==='RETURN'?'Simpan proses kepulangan jika belum siap dikirim.':'Simpan draft kapan saja; Kirim ke Operator Kanwil setelah laporan lengkap.'}</p>
 </section>;
}
export function UmrahTravelForm({kind='DEPARTURE',base,publicEntry=false,historyOnly=false}:{kind?:Kind;base?:string;publicEntry?:boolean;historyOnly?:boolean}){
 const {id}=useParams();const nav=useNavigate(),location=useLocation();const [params,setParams]=useSearchParams();const {user,isAuth}=useAuth();
 const listBase=base||roleBase(user?.role),travel=user?.role==='travel',admin=user?.role==='admin'||user?.role==='operator',operator=user?.role==='operator',allowed=Boolean(user&&['travel','admin','operator'].includes(user.role));
 const source=journeyListSource(location.state?.journeyListSource,listBase);
 const backPath=source || {pathname:`${listBase}/${historyOnly?'riwayat-perjalanan':'tiket-perjalanan'}`,
  search:params.has('year')?'?'+new URLSearchParams({year:params.get('year')!}):''};
 const backLabel=backPath.pathname.endsWith('/riwayat-perjalanan')?'Kembali ke riwayat perjalanan':'Kembali ke tiket aktif';
 const [report,setReport]=useState<Ticket|null>(null),[loading,setLoading]=useState(Boolean(id)),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const {value:departure,setValue:setDeparture,clear}=useFormDraft<Form>('journey-new-'+(user?.id||'anonymous'),!id,()=>makeForm('DEPARTURE'),v=>Boolean(v&&typeof v==='object'&&Array.isArray((v as Form).items)));
 const [returnForm,setReturnForm]=useState<Form>(()=>makeForm('RETURN')),[review,setReview]=useState<Review>(()=>makeReview());
 const [company,setCompany]=useState<{name:string;office_address:string;organization_type?:string;license_number?:string}|null>(null),[companyLoading,setCompanyLoading]=useState(travel);
 const [reason,setReason]=useState(''),[confirmedDeparted,setConfirmedDeparted]=useState(false);
 const phase=report?.journey_status||'DRAFT',tab=params.get('tab')==='return'?'return':params.get('tab')==='history'?'history':'departure',mode=params.get('mode')||'view';
 function accept(r:Ticket){setReport(r);setDeparture(hydrate(r.form_data,'DEPARTURE'));setReturnForm(r.return_form_data&&Object.keys(r.return_form_data).length?hydrate(r.return_form_data,'RETURN'):makeForm('RETURN',r.form_data));setReview(makeReview(r.review_data,r.form_data.supervised_party));}
 useEffect(()=>{
  if(!id||!allowed)return;let active=true;setLoading(true);setError('');
  api<{report:Ticket;ticket_id?:string}>(root+'/'+id).then(d=>{if(!active)return;if(d.ticket_id){nav(`${listBase}/laporan-umrah/${d.ticket_id}?tab=return`,{replace:true,state:location.state});return}accept(d.report)}).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[id,allowed,listBase]);
 useEffect(()=>{
  if(!travel){setCompanyLoading(false);return}let active=true;setCompanyLoading(true);
  api<{company:typeof company}>(root+'/company').then(d=>{if(active){setCompany(d.company);if(!d.company)setError('Perusahaan tidak ditemukan. Hubungi administrator.')}}).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setCompanyLoading(false)});
  return()=>{active=false};
 },[travel,user?.id]);
 useEffect(()=>{if(travel&&phase==='DRAFT'&&company)setDeparture(f=>({...f,ppiu_name:company.name,ppiu_address:company.office_address||'',ppiu_license_number:company.license_number||'',journey_type:company.organization_type==='PIHK'?'HAJI_KHUSUS':'UMRAH',ppiu_officer_name:f.ppiu_officer_name||user!.name,supervised_party:f.supervised_party||user!.name}))},[company,report?.id,phase,travel,user?.name]);
 useEffect(()=>{if(!id||!allowed||mode!=='view')return;let active=true;const refresh=()=>{if(document.visibilityState==='visible')api<{report:Ticket}>(root+'/'+id).then(d=>{if(active)accept(d.report)}).catch(()=>{})};const timer=window.setInterval(refresh,30000);return()=>{active=false;window.clearInterval(timer)}},[id,allowed,mode]);
 function view(nextTab:string=tab,nextMode='view'){const next=new URLSearchParams(params);next.set('tab',nextTab);if(nextMode==='view')next.delete('mode');else next.set('mode',nextMode);setParams(next,{state:location.state});}
 function cancel(){if(report)accept(report);setReason('');setError('');setConfirmedDeparted(false);view(tab);}
 async function saveDeparture(){
  const body={...hydrate(departure,'DEPARTURE'),flight_segments:canonicalFlights(departure.flight_segments)};if(body.drive_url&&!validDriveLink(body.drive_url))throw Error('Gunakan link HTTPS Google Drive yang valid.');
  const key=report?.id||id;const d=await api<{report:Ticket}>(key?root+'/'+key:root,{method:key?'PATCH':'POST',body:key?{form_data:body,updated_at:report?.updated_at}:{kind:'DEPARTURE',form_data:body}});accept(d.report);return d.report;
 }
 const canDeparture=travel&&phase==='DRAFT'&&!companyLoading&&Boolean(company),canReturn=travel&&returnPhases.includes(phase),canReview=operator&&phase==='PENDING_REVIEW',canConfirm=admin&&phase==='SUBMITTED'&&!report?.departure_confirmed_at,canRequest=admin&&['PENDING_REVIEW','SUBMITTED'].includes(phase);
 const canCorrectDeparture=admin&&['DRAFT','PENDING_REVIEW','SUBMITTED'].includes(phase),canCorrectReturn=admin&&returnPhases.includes(phase);
 async function departureAction(submit:boolean){
  if(busy||!canDeparture)return;setBusy(true);setError('');setMessage('');
  try{let r=await saveDeparture();if(submit){const d=await api<{report:Ticket}>(`${root}/${r.id}/submit`,{method:'POST',body:{updated_at:r.updated_at}});r=d.report;accept(r)}clear();setMessage(submit?'Laporan dikirim. Menunggu pemeriksaan Operator Kanwil.':'Draf laporan disimpan.');if(!id)nav(`${listBase}/laporan-umrah/${r.id}`,{replace:true,state:location.state});else view('departure');}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function returnAction(close:boolean){
  if(busy||!report||!canReturn)return;setBusy(true);setError('');setMessage('');
  try{if(returnForm.drive_url&&!validDriveLink(returnForm.drive_url))throw Error('Gunakan link HTTPS Google Drive yang valid.');const saved=await api<{report:Ticket}>(`${root}/${report.id}/return`,{method:'PATCH',body:{form_data:{...returnForm,flight_segments:canonicalFlights(returnForm.flight_segments)},updated_at:report.updated_at}});accept(saved.report);
   if(close){const d=await api<{report:Ticket}>(`${root}/${report.id}/return-submit`,{method:'POST',body:{updated_at:saved.report.updated_at}});accept(d.report)}
   setMessage(close?'Persiapan kepulangan dikirim. Untuk kondisi normal, laporan otomatis masuk riwayat pada jadwal tiba (WIB).':saved.report.journey_status==='RETURN_NOTES'?'Status: Kepulangan dengan Catatan.':'Status: Kepulangan.');view('return');
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function resolveReturn(){if(!report||busy||!travel)return;setBusy(true);setError('');try{const d=await api<{report:Ticket}>(`${root}/${report.id}/close`,{method:'POST',body:{updated_at:report.updated_at,confirmed_arrived:true}});accept(d.report);setMessage('Kedatangan dikonfirmasi, catatan tetap tersimpan. Laporan masuk Riwayat Perjalanan.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function adminAction(changes:boolean){
  if(busy||!report||!(changes?canRequest:canReview))return;setBusy(true);setError('');setMessage('');
  try{const d=await api<{report:Ticket}>(`${root}/${report.id}/${changes?'request-changes':'review-submit'}`,{method:'POST',body:{...review,confirmed_departed:confirmedDeparted,updated_at:report.updated_at}});accept(d.report);setConfirmedDeparted(false);setMessage(changes?'Laporan dikembalikan ke travel untuk diperbaiki.':'Pemeriksaan operator disimpan. Status laporan: Siap Berangkat.');view('departure');}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function correct(section:'departure'|'return'){
  if(!report||busy||!admin)return;setBusy(true);setError('');setMessage('');
  try{const d=await api<{report:Ticket}>(`${root}/${report.id}/correction`,{method:'PATCH',body:{section,reason,form_data:{...(section==='departure'?departure:returnForm),flight_segments:canonicalFlights((section==='departure'?departure:returnForm).flight_segments)},updated_at:report.updated_at}});accept(d.report);setReason('');setMessage('Koreksi laporan disimpan. Alasan dan rincian perubahan tercatat di riwayat.');view(section);}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 async function withdraw(){
  if(!report||busy||!travel||phase!=='PENDING_REVIEW')return;setBusy(true);setError('');setMessage('');
  try{const d=await api<{report:Ticket}>(`${root}/${report.id}/withdraw`,{method:'POST',body:{updated_at:report.updated_at}});accept(d.report);setMessage('Laporan dibuka kembali. Perbaiki data lalu kirim ulang ke Kanwil.');view('departure','edit');}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 if(!isAuth)return <Navigate to={loginForForm(location.pathname)} replace/>;
 if(!allowed)return <Navigate to="/layanan" replace/>;
 if(!id&&(kind==='RETURN'||params.get('jenis')==='RETURN')){const source=params.get('keberangkatan');return <Navigate to={source?`${listBase}/laporan-umrah/${source}?tab=return`:`${listBase}/tiket-perjalanan?phase=DEPARTED`} replace/>}
 if(!id&&!travel)return <Navigate to={`${listBase}/tiket-perjalanan`} replace/>;
 const editingDeparture=!historyOnly&&(!id||mode==='edit'&&tab!=='return')&&(canDeparture||canCorrectDeparture),editingReturn=!historyOnly&&mode==='edit'&&tab==='return'&&(canReturn||canCorrectReturn),reviewing=!historyOnly&&mode==='review'&&canReview;
 async function confirmDeparture(){if(!report||busy||!canConfirm||!confirmedDeparted)return;setBusy(true);setError('');try{const d=await api<{report:Ticket}>(`${root}/${report.id}/depart`,{method:'POST',body:{confirmed_departed:true,updated_at:report.updated_at}});accept(d.report);setConfirmedDeparted(false);setMessage('Konfirmasi tersimpan. Status Sudah Berangkat mengikuti jam keberangkatan.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 const actions=historyOnly?null:<>
  {phase==='PENDING_REVIEW'&&<p>Menunggu pemeriksaan dan submit Operator Kanwil.</p>}
  {canConfirm&&departure.travel_date===today()&&<form onSubmit={e=>{e.preventDefault();void confirmDeparture();}}><label><input type="checkbox" required checked={confirmedDeparted} onChange={e=>setConfirmedDeparted(e.target.checked)}/> Kesiapan keberangkatan hari ini telah dikonfirmasi.</label><button className="btn primary" disabled={busy}>Konfirmasi hari keberangkatan</button></form>}
  {canRequest&&<details><summary>Kembalikan untuk perbaikan</summary><label>Catatan perbaikan *<textarea required rows={3} value={review.notes} onChange={e=>setReview({...review,notes:e.target.value})}/></label><button className="btn light" disabled={busy||!review.notes.trim()} onClick={()=>void adminAction(true)}>Kirim catatan ke travel</button></details>}
  {(canDeparture||canCorrectDeparture)&&<button type="button" className="btn primary" disabled={busy} onClick={()=>view('departure','edit')}>Edit laporan</button>}
  {travel&&phase==='PENDING_REVIEW'&&<button type="button" className="btn light" disabled={busy} onClick={()=>void withdraw()}>Perbaiki pengajuan</button>}
  {canReview&&<button type="button" className="btn primary" disabled={busy} onClick={()=>view('departure','review')}>Periksa & tetapkan siap berangkat</button>}
  {canReturn&&<button type="button" className="btn primary" disabled={busy} onClick={()=>view('return','edit')}>{phase==='DEPARTED'?'Siapkan kepulangan':'Edit kepulangan'}</button>}
  {travel&&phase==='RETURN_NOTES'&&report?.return_submitted_at&&<button type="button" className="btn light" disabled={busy} onClick={()=>void resolveReturn()}>Konfirmasi tiba & selesaikan tindak lanjut</button>}{canCorrectReturn&&<button type="button" className="btn light" disabled={busy} onClick={()=>view('return','edit')}>Koreksi kepulangan</button>}
  {canConfirm&&departure.travel_date!==today()&&<p>Konfirmasi Kanwil tersedia pada {departure.travel_date||'tanggal keberangkatan'} (WIB).</p>}{report?.departure_confirmed_at&&phase==='SUBMITTED'&&<p>Konfirmasi sudah tersimpan. Status berubah otomatis pada jam keberangkatan.</p>}{phase==='DRAFT'&&<p>{admin?'Draf belum dikirim oleh penyelenggara. Kanwil dapat mengoreksi data; pemeriksaan dilakukan setelah laporan dikirim.':'Lengkapi keberangkatan lalu kirim laporan kepada Kanwil.'}</p>}
  {phase==='SUBMITTED'&&travel&&<p>Laporan berstatus Siap Berangkat. Kanwil mengonfirmasi pada hari keberangkatan; status berubah saat jadwal keberangkatan tercapai.</p>}
  {returnPhases.includes(phase)&&<p>Perjalanan sudah berangkat. Siapkan data dan jadwal tiba kembali pada laporan yang sama.</p>}
  {phase==='CLOSED'&&<p>Perjalanan selesai. Laporan tersedia pada menu Riwayat Perjalanan.</p>}
 </>;
 const content=<div className="managed-form journey-page"><ActionFeedback error={error} message={message}/><Link className="journey-back-link" to={backPath}>← {backLabel}</Link>
  {error&&<p className="form-error" role="alert">{error}</p>}{message&&<p className="form-notice" role="status">{message}</p>}
  {loading?<p role="status">Memuat laporan…</p>:id&&!report?<p>Laporan tidak dapat dimuat. Kembali ke daftar atau muat ulang halaman.</p>:report&&!editingDeparture&&!editingReturn&&!reviewing?<JourneyTicketView report={report} historyOnly={historyOnly} historyHref={`${listBase}/riwayat-perjalanan/${report.id}`} historyState={source ? {journeyListSource:source} : undefined} actions={actions}/>:<>
   <div className="dash-panel-head" style={{marginTop:20}}><div><h1>{reviewing?'Pemeriksaan Keberangkatan':editingReturn?'Edit Kepulangan':id?'Edit Laporan Keberangkatan':'Buat Laporan Perjalanan'}</h1>{report&&<p>{report.reference} · {phases[phase]}</p>}</div>{id&&<button type="button" className="btn light" disabled={busy} onClick={cancel}>Kembali ke detail</button>}</div>
    {reviewing?<form className="dash-panel spaced-panel managed-form" aria-busy={busy} onSubmit={e=>{e.preventDefault();void adminAction(false)}}><fieldset disabled={busy}>
    <h2>Pemeriksaan Operator Kanwil</h2><p>Periksa pernyataan travel dan dokumen. Setelah operator mengirim hasil pemeriksaan, laporan berstatus Siap Berangkat. Konfirmasi hari keberangkatan dilakukan terpisah.</p>
    {checklist('DEPARTURE').map(item=><label className="airport-indicator" key={item.code}><strong>{departure.journey_type==='HAJI_KHUSUS'?item.indicator.replaceAll('Umrah','Haji Khusus').replaceAll('PPIU','PIHK'):item.indicator}</strong><small>Pernyataan travel: {departure.items.find(i=>i.code===item.code)?.result==='YES'?'Iya':departure.items.find(i=>i.code===item.code)?.result==='NO'?'Tidak':'Belum diisi'}</small><select required value={review.verification_items.find(i=>i.code===item.code)?.result||''} onChange={e=>setReview(r=>({...r,verification_items:r.verification_items.map(i=>i.code===item.code?{...i,result:e.target.value as Check['result']}:i)}))}><option value="">Belum diperiksa</option><option value="YES">Memenuhi</option><option value="NO">Tidak memenuhi</option></select></label>)}
    <div className="form-grid">{(['supervisor_1','supervisor_2','supervised_party'] as const).map((key,i)=><label key={key}>{['Pengawas 1','Pengawas 2','Perwakilan PPIU/PIHK'][i]} *<input required maxLength={150} value={review[key]} onChange={e=>setReview(r=>({...r,[key]:e.target.value}))}/></label>)}</div><label>Catatan pemeriksaan<textarea maxLength={4000} rows={4} value={review.notes} onChange={e=>setReview(r=>({...r,notes:e.target.value}))}/></label><div className="airport-actions"><button type="button" className="btn light" onClick={()=>void adminAction(true)}>Kembalikan untuk perbaikan</button><button type="submit" className="btn primary">Submit operator — Siap Berangkat</button></div>
    </fieldset></form>:<form className="journey-report-form" aria-busy={busy} noValidate={admin} onSubmit={e=>{e.preventDefault();if(admin)void correct(editingReturn?'return':'departure');else if(editingReturn)void returnAction(true);else void departureAction(true)}}>
    {admin&&<div className="journey-edit-notice"><strong>Koreksi oleh Admin Kanwil</strong><p>Perubahan tidak mengonfirmasi keberangkatan atau menutup laporan. Identitas organisasi tetap terikat pada pemilik laporan.</p><label>Alasan koreksi *<textarea required rows={3} maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/></label></div>}
     <JourneyFormGuide form={editingReturn?returnForm:departure} kind={editingReturn?'RETURN':'DEPARTURE'} correction={admin}/>
    <TicketFormFields form={editingReturn?returnForm:departure} onChange={editingReturn?setReturnForm:setDeparture} kind={editingReturn?'RETURN':'DEPARTURE'} disabled={busy} lockCompany/>
     {admin?<div className="journey-form-actions"><button type="submit" className="btn primary" disabled={busy}>Simpan koreksi laporan</button></div>:editingReturn?<><p>Isi tanggal dan jam tiba kembali dalam WIB. Status normal menjadi Sudah Pulang otomatis setelah jadwal tiba. Catatan kendala tetap memerlukan tindak lanjut.</p><div className="airport-actions journey-form-actions"><button type="button" className="btn light" disabled={busy} onClick={()=>void returnAction(false)}>Simpan proses kepulangan</button><button type="submit" className="btn primary" disabled={busy}>Kirim persiapan kepulangan</button></div></>:<div className="airport-actions journey-form-actions"><button type="button" className="btn light" disabled={busy||!canDeparture} onClick={()=>void departureAction(false)}>Simpan draf laporan</button><button type="submit" className="btn primary" disabled={busy||!canDeparture}>Kirim ke Operator Kanwil</button></div>}
     {busy&&<p className="journey-form-processing" role="status">Laporan sedang diproses. Mohon tunggu dan jangan menutup halaman.</p>}
   </form>}
  </>}
 </div>;
 return publicEntry?<main className="section"><div className="container">{content}</div></main>:content;
}

