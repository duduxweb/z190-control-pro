'use strict';
// Uso das telas no navegador, contra os servidores reais.
const test = require('node:test'), assert = require('node:assert/strict');
const { iniciar } = require('./ambiente');

const { abrirNavegador } = require('./navegador');

let amb, nav, abrir;
test.before(async () => { [amb, { nav, abrir }] = await Promise.all([iniciar(), abrirNavegador()]); });
test.after(async () => { await nav?.close(); await amb?.fechar(); });
const fechar = async p => { assert.deepEqual(p.erros, []); await p.context().close(); };

test('Início mostra só dados reais e o que pede ação', async () => {
  const p = await abrir(`${amb.url}/`);
  const bloco = p.locator('.md-block[data-destaque]');
  await bloco.getByText('Câmera 3 sem resposta').waitFor();
  await bloco.getByText('Bateria de Câmera 2 em 16%').waitFor();
  await bloco.getByText('Color bars ligado em Câmera 2').waitFor();
  await p.locator('.md-appbar').getByText('2/3 online').waitFor();
  await p.locator('.md-appbar .z-rec').waitFor();
  await p.getByText('Estúdio').waitFor();
  await fechar(p);
});

test('Monitor mantém as leituras técnicas da câmera', async () => {
  const p = await abrir(`${amb.url}/#/monitor/cam-1`);
  await p.getByText('Exposição').waitFor();
  const t = await p.locator('main').innerText();
  for (const v of ['f4.0', '6dB', '1/100', '1/16', '5600K', '3200K', '4300K', 'Memory A', 'velocidade: 0', '3.5 m', 'Fixed', '01:23:45:12', 'FREE', 'XAVC-L', '1920×1080', '50Mbps', '4:2:2',
    'STD5', '78%', '142min', '15.1V', '118min', 'Ready', 'CH4']) assert.ok(t.includes(v), `faltou ${v}`);
  assert.equal(await p.getByRole('link', { name: 'Página técnica Sony' }).getAttribute('href'), '/sony/rmt.html?cameraId=cam-1');
  await p.getByLabel('Automático').uncheck();
  await p.locator('.md-appbar .z-rec').waitFor(); // tally segue ao vivo
  await p.getByLabel('Câmera', { exact: true }).selectOption('cam-3');
  await p.getByText('Falha ao inicializar sessao Savona.').waitFor();
  await fechar(p);
});

