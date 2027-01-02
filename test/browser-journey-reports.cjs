const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium } = require('playwright');

const base = 'http://127.0.0.1:4179';
const user = { id: 'travel-test', name: 'Penyelenggara Uji', role: 'travel', company_id: 'company-test', account_provisioned: true };
const report = {
  id: '00000000-0000-4000-8000-000000000008', reference: 'UMR-TKT-FIXTURE', journey_status: 'RETURNING',
  created_at: '2026-12-02T01:00:00Z', updated_at: '2026-12-02T01:00:00Z',
  form_data: { ppiu_name: 'Penyelenggara Uji', journey_type: 'HAJI_KHUSUS', airline: 'Saudia', route: 'Pekanbaru → Jeddah',
    travel_date: '2026-12-02', travel_time: '08:00', flight_number: 'SV-123', items: [], officer_names: [] },
  return_form_data: { route: 'Jeddah → Pekanbaru', travel_date: '2026-12-15', travel_time: '14:00' },
  journey_history: []
};
const closedReport = {
  ...report, id: '00000000-0000-4000-8000-000000000009', reference: 'UMR-HISTORY-FIXTURE', journey_status: 'CLOSED',
  journey_history: [{ at: '2026-12-16T01:00:00Z', actor_name: 'Petugas Uji', action: 'CLOSED', state: 'CLOSED' }]
};
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4179', '--strictPort'], {
  env: { ...process.env, VITE_API_URL: base + '/api' }, stdio: 'ignore'
});

async function open(browser, viewport) {
  const context = await browser.newContext({ viewport, timezoneId: 'America/Los_Angeles' });
  await context.addInitScript(profile => {
    localStorage.setItem('kemenhaj-user', JSON.stringify(profile));
    localStorage.setItem('kemenhaj-token', 'e30.' + btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })) + '.test');
  }, user);
  await context.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    let response = {};
    switch (url.pathname) {
      case '/api/settings/access/me':
        response = { user, role: user.role, company_id: user.company_id, modules: ['overview','journeys'] };
        break;
      case '/api/workspace/notifications':
        response = { notifications: [] };
        break;
      case '/api/operations/umrah-travel/options':
        response = { airlines: ['Saudia'], routes: [report.form_data.route, report.return_form_data.route] };
        break;
      case '/api/operations/umrah-travel': {
        const candidate = url.searchParams.get('scope') === 'history' ? closedReport : report;
        const match = (!url.searchParams.get('q') || url.searchParams.get('q') === candidate.reference) &&
          (!url.searchParams.get('route') || url.searchParams.get('route') === candidate.return_form_data.route);
        response = { reports: match ? [candidate] : [], total: match ? 1 : 0 };
        break;
      }
      case '/api/operations/umrah-travel/' + report.id:
        response = { report };
        break;
      case '/api/operations/umrah-travel/' + closedReport.id:
        response = { report: closedReport };
        break;
    }
    await route.fulfill({ json: response });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(base + '/travel/tiket-perjalanan');
  return page;
}

async function run() {
  let browser;
  try {
    for (let i = 0; i < 80; i++) {
      try { if ((await fetch(base)).ok) break; } catch {}
      if (i === 79) throw Error('Vite did not start');
      await delay(250);
    }
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE, args: ['--no-sandbox'] });
    const desktop = await open(browser, { width: 1440, height: 900 });
    await desktop.getByRole('columnheader', { name: 'Nomor Laporan' }).waitFor();
    await desktop.getByRole('columnheader', { name: 'Penyelenggara' }).waitFor();
    await desktop.getByRole('link', { name: 'Buat Laporan Perjalanan' }).waitFor();
    const list = desktop.getByRole('region', { name: 'Daftar laporan perjalanan', exact: true });
    const search = list.getByRole('searchbox', { name: 'Cari laporan perjalanan' });
    await search.fill('no match');
    await list.getByRole('button', { name: 'Cari', exact: true }).click();
    await list.getByText('Tidak ada laporan yang sesuai dengan pencarian atau filter.').waitFor();
    await list.getByRole('button', { name: 'Reset pencarian dan filter' }).click();
    await list.getByText(report.reference, { exact: true }).first().waitFor();
    await search.fill(report.reference);
    await list.getByRole('button', { name: 'Cari', exact: true }).click();
    await desktop.waitForURL(url => url.searchParams.get('q') === report.reference);
    await list.getByRole('link', { name: 'Lihat Laporan', exact: true }).click();
    await desktop.getByRole('heading', { name: 'Penyelenggara Uji' }).waitFor();
    await desktop.getByRole('heading', { name: 'Tindakan Laporan' }).waitFor();
    assert.equal(await desktop.locator('[aria-current="step"]').count(), 1);
    await desktop.getByRole('navigation', { name: 'Bagian laporan perjalanan' }).getByRole('link', { name: 'Kepulangan' }).click();
    await desktop.locator('#journey-return:focus').waitFor();
    await desktop.getByRole('link', { name: 'Lihat riwayat aktivitas' }).click();
    await desktop.getByRole('heading', { name: 'Riwayat Aktivitas' }).waitFor();
    assert.equal(await desktop.getByRole('heading', { name: 'Tindakan Laporan' }).count(), 0);
    await desktop.getByRole('link', { name: /Kembali ke tiket aktif/ }).click();
    await desktop.waitForURL(url => url.pathname === '/travel/tiket-perjalanan' && url.searchParams.get('q') === report.reference);
    await desktop.context().close();

    const mobile = await open(browser, { width: 390, height: 844 });
    await mobile.locator('.journey-ticket-card').waitFor();
    assert.equal(await mobile.locator('.journey-desktop-table').isVisible(), false);
    const rect = await mobile.locator('.journey-ticket-card').boundingBox();
    assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= 390);
    await mobile.getByRole('button', { name: 'Filter', exact: true }).click();
    await mobile.getByLabel('Rute penerbangan').selectOption(report.return_form_data.route);
    await mobile.getByRole('button', { name: 'Hapus filter Jeddah → Pekanbaru' }).waitFor();
    await mobile.locator('.journey-ticket-card').waitFor();
    await mobile.getByRole('button', { name: 'Hapus filter Jeddah → Pekanbaru' }).click();
    await mobile.waitForURL(url => !url.searchParams.has('route'));
    await mobile.getByRole('navigation', { name: 'Daftar perjalanan' }).getByRole('link', { name: 'Riwayat Perjalanan' }).click();
    await mobile.locator('.journey-ticket-card').getByText(closedReport.reference, { exact: true }).waitFor();
    await mobile.locator('.journey-ticket-card').getByRole('link').click();
    await mobile.getByText('Petugas Uji', { exact: false }).waitFor();
    assert.equal(await mobile.getByRole('heading', { name: 'Tindakan Laporan' }).count(), 0);
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await mobile.getByRole('link', { name: /Kembali ke riwayat perjalanan/ }).click();
    await mobile.waitForURL(url => url.pathname === '/travel/riwayat-perjalanan');
    console.log('Journey report desktop and mobile scenarios passed.');
  } finally {
    await browser?.close();
    server.kill();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
