import { ArrowUpRight } from 'lucide-react';

const ministryOverview = 'https://haji.go.id/berita/dua-tahun-pemerintahan-prabowo-gibran-kemenhaj-benahi-tata-kelola-dan-perkuat-layanan-jemaah-1792484128681';

const steps = [
  'Pemerataan kuota haji antarprovinsi',
  'Seleksi petugas haji yang objektif',
  'Pelatihan dan penguatan integritas petugas',
  'Pengadaan layanan dengan kontrak tahun jamak',
  'Pengawasan terpadu haji dan umrah',
  'Integrasi data Siskohat dengan data kependudukan',
  'Penghapusan lunas tunda ganti pada haji khusus',
  'Penataan kuota pembimbing dan petugas haji',
  'Penindakan terhadap penyelenggara yang melanggar',
  'Pencegahan pungutan liar dalam layanan haji dan umrah',
];

export function HajjTransformation(){
  return <section className="hajj-transformation" aria-labelledby="hajj-transformation-title">
    <span className="kicker">Informasi Umum</span>
    <h2 id="hajj-transformation-title">10 Langkah Transformasi Haji</h2>
    <p>Ringkasan pembenahan penyelenggaraan haji dan umrah berdasarkan publikasi Kemenhaj RI.</p>
    <ol>{steps.map(step=><li key={step}>{step}</li>)}</ol>
    <a href={ministryOverview}>Baca publikasi Kemenhaj RI <ArrowUpRight size={16} aria-hidden="true"/></a>
  </section>;
}
