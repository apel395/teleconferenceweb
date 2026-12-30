const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,statSync}=require('node:fs');
const {join}=require('node:path');
const root=join(__dirname,'..');
const read=p=>readFileSync(join(root,p),'utf8');
const app=read('src/App.tsx');
const style=read('src/style.css');
const ui=read('src/components/ui.tsx');
const legacyHome=read('src/pages/Home.tsx');

function homePageSource(){
  const start=app.indexOf('function HomePage(){');
  const end=app.indexOf('\nfunction ServiceCard(',start);
  assert.ok(start>=0&&end>start,'HomePage component should be present');
  return app.slice(start,end);
}

test('only the public beranda renders the footer',()=>{
  assert.match(app,/function Layout\(\{children,footer=false\}:/);
  assert.match(app,/\{footer&&<Footer\/>\}/);
  assert.match(homePageSource(),/<Layout footer>/);
  assert.match(ui,/export function PublicLayout\(\{children,footer=false\}:[\s\S]*?\{footer&&<Footer\/>\}/);
  assert.match(legacyHome,/<PublicLayout footer>/);
  const routes=app.slice(app.indexOf('function App(){'));
  assert.doesNotMatch(routes,/<Layout footer>/);
});

test('public home hero uses the cleaned portal banner and Layanan Satu Pintu wording',()=>{
  const home=homePageSource();
  assert.match(home,/<section className="portal-hero"/);
  assert.match(home,/src="\/hero-portal-satu-pintu\.png"/);
  assert.match(home,/Selamat Datang di Portal <em>Layanan Satu Pintu<\/em>/);
  assert.doesNotMatch(home,/Haji & Umrah<\/em>|Layanan <em>Haji/);
  assert.match(app,/title="Layanan Satu Pintu"/);
  assert.doesNotMatch(app,/title="Layanan Haji & Umrah"/);
  assert.match(app,/Portal Layanan Satu Pintu · \{ORG_WEB\}/);
  assert.doesNotMatch(app,/Portal Layanan Haji & Umrah/);
  assert.match(style,/\.portal-hero\{position:relative;isolation:isolate;/);
  assert.match(style,/\.portal-hero-art\{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;/);
  assert.match(style,/@media\(max-width:700px\)\{[\s\S]*?\.public-main\{padding-bottom:calc\(42px \+ env\(safe-area-inset-bottom,0px\)\)\}/);
  assert.match(style,/\.site-footer\{padding:36px 20px calc\(26px \+ env\(safe-area-inset-bottom,0px\)\)\}/);
});

test('cleaned banner asset is present and wide enough for the hero',()=>{
  const asset=join(root,'public/hero-portal-satu-pintu.png');
  const bytes=readFileSync(asset);
  assert.ok(statSync(asset).size>50000,'banner should be a real raster asset');
  assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  assert.ok(width>=1500&&height>=500,'banner source should stay high resolution');
  assert.ok(width/height>2.5&&width/height<3,'banner should stay cinematic');
});
