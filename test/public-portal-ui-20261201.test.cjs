const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,existsSync}=require('node:fs');
const {join}=require('node:path');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');

test('public header exposes one video-call entry and authenticated dashboard entry',()=>{
 const app=read('src/App.tsx');
 assert.match(app,/to=\{isAuth\?home:'\/masuk'\}/);
 assert.match(app,/Minta Video Call<\/Link>/);
 assert.doesNotMatch(app,/className="btn primary header-video"/);
});
test('public home and about highlight Kemenhaj and pilgrims',()=>{
 const app=read('src/App.tsx');
 assert.ok(app.includes('Mengenal Kemenhaj'));
 assert.ok(app.includes('/ilustrasi-jemaah.svg'));
 assert.ok(existsSync(join(__dirname,'..','public','ilustrasi-jemaah.svg')));
 assert.ok(app.includes('Mengenal Kemenhaj Riau'));
});
test('public help and directory offer clear navigation and cards',()=>{
 const help=read('src/pages/ServiceHelpPages.tsx');
 const dir=read('src/pages/PortalPages.tsx');
 assert.ok(help.includes('public-help-grid'));
 assert.ok(help.includes('page-hero'));
 assert.ok(dir.includes('public-directory-card'));
 assert.ok(dir.includes('Kembali ke Layanan'));
});
test('video ticket can be saved manually to email or WhatsApp without asserting delivery',()=>{
 const video=read('src/pages/VideoRequestPage.tsx');
 const app=read('src/App.tsx');
 assert.match(video,/https:\/\/wa.me\/\?text=/);
 assert.ok(video.includes('mailto:'));
 assert.ok(video.includes('sistem belum mengirim pesan otomatis'));
 assert.ok(app.includes('saveCalendar'));
 assert.ok(app.includes('text/calendar'));
 assert.ok(app.includes('notifikasi otomatis belum tersedia'));
});
test('pilgrim data uses full-width dashboard layout',()=>{
 const pg=read('src/pages/PilgrimDataPage.tsx');
 const css=read('src/dashboard.css');
 assert.ok(pg.includes('managed-form pilgrim-data-page'));
 assert.ok(css.includes('.pilgrim-data-page{width:100%;max-width:none'));
});
