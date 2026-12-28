/* Início, Monitor, Cadastro de câmeras e Aparência. Usa só rotas já existentes em server.js. */
(() => {
  const { useState, useEffect, useLayoutEffect, useRef, useCallback } = React;
  const { VERSAO, Casca, Bloco, Sinal, Estado, avisar, useRota } = window.Z190;

  const INTERVALO = 2000; // igual a STATUS_REFRESH_INTERVAL_MS do servidor
  const fmt = v => (v == null || v === '' ? '—' : String(v));
  const gravando = s => Boolean(s?.connected) && String(s.rec_main ?? '').toLowerCase().includes('rec');
  const semResposta = s => Boolean(s?.error) && !s.connected;
  const conectando = s => !s?.connected && !s?.error;
  const tomBateria = p => (p == null ? 'neutro' : p < 20 ? 'erro' : p < 40 ? 'atencao' : 'ok');
  const situacao = s => semResposta(s) ? ['erro', 'Sem resposta'] : conectando(s) ? ['neutro', 'Conectando'] : gravando(s) ? ['ok', 'Gravando'] : ['ok', 'Online'];
  const hrefSony = id => `/sony/rmt.html?cameraId=${encodeURIComponent(id)}`;
  const hrefMonitor = id => `#/monitor/${encodeURIComponent(id)}`;

  async function api(caminho, metodo = 'GET', corpo) {
    const r = await fetch(caminho, { method: metodo, ...(corpo && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }) });
    if (!r.ok) throw new Error(`O servidor respondeu HTTP ${r.status}`);
    return r.json();
  }

  /* ---------- Início ---------- */
  function pendencias(cameras) {
    const lista = [];
    for (const c of cameras) {
      const s = c.status;
      if (semResposta(s)) lista.push({ tom: 'erro', titulo: `${c.name} sem resposta`, detalhe: 'Confira rede, usuário e senha', acao: 'Ver', href: hrefMonitor(c.id) });
      if (!s?.connected) continue;
      const bateria = tomBateria(s.battery_pct);
      if (bateria === 'erro' || bateria === 'atencao') lista.push({ tom: bateria, titulo: `Bateria de ${c.name} em ${s.battery_pct}%`, detalhe: s.battery_min != null ? `${s.battery_min} min restantes` : 'Tempo indisponível', acao: 'Ver', href: hrefMonitor(c.id) });
      if (s.colorbars) lista.push({ tom: 'atencao', titulo: `Color bars ligado em ${c.name}`, detalhe: fmt(s.colorbars_type), acao: 'Ver', href: hrefMonitor(c.id) });
    }
    if (!cameras.length) lista.push({ tom: 'neutro', titulo: 'Nenhuma câmera cadastrada', detalhe: 'Cadastre a primeira para monitorar', acao: 'Cadastrar', href: '#/cameras' });
    return lista;
  }

  function Inicio({ dados }) {
    const { cameras, presets = [], activeCameraId } = dados;
    const avisos = pendencias(cameras);
    const online = cameras.filter(c => c.status?.connected).length;
    const tudoCerto = cameras.length > 0 && online === cameras.length && !avisos.length;
    return (
      <div className="md-blocks">
        {(avisos.length > 0 || tudoCerto) && <Bloco titulo="Precisa de você" cols={7} destaque direita={avisos.length || null}>
          <ul className="md-list">
            {avisos.map((a, i) => <li className="md-item" key={a.titulo}>
              <Sinal tom={a.tom} rotulo={a.tom === 'erro' ? 'Falha' : a.tom === 'atencao' ? 'Atenção' : 'Pendente'}/>
              <div><b>{a.titulo}</b><small>{a.detalhe}</small></div>
              <a className={`md-button${i ? ' md-button-secondary' : ''}`} href={a.href}>{a.acao}</a></li>)}
            {tudoCerto && <li className="md-item"><Sinal tom="ok" rotulo="Tudo certo"/><div><b>Nenhuma pendência</b><small>Todas as câmeras respondem</small></div></li>}
          </ul>
        </Bloco>}
        <Bloco titulo="Agora" cols={avisos.length > 0 || tudoCerto ? 5 : undefined}>
          <div className="md-stats">
            <p className="md-stat"><strong>{cameras.length}</strong><span>câmeras</span></p>
            <p className="md-stat"><strong>{online}</strong><span>online</span></p>
            <p className="md-stat"><strong>{cameras.filter(c => gravando(c.status)).length}</strong><span>gravando</span></p>
          </div>
        </Bloco>
        {cameras.length > 0 && <Bloco titulo="Câmeras" cols={presets.length ? 7 : undefined}>
          <ul className="md-list">{cameras.map(c => {
            const s = c.status ?? {}, [tom, rotulo] = situacao(s);
            return <li className="md-item" key={c.id}>
              <Sinal tom={tom} rotulo={rotulo}/>
              <div><b>{c.name}</b><small>{[rotulo, c.id === activeCameraId && 'câmera ativa', s.connected && s.timecode, s.connected && s.battery_pct != null && `bateria ${s.battery_pct}%`].filter(Boolean).join(' · ')}</small></div>
              <a className="md-button md-button-secondary" href={hrefMonitor(c.id)} aria-label={`Abrir ${c.name}`}>Abrir</a></li>;
          })}</ul>
        </Bloco>}
        {presets.length > 0 && <Bloco titulo="Presets" cols={5}>
          <ul className="md-list">{presets.map(p => <li className="md-item" key={p.id}><div><b>{p.name}</b><small>{p.cameraIds.length} câmera(s)</small></div></li>)}</ul>
        </Bloco>}
      </div>
    );
  }

  /* ---------- Monitor: mesmas leituras e a mesma ordem da tela anterior ---------- */
  const Metodo = ({ valor }) => {
    if (!valor) return null;
    const m = String(valor).toLowerCase();
    return <span className="md-badge" data-kind={m === 'automatic' || m === 'auto' ? 'ok' : m === 'atw' ? 'warn' : 'info'}>{m === 'automatic' || m === 'auto' ? 'Auto' : valor}</span>;
  };
  const Leitura = ({ titulo, valor, metodo, sub, cols = 4, children }) => (
    <Bloco titulo={titulo} cols={cols} direita={metodo ? <Metodo valor={metodo}/> : null}>
      <p className="md-stat"><strong>{valor}</strong><span>{sub}</span></p>{children}
    </Bloco>
  );
  const Dados = ({ linhas }) => {
    const cheias = linhas.filter(([, v]) => v != null && v !== '');
    return cheias.length ? <dl className="z-dados">{cheias.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : <p className="z-dica">Sem leitura.</p>;
  };
  const ligado = v => (v == null ? '—' : v ? 'ON' : 'OFF');
  const Secao = ({ titulo, children }) => <section aria-label={titulo}><p className="md-nav-label">{titulo}</p><div className="md-blocks">{children}</div></section>;

  function Leituras({ s }) {
    const memorias = [['Preset', 'Preset', s.wb_kelvin_preset], ['Mem A', 'Memory A', s.wb_kelvin_memA], ['Mem B', 'Memory B', s.wb_kelvin_memB]];
    const atw = s.wb_atw_active === true || s.wb_mode === 'ATW';
    const vazio = o => !o || !Object.keys(o).length;
    return <>
      <div className="z-linha" aria-label="Estado da câmera" role="group">
        {gravando(s) ? <span className="md-status z-rec" data-tom="erro">REC</span> : <span className="md-status" data-tom="neutro">IDLE</span>}
        {s.mediabox_mode && <span className="md-badge">{s.mediabox_mode}</span>}
        {s.timecode && <span className="md-badge md-mono">{s.timecode}</span>}
        {s.colorbars && <span className="md-status" data-tom="atencao">BARS {s.colorbars_type}</span>}
        {s.shooting_mode && <span className="md-badge">{s.shooting_mode}</span>}
      </div>
      <Secao titulo="Exposição">
        <Leitura titulo="Iris" valor={`f${fmt(s.iris)}`} metodo={s.iris_method} sub={s.iris_closed ? 'FECHADA' : ''}/>
        <Leitura titulo="Ganho" valor={fmt(s.gain)} metodo={s.gain_method} sub={s.gain_mode && `Modo: ${s.gain_mode}`}/>
        <Leitura titulo="Shutter" valor={fmt(s.shutter)} metodo={s.shutter_method} sub={[s.shutter_mode && `Modo: ${s.shutter_mode}`, s.shutter_ecs && 'ECS ON'].filter(Boolean).join(' · ')}/>
        <Leitura titulo="Filtro ND" valor={fmt(s.nd)} metodo={s.nd_method}/>
        <Leitura titulo="White balance" cols={8} valor={s.wb_kelvin ? `${s.wb_kelvin}K` : '—'} metodo={s.wb_method} sub={fmt(s.wb_mode)}>
          <ul className="z-memorias">
            {memorias.map(([r, modo, k]) => <li key={r} aria-current={s.wb_mode === modo}><span>{r}</span>{k ? `${k}K` : '—'}</li>)}
            <li aria-current={s.wb_mode === 'ATW'}><span>ATW</span>{atw ? 'ativo' : '—'}</li>
          </ul>
        </Leitura>
      </Secao>
      <Secao titulo="Ótica e foco">
        <Leitura titulo="Zoom" valor={fmt(s.zoom)} sub={`velocidade: ${fmt(s.zoom_velocity)}`}/>
        <Leitura titulo="Foco" valor={s.focus_distance ? `${s.focus_distance}${s.focus_unit ? ` ${s.focus_unit}` : ''}` : '—'} metodo={s.focus_method}/>
        <Leitura titulo="Lente" valor={fmt(s.lens_mount)} sub={`S&Q: ${ligado(s.sqmotion)}${s.sqmotion_fps ? ` · ${s.sqmotion_fps}fps` : ''}`}/>
      </Secao>
      <Secao titulo="Gravação e clip">
        <Bloco titulo="Status" cols={4}><Dados linhas={[['Main', s.rec_main], ['Proxy', s.rec_proxy], ['SD', s.rec_sd], ['Stream', s.rec_streaming]]}/></Bloco>
        <Leitura titulo="Timecode" valor={fmt(s.timecode)} sub={[s.timecode_type && `Tipo: ${s.timecode_type}`, s.timecode_locked != null && (s.timecode_locked ? 'LOCKED' : 'FREE')].filter(Boolean).join(' · ')}/>
        <Bloco titulo="Formato de vídeo" cols={4}><Dados linhas={[['FPS', s.video_fps], ['Codec', s.video_codec], ['Resolução', s.video_width && s.video_height ? `${s.video_width}×${s.video_height}` : null], ['Scan', s.video_scan], ['Bitrate', s.video_bitrate ? `${s.video_bitrate}Mbps` : null], ['Chroma', s.video_chroma]]}/></Bloco>
      </Secao>
      <Secao titulo="Paint e sistema">
        <Leitura titulo="Gamma" valor={s.gamma_value || s.gamma_type || '—'} sub={`HDR: ${fmt(s.gamma_hdr_value)} · Enabled: ${fmt(s.gamma_enabled)}`}/>
        <Bloco titulo="Bateria" cols={4}>
          <p className="md-stat"><strong>{s.battery_pct != null ? `${s.battery_pct}%` : '—'}</strong>
            <span>{[s.battery_min != null && `${s.battery_min}min`, s.battery_v != null && `${s.battery_v}V`, s.battery_type].filter(Boolean).join(' · ')}</span></p>
          {s.battery_pct != null && <div className="md-meter" data-tom={tomBateria(s.battery_pct)}><i style={{ '--v': s.battery_pct }}/></div>}
        </Bloco>
        <Bloco titulo="Storage" cols={4}>{vazio(s.storage_avail) && vazio(s.storage_status) ? <p className="z-dica">Sem leitura.</p>
          : <Dados linhas={[...Object.entries(s.storage_avail ?? {}).map(([k, v]) => [k, String(v)]), ...Object.entries(s.storage_status ?? {}).map(([k, v]) => [`Status ${k}`, String(v)])]}/>}</Bloco>
      </Secao>
      <Secao titulo="Áudio">
        <Bloco titulo="Nível de áudio (VU)"><ul className="z-vu">{['ch1', 'ch2', 'ch3', 'ch4'].map(ch => {
          const v = s.audio?.[ch], pct = v == null ? 0 : Math.min(100, (v / 4) * 100);
          return <li key={ch}>{ch.toUpperCase()}<div><i style={{ '--v': pct }} data-tom={pct >= 100 ? 'erro' : pct >= 75 ? 'atencao' : 'ok'}/></div>{v ?? '—'}</li>;
        })}</ul></Bloco>
      </Secao>
      <p className="md-stamp">Última atualização: {s.lastUpdate ? new Date(s.lastUpdate).toLocaleTimeString('pt-BR') : '—'}</p>
    </>;
  }

  function Monitor({ dados, id, recarregar }) {
    const [auto, setAuto] = useState(true);
    const [parado, setParado] = useState(null);
    const { cameras, activeCameraId } = dados;
    if (!cameras.length) return <Estado estado="vazio">Nenhuma câmera cadastrada.<a className="md-button" href="#/cameras">Cadastrar câmera</a></Estado>;
    const camera = cameras.find(c => c.id === id) ?? (id ? null : cameras.find(c => c.id === activeCameraId) ?? cameras[0]);
    if (!camera) return <Estado estado="erro">Câmera não encontrada.<a className="md-button md-button-secondary" href="#/monitor">Ver câmera ativa</a></Estado>;
    // Pausado: as leituras ficam congeladas, mas o REC e o online da barra continuam ao vivo.
    const s = (auto ? camera : parado?.cameras.find(c => c.id === camera.id) ?? camera).status ?? {};
    const atualizar = async () => { const novo = await recarregar(); if (novo && !auto) setParado(novo); };
    return <>
      <div className="z-linha z-topo">
        <div className="z-linha">
          {cameras.length > 1 ? <select className="md-select" aria-label="Câmera" value={camera.id} onChange={e => { location.hash = hrefMonitor(e.target.value); }}>
            {cameras.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select> : <b>{camera.name}</b>}
          <a className="md-button md-button-secondary" href={hrefSony(camera.id)} target="_blank" rel="noopener">Página técnica Sony</a>
        </div>
        <div className="z-linha">
          <label className="z-linha">Automático ({INTERVALO / 1000} s)
            <input className="md-switch" type="checkbox" checked={auto} onChange={e => { setParado(dados); setAuto(e.target.checked); }}/></label>
          <button type="button" className="md-button md-button-secondary" onClick={atualizar}>Atualizar</button>
        </div>
      </div>
      {semResposta(s) ? <div className="md-blocks"><Bloco titulo="Câmera inacessível" destaque direita={<span className="md-status" data-tom="erro">Sem resposta</span>}>
          <pre className="md-log">{s.error}</pre>
          <p className="z-linha"><button type="button" className="md-button" onClick={atualizar}>Tentar novamente</button><a className="md-button md-button-secondary" href="#/cameras">Revisar cadastro</a></p>
        </Bloco></div>
        : conectando(s) ? <Estado estado="carregando">Conectando à câmera…</Estado> : <Leituras s={s}/>}
    </>;
  }

  /* ---------- Cadastro de câmeras ---------- */
  function Formulario({ camera, aoSalvar, cancelar }) {
    const [salvando, setSalvando] = useState(false);
    const enviar = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.currentTarget));
      const corpo = { name: f.name.trim(), ip: f.ip.trim(), port: Number(f.port), user: f.user.trim() };
      if (f.password) corpo.password = f.password; // em branco, o servidor mantém a senha atual
      setSalvando(true);
      try {
        await api(camera ? `/api/cameras/${encodeURIComponent(camera.id)}` : '/api/cameras', camera ? 'PUT' : 'POST', corpo);
        avisar('Câmera salva', 'ok');
        await aoSalvar();
      } catch (erro) { avisar(`Não foi possível salvar: ${erro.message}`, 'erro'); setSalvando(false); }
    };
    return (
      <Bloco titulo={camera ? `Editar ${camera.name}` : 'Nova câmera'} destaque>
        <form onSubmit={enviar}>
          <div className="z-campos">
            <label className="md-field">Nome<input className="md-input" name="name" required defaultValue={camera?.name} placeholder="Câmera 1" autoFocus/></label>
            <label className="md-field">IP da câmera<input className="md-input" name="ip" required defaultValue={camera?.ip} placeholder="192.0.2.10" autoComplete="off"/></label>
            <label className="md-field">Porta<input className="md-input" name="port" type="number" required min="1" max="65535" defaultValue={camera?.port ?? 80}/></label>
            <label className="md-field">Usuário<input className="md-input" name="user" required defaultValue={camera?.user} autoComplete="off"/></label>
            <label className="md-field">Senha<input className="md-input" name="password" type="password" required={!camera} placeholder={camera ? 'Manter a atual' : ''} autoComplete="new-password"/></label>
          </div>
          <div className="z-linha">
            <button className="md-button" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
            <button type="button" className="md-button md-button-secondary" onClick={cancelar}>Cancelar</button>
          </div>
        </form>
      </Bloco>
    );
  }

  function Cameras({ dados, recarregar }) {
    const [editando, setEditando] = useState(null); // null | 'nova' | id
    const [remover, setRemover] = useState(null);
    const [testes, setTestes] = useState({});
    const dialogo = useRef(null);
    useEffect(() => { if (remover) dialogo.current.showModal(); }, [remover]);
    const { cameras, activeCameraId } = dados;
    const caminho = c => `/api/cameras/${encodeURIComponent(c.id)}`;
    const testar = async c => {
      setTestes(t => ({ ...t, [c.id]: { andamento: true } }));
      let r;
      try { r = await api(`${caminho(c)}/test`, 'POST'); } catch (e) { r = { ok: false, message: e.message }; }
      setTestes(t => ({ ...t, [c.id]: r }));
    };
    const executar = async (tarefa, texto) => {
      try { await tarefa(); avisar(texto, 'ok'); await recarregar(); } catch (e) { avisar(e.message, 'erro'); }
    };
    const fechar = () => setEditando(null);
    return (
      <div className="md-blocks">
        {editando && <Formulario key={editando} camera={cameras.find(c => c.id === editando)} cancelar={fechar} aoSalvar={async () => { await recarregar(); fechar(); }}/>}
        <Bloco titulo="Câmeras" direita={<button type="button" className="md-button" onClick={() => setEditando('nova')}>Nova câmera</button>}>
          {!cameras.length && <Estado estado="vazio">Nenhuma câmera cadastrada.</Estado>}
          <ul className="md-list">{cameras.map(c => {
            const t = testes[c.id], [tom, rotulo] = situacao(c.status);
            return <li className="md-item z-camera" key={c.id}>
              <Sinal tom={tom} rotulo={rotulo}/>
              <div><b>{c.name}</b><small>{c.ip}:{c.port} · usuário {c.user}{c.id === activeCameraId ? ' · câmera ativa' : ''}</small>
                {t && <small role="status">{t.andamento ? 'Testando conexão…' : t.ok ? 'Teste: câmera acessível' : `Teste: falhou (${t.message})`}</small>}</div>
              <div className="z-acoes" role="group" aria-label={`Ações de ${c.name}`}>
                <button type="button" className="md-button md-button-secondary" disabled={t?.andamento} onClick={() => testar(c)}>Testar conexão</button>
                {c.id !== activeCameraId && <button type="button" className="md-button md-button-secondary" onClick={() => executar(() => api('/api/config', 'POST', { activeCameraId: c.id }), `${c.name} é a câmera ativa`)}>Tornar ativa</button>}
                <button type="button" className="md-button md-button-secondary" onClick={() => setEditando(c.id)}>Editar</button>
                <button type="button" className="md-button md-button-secondary z-perigo" onClick={() => setRemover(c)}>Remover</button>
              </div></li>;
          })}</ul>
        </Bloco>
        <dialog ref={dialogo} className="md-modal" aria-labelledby="z-remover" onClose={() => setRemover(null)}>
          <h2 id="z-remover">Remover {remover?.name}?</h2>
          <p>O cadastro sai deste painel. Nada muda na câmera.</p>
          <div className="md-actions">
            <button type="button" className="md-button md-button-secondary" onClick={() => dialogo.current.close()}>Cancelar</button>
            <button type="button" className="md-button md-button-danger" onClick={() => { const c = remover; dialogo.current.close(); if (editando === c.id) fechar(); executar(() => api(caminho(c), 'DELETE'), `${c.name} removida`); }}>Remover</button>
          </div>
        </dialog>
      </div>
    );
  }

  /* ---------- Geral e aparência ---------- */
  function Aparencia() {
    useLayoutEffect(() => { window.madrugaTema.perfil(document.documentElement.dataset.perfil); }, []); // marca a opção salva
    return (
      <div className="md-blocks">
        <Bloco titulo="Aparência" cols={6}>
          <div className="md-setting">Tema
            <fieldset className="md-theme"><legend className="md-sr">Tema</legend>
              {[['light', 'Dia'], ['dark', 'Noite'], ['auto', 'Auto']].map(([v, r]) => <label key={v}><input type="radio" name="md-tema" value={v}/>{r}</label>)}
            </fieldset></div>
        </Bloco>
        <Bloco titulo="Sobre" cols={6}>
          <Dados linhas={[['Versão', VERSAO.numero], ['Publicação', VERSAO.publicada], ['Câmera', 'Sony PXW-Z190 · Savona 2.8.1']]}/>
        </Bloco>
      </div>
    );
  }

  /* ---------- App ---------- */
  const TITULOS = { inicio: 'Início', monitor: 'Monitor', cameras: 'Cadastro de câmeras', aparencia: 'Geral e aparência' };

  function App() {
    const [area, ...resto] = useRota().split('/');
    const tela = Object.hasOwn(TITULOS, area) ? area : 'inicio';
    const id = resto.join('/');
    const [dados, setDados] = useState(null);
    const [falha, setFalha] = useState(null);
    const carregar = useCallback(async () => {
      try { const d = await api('/api/dashboard/status'); setDados(d); setFalha(null); return d; }
      catch (e) { setFalha(e.message); return null; }
    }, []);
    useEffect(() => { carregar(); const t = setInterval(carregar, INTERVALO); return () => clearInterval(t); }, [carregar]);

    const cameras = dados?.cameras ?? [];
    const online = cameras.filter(c => c.status?.connected).length;
    const rec = cameras.filter(c => gravando(c.status)).length;
    const estado = falha ? <span className="md-status" data-tom="erro">Servidor fora</span> : dados && <>
      {rec > 0 && <span className="md-status z-rec" data-tom="erro">REC{rec > 1 ? ` ${rec}` : ''}</span>}
      <span className="md-status" data-tom={!cameras.length ? 'neutro' : online === cameras.length ? 'ok' : online ? 'atencao' : 'erro'}>{online}/{cameras.length} online</span></>;
    const extras = cameras.flatMap(c => [
      { titulo: `Monitor de ${c.name}`, grupo: 'Câmeras', href: `/${hrefMonitor(c.id)}` },
      { titulo: `Página técnica Sony de ${c.name}`, grupo: 'Câmeras', href: hrefSony(c.id), externo: true }]);
    const conteudo = tela === 'aparencia' ? <Aparencia/>
      : falha ? <Estado estado="indisponivel">O servidor principal não respondeu ({falha}). Estas telas usam o serviço iniciado com npm start, na porta 3000.<button type="button" className="md-button" onClick={carregar}>Tentar novamente</button></Estado>
      : !dados ? <Estado estado="carregando">Carregando câmeras…</Estado>
      : tela === 'monitor' ? <Monitor dados={dados} id={id} recarregar={carregar}/>
      : tela === 'cameras' ? <Cameras dados={dados} recarregar={carregar}/>
      : <Inicio dados={dados}/>;
    return <Casca rota={tela} titulo={TITULOS[tela]} estado={estado} extras={extras}>{conteudo}</Casca>;
  }

  ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
})();
