'use strict';
// Todas as telas, nos dois temas e larguras: rolagem lateral, contraste AA e alvos de toque.
const test = require('node:test'), assert = require('node:assert/strict');
const { iniciar } = require('./ambiente');
const { abrirNavegador } = require('./navegador');

let amb, nav, abrir;
test.before(async () => { [amb, { nav, abrir }] = await Promise.all([iniciar(), abrirNavegador()]); });
test.after(async () => { await nav?.close(); await amb?.fechar(); });

const ROTAS = [['', '#/inicio'], ['', '#/monitor/cam-1'], ['', '#/monitor/cam-3'], ['', '#/cameras'], ['', '#/aparencia'], ['midi', '#/execucao'], ['midi', '#/funcoes'], ['midi', '#/vinculos'], ['midi', '#/logs']];
for (const largura of [1280, 390]) {
  test(`sem rolagem lateral, alvos de toque e contraste em ${largura} px`, async () => {
    const celular = largura === 390, problemas = [];
    const opcoes = { viewport: { width: largura, height: 844 }, hasTouch: celular, isMobile: celular };
    const paginas = Object.fromEntries(await Promise.all([['', `${amb.url}/`], ['midi', `${amb.urlMidi}/savona-panel.html`]].map(async ([k, u]) => [k, await abrir(u, opcoes)])));
    for (const tema of ['dark', 'light']) for (const [srv, rota] of ROTAS) {
      const p = paginas[srv];
      await p.evaluate(([t, r]) => { document.documentElement.dataset.theme = t; location.hash = r; }, [tema, rota]);
      await p.waitForTimeout(200); // troca de tela e transições de cor
      await p.locator('main .md-block:visible').first().waitFor();
      const r = await p.evaluate(toque => {
        const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const rgba = cor => { c.clearRect(0, 0, 1, 1); c.fillStyle = cor; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
        const luz = v => { const [x, y, z] = v.map(n => (n /= 255) <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4); return .2126 * x + .7152 * y + .0722 * z; };
        const fundo = e => { const camadas = []; for (; e; e = e.parentElement) { const f = rgba(getComputedStyle(e).backgroundColor); camadas.push(f); if (f[3] === 255) break; } let b = [255, 255, 255]; for (const f of camadas.reverse()) b = b.map((n, i) => n + (f[i] - n) * f[3] / 255); return b; };
        const visivel = e => e.checkVisibility() && e.getClientRects().length;
        const main = document.querySelector('main'), ruins = [];
        if (document.documentElement.scrollWidth > innerWidth || main.scrollWidth > main.clientWidth) ruins.push(`rolagem lateral ${main.scrollWidth}/${main.clientWidth}`);
        for (const e of document.querySelectorAll('.md-shell *')) {
          if (!visivel(e) || e.closest('dialog,svg,.md-sr') || e.matches(':disabled')) continue;
          if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue;
          const f = fundo(e), a = luz(rgba(getComputedStyle(e).color).slice(0, 3)), b = luz(f), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
          if (k < 4.5) ruins.push(`contraste ${k.toFixed(2)} em "${e.textContent.trim().slice(0, 30)}"`);
        }
        if (toque) for (const e of document.querySelectorAll('button,a,select,input,textarea')) {
          if (!visivel(e) || e.closest('dialog,.md-theme')) continue;
          const alvo = e.matches('[type=checkbox]') ? e.closest('label') : e, h = alvo.getBoundingClientRect().height;
          if (h < 43.5) ruins.push(`alvo de ${h}px: ${(e.textContent || e.className).trim().slice(0, 30)}`);
        }
        return ruins;
      }, celular);
      problemas.push(...r.map(x => `${rota} ${tema}: ${x}`));
    }
    for (const p of Object.values(paginas)) { assert.deepEqual(p.erros, []); await p.context().close(); }
    assert.deepEqual(problemas, []);
  });
}
