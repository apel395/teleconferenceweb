const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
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

test('public home uses the portrait panel and Layanan Satu Pintu wording',()=>{
  const home=homePageSource();
  assert.match(home,/<section className="portal-hero"/);
  assert.match(home,/src="\/hero-beranda-mockup\.webp"/);
  assert.match(home,/srcSet="\/hero-beranda-kanwil\.webp"/);
  assert.match(home,/Layanan<\/span>.*Haji dan Umrah<\/span>.*<em>Satu Pintu<\/em>/);
  assert.doesNotMatch(home,/Haji & Umrah<\/em>|Layanan <em>Haji/);
  assert.match(app,/title="Layanan Satu Pintu"/);
  assert.doesNotMatch(app,/title="Layanan Haji & Umrah"/);
  assert.match(app,/Portal Layanan Satu Pintu · \{ORG_WEB\}/);
  assert.doesNotMatch(app,/Portal Layanan Haji & Umrah/);
  assert.match(style,/\.portal-hero-inner\{[^}]*display:grid;/);
  assert.match(style,/\.portal-hero-art\{[^}]*aspect-ratio:auto;object-fit:cover;/);
  assert.match(style,/@media\(max-width:700px\)\{[\s\S]*?\.public-main\{padding-bottom:calc\(42px \+ env\(safe-area-inset-bottom,0px\)\)\}/);
  assert.match(style,/\.site-footer\{padding:36px 20px calc\(26px \+ env\(safe-area-inset-bottom,0px\)\)\}/);
});

test('beranda carousel advances automatically and keeps running after a manual slide choice',()=>{
  const carousel=read('src/components/KanwilNewsCarousel.tsx');
  assert.match(carousel,/window\.setInterval\(/);
  assert.match(carousel,/setIndex\(current => \(current \+ 1\) % slides\.length\)/);
  assert.doesNotMatch(carousel,/onMouseEnter|setHovered|setPaused\(true\)/);
  assert.match(carousel,/function selectSlide\(next:number\) \{\s*setIndex\(next\);/);
});

test('beranda hero and profile photos are optimized WebP assets',()=>{
  for(const name of ['hero-beranda-kanwil','hero-beranda-mockup','profil-kemenhaj-riau','beranda-transformasi-kaaba']){
    const bytes=readFileSync(join(root,'public',name+'.webp'));
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.ok(bytes.length>10000&&bytes.length<200000);
  }
});
