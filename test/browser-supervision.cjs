const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { chromium } = require('playwright');

const origin = 'http://127.0.0.1:4186';
const listPath = '/admin/pengawasan';
const reportApi = '/api/supervisions/test-report';
const account = { id: 'admin-test', name: 'Admin Uji', role: 'admin', account_provisioned: true };

async function open(browser, viewport) {
  let report;
  let failNextItem = true;
  let uploads = 0;
  const context = await browser.newContext({ viewport });
  await context.addInitScript(user => {
    localStorage.setItem('kemenhaj-user', JSON.stringify(user));
    localStorage.setItem('kemenhaj-token', 'e30.' + btoa(JSON.stringify({ exp: Math.floor(Date.now()/1000)+3600 })) + '.test');
  }, account);

  await context.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (path === '/api/auth/me') return json({ user: account });
    if (path === '/api/settings/access/me') return json({ user: account, role: 'admin', modules: ['overview', 'supervision'] });
    if (path === '/api/workspace/notifications') return json({ notifications: [] });
    if (path === '/api/supervisions') {
      if (method === 'GET') return json({ supervisions: report ? [report] : [] });
      assert.equal(method, 'POST');
      report = { ...request.postDataJSON(), id: 'test-report', reference: 'SUP-TEST', status: 'DRAFT', items: [], attachments: [] };
      return json({ supervision: report });
    }
    if (path === reportApi && method === 'GET') return json({ supervision: report });
    if (path.startsWith(reportApi + '/items/') && method === 'PUT') {
      if (failNextItem) {
        failNextItem = false;
        return json({ error: 'Gagal simpan simulasi' }, 500);
      }
      const item = request.postDataJSON();
      assert.equal(item.item_code, 'DOC-01');
      report.items = [item];
      return json({ item });
    }
    if (path === reportApi + '/attachments' && method === 'POST') {
      assert.equal(request.headers()['x-file-type'], 'application/pdf');
      uploads++;
      const attachment = { id: 'file-1', file_name: 'bukti.pdf', mime_type: 'application/pdf' };
      report.attachments.push(attachment);
      return json({ attachment });
    }
    if (path === reportApi + '/attachments/file-1' && method === 'DELETE') {
      assert.equal(uploads, 1);
      report.attachments = [];
      return json({ ok: true });
    }
    if (path === reportApi + '/submit' && method === 'POST') {
      assert.equal(report.items[0].notes, 'Paspor diperiksa');
      report.status = 'SUBMITTED';
      return json({ supervision: report });
    }
    if (path === reportApi + '/finalize' && method === 'POST') {
      assert.equal(report.status, 'SUBMITTED');
      assert.equal(request.postDataJSON().decision, 'DIIZINKAN_BERANGKAT');
      report.status = 'FINAL';
      return json({ supervision: report });
    }
    return json({});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin + listPath);
  return page;
}

async function run() {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4186', '--strictPort'], {
    env: { ...process.env, VITE_API_URL: origin + '/api' }, stdio: 'ignore'
  });
  let browser;
  try {
    for (let attempt = 0; attempt < 80; attempt++) {
      try { if ((await fetch(origin)).ok) break; } catch {}
      if (attempt === 79) throw new Error('Vite did not start');
      await delay(250);
    }
    browser = await chromium.launch({ args: ['--no-sandbox'] });
    const page = await open(browser, { width: 390, height: 844 });
    await page.getByText('Belum ada laporan pengawasan.', { exact: true }).waitFor();
    await page.getByRole('searchbox', { name: 'Cari pengawasan' }).fill('PPIU Uji');
    await page.getByRole('link', { name: 'Pengawasan baru' }).click();
    await page.getByLabel('Nama PPIU *', { exact: true }).fill('PPIU Uji');
    await page.getByRole('button', { name: 'Simpan draf' }).click();
    await page.getByRole('heading', { name: 'PPIU Uji' }).waitFor();
    await page.getByRole('link', { name: 'Checklist', exact: true }).click();
    await page.locator('#supervision-checklist:focus').waitFor();
    const item = page.getByRole('group', { name: 'Paspor masih berlaku minimal 6 bulan' });
    await item.getByRole('button', { name: 'Ya', exact: true }).click();
    await page.getByRole('alert').getByText(/DOC-01: Gagal simpan simulasi/).waitFor();
    assert.equal(await item.getByRole('button', { name: 'Ya', exact: true }).getAttribute('aria-pressed'), 'false');
    await item.getByRole('button', { name: 'Ya', exact: true }).click();
    await page.getByText('1 dari 13 indikator dijawab', { exact: true }).waitFor();
    await item.getByLabel('Catatan pemeriksaan').fill('Paspor diperiksa');
    assert.equal(await page.getByRole('button', { name: 'Ajukan pemeriksaan' }).isDisabled(), true);
    await item.getByRole('button', { name: 'Simpan catatan' }).click();
    await page.getByRole('button', { name: 'Ajukan pemeriksaan' }).waitFor();
    const evidence = page.locator('#supervision-evidence');
    await evidence.locator('input[type=file]').first().setInputFiles({
      name: 'bukti.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-test')
    });
    await evidence.getByRole('button', { name: 'Hapus bukti.pdf' }).click();
    await evidence.getByText('Belum ada bukti.').waitFor();
    await page.getByRole('button', { name: 'Ajukan pemeriksaan' }).click();
    await page.getByRole('combobox', { name: /^Keputusan/ }).selectOption('DIIZINKAN_BERANGKAT');
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Finalisasi pengawasan' }).click();
    await page.getByText('Pengawasan telah final dan dikunci.', { exact: true }).waitFor();
    assert.equal(await page.getByRole('combobox', { name: /^Keputusan/ }).isDisabled(), true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.getByRole('link', { name: 'Kembali ke daftar' }).click();
    await page.locator('.supervision-mobile').getByRole('link', { name: 'Buka SUP-TEST' }).waitFor();
    assert.equal(await page.getByRole('searchbox').inputValue(), 'PPIU Uji');
    await page.getByRole('combobox', { name: /^Status/ }).selectOption('DRAFT');
    await page.getByText('Tidak ada laporan yang cocok dengan filter.').waitFor();
    await page.getByRole('button', { name: 'Reset filter' }).click();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('rowheader', { name: /PPIU Uji/ }).waitFor();
    console.log('Supervision mobile and desktop regression passed.');
  } finally {
    await browser?.close();
    server.kill();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
