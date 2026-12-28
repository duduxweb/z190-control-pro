'use strict';
// Sobe os servidores reais (server.js e z190-midi-server.js) numa pasta temporária.
// Só o que fala com equipamento é simulado: z190-status.js, z190-multi.js, z190-midi.js e easymidi.
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const RAIZ = path.join(__dirname, '..');

const CAMERAS = [ // endereços da faixa de documentação (RFC 5737)
  { id: 'cam-1', name: 'Câmera 1', ip: '192.0.2.10', user: 'operador', password: 'senha-de-teste', port: 80 },
  { id: 'cam-2', name: 'Câmera 2', ip: '192.0.2.11', user: 'operador', password: 'senha-de-teste', port: 80 },
  { id: 'cam-3', name: 'Câmera 3', ip: '192.0.2.12', user: 'operador', password: 'senha-de-teste', port: 80 },
];
const STATUS = {
  iris: '4.0', iris_method: 'Manual', iris_closed: false, gain: '6dB', gain_method: 'Manual', gain_mode: 'dB', shutter: '1/100', shutter_mode: 'Speed',
  shutter_method: 'Automatic', shutter_ecs: false, nd: '1/16', nd_method: 'Manual', wb_mode: 'Memory A', wb_method: 'Manual', wb_kelvin: 5600,
  wb_kelvin_preset: 3200, wb_kelvin_memA: 5600, wb_kelvin_memB: 4300, wb_atw_active: false, zoom: 42, zoom_velocity: 0, focus_distance: '3.5', focus_unit: 'm',
  focus_method: 'Automatic', lens_mount: 'Fixed', sqmotion: false, rec_main: 'Recording', rec_proxy: 'Stop', timecode: '01:23:45:12', timecode_type: 'Free Run', timecode_locked: false,
  mediabox_mode: 'Rec', video_fps: '59.94', video_codec: 'XAVC-L', video_width: 1920, video_height: 1080, video_scan: 'Interlace', video_bitrate: 50, video_chroma: '4:2:2',
  shooting_mode: 'Normal', gamma_enabled: true, gamma_type: 'STD', gamma_value: 'STD5', battery_pct: 78, battery_min: 142, battery_v: 15.1, battery_type: 'Info', colorbars: false,
  storage_status: { A: 'Ready', B: 'Ready' }, storage_avail: { A: '118min', B: '240min' }, audio: { ch1: 3, ch2: 2, ch3: 1, ch4: 4 },
};
const POR_IP = { '192.0.2.10': STATUS, '192.0.2.11': { ...STATUS, rec_main: 'Stop', battery_pct: 16, battery_min: 22, colorbars: true, colorbars_type: '100%', wb_mode: 'ATW' } };

