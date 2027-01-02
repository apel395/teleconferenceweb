import EvidenceLink from '../components/EvidenceLink';
import { EvidenceUpload } from './UmrahTravelPages';
import { useEffect, useState, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Plus, RefreshCw, Save, Search, Trash2 } from 'lucide-react';
import { IconButton } from '../components/IconButton';
import { api, API_URL, getToken, expireSession, sessionExpiresAt } from '../lib/api';
import './supervision.css';

type Supervision = {
  id: string; reference: string; airport: string | null; inspection_date: string;
  ppiu_name: string; ppiu_license_number: string | null; ppiu_officer_name: string | null;
  ppiu_address: string | null; flight_number: string | null; airline: string | null;
  route: string | null; flight_type: 'DIRECT'|'TRANSIT'|null; pilgrim_count: number|null;
  officer_count: number|null; findings: string|null; recommendation_notes: string|null;
  decision: string|null; status: 'DRAFT'|'SUBMITTED'|'FINAL';
  supervisor_1: string|null; supervisor_2: string|null; supervised_party: string|null;
  items?: Item[]; attachments?: Attachment[];
};
type Attachment = { id:string; file_name:string; mime_type:string; item_id:string|null };
type Item = { id?:string; item_code:string; section:string; indicator:string; result:'YES'|'NO'|null; notes:string|null; sort_order:number };

const checklist: Omit<Item,'id'|'result'|'notes'>[] = [
  {section:'II. Dokumen Jemaah Umrah',item_code:'DOC-01',indicator:'Paspor masih berlaku minimal 6 bulan',sort_order:10},
  {section:'II. Dokumen Jemaah Umrah',item_code:'DOC-02',indicator:'Visa Umrah sah dan masih berlaku',sort_order:20},
  {section:'II. Dokumen Jemaah Umrah',item_code:'DOC-03',indicator:'Tiket pergi-pulang / boarding pass tersedia',sort_order:30},
  {section:'II. Dokumen Jemaah Umrah',item_code:'DOC-04',indicator:'Dokumen kesehatan jemaah tersedia',sort_order:40},
  {section:'II. Dokumen Jemaah Umrah',item_code:'DOC-05',indicator:'Data jemaah terverifikasi pada sistem informasi Kementerian',sort_order:50},
  {section:'III. Identitas, Pelindungan Asuransi & Penanganan Kesehatan',item_code:'PRO-01',indicator:'Jemaah memiliki identitas Siskopatuh',sort_order:60},
  {section:'III. Identitas, Pelindungan Asuransi & Penanganan Kesehatan',item_code:'PRO-02',indicator:'Identitas PPIU tercantum pada perlengkapan jemaah',sort_order:70},
  {section:'III. Identitas, Pelindungan Asuransi & Penanganan Kesehatan',item_code:'PRO-03',indicator:'Asuransi jemaah aktif',sort_order:80},
  {section:'III. Identitas, Pelindungan Asuransi & Penanganan Kesehatan',item_code:'PRO-04',indicator:'PPIU melakukan pendampingan di bandara keberangkatan',sort_order:90},
  {section:'III. Identitas, Pelindungan Asuransi & Penanganan Kesehatan',item_code:'PRO-05',indicator:'Layanan kesehatan / obat-obatan tersedia',sort_order:100},
  {section:'IV. Pengawasan Bimbingan',item_code:'BIM-01',indicator:'Bimbingan manasik telah dilaksanakan',sort_order:110},
  {section:'IV. Pengawasan Bimbingan',item_code:'BIM-02',indicator:'Pembimbing memiliki sertifikasi yang dipersyaratkan',sort_order:120},
  {section:'IV. Pengawasan Bimbingan',item_code:'BIM-03',indicator:'Edukasi persiapan dan perjalanan diberikan sebelum keberangkatan',sort_order:130},
];

const blank = {airport:'', inspection_date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(new Date()), ppiu_name:'', ppiu_license_number:'', ppiu_officer_name:'', ppiu_address:'', flight_number:'', airline:'', route:'', flight_type:'', pilgrim_count:'', officer_count:'', supervisor_1:'', supervisor_2:'', supervised_party:''};

const statusLabels={DRAFT:'Draf',SUBMITTED:'Diajukan',FINAL:'Final'};

