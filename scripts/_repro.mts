import { chromium } from 'playwright-core';

const BASE = 'http://localhost:3000';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'es-CL', timezoneId: 'America/Santiago' });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log(`[console:error]`, m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 300)));
page.on('requestfailed', (r) => console.log('[reqfail]', r.url().slice(0, 200), r.failure()?.errorText));

try {
  // The exact flow the user reported: book -> login -> name -> Continuar
  await page.goto(`${BASE}/b/nico-fades/book?service=b7963921-6b60-4c1b-a7bf-95495602ef06`, { waitUntil: 'networkidle' });
  await page.locator('.slot').first().click();
  await page.getByRole('button', { name: 'Reservar esta hora' }).click();
  await page.waitForURL(/\/login/, { timeout: 15000 });
  console.log('--- 1. login page:', page.url().slice(0, 100));
  await page.getByLabel('Celular').fill('9 5555 0101');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL(/\/login\/name/, { timeout: 15000 });
  console.log('--- 2. name page:', page.url().slice(0, 100));
  await page.getByLabel('Nombre y apellido').fill('tito');
  await page.getByRole('button', { name: 'Continuar' }).click();
  console.log('--- 3. clicked Continuar');
  await page.waitForTimeout(12000);
  console.log('--- 4. URL after 12s:', page.url().slice(0, 100));
  const btn = page.getByRole('button', { name: /Continuar|Guardando/i });
  console.log('--- 5. submit button count:', await btn.count());
  if (await btn.count() > 0) console.log('--- 5b. button text:', await btn.first().textContent());
  await page.screenshot({ path: '/tmp/filo-repro/name-after.png', fullPage: true });
} catch (e) {
  console.log('--- ERROR:', e.message);
  console.log('--- current url:', page.url());
  await page.screenshot({ path: '/tmp/filo-repro/error.png', fullPage: true });
} finally {
  await browser.close();
}
