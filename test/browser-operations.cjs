// Feature UI integration uses explicit API contracts; no production data is written.
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{chromium}=require('playwright');
const base='http://127.0.0.1:4174',server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4174'],{env:{...process.env,VITE_API_URL:base+'/api'},stdio:'ignore'});
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),year=new Date().getFullYear();const drive='https://drive.google.com/drive/folders/testing';
const org={id:id(10),name:'Testing Travel',organization_type:'PPIU',nib:'0123456789012',office_address:'Testing Riau'},kbihu={...org,id:id(11),name:'Uji coba KBIHU',organization_type:'KBIHU'};
const person={id:id(20),hajj_year:year,porsi_number:'0000123456',full_name:'Testing Jemaah',phone:'081234567890',gender:'L',birth_date:'1960-01-01',hajj_type:'REGULER',kloter_code:'BTH-09',status:'ACTIVE',version:1,company_id:org.id,kbihu_id:kbihu.id,regional_office_id:null};
let changes=[],reports=[],assignments=[],selection=[],browser;
let snapshots=[{id:id(40),hajj_year:year,stage:'PRE',company_id:null,source_name:'Testing Pre',created_at:'2026-10-01T00:00:00Z'},{id:id(41),hajj_year:year,stage:'DEPARTURE',company_id:null,source_name:'Uji coba Depart',created_at:'2026-10-02T00:00:00Z'}];
const license={id:id(50),reference:'TESTING-IZIN-001',company_name:org.name,application_type:'PPIU',status:'needs_revision',updated_at:'2026-10-01T00:00:00Z',review_notes:'Testing lengkapi nomor surat',form_data:{company_name:org.name,nib:org.nib,office_address:org.office_address,business_field:'Testing Biro',director_name:'Testing Director',license_number:'TEST-001',application_letter_number:'TEST-SURAT',deed_number:'TEST-AKTA',notary_name:'Testing Notary',legal_entity_number:'TEST-KUMHAM',contact_person:'Testing 081234567890',drive_url:drive,declaration:true}};
let kloter={
  id:id(91),reference:'TEST-KLOTER-091',kloter_code:'BTH-09',regions:['Pekanbaru'],flight_number:'SV 5394',
  hajj_year:2026,departure_at:'2026-12-15T00:00:00Z',arrival_at:'2026-12-15T04:00:00Z',
  total_people:350,status:'draft',journey_status:'DEPARTED',created_at:'2026-12-01T00:00:00Z',updated_at:'2026-12-01T00:00:00Z',
};
async function scenario(role,mobile=false,health=false,paginated=false){const user={id:id(1),name:'Testing Account',email:'testing@example.org',role,company_id:org.id,account_provisioned:true,access_version:1},modules=['overview','regular','manifests','licenses','manasik',...(['admin','operator','petugas_haji'].includes(role)?['hajj_staff']:[])];const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000}}),page=await context.newPage(),calls=[],errors=[];page.on('pageerror',e=>errors.push(e.message));await context.addInitScript(user=>{localStorage.setItem('kemenhaj-token','e30.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+86400}))+'.testing');localStorage.setItem('kemenhaj-user',JSON.stringify(user))},user);
await context.route('**/api/**',async route=>{const req=route.request(),u=new URL(req.url()),path=u.pathname.slice(4),method=req.method();let body;try{body=req.postDataJSON()}catch{}calls.push({path,method,body,query:u.search});if(paginated&&path==='/data/pilgrims'&&u.searchParams.get('page')==='2')await new Promise(resolve=>setTimeout(resolve,450));let data={},status=200;
if(path==='/auth/me')data={user};else if(path==='/settings/access/me')data={user,modules,role,company_id:org.id,access_version:1,cache:{scope_key:role+':'+user.id,revision:1,max_age_seconds:30,server_time:new Date().toISOString()}};else if(path==='/workspace/notifications')data={notifications:[]};else if(path==='/data/options')data={companies:[org,kbihu]};else if(path==='/portal/profile')data={organization:org};
else if(path==='/data/pilgrims'&&method==='GET')data=paginated?{entries:[{...person,id:id(100+Number(u.searchParams.get('page')||1)),full_name:u.searchParams.get('q')?'Testing Filter':'Testing Halaman '+(u.searchParams.get('page')||'1')}],total:u.searchParams.get('q')?1:151}:{entries:[person],total:1};else if(path==='/data/pilgrims/'+person.id)data={entry:{...person,person:{id:id(21),version:9,full_name:person.full_name,phone:person.phone,gender:person.gender,birth_date:person.birth_date}}};else if(path.endsWith('/history'))data={history:[]};
else if(path==='/data/pilgrims/'+person.id+'/changes'){assert.equal(body.base_version,1);changes=[{...body,id:id(30),participation_id:person.id,version:1,status:'SUBMITTED',requested_by:user.id,created_at:new Date().toISOString()}];data={request:changes[0]};}
else if(path==='/data/changes')data={requests:changes,total:changes.length};else if(path==='/data/changes/'+id(30)+'/review'){assert.equal(role,'operator');assert.equal(body.version,1);assert.ok(body.notes);changes[0]={...changes[0],status:body.status,version:2};data={request:changes[0]};}
else if(path==='/operations/manifests/meta'){
 const imports=[{id:id(204),source_title:'Testing Data Haji 2027',hajj_year:2027,completed_at:'2027-01-01T00:00:00Z'},{id:id(201),source_title:'Testing Data Haji',hajj_year:2026,completed_at:'2026-09-01T00:00:00Z'},{id:id(202),source_title:'Testing 2025',hajj_year:2025,completed_at:'2025-09-01T00:00:00Z'}].filter(item=>!u.searchParams.get('year')||String(item.hajj_year)===u.searchParams.get('year'));
 const selected=imports.find(item=>item.id===u.searchParams.get('import_id'))||imports[0]||null;
 data={imports,selected,summary:{total:1,unique_porsi:1,male:1,female:0,age_60_plus:0,needs_review:0,regions:['Riau'],kloters:[{code:'BTH-01',total:1}]}};
}
else if(path==='/operations/manifests'){
 const is2027=u.searchParams.get('year')==='2027';
 assert.equal(u.searchParams.get('import_id'),null,'Annual manifest view uses canonical records without requiring an individual import');
 data={entries:[{id:id(203),porsi_number:'0000456789',full_name:is2027?'Testing Jemaah 2027':'Testing Jemaah Haji Historis',region:'Riau',gender:'L',age:55,pilgrim_status:'KAROM',journey_status:null,data_quality:[],group:{kloter_code:'BTH-01'}}],total:1};
}
else if(path==='/operations/manifests/'+id(203))data={entry:{id:id(203),porsi_number:'0000456789',
 full_name:'Testing Jemaah 2027',gender:'L',age:55,region:'Riau',pilgrim_status:'KAROM',journey_status:null,data_quality:[],group:{kloter_code:'BTH-01'}}};
else if(path==='/operations/manifests/preview'){assert.equal(req.headers()['content-type'],'application/octet-stream');data={valid:true,rows:[person],errors:[],total:1,source_name:'testing.xlsx'};}
else if(path==='/operations/manifests/import'){assert.equal(body.confirm,true);assert.equal(body.hajj_year,2027);assert.equal(body.rows.length,1);data={import_id:id(204),total:1,already_imported:false};}
else if(path==='/data/manifests/preview'){assert.equal(req.headers()['content-type'],'application/octet-stream');data={valid:true,rows:[person],errors:[],total:1,identity_conflicts:[],source_name:'testing.xlsx'};}
else if(path==='/data/manifests'&&method==='POST'){assert.equal(body.confirm,true);assert.equal(body.stage,'RETURN');assert.equal(body.rows.length,1);const snapshot={...snapshots[0],id:id(42),stage:'RETURN',source_name:body.source_name};snapshots=[...snapshots,snapshot];data={snapshot};}
else if(path==='/data/manifests')data={snapshots};else if(path.includes('/compare/'))data={before_count:1,after_count:1,difference:0,changes:[{porsi_number:person.porsi_number,type:'IDENTITY_REVIEW',fields:['full_name'],before:{...person},after:{...person,full_name:'Uji coba Pengganti'}}]};else if(path.startsWith('/data/manifests/'))data={snapshot:snapshots.find(s=>path.endsWith(s.id)),rows:[{data:person,requires_identity_review:false}]};
else if(path==='/hajj-staff/admin/options')data={staff:[{id:user.id,name:user.name,email:user.email,account_provisioned:true}],selections:selection,groups:[{id:id(60),kloter_code:'BTH-09',import:{hajj_year:year,source_title:'Testing Source'}}]};
else if(path.startsWith('/hajj-staff/selections/')){assert.equal(role,'admin');assert.ok(body.verified);selection=[{...body,user_id:user.id}];data={selection:selection[0]};}
else if(path==='/hajj-staff/assignments'&&method==='POST'){assert.equal(body.hajj_year,year);assert.equal(body.can_view_health,true);assert.equal(body.starts_at,year+'-11-01T02:00:00.000Z');assignments=[{...body,id:id(70),revoked_at:null,group:{kloter_code:'BTH-09'}}];data={assignment:assignments[0]};}
else if(path.startsWith('/hajj-staff/assignments/')&&method==='DELETE'){assignments[0].revoked_at=new Date().toISOString();data={assignment:assignments[0]};}
else if(path==='/hajj-staff/assignments')data={assignments};
else if(path==='/workspace/hajj-live/pilgrims'&&method==='GET')data={entries:[{id:person.id,porsi_number:person.porsi_number,full_name:person.full_name,kloter_code:'BTH-09',hajj_year:year}],total:1};
else if(path==='/workspace/hajj-live/conditions'&&method==='GET')data={reports:[{id:id(80),porsi_number:person.porsi_number,full_name:person.full_name,kloter_code:'BTH-09',hajj_year:year,category:'ILL',occurred_at:'2026-01-01T00:00:00Z',location:'Testing Makkah',status:'OPEN',version:1,detail_allowed:health,...(health?{details:'Testing health detail',initial_action:'Uji coba penanganan',followups:[],evidence_url:drive}:{})}],total:1};
else if(path==='/workspace/hajj-live/conditions'&&method==='POST'){assert.equal(body.porsi_number,person.porsi_number);assert.equal(body.hajj_year,year);assert.equal(body.details,'Testing kondisi');assert.ok(body.occurred_at.endsWith('Z'));data={report:{id:id(81),...body}};}
else if(path.startsWith('/workspace/hajj-live/conditions/')&&method==='PATCH'){assert.equal(body.version,1);assert.equal(body.status,'RESOLVED');data={report:{version:2,status:'RESOLVED',followups:[{at:new Date().toISOString(),status:'RESOLVED',response:body.response}]}};}
else if(path==='/workspace/hajj-live/transfers'&&method==='GET')data={transfers:[],total:0};
else if(path==='/operations/returns'&&method==='GET')data={reports:[kloter]};
else if(path==='/operations/returns/'+kloter.id&&method==='GET')data={report:kloter};
else if(path==='/operations/returns/'+kloter.id&&method==='PATCH'){
  assert.equal(body.flight_number,'SV 5395');
  kloter={...kloter,...body,updated_at:'2026-12-16T01:00:00Z'};
  data={report:kloter};
}
else if(path==='/operations/returns/'+kloter.id+'/journey'&&method==='PATCH'){
  assert.equal(body.updated_at,kloter.updated_at);
  assert.equal(body.confirmed_arrived,body.journey_status==='CLOSED');
  kloter={...kloter,journey_status:body.journey_status,return_notes:body.return_notes,updated_at:'2026-12-16T02:00:00Z',
    journey_history:[{state:body.journey_status,at:'2026-12-16T02:00:00Z',actor_name:'Petugas Pengujian'}]};
  data={report:kloter};
}
else if(path==='/portal/manasik'&&method==='POST'){assert.equal(body.category,'KECAMATAN');assert.equal(body.sessions.length,2);assert.equal(body.sessions[1].participant_count,23);assert.ok(body.sessions.every(s=>s.subdistrict==='Testing Kecamatan'&&s.starts_at.endsWith('Z')));reports=[{id:id(90),reference:'TESTING-MANASIK',status:'SUBMITTED',updated_at:'2026-01-01T00:00:00Z',attendance_count:46,unique_participants:null,form_data:body}];data={report:reports[0]};}
else if(path==='/portal/manasik')data={reports};
else if(path==='/portal/licenses/options')data={companies:[org,kbihu]};else if(path==='/portal/licenses')data={applications:[license]};else if(path==='/portal/licenses/'+license.id&&method==='GET')data={application:license,history:[],drive_url:drive};else if(path==='/portal/licenses/'+license.id&&method==='PATCH'){assert.equal(body.updated_at,license.updated_at);if(role==='travel'){assert.equal(body.nib,org.nib);assert.equal(body.declaration,true);assert.ok(body.drive_url)}else assert.equal(body.status,'forwarded');data={application:{...license,status:'submitted'}};}
else{status=404;data={error:'Unexpected contract '+method+' '+path};}
await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});});return {page,context,calls,errors};}
async function close(s){assert.deepEqual(s.errors,[]);await s.context.close()}
async function run(){for(let i=0;i<100;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const fast=await scenario('travel',true,false,true);
await fast.page.goto(base+'/travel/jemaah');
await fast.page.locator('.pilgrim-mobile-list').getByText('Testing Halaman 1',{exact:true}).waitFor();
const initialReads=fast.calls.filter(c=>c.path==='/data/pilgrims'&&c.method==='GET').length;
await fast.page.getByRole('button',{name:'Cari jemaah'}).click();
await fast.page.waitForTimeout(150);
assert.equal(fast.calls.filter(c=>c.path==='/data/pilgrims'&&c.method==='GET').length,initialReads,'Mencari tanpa perubahan tidak meminta ulang');
await fast.page.getByRole('button',{name:'Berikutnya'}).click();
await fast.page.getByText('Memuat halaman 2… Hasil sebelumnya ditampilkan sementara.').waitFor();
assert.ok(await fast.page.locator('.pilgrim-mobile-list').getByText('Testing Halaman 1',{exact:true}).count()>0,'Hasil lama tetap terlihat selama halaman baru dimuat');
await fast.page.locator('.pilgrim-mobile-list').getByText('Testing Halaman 2',{exact:true}).waitFor();
await fast.page.getByLabel('Ke halaman').fill('4');
await fast.page.getByRole('button',{name:'Buka halaman'}).click();
await fast.page.locator('.pilgrim-mobile-list').getByText('Testing Halaman 4',{exact:true}).waitFor();
assert.ok(fast.calls.some(c=>c.path==='/data/pilgrims'&&c.query.includes('page=4')&&c.query.includes('size=50')),'Loncat halaman memakai pagination API');
await fast.page.getByLabel('Nama / nomor porsi').fill('00001234');
await fast.page.getByRole('button',{name:'Cari jemaah'}).click();
await fast.page.locator('.pilgrim-mobile-list').getByText('Testing Filter',{exact:true}).waitFor();
assert.ok(fast.calls.some(c=>c.path==='/data/pilgrims'&&c.query.includes('q=00001234')&&c.query.includes('page=1')),'Filter server kembali ke halaman pertama');
await close(fast);
const t=await scenario('travel',true);await t.page.goto(base+'/travel/jemaah');await t.page.getByRole('button',{name:'Lihat jemaah',exact:true}).click();await t.page.getByRole('button',{name:'Ajukan perubahan data'}).click();await t.page.getByLabel('Jenis perubahan',{exact:true}).selectOption('REPLACEMENT');await t.page.getByLabel('Nama jemaah *',{exact:true}).fill('Uji coba Pengganti');await t.page.getByLabel('Alasan perubahan *').fill('Testing penggantian jemaah');await t.page.getByRole('button',{name:'Kirim pengajuan perubahan',exact:true}).click();await t.page.getByText('Pengajuan dikirim.',{exact:false}).waitFor();assert.equal(t.calls.some(c=>c.method==='POST'&&c.path==='/data/pilgrims'),false);await close(t);
const o=await scenario('operator');await o.page.goto(base+'/operator/jemaah');await o.page.getByRole('button',{name:'Pengajuan perubahan',exact:true}).click();await o.page.getByRole('button',{name:'Buka pengajuan',exact:true}).click();const reviewPanel=o.page.getByRole('dialog',{name:'Testing Jemaah'});
const diff=reviewPanel.getByRole('region',{name:'Perbandingan perubahan jemaah'});
await diff.getByText('Data saat ini',{exact:true}).first().waitFor();
await diff.getByText('Uji coba Pengganti',{exact:true}).waitFor();assert.equal(await o.page.getByRole('button',{name:'Simpan hasil pemeriksaan'}).isEnabled(),false);await o.page.getByLabel('Hasil pemeriksaan').selectOption('APPROVED');await o.page.getByLabel('Catatan pemeriksaan *').fill('Testing identitas telah diperiksa');await o.page.getByRole('checkbox',{name:/Saya sudah membandingkan data saat ini/}).check();await o.page.getByRole('button',{name:'Simpan hasil pemeriksaan'}).click();await o.page.getByText('Pemeriksaan disimpan.',{exact:true}).waitFor();assert.equal(changes[0].status,'APPROVED');await close(o);
const yearly=await scenario('admin');
await yearly.page.goto(base+'/admin/jemaah?year=2026');
await yearly.page.getByRole('cell',{name:/Testing Jemaah Haji Historis/}).waitFor();
assert.equal(await yearly.page.getByLabel('Tahun',{exact:true}).inputValue(),'2026');
assert.equal(await yearly.page.getByRole('columnheader',{name:'Peran'}).count(),1);
assert.equal(await yearly.page.getByRole('columnheader',{name:'Status perjalanan'}).count(),1);
await yearly.page.getByRole('cell',{name:'Belum dikonfirmasi',exact:true}).waitFor();
assert.equal(await yearly.page.getByRole('button',{name:/Pramanifest sumber lama|Manifest lama|Manifest baru/}).count(),0);
await yearly.page.getByLabel('Tahun',{exact:true}).selectOption('2027');
await yearly.page.getByText('Testing Jemaah 2027',{exact:true}).first().waitFor();
assert.ok(yearly.calls.some(c=>c.path==='/operations/manifests'&&c.query.includes('year=2027')),'Tahun 2027 memakai tabel manifest yang sama');
assert.equal(await yearly.page.getByText('Testing Jemaah Haji Historis',{exact:true}).count(),0,'Data tahun 2026 tidak ditampilkan pada 2027');
await yearly.page.setViewportSize({width:390,height:844});
const mobileManifest=yearly.page.getByRole('list',{name:'Hasil pencarian manifest'});
await mobileManifest.getByText('Testing Jemaah 2027',{exact:true}).waitFor();
await yearly.page.getByRole('searchbox',{name:'Nama / nomor porsi'}).fill('0000456789');
await Promise.all([
 yearly.page.waitForResponse(response=>response.url().includes('/operations/manifests?')&&new URL(response.url()).searchParams.get('q')==='0000456789'),
 yearly.page.getByRole('button',{name:'Cari',exact:true}).click(),
]);
const manifestDetails=mobileManifest.getByRole('button',{name:'Rincian'});
await manifestDetails.click();
const manifestDialog=yearly.page.getByRole('dialog',{name:'Testing Jemaah 2027'});
await manifestDialog.getByText(/Porsi 0000456789/).waitFor();
assert.ok(await manifestDialog.evaluate(dialog=>dialog.scrollWidth<=dialog.clientWidth));
await yearly.page.keyboard.press('Escape');
await manifestDialog.waitFor({state:'hidden'});
assert.equal(await yearly.page.getByRole('searchbox',{name:'Nama / nomor porsi'}).inputValue(),'0000456789');
assert.ok(await manifestDetails.evaluate(button=>button===document.activeElement));
await close(yearly);
const m=await scenario('admin');await m.page.goto(base+'/admin/jemaah?year=2027');await m.page.getByRole('button',{name:'Impor & verifikasi'}).click();await m.page.getByLabel('Pilih file .xls / .xlsx').setInputFiles({name:'testing.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from('PK testing mocked preview')});await m.page.getByText('Pratinjau · testing.xlsx',{exact:true}).waitFor();assert.equal(await m.page.getByRole('button',{name:'Simpan manifest 2027'}).isDisabled(),true);await m.page.getByRole('checkbox',{name:'Saya telah memeriksa bahwa data ini untuk tahun haji 2027.'}).check();await m.page.getByRole('button',{name:'Simpan manifest 2027'}).click();await m.page.getByText('Berhasil menyimpan 1 jemaah ke manifest tahun 2027.').waitFor();assert.ok(m.calls.some(c=>c.path==='/operations/manifests/import'&&c.method==='POST'));await m.page.getByRole('button',{name:'Lihat daftar jemaah'}).click();await m.page.getByRole('cell',{name:/Testing Jemaah 2027/}).waitFor();await close(m);
const a=await scenario('admin');await a.page.goto(base+'/admin/penugasan');await a.page.getByLabel('Pilih akun Petugas Haji').selectOption(id(1));await a.page.getByLabel('Kloter *',{exact:true}).selectOption(id(60));await a.page.getByLabel('Mulai tugas (WIB) *').fill(year+'-11-01T09:00');await a.page.getByLabel('Akhir tugas (WIB) *').fill(year+'-12-01T09:00');await a.page.getByRole('checkbox',{name:'Boleh melihat rincian kesehatan dan tindak lanjut jemaah'}).check();await a.page.getByRole('button',{name:'Simpan penugasan kloter'}).click();await a.page.getByText('Penugasan kloter berhasil disimpan.',{exact:true}).waitFor();a.page.once('dialog',d=>d.accept());await a.page.getByRole('button',{name:'Cabut',exact:true}).click();await a.page.getByText('Dicabut',{exact:true}).waitFor();await close(a);
const hidden=await scenario('petugas_haji',true,false);await hidden.page.goto(base+'/petugas-haji/kondisi-jemaah');await hidden.page.getByRole('button',{name:'Lihat',exact:true}).click();await hidden.page.getByText('Detail kesehatan dibatasi oleh penugasan petugas.',{exact:false}).waitFor();assert.equal(await hidden.page.getByLabel('Tindak lanjut',{exact:true}).count(),0);await close(hidden);
const p=await scenario('petugas_haji',true,true);await p.page.goto(base+'/petugas-haji/kondisi-jemaah');await p.page.getByRole('button',{name:'Buat laporan kondisi'}).click();await p.page.getByLabel('Cari jemaah dari manifest (nama / porsi)').fill('Testing');await p.page.getByRole('button',{name:'Cari jemaah',exact:true}).click();await p.page.getByLabel('Pilih jemaah').selectOption(person.id);await p.page.getByLabel('Lokasi',{exact:true}).fill('Testing Makkah');await p.page.getByLabel('Rincian kondisi',{exact:true}).fill('Testing kondisi');await p.page.getByLabel('Penanganan awal',{exact:true}).fill('Uji coba penanganan');await p.page.getByRole('button',{name:'Simpan kondisi',exact:true}).click();await p.page.getByText('Laporan kondisi tersimpan.',{exact:true}).waitFor();await p.page.getByRole('button',{name:'Lihat',exact:true}).click();await p.page.getByRole('combobox',{name:'Status',exact:true}).last().selectOption('RESOLVED');await p.page.getByLabel('Tindak lanjut',{exact:true}).fill('Testing kondisi membaik');await p.page.getByRole('button',{name:'Simpan tindak lanjut'}).click();await p.page.getByText('Tindak lanjut tersimpan.',{exact:true}).waitFor();await close(p);
const k=await scenario('kabkota',true);await k.page.goto(base+'/kabkota/manasik');await k.page.getByRole('button',{name:'Buat laporan manasik',exact:true}).click();await k.page.getByLabel('Nama kegiatan *').fill('Testing manasik multi lokasi');await k.page.getByLabel('Kategori manasik').selectOption('KECAMATAN');await k.page.getByRole('button',{name:'Tambah sesi / lokasi'}).click();for(let i=0;i<2;i++){const s=k.page.locator('fieldset.manasik-session').nth(i);for(const label of ['Kabupaten / kota *','Kecamatan *','Tempat kegiatan *','Alamat lengkap *','Nama pembimbing *'])await s.getByLabel(label,{exact:true}).fill(label==='Kecamatan *'?'Testing Kecamatan':'Testing '+label);await s.getByLabel('Mulai sesi (WIB) *').fill(year+'-11-0'+(i+1)+'T09:00');await s.getByLabel('Selesai sesi (WIB) *').fill(year+'-11-0'+(i+1)+'T10:00');await s.getByLabel('Jumlah kehadiran sesi *').fill('23');await s.getByLabel('Link Google Drive dokumentasi sesi *').fill(drive)}await k.page.getByRole('button',{name:'Kirim laporan manasik',exact:true}).click();await k.page.getByText('Laporan manasik dikirim.',{exact:true}).waitFor();await k.page.getByRole('button',{name:'Lihat laporan manasik',exact:true}).click();assert.equal(await k.page.getByRole('link',{name:/Buka dokumentasi sesi/}).count(),2);await k.page.getByText('Belum dihitung tanpa identitas peserta',{exact:false}).waitFor();await close(k);
const l=await scenario('travel',true);await l.page.goto(base+'/travel/perizinan');await l.page.waitForURL(base+'/travel');assert.equal(await l.page.getByRole('link',{name:'Pengajuan Perizinan',exact:true}).count(),0);assert.equal(await l.page.getByRole('button',{name:'Lihat pengajuan',exact:true}).count(),0);await close(l);
const snapshotMobile=await scenario('travel',true);
await snapshotMobile.page.goto(base+'/travel/jemaah?tab=manifest&year='+year);
await snapshotMobile.page.getByLabel('Pilih versi manifest').selectOption(id(40));
await snapshotMobile.page.getByLabel('Manifest pembanding').selectOption(id(41));
await snapshotMobile.page.getByRole('button',{name:'Bandingkan dua manifest'}).click();
const comparison=snapshotMobile.page.getByRole('list',{name:'Perbedaan manifest'});
await comparison.getByText('Sebelum',{exact:true}).waitFor();
await comparison.getByText('Uji coba Pengganti',{exact:true}).waitFor();
assert.ok(await comparison.evaluate(list=>list.scrollWidth<=list.clientWidth));
await close(snapshotMobile);

const returns=await scenario('admin');
await returns.page.goto(base+'/admin/laporan-kloter');
const register=returns.page.getByRole('region',{name:'Daftar laporan kloter'});
await register.getByRole('searchbox',{name:'Cari laporan'}).fill('tidak cocok');
await register.getByText('Tidak ada laporan yang cocok dengan filter.').waitFor();
await register.getByRole('searchbox',{name:'Cari laporan'}).fill('Pekanbaru');
await register.getByRole('link',{name:'Buka laporan BTH-09'}).click();
await returns.page.getByRole('heading',{name:'Kloter BTH-09',exact:true}).waitFor();
const stage=returns.page.getByRole('complementary',{name:'Tahap perjalanan kloter'});
assert.equal(await stage.locator('[aria-current="step"]').innerText(),'Sudah berangkat');
await returns.page.getByRole('region',{name:'Ringkasan kloter'}).getByText(/11[.:]00/).waitFor();
await returns.page.getByLabel('Nomor penerbangan',{exact:true}).fill('SV 5395');
assert.equal(await stage.getByRole('button',{name:'Simpan proses kepulangan'}).isDisabled(),true);
await returns.page.getByRole('button',{name:'Simpan laporan',exact:true}).click();
await returns.page.getByText('Laporan tersimpan.',{exact:true}).waitFor();
await stage.getByLabel('Catatan kendala / kondisi khusus').fill('Koordinasi debarkasi');
await stage.getByRole('button',{name:'Simpan proses kepulangan'}).click();
await stage.locator('[aria-current="step"]').getByText('Kepulangan dengan catatan',{exact:true}).waitFor();
await returns.page.getByRole('link',{name:'Kembali ke daftar'}).click();
await register.getByRole('link',{name:'Buka laporan BTH-09'}).waitFor();
assert.equal(await register.getByRole('searchbox',{name:'Cari laporan'}).inputValue(),'Pekanbaru');
await close(returns);

const mobileReturns=await scenario('admin',true);
await mobileReturns.page.goto(base+'/admin/laporan-kloter');
const card=mobileReturns.page.locator('.kloter-list > li');
await card.getByRole('link',{name:'Buka laporan BTH-09'}).click();
const mobileStage=mobileReturns.page.getByRole('complementary',{name:'Tahap perjalanan kloter'});
await mobileStage.locator('.kloter-note').getByText('Koordinasi debarkasi',{exact:false}).waitFor();
assert.ok(await mobileReturns.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
mobileReturns.page.once('dialog',dialog=>dialog.accept());
await mobileStage.getByRole('button',{name:'Konfirmasi Sudah Pulang'}).click();
await mobileStage.getByText('Perjalanan selesai.',{exact:true}).waitFor();
assert.equal(await mobileReturns.page.getByLabel('Nomor penerbangan',{exact:true}).isDisabled(),true);
await mobileStage.getByText('Riwayat perjalanan (1)',{exact:true}).click();
await mobileStage.getByText('Petugas Pengujian',{exact:false}).waitFor();
await close(mobileReturns);
console.log('PASS operational flows, including the kloter register and stage changes: scoped pilgrim replacement/review, Excel confirmation/comparison, staff selection/assignment/revocation, health restrictions/report/follow-up, mobile multi-location manasik, Travel licensing correctly removed from external account navigation.');}
run().catch(async e=>{console.error(e);if(browser)for(const c of browser.contexts())for(const p of c.pages())console.error('FAIL PAGE',p.url(),await p.locator('body').innerText().catch(()=>''));process.exitCode=1}).finally(async()=>{await browser?.close();server.kill('SIGTERM')});
