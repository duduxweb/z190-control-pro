/* Controle MIDI: dispositivos, catálogo, vínculos, execução e logs. API de z190-midi-server.js, sem mudança. */
(() => {
  const { useState, useEffect, useMemo, useRef } = React;
  const { Casca, Bloco, Estado, avisar, useRota } = window.Z190;
  const PRESETS = window.Z190_PRESETS;
  const GRUPOS = [...new Set(PRESETS.map(p => p.group))];

  const postar = (caminho, corpo) => fetch(caminho, { method: 'POST', ...(corpo && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }) });

  /* ---------- catálogo + MIDI Learn ---------- */
  function montarVinculo(preset, vals, { midiType, channel, number }) {
    const built = preset.build(vals) || {};
    const binding = {
      type: midiType,
      channel: Number(channel),
      ...(midiType !== 'pitch' ? { number: Number(number) } : {}),
      label: built.label || preset.label
    };
    if (preset.kind === 'toggle') {
      if (built.on) binding.on = built.on;
      if (built.off) binding.off = built.off;
    } else if (preset.kind === 'toggle_cc') {
      binding.type = 'cc'; // força CC + objeto ccToggle
      if (built.on) binding.on = built.on;
      if (built.off) binding.off = built.off;
      if (built.ccToggle) binding.ccToggle = built.ccToggle;
    } else {
      if (built.onChange) binding.onChange = built.onChange;
      if (built.scale) binding.scale = built.scale;
      if (typeof built.deadzone === 'number') binding.deadzone = built.deadzone;
    }
    return binding;
  }

  function Catalogo({ aoAdicionar, executando, inPort, visivel }) {
    const [group, setGroup] = useState(GRUPOS[0]);
    const [sel, setSel] = useState(PRESETS[0].id);
    const [vals, setVals] = useState({});
    const [midiType, setMidiType] = useState('cc');
    const [channel, setChannel] = useState(0);
    const [number, setNumber] = useState(0);
    const [learnOn, setLearnOn] = useState(false);
    const learnEsRef = useRef(null);
    const preset = PRESETS.find(p => p.id === sel);

    useEffect(() => { setSel(PRESETS.find(p => p.group === group).id); }, [group]);
    useEffect(() => {
      const obj = {};
      preset.fields.forEach(f => obj[f.key] = f.def ?? (f.type === 'number' ? 0 : ''));
      setVals(obj);
      if (preset.noteOnly) setMidiType('note'); // sugestão conforme a função
      else if (preset.kind === 'toggle_cc') setMidiType('cc');
    }, [sel]);
    useEffect(() => { if (!visivel && learnEsRef.current) stopLearn(); }, [visivel]);

    async function startLearn() {
      if (!inPort) { avisar('Selecione uma entrada MIDI em Dispositivos e execução.', 'atencao'); return; }
      try {
        const resp = await (await postar('/api/learn/start', { inPort })).json();
        if (!resp.ok) { avisar(resp.error || 'Não foi possível iniciar o Learn.', 'erro'); return; }
      } catch { avisar('O servidor MIDI não respondeu.', 'erro'); return; }
      setLearnOn(true);
      const es = new EventSource('/api/learn/events');
      learnEsRef.current = es;
      es.onmessage = ev => {
        try {
          const data = JSON.parse(ev.data);
          if (data.type === 'cc') { setMidiType('cc'); setChannel(data.payload.channel || 0); setNumber(data.payload.number || 0); stopLearn(); }
          else if (data.type === 'noteon') { setMidiType('note'); setChannel(data.payload.channel || 0); setNumber(data.payload.number || 0); stopLearn(); }
          else if (data.type === 'pitch') { setMidiType('pitch'); setChannel(data.payload.channel || 0); stopLearn(); }
        } catch {}
      };
    }
    function stopLearn() {
      postar('/api/learn/stop').catch(() => {});
      if (learnEsRef.current) { learnEsRef.current.close(); learnEsRef.current = null; }
      setLearnOn(false);
    }

    const campo = f => {
      const mudar = v => setVals({ ...vals, [f.key]: v });
      if (f.type === 'select') return <select className="md-select" value={vals[f.key] ?? f.def ?? ''} onChange={e => mudar(e.target.value)}>{f.options.map(o => <option key={o} value={o}>{o}</option>)}</select>;
      if (f.type === 'number') return <input className="md-input" type="number" value={vals[f.key] ?? f.def ?? 0} onChange={e => mudar(Number(e.target.value))}/>;
      return <input className="md-input" value={vals[f.key] ?? ''} onChange={e => mudar(e.target.value)}/>;
    };

    return <>
      <Bloco titulo="Função" cols={7}>
        <div className="z-campos">
          <label className="md-field">Categoria<select className="md-select" value={group} onChange={e => setGroup(e.target.value)}>{GRUPOS.map(g => <option key={g} value={g}>{g}</option>)}</select></label>
          <label className="md-field">Função<select className="md-select" value={sel} onChange={e => setSel(e.target.value)}>{PRESETS.filter(p => p.group === group).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        </div>
        {preset.fields.length > 0 && <div className="z-campos">{preset.fields.map(f => <label className="md-field" key={f.key}>{f.label}{campo(f)}</label>)}</div>}
        <p className="z-dica">{preset.kind === 'toggle_cc' ? 'Acione via CC (threshold/histerese).'
          : preset.kind === 'toggle' ? (preset.noteOnly ? 'Sugerido: NOTE (botão). Você pode trocar se quiser.' : 'Acione com ON/OFF.')
          : 'Valor contínuo (knob/slider).'}</p>
      </Bloco>
      <Bloco titulo="Controle MIDI" cols={5} direita={learnOn ? <span className="md-status" data-tom="atencao">Aguardando controle</span> : null}>
        <div className="z-campos">
          <label className="md-field">Tipo MIDI<select className="md-select" value={midiType} onChange={e => setMidiType(e.target.value)}><option value="note">note</option><option value="cc">cc</option><option value="pitch">pitch</option></select></label>
          <label className="md-field">Canal<input className="md-input" type="number" min="0" max="15" value={channel} onChange={e => setChannel(Number(e.target.value))}/></label>
          {midiType !== 'pitch' && <label className="md-field">Número<input className="md-input" type="number" min="0" max="127" value={number} onChange={e => setNumber(Number(e.target.value))}/></label>}
        </div>
        <div className="z-linha">
          <button type="button" className="md-button" onClick={() => aoAdicionar(montarVinculo(preset, vals, { midiType, channel, number }))}>Adicionar vínculo</button>
          {!executando && <button type="button" className="md-button md-button-secondary" onClick={learnOn ? stopLearn : startLearn}>{learnOn ? 'Parar Learn' : 'Aprender MIDI'}</button>}
        </div>
        <p className="z-dica">{executando ? 'Pare a execução para usar MIDI Learn.' : 'No Learn, pressione o botão ou gire o knob da controladora.'}</p>
      </Bloco>
    </>;
  }

  /* ---------- logs ---------- */
  function linhaDoLog(line) {
    let json;
    try { json = JSON.parse(line); } catch {}
    if (json?.tag === 'midi') return { kind: 'midi', title: `${json.type} ch:${json.channel}${json.number != null ? ` n:${json.number}` : ''}`, detail: `value=${json.value} scaled=${json.scaled} sign=${json.sign}`, cor: 'info' };
    if (json?.tag === 'match') {
      const b = json.binding || {};
      return { kind: 'match', title: `binding: ${json.label || '(sem label)'}`, detail: `(${b.type} ch:${b.channel}${b.number != null ? ` n:${b.number}` : ''}) → ${json.cmd}`, cor: 'ok' };
    }
    if (json?.tag === 'exec') return { kind: 'exec', title: `exec: ${json.cmd}`, detail: `ips: ${Array.isArray(json.ips) ? json.ips.join(', ') : ''}`, cor: 'warn' };
    if (json?.tag === 'skip') return { kind: 'skip', title: `skip (${json.reason})`, detail: `key=${json.key} throttleMs=${json.ms}`, cor: 'error' };
    if (json?.tag === 'noaction') return { kind: 'noaction', title: 'sem ação', detail: `${json.reason}; bind="${json.binding?.label}"` };
    if (json?.tag === 'config') return { kind: 'config', title: 'config', detail: JSON.stringify(json.info) };
    if (line.startsWith('[stderr] ')) return { kind: 'stderr', title: 'stderr', detail: line.slice(9), cor: 'error' };
    return { kind: 'raw', title: 'log', detail: line };
  }

  function Logs({ itens, limpar }) {
    const [filtros, setFiltros] = useState({ midi: true, exec: true, match: true, skip: true, noaction: true, stderr: true, raw: false });
    const [busca, setBusca] = useState('');
    const visiveis = useMemo(() => itens.filter(it => filtros[it.kind]
      && (!busca || `${it.title} ${it.detail}`.toLowerCase().includes(busca.toLowerCase()))), [itens, filtros, busca]);
    return (
      <Bloco titulo="Logs em tempo real" direita={<button type="button" className="md-button md-button-secondary" onClick={limpar}>Limpar</button>}>
        <div className="z-campos"><label className="md-field">Buscar nos logs<input className="md-input" type="search" value={busca} onChange={e => setBusca(e.target.value)}/></label></div>
        <div className="z-linha" role="group" aria-label="Tipos de log">
          {Object.entries(filtros).map(([k, v]) => <label className="z-linha z-filtro" key={k}><input className="md-check" type="checkbox" checked={v} onChange={e => setFiltros({ ...filtros, [k]: e.target.checked })}/>{k}</label>)}
        </div>
        <div className="md-log z-log" tabIndex={0} role="log" aria-label="Eventos">
          {visiveis.map((it, i) => <p key={i}><span className="md-badge" data-kind={it.cor}>{it.kind}</span><span>{it.title}{it.detail && <small>{it.detail}</small>}</span></p>)}
          {!visiveis.length && <p>Sem logs filtrados.</p>}
        </div>
      </Bloco>
    );
  }

  /* ---------- App ---------- */
  const TITULOS = { execucao: 'Dispositivos e execução', funcoes: 'Catálogo de funções', vinculos: 'Vínculos', logs: 'Logs em tempo real' };

  function App() {
    const rota = useRota();
    const tela = Object.hasOwn(TITULOS, rota) ? rota : 'execucao';
    const [servidor, setServidor] = useState('carregando'); // carregando | ok | fora
    const [ports, setPorts] = useState({ in: [], out: [] });
    const [ips, setIps] = useState([]);
    const [inPort, setInPort] = useState('');
    const [outPort, setOutPort] = useState('');
    const [mapping, setMapping] = useState(null);
    const [mappingText, setMappingText] = useState('');
    const [validJson, setValidJson] = useState(true);
    const [running, setRunning] = useState(false);
    const [avancado, setAvancado] = useState(false);
    const [logs, setLogs] = useState([]);
    const [salvo, setSalvo] = useState(null); // retrato do que está no servidor

    const lerJson = async caminho => { const r = await fetch(caminho); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
    const retrato = (i, e, s, m) => JSON.stringify([i, e || '', s || '', m]);
    async function carregar() {
      setServidor('carregando');
      try {
        const [portas, cfg] = await Promise.all([lerJson('/api/midi/ports'), lerJson('/api/config')]);
        const map = cfg.mapping || { $schema: 'inline', global: { ips: cfg.ips || [], z190Cli: './z190-multi.js', debounceMs: 40 }, bindings: [] };
        setPorts(portas); setIps(cfg.ips || []); setInPort(cfg.inPort || ''); setOutPort(cfg.outPort || '');
        trocarMapa(map);
        setSalvo(retrato(cfg.ips || [], cfg.inPort, cfg.outPort, map));
        setServidor('ok');
      } catch { setServidor('fora'); }
    }
    const recarregarPortas = () => lerJson('/api/midi/ports').then(setPorts).catch(() => avisar('O servidor MIDI não respondeu.', 'erro'));
    useEffect(() => { carregar(); }, []);

    useEffect(() => {
      if (servidor !== 'ok') return;
      const es = new EventSource('/api/events');
      es.onmessage = ev => {
        try {
          const data = JSON.parse(ev.data);
          if (/processo finalizado/.test(data.line)) setRunning(false);
          else if (data.line.startsWith('[server] spawn')) setRunning(true); // reabrir a página durante a execução
          const linha = { ...linhaDoLog(data.line), ts: data.ts || Date.now() };
          setLogs(prev => (prev.length > 1500 ? [...prev.slice(-1200), linha] : [...prev, linha]));
        } catch {}
      };
      return () => es.close();
    }, [servidor]);

    function trocarMapa(map) { setMapping(map); setMappingText(JSON.stringify(map, null, 2)); setValidJson(true); }
    function editarJson(texto) {
      setMappingText(texto);
      try { setMapping(JSON.parse(texto)); setValidJson(true); } catch { setValidJson(false); }
    }

    const pendente = servidor === 'ok' && (!validJson || retrato(ips, inPort, outPort, mapping) !== salvo);
    useEffect(() => {
      if (!pendente) return;
      const avisoSaida = e => e.preventDefault();
      addEventListener('beforeunload', avisoSaida);
      return () => removeEventListener('beforeunload', avisoSaida);
    }, [pendente]);

    async function salvar() {
      if (!validJson) { avisar('O JSON do mapeamento está inválido.', 'erro'); return false; }
      const lista = ips.map(ip => ip.trim()).filter(Boolean);
      try {
        const r = await postar('/api/config', { ips: lista, inPort: inPort || null, outPort: outPort || null, mapping });
        if (!r.ok) throw new Error();
      } catch { avisar('Falha ao salvar a configuração MIDI.', 'erro'); return false; }
      setIps(lista);
      setSalvo(retrato(lista, inPort, outPort, mapping));
      return true;
    }
    const salvarEAvisar = async () => { if (await salvar()) avisar('Configuração MIDI salva', 'ok'); };
    async function comando(caminho, ligado) {
      try {
        const r = await postar(caminho);
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
        setRunning(ligado);
      } catch (e) { avisar(`O servidor recusou: ${e.message}`, 'erro'); }
    }
    const iniciar = async () => { if (await salvar()) await comando('/api/run', true); };
    const limparLogs = async () => {
      try { const r = await postar('/api/logs/clear'); if (!r.ok) throw new Error(); setLogs([]); }
      catch { avisar('Não foi possível limpar os logs.', 'erro'); }
    };

    const vinculos = mapping?.bindings ?? [];
    const adicionar = v => { trocarMapa({ ...(mapping || {}), bindings: [...vinculos, v] }); avisar(`Vínculo adicionado: ${v.label}. Falta salvar.`, 'ok'); };
    const remover = idx => trocarMapa({ ...(mapping || {}), bindings: vinculos.filter((_, i) => i !== idx) });

    const estado = servidor === 'ok' ? <>
      {pendente && <span className="md-status" data-tom="atencao">Não salvo</span>}
      <span className="md-status" data-tom={running ? 'ok' : 'neutro'}>{running ? 'Em execução' : 'Parado'}</span></>
      : servidor === 'fora' && <span className="md-status" data-tom="erro">Servidor fora</span>;
    const botaoSalvar = <button type="button" className="md-button" disabled={!validJson || !pendente} onClick={salvarEAvisar}>Salvar</button>;

    return (
      <Casca rota={`midi/${tela}`} titulo={TITULOS[tela]} estado={estado}>
        {servidor === 'carregando' && <Estado estado="carregando">Lendo portas e mapeamento…</Estado>}
        {servidor === 'fora' && <Estado estado="indisponivel">
          O servidor MIDI não respondeu nesta porta. Inicie com npm run midi e abra o painel na porta 4545.
          <span className="z-linha"><button type="button" className="md-button" onClick={carregar}>Tentar novamente</button>
            {location.port !== '4545' && <a className="md-button md-button-secondary" href={`http://${location.hostname}:4545/savona-panel.html`}>Abrir na porta 4545</a>}</span>
        </Estado>}
        {servidor === 'ok' && <>
          {/* As quatro telas ficam montadas para não perder edição ao navegar. */}
          <div className="md-blocks" hidden={tela !== 'execucao'}>
            <Bloco titulo="Execução" destaque direita={<span className="md-status" data-tom={running ? 'ok' : 'neutro'}>{running ? 'Em execução' : 'Parado'}</span>}>
              <Resumo linhas={[['Entrada', inPort || '(auto)'], ['Saída', outPort || '(nenhuma)'], ['Câmeras', ips.filter(Boolean).join(', ') || 'nenhuma'], ['Vínculos', vinculos.length]]}/>
              <div className="z-linha">
                <button type="button" className="md-button" disabled={running} onClick={iniciar}>Iniciar</button>
                <button type="button" className="md-button md-button-secondary" disabled={!running} onClick={() => comando('/api/stop', false)}>Parar</button>
                <span className="z-dica">Iniciar salva a configuração antes.</span>
              </div>
            </Bloco>
            <Bloco titulo="Dispositivos MIDI" cols={7} direita={<button type="button" className="md-button md-button-secondary" onClick={recarregarPortas}>Recarregar</button>}>
              <div className="z-campos">
                <label className="md-field">Entrada (controladora)<select className="md-select" value={inPort} onChange={e => setInPort(e.target.value)}><option value="">(auto: primeira porta)</option>{ports.in.map((p, i) => <option key={i} value={p}>{p}</option>)}</select></label>
                <label className="md-field">Saída (LED/feedback), opcional<select className="md-select" value={outPort} onChange={e => setOutPort(e.target.value)}><option value="">(nenhuma)</option>{ports.out.map((p, i) => <option key={i} value={p}>{p}</option>)}</select></label>
              </div>
            </Bloco>
            <Bloco titulo="Câmeras Z190 (IPs)" cols={5} direita={<button type="button" className="md-button md-button-secondary" onClick={() => setIps([...ips, ''])}>Adicionar IP</button>}>
              {!ips.length && <p className="z-dica">Nenhum IP informado.</p>}
              <ul className="md-list">{ips.map((ip, idx) => <li className="md-item" key={idx}>
                <div><input className="md-input" aria-label={`IP da câmera ${idx + 1}`} placeholder="192.0.2.10" value={ip} onChange={e => setIps(ips.map((v, i) => (i === idx ? e.target.value : v)))}/></div>
                <button type="button" className="md-button md-button-secondary z-perigo" aria-label={`Remover IP ${idx + 1}`} onClick={() => setIps(ips.filter((_, i) => i !== idx))}>Remover</button></li>)}</ul>
            </Bloco>
          </div>
          <div className="md-blocks" hidden={tela !== 'funcoes'}><Catalogo aoAdicionar={adicionar} executando={running} inPort={inPort} visivel={tela === 'funcoes'}/></div>
          <div className="md-blocks" hidden={tela !== 'vinculos'}>
            <Bloco titulo={`Vínculos atuais (${vinculos.length})`} direita={botaoSalvar}>
              {!vinculos.length && <Estado estado="vazio">Nenhum vínculo.<a className="md-button md-button-secondary" href="#/funcoes">Abrir o catálogo</a></Estado>}
              <ul className="md-list">{vinculos.map((b, idx) => <li className="md-item" key={idx}>
                <span className="md-badge md-mono">{b.type}</span>
                <div><b>{b.label || '(sem label)'}</b>
                  <small className="md-mono">{[`ch:${b.channel}${b.number != null ? ` n:${b.number}` : ''}`, b.on?.cmd && `ON: ${b.on.cmd}`, b.off?.cmd && `OFF: ${b.off.cmd}`, b.onChange?.cmd && `CHANGE: ${b.onChange.cmd}`,
                    b.ccToggle && `ccToggle: ${JSON.stringify(b.ccToggle)}`, b.scale && `scale: ${JSON.stringify(b.scale)}`].filter(Boolean).join(' · ')}</small></div>
                <button type="button" className="md-button md-button-secondary z-perigo" aria-label={`Remover vínculo ${b.label || idx + 1}`} onClick={() => remover(idx)}>Remover</button></li>)}</ul>
            </Bloco>
            <Bloco titulo="Mapeamento avançado (JSON)" direita={<button type="button" className="md-button md-button-secondary" aria-expanded={avancado} onClick={() => setAvancado(v => !v)}>{avancado ? 'Ocultar' : 'Mostrar'}</button>}>
              {avancado ? <>
                <textarea className="md-textarea z-json" aria-label="Mapeamento em JSON" aria-invalid={!validJson} value={mappingText} onChange={e => editarJson(e.target.value)} spellCheck={false}/>
                <span className="md-status" data-tom={validJson ? 'ok' : 'erro'} role="status">{validJson ? 'JSON válido' : 'JSON inválido'}</span>
              </> : <p className="z-dica">O catálogo cobre o uso normal. O editor bruto é opcional.</p>}
            </Bloco>
          </div>
          <div className="md-blocks" hidden={tela !== 'logs'}><Logs itens={logs} limpar={limparLogs}/></div>
        </>}
      </Casca>
    );
  }
  const Resumo = ({ linhas }) => <dl className="z-dados">{linhas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

  ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
})();
