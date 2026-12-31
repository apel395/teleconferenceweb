import TravelAccountRequest from './pages/TravelAccountRequest';
import {normalizeTravelReference,travelTrackingPath,travelTrackingRoute} from './lib/travelTracking';
import {HelpPage,PilgrimLookupPage} from './pages/ServiceHelpPages';
import { useEffect, useLayoutEffect, useMemo, useState, useRef,Suspense } from 'react';
import {
  AlertTriangle, ArrowRight, BarChart3, BookOpenText, Building2, CalendarDays,
  CheckCircle2, ChevronDown, ClipboardCheck, ClipboardList, FileCheck2,
  FilePlus2, FileText, GraduationCap, Headphones, Home, Landmark, LayoutGrid, ListChecks,
  LogIn, Mail, MapPin, MapPinned, Megaphone, Menu, MessageCircleQuestion, MoonStar, Plane,
  Search, Users, X, Phone, Globe, Video
} from 'lucide-react';
import { BrowserRouter, Link, Navigate, Route, Routes, useParams, useSearchParams, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { api } from './lib/api';
import { formContinuation, registrationForForm, loginForForm } from './lib/formDraft';
import VideoRequestPage from './pages/VideoRequestPage';
import { UmrahTravelForm } from './pages/UmrahTravelPages';
import {ContactAdminPage} from './pages/AccessSettings';
import PublicConsultationForm from './pages/PublicConsultationForm';
import { PpiuForm, PpiuTrack, ReturnReportEditor } from './pages/OperationsPages';
import ComplaintForm from './pages/ComplaintPages';
import {DirectoryPage,KnowledgePage,dashboardFor} from './pages/PortalPages';
import {DashboardEntry as LiveDashboard,preloadDashboard} from './components/DashboardEntry'; 
import { googleMeetUrl, legacyJitsiUrl } from './lib/meeting';
import { KanwilNewsCarousel } from './components/KanwilNewsCarousel';
import './dashboard.css';

type Category = 'Pelaporan' | 'Perizinan & Travel' | 'Edukasi' | 'Konsultasi' | 'Informasi';
type Service = {
  slug: string;
  title: string;
  category: Category;
  description: string;
  audience: string;
  icon: typeof FileText;
  status?: 'public' | 'internal';
};

const services: Service[] = [
  {slug:'pengajuan-akun-travel',title:'Pengajuan Akun Admin Travel',category:'Perizinan & Travel',description:'Ajukan akun PPIU untuk pemeriksaan izin terbit atau persyaratan izin dan visitasi.',audience:'Travel PPIU',icon:FilePlus2,status:'public'},
  { slug:'pelaporan-travel-umrah', title:'Tiket Perjalanan Jemaah', category:'Pelaporan', description:'Pelaporan kegiatan operasional PPIU, keberangkatan, kepulangan, dan informasi layanan jemaah umrah.', audience:'PPIU / Travel Umrah', icon:Plane },
  { slug:'permasalahan-umrah-haji-khusus', title:'Pengaduan Jemaah', status:'public', category:'Pelaporan', description:'Kanal resmi untuk mencatat permasalahan penyelenggaraan, dokumen pendukung, dan tindak lanjut petugas.', audience:'Masyarakat / Penyelenggara', icon:AlertTriangle },
  { slug:'pemulangan-haji-reguler', title:'Pemulangan Jemaah Haji Reguler', category:'Pelaporan', description:'Monitoring kepulangan jemaah reguler berdasarkan kloter, jadwal, debarkasi, serta kabupaten/kota.', audience:'Petugas Haji', icon:ClipboardCheck },
  { slug:'manasik-kabupaten-kota', title:'Pelaporan Manasik Kabupaten/Kota', category:'Pelaporan', description:'Rekap pelaksanaan bimbingan manasik dari kabupaten/kota termasuk lokasi, jadwal, peserta, dan dokumentasi.', audience:'Kankemenag Kab/Kota', icon:GraduationCap },
  { slug:'perizinan-ppiu', title:'Pengajuan Perizinan PPIU', category:'Perizinan & Travel', description:'Pengajuan awal administrasi PPIU ke petugas Riau. Penerbitan izin mengikuti sistem nasional.', audience:'Penyelenggara', icon:FilePlus2 },
  { slug:'perizinan-kbihu', title:'Pengajuan Perizinan KBIHU', category:'Perizinan & Travel', description:'Pengajuan data dan dokumen KBIHU sebagai dasar konsultasi dan pemeriksaan administrasi di kantor.', audience:'KBIHU', icon:Landmark },
  { slug:'izin-cabang-ppiu', title:'Pelaporan Izin Cabang PPIU', category:'Perizinan & Travel', description:'Registrasi dan pelaporan kantor cabang PPIU di Provinsi Riau beserta dokumen pendukung.', audience:'PPIU', icon:Building2 },
  { slug:'direktori-travel-umrah', title:'Direktori Travel Umrah', category:'Perizinan & Travel', description:'Panduan memeriksa izin PPIU dan menyampaikan laporan jika ada travel yang bermasalah.', audience:'Masyarakat', icon:ListChecks, status:'public' },
  { slug:'tanya-jawab-fikih-haji', title:'Tanya Jawab Fikih Haji', category:'Edukasi', description:'Pusat pertanyaan dan jawaban fikih haji dan umrah yang disusun untuk kebutuhan praktis jemaah.', audience:'Masyarakat / Jemaah', icon:MessageCircleQuestion, status:'public' },
  { slug:'tutorial-manasik', title:'Tutorial Manasik', category:'Edukasi', description:'Panduan tahapan manasik haji dan umrah dalam format yang mudah dipelajari sebelum keberangkatan.', audience:'Jemaah', icon:GraduationCap, status:'public' },
  { slug:'bacaan-doa', title:'Bacaan Doa', category:'Edukasi', description:'Kumpulan bacaan doa perjalanan, ibadah haji, umrah, dan rangkaian manasik.', audience:'Jemaah', icon:MoonStar, status:'public' },
  {slug:'cek-data-jemaah',title:'Cek Data Jemaah',category:'Informasi',description:'Lihat kloter, tanggal dan jam keberangkatan menggunakan nomor porsi.',audience:'Jemaah',icon:Users,status:'public'},
  {slug:'bantuan',title:'Bantuan Penggunaan Layanan',category:'Informasi',description:'Petunjuk memakai layanan, FAQ, dan kontak petugas.',audience:'Masyarakat / Jemaah',icon:BookOpenText,status:'public'},
  {slug:'video-call',title:'Minta Video Call',category:'Konsultasi',description:'Ajukan konsultasi haji atau umrah dengan petugas tanpa membuat akun. Lihat jadwal dan masuk melalui Google Meet.',audience:'Jemaah / Masyarakat',icon:Video,status:'public'},
];

const globalCategories: {name:Category; desc:string; icon:typeof FileText}[] = [
  {name:'Pelaporan', desc:'Pelaporan operasional haji dan umrah dalam format yang seragam dan mudah ditelusuri.', icon:ClipboardList},
  {name:'Perizinan & Travel', desc:'Pengajuan dokumen, pelaporan cabang, dan informasi penyelenggara perjalanan ibadah.', icon:Landmark},
  {name:'Edukasi', desc:'Fikih, manasik, dan doa sebagai pusat pengetahuan resmi bagi jemaah.', icon:BookOpenText},
  {name:'Informasi',desc:'Cek data jemaah dan panduan menggunakan layanan.',icon:Users},
  {name:'Konsultasi',desc:'Minta video call untuk berbicara langsung dengan petugas mengenai haji dan umrah.',icon:Video},
];

const ORG_NAME='Kementerian Haji dan Umrah RI';
const ORG_OFFICE='Kantor Wilayah Kementerian Haji dan Umrah Provinsi Riau';
const ORG_ADDRESS='Jl. Jenderal Sudirman No. 321';
const ORG_PHONE='(0761) 123456';
const ORG_WEB='https://riau.haji.go.id';
const ORG_EMAIL='kanwil.riau@kemenhaj.go.id';

function serviceRoles(slug:string){return slug==='pemulangan-haji-reguler'?['admin','operator']:slug==='manasik-kabupaten-kota'?['admin','operator','kabkota','kbihu']:slug==='perizinan-kbihu'?['admin','operator','kbihu']:['admin','operator','travel']}
function useVisibleServices(){return services.filter(s=>s.status==='public')}
function ServiceAccess({children,slug:fixed}:{children:React.ReactNode;slug?:string}){const {slug:routeSlug}=useParams();const slug=fixed||routeSlug||'';const {user,isAuth}=useAuth();if(slug==='permasalahan-umrah-haji-khusus')return <>{children}</>;if(!services.some(s=>s.slug===slug))return <Navigate to="/layanan" replace/>;if(!isAuth||!user)return <Navigate to="/masuk" replace/>;if(!serviceRoles(slug).includes(user.role))return <Navigate to={dashboardFor(user.role)} replace/>;const path=slug==='pelaporan-travel-umrah'?'tiket-perjalanan':slug==='pemulangan-haji-reguler'?'laporan-kloter':slug==='manasik-kabupaten-kota'?'manasik':'perizinan';return <Navigate to={`${dashboardFor(user.role)}/${path}`} replace/>}

function Brand({light}:{light?:boolean}){
  return <Link to="/" className={'brand'+(light?' light':'')} aria-label={ORG_OFFICE}><img className="brand-logo" src="/logo-kemenhaj.png" alt="Logo Kemenhaj Riau"/><span className="brand-copy"><b>{light?'KEMENHAJ Riau':'Kementerian Haji dan Umrah'}</b><small>{light?ORG_OFFICE:'Kantor Wilayah Provinsi Riau'}</small></span></Link>;
}

function Header(){
  const [open,setOpen]=useState(false);
  const {isAuth,user}=useAuth();
  const {pathname}=useLocation();
  const home=dashboardFor(user?.role);
  const close=()=>setOpen(false);
  if(pathname==='/'){
    return <header className="site-header home-header"><div className="header-inner"><Brand/><nav className={open?'main-nav open':'main-nav'}><Link className="nav-current" to="/" onClick={close}>Beranda</Link><Link to="/layanan" onClick={close}>Layanan</Link><details className="nav-dropdown"><summary>Informasi <ChevronDown size={14} aria-hidden="true"/></summary><div className="nav-dropdown-menu"><Link to="/layanan/cek-data-jemaah" onClick={close}>Cek Data Jemaah</Link><Link to="/direktori-travel" onClick={close}>Direktori Travel</Link><Link to="/layanan/tutorial-manasik" onClick={close}>Tutorial Manasik</Link><Link to="/layanan/tanya-jawab-fikih-haji" onClick={close}>Tanya Jawab Fikih Haji</Link><Link to="/bantuan" onClick={close}>Panduan Layanan</Link></div></details><details className="nav-dropdown"><summary>Profil <ChevronDown size={14} aria-hidden="true"/></summary><div className="nav-dropdown-menu"><Link to="/tentang" onClick={close}>Tentang Kanwil</Link><Link to="/hubungi-admin" onClick={close}>Hubungi Admin</Link><Link to={isAuth?home:'/masuk'} onClick={close}>{isAuth?'Dashboard':'Masuk'}</Link></div></details><Link className="mobile-nav-account" to={isAuth?home:'/masuk'} onClick={close}>{isAuth?'Dashboard':'Masuk'}</Link><Link className="mobile-nav-account" to="/hubungi-admin" onClick={close}>Hubungi Admin</Link><Link className="mobile-nav-account" to="/tentang" onClick={close}>Tentang</Link></nav><div className="header-actions"><Link to="/layanan" className="header-search" aria-label="Cari layanan" title="Cari layanan"><Search size={19} aria-hidden="true"/></Link></div><button className="mobile-menu" onClick={()=>setOpen(!open)} aria-label={open?'Tutup menu':'Buka menu'} aria-expanded={open}>{open?<X/>:<Menu/>}</button></div></header>;
  }
  return <header className="site-header"><div className="header-inner"><Brand/><nav className={open?'main-nav open':'main-nav'}><Link to="/" onClick={()=>setOpen(false)}>Beranda</Link><Link to="/layanan" onClick={()=>setOpen(false)}>Layanan</Link><Link to="/bantuan" onClick={()=>setOpen(false)}>Bantuan</Link><Link className="mobile-nav-account" to={isAuth?home:'/masuk'} onClick={()=>setOpen(false)}>{isAuth?'Dashboard':'Masuk'}</Link><Link className="mobile-nav-account" to="/hubungi-admin" onClick={()=>setOpen(false)}>Hubungi Admin</Link><Link to="/tentang" onClick={()=>setOpen(false)}>Tentang</Link></nav><div className="header-actions"> <Link to={isAuth?home:'/masuk'} className="btn ghost header-login"><LogIn size={16}/> {isAuth?'Dashboard':'Masuk'}</Link><Link to="/hubungi-admin" className="btn gold header-register" aria-label="Hubungi Admin" title="Hubungi Admin"><MessageCircleQuestion size={16} aria-hidden="true"/><span className="header-action-label">Hubungi Admin</span></Link></div><button className="mobile-menu" onClick={()=>setOpen(!open)} aria-label={open?'Tutup menu':'Buka menu'} aria-expanded={open}>{open?<X/>:<Menu/>}</button></div></header>;
}

const socialLinks=[
  {label:'Instagram Kemenhaj Riau',href:'https://www.instagram.com/kemenhajriau',icon:'instagram'},
  {label:'YouTube Kemenhaj Riau',href:'https://www.youtube.com/@kemenhajriau',icon:'youtube'},
  {label:'TikTok Kemenhaj Riau',href:'https://www.tiktok.com/@kemenhajriau',icon:'tiktok'},
  {label:'Facebook Kemenhaj Riau',href:'https://www.facebook.com/kemenhajriau',icon:'facebook'},
];
function SocialIcon({name}:{name:string}){
  if(name==='instagram')return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>;
  if(name==='youtube')return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/></svg>;
  if(name==='tiktok')return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4c.5 2.2 2 3.4 4 3.6v3c-1.6 0-2.9-.4-4-1.2v5.1a5.5 5.5 0 1 1-4.8-5.4v3.1a2.5 2.5 0 1 0 1.8 2.4V4z" fill="currentColor" stroke="none"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3c-2.2 0-4 1.8-4 4v2H7v4h3v6h4v-6h3l1-4h-4V8c0-.6.4-1 1-1z" fill="currentColor" stroke="none"/></svg>;
}
function Footer(){return <footer className="site-footer home-footer"><div className="footer-main"><div className="footer-top"><Brand/><div className="footer-social-wrap"><span className="footer-divider" aria-hidden="true"/><div className="footer-social" aria-label="Media sosial Kemenhaj Riau">{socialLinks.map(item=><a key={item.label} href={item.href} target="_blank" rel="noreferrer" aria-label={item.label} title={item.label}><SocialIcon name={item.icon}/></a>)}</div><span className="footer-handle">@kemenhajriau</span></div></div><div className="footer-contact-row"><div className="footer-contact-item"><MapPin size={17} aria-hidden="true"/><span>{ORG_ADDRESS}, Pekanbaru, Provinsi Riau</span></div><div className="footer-contact-item"><Phone size={17} aria-hidden="true"/><a href={'tel:'+ORG_PHONE.replace(/[^\d+]/g,'')}>{ORG_PHONE}</a></div><div className="footer-contact-item"><Mail size={17} aria-hidden="true"/><a href={'mailto:'+ORG_EMAIL}>{ORG_EMAIL}</a></div></div><div className="footer-bottom"><span>© 2026 {ORG_OFFICE}</span><span>Portal Layanan Satu Pintu · {ORG_WEB}</span></div></div></footer>}

function Layout({children,footer=false}:{children:React.ReactNode;footer?:boolean}){ return <><Header/><main className={footer?undefined:'public-main'}>{children}</main>{footer&&<Footer/>}</> }
function ScrollToTop(){
  const {pathname,search}=useLocation();
  useLayoutEffect(()=>{
    const root=document.documentElement,body=document.body;
    const previous=[root.style.scrollBehavior,body.style.scrollBehavior];
    root.style.scrollBehavior='auto';body.style.scrollBehavior='auto';
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    window.scrollTo({top:0,left:0,behavior:'instant'});
    const frame=requestAnimationFrame(()=>{window.scrollTo({top:0,left:0,behavior:'instant'});root.style.scrollBehavior=previous[0];body.style.scrollBehavior=previous[1];});
    return ()=>{cancelAnimationFrame(frame);root.style.scrollBehavior=previous[0];body.style.scrollBehavior=previous[1];};
  },[pathname,search]);
  return null;
}

const homeServices = [
  {title:'Informasi Haji',path:'/layanan?category=Informasi',image:'/beranda-icons/informasi-haji.webp',description:'Informasi penyelenggaraan ibadah haji, kuota, biaya, dan jadwal terbaru.'},
  {title:'Informasi Umrah',path:'/direktori-travel',image:'/beranda-icons/informasi-umrah.webp',description:'Informasi perizinan PPIU, daftar travel berizin, dan ketentuan penyelenggaraan umrah.'},
  {title:'Pendaftaran & Pelunasan Haji',path:'/layanan/cek-data-jemaah',image:'/beranda-icons/pendaftaran-pelunasan.webp',description:'Panduan pendaftaran, cek status, dan informasi pelunasan BiPIH.'},
  {title:'Perizinan PPIU/PIHK',path:'/pengajuan-akun-travel',image:'/beranda-icons/perizinan-ppiu.webp',description:'Layanan informasi dan verifikasi izin PPIU dan PIHK.'},
  {title:'Manasik & Pembinaan',path:'/layanan/tutorial-manasik',image:'/beranda-icons/manasik-pembinaan.webp',description:'Informasi kegiatan manasik, pembinaan, dan sosialisasi haji dan umrah.'},
  {title:'Data & Rekapitulasi',path:'/layanan/cek-data-jemaah',image:'/beranda-icons/data-rekapitulasi.webp',description:'Data kuota, jumlah jemaah, dan rekapitulasi penyelenggaraan haji dan umrah di Riau.'},
  {title:'Layanan Konsultasi',path:'/request-video-call',image:'/beranda-icons/layanan-konsultasi.webp',description:'Konsultasi dan tanya jawab seputar layanan haji dan umrah.'},
  {title:'Pengaduan Jemaah',path:'/layanan/permasalahan-umrah-haji-khusus',image:'/beranda-icons/pengaduan-jemaah.webp',description:'Sampaikan keluhan, aduan, atau laporan terkait penyelenggaraan haji dan umrah.'},
];

function HomePage(){
  return <Layout footer>
    <section className="portal-hero" aria-labelledby="portal-hero-title">
      <div className="portal-hero-inner">
        <div className="portal-hero-content">
          <span className="portal-hero-kicker">Portal Resmi</span>
          <h1 id="portal-hero-title"><span className="portal-hero-line">Layanan</span><span className="portal-hero-line">Haji dan Umrah</span><em>Satu Pintu</em></h1>
          <p className="portal-hero-office">Kantor Wilayah Provinsi Riau</p>
          <p className="portal-hero-copy">Portal terintegrasi untuk informasi, pelayanan, dan tindak lanjut masyarakat Provinsi Riau dalam urusan haji dan umrah.</p>
          <div className="portal-hero-actions">
            <Link to="/layanan" className="btn gold large"><LayoutGrid size={17} aria-hidden="true"/> Fitur Layanan <ArrowRight size={17} aria-hidden="true"/></Link>
            <Link to="/layanan/permasalahan-umrah-haji-khusus" className="btn light large"><Megaphone size={17} aria-hidden="true"/> Pengaduan Jemaah</Link>
          </div>
          <p className="home-help"><BookOpenText size={16} aria-hidden="true"/><Link to="/bantuan">Baca panduan layanan</Link></p>
        </div>
        <figure className="portal-hero-portrait">
          <picture>
            <source media="(max-width:720px)" srcSet="/hero-beranda-kanwil.webp"/>
            <img className="portal-hero-art" src="/hero-beranda-mockup.webp" alt="Petugas Kanwil Kemenhaj Riau dengan latar Masjidil Haram dan Ka'bah" fetchPriority="high" width={400} height={440}/>
          </picture>
        </figure>
      </div>
    </section>
    <KanwilNewsCarousel/>
    <section className="section portal-home-services" aria-labelledby="portal-home-services-title">
      <div className="portal-section-heading">
        <span className="portal-section-icon"><img src="/beranda-icons/informasi-haji.webp" alt="" width={34} height={34}/></span>
        <h2 id="portal-home-services-title">Fitur Layanan</h2>
        <p>Berbagai layanan resmi Kemenhaj Kanwil Provinsi Riau dalam satu portal yang terintegrasi, cepat, dan transparan.</p>
      </div>
      <div className="portal-home-service-grid">
        {homeServices.map(({title,path,image,description})=><Link key={title} to={path} className="portal-home-service">
          <span className="portal-home-service-icon"><img src={image} alt="" width={58} height={58} loading="lazy"/></span>
          <h3>{title}</h3>
          <p>{description}</p>
          <span className="portal-home-service-arrow" aria-hidden="true"><ArrowRight size={15}/></span>
        </Link>)}
      </div>
    </section>
    <section className="section portal-kanwil-profile" aria-labelledby="portal-kanwil-title">
      <div className="portal-kanwil-copy">
        <span className="kicker">Mengenal Kemenhaj</span>
        <h2 id="portal-kanwil-title">{ORG_OFFICE}</h2>
        <p>Portal ini mendukung layanan informasi jemaah, konsultasi, pengawasan penyelenggara, dan administrasi pelaporan sesuai kewenangan petugas Kanwil.</p>
        <Link className="btn gold large" to="/tentang">Profil Kemenhaj Riau <ArrowRight size={16} aria-hidden="true"/></Link>
      </div>
      <figure className="portal-kanwil-photo">
        <img src="/profil-kemenhaj-riau.webp" alt="Kantor Wilayah Kementerian Haji dan Umrah Provinsi Riau" loading="lazy" width={1024} height={512}/>
      </figure>
    </section>
  </Layout>
}

function ServiceCard({service}:{service:Service}){const I=service.icon;return <Link to={service.slug==='video-call'?'/request-video-call':`/layanan/${service.slug}`} className="service-card"><div className="service-card-top"><span className="service-icon"><I size={21}/></span>{service.status==='public'&&<span className="public-badge">Publik</span>}</div><h3>{service.title}</h3><p>{service.description}</p><div className="service-meta"><span>{service.audience}</span><ArrowRight size={16}/></div></Link>}

function ServicesPage(){const services=useVisibleServices();const categories=globalCategories.filter(c=>services.some(s=>s.category===c.name));const [query,setQuery]=useState('');const [params,setParams]=useSearchParams();const selected=params.get('category');const cat:'Semua'|Category=categories.some(c=>c.name===selected)?selected as Category:'Semua';const setCat=(value:'Semua'|Category)=>{const next=new URLSearchParams(params);if(value==='Semua')next.delete('category');else next.set('category',value);setParams(next);};const filtered=useMemo(()=>services.filter(s=>(cat==='Semua'||s.category===cat)&&(`${s.title} ${s.description} ${s.audience}`.toLowerCase().includes(query.toLowerCase()))),[query,cat,services]);return <Layout><PageHero kicker="Katalog layanan" title="Layanan Satu Pintu" text="Pilih layanan berdasarkan kebutuhan pelaporan, administrasi penyelenggara, atau edukasi jemaah."/><section className="section catalog"><div className="catalog-toolbar"><div className="search-box"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari layanan..."/></div><div className="filter-tabs">{(['Semua',...categories.map(c=>c.name)] as const).map(x=><button className={cat===x?'active':''} onClick={()=>setCat(x)} key={x}>{x}</button>)}</div></div><div className="service-grid">{filtered.map(s=><ServiceCard service={s} key={s.slug}/>)}</div>{!filtered.length&&<div className="empty-state"><Search/><b>Layanan tidak ditemukan</b><span>Coba kata kunci atau kategori lain.</span></div>}</section></Layout>}

function ServiceDetail(){const {slug}=useParams();const category=slug==='tanya-jawab-fikih-haji'?'FIKIH':slug==='tutorial-manasik'?'MANASIK':slug==='bacaan-doa'?'DOA':null;if(category)return <Layout><section className="section"><KnowledgePage key={category} category={category}/></section></Layout>;if(slug==='bantuan')return <Layout><HelpPage/></Layout>;if(slug==='cek-data-jemaah')return <Layout><section className="section"><PilgrimLookupPage/></section></Layout>;if(slug==='video-call')return <Navigate to="/request-video-call" replace/>;if(slug==='direktori-travel-umrah')return <Navigate to="/direktori-travel" replace/>;if(slug==='permasalahan-umrah-haji-khusus')return <Layout><ComplaintForm/></Layout>;return <ServiceAccess><></></ServiceAccess>}

function TravelDirectory(){return <Layout><section className="section"><DirectoryPage/></section></Layout>}
function EducationPage(){return <Layout><section className="section"><KnowledgePage/></section></Layout>}

function LoginPage(){
  const { login, isAuth, user } = useAuth();
  const [params]=useSearchParams();
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  const submitting=useRef(false);
  async function onSubmit(e:React.FormEvent){
    e.preventDefault();
    if(submitting.current)return;
    submitting.current=true;
    setError('');setLoading(true);
    void preloadDashboard().catch(()=>{});
    try{await login(email,password)}
    catch(err){setError(err instanceof Error?err.message:'Gagal masuk')}
    finally{submitting.current=false;setLoading(false)}
  }
  const dest = dashboardFor(user?.role);
  const requested=params.get('lanjut');
  const continuation=formContinuation(requested,user?.role)||dest;
  if (isAuth && user) return <Navigate to={continuation} replace />;
  return <Layout><section className="login-section"><div className="login-card"><div className="login-brand"><img className="brand-logo" src="/logo-kemenhaj.png" alt="Logo Kemenhaj Riau"/><div><span>Kantor Wilayah Kemenhaj Provinsi Riau</span></div></div>
  <><h1>Masuk ke sistem</h1><p>Akses dashboard operasional, register laporan, dan tindak lanjut layanan.</p>{!error&&params.get('sesi')==='berakhir'&&<div className="form-error" role="status">Sesi Anda telah berakhir. Silakan masuk kembali untuk melihat pengajuan dan laporan.</div>}<form onSubmit={onSubmit}>{error&&<div className="form-error" role="alert">{error}</div>}<label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@kemenhaj.go.id" required/></label><label>Kata sandi<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" required/></label><button className="btn primary full" disabled={loading}>{loading?'Memproses...':'Masuk'} <ArrowRight size={16}/></button>{loading&&<p role="status" className="login-waiting" aria-live="polite">Sedang masuk…</p>}</form><section className="signup-callout" aria-label="Pembuatan akun"><h2>Butuh akun lembaga?</h2><p>Travel mengajukan akun PPIU melalui layanan publik. Klaim PIHK tersedia di profil setelah akun PPIU aktif.</p><Link className="btn gold full" to="/pengajuan-akun-travel">Ajukan Akun Admin Travel <ArrowRight size={18}/></Link></section><small>Akses diberikan sesuai akun dan kewenangan petugas yang terdaftar.</small></>
  </div></section></Layout>}

function AboutPage(){return <Layout><PageHero kicker="Profil Kanwil" title="Mengenal Kemenhaj Riau" text="Kantor Wilayah Kementerian Haji dan Umrah Provinsi Riau dan layanan informasi untuk masyarakat."/><section className="section public-about"><div className="public-about-intro"><img src="/logo-kemenhaj.png" alt="Logo Kemenhaj Riau"/><div><span className="kicker">Profil kelembagaan</span><h2>Kantor Wilayah Kementerian Haji dan Umrah Provinsi Riau</h2><p>Portal ini menjadi pintu informasi dan layanan digital untuk konsultasi, administrasi perjalanan haji dan umrah, serta tindak lanjut pengajuan masyarakat dan penyelenggara.</p><p>Untuk struktur organisasi, nama pejabat, dan informasi kelembagaan terkini, gunakan sumber resmi Kanwil.</p><a href="https://riau.haji.go.id/profil/pejabat" className="btn light" target="_blank" rel="noopener noreferrer">Profil pejabat di situs resmi</a></div></div><div className="public-about-grid"><article className="dash-panel"><Users size={24}/><h3>Jemaah dan masyarakat</h3><p>Periksa informasi jemaah, sampaikan pengaduan, pelajari materi ibadah, atau ajukan konsultasi dengan petugas.</p><Link to="/layanan">Lihat layanan publik <ArrowRight size={15}/></Link></article><article className="dash-panel"><Building2 size={24}/><h3>Penyelenggara dan lembaga</h3><p>Pengajuan akun PPIU, pengelolaan dokumen, dan pelaporan dilakukan sesuai alur pemeriksaan Kanwil.</p><Link to="/pengajuan-akun-travel">Pengajuan akun travel <ArrowRight size={15}/></Link></article><article className="dash-panel"><Phone size={24}/><h3>Kontak dan bantuan</h3><p>Butuh petunjuk pengisian atau informasi tindak lanjut? Gunakan halaman bantuan dan kontak yang tersedia.</p><Link to="/bantuan">Buka bantuan <ArrowRight size={15}/></Link></article></div></section></Layout>}
function PageHero({kicker,title,text}:{kicker:string;title:string;text:string}){return <section className="page-hero"><span className="kicker">{kicker}</span><h1>{title}</h1><p>{text}</p></section>}

const TRACK_STATUS:Record<string,string>={menunggu:'Menunggu',dijadwalkan:'Dijadwalkan',berlangsung:'Berlangsung',selesai:'Selesai',dibatalkan:'Dibatalkan'};

function TrackStatus(){
  const [params]=useSearchParams();
  const [ref,setRef]=useState(params.get('ref')||'');
  const [email,setEmail]=useState(params.get('email')||'');
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState('');
  const [result,setResult]=useState<{consultation:any;meeting:any}|null>(null);
  const travelReference=normalizeTravelReference(ref).startsWith('AKT-');

  function fmt(d:string|null){if(!d)return '—';try{return new Date(d).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})+' WIB'}catch{return d}}
  const meetingURL = !['selesai','dibatalkan'].includes(result?.consultation?.status || '') ? (googleMeetUrl(result?.meeting?.meeting_url) || legacyJitsiUrl(result?.meeting?.meeting_url)) : null;

  const schedule=result?.meeting?.scheduled_at?new Date(result.meeting.scheduled_at):null;
  const calendarReady=Boolean(schedule&&!Number.isNaN(schedule.getTime()));
  const statusUrl=window.location.origin+'/cek-status?'+new URLSearchParams({ref:result?.consultation?.reference||ref,email});
  const ticketText=result?'Tiket video call Kemenhaj Riau\nNomor: '+(result.consultation.reference||ref)+'\n'+(calendarReady?'Jadwal (WIB): '+schedule!.toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+'\n':'Jadwal: belum ditetapkan\n')+'Lihat status: '+statusUrl:'';
  function saveCalendar(){
    if(!calendarReady||!schedule||!result)return;
    const start=schedule.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');

    const content=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kemenhaj Riau//Video Consultation//ID','BEGIN:VEVENT','UID:'+encodeURIComponent(result.consultation.reference||ref)+'@sapahajiriau.com','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),'DTSTART:'+start,'SUMMARY:Pengingat Video Call Kemenhaj Riau','DESCRIPTION:Periksa status tiket sebelum mengikuti pertemuan.','URL:'+statusUrl,'BEGIN:VALARM','TRIGGER:-PT15M','ACTION:DISPLAY','DESCRIPTION:Video call Kemenhaj Riau segera dimulai','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
    const objectUrl=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));
    const link=document.createElement('a');link.href=objectUrl;link.download='jadwal-kemenhaj-'+(result.consultation.reference||ref)+'.ics';link.click();window.setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
  }
  async function search(e:React.FormEvent){
    e.preventDefault();
    if(busy||travelReference)return;
    setErr('');setResult(null);
    if(!ref.trim()||!email.trim()){setErr('Masukkan nomor referensi dan email pengajuan Anda.');return}
    setBusy(true);
    try{
      const q=`reference=${encodeURIComponent(ref.trim())}&guest_email=${encodeURIComponent(email.trim())}`;
      const d=await api<{consultation:any;meeting:any}>(`/consultations/track?${q}`);
      setResult(d);
    }catch(ex){setErr(ex instanceof Error?ex.message:'Gagal memuat status pengajuan.')}
    finally{setBusy(false)}
  }

  return <Layout><PageHero kicker="Cek status pengajuan" title="Lacak pengajuan layanan Anda" text="Masukkan nomor referensi pengajuan Anda untuk melihat statusnya."/><section className="section"><div className="track-wrap"><form className="track-form" onSubmit={search}><label>Nomor referensi<input value={ref} onChange={e=>{setRef(e.target.value);setErr('');setResult(null)}} placeholder="Masukkan nomor referensi" required/></label>{travelReference?<><p>Gunakan email yang dipakai saat mengajukan Akun Travel.</p><Link className="btn primary" to={travelTrackingPath(ref)}>Lacak Pengajuan Akun Travel <ArrowRight size={16}/></Link></>:<><label>Email pengajuan<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com" required/></label>{err&&<div className="form-error" role="alert">{err}</div>}<button className="btn primary" disabled={busy}>{busy?'Memeriksa…':'Cek status'} <ArrowRight size={16}/></button><Link className="btn light" to={travelTrackingRoute}>Lacak Pengajuan Akun Travel</Link></>}</form>{result&&!travelReference&&(<div className="track-result"><div className="track-head"><div><b>{result.consultation.reference}</b><span>{result.consultation.topic}</span></div><span className={'track-status '+result.consultation.status}>{TRACK_STATUS[result.consultation.status]||result.consultation.status}</span></div><dl><div><dt>Diajukan</dt><dd>{fmt(result.consultation.created_at)}</dd></div><div><dt>Pemohon</dt><dd>{result.consultation.guest_name||'—'}</dd></div><div><dt>Deskripsi</dt><dd>{result.consultation.description}</dd></div>{result.meeting?<div><dt>Jadwal pertemuan</dt><dd>{fmt(result.meeting.scheduled_at)}</dd></div>:<div><dt>Jadwal pertemuan</dt><dd>Belum dijadwalkan</dd></div>}</dl>{meetingURL?(<a className="btn gold join-call" href={meetingURL}><Video size={22}/> Masuk Video Call</a>):<div className="track-wait"><CalendarDays size={18}/><span>{['selesai','dibatalkan'].includes(result.consultation.status)?'Pertemuan telah ditutup.':'Petugas kantor akan menghubungi Anda setelah jadwal pertemuan dibuat.'}</span></div>}<div className="ticket-share-actions"><a className="btn light" target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent(ticketText)}>Bagikan tiket lewat WhatsApp</a><a className="btn light" href={'mailto:'+encodeURIComponent(email)+'?subject='+encodeURIComponent('Tiket Video Call Kemenhaj Riau')+'&body='+encodeURIComponent(ticketText)}>Simpan lewat email</a>{calendarReady&&<button className="btn light" type="button" onClick={saveCalendar}>Unduh pengingat kalender</button>}</div><p className="ticket-share-note">Jadwal mengikuti konfirmasi petugas. WhatsApp dan email terbuka untuk Anda kirim sendiri; notifikasi otomatis belum tersedia.</p>{result.consultation.completion_notes&&<div className="track-notes"><b>Catatan tindak lanjut:</b> {result.consultation.completion_notes}</div>}</div>)}</div></section></Layout>;
}

