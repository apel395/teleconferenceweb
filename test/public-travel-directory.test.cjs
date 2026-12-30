const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const portal=readFileSync(path.join(__dirname,'../src/pages/PortalPages.tsx'),'utf8');
const css=readFileSync(path.join(__dirname,'../src/dashboard.css'),'utf8');
const directory=portal.slice(portal.indexOf('export function DirectoryPage(){'),portal.indexOf('export {default as LicensingPage}'));

test('travel directory displays only name and NIB in its table',()=>{
 assert.match(directory,/<th scope="col">Nama Travel<\/th><th scope="col">NIB<\/th>/);
 assert.match(directory,/<td><strong>\{r.name\}<\/strong><\/td><td>\{r.nib\|\|'—'\}<\/td>/);
 assert.doesNotMatch(directory,/public-directory-card-head/);
});

test('search filters travel name or NIB and retains type selection',()=>{
 assert.match(directory,/r\.name\|\|''\} \$\{r\.nib\|\|''/);
 assert.match(directory,/r\.organization_type===type/);
});

test('Lihat action opens popup and closes via Escape, outside click or close button',()=>{
 assert.match(directory,/onClick=\{e=>open\(r,e.currentTarget\)\}/);
 assert.match(directory,/<IconButton label=\{\x60Lihat detail \$\{r\.name\}\x60\} className="btn light public-directory-view"/);
 assert.match(directory,/label=\{\x60Lihat detail/);
 assert.match(directory,/e\.key==='Escape'/);
 assert.match(directory,/e\.target===e\.currentTarget/);
 assert.match(directory,/role="dialog" aria-modal="true" aria-labelledby="travel-detail-title"/);
 assert.match(directory,/label="Tutup detail travel"/);
 assert.match(directory,/detailTrigger\.current\?\.focus\(\)/);
});

test('responsive table and popup are styled',()=>{
 assert.match(css,/\.public-directory-table-wrap\{/);
 assert.match(css,/\.public-directory-dialog\{/);
 assert.match(css,/@media\(max-width:720px\)/);
});