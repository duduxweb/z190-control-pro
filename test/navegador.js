'use strict';
// Precisa do Chromium do Playwright (npx playwright install chromium) ou de CHROMIUM_PATH,
// e de internet para React/Babel (unpkg), baixados uma vez por execução.
const { chromium } = require('playwright');
const cache = new Map();
const baixar = url => { if (!cache.has(url)) cache.set(url, fetch(url).then(async r => { if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.text(); })); return cache.get(url); };

async function abrirNavegador() {
  const nav = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  async function abrir(url, opcoes = {}) {
    const ctx = await nav.newContext({ viewport: { width: 1280, height: 820 }, ...opcoes });
    await ctx.route('https://unpkg.com/**', async r => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await baixar(r.request().url()) }));
    const p = await ctx.newPage();
    p.erros = [];
    p.on('pageerror', e => p.erros.push(e.message));
    p.on('response', r => { if (r.status() === 404) p.erros.push(`404 ${r.url()}`); });
    await p.goto(url);
    await p.locator('h1').waitFor();
    return p;
  }
  return { nav, abrir };
}
module.exports = { abrirNavegador };