async function iniciar({ cameras = CAMERAS, midi = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'z190-teste-'));
  const gravar = (nome, texto) => { fs.mkdirSync(path.dirname(path.join(dir, nome)), { recursive: true }); fs.writeFileSync(path.join(dir, nome), texto); };
  fs.cpSync(path.join(RAIZ, 'public'), path.join(dir, 'public'), { recursive: true });
  for (const f of ['logger.js', 'z190-midi-server.js']) fs.copyFileSync(path.join(RAIZ, f), path.join(dir, f));
  const original = fs.readFileSync(path.join(RAIZ, 'server.js'), 'utf8');
  const servidor = original.replace('const PORT = 3000;', 'const PORT = 0;')
    .replace(/(STATUS_REFRESH_INTERVAL_MS|STATUS_MAX_STALE_MS) = 2000/g, '$1 = 15000') // cada leitura abre um processo por câmera
    .replace('writeLog("server", step, details);', '').replace('server.listen(PORT, () => {', 'server.listen(PORT, () => {\n  console.log("PORTA", server.address().port);');
  if (!servidor.includes('PORTA') || !servidor.includes('PORT = 0') || !servidor.includes('STALE_MS = 15000')) throw new Error('server.js mudou: ajuste test/ambiente.js');
  gravar('server.js', servidor);
  gravar('config.json', JSON.stringify({ cameras, presets: [{ id: 'p1', name: 'Estúdio', cameraIds: ['cam-1', 'cam-2'] }], activeCameraId: cameras[0]?.id ?? null }));
  gravar('midi-mapping.json', JSON.stringify({ $schema: 'inline', global: { ips: ['192.0.2.10'], z190Cli: './z190-multi.js', debounceMs: 30 },
    bindings: [{ type: 'note', channel: 0, number: 44, label: 'Color Bars', on: { cmd: 'colorbars on', throttleMs: 100 }, off: { cmd: 'colorbars off', throttleMs: 100 } }] }));
  gravar('z190-status.js', `const s=${JSON.stringify(POR_IP)}[process.argv[process.argv.indexOf('--ip')+1]];if(!s){console.error('Falha ao inicializar sessao Savona.');process.exit(1)}console.log(JSON.stringify(s))`);
  gravar('z190-multi.js', 'process.exit(1)');
  const linhas = [{ tag: 'midi', type: 'cc', channel: 0, number: 7, value: 90, scaled: 12, sign: 1 }, { tag: 'match', label: 'Iris Step', cmd: 'iris-step 1', binding: { type: 'cc', channel: 0, number: 7 } },
    { tag: 'exec', cmd: 'iris-step 1', ips: ['192.0.2.10'] }, { tag: 'skip', reason: 'throttle', key: 'cc:0:7', ms: 80 }];
  gravar('z190-midi.js', `for(const l of ${JSON.stringify(linhas)})console.log(JSON.stringify(l));console.error('exemplo de aviso');setInterval(()=>{},1e3)`);
  gravar('node_modules/easymidi/index.js', `const E=require('events');exports.getInputs=()=>['Controladora de teste'];exports.getOutputs=()=>['Controladora de teste'];
    exports.Input=class extends E{constructor(){super();this.t=setTimeout(()=>this.emit('cc',{channel:2,controller:21,value:64}),1500)}close(){clearTimeout(this.t)}}`);

  const env = { ...process.env, NODE_PATH: path.join(RAIZ, 'node_modules'), PORT: '0' };
  const subir = (arquivo, padrao, ajustar) => new Promise((ok, falha) => {
    if (ajustar) gravar(arquivo, ajustar(fs.readFileSync(path.join(dir, arquivo), 'utf8')));
    const p = spawn(process.execPath, [arquivo], { cwd: dir, env });
    process.once('exit', () => p.kill()); // não deixa servidor órfão se o teste cair
    let saida = '';
    const ler = b => { saida += b; const m = saida.match(padrao); if (m) ok({ p, url: `http://127.0.0.1:${m[1]}` }); };
    p.stdout.on('data', ler); p.stderr.on('data', ler);
    p.on('exit', c => falha(new Error(`${arquivo} saiu (${c}): ${saida}`)));
  });
  const principal = await subir('server.js', /PORTA (\d+)/);
  const controle = midi ? await subir('z190-midi-server.js', /PORTA (\d+)/, t => t.replace('process.env.PORT || 4545', '0').replace(/app\.listen\(PORT, \(\) => /, 'const srv = app.listen(PORT, () => console.log("PORTA", srv.address().port) || ')) : null;
  return {
    dir, url: principal.url, urlMidi: controle?.url,
    lerConfig: () => JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')),
    lerMidi: () => JSON.parse(fs.readFileSync(path.join(dir, 'midi-mapping.json'), 'utf8')),
    async fechar() {
      if (controle) await fetch(`${controle.url}/api/stop`, { method: 'POST' }).catch(() => {});
      for (const s of [principal, controle]) if (s) { const fim = new Promise(r => s.p.once('exit', r)); s.p.removeAllListeners('exit'); s.p.once('exit', () => {}); s.p.kill(); await Promise.race([fim, new Promise(r => setTimeout(r, 1500))]); }
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}
module.exports = { RAIZ, CAMERAS, STATUS, iniciar };
