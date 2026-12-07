const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const portal=readFileSync(path.join(__dirname,'../src/pages/PortalPages.tsx'),'utf8');
const css=readFileSync(path.join(__dirname,'../src/dashboard.css'),'utf8');
const directory=portal.slice(portal.indexOf('export function DirectoryPage({kind='),portal.indexOf('export {default as LicensingPage}'));

test('directory displays Travel categories and founding date with NIB after Lihat',()=>{
 assert.match(directory,/<th scope="col">\{isKBIHU\?'Nama KBIHU':'Nama Travel'\}<\/th>/);
 assert.match(directory,/<th scope="col">PPIU<\/th>/);
 assert.match(directory,/<th scope="col">PIHK<\/th>/);
 assert.match(directory,/<th scope="col">Tanggal Berdiri<\/th>/);
 assert.ok(directory.indexOf('className="public-directory-action-col">Lihat</th>')<directory.indexOf('<th scope="col">NIB</th>'));
 assert.match(directory,/<td><strong>\{r.name\}<\/strong><\/td>/);
 assert.doesNotMatch(directory,/public-directory-card-head/);
});

test('search filters Travel or KBIHU name and NIB with type selection retained for Travel',()=>{
 assert.match(directory,/r\.name\|\|''\} \$\{r\.nib\|\|''/);
 assert.match(directory,/r\.organization_type===type/);
 assert.match(directory,/r\.organization_type==='KBIHU'/);
});

test('Lihat action opens popup and closes via Escape, outside click or close button',()=>{
 assert.match(directory,/onClick=\{e=>open\(r,e.currentTarget\)\}/);
 assert.match(directory,/>Lihat<\/button>/);
 assert.match(directory,/aria-label=\{\x60Lihat detail/);
 assert.match(directory,/e\.key==='Escape'/);
 assert.match(directory,/e\.target===e\.currentTarget/);
 assert.match(directory,/role="dialog" aria-modal="true" aria-labelledby="travel-detail-title"/);
 assert.match(directory,/aria-label="Tutup detail organisasi"/);
 assert.match(directory,/detailTrigger\.current\?\.focus\(\)/);
});

test('responsive table and popup are styled',()=>{
 assert.match(css,/\.public-directory-table-wrap\{/);
 assert.match(css,/\.public-directory-dialog\{/);
 assert.match(css,/@media\(max-width:720px\)/);
});