function App(){return <BrowserRouter><ScrollToTop/><AuthProvider><Suspense fallback={<main className="section"><p role="status">Memuat layanan…</p></main>}><Routes><Route path="/" element={<HomePage/>}/><Route path="/bantuan" element={<Layout><HelpPage/></Layout>}/><Route path="/layanan/cek-data-jemaah" element={<Layout><section className="section"><PilgrimLookupPage/></section></Layout>}/><Route path="/layanan/pengaduan-jemaah" element={<Navigate to="/layanan/permasalahan-umrah-haji-khusus" replace/>}/><Route path="/layanan/direktori-travel" element={<Navigate to="/direktori-travel" replace/>}/><Route path="/layanan/minta-video-call" element={<Navigate to="/request-video-call" replace/>}/><Route path="/layanan" element={<ServicesPage/>}/><Route path="/layanan/:slug" element={<ServiceDetail/>}/><Route path="/layanan/pelaporan-pemulangan/pengajuan" element={<ServiceAccess slug="pelaporan-pemulangan"><ReturnReportEditor publicEntry/></ServiceAccess>}/><Route path="/layanan/pemulangan-haji-reguler/pengajuan" element={<ServiceAccess slug="pemulangan-haji-reguler"><ReturnReportEditor publicEntry/></ServiceAccess>}/><Route path="/layanan/pelaporan-travel-umrah/pengajuan" element={<ServiceAccess slug="pelaporan-travel-umrah"><UmrahTravelForm key="departure-public" kind="DEPARTURE" publicEntry/></ServiceAccess>}/><Route path="/layanan/pemulangan-travel-umrah/pengajuan" element={<ServiceAccess slug="pemulangan-travel-umrah"><UmrahTravelForm key="return-public" kind="RETURN" publicEntry/></ServiceAccess>}/><Route path="/daftar-travel" element={<Navigate to="/pengajuan-akun-travel" replace/>}/><Route path="/layanan/perizinan-ppiu" element={<Navigate to="/pengajuan-akun-travel" replace/>}/><Route path="/pengajuan-akun-travel" element={<Layout><TravelAccountRequest/></Layout>}/><Route path={travelTrackingRoute} element={<Layout><TravelAccountRequest trackingOnly/></Layout>}/><Route path="/layanan/pengajuan-akun-travel" element={<Navigate to="/pengajuan-akun-travel" replace/>}/><Route path="/layanan/perizinan-ppiu/pengajuan" element={<Navigate to="/pengajuan-akun-travel" replace/>}/><Route path="/hubungi-admin" element={<Layout><ContactAdminPage/></Layout>}/><Route path="/operator/*" element={<LiveDashboard base="/operator"/>}/><Route path="/petugas-haji/*" element={<LiveDashboard base="/petugas-haji"/>}/><Route path="/layanan/permasalahan-umrah-haji-khusus/pengajuan" element={<Layout><ComplaintForm/></Layout>}/><Route path="/layanan/:slug/pengajuan" element={<ServiceAccess><PublicConsultationForm/></ServiceAccess>}/><Route path="/cek-izin-ppiu" element={<PpiuTrack/>}/><Route path="/direktori-travel" element={<TravelDirectory/>}/><Route path="/edukasi" element={<EducationPage/>}/><Route path="/masuk" element={<LoginPage/>}/><Route path="/tentang" element={<AboutPage/>}/><Route path="/cek-status" element={<TrackStatus/>}/><Route path="/request-video-call" element={<VideoRequestPage/>}/><Route path="/dashboard/*" element={<LiveDashboard base="/dashboard"/>}/><Route path="/konsultan/*" element={<LiveDashboard base="/konsultan"/>}/><Route path="/admin/*" element={<LiveDashboard base="/admin"/>}/><Route path="/kabkota/*" element={<LiveDashboard base="/kabkota"/>}/><Route path="/kbihu/*" element={<LiveDashboard base="/kbihu"/>}/><Route path="/staff/*" element={<LiveDashboard base="/staff"/>}/><Route path="/travel/*" element={<LiveDashboard base="/travel"/>}/><Route path="/pengawas/*" element={<LiveDashboard base="/pengawas"/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></Suspense></AuthProvider></BrowserRouter>}
export default App;

