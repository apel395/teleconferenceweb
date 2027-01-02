// Focused browser regression for PPIU-only intake and PIHK upgrade claims against mocked API contracts.
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{chromium}=require('playwright');
const base='http://127.0.0.1:4179',server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4179'],{env:{...process.env,VITE_API_URL:base+'/api'},stdio:'ignore'});
const companyId='60000000-0000-0000-0000-000000000001',claimId='70000000-0000-0000-0000-000000000001';
let browser;
async function scenario(role,{organization_type='PPIU',claims=[],mobile=true}={}){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:960}}),page=await context.newPage(),calls=[];page.on('pageerror',e=>{throw e});
 const user={id:'10000000-0000-0000-0000-000000000001',name:'Testing User',email:'testing@example.org',role,company_id:companyId,account_provisioned:true,access_version:1};
 if(role)await context.addInitScript(user=>{localStorage.setItem('kemenhaj-token','e30.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+86400}))+'.testing');localStorage.setItem('kemenhaj-user',JSON.stringify(user))},user);
 let org={id:companyId,name:'Testing PPIU',organization_type,nib:'0123456789012'};
 let rows=claims.map(c=>({company_id:companyId,company_name:org.name,nib:org.nib,created_at:'2026-12-30T01:00:00.000Z',updated_at:'2026-12-30T01:00:00.000Z',reviewed_at:null,review_notes:'',...c}));
 await context.route('**/api/**',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname.slice(4),m=req.method();let b;try{b=req.postDataJSON()}catch{}calls.push({p,m,b});let d={};
  if(p==='/settings/access/me')d={user,role,company_id:companyId,modules:['overview','licenses'],access_version:1,cache:{scope_key:'testing',revision:1,max_age_seconds:30,server_time:new Date().toISOString()}};
  else if(p==='/workspace/notifications')d={notifications:[]};
  else if(p==='/portal/profile')d={profile:{name:user.name,role,email:user.email},organization:org};
  else if(p==='/portal/pihk-claims'&&m==='GET')d={claims:rows};
  else if(p==='/portal/pihk-claims'&&m==='POST'){
   assert.equal(role,'travel');assert.deepEqual(Object.keys(b).sort(),['guarantee_drive_url','license_drive_url','license_number']);
   const claim={id:claimId,reference:'PIHK-ABCDEF123456',company_id:companyId,company_name:org.name,nib:org.nib,status:'SUBMITTED',version:1,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),review_notes:'',reviewed_at:null,...b};
   rows=[claim];d={claim};
  }else if(p==='/portal/pihk-claims/'+claimId+'/review'&&m==='PATCH'){
   assert.equal(role,'admin');assert.equal(b.version,rows[0].version);
   assert.ok(['APPROVE','NEEDS_REVISION'].includes(b.action));
   const latest={...rows[0],status:b.action==='APPROVE'?'APPROVED':'NEEDS_REVISION',version:rows[0].version+1,
    review_notes:b.notes,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()};
   rows=[latest,...rows.slice(1)];
   if(b.action==='APPROVE')org={...org,organization_type:'PIHK'};
   d={claim:latest};
  }else if(p==='/portal/pihk-claims/'+claimId&&m==='PATCH'){
   assert.equal(role,'travel');assert.equal(b.version,rows[0].version);
   assert.deepEqual(Object.keys(b).sort(),['guarantee_drive_url','license_drive_url','license_number','version']);
   rows=[{...rows[0],...b,status:'SUBMITTED',version:rows[0].version+1,updated_at:new Date().toISOString()}];d={claim:rows[0]};
  }else if(p==='/settings/contact')d={contact:{configured:false,phone:'',email:'',hours:''}};
  else if(p==='/data/options')d={companies:[]};
  else throw Error('Unexpected PIHK API '+m+' '+p);
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(d)});
 });
 return {context,page,calls,get organization(){return org}};
}
async function assertAccessibleIcons(page){for(const button of await page.locator('button.icon-btn').all()){assert.ok(await button.getAttribute('aria-label'),'icon button has aria-label');assert.ok(await button.getAttribute('title'),'icon button has title');}}
(async()=>{
 for(let i=0;i<80;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,250))}
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});

 // New public intake shows only PPIU; PIHK is an upgrade after registration.
 const g=await scenario(null);await g.page.goto(base+'/pengajuan-akun-travel');await g.page.getByRole('heading',{name:'Pengajuan Akun Travel',exact:true}).waitFor();
 assert.equal(await g.page.getByRole('combobox',{name:'Jenis travel',exact:true}).count(),0);
 assert.equal(await g.page.getByRole('option',{name:/PIHK/}).count(),0);
 assert.match(await g.page.locator('.travel-request-heading').innerText(),/khusus PPIU/);await g.context.close();

 // A registered PPIU submits exactly the three PIHK evidence fields.
 const t=await scenario('travel');await t.page.goto(base+'/travel/klaim-pihk');const tc=t.page.locator('.dash-content');await tc.getByRole('heading',{name:'Klaim PIHK',exact:true}).waitFor();
 await tc.getByLabel('Nomor surat izin PIHK *',{exact:true}).fill('PIHK-001/2026');await tc.getByLabel('Link Google Drive surat izin PIHK *',{exact:true}).fill('https://drive.google.com/file/d/pihk-license/view');await tc.getByLabel('Link Google Drive surat bank garansi *',{exact:true}).fill('https://drive.google.com/file/d/bank-guarantee/view');
 await assertAccessibleIcons(t.page);await tc.getByRole('button',{name:'Kirim klaim PIHK',exact:true}).click();
 await tc.getByText('Klaim PIHK dikirim. Tunggu pemeriksaan Admin Kanwil.',{exact:true}).waitFor();await tc.getByRole('heading',{name:'Klaim PIHK sedang diproses',exact:true}).waitFor();await tc.getByText('PIHK-ABCDEF123456',{exact:true}).first().waitFor();
 assert.equal(t.calls.filter(c=>c.p==='/portal/pihk-claims'&&c.m==='POST').length,1);assert.equal(await t.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await t.context.close();

 // Admin Kanwil reviews and approves, upgrading the organization to PIHK.
 const a=await scenario('admin',{mobile:false,claims:[{id:claimId,reference:'PIHK-ADMIN123456',license_number:'PIHK-001/2026',license_drive_url:'https://drive.google.com/file/d/pihk-license/view',guarantee_drive_url:'https://drive.google.com/file/d/bank-guarantee/view',status:'SUBMITTED',version:1}]});
 await a.page.goto(base+'/admin/klaim-pihk');await a.page.getByRole('heading',{name:'Klaim Kenaikan PIHK',exact:true}).waitFor();assert.equal(await a.page.getByRole('button',{name:'Kirim klaim PIHK',exact:true}).count(),0);
 await a.page.getByRole('button',{name:'Lihat klaim PIHK-ADMIN123456',exact:true}).click();
 const desk=a.page.getByRole('complementary',{name:'Rincian klaim PIHK'});
 await desk.getByRole('heading',{name:'PIHK-ADMIN123456',exact:true}).waitFor();
 assert.equal(await desk.getByRole('link',{name:'Buka surat izin PIHK'}).getAttribute('href'),'https://drive.google.com/file/d/pihk-license/view');
 assert.equal(await desk.getByRole('link',{name:'Buka surat bank garansi'}).getAttribute('href'),'https://drive.google.com/file/d/bank-guarantee/view');
 await desk.getByLabel('Tindakan pemeriksaan klaim',{exact:true}).selectOption('APPROVE');
 await desk.getByRole('button',{name:'Simpan pemeriksaan klaim',exact:true}).click();
 await a.page.getByText('Klaim PIHK disetujui. Organisasi kini terdaftar sebagai PIHK.',{exact:true}).waitFor();assert.equal(a.organization.organization_type,'PIHK');await assertAccessibleIcons(a.page);await a.context.close();

 // On mobile, a revision requires notes and the active filters survive closing the detail.
 const review=await scenario('admin',{claims:[
  {id:claimId,reference:'PIHK-REVISI',license_number:'PIHK-002',license_drive_url:'https://drive.google.com/file/d/pihk-license/view',
   guarantee_drive_url:'https://drive.google.com/file/d/bank-guarantee/view',status:'SUBMITTED',version:1},
  {id:'70000000-0000-0000-0000-000000000002',reference:'PIHK-ARSIP',license_number:'PIHK-003',status:'REJECTED',version:2},
 ]});
 await review.page.goto(base+'/admin/klaim-pihk');
 await review.page.getByRole('searchbox',{name:'Cari klaim PIHK'}).fill('PIHK-REVISI');
 await review.page.getByLabel('Filter status klaim PIHK').selectOption('SUBMITTED');
 assert.equal(await review.page.getByRole('button',{name:'Lihat klaim PIHK-ARSIP'}).count(),0);
 await review.page.getByRole('button',{name:'Lihat klaim PIHK-REVISI'}).click();
 const mobile=review.page.getByRole('dialog',{name:'Rincian klaim PIHK'});
 await mobile.getByLabel('Tindakan pemeriksaan klaim').selectOption('NEEDS_REVISION');
 const save=mobile.getByRole('button',{name:'Simpan pemeriksaan klaim'});
 assert.equal(await save.isDisabled(),true);
 await mobile.getByLabel('Catatan pemeriksaan *',{exact:true}).fill('Perbarui surat bank garansi.');
 await save.click();
 await mobile.getByText('Tindakan pemeriksaan klaim PIHK disimpan.',{exact:true}).waitFor();
 await mobile.getByText('Perbarui surat bank garansi.',{exact:true}).waitFor();
 assert.equal(review.calls.filter(c=>c.m==='PATCH').length,1);
 await mobile.getByRole('button',{name:'Tutup rincian klaim'}).click();
 await mobile.waitFor({state:'hidden'});
 assert.equal(await review.page.getByRole('searchbox',{name:'Cari klaim PIHK'}).inputValue(),'PIHK-REVISI');
 assert.equal(await review.page.getByLabel('Filter status klaim PIHK').inputValue(),'SUBMITTED');
 await review.page.getByText('Tidak ada klaim yang sesuai filter.',{exact:true}).waitFor();
 assert.equal(await review.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await review.context.close();

 // Operator Kanwil can view incoming claims read-only when the licenses module is granted.
 const op=await scenario('operator',{claims:[{id:claimId,reference:'PIHK-OPERATOR123',license_number:'PIHK-001/2026',license_drive_url:'https://drive.google.com/file/d/pihk-license/view',guarantee_drive_url:'https://drive.google.com/file/d/bank-guarantee/view',status:'SUBMITTED',version:1}]});
 await op.page.goto(base+'/operator/klaim-pihk');const oc=op.page.locator('.dash-content');await oc.getByRole('heading',{name:'Klaim Kenaikan PIHK',exact:true}).waitFor();assert.equal(await oc.getByRole('button',{name:'Kirim klaim PIHK',exact:true}).count(),0);
 await oc.getByRole('button',{name:'Lihat klaim PIHK-OPERATOR123',exact:true}).click();
 const operatorDetail=op.page.getByRole('dialog',{name:'Rincian klaim PIHK'});
 await operatorDetail.getByRole('heading',{name:'PIHK-OPERATOR123',exact:true}).waitFor();
 await operatorDetail.getByRole('link',{name:'Buka surat bank garansi'}).waitFor();
 assert.equal(await operatorDetail.getByLabel('Tindakan pemeriksaan klaim',{exact:true}).count(),0);
 assert.equal(await operatorDetail.getByRole('button',{name:'Simpan pemeriksaan klaim',exact:true}).count(),0);
 await op.context.close();

 // Requested revision can be corrected and resubmitted by the travel account.
 const r=await scenario('travel',{claims:[{id:claimId,reference:'PIHK-REVISION123',license_number:'PIHK-002/2026',license_drive_url:'https://drive.google.com/file/d/pihk-license/view',guarantee_drive_url:'https://drive.google.com/file/d/bank-guarantee-old/view',status:'NEEDS_REVISION',version:2,review_notes:'Perbaiki tautan bank garansi'}]});
 await r.page.goto(base+'/travel/klaim-pihk');await r.page.getByRole('heading',{name:'Klaim PIHK perlu perbaikan',exact:true}).waitFor();await r.page.getByRole('button',{name:'Perbaiki klaim PIHK',exact:true}).click();await r.page.getByRole('heading',{name:'Perbaiki klaim PIHK-REVISION123',exact:true}).waitFor();await r.page.getByText('Catatan Admin Kanwil: Perbaiki tautan bank garansi',{exact:true}).waitFor();
 await r.page.getByLabel('Link Google Drive surat bank garansi *',{exact:true}).fill('https://drive.google.com/file/d/bank-guarantee-new/view');await r.page.getByRole('button',{name:'Kirim perbaikan klaim',exact:true}).click();await r.page.getByText('Perbaikan klaim PIHK dikirim. Tunggu pemeriksaan Admin Kanwil.',{exact:true}).waitFor();assert.ok(r.calls.some(c=>c.p==='/portal/pihk-claims/'+claimId&&c.m==='PATCH'&&c.b.guarantee_drive_url.endsWith('bank-guarantee-new/view')));await r.context.close();

 // An organization already upgraded to PIHK cannot create another claim.
 const p=await scenario('travel',{organization_type:'PIHK'});await p.page.goto(base+'/travel/klaim-pihk');await p.page.getByText('Organisasi sudah terdaftar sebagai PIHK, sehingga tidak memerlukan klaim baru.',{exact:true}).waitFor();assert.equal(await p.page.getByRole('button',{name:'Kirim klaim PIHK',exact:true}).count(),0);await p.context.close();
 console.log('PASS PPIU-only public intake, PIHK claim submission, admin approval, revision resubmission and accessible icon controls');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();server.kill('SIGTERM')});
