import {TravelRequestAdmin} from './TravelAccountRequest';
import RoleDashboard from './RoleDashboard';
import TravelDirectoryAdmin from './TravelDirectoryAdmin';
import {NotificationBell,NotificationsPage} from '../components/Notifications';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useNavigate, useParams, useLocation, useSearchParams } from 'react-router-dom';
import {
  CalendarDays, CalendarPlus, ChevronUp, Clock3, CheckCircle2, ClipboardCheck, ClipboardList, FileText, LayoutDashboard,
  LogOut, Menu, MessageSquare, Phone, RefreshCw, Users, Video, X
} from 'lucide-react';
import {AccessSettings,ModuleGate,RoleHome,StaffScope} from './AccessSettings';
import {IconButton} from '../components/IconButton';
import { api, getUser } from '../lib/api';
import { googleMeetUrl, legacyJitsiUrl } from '../lib/meeting';
import {kanwilWhatsAppUrl,kanwilReceiptMessage} from '../lib/kanwilWhatsApp';
import { useAuth } from '../hooks/useAuth';
import { SupervisionForm, SupervisionList } from './SupervisionPages';
import { OperationsDashboard, ReturnReportEditor } from './OperationsPages';
import PilgrimDataPage from './PilgrimDataPage';
import HajjStaffPage from './HajjStaffPage';
import HajjLiveOperations from './HajjLiveOperations';
import { UmrahTravelList, UmrahTravelForm } from './UmrahTravelPages';
import { ComplaintList, ComplaintDetail } from './ComplaintPages';
import {KanwilOverview,ProfilePage,LicensingPage,ManasikPage,KnowledgeAdmin,ChatAdmin,roleNames,dashboardFor} from './PortalPages';
import { AccountsPage, TravelPage } from './AccountPages';
import PihkClaimPage from './PihkClaimPage';

/* ---------- Types ---------- */
type Consultation = {
  id: string;
  user_id: string | null;
  konsultan_id: string | null;
  topic: string;
  description: string;
  reference: string | null;
  preferred_date: string | null;
  preferred_time: string | null;
  status: string;
  completion_notes: string | null;
  completed_at: string | null;
  created_at: string;
  guest_name: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  profiles?: { name?: string; email?: string } | { name?: string; email?: string }[] | null;
  konsultan?: { name?: string } | { name?: string }[] | null;
};
type Meeting = {
  id: string;
  consultation_id: string;
  konsultan_id: string;
  scheduled_at: string;
  meeting_url: string | null;
  created_at: string;
  consultations?: {
    topic?: string;
    reference?: string | null;
    guest_name?: string | null;
    user_id?: string | null;
    status?: string;
    profiles?: { name?: string } | { name?: string }[] | null;
  } | null;
};
type Booking = { consultation: Consultation; meeting?: Meeting };

