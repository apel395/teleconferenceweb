const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium } = require('playwright');

const base = 'http://127.0.0.1:4181';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4181', '--strictPort'], {
  env: { ...process.env, VITE_API_URL: base + '/api' }, stdio: 'ignore'
});
const user = { id: 'kanwil-test', role: 'admin', name: 'Kanwil Test', access_version: 1, account_provisioned: true };
const modules = ['overview', 'manifests', 'settings', 'accounts'];
const contact = { name: 'Kanwil Test', configured: false };
const initial = { id: 'regular', hajj_year: 2026, hajj_type: 'REGULER', kloter_code: 'BTH-04', company_id: null,
  departure_at: '2026-12-03T18:15:00Z', published: false, version: 1 };
const schedules = [
  initial,
  { ...initial, id: 'special', kloter_code: 'CGK-04', hajj_type: 'HAJI_KHUSUS', company_id: 'travel', published: true },
  { ...initial, id: 'other-year', hajj_year: 2027, kloter_code: 'BTH-09' }
];
const saves = [];
let holdSave;
let nextSaveFails = false;

async function mockApi(route) {
  const req = route.request();
  const url = new URL(req.url());
  const year = Number(url.searchParams.get('year'));
  let status = 200;
  let data = {};
  switch (url.pathname.slice(4)) {
    case '/settings/access/me':
      data = { user, modules, role: user.role };
      break;
    case '/auth/me':
      data = { user };
      break;
    case '/workspace/notifications':
      data = { notifications: [] };
      break;
    case '/data/options':
      data = { companies: [{ id: 'travel', name: 'Travel Uji', organization_type: 'PIHK' }] };
      break;
    case '/data/schedules/kloters':
      assert.equal(url.searchParams.get('type'), 'REGULER');
      data = { kloters: year === 2026 ? ['BTH-04', 'BTH-07'] : [] };
      break;
    case '/data/schedules':
      if (req.method() === 'GET') {
        data = { schedules: schedules.filter(schedule => schedule.hajj_year === year) };
      } else {
        const body = req.postDataJSON();
        saves.push(body);
        if (nextSaveFails) {
          nextSaveFails = false;
          status = 409;
          data = { error: 'Jadwal sudah berubah.' };
        } else {
          if (holdSave) await holdSave.promise;
          const updated = { ...body, id: body.id || 'created', version: (body.version || 0) + 1 };
          updated.departure_at = new Date(body.departure_at).toISOString();
          const index = schedules.findIndex(schedule => schedule.id === updated.id);
          if (index === -1) schedules.push(updated);
          else schedules[index] = updated;
          data = { schedule: updated };
        }
      }
      break;
    case '/services/pilgrim-lookup': {
      const porsi = req.postDataJSON().porsi_number;
      const schedule = schedules.find(row => row.id === 'regular');
      const published = porsi === '00000001' && schedule.published;
      const entry = porsi === '99999999' ? null : {
        hajj_year: 2026, hajj_type: 'REGULER', kloter_code: 'BTH-04',
        departure_at: published ? schedule.departure_at : null, published
      };
      data = { entry, contact, message: entry ? 'Informasi jadwal Kanwil.' : 'Data belum tersedia.' };
      break;
    }
  }
  await route.fulfill({ status, json: data });
}

async function pageFor(browser, admin, viewport) {
  const context = await browser.newContext({ viewport, timezoneId: 'America/Los_Angeles' });
  if (admin) await context.addInitScript(profile => {
    const token = 'e30.' + btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })) + '.test';
    localStorage.setItem('kemenhaj-token', token);
    localStorage.setItem('kemenhaj-user', JSON.stringify(profile));
  }, user);
  await context.route('**/api/**', mockApi);
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  return page;
}

