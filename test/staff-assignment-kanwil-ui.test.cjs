const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const page=readFileSync(join(__dirname,'../src/pages/HajjStaffPage.tsx'),'utf8');
const dashboard=readFileSync(join(__dirname,'../src/dashboard.css'),'utf8');
const admin=page.slice(page.indexOf('function StaffAdministration(){'),page.indexOf('const categories:'));
test('Kanwil assignment does not request central selection proof',()=>{
 assert.doesNotMatch(admin,/Verifikasi seleksi pusat|Simpan verifikasi seleksi|selections\/|selection\?\.verified|referensi seleksi/i);
 assert.match(admin,/Akun Petugas Haji dibuat dan dikelola oleh Admin Kanwil/);
});
test('assignment still requires active staff, kloter, duration and explicit scoped permissions',()=>{
 assert.match(admin,/disabled=\{!staff\?\.account_provisioned\|\|!groupId\|\|!starts\|\|!ends\}/);
 assert.match(admin,/flightInstant\(starts,'Asia\/Jakarta'\)/);
 assert.match(admin,/can_view_health:viewHealth,can_report_conditions:report/);
 assert.match(admin,/Cabut penugasan ini/);
});
test('dashboard shared control rules keep checkbox dimensions native and compact',()=>{
 assert.match(dashboard,/appearance:auto;width:17px!important;height:17px!important/);
 assert.match(dashboard,/\.staff-assignment-fields>\.form-grid/);
 assert.match(dashboard,/\.staff-assignment-table th,\.staff-assignment-table td/);
});
