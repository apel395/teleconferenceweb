const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=path=>readFileSync(join(__dirname,'..',path),'utf8');
const report=read('src/pages/OperationsPages.tsx');
const format=read('src/lib/hajjReturnReport.ts');
const live=read('src/pages/HajjLiveOperations.tsx');
const dashboard=read('src/pages/LiveDashboard.tsx');
test('return report sections mirror field report and distinguish WAS from WIB',()=>{
 for(const field of ['Informasi Penerbangan','Informasi Petugas Kloter','Informasi Kondisi Jemaah','Top 10 Penyakit','Informasi Kondisi Khusus','Keterangan Kepulangan'])assert.ok(report.includes(field));
 assert.match(report,/flightInstant\(value,key==='departure_at'\?'Asia\/Riyadh':'Asia\/Jakarta'\)/);
 assert.match(report,/localFlightTime\(String\(report\[key\]/);
 assert.match(format,/date\(r\.departure_at,'Asia\/Riyadh'\)/);
 assert.match(format,/date\(r\.arrival_at,'Asia\/Jakarta'\)/);
});
test('return report protects private cases in routine copy',()=>{
 assert.match(format,/if\(!includeSensitive\)/);
 assert.match(format,/includeSensitive\?details\(kind\):\[\]/);
 assert.match(report,/copyReport\(false\)/);
 assert.match(report,/copyReport\(true\)/);
 assert.match(report,/window\.confirm\('Laporan internal/);
});
test('condition and transfer actions are canonical and reviewed',()=>{
 assert.match(live,/workspace\/hajj-live\/pilgrims/);
 assert.match(live,/workspace\/hajj-live\/conditions/);
 assert.match(live,/workspace\/hajj-live\/transfers/);
 assert.match(live,/Setujui/);
 assert.match(live,/Tolak/);
 assert.match(live,/Kloter belum berubah sebelum disetujui Kanwil/);
 assert.doesNotMatch(live,/\/data\/pilgrims/);
});
test('navigation uses new live Hajj component without altering staff assignment',()=>{
 assert.match(dashboard,/import HajjLiveOperations from '\.\/HajjLiveOperations'/);
 assert.match(dashboard,/<HajjLiveOperations\/>/);
 assert.match(dashboard,/import HajjStaffPage from '\.\/HajjStaffPage'/);
});