test('Cadastro cria, edita sem perder a senha, ativa, testa e remove', async () => {
  const p = await abrir(`${amb.url}/#/cameras`);
  await p.getByRole('button', { name: 'Nova câmera' }).click();
  await p.getByLabel('Nome').fill('Reserva');
  await p.getByLabel('IP da câmera').fill('192.0.2.20');
  await p.getByLabel('Usuário').fill('operador');
  await p.getByRole('button', { name: 'Salvar' }).click();
  assert.equal(amb.lerConfig().cameras.length, 3, 'senha é obrigatória no cadastro novo');
  await p.getByLabel('Senha').fill('outra-senha');
  await p.getByRole('button', { name: 'Salvar' }).click();
  const acoes = p.getByRole('group', { name: 'Ações de Reserva' });
  await acoes.waitFor();
  await acoes.getByRole('button', { name: 'Editar' }).click();
  assert.equal(await p.getByLabel('Senha').inputValue(), '');
  await p.getByLabel('Porta').fill('8080');
  await p.getByRole('button', { name: 'Salvar' }).click();
  await p.getByText('192.0.2.20:8080').waitFor();
  const salva = amb.lerConfig().cameras.find(c => c.name === 'Reserva');
  assert.equal(salva.password, 'outra-senha');
  assert.equal(salva.port, 8080);
  await acoes.getByRole('button', { name: 'Tornar ativa' }).click();
  await p.getByText('Reserva é a câmera ativa').waitFor();
  assert.equal(amb.lerConfig().activeCameraId, salva.id);
  await acoes.getByRole('button', { name: 'Testar conexão' }).click();
  await p.getByText(/Teste: falhou/).waitFor({ timeout: 9000 });
  await acoes.getByRole('button', { name: 'Remover' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  assert.equal(amb.lerConfig().cameras.length, 4);
  await acoes.getByRole('button', { name: 'Remover' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Remover' }).click();
  await acoes.waitFor({ state: 'detached' });
  assert.deepEqual(amb.lerConfig().cameras.map(c => c.password), Array(3).fill('senha-de-teste'));
  assert.ok(!(await p.locator('body').innerHTML()).includes('senha-de-teste'));
  await fechar(p);
});

test('MIDI: Learn, vínculo, salvar, execução e logs', async () => {
  const p = await abrir(`${amb.urlMidi}/savona-panel.html`);
  await p.getByLabel('Entrada (controladora)').selectOption('Controladora de teste');
  await p.locator('.md-sidebar').getByRole('link', { name: 'Catálogo de funções' }).click();
  await p.getByLabel('Categoria').selectOption('Exposição');
  await p.getByRole('button', { name: 'Aprender MIDI' }).click();
  await p.getByRole('button', { name: 'Parar Learn' }).waitFor();
  await p.getByRole('button', { name: 'Aprender MIDI' }).waitFor({ timeout: 5000 });
  assert.equal(await p.getByLabel('Canal').inputValue(), '2');
  assert.equal(await p.getByLabel('Número').inputValue(), '21');
  await p.getByRole('button', { name: 'Adicionar vínculo' }).click();
  await p.locator('.md-appbar').getByText('Não salvo').waitFor();
  await p.locator('.md-sidebar').getByRole('link', { name: 'Vínculos' }).click();
  await p.getByRole('button', { name: 'Salvar' }).click();
  await p.getByText('Configuração MIDI salva').waitFor();
  assert.deepEqual(amb.lerMidi().bindings[1], { type: 'cc', channel: 2, number: 21, label: 'Iris Step', onChange: { cmd: 'iris-step {sign}', throttleMs: 80 }, scale: { inMin: 0, inMax: 127, outMin: -1, outMax: 1, round: 1 }, deadzone: 2 });
  await p.getByRole('button', { name: 'Mostrar' }).click();
  await p.getByLabel('Mapeamento em JSON').fill('{');
  await p.getByText('JSON inválido').waitFor();
  assert.ok(await p.getByRole('button', { name: 'Salvar' }).isDisabled());
  await p.getByLabel('Mapeamento em JSON').fill(JSON.stringify(amb.lerMidi()));
  await p.locator('.md-sidebar').getByRole('link', { name: 'Dispositivos e execução' }).click();
  await p.getByRole('button', { name: 'Iniciar' }).click();
  await p.locator('.md-appbar').getByText('Em execução').waitFor();
  await p.locator('.md-sidebar').getByRole('link', { name: 'Logs em tempo real' }).click();
  await p.getByRole('log').getByText('binding: Iris Step').waitFor();
  await p.getByRole('log').getByText('skip (throttle)').waitFor();
  await p.reload();
  await p.locator('.md-appbar').getByText('Em execução').waitFor(); // estado sobrevive à recarga
  await p.locator('.md-sidebar').getByRole('link', { name: 'Dispositivos e execução' }).click();
  await p.getByRole('button', { name: 'Parar' }).click();
  await p.locator('.md-appbar').getByText('Parado').waitFor();
  await fechar(p);
});

test('painel MIDI aberto no servidor principal explica onde abrir', async () => {
  const p = await abrir(`${amb.url}/savona-panel.html`);
  await p.getByText('O servidor MIDI não respondeu nesta porta').waitFor();
  assert.equal(await p.getByRole('button', { name: 'Iniciar' }).count(), 0);
  await p.context().close();
});

test('tema por perfil, busca pelo teclado e foco no título', async () => {
  const p = await abrir(`${amb.url}/#/aparencia`);
  await p.locator('.md-theme').getByText('Dia').click();
  await p.reload();
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'light');
  assert.ok(await p.getByRole('radio', { name: 'Dia' }).isChecked());
  await p.locator('.md-appbar').getByText('2/3 online').waitFor(); // câmeras já na busca
  await p.keyboard.press('Control+k');
  await p.keyboard.type('camera 2');
  await p.keyboard.press('Enter');
  await p.getByRole('heading', { level: 1, name: 'Monitor' }).waitFor();
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'H1');
  await fechar(p);
});