async function run() {
  let browser;
  try {
    for (let attempt = 0; attempt < 80; attempt++) {
      try { if ((await fetch(base)).ok) break; } catch {}
      if (attempt === 79) throw Error('Vite did not start');
      await delay(250);
    }
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE,
      args: process.env.CHROMIUM_EXECUTABLE ? ['--no-sandbox'] : []
    });
    const admin = await pageFor(browser, true, { width: 1440, height: 900 });
    await admin.goto(base + '/admin/jemaah?tab=schedules&year=2026');
    const table = admin.getByRole('table', { name: 'Jadwal keberangkatan' });
    const regular = table.getByRole('row').filter({ hasText: 'BTH-04' });
    await regular.getByRole('cell', { name: '01:15', exact: true }).waitFor();
    await regular.getByRole('cell', { name: '4 Desember 2026', exact: true }).waitFor();

    const panel = admin.getByRole('region', { name: 'Jadwal Keberangkatan' });
    await panel.getByLabel('Cari kloter').fill('CGK');
    await table.getByRole('cell', { name: 'Travel Uji', exact: true }).waitFor();
    assert.equal(await regular.count(), 0);
    await panel.getByLabel('Cari kloter').fill('');
    await panel.getByLabel('Jenis layanan').selectOption('REGULER');
    assert.equal(await table.getByText('CGK-04', { exact: true }).count(), 0);
    await panel.getByLabel('Status publikasi').selectOption('published');
    await panel.getByText('Tidak ada jadwal yang cocok dengan filter.').waitFor();
    await panel.getByLabel('Status publikasi').selectOption('draft');
    await regular.waitFor();
    await panel.getByLabel('Tahun haji', { exact: true }).fill('2027');
    await table.getByText('BTH-09', { exact: true }).waitFor();
    await panel.getByLabel('Tahun haji', { exact: true }).fill('2026');
    await regular.waitFor();

    await admin.getByRole('button', { name: 'Tambah Jadwal' }).click();
    const modal = admin.getByRole('dialog');
    await modal.waitFor();
    await admin.waitForFunction(() => document.querySelector('#departure-kloter-options option[value="BTH-07"]'));
    const checkbox = modal.getByRole('checkbox');
    assert.ok((await checkbox.boundingBox()).width < 25);
    await modal.getByLabel('Kloter', { exact: true }).fill('BTH-07');
    admin.once('dialog', dialog => dialog.dismiss());
    await admin.keyboard.press('Escape');
    assert.equal(await modal.isVisible(), true);
    admin.once('dialog', dialog => dialog.accept());
    await modal.getByRole('button', { name: 'Batal' }).click();
    await modal.waitFor({ state: 'hidden' });
    assert.equal(saves.length, 0);

    await admin.getByRole('button', { name: 'Edit jadwal BTH-04' }).click();
    assert.equal(await modal.getByLabel('Tanggal keberangkatan').inputValue(), '2026-12-04');
    assert.equal(await modal.getByLabel('Jam (WIB)').inputValue(), '01:15');
    await modal.getByLabel('Jam (WIB)').fill('18:28');
    await checkbox.check();
    nextSaveFails = true;
    await modal.getByRole('button', { name: 'Perbarui Jadwal' }).click();
    await modal.getByRole('alert').getByText('Jadwal sudah berubah.').waitFor();
    assert.equal(await regular.getByText('Belum dipublikasikan', { exact: true }).count(), 1);

    let release;
    holdSave = { promise: new Promise(resolve => { release = resolve; }) };
    await modal.getByRole('button', { name: 'Perbarui Jadwal' }).click();
    const busy = modal.getByRole('button', { name: 'Menyimpan…' });
    assert.equal(await busy.isDisabled(), true);
    await modal.locator('form').evaluate(form => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    await admin.waitForFunction(() => document.querySelector('dialog')?.open);
    for (let attempt = 0; saves.length < 2 && attempt < 20; attempt++) await delay(50);
    assert.equal(saves.length, 2);
    assert.equal(saves[1].departure_at, '2026-12-04T18:28:00+07:00');
    assert.equal(saves[1].version, 1);
    release();
    holdSave = null;
    await modal.waitFor({ state: 'hidden' });
    await panel.getByText('Jadwal tersimpan dengan status Dipublikasikan.').waitFor();
    await panel.getByLabel('Status publikasi').selectOption('published');
    await regular.getByRole('cell', { name: '18:28', exact: true }).waitFor();

    await panel.getByLabel('Status publikasi').selectOption('draft');
    await admin.getByRole('button', { name: 'Tambah Jadwal' }).click();
    await modal.getByLabel('Kloter', { exact: true }).fill('BTH-07');
    await modal.getByLabel('Tanggal keberangkatan').fill('2026-12-07');
    await modal.getByLabel('Jam (WIB)').fill('08:30');
    await modal.getByRole('button', { name: 'Simpan Jadwal' }).click();
    await modal.waitFor({ state: 'hidden' });
    await table.getByRole('row').filter({ hasText: 'BTH-07' }).getByText('Belum dipublikasikan', { exact: true }).waitFor();

    const mobile = await pageFor(browser, true, { width: 390, height: 844 });
    await mobile.goto(base + '/admin/jemaah?tab=schedules&year=2026');
    await mobile.getByRole('button', { name: 'Edit jadwal BTH-04' }).waitFor();
    assert.equal(await mobile.locator('.departure-table tbody tr').first().evaluate(row => getComputedStyle(row).display), 'grid');
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await mobile.getByRole('button', { name: 'Edit jadwal BTH-04' }).click();
    await mobile.keyboard.press('Escape');
    await mobile.getByRole('dialog').waitFor({ state: 'hidden' });

    const publicPage = await pageFor(browser, false, { width: 390, height: 844 });
    await publicPage.goto(base + '/layanan/cek-data-jemaah');
    const search = async porsi => {
      await publicPage.getByLabel('Nomor porsi *').fill(porsi);
      await publicPage.getByRole('button', { name: 'Lihat jadwal keberangkatan' }).click();
    };
    await search('00000001');
    for (const value of ['BTH-04', '2026', 'Haji reguler', 'Dipublikasikan', '4 Desember 2026', '18:28']) {
      await publicPage.getByText(value, { exact: true }).first().waitFor();
    }
    await search('00000002');
    await publicPage.getByText('Jadwal keberangkatan untuk kloter Anda belum dipublikasikan oleh Kanwil.', { exact: true }).waitFor();
    assert.equal(await publicPage.getByText('18:28', { exact: true }).count(), 0);
    await search('99999999');
    await publicPage.getByText('Data belum tersedia.', { exact: true }).waitFor();
    console.log('Departure schedule browser scenarios passed.');
  } finally {
    await browser?.close();
    server.kill();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