function SupervisionStatus({status}:{status:Supervision['status']}){
  return <span className="supervision-badge" data-status={status}>{statusLabels[status] ?? status}</span>;
}

function jumpToSection(event:MouseEvent<HTMLAnchorElement>){
  if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const section=document.getElementById(event.currentTarget.hash.slice(1));
  if(!section)return;
  event.preventDefault();
  section.focus({preventScroll:true});
  section.scrollIntoView();
}

function dateLabel(value:string){
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'—':date.toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium'});
}

export function SupervisionList({base}:{base:string}){
  const [rows,setRows]=useState<Supervision[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [reload,setReload]=useState(0);
  const [params,setParams]=useSearchParams();
  const query=params.get('q') || '';
  const status=params.get('status') || '';
  const path=base+'/pengawasan';
  const listState={supervisionSearch:params.toString()};

  useEffect(()=>{
    let active=true;
    setLoading(true);
    setError('');
    api<{supervisions:Supervision[]}>('/supervisions')
      .then(data=>{if(active)setRows(data.supervisions || [])})
      .catch(err=>{if(active)setError(err.message)})
      .finally(()=>{if(active)setLoading(false)});
    return ()=>{active=false};
  },[reload]);

  function filter(q:string,nextStatus:string){
    const next=new URLSearchParams(params);
    if(q)next.set('q',q);else next.delete('q');
    if(nextStatus)next.set('status',nextStatus);else next.delete('status');
    setParams(next,{replace:true,state:{preserveScroll:true}});
  }

  const needle=query.trim().toLowerCase();
  const filtered=rows.filter(row=>(!status||row.status===status)&&
    [row.reference,row.ppiu_name,row.airport,row.airline,row.flight_number].some(value=>value?.toLowerCase().includes(needle)));
  const reportLink=(row:Supervision)=><Link className="btn light sm" to={path+'/'+row.id} state={listState} aria-label={`Buka ${row.reference}`}>Buka laporan</Link>;
  const flightLabel=(row:Supervision)=>[row.airline,row.flight_number].filter(Boolean).join(' · ')||'—';

  return <div className="dash-page managed-forms supervision-page">
    <header className="supervision-head">
      <div><h1>Pengawasan PPIU di Bandara</h1><p>Pemeriksaan keberangkatan PPIU dan jemaah.</p></div>
      <Link className="btn primary" to={path+'/baru'} state={listState}><Plus size={16} aria-hidden="true"/>Pengawasan baru</Link>
    </header>
    <section className="dash-panel supervision-register" aria-label="Daftar pengawasan">
      <div className="supervision-toolbar">
        <label>Cari pengawasan<span className="supervision-search"><Search size={17} aria-hidden="true"/>
          <input type="search" value={query} onChange={event=>filter(event.target.value,status)} placeholder="PPIU, referensi, bandara, atau penerbangan"/>
        </span></label>
        <label>Status<select value={status} onChange={event=>filter(query,event.target.value)}>
          <option value="">Semua status</option>
          {Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select></label>
        {(query||status)&&<button type="button" className="btn light" onClick={()=>filter('','')}>Reset filter</button>}
        <IconButton label="Muat ulang" className="btn light sm" disabled={loading} onClick={()=>setReload(value=>value+1)}><RefreshCw size={16} aria-hidden="true"/></IconButton>
      </div>
      {loading?<p className="supervision-result" role="status">Memuat pengawasan…</p>:error?
        <p className="form-error supervision-result" role="alert">{error}</p>:<>
        <p className="supervision-result" role="status">{filtered.length} dari {rows.length} laporan</p>
        {filtered.length===0?<p className="supervision-result">{rows.length?'Tidak ada laporan yang cocok dengan filter.':'Belum ada laporan pengawasan.'}</p>:<>
          <div className="supervision-table table-wrap-live"><table className="table-live">
            <thead><tr><th scope="col">PPIU / Referensi</th><th scope="col">Tanggal</th><th scope="col">Bandara</th><th scope="col">Penerbangan</th><th scope="col">Status</th><th scope="col">Aksi</th></tr></thead>
            <tbody>{filtered.map(row=><tr key={row.id}>
              <th scope="row"><strong>{row.ppiu_name}</strong><small>{row.reference}</small></th>
              <td>{dateLabel(row.inspection_date)}</td><td>{row.airport||'—'}</td><td>{flightLabel(row)}</td>
              <td><SupervisionStatus status={row.status}/></td><td>{reportLink(row)}</td>
            </tr>)}</tbody>
          </table></div>
          <ul className="supervision-mobile">{filtered.map(row=><li key={row.id}>
            <div className="supervision-head"><strong>{row.ppiu_name}</strong><SupervisionStatus status={row.status}/></div>
            <small>{row.reference} · {dateLabel(row.inspection_date)}</small>
            <p>{row.airport || '—'} · {flightLabel(row)}</p>
            {reportLink(row)}
          </li>)}</ul>
        </>}
      </>}
    </section>
  </div>;
}

export function SupervisionForm({base}:{base:string}) {
  const {id}=useParams();
  const nav=useNavigate();
  const location=useLocation();
  const editing=Boolean(id);
  const [form,setForm]=useState<Omit<Partial<Supervision>,keyof typeof blank> & Record<keyof typeof blank,string|number|null>>(blank);
  const [items,setItems]=useState<Item[]>(()=>checklist.map(item=>({...item,result:null,notes:null})));
  const [notes,setNotes]=useState<Record<string,string>>({});
  const [attachments,setAttachments]=useState<Attachment[]>([]);
  const [pendingItem,setPendingItem]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [status,setStatus]=useState<Supervision['status']>('DRAFT');
  const [loadedId,setLoadedId]=useState('');
  const [reload,setReload]=useState(0);
  const loaded=!id||id===loadedId;
  const listSearch=location.state?.supervisionSearch;
  const listPath=base+'/pengawasan';
  const backTo={pathname:listPath,search:typeof listSearch==='string'?new URLSearchParams(listSearch).toString():''};

  useEffect(()=>{
    if(!id)return;
    let active=true;
    setError('');
    api<{supervision:Supervision}>(`/supervisions/${id}`).then(({supervision})=>{
      if(!active)return;
      setStatus(supervision.status);
      setAttachments(supervision.attachments || []);
      setForm({...blank,...supervision,pilgrim_count:supervision.pilgrim_count??'',officer_count:supervision.officer_count??''});
      const saved=new Map((supervision.items || []).map(item=>[item.item_code,item]));
      const standard=checklist.map(item=>saved.get(item.item_code)||({...item,result:null,notes:null}));
      const additional=(supervision.items || []).filter(item=>!checklist.some(defaultItem=>defaultItem.item_code===item.item_code));
      setItems([...standard,...additional]);
      setNotes({});
      setLoadedId(id);
    }).catch(err=>{if(active)setError(err.message)});
    return ()=>{active=false};
  },[id,reload]);

  const set=(key:string,value:string)=>setForm(previous=>({...previous,[key]:value}));
  const disabled=status==='FINAL';
  const locked=busy||Boolean(pendingItem);
  const hasPendingNotes=items.some(item=>notes[item.item_code]!==undefined&&notes[item.item_code]!== (item.notes||''));
  const checked=items.filter(item=>item.result!==null).length;

  async function saveHeader(){
    if(locked||disabled)return;
    if(!String(form.ppiu_name ?? '').trim()){setError('Nama PPIU wajib diisi.');return}
    setBusy(true);
    setError('');
    setNotice('');
    try{
      const body={...form,pilgrim_count:form.pilgrim_count===''?null:Number(form.pilgrim_count),
        officer_count:form.officer_count===''?null:Number(form.officer_count),flight_type:form.flight_type||null};
      const {supervision}=await api<{supervision:Supervision}>(editing?`/supervisions/${id}`:'/supervisions',{method:editing?'PATCH':'POST',body});
      if(!editing)nav(listPath+'/'+supervision.id,{replace:true,state:location.state});
      setNotice(status==='DRAFT'?'Draf tersimpan.':'Perubahan tersimpan.');
    }catch(err){setError((err as Error).message)}
    finally{setBusy(false)}
  }

  async function saveItem(item:Item,result:'YES'|'NO'){
    if(!id||locked||disabled)return;
    const next={...item,result,notes:notes[item.item_code] ?? item.notes};
    setPendingItem(item.item_code);
    setNotice('');
    setError('');
    try{
      await api(`/supervisions/${id}/items/${item.item_code}`,{method:'PUT',body:next});
      setItems(current=>current.map(value=>value.item_code===item.item_code?next:value));
      setNotes(current=>{const previous={...current};delete previous[item.item_code];return previous});
      setNotice(`Pemeriksaan ${item.item_code} tersimpan.`);
    }catch(err){setError(`${item.item_code}: ${(err as Error).message}`)}
    finally{setPendingItem('')}
  }

  async function upload(file:File,itemCode?:string){
    if(!id||locked||disabled)return;
    if(file.size>8*1024*1024){setError('Berkas melebihi 8 MB.');return;}
    setBusy(true);setError('');setNotice('');
    try{
      const headers:Record<string,string>={'Content-Type':'application/octet-stream','x-file-type':file.type,'x-file-name':encodeURIComponent(file.name)};
      if(itemCode)headers['x-item-code']=itemCode;
      const token=getToken();
      if(!token)throw new Error('Silakan masuk kembali.');
      if((sessionExpiresAt(token)??0)<=Date.now()){expireSession(token);throw new Error('Sesi Anda telah berakhir. Silakan masuk kembali.');}
      headers.Authorization='Bearer '+token;
      const response=await fetch(API_URL+`/supervisions/${id}/attachments`,{method:'POST',headers,body:file});
      if(response.status===401)expireSession(token);
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||'Gagal mengunggah bukti');
      setAttachments(xs=>[...xs,data.attachment]);setNotice('Bukti tersimpan.');
    }catch(err){setError((err as Error).message)}finally{setBusy(false)}
  }
  async function removeAttachment(file:Attachment){
    if(locked||disabled)return;
    setBusy(true);
    setError('');
    setNotice('');
    try{
      await api(`/supervisions/${id}/attachments/${file.id}`,{method:'DELETE'});
      setAttachments(current=>current.filter(value=>value.id!==file.id));
      setNotice('Bukti dihapus.');
    }catch(err){setError((err as Error).message)}
    finally{setBusy(false)}
  }

  async function advance(next:'SUBMITTED'|'FINAL'){
    if(!id||locked||disabled||hasPendingNotes)return;
    if(next==='FINAL'&&!form.decision){setError('Pilih keputusan pengawasan sebelum finalisasi.');return}
    if(next==='FINAL'&&!window.confirm('Finalisasi akan mengunci laporan ini. Lanjutkan?'))return;
    setBusy(true);
    setError('');
    setNotice('');
    try{
      const finalizing=next==='FINAL';
      const body=finalizing?{decision:form.decision,findings:form.findings||null,recommendation_notes:form.recommendation_notes||null,
        supervisor_1:form.supervisor_1,supervisor_2:form.supervisor_2,supervised_party:form.supervised_party}:undefined;
      await api(`/supervisions/${id}/${finalizing?'finalize':'submit'}`,{method:'POST',body});
      setStatus(next);
      setNotice(finalizing?'Pengawasan berhasil difinalisasi.':'Pengawasan diajukan.');
    }catch(err){setError((err as Error).message)}
    finally{setBusy(false)}
  }

  const back=<Link to={backTo} className="supervision-back"><ArrowLeft size={16} aria-hidden="true"/>Kembali ke daftar</Link>;
  if(!loaded)return <div className="dash-page supervision-page">{back}{error?
    <section className="dash-panel"><p className="form-error" role="alert">{error}</p><button className="btn light" onClick={()=>setReload(value=>value+1)}>Muat ulang</button></section>:
    <p role="status">Memuat laporan pengawasan…</p>}</div>;

  return <div className="dash-page managed-forms supervision-page">
    {back}
    <header className="supervision-head">
      <div><h1>{editing?String(form.ppiu_name || 'Detail Pengawasan'):'Pengawasan Baru'}</h1>
        {editing&&<p>{form.reference} · {dateLabel(String(form.inspection_date))}</p>}
      </div>
      <SupervisionStatus status={status}/>
    </header>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="supervision-announcement" role="status">{notice}</div>
    {editing&&<section className="dash-panel supervision-progress" aria-label="Progres pengawasan">
      <div>
        <strong>{checked} dari {items.length} indikator dijawab</strong>
        <progress aria-label="Indikator dijawab" value={checked} max={items.length}/>
        <small>{items.length-checked} belum dijawab</small>
      </div>
      <div>
        <strong>Langkah berikutnya</strong>
        <p>{disabled?'Laporan sudah dikunci.':status==='SUBMITTED'?'Tinjau temuan dan pilih keputusan final.':'Lengkapi checklist serta bukti, lalu ajukan pemeriksaan.'}</p>
        <nav aria-label="Bagian pengawasan">
          <a href="#supervision-checklist" onClick={jumpToSection}>Checklist</a><a href="#supervision-evidence" onClick={jumpToSection}>Bukti</a><a href="#supervision-review" onClick={jumpToSection}>Temuan dan keputusan</a>
        </nav>
      </div>
    </section>}
    <section className="dash-panel supervision-section">
      <div className="supervision-head"><h2>Data pemeriksaan</h2>{!disabled&&
        <button type="button" className="btn light" disabled={locked} onClick={()=>void saveHeader()}><Save size={15} aria-hidden="true"/>{status==='DRAFT'?'Simpan draf':'Simpan perubahan'}</button>}
      </div>
      {!editing&&<p>Simpan data pemeriksaan untuk membuka checklist dan unggah bukti.</p>}
    <div className="form-grid">
      <label className="form-label">Nama PPIU *<input disabled={disabled||locked} value={form.ppiu_name ?? ''} onChange={e=>set('ppiu_name',e.target.value)}/></label>
      <label className="form-label">Nomor izin PPIU<input disabled={disabled||locked} value={form.ppiu_license_number ?? ''} onChange={e=>set('ppiu_license_number',e.target.value)}/></label>
      <label className="form-label">Petugas / penanggung jawab PPIU<input disabled={disabled||locked} value={form.ppiu_officer_name ?? ''} onChange={e=>set('ppiu_officer_name',e.target.value)}/></label>
      <label className="form-label">Bandara<input disabled={disabled||locked} value={form.airport ?? ''} onChange={e=>set('airport',e.target.value)}/></label>
      <label className="form-label">Tanggal pemeriksaan<input type="date" disabled={disabled||locked} value={form.inspection_date ?? ''} onChange={e=>set('inspection_date',e.target.value)}/></label>
      <label className="form-label">Maskapai<input disabled={disabled||locked} value={form.airline ?? ''} onChange={e=>set('airline',e.target.value)}/></label>
      <label className="form-label">Nomor penerbangan<input disabled={disabled||locked} value={form.flight_number ?? ''} onChange={e=>set('flight_number',e.target.value)}/></label>
      <label className="form-label">Rute<input disabled={disabled||locked} value={form.route ?? ''} onChange={e=>set('route',e.target.value)}/></label>
      <label className="form-label">Jenis penerbangan<select disabled={disabled||locked} value={form.flight_type ?? ''} onChange={e=>set('flight_type',e.target.value)}><option value="">Pilih</option><option value="DIRECT">Langsung</option><option value="TRANSIT">Transit</option></select></label>
      <label className="form-label">Jumlah jemaah<input type="number" min="0" disabled={disabled||locked} value={form.pilgrim_count ?? ''} onChange={e=>set('pilgrim_count',e.target.value)}/></label>
      <label className="form-label">Jumlah petugas<input type="number" min="0" disabled={disabled||locked} value={form.officer_count ?? ''} onChange={e=>set('officer_count',e.target.value)}/></label>
      <label className="form-label">Alamat kantor PPIU<textarea rows={2} disabled={disabled||locked} value={form.ppiu_address ?? ''} onChange={e=>set('ppiu_address',e.target.value)}/></label>
    </div></section>
    {editing&&<>
      <section className="dash-panel supervision-section" id="supervision-checklist" tabIndex={-1}>
        <h2>Checklist pengawasan</h2>
        {[...new Set(items.map(item=>item.section))].map((section,index)=>{
          const group=items.filter(item=>item.section===section);
          return <details className="supervision-group" key={section} open={index===0}>
            <summary><strong>{section}</strong><small>{group.filter(item=>item.result!==null).length} / {group.length} dijawab</small></summary>
            {group.map(item=>{
              const draft=notes[item.item_code] ?? item.notes ?? '';
              const dirty=draft!==(item.notes ?? '');
              return <fieldset key={item.item_code} className="supervision-item" disabled={disabled||locked}>
                <legend>{item.indicator}</legend>
                <div className="supervision-answers">
                  {(['YES','NO'] as const).map(result=><button type="button" key={result}
                    className={item.result===result?'btn primary sm':'btn light sm'} aria-pressed={item.result===result}
                    disabled={item.result===result&&!dirty} onClick={()=>void saveItem(item,result)}>{result==='YES'?'Ya':'Tidak'}</button>)}
                  {pendingItem===item.item_code&&<small role="status">Menyimpan…</small>}
                </div>
                <label>Catatan pemeriksaan<input value={draft} onChange={event=>setNotes(current=>({...current,[item.item_code]:event.target.value}))}/></label>
                {item.result&&dirty&&<button type="button" className="btn light sm" onClick={()=>void saveItem(item,item.result!)}>Simpan catatan</button>}
                {!item.result&&dirty&&<small>Pilih jawaban untuk menyimpan catatan.</small>}
              </fieldset>;
            })}
          </details>;
        })}
      </section>
      <section className="dash-panel supervision-section" id="supervision-evidence" tabIndex={-1}>
        <h2>Bukti pemeriksaan</h2>
        {!disabled&&<EvidenceUpload indicator="pemeriksaan" label="Foto kamera atau PDF (maksimal 8 MB)" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={locked} onFile={file=>void upload(file)}/>}
        {attachments.length===0?<p>Belum ada bukti.</p>:<ul className="supervision-evidence">{attachments.map(file=><li key={file.id}>
          <EvidenceLink path={`/supervisions/${id}/attachments/${file.id}/url`} label={`Buka ${file.file_name}`}/>
          {!disabled&&<IconButton label={`Hapus ${file.file_name}`} className="btn light sm" disabled={locked} onClick={()=>void removeAttachment(file)}><Trash2 size={15} aria-hidden="true"/></IconButton>}
        </li>)}</ul>}
      </section>
      <section className="dash-panel supervision-section" id="supervision-review" tabIndex={-1}>
        <h2>Temuan dan keputusan</h2>
        <label>Catatan / deskripsi temuan<textarea rows={4} disabled={disabled||locked} value={form.findings||''} onChange={event=>set('findings',event.target.value)}/></label>
        <label>Rekomendasi pengawas<textarea rows={3} disabled={disabled||locked} value={form.recommendation_notes||''} onChange={event=>set('recommendation_notes',event.target.value)}/></label>
        <label>Keputusan<select disabled={disabled||locked} value={form.decision||''} onChange={event=>set('decision',event.target.value)}>
          <option value="">Pilih keputusan</option><option value="DIIZINKAN_BERANGKAT">Diizinkan berangkat</option>
          <option value="CATATAN_PERBAIKAN">Catatan / perbaikan</option><option value="PENUNDAAN_PENINDAKAN">Penundaan / penindakan</option>
        </select></label>
        <div className="form-grid">
          <label>Pengawas 1<input disabled={disabled||locked} value={form.supervisor_1||''} onChange={event=>set('supervisor_1',event.target.value)}/></label>
          <label>Pengawas 2<input disabled={disabled||locked} value={form.supervisor_2||''} onChange={event=>set('supervisor_2',event.target.value)}/></label>
        </div>
        <label>Pihak yang diawasi<input disabled={disabled||locked} value={form.supervised_party||''} onChange={event=>set('supervised_party',event.target.value)}/></label>
        {disabled?<p className="supervision-final"><CheckCircle2 size={16} aria-hidden="true"/>Pengawasan telah final dan dikunci.</p>:<>
          {hasPendingNotes&&<p>Simpan catatan checklist yang masih diubah sebelum melanjutkan.</p>}
          <div className="supervision-actions">
            <button type="button" className="btn light" disabled={locked} onClick={()=>void saveHeader()}>Simpan perubahan</button>
            {status==='DRAFT'&&<button type="button" className="btn primary" disabled={locked||hasPendingNotes} onClick={()=>void advance('SUBMITTED')}>Ajukan pemeriksaan</button>}
            {status==='SUBMITTED'&&<button type="button" className="btn primary" disabled={locked||hasPendingNotes||!form.decision} onClick={()=>void advance('FINAL')}>Finalisasi pengawasan</button>}
          </div>
        </>}
      </section>
    </>}
  </div>;
}
