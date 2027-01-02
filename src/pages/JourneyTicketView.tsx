import {FlightSegmentsView} from '../components/FlightSegmentsEditor';
import { Link } from 'react-router-dom';
import type {MouseEvent,ReactNode} from 'react';
import {Building2,CheckCircle2,ClipboardCheck,Clock3,FileText,Plane,Users} from 'lucide-react';
import type {Ticket,Form,History,Phase} from './UmrahTravelPages';
import allChecklist from '../lib/airportChecklist.json';

const labels:Record<Phase,string>={DRAFT:'Draft',PENDING_REVIEW:'Menunggu Pemeriksaan',SUBMITTED:'Siap Berangkat',DEPARTED:'Sudah Berangkat',RETURNING:'Kepulangan',RETURN_NOTES:'Kepulangan dengan Catatan',CLOSED:'Sudah Pulang'};
const actionLabels:Record<string,string>={OPERATOR_SUBMITTED:'Pemeriksaan operator: Siap Berangkat',CREATED:'Laporan dibuat',DEPARTURE_DRAFT_SAVED:'Draft keberangkatan disimpan',DEPARTURE_SUBMITTED:'Pengajuan dikirim',DEPARTED:'Keberangkatan dikonfirmasi Kanwil',DEPARTURE_CONFIRMED:'Konfirmasi kesiapan oleh Kanwil',AUTO_DEPARTED:'Status otomatis: Sudah Berangkat',RETURN_SUBMITTED:'Persiapan kepulangan dikirim',AUTO_CLOSED:'Status otomatis: Sudah Pulang',CHANGES_REQUESTED:'Kanwil meminta perbaikan',WITHDRAWN_FOR_EDIT:'Travel membuka kembali pengajuan',ADMIN_CORRECTION:'Koreksi data oleh Kanwil',RETURN_SAVED:'Kepulangan diperbarui',CLOSED:'Jemaah tiba, laporan ditutup',MIGRATED:'Data awal laporan',LEGACY_RETURN_LINKED:'Data kepulangan ditautkan',RETURN_STAGE_MIGRATED:'Tahap kepulangan disesuaikan'};
const dates=(v?:string)=>v?new Date(v).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'}):'Belum tercatat';
const day=(v?:string)=>v?new Date(v+'T00:00:00+07:00').toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long'}):'Belum diisi';
const answer=(v?:string|null)=>v==='YES'?'Iya':v==='NO'?'Tidak':'Belum diisi';
const drive=(s?:string)=>{try{const u=new URL(s||'');return u.protocol==='https:'&&['drive.google.com','docs.google.com'].includes(u.hostname)&&!u.username&&!u.password}catch{return false}};
function DataGrid({items}:{items:[string,ReactNode][]}){
 return <dl className="journey-data">{items.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'—'}</dd></div>)}</dl>;
}
function jumpToSection(event:MouseEvent<HTMLAnchorElement>){
 if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const section=document.getElementById(event.currentTarget.hash.slice(1));
 if(!section)return;
 event.preventDefault();
 section.focus({preventScroll:true});
 section.scrollIntoView();
}

