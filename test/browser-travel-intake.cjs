const {execFileSync}=require('node:child_process');
execFileSync(process.execPath,[require('node:path').join(__dirname,'browser-pihk-claims.cjs')],{stdio:'inherit'});
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{chromium}=require('playwright');
const base='http://127.0.0.1:4176',server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4176'],{env:{...process.env,VITE_API_URL:base+'/api'},stdio:'ignore'}),id='90000000-0000-0000-0000-000000000004';let browser;
let intake={id,reference:'AKT-0123456789ABCDEF',path:'LICENSED',organization_type:'PPIU',company_name:'Testing Travel',contact_email:'testing@example.org',nib:'0123456789012',status:'SUBMITTED',version:1,form_data:{},assessment:[],grade:null,review_notes:''};
async function scenario(role,mobile=true){const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900}}),page=await context.newPage(),calls=[];page.on('pageerror',e=>{throw e});const user={id:'90000000-0000-0000-0000-000000000002',name:'Testing operator',email:'testing-operator@example.org',role,account_provisioned:true,access_version:1};if(role)await context.addInitScript(user=>{localStorage.setItem('kemenhaj-token','e30.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+86400}))+'.testing');localStorage.setItem('kemenhaj-user',JSON.stringify(user))},user);
 await context.route('**/api/**',async route=>{const req=route.request(),u=new URL(req.url()),p=u.pathname.slice(4),m=req.method();let b;try{b=req.postDataJSON()}catch{}calls.push({p,m,b});let d={};
 if(p==='/settings/access/me')d={user,modules:['overview','licenses','manifests'],role,cache:{scope_key:'testing',revision:1,max_age_seconds:30,server_time:new Date().toISOString()}};
 else if(p==='/travel-requests/match'){assert.equal(m,'POST');assert.equal(b.nib,'0123456789012');d={travel:{name:'Testing Travel',organization_type:'PPIU',region:'Riau',license_status:'UNVERIFIED'},ambiguous:false}}
 else if(p==='/travel-requests/public'){assert.equal(b.nib,'0123456789012');assert.equal(b.organization_type,'PPIU');assert.ok(b.drive_url.startsWith('https://drive.google.com/'));assert.equal(b.password,undefined);intake={...intake,form_data:b,path:b.path};d={request:{reference:intake.reference,status:'SUBMITTED'},tracking_token:'a'.repeat(64)}}
 else if(p==='/travel-requests/status'){
  assert.equal(m,'POST');
  assert.equal(b.reference,intake.reference);
  assert.equal(b.tracking_token,undefined);
  if(b.email!==intake.contact_email){
   await route.fulfill({status:404,json:{error:'Pengajuan tidak ditemukan. Periksa nomor referensi dan email Anda.'}});
   return;
  }
  d={request:{reference:intake.reference,status:intake.status}};
 }
 else if(p==='/travel-requests/track'){
  assert.equal(m,'POST');
  assert.equal(b.reference,intake.reference);
  assert.equal(b.guest_email,undefined);
  if(b.tracking_token!=='a'.repeat(64)){
   await route.fulfill({status:404,json:{error:'Pengajuan tidak ditemukan atau kunci pelacakan tidak sesuai.'}});
   return;
  }
  d={request:intake};
 }
 else if(p==='/travel-requests'){
  const status=u.searchParams.get('status'),q=u.searchParams.get('q')?.toLowerCase();
  const match=(!status||intake.status===status)&&(!q||[intake.reference,intake.company_name,intake.nib].some(value=>value.toLowerCase().includes(q)));
  d={requests:match?[intake]:[],total:match?1:0};
 }
 else if(p==='/travel-requests/'+id+'/approve-account'){
  assert.equal(role,'admin');assert.equal(m,'POST');assert.equal(b.version,intake.version);
  if(!b.verification_source)d={needs_verification_source:true};
  else{
   assert.equal(b.verification_source,'https://example.org/official-license');
   intake={...intake,status:'ACCOUNT_CREATED',version:intake.version+1};
   d={request:intake,credentials:{email:intake.contact_email,password:'synthetic-initial-password'}};
  }
 }
 else if(p==='/travel-requests/'+id&&m==='GET')d={request:intake};
 else if(p==='/travel-requests/'+id&&m==='PATCH'){assert.equal(b.version,intake.version);intake={...intake,status:({IN_REVIEW:'IN_REVIEW',SCHEDULE_VISIT:'VISIT_SCHEDULED',NEEDS_REVISION:'NEEDS_REVISION'})[b.action],version:intake.version+1,review_notes:b.notes,visit_at:b.visit_at,visit_location:b.visit_location};d={request:intake}}
 else if(p==='/portal/profile')d={profile:{...user,role:role||'travel'},organization:{name:'Testing Travel',organization_type:'PPIU',region:'Riau'}};
 else if(p==='/portal/pihk-claims'&&m==='GET')d={claims:[]};
 else if(p==='/portal/pihk-claims'&&m==='POST'){
  assert.equal(role,'travel');
  assert.equal(b.license_number,'IZIN-PIHK-001');
  assert.equal(b.license_drive_url,'https://drive.google.com/file/d/permit/view');
  assert.equal(b.guarantee_drive_url,'https://drive.google.com/file/d/guarantee/view');
  assert.deepEqual(Object.keys(b).sort(),['guarantee_drive_url','license_drive_url','license_number']);
  d={claim:{id,reference:'PIHK-RIAU-PIHK',status:'SUBMITTED',version:1,review_notes:'',...b}};
 }
 else if(p==='/data/options')d={companies:[]};
 else if(p==='/data/schedules/kloters'&&m==='GET')d={kloters:['BTH-09']};
 else if(p==='/data/schedules'&&m==='GET')d={schedules:[]};
 else if(p==='/data/schedules'&&m==='POST'){assert.equal(b.departure_at,'2026-12-10T09:00:00+07:00');assert.equal(b.published,true);d={schedule:{...b,id}}}
 else if(p==='/workspace/dashboard')d={dashboard:{role,year:2026,summary:{}}};
 else if(p==='/users')d={users:[]};
 else if(p==='/workspace/notifications')d={notifications:[{id:'91000000-0000-0000-0000-000000000001',message:'Pengajuan pembuatan akun travel menunggu pemeriksaan.',resource:'travel_account_requests',resource_id:id,created_at:'2026-10-26T10:00:00Z',read_at:null}]};
 else if(p==='/settings/contact')d={contact:{configured:false,phone:'',email:'',hours:''}};
 else throw Error('Unexpected intake API '+m+' '+p);
 await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(d)});
 });return {context,page,calls};}
