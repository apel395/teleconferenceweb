const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium, webkit, devices } = require('playwright');

const base = 'http://127.0.0.1:4189';
const news = {
  title: 'Perkuat Profesionalitas Aparatur, Seluruh Pegawai Kanwil Kemenhaj Riau Terapkan Disiplin Berpakaian dan Bekerja Setiap Hari',
  slug: 'berita-kanwil-riau',
  category: 'Daerah',
  content: 'Pegawai Kanwil mengikuti pengarahan untuk memperkuat pelayanan jemaah.',
  thumbnail: '/uploads/test.webp',
  publishDate: '2026-12-28T02:02:00Z',
  status: 'published',
};

async function run() {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '4189', '--strictPort'], { stdio: 'ignore', env: { ...process.env, VITE_API_URL: base + '/api' } });
  let browser;
  try {
    for (let attempt = 0; attempt < 60; attempt++) {
      try { if ((await fetch(base)).ok) break; } catch { /* Wait for the test server. */ }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    browser = await (process.env.BERANDA_WEBKIT === '1' ? webkit : chromium).launch();
    const context = await browser.newContext({ ...devices['iPhone 13'] });
    await context.route('**/public-feed/kanwil-news', route => route.fulfill({ json: { data: { news: [
      news,
      { ...news, slug: 'berita-lain', title: 'Pelayanan Jemaah Riau', thumbnail: '/uploads/missing.webp' },
      { ...news, slug: 'berita-draf', title: 'Berita draf', status: 'draft' },
    ] } } }));
    await context.route('https://riau.haji.go.id/uploads/test.webp', route => route.fulfill({
      path: 'public/hero-beranda-mockup.webp',
    }));
    await context.route('https://riau.haji.go.id/uploads/missing.webp', route => route.fulfill({ status: 404 }));
    await context.route('**/api/**', route => route.fulfill({ json: { companies: [], materials: [] } }));
    const page = await context.newPage();
    await page.goto(base);
    const story = page.locator('article').filter({ has: page.getByRole('heading', { name: news.title, exact: true }) });
    await story.getByRole('heading').waitFor();
    assert.equal(await story.getByText('28 Desember 2026', { exact: true }).count(), 1);
    assert.equal(await story.getByRole('link').getAttribute('href'), 'https://riau.haji.go.id/berita/berita-kanwil-riau');
    assert.equal(await page.getByRole('heading', { name: 'Berita draf' }).count(), 0);
    assert.equal(await page.locator('.portal-news-track').count(), 0);
    const missing = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Pelayanan Jemaah Riau' }) });
    await missing.scrollIntoViewIfNeeded();
    await missing.locator('img').waitFor({ state: 'detached' });
    assert.equal(await missing.getByRole('link').isVisible(), true);

    for (const width of [320, 390, 430, 720]) {
      await page.setViewportSize({ width, height: 844 });
      await story.scrollIntoViewIfNeeded();
      const result = await story.evaluate(async article => {
        const photo = article.querySelector('img');
        const heading = article.querySelector('h3');
        await photo.decode();
        const box = photo.getBoundingClientRect();
        const title = heading.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(heading);
        const text = range.getBoundingClientRect();
        const hero = document.querySelector('.portal-hero-art');
        await hero.decode();
        const heroBox = hero.getBoundingClientRect();
        return {
          naturalImage: Math.abs(box.height - box.width * photo.naturalHeight / photo.naturalWidth) < 2,
          naturalHero: Math.abs(heroBox.height - heroBox.width * hero.naturalHeight / hero.naturalWidth) < 2,
          fullTitle: text.bottom <= title.bottom + 2 && text.right <= title.right + 2,
          imageAboveText: box.bottom <= title.top,
          fits: document.documentElement.scrollWidth <= innerWidth + 1,
        };
      });
      assert.deepEqual(result, { naturalImage: true, naturalHero: true, fullTitle: true, imageAboveText: true, fits: true }, `viewport ${width}px`);
      const header = page.locator('.home-header');
      assert.equal(await header.getByRole('link', { name: 'Masuk', exact: true }).getAttribute('href'), '/masuk');
      assert.equal(await header.getByRole('link', { name: 'Hubungi Admin', exact: true }).getAttribute('href'), '/hubungi-admin');
      await page.getByRole('button', { name: 'Buka menu' }).click();
      await page.locator('.home-header nav').getByRole('link', { name: 'Layanan', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Tutup menu' }).click();
      const footer = page.locator('.site-footer');
      assert.equal(await footer.getByRole('link', { name: 'Cek status pengajuan' }).getAttribute('href'), '/cek-status');
      assert.equal(await footer.locator('a[href^="tel:"]').count(), 1);
    }
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const actual = await page.locator('.portal-kanwil-profile').evaluate(section => {
        const sectionBox = section.getBoundingClientRect();
        const photo = section.querySelector('img').getBoundingClientRect();
        const copy = section.querySelector('h2').getBoundingClientRect();
        return {
          fullWidth: Math.abs(photo.width - innerWidth) <= 1 && Math.abs(photo.left) <= 1,
          onTop: copy.top >= photo.top && copy.bottom <= photo.bottom && photo.top === sectionBox.top,
        };
      });
      assert.deepEqual(actual, { fullWidth: true, onTop: true }, `Kanwil photo at ${width}px`);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    const cards = [
      ['Informasi Haji', 'Layanan Satu Pintu'],
      ['Informasi Umrah', 'Direktori PPIU / PIHK Riau'],
      ['Pendaftaran & Pelunasan Haji', 'Cek Data Jemaah'],
      ['Perizinan PPIU/PIHK', 'Pengajuan Akun Travel'],
      ['Manasik & Pembinaan', 'Tutorial Manasik'],
      ['Data & Rekapitulasi', 'Cek Data Jemaah'],
      ['Layanan Konsultasi', 'Minta Video Call'],
      ['Pengaduan Jemaah', 'Pengaduan Jemaah'],
    ];
    for (const [from, to] of cards) {
      await page.goto(base);
      const card = page.getByRole('region', { name: 'Fitur Layanan' }).getByRole('link', { name: new RegExp('^' + from) });
      const icon = await card.locator('img').getAttribute('src');
      await card.click();
      const title = page.getByRole('heading', { name: to, exact: true });
      assert.equal(await title.locator('img').getAttribute('src'), icon, from);
      if (from === 'Informasi Haji') {
        const lookup = page.getByRole('link', { name: /^Cek Data Jemaah/ });
        assert.equal(await lookup.locator('img').getAttribute('src'), icon, 'Informasi Haji catalog');
        await lookup.click();
        assert.equal(await page.getByRole('heading', { name: 'Cek Data Jemaah', exact: true }).locator('img').getAttribute('src'), icon);
      }
    }
    console.log('Beranda mobile: long titles, full photos, missing images and navigation fit at 320–720px.');
  } finally {
    await browser?.close();
    server.kill();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
