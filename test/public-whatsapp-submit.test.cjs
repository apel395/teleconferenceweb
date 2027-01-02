const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const video=read('src/pages/VideoRequestPage.tsx');
const complaint=read('src/pages/ComplaintPages.tsx');
const travel=read('src/pages/TravelAccountRequest.tsx');
const consultation=read('src/pages/PublicConsultationForm.tsx');
const chat=read('src/pages/SupportChat.tsx');
const dashboard=read('src/pages/LiveDashboard.tsx');
const helper=read('src/lib/kanwilWhatsApp.ts');

test('public submissions keep the ticket in the portal without opening WhatsApp',()=>{
 for(const source of [video,complaint,travel,consultation,chat]){
  assert.doesNotMatch(source,/beginWhatsAppDraft\(\)/);
  assert.doesNotMatch(source,/window\.open\(['"]about:blank/);
 }
 assert.match(video,/setReference\(d\.consultation\.reference\)/);
 assert.match(consultation,/setSuccess\(\{ reference: data\.consultation\.reference \}\)/);
 assert.match(chat,/Mulai chat dengan petugas/);
});
test('Kanwil prepares an addressed WhatsApp Web draft for manual send',()=>{
 assert.match(helper,/web\.whatsapp\.com\/send\?phone=/);
 assert.match(helper,/encodeURIComponent\(message\)/);
 assert.match(helper,/628\[0-9\]/);
 assert.doesNotMatch(helper,/fetch\(|axios|sendMessage/);
 assert.match(dashboard,/Kirim WhatsApp ke pemohon/);
});
test('saved meeting date and room are used in Kanwil template',()=>{
 assert.match(dashboard,/const meeting = meetings\.find/);
 assert.match(dashboard,/meeting\?\.scheduled_at/);
 assert.match(dashboard,/meetingUrl:meeting\?\.meeting_url/);
 assert.match(dashboard,/c\.guest_phone/);
});
test('Kanwil Travel and Complaint drafts exclude private tracking credentials',()=>{
 const travel=read('src/pages/TravelRequestAdmin.tsx');
 assert.match(travel,/Kirim WhatsApp ke pemohon/);
 assert.match(complaint,/Kirim WhatsApp ke pelapor/);
 const chunks=travel.match(/kanwilReceiptMessage\([\s\S]{0,500}?\)/g)||[];
 assert.ok(chunks.length>0);
 assert.ok(chunks.every(chunk=>!/tracking_token|lookup\.token|session\.token/.test(chunk)));
});
test('anonymous chat does not reveal session credentials through WhatsApp',()=>{
 assert.doesNotMatch(chat,/publicReceiptMessage|whatsappDraftUrl|kanwilWhatsAppUrl/);
 assert.match(chat,/Percakapan dengan Petugas Kanwil/);
});
