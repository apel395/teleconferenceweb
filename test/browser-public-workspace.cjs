// Desktop/mobile integration against explicit mocked API contracts. No production writes.
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{chromium}=require('playwright');
const base='http://127.0.0.1:4175',server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4175'],{env:{...process.env,VITE_API_URL:base+'/api'},stdio:'ignore'}),id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');let browser;
const contact={name:'Testing Admin',phone:'6281234567890',email:'testing@example.org',hours:'09–16',configured:true};
let materials=[{id:id(1),category:'FIKIH',title:'Testing Materi Fikih',body:'Uji coba isi materi',source_url:'https://example.org/testing',video_url:'',sort_order:0,service_key:'',published:true,updated_at:'2026-01-01T00:00:00Z'}],messages=[],thread=null;
let complaint={id:id(10),reference:'TESTING-PENGADUAN',version:2,status:'diproses',public_notes:'Testing respon awal',internal_notes:'INTERNAL_PRIVATE',responses:[{at:'2026-01-01T00:00:00Z',status:'diproses',response:'Testing respon awal'}],form_data:{category:'HAJI_REGULER',name:'Testing Pelapor',chronology:[],requests:[],evidence:[],declaration:true}};
const ticket={id:id(20),reference:'TESTING-TICKET',journey_status:'PENDING_REVIEW',updated_at:'2026-01-01T00:00:00Z',created_at:'2026-01-01T00:00:00Z',form_data:{ppiu_name:'Testing Travel',travel_date:'2026-11-01',travel_time:'09:00',airport:'CGK',pilgrim_count:23,officer_count:1,officer_names:['Testing Petugas'],items:[],drive_url:'https://drive.google.com/testing'},return_form_data:{},review_data:{},journey_history:[]};
const changeRequests=[{id:id(80),participation_id:id(50),request_type:'CORRECTION',changes:{full_name:'Testing Nama Baru'},version:1,reason:'Perbaikan ejaan nama',evidence_url:'',status:'SUBMITTED',review_notes:'',requested_by:id(90),created_at:'2026-11-01T00:00:00Z'},{id:id(81),participation_id:id(50),request_type:'CORRECTION',changes:{full_name:'Testing Nama Kedua'},version:1,reason:'Perbaikan kedua',evidence_url:'',status:'SUBMITTED',review_notes:'',requested_by:id(90),created_at:'2026-11-02T00:00:00Z'}];
let read=false;
async function scenario(role=null,mobile=false){const user=role?{id:id(90),name:'Testing Account',email:'testing@example.org',role,company_id:id(99),account_provisioned:true,access_version:1}:null;const modules=role==='travel'?['overview','journeys','manifests','licenses']:['overview','materials','materials_publish','chat','complaints','manifests'];const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000}}),page=await context.newPage(),calls=[],errors=[];page.on('pageerror',e=>errors.push(e.message));if(user)await context.addInitScript(user=>{localStorage.setItem('kemenhaj-token','e30.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+86400}))+'.testing');localStorage.setItem('kemenhaj-user',JSON.stringify(user))},user);
await context.route('**/api/**',async route=>{const req=route.request(),u=new URL(req.url()),path=u.pathname.slice(4),method=req.method();let body;try{body=req.postDataJSON()}catch{}calls.push({path,method,body,query:u.search});let data={},status=200;
if(path==='/settings/access/me')data={user,role,modules,company_id:id(99),cache:{scope_key:role+':testing',revision:1,max_age_seconds:30,server_time:new Date().toISOString()}};
else if(path==='/settings/contact')data={contact};
else if(path==='/operations/umrah-travel/overview')data={counts:{DRAFT_NEW:3,NEEDS_REVISION:1},reports:[]};
else if(path==='/workspace/dashboard')data={dashboard:{role,year:2026,summary:role==='travel'?{journeys:{SUBMITTED:2,DEPARTED:3},pilgrims:{active:23,participations:23,unique_people:23,kloters:1,regular:0,special:0,umrah:23,cancelled:0},kloters:[{kloter_code:'BTH-09',participations:23,unique_people:23}]}:{complaints:{diproses:1},system:{accounts:11,unprovisioned:0}}}};
else if(path==='/workspace/notifications')data={notifications:role==='travel'?[{id:id(30),resource:'umrah_travel_reports',resource_id:ticket.id,message:'Testing status perjalanan diperbarui',created_at:'2026-01-01T00:00:00Z',read_at:read?'2026-01-02T00:00:00Z':null}]:[]};
else if(path==='/workspace/notifications/'+id(30)+'/read'){read=true;data={read:true}}
else if(path==='/portal/materials')data={materials:materials.filter(m=>m.published&&m.category===u.searchParams.get('category'))};
else if(path==='/portal/admin/materials'&&method==='GET')data={materials};
else if(path==='/portal/admin/materials'&&method==='POST'){assert.equal(body.category,'FAQ');assert.equal(body.published,true);materials.push({...body,id:id(2),updated_at:'2026-01-02T00:00:00Z'});data={material:materials.at(-1)}}
else if(path==='/portal/admin/materials/'+id(2)&&method==='PATCH'){assert.equal(body.updated_at,'2026-01-02T00:00:00Z');materials[1]={...materials[1],...body,title:body.title,updated_at:'2026-01-03T00:00:00Z'};data={material:materials[1]}}
else if(path==='/portal/chat'&&method==='POST'){assert.equal(body.category,'FIKIH');thread={id:id(40),category:body.category,guest_name:body.name,status:'OPEN',created_at:'2026-01-01T00:00:00Z'};messages=[{id:id(41),sender:'GUEST',actor_name:body.name,body:body.body,created_at:'2026-01-01T00:00:00Z'}];data={thread,access_token:'a'.repeat(64)}}
else if(path==='/portal/admin/chat'&&method==='GET')data={threads:thread?[thread]:[],total:thread?1:0};
else if(path==='/portal/chat/'+id(40)||path==='/portal/admin/chat/'+id(40)){
 if(method==='POST'){messages.push({id:id(42),sender:'KANWIL',actor_name:'Testing Admin',body:body.body,created_at:'2026-01-02T00:00:00Z'});data={saved:true}}
 else if(method==='PATCH'){thread.status=body.status;data={thread}}
 else data={thread};
}
else if(path==='/portal/chat/'+id(40)+'/messages'||path==='/portal/admin/chat/'+id(40)+'/messages'){
 if(method==='POST'){messages.push({id:id(43),sender:'GUEST',actor_name:'Testing Jemaah',body:body.body,created_at:'2026-01-03T00:00:00Z'});data={saved:true}}
 else{const ms=messages.filter(m=>!u.searchParams.get('after')||m.created_at>u.searchParams.get('after')),last=ms.at(-1),first=ms[0];data={messages:ms,has_more:false,has_older:false,next_cursor:last?{after:last.created_at,after_id:last.id}:null,older_cursor:first?{before:first.created_at,before_id:first.id}:null}}
}
else if(path==='/consultations/complaints/track'){assert.equal(body.reference,'TESTING-PENGADUAN');data={complaint:{status:complaint.status,public_notes:complaint.public_notes,responses:complaint.responses},contact}}
else if(path==='/consultations/complaints/'+complaint.id&&method==='GET')data={complaint,files:[]};
else if(path==='/consultations/complaints/'+complaint.id&&method==='PATCH'){assert.equal(body.version,2);assert.equal(body.internal_notes,'Testing private memo');complaint={...complaint,...body,version:3,responses:[...complaint.responses,{at:'2026-01-02T00:00:00Z',status:body.status,response:body.public_notes}]};data={complaint}}
else if(path==='/services/pilgrim-lookup'){assert.equal(body.porsi_number,'00001234');assert.equal(body.access_code,undefined);data={entry:{hajj_year:2026,hajj_type:'REGULER',kloter_code:'BTH-09',departure_at:'2026-11-01T02:00:00Z'},contact,message:'Jadwal mengikuti informasi Kanwil.'}}
else if(path==='/operations/umrah-travel/company')data={company:{id:id(99),name:'Testing Travel',office_address:'Testing Address',organization_type:'PPIU',license_number:'TEST-001'}};
else if(path==='/operations/umrah-travel/options')data={airlines:[],routes:[]};else if(path==='/operations/umrah-travel'&&method==='GET')data={reports:[ticket],total:1};else if(path==='/operations/umrah-travel/'+ticket.id)data={report:ticket};
else if(path==='/data/manifests')data={snapshots:[{id:id(70),hajj_year:2026,stage:'PRE',company_id:id(99),source_name:'testing-manifest.xlsx',created_at:'2026-11-01T00:00:00Z'}]};
else if(path==='/data/manifests/'+id(70))data={snapshot:{id:id(70),hajj_year:2026,stage:'PRE',company_id:id(99),source_name:'testing-manifest.xlsx',created_at:'2026-11-01T00:00:00Z'},rows:[{data:{full_name:'Testing Manifest Jemaah',porsi_number:'00005678',kloter_code:'BTH-10',phone:'',status:'ACTIVE'},requires_identity_review:true}]};
else if(path==='/operations/manifests/meta')data={imports:[{id:id(71),source_title:'Testing Haji 2027',hajj_year:2027,completed_at:'2027-01-01T00:00:00Z'}],selected:{id:id(71),source_title:'Testing Haji 2027',hajj_year:2027,completed_at:'2027-01-01T00:00:00Z'},summary:{total:1,unique_porsi:1,male:1,female:0,age_60_plus:0,needs_review:0,regions:[],kloters:[{code:'BTH-09',total:1}]}};
else if(path==='/operations/manifests'&&method==='GET')data={entries:[{id:id(72),full_name:'Testing Jemaah',porsi_number:'00001234',journey_status:null,region:null,gender:'L',age:55,pilgrim_status:null,data_quality:[],group:{kloter_code:'BTH-09'}}],total:1};
else if(path==='/operations/manifests/'+id(72))data={entry:{id:id(72),full_name:'Testing Jemaah',porsi_number:'00001234',journey_status:null,region:null,gender:'L',age:55,pilgrim_status:null,data_quality:[],group:{kloter_code:'BTH-09',source_sheet:'BTH-09'}}};
else if(path==='/data/changes'&&method==='GET')data={requests:changeRequests,total:changeRequests.length};
else if(path==='/data/options')data={companies:[]};else if(path==='/data/pilgrims')data={entries:[{id:id(50),full_name:'Testing Jemaah',porsi_number:'00001234',version:1,status:'ACTIVE',hajj_type:'REGULER',kloter_code:'BTH-09'}],total:1};else if(path==='/data/pilgrims/'+id(50))data={entry:{id:id(50),version:1,status:'ACTIVE',person:{id:id(51),version:9,full_name:'Testing Jemaah'}}};else if(path.endsWith('/history'))data={history:[]};else if(path==='/data/pilgrims/'+id(50)+'/access-code'){assert.equal(body.hours,24);data={access_code:'b'.repeat(48)}}
else{status=404;data={error:'Unexpected contract '+method+' '+path}}
await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});});return {page,context,calls,errors};}
async function finish(s){assert.deepEqual(s.errors,[]);await s.context.close()}
async function run(){for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const desktopHome=await scenario(null);
await desktopHome.page.clock.install();
await desktopHome.page.route('https://riau.haji.go.id/uploads/portrait.webp',route=>route.fulfill({path:'public/hero-beranda-mockup.webp'}));
await desktopHome.page.route('**/public-feed/kanwil-news',route=>route.fulfill({json:{data:{news:[
 {title:'Berita lebih lama',slug:'berita-lama',publishDate:'2026-12-25',status:'published',thumbnail:'/uploads/portrait.webp'},
 {title:'Berita draf',slug:'berita-draf',publishDate:'2026-12-31',status:'draft'},
 {title:'Berita Kanwil terbaru',slug:'berita-terbaru',publishDate:'2026-12-30',status:'published'},
]}}}));
await desktopHome.page.goto(base);
const transformation=desktopHome.page.getByRole('region',{name:'Transformasi Haji & Berita Terkini'});
await transformation.getByRole('heading',{name:'Transformasi Haji di Era Prabowo'}).waitFor();
assert.match(await transformation.getByRole('link',{name:'Lihat Selengkapnya'}).getAttribute('href'),/^https:\/\/haji\.go\.id\/berita\//);
await transformation.getByRole('button',{name:'Jeda putar otomatis'}).waitFor();
await desktopHome.page.clock.runFor(7600);
await transformation.getByRole('heading',{name:'Berita Kanwil terbaru'}).waitFor();
assert.equal(await transformation.getByRole('link',{name:'Baca selengkapnya'}).getAttribute('href'),'https://riau.haji.go.id/berita/berita-terbaru');
assert.equal(await transformation.getByRole('button',{name:/Berita sebelumnya|Berita berikutnya/}).count(),0);
await transformation.getByRole('button',{name:'Sorotan 3: Berita lebih lama',exact:true}).click();
await transformation.getByRole('heading',{name:'Berita lebih lama'}).waitFor();
const portrait=transformation.locator('article[aria-hidden="false"] .portal-news-visual[data-portrait]');
await portrait.waitFor();
assert.match(await portrait.evaluate(element=>getComputedStyle(element).clipPath),/^polygon/);
assert.equal(await portrait.locator('img').evaluate(element=>getComputedStyle(element).objectFit),'contain');
assert.equal(await transformation.getByRole('heading',{name:'Berita draf'}).count(),0);
assert.equal(await transformation.getByRole('button',{name:'Jeda putar otomatis'}).isVisible(),true);
await desktopHome.page.clock.runFor(7600);
await transformation.getByRole('heading',{name:'Transformasi Haji di Era Prabowo'}).waitFor();
await desktopHome.page.clock.runFor(7600);
await transformation.getByRole('heading',{name:'Berita Kanwil terbaru'}).waitFor();
assert.equal(await desktopHome.page.getByRole('region',{name:'Fitur Layanan'}).getByRole('link').count(),8);
assert.equal(await desktopHome.page.locator('.site-header a[href="/request-video-call"]').count(),0);
assert.equal(await desktopHome.page.getByRole('region',{name:'Fitur Layanan'}).getByRole('link',{name:'Layanan Konsultasi'}).getAttribute('href'),'/request-video-call');
assert.equal(await desktopHome.page.getByRole('heading',{name:'Kantor Wilayah Kementerian Haji dan Umrah Provinsi Riau'}).isVisible(),true);
await finish(desktopHome);

const pub=await scenario(null,true);
await pub.page.route('**/public-feed/kanwil-news',route=>route.fulfill({status:503,body:''}));
await pub.page.goto(base);
await pub.page.getByRole('heading',{name:/Layanan.*Haji dan Umrah.*Satu Pintu/}).waitFor();
assert.equal(await pub.page.locator('.site-footer').count(),1);
assert.equal(await pub.page.locator('.portal-hero-art').getAttribute('src'),'/hero-sambutan-kanwil.webp');
await pub.page.locator('.portal-hero-art').evaluate(async img=>{await img.decode();});
const profile=pub.page.getByRole('region',{name:'Kantor Wilayah Kementerian Haji dan Umrah Provinsi Riau'});
assert.equal(await profile.getByRole('link',{name:'Profil Kemenhaj Riau'}).getAttribute('href'),'/tentang');
await profile.getByRole('img').scrollIntoViewIfNeeded();
await profile.getByRole('img').evaluate(async img=>{await img.decode();});

assert.equal(await pub.page.getByRole('heading',{name:'Transformasi Haji di Era Prabowo'}).isVisible(),true);
assert.equal(await pub.page.getByText('Layanan untuk masyarakat',{exact:true}).count(),0);
assert.equal(await pub.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
await pub.page.getByRole('button',{name:'Buka menu'}).click();
assert.equal(await pub.page.locator('.home-navigation').getByRole('link',{name:'Minta Video Call',exact:true}).count(),0);
await pub.page.getByRole('button',{name:'Tutup menu'}).click();
await pub.page.getByRole('link',{name:'Fitur Layanan',exact:true}).click();
await pub.page.locator('.service-grid .service-card').first().waitFor();assert.equal(await pub.page.locator('.service-grid .service-card').count(),9);assert.equal(await pub.page.locator('.main-nav').getByRole('link',{name:'Edukasi Jemaah',exact:true}).count(),0);assert.equal(await pub.page.locator('.main-nav').getByRole('link',{name:'Direktori Travel',exact:true}).count(),0);assert.equal(await pub.page.getByRole('heading',{name:'Layanan Satu Pintu',exact:true}).isVisible(),true);
assert.equal(await pub.page.locator('.site-footer').count(),0);
assert.ok(parseFloat(await pub.page.locator('main.public-main').evaluate(e=>getComputedStyle(e).paddingBottom))>=32,'non-home public pages keep bottom breathing room on mobile');
assert.equal(await pub.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
await pub.page.goto(base+'/layanan/cek-data-jemaah');await pub.page.getByLabel('Nomor porsi *').fill('00001234');await pub.page.getByRole('button',{name:'Lihat jadwal keberangkatan'}).click();await pub.page.getByText('BTH-09',{exact:true}).waitFor();assert.equal(await pub.page.getByText('Testing Jemaah Rahasia',{exact:true}).count(),0);assert.equal(await pub.page.getByLabel('Kode akses dari petugas').count(),0);await finish(pub);
const a=await scenario('admin');await a.page.goto(base+'/admin/materi');await a.page.getByLabel('Kategori materi',{exact:true}).selectOption('FAQ');await a.page.getByLabel('Pertanyaan *',{exact:true}).fill('Testing bagaimana meminta bantuan?');await a.page.getByLabel('Jawaban',{exact:true}).fill('Testing gunakan chat petugas.');await a.page.getByRole('checkbox',{name:'Terbitkan untuk masyarakat'}).check();await a.page.getByRole('button',{name:'Simpan materi',exact:true}).click();await a.page.getByText('Materi disimpan.',{exact:true}).waitFor();await a.page.getByRole('button',{name:'Edit materi',exact:true}).last().click();await a.page.getByLabel('Jawaban',{exact:true}).fill('Uji coba jawaban terbaru.');await a.page.getByRole('button',{name:'Simpan materi',exact:true}).click();await a.page.getByText('Materi disimpan.',{exact:true}).waitFor();assert.ok(a.calls.some(c=>c.method==='PATCH'&&c.path==='/portal/admin/materials/'+id(2)));await a.page.goto(base+'/admin/jemaah?year=2027');await a.page.getByRole('button',{name:'Rincian',exact:true}).click();assert.equal(await a.page.getByText('Kode akses cek data jemaah',{exact:true}).count(),0);await finish(a);
const guest=await scenario(null,true);await guest.page.goto(base+'/layanan/tanya-jawab-fikih-haji');await guest.page.getByText('Testing bagaimana meminta bantuan?',{exact:true}).click();await guest.page.getByText('Uji coba jawaban terbaru.',{exact:true}).waitFor();await guest.page.getByLabel('Nama Anda *',{exact:true}).fill('Testing Jemaah');await guest.page.getByLabel('Pertanyaan pertama *').fill('Testing pertanyaan pertama');await guest.page.getByRole('button',{name:'Mulai chat dengan petugas'}).click();await guest.page.getByText('Testing pertanyaan pertama',{exact:true}).waitFor();
const cs=await scenario('operator');await cs.page.goto(base+'/operator/chat');await cs.page.locator('.chat-thread').click();await cs.page.getByLabel('Balasan untuk jemaah').fill('Uji coba jawaban petugas');await cs.page.getByRole('button',{name:'Kirim pesan',exact:true}).click();await cs.page.getByText('Uji coba jawaban petugas',{exact:true}).waitFor();await guest.page.getByRole('button',{name:'Muat ulang pesan'}).click();await guest.page.getByText('Uji coba jawaban petugas',{exact:true}).waitFor();await cs.page.getByRole('button',{name:'Tutup percakapan',exact:true}).click();await cs.page.getByText('Percakapan sudah ditutup oleh petugas.',{exact:true}).waitFor();await guest.page.getByRole('button',{name:'Muat ulang pesan'}).click();await guest.page.getByText('Percakapan sudah ditutup oleh petugas.',{exact:true}).waitFor();await finish(cs);await finish(guest);
const admin=await scenario('admin');await admin.page.goto(base+'/admin/pengaduan/'+complaint.id);await admin.page.getByLabel('Status tindak lanjut pengaduan').selectOption('selesai');await admin.page.getByLabel('Respon untuk jemaah').fill('Testing pengaduan ditindaklanjuti');await admin.page.getByLabel('Catatan internal Kanwil').fill('Testing private memo');await admin.page.getByRole('button',{name:'Simpan tindak lanjut',exact:true}).click();await admin.page.getByText('Tindak lanjut tersimpan.',{exact:true}).waitFor();await finish(admin);
const track=await scenario(null,true);await track.page.goto(base+'/layanan/permasalahan-umrah-haji-khusus');await track.page.getByLabel('Nomor referensi',{exact:true}).fill('TESTING-PENGADUAN');await track.page.getByLabel('No. HP/WA saat mengirim').fill('081234567890');await track.page.getByRole('button',{name:'Cek status',exact:true}).click();await track.page.getByRole('heading',{name:'Riwayat Respon Petugas'}).waitFor();assert.equal(await track.page.locator('.site-footer').count(),0);assert.ok(parseFloat(await track.page.locator('main.public-main').evaluate(e=>getComputedStyle(e).paddingBottom))>=32);assert.equal(await track.page.getByText('Testing private memo',{exact:true}).count(),0);assert.equal(await track.page.getByRole('link',{name:'Hubungi Admin melalui WhatsApp'}).getAttribute('target'),'_blank');await finish(track);
const t=await scenario('travel');await t.page.goto(base+'/travel/tiket-perjalanan');await t.page.getByRole('link',{name:'Lihat Laporan',exact:true}).click();await t.page.getByText(ticket.reference,{exact:true}).first().waitFor();await t.page.goBack();await t.page.getByRole('link',{name:'Lihat Laporan',exact:true}).waitFor();assert.equal(t.calls.filter(c=>c.path==='/operations/umrah-travel'&&c.method==='GET').length,1);assert.equal(t.calls.some(c=>c.path==='/auth/me'),false);await t.page.getByRole('button',{name:/Notifikasi — 1 belum dibaca/}).click();await t.page.getByRole('button',{name:'Tandai dibaca'}).click();assert.equal(read,true);await t.page.goto(base+'/travel');await t.page.getByRole('heading',{name:'Dashboard Travel'}).waitFor();await t.page.getByText('23 keikutsertaan · 23 orang unik.').waitFor();assert.equal(await t.page.getByRole('heading',{name:'Status pengaduan'}).count(),0);await finish(t);
const mobileTravel=await scenario('travel',true);
await mobileTravel.page.goto(base+'/travel/tiket-perjalanan');
await mobileTravel.page.locator('.journey-ticket-card').waitFor();
assert.equal(await mobileTravel.page.locator('.journey-mobile-list').isVisible(),true);
assert.equal(await mobileTravel.page.locator('.journey-desktop-table').isVisible(),false);
assert.equal(await mobileTravel.page.getByRole('link',{name:'Lihat Laporan',exact:true}).count(),1);
const cardRect=await mobileTravel.page.locator('.journey-ticket-card').boundingBox();
assert.ok(cardRect&&cardRect.x>=0&&cardRect.x+cardRect.width<=390,'Mobile ticket card should fit the viewport');
await finish(mobileTravel);
const mobileReport=await scenario('travel',true);
await mobileReport.page.goto(base+'/travel');
await mobileReport.page.getByRole('region',{name:'Perlu tindakan'}).waitFor();
assert.equal(await mobileReport.page.getByRole('link',{name:/Buat Laporan Perjalanan/}).getAttribute('href'),'/travel/laporan-umrah/baru?year='+new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'}).slice(0,4));
await mobileReport.page.getByRole('region',{name:'Perlu tindakan'}).waitFor();
assert.equal(await mobileReport.page.getByRole('link',{name:'Draf: 3 laporan'}).getAttribute('href'),'/travel/tiket-perjalanan?year='+new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Jakarta'}).slice(0,4)+'&phase=DRAFT_NEW');
const shortcutsRect=await mobileReport.page.locator('.summary-journeys').boundingBox();
assert.ok(shortcutsRect&&shortcutsRect.x>=0&&shortcutsRect.x+shortcutsRect.width<=390,'Mobile travel shortcuts should fit the viewport');
await mobileReport.page.goto(base+'/travel/laporan-umrah/baru');
await mobileReport.page.getByRole('region',{name:'Panduan pengisian laporan'}).waitFor();
const count=mobileReport.page.locator('.journey-form-guide-count');
assert.match(await count.innerText(),/^0 dari \d+ pemeriksaan terisi$/);
assert.equal(await mobileReport.page.getByRole('progressbar',{name:'Kemajuan pemeriksaan'}).count(),1);
await mobileReport.page.locator('.airport-indicator select').first().selectOption('YES');
assert.match(await count.innerText(),/^1 dari \d+ pemeriksaan terisi$/);
assert.equal(await mobileReport.page.getByRole('button',{name:'Simpan draf laporan'}).isEnabled(),true);
assert.equal(await mobileReport.page.getByRole('button',{name:'Kirim ke Operator Kanwil'}).isEnabled(),true);
assert.equal(await mobileReport.page.locator('.journey-form-actions').evaluate(e=>getComputedStyle(e).position),'sticky');
const actionRect=await mobileReport.page.locator('.journey-form-actions').boundingBox();
assert.ok(actionRect&&actionRect.x>=0&&actionRect.x+actionRect.width<=390,'Mobile form actions should fit the viewport');
await finish(mobileReport);
const mobilePilgrim=await scenario('travel',true);
await mobilePilgrim.page.goto(base+'/travel/jemaah');
await mobilePilgrim.page.locator('.pilgrim-mobile-card').waitFor();
assert.equal(await mobilePilgrim.page.locator('.pilgrim-desktop-table').isVisible(),false);
assert.equal(await mobilePilgrim.page.locator('.pilgrim-mobile-card').getByText('Testing Jemaah',{exact:true}).count(),1);
assert.equal(await mobilePilgrim.page.locator('.pilgrim-mobile-card').getByText('00001234').count(),1);
await mobilePilgrim.page.getByRole('button',{name:'Lihat jemaah'}).click();
await mobilePilgrim.page.locator('.manifest-details').waitFor();
await mobilePilgrim.page.getByRole('button',{name:'Impor & verifikasi'}).click();
await mobilePilgrim.page.getByLabel('Pilih versi manifest').selectOption(id(70));
await mobilePilgrim.page.locator('.manifest-snapshot-mobile-card').waitFor();
assert.equal(await mobilePilgrim.page.locator('.manifest-snapshot-desktop-table').isVisible(),false);
assert.equal(await mobilePilgrim.page.locator('.manifest-snapshot-mobile-card').getByText('Testing Manifest Jemaah').count(),1);
assert.equal(await mobilePilgrim.page.locator('.manifest-snapshot-mobile-card').getByText('Periksa identitas').count(),1);
const pilgrimRect=await mobilePilgrim.page.locator('.manifest-snapshot-mobile-card').boundingBox();
assert.ok(pilgrimRect&&pilgrimRect.x>=0&&pilgrimRect.x+pilgrimRect.width<=390,'Mobile manifest card should fit the viewport');
await finish(mobilePilgrim);
const mobileReview=await scenario('admin',true);
await mobileReview.page.goto(base+'/admin/jemaah?tab=changes');
await mobileReview.page.locator('.change-queue-mobile-card').first().waitFor();
assert.equal(await mobileReview.page.locator('.change-queue-desktop-table').isVisible(),false);
await mobileReview.page.locator('.change-queue-mobile-card').first().getByRole('button',{name:'Buka pengajuan'}).click();
await mobileReview.page.getByRole('region',{name:'Perbandingan perubahan jemaah'}).waitFor();
assert.equal(await mobileReview.page.locator('.change-comparison').getByText('Testing Nama Baru').count(),1);
const reviewButton=mobileReview.page.getByRole('button',{name:'Simpan hasil pemeriksaan'});
assert.equal(await reviewButton.isEnabled(),false);
await mobileReview.page.getByLabel('Hasil pemeriksaan').selectOption('APPROVED');
await mobileReview.page.getByLabel('Catatan pemeriksaan *').fill('Sudah dibandingkan dengan dokumen');
assert.equal(await reviewButton.isEnabled(),false);
await mobileReview.page.getByRole('checkbox',{name:/Saya sudah membandingkan data saat ini/}).check();
assert.equal(await reviewButton.isEnabled(),true);
await mobileReview.page.getByRole('button',{name:'Tutup pengajuan'}).click();
await mobileReview.page.locator('.change-queue-mobile-card').last().getByRole('button',{name:'Buka pengajuan'}).click();
assert.equal(await mobileReview.page.getByLabel('Hasil pemeriksaan').inputValue(),'');
assert.equal(await mobileReview.page.getByRole('checkbox',{name:/Saya sudah membandingkan data saat ini/}).isChecked(),false);
assert.equal(await mobileReview.page.getByRole('button',{name:'Simpan hasil pemeriksaan'}).isEnabled(),false);
await finish(mobileReview);
console.log('PASS items 7–10: mobile public catalogue/lookup, travel/report/pilgrim/manifest/change-review cards, explicit Kanwil decision reset, FAQ publishing/CAS, access codes, guest/operator chat, complaint response privacy/contact, Back cache, one-request access, notifications and scoped dashboards.');}
run().catch(async e=>{console.error(e);if(browser)for(const c of browser.contexts())for(const p of c.pages())console.error('FAIL PAGE',p.url(),await p.locator('body').innerText().catch(()=>''));process.exitCode=1}).finally(async()=>{await browser?.close();server.kill('SIGTERM')});
