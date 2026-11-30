// Genera los íconos de la PWA desde un SVG. Correr con: pnpm tsx scripts/icons.mts
import { chromium } from 'playwright-core';

// Una F gruesa cortada en diagonal: el filo.
const svg = (pad: number) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#23493d"/>
  <g transform="translate(${pad} ${pad}) scale(${(512 - pad * 2) / 512})">
    <path d="M150 96h236v84H250v52h116v80H250v104H150Z" fill="#f3f4f1"/>
    <path d="M90 360 430 150" stroke="#23493d" stroke-width="22"/>
    <path d="M118 372 430 180" stroke="#c7362b" stroke-width="10"/>
  </g>
</svg>`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
for (const [name, size, pad] of [['icon-192.png', 192, 20], ['icon-512.png', 512, 20], ['icon-maskable-512.png', 512, 90], ['apple-icon.png', 180, 20]] as const) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${svg(pad).replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
  await page.screenshot({ path: name === 'apple-icon.png' ? `app/${name}` : `public/${name}`, omitBackground: false });
}
await browser.close();
console.log('íconos listos');
