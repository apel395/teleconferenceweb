const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,existsSync}=require('node:fs');
const {join}=require('node:path');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');

test('public header keeps the account entry and removes video call from navigation',()=>{
 const app=read('src/App.tsx');
 const header=app.slice(app.indexOf('function Header()'),app.indexOf('function Footer()'));
 assert.match(header,/to=\{isAuth\?home:'\/masuk'\}/);
 assert.doesNotMatch(header,/request-video-call/);
 assert.match(app,/title:'Konsultasi Petugas',path:'\/request-video-call'/);
});
test('public home and about highlight Kemenhaj and pilgrims',()=>{
 const app=read('src/App.tsx');
 assert.ok(app.includes('Mengenal Kemenhaj'));
 assert.ok(app.includes('/profil-kemenhaj-riau.webp'));
 assert.ok(existsSync(join(__dirname,'..','public','profil-kemenhaj-riau.webp')));
 assert.ok(app.includes('Mengenal Kemenhaj Riau'));
});
test('public help and directory offer clear navigation and cards',()=>{
 const help=read('src/pages/ServiceHelpPages.tsx');
 const dir=read('src/pages/PortalPages.tsx');
 assert.ok(help.includes('public-help-grid'));
 assert.ok(help.includes('page-hero'));
 assert.ok(dir.includes('public-directory-table'));
 assert.ok(dir.includes('Kembali ke Layanan'));
});
test('video ticket stays in portal and Kanwil owns WhatsApp scheduling reply',()=>{
 const video=read('src/pages/VideoRequestPage.tsx');
 const dashboard=read('src/pages/LiveDashboard.tsx');
 const app=read('src/App.tsx');
 assert.ok(video.includes('Kirim pengajuan'));
 assert.ok(video.includes('Lihat jadwal saya'));
 assert.doesNotMatch(video,/beginWhatsAppDraft\(\)|wa\.me\/\?text/);
 assert.ok(dashboard.includes('Kirim WhatsApp ke pemohon'));
 assert.ok(app.includes('saveCalendar'));
 assert.ok(app.includes('text/calendar'));
});
test('pilgrim data uses full-width dashboard layout',()=>{
 const pg=read('src/pages/PilgrimDataPage.tsx');
 const css=read('src/dashboard.css');
 assert.ok(pg.includes('managed-form pilgrim-data-page'));
 assert.ok(css.includes('.pilgrim-data-page{width:100%;max-width:none'));
});
