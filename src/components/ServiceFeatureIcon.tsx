export type ServiceFeature =
  | 'informasi-haji'
  | 'informasi-umrah'
  | 'pendaftaran-pelunasan'
  | 'perizinan-ppiu'
  | 'manasik-pembinaan'
  | 'data-rekapitulasi'
  | 'layanan-konsultasi'
  | 'pengaduan-jemaah';

export function ServiceFeatureIcon({ feature }: { feature: ServiceFeature }) {
  return <img className="service-feature-icon" src={`/beranda-icons/${feature}.webp`} alt="" width={38} height={38}/>;
}
