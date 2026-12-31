// Madruga Tema 2.0.0 — dia, noite e automático, guardado por perfil.
// Uso: <html data-perfil="nome-do-perfil"> + tag script apontando madruga-tema.js no head (sem defer, para não piscar).
// Controle: <fieldset class="md-theme"><legend class="md-sr">Tema</legend>
//   <label><input type="radio" name="md-tema" value="light">Dia</label>
//   <label><input type="radio" name="md-tema" value="dark">Noite</label>
//   <label><input type="radio" name="md-tema" value="auto">Automático</label></fieldset>
(function () {
  const raiz = document.documentElement, TEMAS = ['light', 'dark', 'auto'];
  const chave = () => 'madruga-tema:' + (raiz.dataset.perfil || 'padrao');
  const ler = () => { try { const v = localStorage.getItem(chave()); if (TEMAS.includes(v)) return v; } catch {} return raiz.dataset.theme || 'dark'; };
  const marcar = () => document.querySelectorAll('input[name=md-tema]').forEach(i => { i.checked = i.value === raiz.dataset.theme; });
  function aplicar(tema, guardar) {
    if (!TEMAS.includes(tema)) return;
    raiz.dataset.theme = tema;
    if (guardar) { try { localStorage.setItem(chave(), tema); } catch {} }
    const claro = tema === 'light' || (tema === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', claro ? '#ffffff' : '#0f1014');
    marcar();
  }
  aplicar(ler(), false);
  document.addEventListener('DOMContentLoaded', () => aplicar(raiz.dataset.theme, false));
  document.addEventListener('change', e => { if (e.target.name === 'md-tema') aplicar(e.target.value, true); });
  globalThis.madrugaTema = { aplicar: t => aplicar(t, true), ler, perfil: nome => { raiz.dataset.perfil = nome; aplicar(ler(), false); } };
})();
