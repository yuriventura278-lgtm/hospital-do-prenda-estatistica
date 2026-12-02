// ── ZELO — Procedimentos de Enfermagem: histórico completo do servidor ──
// Os relatórios (Resumo diário, Semanal, Mensal, Trimestral, Semestral, Anual,
// Comparação, PDF) lêem só o que está guardado NESTE computador. Noutro
// computador, ou depois de limpar o navegador, os dias que nunca foram
// abertos aqui não entravam — os totais apareciam incompletos, como se os
// dados tivessem desaparecido.
// Aqui: ao abrir a página, vai buscar ao servidor TODOS os dias deste serviço
// (na página Geral, também os de cada serviço individual) e junta-os ao que
// está guardado localmente, campo a campo (_mesclarDadosDia) — nunca apaga
// nada local. Os relatórios que estiverem abertos são redesenhados.
// Não grava nada no servidor: só lê.
(function () {
  if (window.__zeloProcHistorico) return;
  window.__zeloProcHistorico = true;
  var DIA = /^\d{4}-\d{2}-\d{2}$/;
  var REPETIR_MS = 10 * 60 * 1000;      // volta a buscar ao abrir um relatório passados 10 min
  var ultimo = 0, emCurso = null, ultimoRelatorio = null;

  function dorme(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function pronto() {
    return window.__fbReady && typeof window.__fbGet === 'function' &&
      typeof _mesclarDadosDia === 'function' && typeof storageKey === 'function' &&
      typeof _storageGet === 'function' && typeof _storageSet === 'function' && typeof FB_SLUG !== 'undefined';
  }
  async function esperar(maxMs) {
    var t0 = Date.now();
    while (!pronto()) { if (Date.now() - t0 > maxMs) return false; await dorme(300); }
    return true;
  }
  function slugs() {
    var lista = [FB_SLUG];
    if (FB_SLUG === 'geral' && typeof GERAL_SYNC_MAP !== 'undefined') lista = lista.concat(Object.keys(GERAL_SYNC_MAP));
    return lista;
  }
  function aberto() { try { return currentLoadedDate; } catch (e) { return null; } }

  async function puxar(completo) {
    if (!(await esperar(30000))) return 0;
    await dorme(1200);   // deixa terminar a leitura do armazenamento local
    var mudou = 0;
    for (var i = 0; i < slugs().length; i++) {
      var slug = slugs()[i], no = null;
      // Por partes: a 1.ª vez tudo; depois só os últimos 60 dias (uma vez por mês tudo outra vez).
      try {
        var cam = 'registos_enf/' + slug, L = window.zeloLerHistorico;
        if (completo) { if (!(L && L.completo)) continue; no = await L.completo(cam); if (!no) continue; }
        else no = await (typeof L === 'function' ? L(cam) : window.__fbGet(cam));
      } catch (e) { console.warn('ZELO: falha ao ler o histórico de', slug, e); continue; }
      if (!no || typeof no !== 'object') continue;
      Object.keys(no).forEach(function (data) {
        if (!DIA.test(data)) return;
        var raw = no[data] && no[data].snapshot && no[data].snapshot.raw;
        if (!raw || typeof raw !== 'object' || !raw.specs) return;
        // o dia aberto no ecrã já é acompanhado em tempo real pela página
        // (e pode ter alterações por gravar) — não se mexe nele aqui
        if (data === aberto()) return;
        var chave = storageKey(data), localTxt = _storageGet(chave), local = null;
        try { local = localTxt ? JSON.parse(localTxt) : null; } catch (e) { local = null; }
        var junto;
        try { junto = _mesclarDadosDia(local, raw); } catch (e) { return; }
        var txt = JSON.stringify(junto);
        if (txt !== localTxt) { _storageSet(chave, txt); mudou++; }
      });
    }
    ultimo = Date.now();
    if (mudou) redesenhar();
    return mudou;
  }
  function puxarAgora() {
    if (emCurso) return emCurso;
    emCurso = puxar().catch(function (e) { console.warn('ZELO: histórico de procedimentos', e); return 0; })
      .then(function (n) { emCurso = null; return n; });
    return emCurso;
  }
  function redesenhar() {
    if (!ultimoRelatorio) return;
    var el = document.getElementById(ultimoRelatorio.args[0]);
    if (!el || !el.innerHTML.trim()) return;
    try { ultimoRelatorio.fn.apply(null, ultimoRelatorio.args); } catch (e) {}
  }
  // Lembra o último relatório desenhado (para o redesenhar quando chegam dados)
  // e, se a última leitura do servidor tiver mais de 10 min, volta a ler.
  var completoPedido = false, pedido60 = false;
  function embrulhar(nome) {
    var orig = window[nome];
    if (typeof orig !== 'function' || orig.__zeloHist) return;
    var novo = function () {
      ultimoRelatorio = { fn: orig, args: Array.prototype.slice.call(arguments) };
      var r = orig.apply(this, arguments);
      // 1.º relatório desta abertura: lê de novo os últimos 60 dias de cada serviço (números certos).
      if (!pedido60) {
        pedido60 = true;
        if (window.zeloLerHistorico && window.zeloLerHistorico.forcar60) slugs().forEach(function (sl) { window.zeloLerHistorico.forcar60('registos_enf/' + sl); });
        // se já há uma leitura a decorrer, a dos 60 dias faz-se logo a seguir
        (emCurso ? emCurso.catch(function () {}) : Promise.resolve()).then(function () { puxarAgora(); });
      } else if (Date.now() - ultimo > REPETIR_MS) puxarAgora();
      // 1.º relatório desta abertura: garante todos os dias (leitura completa no máx. 1×/dia, em segundo plano).
      if (!completoPedido) { completoPedido = true; puxar(true).then(function (n) { if (n) redesenhar(); }, function () {}); }
      return r;
    };
    novo.__zeloHist = true;
    window[nome] = novo;
    try { if (nome === 'renderReport') renderReport = novo; else if (nome === 'renderTrimestralReport') renderTrimestralReport = novo; } catch (e) {}
  }
  function ligar() { embrulhar('renderReport'); embrulhar('renderTrimestralReport'); }
  window.zeloProcPuxarHistorico = puxarAgora;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { ligar(); puxarAgora(); });
  else { ligar(); puxarAgora(); }
})();