export function JourneyHistory({events}:{events:History[]}){
 return <ol className="journey-timeline">{[...events].reverse().map((event,index)=><li key={index}><span className="journey-timeline-dot"/><div><strong>{actionLabels[event.action]||'Perubahan laporan'}</strong><small>{dates(event.at)} · {event.actor_name}</small><span className="journey-history-state">{labels[event.state]||event.state}</span>{event.details&&<p>{event.details}</p>}{Boolean(event.changes?.length)&&<details><summary>Lihat rincian koreksi</summary><div className="table-wrap-live"><table className="table-live"><thead><tr><th>Data</th><th>Sebelumnya</th><th>Sesudahnya</th></tr></thead><tbody>{event.changes!.map(change=><tr key={change.field}><td>{fieldNames[change.field]||change.field.replaceAll('_',' ')}</td><td>{displayChange(change.before)}</td><td>{displayChange(change.after)}</td></tr>)}</tbody></table></div></details>}</div></li>)}{!events.length&&<li>Belum ada aktivitas tercatat.</li>}</ol>;
}
const fieldNames:Record<string,string>={airport:'Bandara',inspection_date:'Tanggal pelaporan',ppiu_name:'Nama penyelenggara',ppiu_license_number:'Nomor izin',ppiu_officer_name:'Pimpinan / petugas',ppiu_address:'Alamat penyelenggara',flight_number:'Nomor penerbangan',airline:'Maskapai',route:'Rute',flight_type:'Jenis penerbangan',travel_date:'Tanggal perjalanan',travel_time:'Jam perjalanan (WIB)',pilgrim_count:'Jumlah jemaah',officer_count:'Jumlah petugas',officer_names:'Nama petugas',findings:'Temuan',return_notes:'Catatan kepulangan',supervised_party:'Perwakilan penyelenggara',items:'Pernyataan checklist',drive_url:'Dokumen pendukung',journey_type:'Jenis perjalanan'};
function displayChange(v:unknown):string{
 if(v===null||v===undefined||v==='')return '—';if(Array.isArray(v))return v.every(x=>typeof x==='string')?v.join(', '):v.map(x=>typeof x==='object'&&x?`${x.code}: ${answer(x.result)}`:String(x)).join('; ');return String(v);
}
function JourneyFacts({form,kind,report}:{form:Partial<Form>;kind:'DEPARTURE'|'RETURN';report:Ticket}){
 const checklist=kind==='RETURN'?[...allChecklist.filter(i=>i.code!=='DOC-05'&&!i.code.startsWith('BIM-')),{code:'RET-01',section:'IV. Pengawasan Bimbingan',indicator:'Jemaah telah menerima sosialisasi/edukasi persiapan kepulangan Umrah dari PPIU.'}]:allChecklist.filter(i=>i.code!=='DOC-05');
 const caption=kind==='DEPARTURE'?'Keberangkatan':'Kepulangan';
 return <>
  <section className="journey-panel" id={kind==='DEPARTURE'?'journey-departure':'journey-return'} tabIndex={-1}><h2><Plane size={19}/>{caption}</h2><div className="journey-flight"><div><small>Rute penerbangan</small><strong>{form.route||'Rute belum diisi'}</strong><span>{form.airline||'Maskapai belum diisi'} · {form.flight_number||'Nomor penerbangan belum diisi'}</span></div><div><small>{kind==='DEPARTURE'?'Tanggal berangkat':'Tanggal tiba di Indonesia'}</small><strong>{day(form.travel_date)}</strong><span>{form.travel_time?`${form.travel_time} WIB`:'Jam belum diisi'}</span></div></div><FlightSegmentsView segments={form.flight_segments}/><DataGrid items={[["Bandara",form.airport],["Jenis penerbangan",form.flight_type==='DIRECT'?'Langsung':form.flight_type==='TRANSIT'?'Transit':form.flight_type==='MULTICITY'?'Beberapa kota / negara':'Belum diisi'],["Tanggal pelaporan",day(form.inspection_date)],["Dokumen pendukung",drive(form.drive_url)?<a className="journey-document" href={form.drive_url} target="_blank" rel="noopener noreferrer"><FileText size={16}/> Buka folder Google Drive</a>:'Belum dilampirkan']]}/></section>
  <section className="journey-panel"><h2><Users size={19}/>Jemaah & Petugas</h2><DataGrid items={[["Jumlah jemaah",String(form.pilgrim_count??'Belum diisi')],["Jumlah petugas",String(form.officer_count??'Belum diisi')]]}/>{form.officer_names?.length?<ol className="journey-officers">{form.officer_names.map((name,index)=><li key={index}>{name||`Nama petugas ${index+1} belum diisi`}</li>)}</ol>:Number(form.officer_count)>0?<p>Nama petugas belum dilengkapi.</p>:null}</section>
  <section className="journey-panel"><h2><ClipboardCheck size={19}/>Pernyataan & Pemeriksaan</h2><p>{caption} · Pernyataan dari penyelenggara, hasil pemeriksaan dari Kanwil.</p><div className="table-wrap-live"><table className="table-live journey-checklist"><thead><tr><th>Indikator</th><th>Pernyataan travel</th>{kind==='DEPARTURE'&&<th>Hasil Kanwil</th>}</tr></thead><tbody>{checklist.map(item=>{const statement=form.items?.find(i=>i.code===item.code),verified=report.review_data?.verification_items?.find(i=>i.code===item.code);return <tr key={item.code}><td><small>{item.section}</small>{form.journey_type==='HAJI_KHUSUS'?item.indicator.replaceAll('Umrah','Haji Khusus').replaceAll('PPIU','PIHK'):item.indicator}{drive(statement?.drive_url)&&<a className="journey-document" href={statement!.drive_url} target="_blank" rel="noopener noreferrer">Buka bukti</a>}</td><td><span className={`journey-answer ${statement?.result==='NO'?'negative':statement?.result==='YES'?'positive':'neutral'}`}>{answer(statement?.result)}</span></td>{kind==='DEPARTURE'&&<td>{verified?.result==='YES'?'Memenuhi':verified?.result==='NO'?'Tidak memenuhi':'Belum diperiksa'}</td>}</tr>})}</tbody></table></div>{form.findings&&<div className="journey-note"><strong>Temuan tercatat</strong><p>{form.findings}</p></div>}</section>
  {form.return_notes&&<section className="journey-panel journey-warning"><h2>Catatan Kepulangan</h2><p>{form.return_notes}</p></section>}
 </>;
}
export default function JourneyTicketView({report,historyOnly=false,historyHref,historyState,actions}: {
 report: Ticket; historyOnly?: boolean; historyHref: string; historyState?: {journeyListSource:{pathname:string;search:string}}; actions: ReactNode;
}) {
 const phase=report.journey_status;
 const departure=report.form_data;
 const events=report.journey_history || [];
 const returned=Boolean(report.return_form_data && Object.keys(report.return_form_data).length);
 const hasDeparted=['DEPARTED','RETURNING','RETURN_NOTES','CLOSED'].includes(phase);
 const step=phase==='CLOSED'?3:['RETURNING','RETURN_NOTES'].includes(phase)?2:phase==='DEPARTED'?1:0;
 const steps=[phase==='PENDING_REVIEW'?'Menunggu Pemeriksaan':phase==='DRAFT'?'Draft':'Siap Berangkat',
  'Sudah Berangkat',phase==='RETURN_NOTES'?'Kepulangan dengan Catatan':'Kepulangan','Sudah Pulang'];
 const timeLabel=(data?: Partial<Form>)=>data?.travel_date
  ? [day(data.travel_date),data.travel_time ? data.travel_time+' WIB' : ''].filter(Boolean).join(' · ')
  : 'Belum dilaporkan';

 return <div className="journey-detail">
  <header className="journey-header">
   <div><p className="journey-reference">{report.reference}</p><h1>{departure.ppiu_name || 'Penyelenggara perjalanan'}</h1></div>
   <span className={'journey-status phase-'+phase.toLowerCase()}>
    {labels[phase]}{phase==='SUBMITTED'?(report.departure_confirmed_at?' · Terkonfirmasi':' · Konfirmasi pada hari keberangkatan'):''}
   </span>
  </header>
  <div className="journey-progress" aria-label="Tahap perjalanan">
   {steps.map((label,index)=><div key={index} aria-current={index===step?'step':undefined}
    className={index===step?'current':index<step?'complete':''}>
    <span aria-hidden="true">{index<step?<CheckCircle2 size={17}/>:index+1}</span><strong>{label}</strong>
   </div>)}
  </div>
  <section className="journey-summary" aria-label="Ringkasan perjalanan">
   <DataGrid items={[
    ['Keberangkatan',timeLabel(departure)],['Kepulangan',timeLabel(report.return_form_data)],
    ['Jemaah',String(departure.pilgrim_count ?? '—')],['Petugas',String(departure.officer_count ?? '—')],
   ]}/>
  </section>
  <nav className="journey-scope-nav journey-section-links" aria-label="Bagian laporan perjalanan">
   <a href="#journey-departure" onClick={jumpToSection}>Keberangkatan</a>
   {(returned||hasDeparted)&&<a href="#journey-return" onClick={jumpToSection}>Kepulangan</a>}
   {historyOnly ? <a href="#journey-activity" onClick={jumpToSection}>Riwayat aktivitas</a> :
    <Link to={historyHref} state={historyState}>Lihat riwayat aktivitas</Link>}
  </nav>

  <div className="journey-layout">
   <aside className="journey-aside">
    {!historyOnly&&<section className="journey-panel journey-report-actions">
     <h2>Tindakan Laporan</h2><div className="journey-actions">{actions}</div>
    </section>}
    {report.review_data?.notes&&<section className="journey-panel journey-warning"><h2>Catatan Kanwil</h2><p>{report.review_data.notes}</p></section>}
    <section className="journey-panel">
     <h2>Waktu &amp; Pemeriksaan</h2>
     <DataGrid items={[
      ['Laporan dibuat',dates(report.created_at)],['Terakhir diperbarui',dates(report.updated_at)],
      ['Konfirmasi Kanwil',dates(report.departure_confirmed_at)],['Status berangkat sejak',dates(report.departed_at)],
      ['Laporan ditutup',dates(report.closed_at)],['Pengawas 1',report.review_data?.supervisor_1],
      ['Pengawas 2',report.review_data?.supervisor_2],['Perwakilan PPIU/PIHK',report.review_data?.supervised_party],
      ['Diperiksa oleh',report.review_data?.reviewer_name],
     ]}/>
    </section>
   </aside>
   <div className="journey-main">
    {historyOnly&&<section className="journey-panel" id="journey-activity" tabIndex={-1}>
     <h2><Clock3 size={19}/>Riwayat Aktivitas</h2><JourneyHistory events={events}/>
    </section>}
    <JourneyFacts form={departure} kind="DEPARTURE" report={report}/>
    {returned ? <JourneyFacts form={report.return_form_data} kind="RETURN" report={report}/> :
     hasDeparted&&<section className="journey-panel journey-empty" id="journey-return" tabIndex={-1}>
      <Plane size={25} aria-hidden="true"/><h2>Persiapan kepulangan</h2>
      <p>Travel dapat menyiapkan data dan jadwal tiba kembali pada laporan yang sama.</p>
     </section>}
    <section className="journey-panel">
     <h2><Building2 size={19}/>Identitas Penyelenggara</h2>
     <DataGrid items={[
      ['Nama penyelenggara',departure.ppiu_name],['Jenis perjalanan',departure.journey_type==='HAJI_KHUSUS'?'Haji Khusus / PIHK':'Umrah / PPIU'],
      ['Nomor izin',departure.ppiu_license_number],['Alamat kantor',departure.ppiu_address],
      ['Pimpinan / petugas',departure.ppiu_officer_name],['Perwakilan penyelenggara',departure.supervised_party],
     ]}/>
    </section>
   </div>
  </div>
 </div>;
}
