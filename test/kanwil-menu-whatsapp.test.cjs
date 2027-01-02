const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const dashboard=read('src/pages/LiveDashboard.tsx');
const wa=read('src/lib/kanwilWhatsApp.ts');
const publicPages=['VideoRequestPage.tsx','PublicConsultationForm.tsx','ComplaintPages.tsx','TravelAccountRequest.tsx','SupportChat.tsx'].map(f=>read('src/pages/'+f));

test('admin sidebar groups existing menu paths and keeps role checks',()=>{
 for(const heading of ['Travel PPIU / PIHK','Haji Reguler','Layanan Publik','Administrasi Sistem'])assert.ok(dashboard.includes(heading));
 assert.match(dashboard,/if\(can\('journeys'\)\)/);
 assert.match(dashboard,/if\(can\('manifests'\)\)/);
 assert.match(dashboard,/if\(can\('complaints'\)\)/);
 assert.match(dashboard,/aria-expanded=\{expanded\}/);
 assert.match(dashboard,/isAdmin\?<>\{nav\.slice\(0,1\)\.map\(navItem\)\}/);
});
test('staff WhatsApp opens an addressed browser session, not an automatic API send',()=>{
 assert.match(wa,/web\.whatsapp\.com\/send\?phone=/);
 assert.match(wa,/encodeURIComponent\(message\)/);
 assert.match(wa,/^export function indonesiaWhatsAppNumber/m);
 assert.match(wa,/return \/\^628/);
 assert.doesNotMatch(wa,/fetch\(|axios|sendMessage/);
});
test('confirmed meeting date and URL come from saved consultation meeting',()=>{
 assert.match(dashboard,/const meeting = meetings\.find/);
 assert.match(dashboard,/meeting\?\.scheduled_at/);
 assert.match(dashboard,/meetingUrl:meeting\?\.meeting_url/);
 assert.match(dashboard,/c\.guest_phone/);
 assert.match(dashboard,/Kirim WhatsApp ke pemohon/);
});
test('applicant public submission never launches WhatsApp unexpectedly',()=>{
 for(const s of publicPages){
  assert.doesNotMatch(s,/beginWhatsAppDraft\(\)/);
  assert.doesNotMatch(s,/Kirim pengajuan & buka WhatsApp|Kirim pengaduan & buka WhatsApp/);
 }
});
test('complaint replies use saved state; travel replies never include secret tracking token',()=>{
 const complaint=publicPages[2],travel=read('src/pages/TravelRequestAdmin.tsx');
 assert.match(complaint,/savedReply/);
 assert.match(complaint,/Kirim WhatsApp ke pelapor/);
 assert.match(travel,/Kirim WhatsApp ke pemohon/);
 const links=travel.match(/kanwilReceiptMessage\([\s\S]{0,450}?\)/g)||[];
 assert.ok(links.length>0);
 for(const link of links)assert.doesNotMatch(link,/tracking_token|lookup\.token/);
});
