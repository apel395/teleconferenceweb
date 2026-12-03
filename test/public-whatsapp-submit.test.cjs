const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
const helper=read('src/lib/publicWhatsApp.ts');
const video=read('src/pages/VideoRequestPage.tsx');
const complaint=read('src/pages/ComplaintPages.tsx');
const travel=read('src/pages/TravelAccountRequest.tsx');
const consultation=read('src/pages/PublicConsultationForm.tsx');
const chat=read('src/pages/SupportChat.tsx');

test('public WhatsApp draft is opened by submit and only navigated after successful save',()=>{
 assert.match(helper,/window\.open\('about:blank','_blank'\)/);
 assert.match(helper,/popup\.location\.replace\(whatsappDraftUrl\(message\)\)/);
 assert.match(helper,/cancel\(\)\{try\{if\(popup&&!popup\.closed\)popup\.close\(\)/);
 assert.match(helper,/https:\/\/wa\.me\/\?text=/);
});
test('all public submission entry points prepare WhatsApp only from user submit',()=>{
 for(const [name,source] of [['video',video],['complaint',complaint],['travel',travel],['consultation',consultation],['chat',chat]]){
  assert.match(source,/beginWhatsAppDraft\(\)/,name);
  assert.match(source,/\.complete\(publicReceiptMessage\(/,name);
  assert.match(source,/\.cancel\(\)/,name);
 }
});
test('WhatsApp fallback exists for receipts when popups are blocked',()=>{
 for(const source of [video,complaint,travel,consultation,chat]){
  assert.match(source,/wa\.me|whatsappDraftUrl|waUrl/);
 }
});
test('travel tracking secret and chat access token never occur in share payload',()=>{
 const travelShares=travel.match(/publicReceiptMessage\([^)]*/g)||[];
 const chatShares=chat.match(/publicReceiptMessage\([^)]*/g)||[];
 assert.ok(travelShares.length>=2);
 assert.ok(chatShares.length>=2);
 assert.ok(!travelShares.some(s=>/tracking_token|lookup\.token|access_token/.test(s)));
 assert.ok(!chatShares.some(s=>/access_token|session\.token/.test(s)));
});
test('video and public consultation WA payload avoids email-in-url tracking credentials',()=>{
 assert.match(video,/const url=window\.location\.origin\+'\/cek-status'/);
 assert.doesNotMatch(video,/publicReceiptMessage\([^\n]*new URLSearchParams/);
 assert.doesNotMatch(consultation,/publicReceiptMessage\([^\n]*new URLSearchParams/);
});
