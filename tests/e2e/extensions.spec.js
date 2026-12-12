/* global chrome */
// Carrega as duas extensões num Chromium real e confere se instalam sem erro.
const { test, expect, chromium } = require('@playwright/test');
const path = require('node:path');

const EXTENSIONS = {
  instagram: { dir: path.join(__dirname, '../../extensions/instagram'), title: 'Baixar vídeo do Instagram' },
  twitter: { dir: path.join(__dirname, '../../extensions/twitter'), title: 'Baixar vídeo do Twitter (X)' }
};

let context;
const workers = {};

test.beforeAll(async () => {
  const dirs = Object.values(EXTENSIONS).map(e => e.dir).join(',');
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    executablePath: process.env.CHROMIUM_PATH || undefined, // opcional: usar um Chromium já instalado
    args: [`--disable-extensions-except=${dirs}`, `--load-extension=${dirs}`]
  });

  // Espera os dois service workers subirem.
  const deadline = Date.now() + 15_000;
  while (context.serviceWorkers().length < 2 && Date.now() < deadline) {
    await context.waitForEvent('serviceworker', { timeout: 5_000 }).catch(() => {});
  }
  for (const sw of context.serviceWorkers()) {
    const manifest = await sw.evaluate(() => chrome.runtime.getManifest());
    const key = /Instagram/.test(manifest.name) ? 'instagram' : 'twitter';
    workers[key] = { sw, id: new URL(sw.url()).host, manifest };
  }
});

test.afterAll(async () => {
  await context?.close();
});

for (const [key, ext] of Object.entries(EXTENSIONS)) {
  test.describe(key, () => {
    test('service worker inicia e carrega lib.js', async () => {
      expect(workers[key], 'service worker não iniciou').toBeTruthy();
      const lib = key === 'instagram' ? 'IGDL' : 'TWDL';
      const exported = await workers[key].sw.evaluate(name => Object.keys(globalThis[name] || {}), lib);
      expect(exported).toContain('isAllowedVideoUrl');
    });

    test('service worker recusa downloads fora do domínio permitido', async () => {
      const ok = await workers[key].sw.evaluate(
        name => globalThis[name].isAllowedVideoUrl('https://exemplo.com/video.mp4'),
        key === 'instagram' ? 'IGDL' : 'TWDL'
      );
      expect(ok).toBe(false);
    });

    test('popup abre sem erros de JavaScript', async () => {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(`chrome-extension://${workers[key].id}/popup.html`);
      await expect(page.locator('h1')).toHaveText(ext.title);
      await expect(page.locator('#current')).toBeVisible();
      await expect(page.locator('#url')).toBeFocused();

      // Link inválido mostra mensagem de erro amigável.
      await page.fill('#url', 'https://exemplo.com/qualquer');
      await page.click('#go');
      await expect(page.locator('#status')).toHaveClass(/error/);

      expect(errors).toEqual([]);
      await page.close();
    });
  });
}