/* ---------- Helpers ---------- */
function nameOf(c: Consultation): string {
  const p: any = c.profiles;
  const pn = Array.isArray(p) ? p?.[0]?.name : p?.name;
  return c.guest_name || pn || 'Pengguna';
}
function statusLabel(s: string) {
  const map: Record<string, string> = {
    menunggu: 'Menunggu', dijadwalkan: 'Dijadwalkan',
    berlangsung: 'Berlangsung', selesai: 'Selesai', dibatalkan: 'Dibatalkan',
  };
  return map[s] || s;
}
function fmtDate(d: string | null | undefined) {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return d; }
}
function horario(d: string | null | undefined) {
  if (!d) return '';
  try {
    return new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch { return d; }
}
function statusPill(s: string) {
  return <span className={`status-pill ${s}`}>{statusLabel(s)}</span>;
}
function initials(n: string) {
  return n.split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase() || '?';
}

// Reporting and licensing are document workflows; consultation uses scheduled meetings.
const PELAPORAN_TOPICS = new Set([
  'Pelaporan Travel Umrah',
  'Pelaporan Jemaah Haji Khusus',
  'Pelaporan Pemulangan',
  'Pemulangan Jemaah Haji Reguler',
  'Pemulangan Petugas Haji',
  'Permasalahan Umrah & Haji Khusus',
  'Pelaporan Manasik Kabupaten/Kota',
  'Pengajuan Perizinan PPIU dan KBIHU',
  'Pengajuan Perizinan PPIU',
  'Pengajuan Perizinan KBIHU',
  'Pelaporan Izin Cabang PPIU',
  'List Travel Umrah',
  'List Travel Umrah (termasuk travel bermasalah)',
]);
function isPelaporan(c: { topic?: string }): boolean {
  return PELAPORAN_TOPICS.has(c.topic || '');
}

/* ---------- Shell ---------- */
function useRole(base: string): 'operator' | 'petugas_haji' | 'pengguna' | 'konsultan' | 'admin' | 'pengawas' | 'staff' | 'travel' | 'kabkota' | 'kbihu' {
  if (base === '/operator') return 'operator';
  if (base === '/petugas-haji') return 'petugas_haji';
  if (base === '/konsultan') return 'konsultan';
  if (base === '/admin') return 'admin';
  if (base === '/pengawas') return 'pengawas';
  if (base === '/staff') return 'staff';
  if (base === '/travel') return 'travel';
  if (base === '/kabkota') return 'kabkota';
  if (base === '/kbihu') return 'kbihu';
  return 'pengguna';
}

export const consultationRoles=['admin','operator','konsultan','pengguna'];

export function DashboardShell({ base, children }: { base: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return (localStorage.getItem('kemenhaj-sidebar-collapsed') ?? localStorage.getItem('kemenhaj-sidebar-hidden')) === 'true'; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem('kemenhaj-sidebar-collapsed', String(sidebarCollapsed)); } catch { /* Storage can be disabled. */ }
  }, [sidebarCollapsed]);
  const navigate = useNavigate();
  const { user, can, logout: clearAuth } = useAuth();
  const role = useRole(base);
  const location = useLocation();
  const accountRef = useRef<HTMLDivElement>(null);
  useEffect(() => { setAccountOpen(false); }, [location.pathname, location.search]);
  useEffect(() => {
    if (!accountOpen) return;
    const onPointer = (event: PointerEvent) => { if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setAccountOpen(false); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [accountOpen]);
  const isAdmin = role === 'admin';
  const isCons = role === 'konsultan';
  const isSupervisor = role === 'pengawas';
  const isOperationsStaff = role === 'staff';
  const isTravel = role === 'travel';
  const [openGroup,setOpenGroup]=useState<string>(()=>{
    const path=typeof window==='undefined'?'':window.location.pathname;
    return /tiket-perjalanan|riwayat-perjalanan|pengajuan-akun-travel|klaim-pihk|perizinan|data-travel|pengawasan/.test(path)?'travel':/jemaah|kloter|penugasan|manasik/.test(path)?'hajj':/pengaduan|chat|konsultasi|materi/.test(path)?'public':'system';
  });

  const nav: { to: string; label: string; icon: React.ReactNode }[] = [];
  const add=(path:string,label:string,icon:React.ReactNode)=>nav.push({to:path?`${base}/${path}`:base,label,icon});
  add('','Dashboard',<LayoutDashboard size={17}/>);
  if(can('journeys')){add('tiket-perjalanan','Laporan Perjalanan Jemaah',<FileText size={17}/>);add('riwayat-perjalanan','Riwayat Perjalanan',<Clock3 size={17}/>);}
  if(can('regular'))add('laporan-kloter','Pemulangan Haji Reguler',<FileText size={17}/>);
  if(can('manasik'))add('manasik','Pelaporan Manasik',<FileText size={17}/>);
  if(can('licenses')&&['admin','operator'].includes(role)){add('pengajuan-akun-travel','Pengajuan Akun Travel',<ClipboardList size={17}/>);add('klaim-pihk','Klaim PIHK',<ClipboardCheck size={17}/>);}
  if(can('licenses')&&isTravel)add('klaim-pihk','Klaim PIHK',<ClipboardCheck size={17}/>);
  if(can('licenses')&&!isTravel){add('perizinan','Pengajuan Perizinan',<ClipboardList size={17}/>);add('status-perizinan','Cek Status Perizinan',<ClipboardCheck size={17}/>);}
  if(can('complaints'))add('pengaduan','Pengaduan Jemaah',<MessageSquare size={17}/>);
  if(can('supervision'))add('pengawasan','Pengawasan',<ClipboardCheck size={17}/>);
  if(can('manifests'))add('jemaah','Data Jemaah',<Users size={17}/>);
  if(can('hajj_staff')){if(role==='admin'||role==='petugas_haji')add('penugasan',role==='admin'?'Petugas & Penugasan':'Penugasan & Jemaah',<Users size={17}/>);add('kondisi-jemaah','Kondisi Jemaah',<Users size={17}/>);}
  if(can('materials'))add('materi','Materi Jemaah',<FileText size={17}/>);
  if(can('chat'))add('chat','Chat Jemaah',<MessageSquare size={17}/>);
  if(role==='admin'&&can('accounts'))add('data-travel','Data Travel PPIU/PIHK',<Users size={17}/>);
  if(can('accounts'))add('akun','Akun & Organisasi',<Users size={17}/>);
  if(can('settings'))add('pengaturan','Role & Hak Akses',<ClipboardCheck size={17}/>);
  add('notifikasi','Notifikasi',<MessageSquare size={17}/>);
  add('profil','Profil & Pengaturan Akun',<Users size={17}/>);
  if(can('consultations')&&consultationRoles.includes(role))add('layanan-konsultasi','Konsultasi / Video Call',<Video size={17}/>);

  const adminMenuGroups=[
    {id:'travel',label:'Travel PPIU / PIHK',items:['tiket-perjalanan','riwayat-perjalanan','pengajuan-akun-travel','klaim-pihk','perizinan','status-perizinan','pengawasan','data-travel']},
    {id:'hajj',label:'Haji Reguler',items:['jemaah','laporan-kloter','penugasan','kondisi-jemaah','manasik']},
    {id:'public',label:'Layanan Publik',items:['pengaduan','chat','layanan-konsultasi','materi']},
  ];
  const accountPaths=[base+'/akun',base+'/pengaturan',base+'/notifikasi',base+'/profil'];
  const accountEntries=nav.filter(n=>accountPaths.includes(n.to));
  const inAccountMenu=(to:string)=>accountPaths.includes(to);
  const accountItem=(n:typeof nav[number])=><NavLink key={n.to} to={n.to} role="menuitem" end aria-label={n.to===base+'/profil'?'Buka profil dan pengaturan akun':undefined} className={() => (menuActive(n.to) ? 'active' : '')} onClick={() => { setAccountOpen(false); setOpen(false); }}>{n.icon}<span>{n.label}</span></NavLink>;
  const navItem=(n:typeof nav[number])=><NavLink key={n.to} to={n.to} title={n.label} aria-label={n.label} end className={() => (menuActive(n.to) ? 'active' : '')} onClick={() => setOpen(false)}>{n.icon}<span className="sidebar-label">{n.label}</span></NavLink>;
  const menuPath=location.pathname.replace(`${base}/laporan-umrah`,`${base}/tiket-perjalanan`).replace(`${base}/laporan-kloter`,`${base}/laporan-kloter`).replace(`${base}/izin-ppiu`,`${base}/perizinan`).replace(new RegExp(`^${base}/pengajuan(?=/|$)`),`${base}/perizinan`).replace(new RegExp(`^${base}/(?:konsultasi|penjadwalan|video|meeting)(?=/|$)`),`${base}/layanan-konsultasi`);
  const menuActive=(path:string)=>menuPath===path||(path!==base&&menuPath.startsWith(path+'/'));
  const roleLabel = roleNames[role]||role;
  const today = new Date().toLocaleDateString('id-ID', {timeZone:'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  function logout() {
    clearAuth();
    navigate('/masuk');
  }

  return (
    <div className={`dash-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <aside id="dashboard-sidebar" className={`dash-sidebar ${open ? 'open' : ''}`}>
        <div className="dash-side-top">
          <Link to="/" className="dash-brand"><img className="brand-logo" src="/logo-kemenhaj.png" alt="Logo Kemenhaj Riau"/><span className="brand-copy"><b>KEMENHAJ&nbsp;Riau</b><small>Portal Riau</small></span></Link>
          <div className="dash-role" title={roleLabel} aria-label={roleLabel}><Users size={14} aria-hidden="true"/><span className="dash-role-label">{roleLabel}</span></div>
        </div>
        <nav className="dash-nav">
          {isAdmin?<>{nav.slice(0,1).map(navItem)}{adminMenuGroups.map(group=>{
             const entries=nav.filter(n=>group.items.some(id=>n.to===base+'/'+id));
             if(!entries.length)return null;
             const expanded=openGroup===group.id;
             return <div className="dash-nav-group" key={group.id}>
               <button type="button" title={group.label} aria-expanded={expanded} className={'dash-nav-group-toggle '+(expanded?'expanded':'')} onClick={()=>setOpenGroup(expanded?'':group.id)}><span className="dash-nav-group-symbol">{group.id==='travel'?'T':group.id==='hajj'?'H':group.id==='public'?'L':'A'}</span><span className="sidebar-label">{group.label}</span><span className="sidebar-label dash-nav-group-chevron">{expanded?'−':'+'}</span></button>
               {expanded&&<div className="dash-nav-group-links">{entries.map(navItem)}</div>}
             </div>;
           })}</>:<>{nav.filter(n=>n.to!==base+'/layanan-konsultasi'&&!inAccountMenu(n.to)).map(navItem)}{(isOperationsStaff||isSupervisor||nav.some(n=>n.to===base+'/layanan-konsultasi'))&&<div className="dash-nav-group"><button type="button" className={'dash-nav-group-toggle '+(openGroup==='consultation'?'expanded':'')} aria-expanded={openGroup==='consultation'} onClick={()=>setOpenGroup(openGroup==='consultation'?'':'consultation')}><span className="dash-nav-group-symbol">K</span><span className="sidebar-label">Konsultasi / Video Call</span><span className="sidebar-label dash-nav-group-chevron">{openGroup==='consultation'?'−':'+'}</span></button>{openGroup==='consultation'&&<div className="dash-nav-group-links">{nav.filter(n=>n.to===base+'/layanan-konsultasi').map(navItem)}</div>}</div>}</>}
        </nav>
        <div className="dash-side-foot">
          <div className="dash-account" ref={accountRef}>
            <button type="button" className="dash-user dash-account-toggle" aria-haspopup="menu" aria-expanded={accountOpen} aria-controls="dashboard-account-menu" aria-label="Buka menu administrasi dan pengaturan akun" title="Menu akun dan administrasi" onClick={() => setAccountOpen(open => !open)}>
              <span className="avatar">{user?.avatar_url ? <img src={user.avatar_url} alt="Foto profil"/> : initials(user?.name || '?')}</span>
              <div><b>{user?.name || 'Pengguna'}</b><span>{user?.email}</span></div>
              <ChevronUp size={15} className="dash-account-chevron" aria-hidden="true"/>
            </button>
            <div id="dashboard-account-menu" className="dash-account-menu" role="menu" aria-label="Administrasi akun" hidden={!accountOpen}>
              <p className="dash-account-menu-title">{isAdmin ? 'Administrasi Sistem' : 'Akun Saya'}</p>
              {accountEntries.map(accountItem)}
              <button type="button" role="menuitem" className="dash-account-logout" onClick={logout}><LogOut size={15} aria-hidden="true"/><span>Keluar</span></button>
            </div>
          </div>
        </div>
      </aside>
      {open && <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', zIndex: 55 }} onClick={() => { setOpen(false); setAccountOpen(false); }} />}
      <div className="dash-main">
        <header className="dash-topbar">
          <button className="sidebar-desktop-toggle" onClick={() => setSidebarCollapsed(hidden => !hidden)} aria-controls="dashboard-sidebar" aria-expanded={!sidebarCollapsed} aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Perkecil sidebar'} title={sidebarCollapsed ? 'Perluas sidebar' : 'Perkecil sidebar'}><Menu size={20} /></button>
          <button className="sidebar-mobile-toggle" onClick={() => setOpen(!open)} aria-controls="dashboard-sidebar" aria-expanded={open} aria-label={open ? 'Tutup menu' : 'Buka menu'}><Menu size={20} /></button>
          <div className="dash-topbar-title">
            <h1>{[...nav].sort((a,b)=>b.to.length-a.to.length).find(n=>menuActive(n.to))?.label || nav[0]?.label}</h1>
            <p>{today}</p>
          </div>
          <div className="dash-top-actions"><NotificationBell base={base}/>
            <span className="dash-date">{roleLabel}</span>
            <Link to={`${base}/profil`} className="dash-avatar" title="Profil & Pengaturan Akun" aria-label="Buka profil dan pengaturan akun">{user?.avatar_url ? <img src={user.avatar_url} alt="Foto profil"/> : initials(user?.name || '?')}</Link>
          </div>
        </header>
        <div className="dash-content">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Data hooks ---------- */
function useConsultations() {
  const [list, setList] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = () => {
    setLoading(true);
    setError('');
    api<{ consultations: Consultation[] }>('/consultations')
      .then((d) => setList(d.consultations || []))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    reload();
    const refresh = () => { if (document.visibilityState === 'visible') reload(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(interval);
    };
  }, []);
  return { list, loading, error, reload };
}
function useStats() {
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    api<{ stats: Record<string, number> }>('/consultations/stats')
      .then((d) => setStats(d.stats))
      .catch(() => {});
  }, []);
  return stats;
}
function useMeetings() {
  const [list, setList] = useState<Meeting[]>([]);
  useEffect(() => {
    api<{ meetings: Meeting[] }>('/meetings')
      .then((d) => setList(d.meetings || []))
      .catch(() => {});
  }, []);
  return list;
}

/* ---------- Overview ---------- */
function Overview({ base }: { base: string }) {
  const { list, reload } = useConsultations();
  const [ticketSearch,setTicketSearch]=useState('');const ticketNavigate=useNavigate();
  const meetings: Meeting[] = [];
  const role = useRole(base);
  const isStaff = ['admin','operator','konsultan','pengawas'].includes(role);

  const menunggu = list.filter((c) => c.status === 'menunggu').length;
  const dijadwalkan = list.filter((c) => c.status === 'dijadwalkan').length;
  const berlangsung = list.filter((c) => c.status === 'berlangsung').length;
  const selesai = list.filter((c) => c.status === 'selesai').length;
  const next = list.filter((c) => c.status === 'menunggu' || c.status === 'dijadwalkan')[0];

  const statCards = isStaff
    ? [
        { label: 'Total konsultasi', value: String(list.length), cls: '' },
        { label: 'Menunggu', value: String(menunggu), cls: 'gold' },
        { label: 'Dijadwalkan', value: String(dijadwalkan), cls: 'green' },
        { label: 'Berlangsung', value: String(berlangsung), cls: 'red' },
      ]
    : [
        { label: 'Konsultasi saya', value: String(list.length), cls: '' },
        { label: 'Menunggu', value: String(menunggu), cls: 'gold' },
        { label: 'Dijadwalkan', value: String(dijadwalkan), cls: 'green' },
        { label: 'Selesai', value: String(selesai), cls: 'green' },
      ];

  return (
    <>
      {role==='admin'&&<form className="dash-panel form-grid" onSubmit={e=>{e.preventDefault();ticketNavigate(`${base}/tiket-perjalanan?q=${encodeURIComponent(ticketSearch)}`)}}><label>Cari tiket perjalanan umrah<input type="search" maxLength={120} value={ticketSearch} onChange={e=>setTicketSearch(e.target.value)} placeholder="Nomor tiket, travel, maskapai, atau rute"/></label><button type="submit" className="btn primary">Cari tiket</button></form>}
      <div className="dash-grid cols-4">
        {statCards.map((s) => (
          <div className={`stat-card ${s.cls}`} key={s.label}>
            <span className="stat-icon"><CheckCircle2 size={20} /></span>
            <div><b>{s.value}</b><span>{s.label}</span></div>
          </div>
        ))}
      </div>

      <div className="dash-grid cols-2" style={{ marginTop: 16 }}>
        <div className="dash-panel">
          <div className="dash-panel-head"><h3>Konsultasi terbaru</h3><Link className="btn ghost sm" to={`${base}/konsultasi`}>Lihat semua</Link></div>
          {list.length === 0 ? (
            <div className="empty-live"><span>Belum ada konsultasi.</span></div>
          ) : (
            <div className="table-wrap-live">
              <table className="table-live">
                <thead><tr><th>Ref</th><th>Topik</th><th>Pemohon</th><th>Status</th></tr></thead>
                <tbody>
                  {list.slice(0, 6).map((c) => (
                    <tr className="row-link" key={c.id} onClick={() => (window.location.href = `${base}/konsultasi/${c.id}`)}>
                      <td><b>{c.reference || '—'}</b></td>
                      <td>{c.topic}</td>
                      <td>{nameOf(c)}</td>
                      <td>{statusPill(c.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="dash-panel">
          <div className="dash-panel-head"><h3>Jadwal pertemuan</h3><span className="count">{meetings.length}</span></div>
          {meetings.length === 0 ? (
            <div className="empty-live"><span>Belum ada pertemuan yang dijadwalkan.</span></div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {meetings.slice(0, 6).map((m) => (
                <Link to={`${base}/konsultasi/${m.consultation_id}`} key={m.id} className="dash-panel" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}>
                  <span className="stat-icon gold"><Video size={18} /></span>
                  <div style={{ flex: 1 }}>
                    <b style={{ fontSize: 12, color: '#33251d' }}>{fmtDate(m.scheduled_at)} {horario(m.scheduled_at)} WIB</b>
                    <small style={{ display: 'block', color: '#8a7e76', fontSize: 10 }}>Pertemuan daring</small>
                  </div>
                  <span className="status-pill siap">Siap</span>
                </Link>
              ))}
            </div>
          )}
          {isStaff && menunggu > 0 && (
            <Link className="btn primary full" style={{ marginTop: 14 }} to={`${base}/konsultasi?filter=menunggu`}>
              <CalendarPlus size={16} /> Atur jadwal menunggu
            </Link>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------- Scheduling (konsultan) ---------- */
function SchedulingView({ base }: { base: string }) {
  const { list, loading, error, reload } = useConsultations();
  const [q, setQ] = useState('');
  const [schedAt, setSchedAt] = useState<Record<string, string>>({});
  const [meetLinks, setMeetLinks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});

  const waiting = list
    .filter((c) => c.status === 'menunggu')
    .filter((c) => !isPelaporan(c))
    .filter((c) => `${c.topic} ${c.reference || ''} ${nameOf(c)}`.toLowerCase().includes(q.toLowerCase()));

  function jadwalkan(c: Consultation) {
    const at = schedAt[c.id];
    if (!at) { setMsg((m) => ({ ...m, [c.id]: { ok: false, text: 'Pilih tanggal dan waktu pertemuan dahulu.' } })); return; }
    const link = googleMeetUrl(meetLinks[c.id]);
    if (!link) { setMsg((m) => ({ ...m, [c.id]: { ok: false, text: 'Masukkan link Google Meet yang valid.' } })); return; }
    setBusy((b) => ({ ...b, [c.id]: true }));
    setMsg((m) => ({ ...m, [c.id]: { ok: true, text: '' } }));
    api<{ meeting: Meeting }>('/meetings', { method: 'POST', body: { consultation_id: c.id, scheduled_at: new Date(at).toISOString(), meeting_url: link } })
      .then(() => { setMsg((m) => ({ ...m, [c.id]: { ok: true, text: 'Jadwal tersimpan. Buka Detail lalu gunakan tombol Kirim WhatsApp ke pemohon.' } })); setSchedAt((s) => ({ ...s, [c.id]: '' })); reload(); })
      .catch((e: Error) => setMsg((m) => ({ ...m, [c.id]: { ok: false, text: e.message } })))
      .finally(() => setBusy((b) => ({ ...b, [c.id]: false })));
  }

  return (
    <>
      <div className="dash-section-title">Penjadwalan pertemuan</div>
      <div className="dash-panel" style={{ paddingBottom: 8 }}>
        <div className="dash-panel-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h3>Pengajuan menunggu jadwal</h3>
            <span className="count">{waiting.length}</span>
          </div>
          <IconButton label="Muat ulang" className="btn ghost2 sm" onClick={reload}><RefreshCw size={14} aria-hidden="true"/></IconButton>
        </div>
        <p style={{ fontSize: 11, color: '#8a7e76' }}>Buat link di <a href="https://meet.google.com/" target="_blank" rel="noopener noreferrer">Google Meet</a> → Rapat baru → Buat rapat untuk nanti, lalu tempel link di bawah.</p>
        <div className="search-box" style={{ width: '100%', maxWidth: 'none', margin: '0 0 14px' }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari ref, topik, atau pemohon…" />
        </div>
        {error ? <p className="form-error" role="alert">{error}</p> : loading ? (
          <div className="empty-live"><b>Memuat…</b></div>
        ) : waiting.length === 0 ? (
          <div className="empty-live"><ClipboardList size={26} /><b>Tidak ada pengajuan menunggu</b><span>Semua permintaan sudah dijadwalkan.</span></div>
        ) : (
          <div className="table-wrap-live">
            <table className="table-live">
              <thead><tr><th>Ref</th><th>Topik / pemohon</th><th>Status</th><th>Jadwal &amp; link Meet</th><th></th></tr></thead>
              <tbody>
                {waiting.map((c) => (
                  <tr key={c.id}>
                    <td><b>{c.reference || '—'}</b></td>
                    <td>
                      <div style={{ fontWeight: 700, fontSize: 12 }}>{c.topic}</div>
                      <small style={{ color: '#9a8c83', fontSize: 10 }}>
                        {nameOf(c)}{c.preferred_date ? ` · ${fmtDate(c.preferred_date)}${c.preferred_time ? ` ${c.preferred_time}` : ''}` : ' · tanpa preferensi'}
                      </small>
                    </td>
                    <td>{statusPill(c.status)}</td>
                    <td>
                      <input type="datetime-local" value={schedAt[c.id] || ''} onChange={(e) => setSchedAt((s) => ({ ...s, [c.id]: e.target.value }))} style={{ maxWidth: 215 }} />
                      <input type="url" value={meetLinks[c.id] || ''} onChange={(e) => setMeetLinks((s) => ({ ...s, [c.id]: e.target.value }))} placeholder="https://meet.google.com/xxx-xxxx-xxx" aria-label="Link Google Meet" style={{ marginTop: 6, minWidth: 250 }} />
                      {msg[c.id]?.text && <small style={{ display: 'block', color: msg[c.id].ok ? 'var(--green)' : 'var(--red)', fontSize: 10, marginTop: 4 }}>{msg[c.id].text}</small>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn gold sm" disabled={busy[c.id]} onClick={() => jadwalkan(c)}>{busy[c.id] ? 'Membuat…' : 'Jadwalkan'} <CalendarPlus size={14} /></button>
                        <Link className="btn ghost2 sm" to={`${base}/konsultasi/${c.id}`}>Detail</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/* ---------- Video call list (separate menu) ---------- */
function MeetingList({ base }: { base: string }) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');

  const reload = () => {
    setLoading(true);
    setErr('');
    api<{ meetings: Meeting[] }>('/meetings')
      .then((d) => setMeetings(d.meetings || []))
      .catch((e: Error) => setErr(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(reload, []);

  const mName = (m: Meeting) => {
    const co = m.consultations;
    if (!co) return 'Pemohon';
    const p: any = co.profiles;
    const pn = Array.isArray(p) ? p?.[0]?.name : p?.name;
    return co.guest_name || pn || 'Pemohon';
  };
  const filtered = meetings.filter((m) =>
    `${m.consultations?.reference || ''} ${m.consultations?.topic || ''} ${mName(m)}`.toLowerCase().includes(q.toLowerCase())
  );
  const upcoming = filtered.filter((m) => !['selesai', 'dibatalkan'].includes(m.consultations?.status || ''));
  const done = filtered.filter((m) => ['selesai', 'dibatalkan'].includes(m.consultations?.status || ''));

  const render = (rows: Meeting[]) => (
    <div className="table-wrap-live">
      <table className="table-live">
        <thead><tr><th>Jadwal</th><th>Ref / topik</th><th>Pemohon</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <td><b>{fmtDate(m.scheduled_at)} {horario(m.scheduled_at)}</b><br /><small style={{ color: '#9a8c83', fontSize: 9 }}>WIB</small></td>
              <td><b>{m.consultations?.reference || '—'}</b><br /><small style={{ color: '#9a8c83', fontSize: 10 }}>{m.consultations?.topic || ''}</small></td>
              <td>{mName(m)}</td>
              <td>{statusPill(m.consultations?.status || 'dijadwalkan')}</td>
              <td>
                {m.consultations?.status === 'selesai' || m.consultations?.status === 'dibatalkan' ? (
                  <small style={{ color: '#9a8c83', fontWeight: 700 }}>Selesai</small>
                ) : base === '/dashboard' ? (
                  (googleMeetUrl(m.meeting_url) || legacyJitsiUrl(m.meeting_url)) ?
                    <a className="btn gold join-call" href={(googleMeetUrl(m.meeting_url) || legacyJitsiUrl(m.meeting_url))!}><Video size={20} /> Masuk Video Call</a> :
                    <small>Link belum tersedia</small>
                ) : (
                  <Link className="btn gold sm" to={`${base}/meeting/${m.id}`}><Video size={13} /> Gabung</Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <div className="dash-section-title">Konsultasi video</div>
      <div className="dash-panel" style={{ paddingBottom: 8 }}>
        <div className="dash-panel-head">
          <h3>Panggilan video terjadwal</h3>
          <IconButton label="Muat ulang" className="btn ghost2 sm" onClick={reload}><RefreshCw size={14} aria-hidden="true"/></IconButton>
        </div>
        <div className="search-box" style={{ width: '100%', maxWidth: 'none', margin: '0 0 14px' }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari jadwal, ref, topik, atau pemohon…" />
        </div>
        {loading ? (
          <div className="empty-live"><b>Memuat…</b></div>
        ) : err ? (
          <div className="empty-live"><b>Gagal memuat</b><span>{err}</span></div>
        ) : filtered.length === 0 ? (
          <div className="empty-live"><Video size={26} /><b>Belum ada panggilan video</b><span>Jadwal pertemuan yang dibuat untuk konsultasi akan muncul di sini.</span></div>
        ) : (
          <>
            {upcoming.length > 0 && <div className="dash-panel-head"><h3>Akan datang</h3><span className="count">{upcoming.length}</span></div>}
            {upcoming.length > 0 && render(upcoming)}
            {done.length > 0 && <div className="dash-panel-head" style={{ marginTop: 26 }}><h3>Riwayat</h3><span className="count">{done.length}</span></div>}
            {done.length > 0 && render(done)}
          </>
        )}
      </div>
    </>
  );
}

/* ---------- Consultation list ---------- */
function ConsultationList({ base }: { base: string }) {
  const { list, loading, error, reload } = useConsultations();
  const [q, setQ] = useState('');
  const role = useRole(base);
  const isStaff = ['admin','operator','konsultan'].includes(role);
  const filtered = list
    .filter((c) => (isStaff ? !isPelaporan(c) : true))
    .filter((c) => `${c.topic} ${c.reference || ''} ${nameOf(c)}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <div className="dash-section-title">{isStaff ? 'Semua konsultasi' : 'Konsultasi saya'}</div>
      <div className="dash-panel" style={{ paddingBottom: 8 }}>
        <div className="dash-panel-head" style={{ gap: 14 }}>
          <div className="search-box" style={{ minWidth: 0, flex: 1 }}><RefreshCw size={16} /> <span style={{ fontSize: 10, color: '#9a8c83' }}>Cari topik, ref, atau pemohon</span></div>
          <IconButton label="Muat ulang" className="btn ghost2 sm" onClick={reload}><RefreshCw size={14} aria-hidden="true"/></IconButton>
        </div>
        <div className="search-box" style={{ width: '100%', maxWidth: 'none', margin: '0 0 14px' }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari konsultasi…" />
        </div>
        {loading ? (
          <div className="empty-live"><b>Memuat…</b></div>
        ) : error ? (
          <div className="empty-live"><b>Gagal memuat</b><span>{error}</span></div>
        ) : filtered.length === 0 ? (
          <div className="empty-live"><ClipboardList size={26} /><b>Tidak ada konsultasi</b><span>Belum ada data untuk ditampilkan.</span></div>
        ) : (
          <div className="table-wrap-live">
            <table className="table-live">
              <thead><tr><th>Ref</th><th>Topik</th><th>Pemohon</th><th>Tanggal</th><th>Status</th></tr></thead>
              <tbody>
                {filtered.map((c) => (
                  <tr className="row-link" key={c.id} onClick={() => (window.location.href = `${base}/konsultasi/${c.id}`)}>
                    <td><b>{c.reference || '—'}</b></td>
                    <td>{c.topic}</td>
                    <td>{nameOf(c)}</td>
                    <td>{fmtDate(c.created_at)}</td>
                    <td>{statusPill(c.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

/* ---------- Submissions (admin) ---------- */
function Submissions({ base,category='all' }: { base: string;category?:'all'|'reports'|'permits'|'manasik' }) {
  const { list, loading, error, reload } = useConsultations();
  const [q, setQ] = useState('');
  const filtered = list
    .filter((c) => isPelaporan(c))
    .filter(c=>category==='all'||(category==='permits'?/izin/i.test(c.topic):category==='manasik'?/manasik/i.test(c.topic):!/izin|manasik/i.test(c.topic)))
    .filter((c) => `${c.topic} ${c.reference || ''} ${nameOf(c)} ${c.guest_email || ''} ${c.guest_phone || ''}`.toLowerCase().includes(q.toLowerCase()));
  const public_ = filtered.filter((c) => !c.user_id);
  const registered = filtered.filter((c) => c.user_id);
  const render = (rows: Consultation[]) => (
    <div className="table-wrap-live">
      <table className="table-live">
        <thead><tr><th>Ref</th><th>Topik</th><th>Pemohon</th><th>Kontak</th><th>Tanggal</th><th>Status</th></tr></thead>
        <tbody>
          {rows.map((c) => (
            <tr className="row-link" key={c.id} onClick={() => (window.location.href = `${base}/konsultasi/${c.id}`)}>
              <td><b>{c.reference || '—'}</b></td>
              <td>{c.topic}</td>
              <td>{nameOf(c)}</td>
              <td>{c.guest_email || c.guest_phone || '—'}</td>
              <td>{fmtDate(c.created_at)}</td>
              <td>{statusPill(c.status)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <p>Pengaduan dengan form kronologi tersedia di <Link to={`${base}/pengaduan`}>Pengaduan Jemaah</Link>.</p>
      <div className="dash-panel-head"><div className="dash-section-title">{category==='permits'?'Pengajuan perizinan masuk':category==='manasik'?'Laporan manasik masuk':category==='reports'?'Laporan lainnya':'Pengajuan dan laporan terdahulu'}</div><IconButton label="Muat ulang" className="btn ghost2 sm" onClick={reload} disabled={loading}><RefreshCw size={14} aria-hidden="true"/></IconButton></div>
      <div className="dash-panel" style={{ paddingBottom: 8 }}>
        {error && <div className="dash-msg" role="alert">Gagal memuat pengajuan: {error} <button className="btn ghost2 sm" onClick={reload}>Coba lagi</button></div>}
        <div className="search-box" style={{ width: '100%', maxWidth: 'none', marginBottom: 16 }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari referensi, layanan, pemohon, kontak…" />
        </div>
        {loading ? (
          <div className="empty-live"><b>Memuat…</b></div>
        ) : (
          <>
            <div className="dash-panel-head"><h3>{category==='reports'||category==='manasik'?'Laporan publik (tanpa akun)':'Pengajuan publik (tanpa akun)'}</h3><span className="count">{public_.length}</span></div>
            {public_.length === 0 ? <div className="empty-live"><span>{category==='reports'||category==='manasik'?'Belum ada laporan publik.':'Belum ada pengajuan publik.'}</span></div> : render(public_)}
            <div className="dash-panel-head" style={{ marginTop: 26 }}><h3>{category==='reports'||category==='manasik'?'Laporan terdaftar':'Pengajuan terdaftar'}</h3><span className="count">{registered.length}</span></div>
            {registered.length === 0 ? <div className="empty-live"><span>{category==='reports'||category==='manasik'?'Belum ada laporan terdaftar.':'Belum ada pengajuan terdaftar.'}</span></div> : render(registered)}
          </>
        )}
      </div>
    </>
  );
}

function ReportingHub({base}:{base:string}) {
 const {user}=useAuth();const [params,setParams]=useSearchParams();const admin=user?.role==='admin',staff=admin||user?.role==='staff';
 const tabs=[['umrah','Laporan Perjalanan Jemaah'],...(staff?[['kloter','Kepulangan Kloter']]:[]),...(admin?[['manasik','Manasik'],['lainnya','Laporan lainnya']]:[])];
 const selected=tabs.some(([id])=>id===params.get('jenis'))?params.get('jenis')!:'umrah';
 return <><h1>Pelaporan</h1><div className="form-grid" style={{marginBottom:20}}>{tabs.map(([id,label])=><button type="button" key={id} className={`btn ${selected===id?'primary':'light'}`} aria-pressed={selected===id} onClick={()=>setParams({jenis:id})}>{label}</button>)}</div>{selected==='umrah'?<UmrahTravelList base={base}/>:selected==='kloter'?<OperationsDashboard base={base} kind="returns"/>:<Submissions key={selected} base={base} category={selected==='manasik'?'manasik':'reports'}/>}</>;
}
function LicensingHub({base}:{base:string}) {
 const {user}=useAuth();const [params,setParams]=useSearchParams();const other=user?.role==='admin'&&params.get('jenis')==='lainnya';
 return <><h1>Pengajuan Perizinan</h1>{user?.role==='admin'&&<div className="form-grid" style={{marginBottom:20}}><button type="button" className={`btn ${!other?'primary':'light'}`} onClick={()=>setParams({jenis:'ppiu'})}>Izin PPIU</button><button type="button" className={`btn ${other?'primary':'light'}`} onClick={()=>setParams({jenis:'lainnya'})}>KBIHU / Cabang / Pengajuan lainnya</button></div>}{other?<Submissions base={base} category="permits"/>:<OperationsDashboard base={base} kind="ppiu"/>}</>;
}
function ConsultationHub({base}:{base:string}) {
 const {user}=useAuth();const [params,setParams]=useSearchParams();const canSchedule=['admin','operator','konsultan'].includes(user?.role||'');const tabs=[['konsultasi','Konsultasi'],...(canSchedule?[['permintaan','Permintaan Video Call']]:[]),['video','Video Call']];const selected=tabs.some(([id])=>id===params.get('jenis'))?params.get('jenis')!:'konsultasi';
 return <><h1>Konsultasi / Video Call</h1>{!canSchedule&&<p><Link className="btn primary" to="/request-video-call">Minta Video Call</Link></p>}<div className="form-grid" style={{marginBottom:20}}>{tabs.map(([id,label])=><button type="button" key={id} className={`btn ${selected===id?'primary':'light'}`} onClick={()=>setParams({jenis:id})}>{label}</button>)}</div>{selected==='konsultasi'?<ConsultationList base={base}/>:selected==='permintaan'?<SchedulingView base={base}/>:<MeetingList base={base}/>}</>;
}

/* ---------- Consultation detail ---------- */
function ConsultationDetail({ base }: { base: string }) {
  const { id } = useParams();
  const nav = useNavigate();
  const role = useRole(base);
  const isStaff = ['admin','operator','konsultan'].includes(role);
  const [c, setC] = useState<Consultation | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [sched, setSched] = useState(false);
  const [schedAt, setSchedAt] = useState('');
  const [schedLink, setSchedLink] = useState('');
  const [replacementLink, setReplacementLink] = useState('');
  const [schedBusy, setSchedBusy] = useState(false);
  const [schedMsg, setSchedMsg] = useState('');
  const [notes, setNotes] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [busyStatus, setBusyStatus] = useState(false);

  useEffect(() => {
    setLoading(true);
    setStatusMsg('');
    setNotes('');
    Promise.all([
      api<{ consultation: Consultation }>(`/consultations/${id}`),
      api<{ meetings: Meeting[] }>('/meetings'),
    ])
      .then(([d, m]) => { setC(d.consultation); setMeetings(m.meetings || []); })
      .catch((e: Error) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const meeting = meetings.find((m) => m.consultation_id === id);
  const whatsappMeeting=meeting?.scheduled_at?fmtDate(meeting.scheduled_at)+' '+horario(meeting.scheduled_at):null;
  const kanwilReply=c&&c.reference?kanwilWhatsAppUrl(c.guest_phone,kanwilReceiptMessage({
    service:c.topic||'Konsultasi Video Call',reference:c.reference,name:nameOf(c),
    status:['selesai','dibatalkan'].includes(c.status)?statusLabel(c.status):meeting?'Dijadwalkan':statusLabel(c.status),
    schedule:whatsappMeeting,meetingUrl:meeting?.meeting_url||null,
    nextStep:meeting?'Silakan hadir sesuai jadwal yang telah ditetapkan.':'Silakan periksa status tiket secara berkala.'
  })):null;


  function schedule() {
    if (!schedAt) { setSchedMsg('Pilih tanggal dan waktu terlebih dahulu.'); return; }
    const link = googleMeetUrl(schedLink);
    if (!link) { setSchedMsg('Masukkan link Google Meet yang valid.'); return; }
    setSchedBusy(true); setSchedMsg('');
    api<{ meeting: Meeting }>('/meetings', {
      method: 'POST',
      body: { consultation_id: id, scheduled_at: new Date(schedAt).toISOString(), meeting_url: link },
    })
      .then((d) => { setMeetings((x) => [...x.filter((m) => m.id !== d.meeting.id), d.meeting]); setSched(false); setSchedMsg('Jadwal tersimpan. Gunakan tombol Kirim WhatsApp ke pemohon pada detail ini.'); })
      .catch((e: Error) => setSchedMsg(e.message))
      .finally(() => setSchedBusy(false));
  }

  function replaceLink() {
    if (!meeting) return;
    const link = googleMeetUrl(replacementLink);
    if (!link) { setSchedMsg('Masukkan link Google Meet yang valid.'); return; }
    setSchedBusy(true); setSchedMsg('');
    api<{ meeting: Meeting }>(`/meetings/${meeting.id}/link`, { method: 'PATCH', body: { meeting_url: link } })
      .then((d) => { setMeetings((all) => all.map((m) => m.id === d.meeting.id ? d.meeting : m)); setReplacementLink(''); setSchedMsg('Link Google Meet berhasil disimpan.'); })
      .catch((e: Error) => setSchedMsg(e.message))
      .finally(() => setSchedBusy(false));
  }

  function setStatus(status: string, notesText?: string) {
    setBusyStatus(true);
    setStatusMsg('');
    api(`/consultations/${id}/status`, { method: 'PATCH', body: { status, completion_notes: notesText || undefined } })
      .then(() => {
        setC((cur) => (cur ? { ...cur, status, completion_notes: notesText || cur.completion_notes, completed_at: status === 'selesai' ? new Date().toISOString() : cur.completed_at } : cur));
        setStatusMsg(status === 'selesai' ? 'Konsultasi ditandai selesai. Catatan penyelesaian disimpan.' : status === 'dibatalkan' ? 'Konsultasi berhasil dibatalkan.' : 'Status konsultasi diperbarui.');
      })
      .catch((e: Error) => setStatusMsg('Gagal memperbarui status: ' + e.message))
      .finally(() => setBusyStatus(false));
  }
  function startCall() {
    if (c?.status !== 'berlangsung') setStatus('berlangsung');
    if (meeting?.meeting_url) nav(`${base}/meeting/${meeting.id}`);
  }

  if (loading) return <div className="empty-live"><b>Memuat…</b></div>;
  if (err || !c) return <div className="empty-live"><b>Gagal memuat</b><span>{err}</span></div>;
  const pel = isPelaporan(c);

  return (
    <>
      <Link to={`${base}/layanan-konsultasi?jenis=konsultasi`} className="btn ghost sm" style={{ marginBottom: 14 }}>← Kembali</Link>
      {schedMsg && (
        <div style={{ background: schedMsg.includes('berhasil') ? 'var(--green-soft)' : 'var(--red-soft)', color: schedMsg.includes('berhasil') ? 'var(--green)' : 'var(--red)', borderRadius: 9, padding: '10px 14px', fontSize: 11, fontWeight: 700, marginBottom: 14 }}>
          {schedMsg}
        </div>
      )}
      <div className="dash-grid cols-2" style={{ marginBottom: 16 }}>
        <div className="dash-panel">
          <div className="dash-panel-head"><h3>{c.topic}</h3><span className="count">{c.reference || '—'}</span></div>
          <div className="detail-info">
            <div><div className="field-lbl">Pemohon</div><div className="field-val">{nameOf(c)}</div></div>
            <div><div className="field-lbl">Status</div><div>{statusPill(c.status)}</div></div>
            <div><div className="field-lbl">Diajukan</div><div className="field-val">{fmtDate(c.created_at)}</div></div>
            <div><div className="field-lbl">Tanggal pilihan</div><div className="field-val">{c.preferred_date ? fmtDate(c.preferred_date) : '—'}{c.preferred_time ? ` · ${c.preferred_time}` : ''}</div></div>
          </div>
          <div style={{ marginTop: 16 }}>
            <div className="field-lbl">Deskripsi</div>
            <p style={{ fontSize: 12, lineHeight: 1.6, color: '#5f534b', margin: '6px 0 0' }}>{c.description}</p>
          </div>
          {(c.guest_email || c.guest_phone) && (
            <div style={{ marginTop: 16, background: '#faf6f0', border: '1px solid var(--line)', borderRadius: 10, padding: 12, fontSize: 11, color: '#5f534b' }}>
              <b>Kontak pengajuan publik:</b> {c.guest_email || ''}{c.guest_phone ? ` · ${c.guest_phone}` : ''}
            </div>
          )}{isStaff&&<div className="kanwil-whatsapp-reply">{kanwilReply?<><a className="btn light" href={kanwilReply} target="_blank" rel="noopener noreferrer">Kirim WhatsApp ke pemohon</a><small>Buka WhatsApp Web yang sudah login sebagai Kanwil, periksa template dan tekan Kirim. Pesan tidak terkirim otomatis.</small></>:<small>Nomor WhatsApp pemohon belum tersedia/valid. Petugas tetap dapat menghubungi melalui kontak yang tersedia.</small>}</div>}
        </div>

        <div className="dash-panel">
          <div className="dash-panel-head"><h3>{pel ? 'Proses layanan' : 'Pertemuan daring'}</h3></div>
          {pel ? (
            <div className="empty-live" style={{ padding: '22px 10px', textAlign: 'left', alignItems: 'flex-start' }}>
              <FileText size={22} />
              <b>Jenis pelaporan</b>
              <span>Pengajuan ini ditindaklanjuti sebagai dokumen/laporan. Tidak ada pertemuan video yang dijadwalkan.</span>
            </div>
          ) : meeting ? (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="detail-info">
                <div><div className="field-lbl">Jadwal</div><div className="field-val">{fmtDate(meeting.scheduled_at)} {horario(meeting.scheduled_at)} WIB</div></div>
                <div><div className="field-lbl">Ruang</div><div className="field-val">{googleMeetUrl(meeting.meeting_url) ? 'Google Meet' : 'Jitsi (jadwal lama)'}</div></div>
              </div>
              {isStaff && <div style={{ background: '#faf6f0', border: '1px solid var(--line)', borderRadius: 10, padding: 12, fontSize: 10, color: '#8a7e76', wordBreak: 'break-all' }}>{meeting.meeting_url}</div>}
              {!['selesai', 'dibatalkan'].includes(c.status) && (isStaff ?
                <button className="btn gold full" onClick={startCall}><Video size={16} /> Bergabung ke ruang video</button> :
                (googleMeetUrl(meeting.meeting_url) || legacyJitsiUrl(meeting.meeting_url)) &&
                <a className="btn gold join-call" href={(googleMeetUrl(meeting.meeting_url) || legacyJitsiUrl(meeting.meeting_url))!}><Video size={22} /> Masuk Video Call</a>
              )}
              {isStaff && !['selesai', 'dibatalkan'].includes(c.status) && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <a href="https://meet.google.com/" target="_blank" rel="noopener noreferrer" style={{ fontSize: 11 }}>Buat link Google Meet baru ↗</a>
                  <input type="url" aria-label="Link Google Meet pengganti" placeholder="https://meet.google.com/xxx-xxxx-xxx" value={replacementLink} onChange={(e) => setReplacementLink(e.target.value)} />
                  <button className="btn ghost2 sm" disabled={schedBusy} onClick={replaceLink}>{schedBusy ? 'Menyimpan…' : 'Ganti link meeting'}</button>
                </div>
              )}
            </div>
          ) : isStaff ? (
            <div style={{ display: 'grid', gap: 12 }}>
              <p style={{ fontSize: 11, color: '#8a7e76', margin: 0 }}>Belum ada jadwal. Buat jadwal dan ruang video konsultasi untuk pemohon ini.</p>
              {sched ? (
                <>
                  <label className="form-label">Tanggal &amp; waktu pertemuan (WIB)
                    <input type="datetime-local" value={schedAt} onChange={(e) => setSchedAt(e.target.value)} />
                  </label>
                  <a href="https://meet.google.com/" target="_blank" rel="noopener noreferrer" style={{ fontSize: 11 }}>Buka Google Meet → Rapat baru → Buat rapat untuk nanti ↗</a>
                  <label className="form-label">Link Google Meet
                    <input type="url" placeholder="https://meet.google.com/xxx-xxxx-xxx" value={schedLink} onChange={(e) => setSchedLink(e.target.value)} />
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn gold" disabled={schedBusy} onClick={schedule}>{schedBusy ? 'Membuat…' : 'Konfirmasi jadwal'} <CalendarPlus size={16} /></button>
                    <button className="btn ghost2" onClick={() => setSched(false)}>Batal</button>
                  </div>
                </>
              ) : (
                <button className="btn primary" onClick={() => setSched(true)}><CalendarPlus size={16} /> Atur jadwal &amp; ruang video</button>
              )}
            </div>
          ) : (
            <div className="empty-live"><span>Menunggu petugas menjadwalkan pertemuan Anda.</span></div>
          )}

          {isStaff && (
            <div style={{ marginTop: 16, borderTop: '1px solid var(--line)', paddingTop: 14, display: 'grid', gap: 8 }}>
              {statusMsg && <div className={'dash-msg ' + (statusMsg.startsWith('Gagal') ? 'err' : 'ok')}>{statusMsg}</div>}
              {c.status === 'selesai' ? (
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--green)', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <CheckCircle2 size={16} /> Konsultasi telah ditandai selesai dan tidak dapat diubah lagi.
                </div>
              ) : c.status === 'dibatalkan' ? (
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--red)', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <X size={16} /> Konsultasi ini telah dibatalkan.
                </div>
              ) : (
                <>
                  <label className="form-label" style={{ marginTop: 4 }}>Catatan penyelesaian / hasil
                    <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Tulis ringkasan hasil atau alasan pembatalan (opsional)" />
                  </label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="btn ghost2 sm" disabled={busyStatus} onClick={() => setStatus('selesai', notes)}><CheckCircle2 size={15} /> Tandai selesai</button>
                    <button className="btn ghost2 sm" disabled={busyStatus} style={{ color: 'var(--red)' }} onClick={() => setStatus('dibatalkan', notes)}><X size={15} /> Batalkan konsultasi</button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------- Meeting view ---------- */
function MeetingView({ base }: { base: string }) {
  const { id } = useParams();
  const [room, setRoom] = useState<string | null>(null);
  const [info, setInfo] = useState<string>('');
  const [closed, setClosed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    api<{ meeting: Meeting }>(`/meetings/${id}`)
      .then((d) => {
        const link = googleMeetUrl(d.meeting.meeting_url) || legacyJitsiUrl(d.meeting.meeting_url);
        const isClosed = ['selesai', 'dibatalkan'].includes(d.meeting.consultations?.status || '');
        if (base === '/dashboard' && link && !isClosed) {
          window.location.replace(link);
          return;
        }
        setRoom(link);
        setClosed(isClosed);
        setInfo(`${fmtDate(d.meeting.scheduled_at)} ${horario(d.meeting.scheduled_at)} WIB`);
      })
      .catch(() => setInfo('Tidak dapat memuat pertemuan.'));
  }, [id, base]);

  const meet = googleMeetUrl(room);

  return (
    <div className="meeting-view">
      <div className="meeting-view-side">
        <div>
          <b>Ruang Konsultasi Daring</b>
          <small>{info}</small>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Link className="btn ghost2 sm" to={`${base}/layanan-konsultasi?jenis=video`}>← Kembali</Link>
        </div>
      </div>
      {room && !meet && ['/admin','/operator','/konsultan'].includes(base) && (
        <div className="dash-msg" role="status" style={{ marginTop: 12 }}>
          <b>Petugas memulai ruang sebagai moderator.</b> Jitsi meminta orang pertama masuk dengan akun Google, GitHub, atau Facebook. Akun admin Kemenhaj tidak otomatis menjadi moderator Jitsi.{' '}
          <a href={room} target="_blank" rel="noopener noreferrer">Buka ruang Jitsi untuk masuk</a>, lalu peserta dapat bergabung.
        </div>
      )}
      <div style={{ marginTop: 12 }}>
        {closed ? (
          <div className="empty-live"><b>Pertemuan telah ditutup</b><span>Hubungi petugas bila perlu menjadwalkan konsultasi baru.</span></div>
        ) : meet ? (
          <div className="dash-panel" style={{ marginTop: 12, display: 'grid', gap: 12 }}>
            <b>Gabung melalui Google Meet</b>
            <span>Ruang video terbuka di tab baru. Masuk dengan akun Google petugas yang membuat link agar dapat mengelola peserta.</span>
            <a className="btn gold" href={meet} target="_blank" rel="noopener noreferrer"><Video size={16} /> Buka Google Meet ↗</a>
          </div>
        ) : room && !open ? (
          <button className="btn gold" style={{ marginBottom: 12 }} onClick={() => setOpen(true)}><Phone size={16} /> Saya siap, buka ruang video</button>
        ) : open ? (
          <div className="meeting-frame-wrap">
            <iframe
              src={`${room}#userInfo.displayName=${encodeURIComponent(getUser()?.name || 'Peserta')}`}
              allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write; speaker"
              title="Ruang konsultasi video"
            />
          </div>
        ) : (
          <div className="empty-live"><Video size={30} /><b>Belum siap bergabung</b><span>Klik tombol untuk membuka ruang video.</span></div>
        )}
        {!room && info && <div className="empty-live"><b>Pertemuan belum tersedia</b><span>{info}</span></div>}
      </div>
    </div>
  );
}

/* ---------- Router ---------- */
export function LiveDashboard({base}:{base:string}){
 const role=useRole(base);const {user,isAuth,accessLoading,accessError,refreshAccess,scopeKey}=useAuth();
 if(!user||!isAuth)return <Navigate to="/masuk?sesi=berakhir" replace/>;
 if(accessLoading)return <main className="section"><p role="status">Memeriksa hak akses…</p></main>;
 if(accessError)return <main className="section managed-form"><h1>Akses belum tersedia</h1><p role="alert">{accessError}</p><button className="btn primary" onClick={()=>void refreshAccess()}>Coba kembali</button><Link to="/masuk">Kembali ke halaman masuk</Link></main>;
 if(user.role!==role)return <Navigate to={dashboardFor(user.role)} replace/>;
 const gate=(module:string,element:React.ReactNode)=><ModuleGate module={module}>{element}</ModuleGate>;
 const consultationGate=(element:React.ReactNode)=>consultationRoles.includes(role)?gate('consultations',element):<Navigate to={base} replace/>;
 return <DashboardShell key={`${user.id}:${user.role}:${user.company_id}:${user.access_version}:${scopeKey}`} base={base}><Routes>
  <Route path="" element={gate('overview',<RoleDashboard base={base}/>)}/>
  <Route path="notifikasi" element={<NotificationsPage base={base}/>}/><Route path="profil" element={<ProfilePage/>}/><Route path="kata-sandi" element={<Navigate to={`${base}/profil`} replace/>}/>
  <Route path="tiket-perjalanan" element={gate('journeys',<UmrahTravelList key="active-journeys" base={base}/>)}/>
  <Route path="riwayat-perjalanan" element={gate('journeys',<UmrahTravelList key="journey-history" base={base} history/>)}/>
  <Route path="riwayat-perjalanan/:id" element={gate('journeys',<UmrahTravelForm key="journey-history-detail" base={base} historyOnly/>)}/>
  <Route path="laporan-umrah" element={<Navigate to={`${base}/tiket-perjalanan`} replace/>}/>
  <Route path="laporan-umrah/baru" element={gate('journeys',<UmrahTravelForm key="new" base={base}/>)}/>
  <Route path="laporan-umrah/:id" element={gate('journeys',<UmrahTravelForm key="edit" base={base}/>)}/>
  <Route path="pengajuan" element={<Navigate to={`${base}/perizinan`} replace/>}/><Route path="pelaporan" element={<Navigate to={`${base}/tiket-perjalanan`} replace/>}/>
  <Route path="pengajuan-akun-travel" element={gate('licenses',['admin','operator'].includes(role)?<TravelRequestAdmin base={base}/>:<Navigate to={base} replace/>)}/><Route path="klaim-pihk" element={['admin','operator','travel'].includes(role)?gate('licenses',<PihkClaimPage/>):<Navigate to={base} replace/>}/><Route path="perizinan" element={role==='travel'?<Navigate to={base} replace/>:gate('licenses',<LicensingPage view="form"/>)} /><Route path="status-perizinan" element={role==='travel'?<Navigate to={base} replace/>:gate('licenses',<LicensingPage view="status"/>)} /><Route path="izin-ppiu" element={<Navigate to={`${base}/perizinan`} replace/>}/>
  <Route path="manasik" element={gate('manasik',<ManasikPage/>)}/><Route path="jemaah" element={gate('manifests',<PilgrimDataPage/>)}/>
  <Route path="penugasan" element={gate('hajj_staff',role==='operator'?<RoleHome/>:<HajjStaffPage/>)}/><Route path="kondisi-jemaah" element={gate('hajj_staff',<HajjLiveOperations/>)}/>
  <Route path="data-travel" element={role==='admin'?gate('accounts',<TravelDirectoryAdmin/>):<RoleHome/>}/>
  <Route path="akun" element={role==='admin'?gate('accounts',<AccountsPage/>):<RoleHome/>}/>
  <Route path="pengaturan" element={role==='admin'?gate('settings',<AccessSettings/>):<RoleHome/>}/>
  <Route path="laporan-kloter" element={gate('regular',<OperationsDashboard base={base} kind="returns"/>)}/><Route path="laporan-kloter/:id" element={gate('regular',<ReturnReportEditor base={base}/>)}/>
  <Route path="pengaduan" element={gate('complaints',<ComplaintList base={base}/>)}/><Route path="pengaduan/:id" element={gate('complaints',<ComplaintDetail base={base}/>)}/>
  <Route path="materi" element={gate('materials',<KnowledgeAdmin/>)}/><Route path="chat" element={gate('chat',<ChatAdmin/>)}/>
  <Route path="pengawasan" element={gate('supervision',<SupervisionList base={base}/>)}/><Route path="pengawasan/baru" element={gate('supervision',<SupervisionForm base={base}/>)}/><Route path="pengawasan/:id" element={gate('supervision',<SupervisionForm base={base}/>)}/>
  <Route path="layanan-konsultasi" element={consultationGate(<ConsultationHub base={base}/>)}/><Route path="konsultasi" element={consultationGate(<ConsultationList base={base}/>)}/><Route path="konsultasi/:id" element={consultationGate(<ConsultationDetail base={base}/>)}/><Route path="penjadwalan" element={consultationGate(<SchedulingView base={base}/>)}/><Route path="meeting/:id" element={consultationGate(<MeetingView base={base}/>)}/><Route path="video" element={consultationGate(<MeetingList base={base}/>)}/>
  <Route path="*" element={<Navigate to={base} replace/>}/>
 </Routes></DashboardShell>;
}

function AuthGuard() {
  const navigate = useNavigate();
  return (
    <div className="auth-guard">
      <div className="auth-guard-card">
        <div className="auth-guard-icon"><LockIcon /></div>
        <h1>Akses area petugas</h1>
        <p>Silakan masuk dengan akun petugas untuk mengakses dashboard operasional.</p>
        <button className="btn primary full" onClick={() => navigate('/masuk')}>Masuk</button>
      </div>
    </div>
  );
}
function LockIcon() { return <MessageSquare size={26} />; }


