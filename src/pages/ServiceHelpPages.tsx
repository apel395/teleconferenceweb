import { ServiceFeatureIcon } from '../components/ServiceFeatureIcon';
import { departureDate, departureTime, unpublishedDepartureMessage } from '../lib/departureTime';
import { types } from '../lib/operations';
import {useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api} from '../lib/api';
import AdminContact,{ContactDetails,type Contact} from '../components/AdminContact';
import {FaqList,MaterialView,type Material} from './KnowledgeServices';
import {PublicChat} from './SupportChat';
export function HelpPage(){const [rows,setRows]=useState<Material[]>([]),[error,setError]=useState('');useEffect(()=>{let alive=true;api<{materials:Material[]}>('/portal/materials?category=HELP').then(d=>{if(alive)setRows(d.materials)}).catch(e=>{if(alive)setError(e.message)});return()=>{alive=false}},[]);return <div className="public-help-page"><div className="page-hero"><span className="kicker">Panduan layanan</span><h1>Bantuan Penggunaan Layanan</h1><p>Temukan cara menggunakan layanan publik dan langkah mengecek tindak lanjut pengajuan Anda.</p></div><div className="section public-help-content"><div className="public-help-grid"><article className="dash-panel"><h2>Pengaduan jemaah</h2><p>Isi kategori masalah, kronologi, dan kontak, lalu simpan referensi untuk mengecek respons petugas.</p><Link className="btn light" to="/layanan/permasalahan-umrah-haji-khusus">Ajukan pengaduan</Link></article><article className="dash-panel"><h2>Jadwal video call</h2><p>Kirim permintaan, simpan tiket, lalu cek jadwal yang ditetapkan petugas sebelum masuk pertemuan.</p><Link className="btn light" to="/request-video-call">Minta Video Call</Link></article><article className="dash-panel"><h2>Data jemaah</h2><p>Gunakan nomor porsi untuk melihat kloter dan jadwal keberangkatan yang telah dipublikasikan Kanwil.</p><Link className="btn light" to="/layanan/cek-data-jemaah">Cek data jemaah</Link></article><article className="dash-panel"><h2>Akun admin travel</h2><p>PPIU dapat mengajukan akun travel. Operator memeriksa berkas dan menjadwalkan visitasi bila diperlukan. Kenaikan menjadi PIHK diajukan melalui menu Klaim PIHK setelah akun PPIU terdaftar.</p><Link className="btn light" to="/pengajuan-akun-travel">Ajukan akun travel</Link></article></div>{error&&<p role="alert">{error}</p>}{rows.map(m=><MaterialView key={m.id} material={m}/>)}<FaqList/><AdminContact/><PublicChat category="HELP"/></div></div>;}
type Lookup = {
  entry?: { hajj_year: number; hajj_type: string; kloter_code: string | null; departure_at: string | null; published?: boolean } | null;
  contact: Contact;
  message: string;
};

export function PilgrimLookupPage() {
  const [params] = useSearchParams();
  const source = params.get('layanan');
  const feature = source === 'informasi-haji' || source === 'pendaftaran-pelunasan' ? source : 'data-rekapitulasi';
  const [porsi, setPorsi] = useState('');
  const [result, setResult] = useState<Lookup | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const entry = result?.entry;
  const departure = entry && entry.published !== false ? entry.departure_at : null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setResult(null);
    try {
      setResult(await api<Lookup>('/services/pilgrim-lookup', {
        method: 'POST', body: { porsi_number: porsi }
      }));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="container managed-form">
    <Link to="/layanan">← Semua layanan publik</Link>
    <h1><ServiceFeatureIcon feature={feature}/> Cek Data Jemaah</h1>
    <p>Masukkan nomor porsi untuk melihat kloter dan jadwal keberangkatan.</p>
    <form className="dash-panel" onSubmit={submit}>
      <fieldset disabled={busy}>
        <label>Nomor porsi *<input required type="text" inputMode="numeric" pattern="[0-9]{1,30}" maxLength={30}
          value={porsi} onChange={event => { setPorsi(event.target.value); setResult(null); setError(''); }} /></label>
        <button className="btn primary">{busy ? 'Memeriksa…' : 'Lihat jadwal keberangkatan'}</button>
      </fieldset>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    {result && <section className="dash-panel spaced-panel">
      {entry && <>
        <h2>Kloter & Jadwal Keberangkatan</h2>
        <dl className="manifest-details">
          <div><dt>Kloter</dt><dd>{entry.kloter_code || 'Belum ditetapkan'}</dd></div>
          <div><dt>Tahun haji</dt><dd>{entry.hajj_year}</dd></div>
          <div><dt>Jenis layanan</dt><dd>{types[entry.hajj_type] ?? entry.hajj_type}</dd></div>
          <div><dt>Status publikasi</dt><dd>{departure ? 'Dipublikasikan' : 'Belum dipublikasikan'}</dd></div>
          {departure && <>
            <div><dt>Tanggal keberangkatan</dt><dd>{departureDate(departure)}</dd></div>
            <div><dt>Jam (WIB)</dt><dd>{departureTime(departure)}</dd></div>
          </>}
        </dl>
      </>}
      <p role="status">{entry && !departure ? unpublishedDepartureMessage : result.message}</p>
      <ContactDetails contact={result.contact} />
    </section>}
  </div>;
}
