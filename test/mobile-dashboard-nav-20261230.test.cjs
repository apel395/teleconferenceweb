const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=p=>readFileSync(join(__dirname,'..',p),'utf8');
const app=read('src/App.tsx');
const shell=read('src/pages/LiveDashboard.tsx');
const roleDashboard=read('src/pages/RoleDashboard.tsx');
const dashboardCss=read('src/dashboard.css');
const styleCss=read('src/style.css');

test('route changes and tracking entry always start at the top of the page',()=>{
 assert.match(app,/function ScrollToTop\(\)/);
 assert.match(app,/useLayoutEffect\(\(\)=>\{[\s\S]*?window\.scrollTo\(\{top:0,left:0,behavior:'instant'\}\)/);
 assert.match(app,/\[pathname,search\]/);
 assert.match(app,/<BrowserRouter><ScrollToTop\/>/);
});

test('administration links live in the bottom-left account menu with accessible controls',()=>{
 assert.doesNotMatch(shell,/\{id:'system',label:'Administrasi Sistem'/);
 assert.match(shell,/const accountPaths=\[base\+'\/akun',base\+'\/pengaturan',base\+'\/notifikasi',base\+'\/profil'\]/);
 assert.match(shell,/aria-haspopup="menu" aria-expanded=\{accountOpen\} aria-controls="dashboard-account-menu"/);
 assert.match(shell,/id="dashboard-account-menu" className="dash-account-menu" role="menu"/);
 assert.match(shell,/onClick=\{\(\) => setAccountOpen\(open => !open\)\}/);
 assert.match(shell,/event\.key === 'Escape'/);
 assert.match(shell,/className="dash-account-menu-title">\{isAdmin \? 'Administrasi Sistem' : 'Akun Saya'\}/);
 assert.match(dashboardCss,/\.dash-account-menu\{position:absolute;left:0;right:0;bottom:calc\(100% \+ 10px\)/);
});

test('travel accounts no longer expose consultation or video-call navigation and routes',()=>{
 assert.match(shell,/if\(can\('consultations'\)&&\(isAdmin\|\|isCons\|\|role==='pengguna'\)\)add\('layanan-konsultasi'/);
 assert.match(shell,/const consultationGate=\(element:React\.ReactNode\)=>role==='travel'\?<Navigate to=\{base\} replace\/>:gate\('consultations',element\)/);
 assert.match(shell,/path="layanan-konsultasi" element=\{consultationGate\(<ConsultationHub base=\{base\}\/>\)\}/);
 assert.match(shell,/\(isOperationsStaff\|\|isSupervisor\)&&<Link to="\/request-video-call"/);
 assert.match(roleDashboard,/allowed=\(module:string\)=>can\(module\)&&!\(travel&&\['licenses','consultations'\]\.includes\(module\)\)/);
});

test('the travel-account request menu path is not rewritten as a licensing path',()=>{
 assert.match(shell,/new RegExp\(`\^\$\{base\}\/pengajuan\(\?=\/\|\$\)`\),`\$\{base\}\/perizinan`\)/);
 assert.doesNotMatch(shell,/\.replace\(`\$\{base\}\/pengajuan`,`\$\{base\}\/perizinan`\)/);
});

test('dashboard role text hides on mobile while the icon remains, and titles stay on one line',()=>{
 assert.match(dashboardCss,/@media\(max-width:980px\)\{[\s\S]*?\.dash-role-label\{display:none\}/);
 assert.match(dashboardCss,/\.dash-topbar h1\{font-size:clamp\(15px,4\.2vw,19px\);line-height:1\.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis\}/);
 assert.match(dashboardCss,/\.dash-content > \.managed-form > h1,\.dash-content > h1,\.dash-page-head h1\{font-size:clamp\(16px,4\.8vw,26px\);line-height:1\.22;white-space:nowrap;overflow:hidden;text-overflow:ellipsis\}/);
 assert.match(dashboardCss,/\.dash-date\{display:none\}/);
});

test('mobile public header and footer keep labels readable without horizontal overflow',()=>{
 assert.match(styleCss,/@media\(max-width:700px\)\{[\s\S]*?\.header-register \.header-action-label\{display:none\}/);
 assert.match(styleCss,/\.main-nav\{position:fixed;left:12px;right:12px;top:76px;/);
 assert.match(styleCss,/\.site-footer\{padding:36px 20px 22px\}/);
 assert.match(styleCss,/\.footer-grid\{grid-template-columns:1fr;gap:26px\}/);
 assert.match(styleCss,/\.footer-grid>div\{min-width:0\}/);
 assert.match(styleCss,/\.site-footer \.brand\{min-width:0;max-width:100%\}/);
 assert.match(styleCss,/\.footer-bottom\{flex-direction:column;gap:6px;/);
});
