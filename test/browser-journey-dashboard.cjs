const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:4184';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4184','--strictPort'], {
  env: { ...process.env, VITE_API_URL: origin + '/api' }, stdio: 'ignore'
});
const item = {
  id:'00000000-0000-4000-8000-000000000001', reference:'LP-2026-001',
  organizer:'Travel Contoh', journey_status:'PENDING_REVIEW', departure_date:'2026-12-08', departure_time:'09:30'
};
const kanwil = { counts:{ PENDING_REVIEW:8, RETURN_NOTES:2, SUBMITTED:5, IN_TRANSIT:12 }, reports:[item] };
const travel = { counts:{ DRAFT_NEW:3, NEEDS_REVISION:1 }, reports:[
  { ...item, journey_status:'DRAFT', needs_revision:true },
  { ...item, id:'00000000-0000-4000-8000-000000000002', reference:'LP-2026-002', journey_status:'DEPARTED' }
] };

async function open(browser, role, width, journeys = true) {
  const company_id = role === 'travel' ? 'travel-fixture' : null;
  const user = { id:role, name:'Uji Ringkasan', role, company_id, account_provisioned:true };
  const modules = ['overview', ...(journeys ? ['journeys'] : []), ...(role === 'admin' ? ['regular','manifests'] : [])];
  const context = await browser.newContext({ viewport:{width,height:900}, timezoneId:'America/Los_Angeles' });
  await context.addInitScript(profile => {
    localStorage.setItem('kemenhaj-user',JSON.stringify(profile));
    localStorage.setItem('kemenhaj-token','e30.' + btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})) + '.test');
  }, user);
  const calls = [];
  await context.route('**/api/**',async route => {
    const url = new URL(route.request().url());
    const year = url.searchParams.get('year');
    calls.push(url);
    let json = {};
    switch (url.pathname) {
      case '/api/settings/access/me': json = { user,role,company_id,modules };break;
      case '/api/workspace/notifications': json = { notifications:[] };break;
      case '/api/workspace/dashboard': json = { dashboard:{ role,year:Number(year),summary:{} } };break;
      case '/api/operations/umrah-travel/overview':
        assert.ok(journeys);
        json = year==='2026' ? (role==='travel'?travel:kanwil) : {counts:{},reports:[]};break;
      case '/api/operations/umrah-travel/options': json = { airlines:[],routes:[] };break;
      case '/api/operations/umrah-travel': json = { reports:[],total:0 };break;
    }
    await route.fulfill({json});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin + '/' + role + '?year=2026');
  return { page, calls };
}

async function run() {
  let browser;
  try {
    for(let attempt=0;attempt<80;attempt++){
      try { if((await fetch(origin)).ok)break; } catch {}
      if(attempt===79)throw Error('Vite did not start');
      await delay(250);
    }
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
    const desktop = await open(browser,'admin',1440);
    await desktop.page.getByRole('heading',{name:'Ringkasan Kanwil'}).waitFor();
    const region = desktop.page.getByRole('region',{name:'Perjalanan PPIU / PIHK'});
    await region.getByRole('link',{name:'Menunggu pemeriksaan: 8 laporan'}).waitFor();
    await region.getByText('8 Desember 2026 · 09:30').waitFor();
    assert.equal(await desktop.page.getByRole('link',{name:'Jadwal kloter'}).getAttribute('href'), '/admin/jemaah?tab=schedules&year=2026');
    await region.getByRole('link',{name:'Dalam perjalanan: 12 laporan'}).click();
    await desktop.page.getByRole('button',{name:'Hapus filter Tahun 2026'}).waitFor();
    assert.ok(desktop.calls.some(url=>url.pathname.endsWith('/umrah-travel')&&url.searchParams.get('year')==='2026'&&url.searchParams.get('phase')==='IN_TRANSIT'));
    await desktop.page.goBack();
    await desktop.page.getByLabel('Tahun',{exact:true}).selectOption('2025');
    await desktop.page.getByText('Belum ada laporan yang perlu ditindaklanjuti.').waitFor();
    assert.equal(await desktop.page.getByText('LP-2026-001',{exact:true}).count(),0);

    const mobile = await open(browser,'travel',390);
    const actions = mobile.page.getByRole('region',{name:'Perlu tindakan'});
    await actions.getByRole('link',{name:'Draf: 3 laporan'}).waitFor();
    assert.equal(await actions.getByRole('link',{name:'Perbaiki laporan'}).getAttribute('href'),
      '/travel/laporan-umrah/00000000-0000-4000-8000-000000000001?year=2026&mode=edit');
    assert.equal(await actions.getByRole('link',{name:'Isi kepulangan'}).getAttribute('href'),
      '/travel/laporan-umrah/00000000-0000-4000-8000-000000000002?year=2026&tab=return&mode=edit');
    assert.equal(await mobile.page.locator('.summary-status-grid').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length),2);
    const rect = await actions.boundingBox();
    assert.ok(rect && rect.x>=0 && rect.x+rect.width<=390);

    const restricted = await open(browser,'travel',390,false);
    await restricted.page.getByRole('heading',{name:'Ringkasan Travel'}).waitFor();
    assert.equal(await restricted.page.getByRole('region',{name:'Perlu tindakan'}).count(), 0);
    assert.ok(!restricted.calls.some(url=>url.pathname.endsWith('/umrah-travel/overview')));
    console.log('Journey dashboard desktop, mobile, year navigation and access scenarios passed.');
  } finally {
    await browser?.close();
    server.kill();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
