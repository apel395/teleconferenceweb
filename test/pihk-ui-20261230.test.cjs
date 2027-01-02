const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {join}=require('node:path');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const portal=read('src/pages/PortalPages.tsx'),travel=read('src/pages/TravelAccountRequest.tsx'),pihk=read('src/pages/PihkClaimPage.tsx'),shell=read('src/pages/LiveDashboard.tsx'),icon=read('src/components/IconButton.tsx'),accounts=read('src/pages/OrganizationAccounts.tsx');

test('role display labels match the requested names without changing role codes',()=>{
 for(const label of ['admin:\'Admin Kanwil (SuperAdmin)\'','operator:\'Operator Kanwil (Admin)\'','kabkota:\'Operator Kab/kota (User)\'','travel:\'Travel PPIU/PIHK (User)\'','kbihu:\'KBIHU (User)\'','petugas_haji:\'Petugas Haji (User)\''])assert.ok(portal.includes(label),label);
 assert.match(accounts,/Admin Kanwil — administrasi dan pengawasan \(SuperAdmin\)/);
 assert.match(accounts,/Operator Kanwil — pelaksana layanan \(Admin\)/);
 assert.match(accounts,/Operator Kab\/kota — pengguna layanan kabupaten\/kota \(User\)/);
 assert.match(accounts,/Travel PPIU\/PIHK — pengguna terdaftar \(User\)/);
 assert.match(accounts,/KBIHU — pengguna terdaftar \(User\)/);
 assert.match(accounts,/Petugas Haji — pengguna sesuai penugasan kloter \(User\)/);
});

test('new public Travel Account intake is PPIU-only while legacy PIHK revisions stay readable',()=>{
 assert.doesNotMatch(travel,/<option value="PIHK">/);
 assert.doesNotMatch(travel,/Jenis travel/);
 assert.match(travel,/Pengajuan akun baru khusus PPIU/);
 assert.match(travel,/organization_type:'PPIU'/);
 assert.match(read('src/pages/AccessSettings.tsx'),/Travel PPIU dapat mengirim pengajuan akun melalui formulir/);
 assert.match(read('src/pages/ServiceHelpPages.tsx'),/PPIU dapat mengajukan akun travel/);
 assert.match(read('src/pages/PihkClaim.tsx'),/\/portal\/pihk-claims/);
 assert.match(read('src/pages/PihkClaim.tsx'),/Klaim PIHK dikirim\. Tunggu pemeriksaan Admin Kanwil\./);
});

test('PIHK claim page exposes exactly three evidence fields and admin-only review controls',()=>{
 assert.match(pihk,/Nomor surat izin PIHK \*/);
 assert.match(pihk,/Link Google Drive surat izin PIHK \*/);
 assert.match(pihk,/Link Google Drive surat bank garansi \*/);
 const travelerPage=pihk.slice(pihk.indexOf('function TravelClaimPage'),pihk.indexOf('function ClaimBadge'));
 assert.equal((travelerPage.match(/<input\b/g)||[]).length,3,'license number plus two Drive URL inputs');
 assert.match(pihk,/type="url" maxLength=\{2000\} value=\{form\.license_drive_url\}/);
 assert.match(pihk,/type="url" maxLength=\{2000\} value=\{form\.guarantee_drive_url\}/);
 assert.match(pihk,/const admin=user\?\.role==='admin'/);
 assert.match(pihk,/\{admin&&actions\.length>0&&<section/);
 assert.match(pihk,/\/portal\/pihk-claims\/'\+claim\.id\+'\/review'/);
 assert.match(pihk,/Klaim PIHK disetujui\. Organisasi kini terdaftar sebagai PIHK\./);
 assert.match(shell,/path="klaim-pihk" element=\{\['admin','operator','travel'\]\.includes\(role\)\?gate\('licenses',<PihkClaimPage\/>\)/);
 assert.match(shell,/if\(can\('licenses'\)&&isTravel\)add\('klaim-pihk'/);
 assert.match(shell,/if\(can\('licenses'\)&&\['admin','operator'\]\.includes\(role\)\)\{add\('pengajuan-akun-travel'[^\n]+add\('klaim-pihk'/);
 assert.match(pihk,/operator=user\?\.role==='operator',staff=admin\|\|operator/);
 assert.match(pihk,/admin&&actions\.length>0/);
});

test('icon-only controls use shared accessible aria-label and title',()=>{
 assert.match(icon,/aria-label=\{label\}/);
 assert.match(icon,/title=\{label\}/);
 assert.match(icon,/\{\.\.\.props\}/);
 for(const source of [pihk,travel,shell,portal,accounts,read('src/pages/LicensingPage.tsx')])assert.doesNotMatch(source,/<button[^>]*>\s*<[A-Z][A-Za-z0-9]*[^>]*\/>\s*<\/button>/);
});
