/* Casca comum (Madruga Style, Layout D): menu, barra, busca, abas do celular e avisos. */
(() => {
  const { useState, useEffect, useRef } = React;

  const VERSAO = { numero: '2.1.0', publicada: '28/12/2026 18:01' };

  const MENU = [
    { titulo: 'Câmeras', icone: 'md-device', itens: [
      { rota: 'monitor', titulo: 'Monitor', href: '/#/monitor' },
    ] },
    { titulo: 'Controle MIDI', icone: 'md-automation', itens: [
      { rota: 'midi/execucao', titulo: 'Dispositivos e execução', curto: 'Execução', href: '/savona-panel.html#/execucao' },
      { rota: 'midi/funcoes', titulo: 'Catálogo de funções', curto: 'Funções', href: '/savona-panel.html#/funcoes' },
      { rota: 'midi/vinculos', titulo: 'Vínculos', curto: 'Vínculos', href: '/savona-panel.html#/vinculos' },
      { rota: 'midi/logs', titulo: 'Logs em tempo real', curto: 'Logs', href: '/savona-panel.html#/logs' },
    ] },
    { titulo: 'Configurações', icone: 'md-settings', itens: [
      { rota: 'cameras', titulo: 'Cadastro de câmeras', href: '/#/cameras' },
      { rota: 'aparencia', titulo: 'Geral e aparência', href: '/#/aparencia' },
    ] },
  ];
  const INICIO = { rota: 'inicio', titulo: 'Início', href: '/#/inicio' };
  const ABAS = [
    { ...INICIO, icone: 'md-home' },
    { rota: 'monitor', titulo: 'Monitor', icone: 'md-device', href: '/#/monitor' },
    { rota: 'midi', titulo: 'MIDI', icone: 'md-automation', href: '/savona-panel.html#/execucao' },
    { rota: 'cameras', titulo: 'Câmeras', icone: 'md-projects', href: '/#/cameras' },
    { rota: 'aparencia', titulo: 'Ajustes', icone: 'md-settings', href: '/#/aparencia' },
  ];

  const Icone = ({ nome }) => <svg className="md-icon" aria-hidden="true"><use href={`/marca/icons.svg#${nome}`}/></svg>;
  const Logo = () => <>
    <img className="logo-noite" src="/marca/logo-dark.svg" alt="Madruga IA" width="100" height="20"/>
    <img className="logo-dia" src="/marca/logo-light.svg" alt="Madruga IA" width="100" height="20"/>
  </>;

  /* rota = trecho depois de #/ */
  const lerRota = () => decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  function useRota() {
    const [rota, setRota] = useState(lerRota);
    useEffect(() => {
      const mudar = () => setRota(lerRota());
      addEventListener('hashchange', mudar);
      return () => removeEventListener('hashchange', mudar);
    }, []);
    return rota;
  }

  /* avisos */
  let enviar = () => {};
  const avisar = (texto, tom = 'neutro') => enviar({ texto, tom });
  function Avisos() {
    const [aviso, setAviso] = useState(null);
    useEffect(() => { enviar = setAviso; return () => { enviar = () => {}; }; }, []);
    useEffect(() => {
      if (!aviso) return;
      const t = setTimeout(() => setAviso(null), 4000);
      return () => clearTimeout(t);
    }, [aviso]);
    return <div role="status">{aviso && <div className="md-toast md-alert" data-tom={aviso.tom}>{aviso.texto}</div>}</div>;
  }

  function Bloco({ titulo, cols, destaque, direita, children }) {
    return (
      <section className="md-block" data-cols={cols} data-destaque={destaque ? '' : undefined}>
        <header><h2>{titulo}</h2>{direita && <span>{direita}</span>}</header>
        {children}
      </section>
    );
  }
  const Sinal = ({ tom = 'neutro', rotulo }) => <span className="md-sign" data-tom={tom} role="img" aria-label={rotulo}/>;
  const Estado = ({ estado, children }) => <div className="md-state" data-estado={estado} role="status">{children}</div>;

  function Busca({ aberta, fechar, extras }) {
    const ref = useRef(null);
    const [texto, setTexto] = useState('');
    useEffect(() => {
      if (aberta && !ref.current.open) { setTexto(''); ref.current.showModal(); }
      if (!aberta && ref.current.open) ref.current.close();
    }, [aberta]);
    const normal = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const itens = [{ ...INICIO, grupo: '' }, ...MENU.flatMap(c => c.itens.map(i => ({ ...i, grupo: c.titulo }))), ...extras]
      .filter(i => normal(`${i.titulo} ${i.grupo}`).includes(normal(texto)));
    const ir = i => { fechar(); if (i.externo) open(i.href, '_blank', 'noopener'); else location.href = i.href; };
    return (
      <dialog ref={ref} className="md-modal z-busca" aria-label="Buscar ou executar" onClose={fechar}>
        <form onSubmit={e => { e.preventDefault(); if (itens[0]) ir(itens[0]); }}>
          <label className="md-field">Buscar ou executar
            <input className="md-input" type="search" autoFocus value={texto} onChange={e => setTexto(e.target.value)}/>
          </label>
        </form>
        <ul className="md-list">
          {itens.map(i => <li className="md-item" key={i.href}>
            <a href={i.href} onClick={e => { e.preventDefault(); ir(i); }}>{i.titulo}<small className="md-muted">{i.grupo}</small></a></li>)}
          {!itens.length && <li className="md-item"><small>Nada encontrado.</small></li>}
        </ul>
        <div className="md-actions"><button type="button" className="md-button md-button-secondary" onClick={fechar}>Fechar</button></div>
      </dialog>
    );
  }

  function Casca({ rota, titulo, estado, extras = [], children }) {
    const [busca, setBusca] = useState(false);
    const h1 = useRef(null), primeira = useRef(true);
    useEffect(() => {
      document.title = `${titulo} · Z190 Control Pro`;
      if (primeira.current) { primeira.current = false; return; }
      h1.current.focus();
      h1.current.parentElement.scrollTop = 0;
    }, [rota]);
    useEffect(() => {
      const tecla = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setBusca(true); } };
      addEventListener('keydown', tecla);
      return () => removeEventListener('keydown', tecla);
    }, []);
    const atual = r => (rota === r ? 'page' : undefined);
    const area = rota.split('/')[0];
    const irmaos = MENU.find(c => c.itens.some(i => i.rota === rota))?.itens ?? [];
    return (
      <div className="md-shell">
        <aside className="md-sidebar" aria-label="Menu">
          <a className="md-nav-link" href={INICIO.href} aria-label="Madruga IA, início"><Logo/></a>
          <a className="md-nav-link" href={INICIO.href} aria-current={atual('inicio')}><Icone nome="md-home"/>Início</a>
          {MENU.map(c => (
            <details className="md-cat" open key={c.titulo}>
              <summary className="md-nav-link"><Icone nome={c.icone}/>{c.titulo}</summary>
              <ul>{c.itens.map(i => <li key={i.rota}><a className="md-nav-link" href={i.href} aria-current={atual(i.rota)}>{i.titulo}</a></li>)}</ul>
            </details>
          ))}
          <p className="md-stamp">Z190 Control Pro<br/>v{VERSAO.numero} · {VERSAO.publicada}</p>
        </aside>
        <div className="md-main">
          <header className="md-appbar">
            <a className="logo-barra" href={INICIO.href} aria-label="Madruga IA, início"><Logo/></a>
            <p className="md-crumbs">Madruga / {titulo}</p>
            {estado}
            <button className="md-command" type="button" aria-label="Buscar ou executar" onClick={() => setBusca(true)}>
              <Icone nome="md-search"/><span>Buscar ou executar…</span><kbd>Ctrl K</kbd>
            </button>
          </header>
          <main className="md-content">
            <h1 ref={h1} tabIndex={-1}>{titulo}</h1>
            {area === 'midi' && <nav className="z-sub" aria-label="Controle MIDI">
              {irmaos.map(i => <a key={i.rota} href={i.href} aria-current={atual(i.rota)}>{i.curto}</a>)}
            </nav>}
            {children}
          </main>
          <nav className="md-tabbar" aria-label="Áreas">
            {ABAS.map(a => <a key={a.rota} href={a.href} aria-current={area === a.rota ? 'page' : undefined}><Icone nome={a.icone}/>{a.titulo}</a>)}
          </nav>
        </div>
        <Busca aberta={busca} fechar={() => setBusca(false)} extras={extras}/>
        <Avisos/>
      </div>
    );
  }

  window.Z190 = { VERSAO, Casca, Bloco, Sinal, Estado, avisar, useRota };
})();
