/* ZELO · Secretaria Geral — acesso por direcção.
 *
 * O administrador escolhe, nas Permissões de cada pessoa, «Acesso a tudo» ou
 * «Só as direcções marcadas» (Direcção Geral, Recursos Humanos, Clínica,
 * Científica e Pedagógica, Enfermagem, Administrativa). Fica guardado em
 * permissoes._secretaria = { restrito:true, areas: { dg:true, rh:true, ... } }.
 *
 * Sem _secretaria guardado (todas as pessoas até agora) ou com papel de
 * administrador → acesso a tudo, exactamente como antes.
 *
 * Esta camada SÓ MOSTRA/ESCONDE: nunca altera, apaga nem filtra os dados
 * guardados (getDocs/saveDocs continuam a ver todos os documentos).
 */
(function () {
  'use strict';
  if (window.__zeloSecAcesso) return;
  window.__zeloSecAcesso = true;

  // Nome da área no despacho (d.despacho.area) para cada direcção.
  var NOMES = {
    rh: ['Recursos Humanos'],
    clinica: ['Direccao Clinica'],
    cientifica: ['Direccao Cientifica e Pedagogica', 'Dir. Cientifica e Pedagogica'],
    enfermagem: ['Direccao de Enfermagem'],
    administrativa: ['Direccao Administrativa']
  };
  var SECCAO_DIR = { 'sec-dg': 'dg', 'sec-despacho': 'dg', 'sec-stats': 'dg', 'sec-definicoes': 'dg', 'sec-rh': 'rh', 'sec-pesquisa': '*' };

  function lerAcesso(role, p) {
    p = p || {};
    var s = p && p._secretaria;
    if (role === 'admin' || !s || typeof s !== 'object' || s.tudo === true) return { tudo: true, areas: {} };
    if (s.restrito !== true && (!s.areas || typeof s.areas !== 'object')) return { tudo: true, areas: {} };
    var areas = {}, lista = (s.areas && typeof s.areas === 'object') ? s.areas : {};
    Object.keys(lista).forEach(function (k) { if (lista[k] === true) areas[k] = true; });
    return { tudo: false, areas: areas };
  }

  var A = { tudo: true, areas: {} }, aplicado = false;
  window.zeloSecAcesso = function () { return A; };

  function pode(dir) { return A.tudo || dir === '*' || !!A.areas[dir]; }
  function docVisivel(d) {
    if (A.tudo || A.areas.dg) return true;
    if (!d || !d.despacho) return false;
    var a = d.despacho.area;
    return Object.keys(A.areas).some(function (k) { return (NOMES[k] || []).indexOf(a) !== -1; });
  }
  window.zeloSecDocVisivel = docVisivel;

  function primeiraPermitida() {
    if (pode('dg')) return function () { window.showSection('sec-dg'); };
    var ordem = ['clinica', 'cientifica', 'enfermagem', 'administrativa'];
    for (var i = 0; i < ordem.length; i++) if (A.areas[ordem[i]]) { var k = ordem[i]; return function () { window.showArea(k); }; }
    if (A.areas.rh) return function () { window.showSection('sec-rh'); };
    return null;
  }

  function semAcessoNenhum() {
    var main = document.querySelector('main.main'); if (!main) return;
    document.querySelectorAll('section.section').forEach(function (s) { s.classList.remove('active'); });
    if (document.getElementById('sec-sem-acesso')) return;
    var sec = document.createElement('section');
    sec.id = 'sec-sem-acesso'; sec.className = 'section active';
    sec.innerHTML = '<div class="sec-acesso-vazio"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
      + '<h2>Sem direcção atribuída</h2><p>A sua conta não tem acesso a nenhuma direcção da Secretaria Geral. Peça ao administrador para lhe dar acesso nas Permissões.</p></div>';
    main.appendChild(sec);
  }

  function esconderHistorico(n) {
    var M = window.ZeloMenuPagina;
    if (!M || typeof M.adicionar !== 'function') { if (n < 40) setTimeout(function () { esconderHistorico(n + 1); }, 250); return; }
    var oculto = { id: 'auditoria', rotulo: 'Histórico de registos', icone: 'auditoria', ordem: 90, visivel: function () { return false; }, acao: function () {} };
    if (!M.__secAcesso) {
      var add0 = M.adicionar;
      M.adicionar = function (it) { return add0.call(this, it && it.id === 'auditoria' ? oculto : it); };
      M.__secAcesso = true;
    }
    M.adicionar(oculto);
    if (typeof M.atualizar === 'function') try { M.atualizar(); } catch (e) {}
  }

  function aplicar() {
    if (A.tudo || aplicado) return;
    aplicado = true;
    document.body.classList.add('sec-restrito');
    if (!A.areas.dg) document.body.classList.add('sec-sem-dg');

    // Menu: só as direcções permitidas (a Pesquisa fica sempre).
    document.querySelectorAll('.sidebar .nav-item').forEach(function (n) {
      var dir = n.dataset.area || SECCAO_DIR[n.dataset.section] || '*';
      if (!pode(dir)) n.style.display = 'none';
    });
    // Títulos de grupo sem nenhum item visível ficam escondidos.
    document.querySelectorAll('.sidebar .nav-section-lbl').forEach(function (l) {
      var v = false, el = l.nextElementSibling;
      while (el && !el.classList.contains('nav-section-lbl')) { if (el.classList.contains('nav-item') && el.style.display !== 'none') v = true; el = el.nextElementSibling; }
      if (!v) l.style.display = 'none';
    });

    // Navegação: não deixa abrir secções de outras direcções.
    var ir = primeiraPermitida();
    var showSection0 = window.showSection, showArea0 = window.showArea;
    window.showSection = function (id) {
      var dir = SECCAO_DIR[id] || '*';
      if (!pode(dir)) { if (ir) ir(); else semAcessoNenhum(); return; }
      return showSection0.apply(this, arguments);
    };
    window.showArea = function (k) {
      if (!pode(k)) { if (ir) ir(); else semAcessoNenhum(); return; }
      return showArea0.apply(this, arguments);
    };

    // Pesquisa: só os documentos despachados para as direcções da pessoa.
    // getDocs é trocado APENAS durante o desenho da lista (só leitura).
    var renderPesquisa0 = window.renderPesquisa;
    if (typeof renderPesquisa0 === 'function') {
      window.renderPesquisa = function () {
        var g = window.getDocs;
        window.getDocs = function () { return g().filter(docVisivel); };
        try { return renderPesquisa0.apply(this, arguments); } finally { window.getDocs = g; }
      };
    }
    // Filtro «Área» da Pesquisa: só as direcções da pessoa.
    if (!A.areas.dg) {
      var sel = document.getElementById('pesq-area');
      if (sel) Array.prototype.slice.call(sel.options).forEach(function (o) {
        if (!o.value) return;
        var ok = Object.keys(A.areas).some(function (k) { return (NOMES[k] || []).indexOf(o.value) !== -1; });
        if (!ok) o.remove();
      });
    }

    // «Histórico de registos» mostra as alterações de TODOS os documentos:
    // sem a Direcção Geral, o item do menu fica escondido (o histórico em si
    // continua guardado e visível a quem tem a Direcção Geral).
    if (!A.areas.dg) esconderHistorico(0);

    // Sem a Direcção Geral, abre logo na primeira direcção permitida.
    if (!pode('dg')) { if (ir) ir(); else semAcessoNenhum(); }
  }

  var css = document.createElement('style');
  css.textContent =
    'body.sec-sem-dg .sgx-kpis,body.sec-sem-dg .sgx-lembretes{display:none!important;}' +
    '.sec-acesso-vazio{max-width:520px;margin:60px auto;text-align:center;padding:34px 26px;border:1px solid #E2E8F0;border-radius:16px;background:#fff;color:#334155;font-family:Inter,"Segoe UI",Arial,sans-serif;}' +
    '.sec-acesso-vazio svg{width:44px;height:44px;color:#0B5CAD;margin-bottom:10px;}' +
    '.sec-acesso-vazio h2{font-size:1.15rem;margin:0 0 8px;color:#0F172A;}' +
    '.sec-acesso-vazio p{font-size:.9rem;line-height:1.5;margin:0;}' +
    'html.dark .sec-acesso-vazio,html[data-zelo-theme="dark"] .sec-acesso-vazio{background:#111A2B;border-color:#24324A;color:#CBD5E1;}' +
    'html.dark .sec-acesso-vazio h2,html[data-zelo-theme="dark"] .sec-acesso-vazio h2{color:#F1F5F9;}';
  (document.head || document.documentElement).appendChild(css);

  // O acesso só é conhecido quando o zelo_pagegate confirma a sessão
  // (evento 'zelo-gate-ready'); até lá a página está invisível.
  var gate = null;
  function arrancar() {
    if (!gate || document.readyState === 'loading') return;
    A = lerAcesso(gate.role, gate.permissoes);
    try { aplicar(); } catch (e) { console.warn('[ZELO] Secretaria: acesso por direcção', e); }
  }
  window.addEventListener('zelo-gate-ready', function (ev) { gate = (ev && ev.detail) || {}; setTimeout(arrancar, 0); });
  if (window.__zeloGatePronto) {
    var p = {}; try { p = JSON.parse(sessionStorage.getItem('zeloPermissoes') || '{}') || {}; } catch (e) {}
    var r = ''; try { r = sessionStorage.getItem('zeloRole') || ''; } catch (e) {}
    gate = { role: r, permissoes: p };
  }
  document.addEventListener('DOMContentLoaded', function () { setTimeout(arrancar, 0); });
  arrancar();
})();
