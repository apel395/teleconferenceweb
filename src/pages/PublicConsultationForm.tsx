import {beginWhatsAppDraft,publicReceiptMessage,whatsappDraftUrl} from '../lib/publicWhatsApp';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileText } from 'lucide-react';
import { api } from '../lib/api';
import ComplaintForm from './ComplaintPages';

type ServiceSummary = {
  slug: string;
  title: string;
};

const services: ServiceSummary[] = [
  { slug:'pelaporan-travel-umrah', title:'Pelaporan Travel Umrah' },
  { slug:'pelaporan-jemaah-haji-khusus', title:'Pelaporan Jemaah Haji Khusus' },
  { slug:'pelaporan-pemulangan', title:'Pelaporan Pemulangan' },
  { slug:'pemulangan-haji-reguler', title:'Pemulangan Jemaah Haji Reguler' },
  { slug:'pemulangan-petugas-haji', title:'Pemulangan Petugas Haji' },
  { slug:'permasalahan-umrah-haji-khusus', title:'Permasalahan Umrah & Haji Khusus' },
  { slug:'manasik-kabupaten-kota', title:'Pelaporan Manasik Kabupaten/Kota' },
  { slug:'perizinan-ppiu', title:'Pengajuan Perizinan PPIU' },
  { slug:'perizinan-kbihu', title:'Pengajuan Perizinan KBIHU' },
  { slug:'izin-cabang-ppiu', title:'Pelaporan Izin Cabang PPIU' },
];

const noFormRedirect: Record<string,string> = {
  'direktori-travel-umrah': '/direktori-travel',
  'bacaan-doa': '/edukasi',
  'tutorial-manasik': '/edukasi',
  'tanya-jawab-fikih-haji': '/edukasi',
};

export default function PublicConsultationForm() {
  const { slug } = useParams();

  const matched = services.find((s) => s.slug === slug);

  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');
  const [driveUrl,setDriveUrl]=useState('');
  const isManasik=slug==='manasik-kabupaten-kota';
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<{ reference: string } | null>(null);
  const [waOpened,setWaOpened]=useState<boolean|null>(null);

  if (slug && noFormRedirect[slug]) return <Navigate to={noFormRedirect[slug]} replace />;
  if (slug === 'permasalahan-umrah-haji-khusus') return <ComplaintForm />;

  if (!matched) {
    return <Navigate to="/layanan" replace />;
  }
  const service: ServiceSummary = matched;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if(isManasik&&driveUrl.trim()){try{const url=new URL(driveUrl.trim());if(url.protocol!=='https:'||!['drive.google.com','docs.google.com'].includes(url.hostname)||url.username||url.password)throw Error();}catch{setError('Gunakan link HTTPS Google Drive yang valid.');return}}
    const reportDescription=isManasik&&driveUrl.trim()?`${description.trim()}\n\nLink Google Drive dokumen kegiatan: ${driveUrl.trim()}`:description;
    if(reportDescription.length>4000){setError('Ringkasan dan link dokumen maksimal 4.000 karakter.');return}
    if(saving)return;
    const whatsappDraft=beginWhatsAppDraft();
    setSaving(true);
    try {
      const data = await api<{ consultation: { reference: string } }>('/consultations/public', {
        method: 'POST',
        body: {
          topic: service.title,
          description:reportDescription,
          guest_name: name,
          guest_email: email || undefined,
          guest_phone: whatsapp || undefined,
          preferred_date: undefined,
          preferred_time: undefined,
        },
      });
      setSuccess({ reference: data.consultation.reference });
      setWaOpened(whatsappDraft.complete(publicReceiptMessage(service.title,data.consultation.reference,['Nama: '+name.trim(),'Cek status: '+window.location.origin+'/cek-status?'+new URLSearchParams({ref:data.consultation.reference,email:email.trim()})])));
    } catch (err) {
      whatsappDraft.cancel();
      setError(err instanceof Error ? err.message : 'Gagal mengirim permohonan');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="login-section">
      <div className="login-card">
        <div className="login-brand">
          <img className="brand-logo" src="/logo-kemenhaj.png" alt="Logo Kemenhaj Riau"/>
          <div><b>Pengajuan Layanan</b><span>Kantor Wilayah Kemenhaj Provinsi Riau</span></div>
        </div>

        {!success ? (
          <>
            <h1>{service.title}</h1>
            <p>Kirim informasi awal agar petugas dapat menindaklanjuti kebutuhan Anda.</p>
            <form onSubmit={onSubmit}>
              {error && <div className="form-error" role="alert">{error}</div>}
              <label>
                Nama lengkap
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama Anda" required />
              </label>
              <label>
                Nomor WhatsApp
                <input type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="08xxxxxxxxxx" required />
              </label>
              <label>
                Email (opsional)
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" />
              </label>
              <label>
                {isManasik?'Ringkasan kegiatan manasik':'Penjelasan kebutuhan'}
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={isManasik?1900:4000} placeholder={isManasik?'Tuliskan penyelenggara, tanggal, lokasi, pembimbing, dan jumlah peserta kegiatan.':'Jelaskan kebutuhan atau permasalahan yang ingin ditindaklanjuti.'}
                  required
                  rows={5}
                  style={{ display: 'block', width: '100%', marginTop: 6, border: '1px solid var(--line)', borderRadius: 9, padding: 11, outline: 0, font: 'inherit', resize: 'vertical' }}
                />
              </label>
              {isManasik&&<><label>Link folder Google Drive<input type="url" inputMode="url" maxLength={2000} value={driveUrl} onChange={e=>setDriveUrl(e.target.value)} placeholder="https://drive.google.com/drive/folders/..."/></label><p>Cukup satu folder berisi daftar peserta, materi, dan dokumentasi kegiatan. Berikan akses lihat kepada petugas pemeriksa.</p></>}
              <button className="btn primary full" disabled={saving}>
                {saving ? 'Mengirim...' : 'Kirim pengajuan & buka WhatsApp'} <ArrowRight size={16} />
              </button>
            </form>
            <small>Dengan mengirim, Anda menyatakan informasi yang diberikan sesuai kondisi dan dokumen yang tersedia.</small>
          </>
        ) : (
          <>
            <div style={{ textAlign: 'center', marginTop: 22 }}>
              <CheckCircle2 size={46} color="#50735a" />
              <h1>Pengajuan terkirim</h1>
              <p>Simpan nomor referensi berikut untuk penelusuran status pengajuan Anda.</p>
              <div style={{ background: '#faf6f0', border: '1px solid var(--line)', borderRadius: 12, padding: '16px', margin: '18px 0', fontSize: 20, fontWeight: 800, letterSpacing: '.04em', color: '#3a2b21', fontFamily: "'Manrope',sans-serif" }}>
                {success.reference}
              </div>
              {waOpened===false&&<p role="status">WhatsApp diblokir browser. Anda tetap dapat menyimpan tiket melalui tautan berikut.</p>}
              <a className="btn light full" href={whatsappDraftUrl(publicReceiptMessage(service.title,success.reference,['Cek status: '+window.location.origin+'/cek-status?'+new URLSearchParams({ref:success.reference,email:email.trim()})]))} target="_blank" rel="noopener noreferrer">Buka tiket di WhatsApp</a>
              <Link to={`/cek-status?ref=${encodeURIComponent(success.reference)}`} className="btn light full">
                <CheckCircle2 size={16} /> Cek status pengajuan
              </Link>
              <Link to="/" className="btn primary full" style={{ marginTop: 8 }}>
                <FileText size={16} /> Kembali ke beranda
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
