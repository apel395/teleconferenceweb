import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { departureDate } from '../lib/departureTime';
import './journeyDashboard.css';
import {RefreshCw} from 'lucide-react';
import {IconButton} from '../components/IconButton';

type Report = {
  id: string;
  reference: string;
  journey_status: 'DRAFT' | 'PENDING_REVIEW' | 'DEPARTED' | 'RETURNING' | 'RETURN_NOTES';
  organizer: string | null;
  departure_date: string | null;
  departure_time: string | null;
  return_date: string | null;
  return_time: string | null;
  return_submitted_at: string | null;
  needs_revision: boolean;
};
type Overview = { counts: Record<string, number>; reports: Report[] };
const kanwilCards = [
  { phase: 'PENDING_REVIEW', label: 'Menunggu pemeriksaan', attention: true },
  { phase: 'RETURN_NOTES', label: 'Kepulangan dengan catatan', attention: true },
  { phase: 'SUBMITTED', label: 'Siap berangkat', attention: false },
  { phase: 'IN_TRANSIT', label: 'Dalam perjalanan', attention: false }
];
const travelCards = [
  { phase: 'DRAFT_NEW', label: 'Draf', attention: false },
  { phase: 'NEEDS_REVISION', label: 'Perlu perbaikan', attention: true }
];

function reportStatus(report: Report) {
  if (report.journey_status === 'DRAFT') return report.needs_revision ? 'Perlu perbaikan' : 'Draf';
  if (report.journey_status === 'PENDING_REVIEW') return 'Menunggu pemeriksaan';
  if (report.journey_status === 'RETURN_NOTES') return 'Kepulangan dengan catatan';
  return 'Persiapan kepulangan';
}

function reportSchedule(report: Report) {
  const returning = ['DEPARTED', 'RETURNING', 'RETURN_NOTES'].includes(report.journey_status);
  const date = returning ? report.return_date : report.departure_date;
  const time = returning ? report.return_time : report.departure_time;
  if (!date) return 'Belum dijadwalkan';
  const iso = date + 'T00:00:00+07:00';
  const displayDate = Number.isFinite(Date.parse(iso)) ? departureDate(iso) : date;
  return time ? `${displayDate} · ${time}` : displayDate;
}

export default function JourneyDashboard({ base, year, travel, refresh, scope }: {
  base: string;
  year: string;
  travel: boolean;
  refresh: number;
  scope: string;
}) {
  const key = `${base}:${scope}:${year}:${refresh}`;
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: Overview; error?: string }>();
  const state = result?.key === key ? result : undefined;

  useEffect(() => {
    let active = true;
    api<Overview>('/operations/umrah-travel/overview?' + new URLSearchParams({ year }), { cache: 'no-store' })
      .then(data => { if (active) setResult({ key, data }); })
      .catch(error => { if (active) setResult({ key, error: (error as Error).message }); });
    return () => { active = false; };
  }, [key, retry, year]);

  const data = state?.data;
  const listHref = (phase = '') => `${base}/tiket-perjalanan?` + new URLSearchParams({ year, ...(phase ? { phase } : {}) });
  const cardItems = travel ? travelCards : kanwilCards;
  function reportAction(report: Report) {
    const href = `${base}/laporan-umrah/${report.id}`;
    const params = new URLSearchParams({ year });
    if (!travel) return { label: 'Lihat', to: href + '?' + params };
    if (report.journey_status === 'DRAFT') {
      params.set('mode', 'edit');
      return { label: report.needs_revision ? 'Perbaiki laporan' : 'Lanjutkan draf', to: href + '?' + params };
    }
    params.set('tab', 'return');
    if (!report.return_submitted_at) params.set('mode', 'edit');
    return { label: report.return_submitted_at ? 'Tindak lanjuti' : 'Isi kepulangan', to: href + '?' + params };
  }

  return <section className="summary-journeys" aria-label={travel ? 'Perlu tindakan' : 'Perjalanan PPIU / PIHK'}>
    {travel && <Link className="btn primary summary-create" to={`${base}/laporan-umrah/baru?year=${year}`}>Buat Laporan Perjalanan</Link>}
    <header className="summary-section-head">
      <h2>{travel ? 'Perlu tindakan' : 'Perjalanan PPIU / PIHK'}</h2>
      {!travel && <Link to={listHref()}>Lihat semua laporan</Link>}
    </header>

    {!state && <p role="status">Memuat laporan perjalanan…</p>}
    {state?.error && <div role="alert" className="summary-priority">
      <p>{state.error}</p>
      <IconButton label="Coba lagi" onClick={() => { setResult(undefined); setRetry(value => value + 1); }}><RefreshCw size={16} aria-hidden="true"/></IconButton>
    </div>}
    {data && <>
      <div className={'summary-status-grid' + (travel ? ' summary-status-travel' : '')}>
        {cardItems.map(({ phase, label, attention }) => <Link key={phase} to={listHref(phase)}
          className={'summary-status-card' + (attention && (data.counts[phase] ?? 0) > 0 ? ' needs-attention' : '')}
          aria-label={`${label}: ${(data.counts[phase] ?? 0).toLocaleString('id-ID')} laporan`}>
          <span>{label}</span><strong>{(data.counts[phase] ?? 0).toLocaleString('id-ID')}</strong>
        </Link>)}
      </div>
      <section className="summary-priority" aria-label="Laporan prioritas">
        {!travel && <h3>Laporan prioritas</h3>}
        {data.reports.length === 0 ? <p>Belum ada laporan yang perlu ditindaklanjuti.</p> : travel
          ? <ul className="summary-travel-list">
            {data.reports.map(report => {
              const action = reportAction(report);
              return <li key={report.id}><div><strong>{report.reference}</strong><span className="summary-report-status">{reportStatus(report)}</span></div>
                <Link to={action.to} className="btn light">{action.label}</Link></li>;
            })}
          </ul>
          : <table className="summary-priority-table" role="table">
            <thead role="rowgroup"><tr role="row">{['Penyelenggara', 'Nomor laporan', 'Jadwal (WIB)', 'Status', 'Aksi'].map(label => <th scope="col" role="columnheader" key={label}>{label}</th>)}</tr></thead>
            <tbody role="rowgroup">{data.reports.map(report => {
              const action = reportAction(report);
              return <tr key={report.id} role="row">
                <td role="cell"><strong>{report.organizer || '—'}</strong></td>
                <td role="cell">{report.reference}</td>
                <td role="cell">{reportSchedule(report)}</td>
                <td role="cell"><span className="summary-report-status">{reportStatus(report)}</span></td>
                <td role="cell"><Link className="btn light" to={action.to} aria-label={`Lihat laporan ${report.reference}`}>{action.label}</Link></td>
              </tr>;
            })}</tbody>
          </table>}
      </section>
    </>}
    {travel && <nav className="summary-travel-links" aria-label="Daftar perjalanan">
      <Link to={listHref()}>Laporan aktif</Link>
      <Link to={`${base}/riwayat-perjalanan?year=${year}`}>Riwayat perjalanan</Link>
    </nav>}
  </section>;
}
