'use strict';
// Sem navegador: cópia do Style íntegra, rotas usadas pelas telas, comandos MIDI e nada privado no painel.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { createHash } = require('crypto');
const RAIZ = path.join(__dirname, '..');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const sha = f => { let b = fs.readFileSync(path.join(RAIZ, f)); if (/\.(css|js)$/.test(f)) b = Buffer.from(b.toString('utf8').replaceAll('\r\n', '\n')); return createHash('sha256').update(b).digest('hex'); };
const VENDOR = 'public/vendor/madruga-style';
const TELAS = ['public/index.html', 'public/savona-panel.html', ...fs.readdirSync(path.join(RAIZ, 'public/app')).map(f => `public/app/${f}`)];

test('cópia do Madruga Style 2.0.1 bate com o registro', () => {
  const registro = JSON.parse(ler(`${VENDOR}/madruga-style.json`));
  assert.equal(registro.versao, '2.0.1');
  for (const { arquivo, sha256 } of registro.arquivos) {
    if (arquivo === 'MADRUGA_STYLE.md') continue; // guia interno: fora do repositório público
    assert.equal(sha(`${VENDOR}/${arquivo}`), sha256, arquivo);
    if (arquivo.startsWith('fontes/')) assert.equal(sha(`public/vendor/fonts/${path.basename(arquivo)}`), sha256);
  }
});

test('as rotas chamadas pelas telas existem nos servidores', () => {
  const rotas = f => [...ler(f).matchAll(/app\.(get|post|put|delete)\(["']([^"']+)["']/g)].map(m => m[2]).filter(r => r.startsWith('/api/'));
  const casa = (rota, lista) => lista.some(r => new RegExp(`^${r.replace(/:\w+/g, '[^/]+')}$`).test(rota));
  const usadas = f => [...ler(f).matchAll(/['"`](\/api\/[^'"`]*)['"`]/g)].map(m => m[1].replace(/\$\{[^}]+\}/g, 'x'));
  for (const [tela, servidor] of [['public/app/painel.jsx', 'server.js'], ['public/app/midi.jsx', 'z190-midi-server.js']]) {
    const lista = rotas(servidor), chamadas = usadas(tela);
    assert.ok(chamadas.length >= 5, tela);
    for (const c of chamadas) assert.ok(casa(c, lista), `${tela} chama ${c}, que não existe em ${servidor}`);
  }
});

// Já faltavam na CLI antes deste painel: o catálogo oferece, z190-multi.js não trata. Ao implementar, tire daqui.
const SEM_CLI = ['af-toggle', 'iris-step', 'zoom-var'];

test('comandos do catálogo MIDI existem na CLI, salvo a pendência conhecida', () => {
  const janela = {};
  new Function('window', ler('public/app/midi-catalogo.js'))(janela);
  const cli = ler('z190-multi.js');
  assert.equal(janela.Z190_PRESETS.length, 11);
  const faltam = new Set();
  for (const p of janela.Z190_PRESETS.filter(x => x.group !== 'Custom')) {
    const b = p.build(Object.fromEntries(p.fields.map(f => [f.key, f.def ?? f.options?.[0]])));
    const cmds = [b.on, b.off, b.onChange].filter(Boolean).map(x => x.cmd);
    assert.ok(cmds.length, p.id);
    for (const c of cmds) if (!cli.includes(`case '${c.split(' ')[0]}'`)) faltam.add(c.split(' ')[0]);
  }
  assert.deepEqual([...faltam].sort(), SEM_CLI);
});

test('painel público sem endereço interno, credencial ou folha de estilo externa', () => {
  for (const f of TELAS) {
    const t = ler(f);
    assert.doesNotMatch(t, /\b(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|100\.\d+\.\d+\.\d+)\b/, f);
    assert.doesNotMatch(t, /ABCD1234|\.ts\.net/, f);
    assert.doesNotMatch(t, /tailwindcss|fonts\.googleapis/, f);
  }
});

test('versão visível igual à do pacote', () => {
  const { version } = JSON.parse(ler('package.json'));
  assert.match(ler('public/app/casca.jsx'), new RegExp(`numero: '${version.replaceAll('.', '\\.')}'`));
  assert.equal(JSON.parse(ler('package-lock.json')).version, version);
  assert.ok(ler('CHANGELOG.md').includes(`## [${version}]`));
});