(async()=>{for(let i=0;i<80;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}browser=await chromium.launch({headless:true});
 const g=await scenario(null);
 const driveLink='https://drive.google.com/drive/folders/testing';
 await g.context.addInitScript(value=>{
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>value}});
 },driveLink);
 await g.page.goto(base+'/hubungi-admin');await g.page.getByRole('link',{name:'Ajukan Pembuatan Akun Travel',exact:true}).click();
 assert.equal(await g.page.getByRole('combobox',{name:'Jenis travel',exact:true}).count(),0);
 assert.equal(await g.page.locator('.travel-request-page').evaluate(page=>page.getBoundingClientRect().width===document.documentElement.clientWidth),true);
await g.page.getByLabel('Kepemilikan izin',{exact:true}).selectOption('UNLICENSED');assert.equal(await g.page.getByLabel('Nomor izin terbit *',{exact:true}).count(),0);
 for(const [label,value] of [['Nama perusahaan *','Testing Travel'],['NIB (13 digit) *','0123456789012'],['Alamat kantor *','Uji Coba Riau'],['Kabupaten / kota *','Pekanbaru'],['Nama pimpinan *','Testing Direktur'],['Nama penanggung jawab akun *','Testing Kontak'],['No. HP / WhatsApp *','081234567890'],['Email calon akun admin travel *','testing@example.org'],['NPWP *','Testing NPWP'],['Nomor akta pendirian *','Testing Akta'],['Nama notaris *','Testing Notaris'],['Nomor pengesahan badan hukum *','Testing AHU']])await g.page.getByLabel(label,{exact:true}).fill(value);
 await g.page.getByText(/NIB terdaftar pada direktori: Testing Travel/).waitFor();
 const loginLink=g.page.getByRole('link',{name:'Kembali ke halaman login',exact:true});
 assert.equal(await loginLink.getAttribute('href'),'/masuk');
 const driveInput=g.page.getByLabel('Link folder Google Drive seluruh berkas *',{exact:true});
 const pasteButton=g.page.getByRole('button',{name:'Tempel tautan',exact:true});
 const {inputBox,buttonBox}=await driveInput.evaluate(input=>{const button=input.parentElement.querySelector('button');return {inputBox:input.getBoundingClientRect().toJSON(),buttonBox:button.getBoundingClientRect().toJSON()}});
 assert.ok(buttonBox.x>inputBox.x+inputBox.width/2);
 assert.ok(buttonBox.x+buttonBox.width<=inputBox.x+inputBox.width);
 assert.ok(buttonBox.y>=inputBox.y&&buttonBox.y+buttonBox.height<=inputBox.y+inputBox.height);
 await pasteButton.click();
 assert.equal(await driveInput.inputValue(),driveLink);
 await g.page.getByRole('checkbox').check();await g.page.getByRole('button',{name:'Kirim pengajuan',exact:true}).click();await g.page.getByRole('heading',{name:'Pengajuan tersimpan'}).waitFor();await g.page.getByRole('link',{name:'Buka Cek Status pengajuan'}).click();await g.page.getByRole('heading',{name:'Lacak Pengajuan Akun Travel',exact:true}).waitFor();await g.page.getByLabel('Email pengajuan',{exact:true}).fill(intake.contact_email);await g.page.getByRole('button',{name:'Cek pengajuan akun',exact:true}).click();await g.page.getByRole('heading',{name:'Menunggu pemeriksaan',exact:true}).waitFor();assert.equal(await g.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await g.context.close();
 const legacy=await scenario(null);
 await legacy.page.goto(base+'/cek-status');
 await legacy.page.getByLabel('Nomor referensi',{exact:true}).fill(' '+intake.reference.toLowerCase()+' ');
 assert.equal(await legacy.page.getByLabel('Email pengajuan',{exact:true}).count(),0);
 await legacy.page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
 await legacy.page.getByRole('link',{name:'Lacak Pengajuan Akun Travel',exact:true}).click();
 await legacy.page.getByRole('heading',{name:'Lacak Pengajuan Akun Travel',exact:true}).waitFor();
 assert.equal(await legacy.page.evaluate(()=>window.scrollY),0);
 assert.equal(await legacy.page.getByLabel('Nomor referensi',{exact:true}).inputValue(),intake.reference);
 assert.equal(await legacy.page.getByRole('link',{name:'Kembali ke halaman login',exact:true}).getAttribute('href'),'/masuk');
 assert.equal(await legacy.page.getByRole('button',{name:'Kirim pengajuan',exact:true}).count(),0);
 assert.equal(await legacy.page.getByLabel('Kunci pelacakan',{exact:true}).count(),0);
 await legacy.page.getByLabel('Email pengajuan',{exact:true}).fill('wrong@example.org');
 await legacy.page.getByRole('button',{name:'Cek pengajuan akun',exact:true}).click();
 await legacy.page.getByText('Pengajuan tidak ditemukan. Periksa nomor referensi dan email Anda.',{exact:true}).waitFor();
 assert.equal(await legacy.page.getByRole('heading',{name:'Menunggu pemeriksaan',exact:true}).count(),0);
 await legacy.page.getByLabel('Email pengajuan',{exact:true}).fill(intake.contact_email);
 await legacy.page.getByRole('button',{name:'Cek pengajuan akun',exact:true}).click();
 await legacy.page.getByRole('heading',{name:'Menunggu pemeriksaan',exact:true}).waitFor();
 assert.equal(await legacy.page.getByLabel('Kunci pelacakan',{exact:true}).count(),0);
 assert.equal(legacy.calls.some(x=>x.p==='/travel-requests/track'),false);
 await legacy.page.getByRole('button',{name:'Buka rincian pengajuan (opsional)',exact:true}).click();
 await legacy.page.getByLabel('Kunci pelacakan',{exact:true}).fill('b'.repeat(64));
 await legacy.page.getByRole('button',{name:'Buka rincian',exact:true}).click();
 await legacy.page.getByText('Pengajuan tidak ditemukan atau kunci pelacakan tidak sesuai.',{exact:true}).waitFor();
 await legacy.page.getByLabel('Kunci pelacakan',{exact:true}).fill('a'.repeat(64));
 await legacy.page.getByRole('button',{name:'Buka rincian',exact:true}).click();
 await legacy.page.getByRole('button',{name:'Buka rincian',exact:true}).waitFor({state:'hidden'});
 assert.equal(legacy.calls.some(x=>x.p.startsWith('/consultations/')),false);
 assert.equal(new URL(legacy.page.url()).searchParams.has('tracking_token'),false);
 await legacy.context.close();

 intake={...intake,status:'APPROVED',review_notes:'Testing Private Review'};
 const approved=await scenario(null);
 await approved.page.goto(base+'/pengajuan-akun-travel/lacak?ref='+intake.reference);
 await approved.page.getByLabel('Email pengajuan',{exact:true}).fill(intake.contact_email);
 await approved.page.getByRole('button',{name:'Cek pengajuan akun',exact:true}).click();
 const approval=approved.page.getByRole('article',{name:'Disetujui untuk proses akun'});
 await approval.getByText('Pengajuan disetujui. Admin Kanwil akan membuat akun dan menghubungi Anda melalui kontak pengajuan.',{exact:true}).waitFor();
 assert.equal(await approved.page.getByLabel('Kunci pelacakan',{exact:true}).count(),0);
 assert.equal(await approved.page.getByText('Testing Private Review',{exact:true}).count(),0);
 assert.equal(await approval.getByRole('link',{name:'Hubungi Admin Kanwil',exact:true}).getAttribute('href'),'/hubungi-admin');
 await approval.getByRole('button',{name:'Buka rincian pengajuan (opsional)',exact:true}).click();
 await approval.getByRole('button',{name:'Kembali ke status',exact:true}).click();
 assert.equal(await approved.page.getByLabel('Kunci pelacakan',{exact:true}).count(),0);
 assert.equal(approved.calls.some(x=>x.p==='/travel-requests/track'),false);
 await approved.context.close();
 intake={...intake,status:'SUBMITTED',review_notes:''};


 const o=await scenario('operator');await o.page.goto(base+'/operator/pengajuan-akun-travel');
 await o.page.getByRole('searchbox',{name:'Cari pengajuan'}).fill('Testing Travel');
 await o.page.getByRole('button',{name:'Cari',exact:true}).click();
 await o.page.getByLabel('Filter status pengajuan').selectOption('SUBMITTED');
 await o.page.getByRole('button',{name:'Lihat pengajuan akun',exact:true}).click();
 const review=o.page.getByRole('dialog',{name:'Rincian pengajuan akun'});
 await review.getByRole('heading',{name:intake.reference,exact:true}).waitFor();
 assert.equal(await review.getByRole('option',{name:'Setujui dan buat akun',exact:true}).count(),0);
 await review.getByRole('tab',{name:'Data & berkas',exact:true}).click();
 assert.equal(await review.getByRole('link',{name:'Buka berkas travel'}).getAttribute('href'),driveLink);
 await review.getByRole('tab',{name:'Pemeriksaan',exact:true}).click();
 const replyUrl=await review.getByRole('link',{name:'Kirim WhatsApp ke pemohon',exact:true}).getAttribute('href');
 const message=new URL(replyUrl).searchParams.get('text');
 const trackingUrl=new URL(message.match(/https:\/\/sapahajiriau\.com\/[^\s]+/)[0]);
 assert.equal(trackingUrl.pathname,'/pengajuan-akun-travel/lacak');
 assert.deepEqual([...trackingUrl.searchParams],[['ref',intake.reference]]);
 assert.ok(message.includes('Masukkan email yang digunakan saat mengajukan akun'));
 assert.equal(message.includes('a'.repeat(64)),false);
 await o.page.getByLabel('Catatan pemeriksaan untuk pemohon *').fill('Testing berkas diterima');await o.page.getByRole('button',{name:'Simpan tindakan pengajuan akun'}).click();await review.getByText('Sedang diperiksa',{exact:true}).waitFor();await o.page.getByLabel('Tindakan pengajuan akun',{exact:true}).selectOption('SCHEDULE_VISIT');await o.page.getByLabel('Tanggal dan jam visitasi (WIB)',{exact:true}).fill('2026-12-01T10:00');await o.page.getByLabel('Lokasi visitasi',{exact:true}).fill('Testing kantor travel');await o.page.getByLabel('Catatan pemeriksaan untuk pemohon *').fill('Uji Coba visitasi dijadwalkan');await o.page.getByRole('button',{name:'Simpan tindakan pengajuan akun'}).click();await review.getByText('Visitasi dijadwalkan',{exact:true}).waitFor();
 await review.getByText('Testing kantor travel',{exact:true}).waitFor();
 assert.equal(o.calls.find(x=>x.m==='PATCH'&&x.b?.action==='SCHEDULE_VISIT').b.visit_at,'2026-12-01T10:00:00+07:00');
 await review.getByLabel('Tindakan pengajuan akun',{exact:true}).selectOption('NEEDS_REVISION');
 await review.getByLabel('Catatan pemeriksaan untuk pemohon *').fill('Lengkapi lampiran pengajuan');
 await review.getByRole('tab',{name:'Data & berkas',exact:true}).click();
 await review.getByRole('tab',{name:'Pemeriksaan',exact:true}).click();
 assert.equal(await review.getByLabel('Catatan pemeriksaan untuk pemohon *').inputValue(),'Lengkapi lampiran pengajuan');
 await review.getByRole('button',{name:'Simpan tindakan pengajuan akun'}).click();
 await review.getByText('Perlu perbaikan',{exact:true}).waitFor();
 await review.getByText('Lengkapi lampiran pengajuan',{exact:true}).waitFor();
 await review.getByRole('button',{name:'Tutup rincian',exact:true}).click();
 await review.waitFor({state:'hidden'});
 assert.equal(await o.page.getByRole('searchbox',{name:'Cari pengajuan'}).inputValue(),'Testing Travel');
 assert.equal(await o.page.getByLabel('Filter status pengajuan').inputValue(),'SUBMITTED');
 await o.page.getByText('Tidak ada pengajuan yang sesuai filter.',{exact:true}).waitFor();

 await o.page.goto(base+'/operator/jemaah?tab=schedules');await o.page.getByRole('button',{name:'Tambah Jadwal',exact:true}).click();const editor=o.page.getByRole('dialog');await editor.getByLabel('Kloter',{exact:true}).fill('BTH-09');await editor.getByLabel('Tanggal keberangkatan',{exact:true}).fill('2026-12-10');await editor.getByLabel('Jam (WIB)',{exact:true}).fill('09:00');await editor.getByLabel('Publikasikan jadwal').check();await editor.getByRole('button',{name:'Simpan Jadwal',exact:true}).click();await o.page.getByText('Jadwal tersimpan dengan status Dipublikasikan.',{exact:true}).waitFor();assert.ok(o.calls.some(x=>x.p==='/data/schedules'&&x.m==='POST'));await o.context.close();
 intake={...intake,status:'SUBMITTED',path:'LICENSED',review_notes:''};
 const a=await scenario('admin',false);await a.page.goto(base+'/admin');await a.page.getByRole('heading',{name:'Pengajuan Pembuatan Akun Travel',exact:true}).waitFor();await a.page.getByText('1 pengajuan menunggu pemeriksaan',{exact:true}).waitFor();await a.page.getByRole('button',{name:/^Notifikasi/}).click();await a.page.getByRole('link',{name:'Buka layanan terkait',exact:true}).click();await a.page.getByRole('complementary',{name:'Rincian pengajuan akun'}).getByRole('heading',{name:intake.reference,exact:true}).waitFor();assert.ok(a.page.url().includes('?request='+id));
 await a.page.reload();
 await a.page.getByRole('button',{name:'Setujui dan buat akun',exact:true}).click();
 await a.page.getByLabel('Tautan sumber resmi verifikasi izin *',{exact:true}).fill('https://example.org/official-license');
 await a.page.getByRole('button',{name:'Setujui dan buat akun',exact:true}).click();
 const account=a.page.getByRole('region',{name:'Informasi akun baru'});
 await account.getByText('synthetic-initial-password',{exact:true}).waitFor();
 await a.page.getByRole('button',{name:'Tutup rincian',exact:true}).click();
 assert.equal(await account.count(),0);
 await a.context.close();
 const claim=await scenario('travel');
 await claim.page.goto(base+'/travel/profil');
 await claim.page.getByRole('heading',{name:'Klaim PIHK',exact:true}).waitFor();
 await claim.page.getByLabel('Nomor surat izin PIHK',{exact:true}).fill('IZIN-PIHK-001');
 await claim.page.getByLabel('Link Google Drive surat izin PIHK',{exact:true}).fill('https://drive.google.com/file/d/permit/view');
 await claim.page.getByLabel('Link Google Drive surat bank garansi',{exact:true}).fill('https://drive.google.com/file/d/guarantee/view');
 await claim.page.getByRole('button',{name:'Kirim klaim PIHK',exact:true}).click();
 await claim.page.getByText('Klaim PIHK dikirim. Tunggu pemeriksaan Admin Kanwil.',{exact:true}).waitFor();
 await claim.page.getByText('PIHK-RIAU-PIHK',{exact:true}).waitFor();
 await claim.context.close();console.log('PASS account notifications/deep links, public mobile intake, no-login tracking, operator review/visit and public schedule publishing');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill('SIGTERM')});
