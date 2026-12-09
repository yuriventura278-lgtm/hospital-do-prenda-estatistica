// ── ZELO — Secretaria Geral: registo e documentos por área ──
// • Menu: botão «Novo registo» (abre só o formulário), menu mais compacto e sem barra deslizante.
// • Letra maior e mais confortável; formulário de registo a toda a largura da página.
// • Instituições: lembra as que já foram registadas e sugere-as ao escrever (mais usadas primeiro).
// • Em cada área: «Documentos recebidos» com a origem — Secretaria, Direcção Geral, RH,
//   Enfermagem, Clínica, Pedagógica, Administrativa — e filtros («Todos» por omissão).
// Só muda o aspecto e lê os documentos: não grava, não apaga e não esconde dados guardados
// (os filtros só escondem cartões no ecrã enquanto o utilizador os escolhe).
(function () {
  'use strict';
  if (window.__zeloSecRegisto) return;
  window.__zeloSecRegisto = true;

  var CSS = [
    // Letra
    ':root{--sidebar-w:252px}',
    'body{font-family:Inter,"Segoe UI",Arial,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}',
    '.sgx-on .field-group > label,.field-group > label{font:600 13px/1.35 Inter,"Segoe UI",Arial,sans-serif !important;text-transform:none !important;letter-spacing:0 !important;color:#3D4B5F !important;margin-bottom:6px}',
    'html.dark .field-group > label,html[data-zelo-theme="dark"] .field-group > label{color:#B6C2D3 !important}',
    '.sgx-on .field-group > label.urg-toggle{font:700 15px Inter,"Segoe UI",Arial,sans-serif !important}',
    '.field-group input,.field-group select,.field-group textarea,.sgx-on .section .field-group input:not([type=file]):not([type=checkbox]):not([type=radio]),.sgx-on .section .field-group select,.sgx-on .section .field-group textarea{font:500 15px/1.4 Inter,"Segoe UI",Arial,sans-serif !important;min-height:46px}',
    '.field-group textarea{min-height:70px}',
    '.field-group input::placeholder,.field-group textarea::placeholder{color:#8A97A8;font-weight:400}',
    '.sgx-on .section .card > .card-title{font:800 17px "Plus Jakarta Sans",Inter,Arial,sans-serif !important}',
    '.btn{font-size:14px !important}.btn-xs{font-size:12.5px !important}',
    '.doc-card-body{font-size:14.5px;line-height:1.5}.doc-inst strong{font-size:15px}.doc-assunto{font-size:14px}',
    '.doc-num{font-size:13px !important}.badge{font-size:11.5px !important;padding:3px 9px !important}.doc-data{font-size:12.5px !important}',
    '.dt-table td{font-size:13px}.ast-btn{font-size:14px !important;font-weight:600}',
    // Menu: compacto, sem barra deslizante
    '.sidebar{scrollbar-width:none;-ms-overflow-style:none;padding:8px 0 10px !important}',
    '.sidebar::-webkit-scrollbar{width:0;height:0;display:none}',
    // No computador o menu fica sempre visível ao descer a página (a regra antiga tinha o «top» inválido).
    '@media(min-width:901px){.sidebar{position:sticky !important;top:var(--sec-topo,56px) !important;height:calc(100vh - var(--sec-topo,56px)) !important;align-self:flex-start;overflow-y:auto}}',
    '.sidebar .nav-section-lbl{font:700 11px Inter,Arial,sans-serif !important;letter-spacing:.11em !important;padding:10px 20px 3px !important}',
    '.sidebar .nav-item{font:500 14px/1.25 Inter,"Segoe UI",Arial,sans-serif !important;padding:8px 12px !important;margin:1px 10px !important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sidebar .nav-item svg{width:17px !important;height:17px !important}',
    '.sidebar .nav-item.active{font-weight:700 !important}',
    '.sidebar .nav-novo-reg{background:#0B5CAD !important;color:#fff !important;font-weight:700 !important;margin:4px 10px 6px !important;box-shadow:0 6px 14px -8px rgba(11,92,173,.8)}',
    '.sidebar .nav-novo-reg:hover{background:#0A4E93 !important}',
    '.sidebar .nav-novo-reg.active{box-shadow:0 0 0 3px #CFE0F3 !important}',
    'html.dark .sidebar .nav-novo-reg.active,html[data-zelo-theme="dark"] .sidebar .nav-novo-reg.active{box-shadow:0 0 0 3px #24496F !important}',
    // Formulário a toda a largura
    '#sec-dg .sg-duas{grid-template-columns:minmax(0,1fr) !important}',
    '#sec-dg .sg-duas > .card{width:100%}',
    '#sec-dg .card .form-grid{grid-template-columns:repeat(4,minmax(0,1fr)) !important;gap:16px 18px !important}',
    '#sec-dg .card .form-grid .span2{grid-column:span 2 !important}',
    '@media(max-width:1180px){#sec-dg .card .form-grid{grid-template-columns:repeat(3,minmax(0,1fr)) !important}}',
    '@media(max-width:900px){#sec-dg .card .form-grid{grid-template-columns:repeat(2,minmax(0,1fr)) !important}}',
    '@media(max-width:620px){#sec-dg .card .form-grid{grid-template-columns:minmax(0,1fr) !important}#sec-dg .card .form-grid .span2{grid-column:auto !important}}',
    '#input-area-reg{border-color:#0B5CAD !important;font-weight:600 !important}',
    '#input-area-reg.sec-falta{box-shadow:0 0 0 3px #FECACA !important;border-color:#DC2626 !important}',
    // «Início»: indicadores, lembretes, painel do mês e documentos do dia (sem o formulário).
    // «Registo de documentos»: só o formulário de registo.
    'body:not(.sec-so-registo) #sec-dg .sg-duas>.card:nth-child(1){display:none !important}',
    'body.sec-so-registo #sgp-painel,body.sec-so-registo #sec-dg .sgx-kpis,body.sec-so-registo #sec-dg .sgx-lembretes,body.sec-so-registo #dg-notif,body.sec-so-registo #sec-dg .sg-duas>.card:nth-child(2){display:none !important}',
    // Origem dos documentos nas áreas
    '.sec-orig-bar{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}',
    '.sec-orig-bar button{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 14px;border-radius:999px;border:1px solid #D5DDE7;background:#fff;color:#334155;font:600 13.5px Inter,Arial,sans-serif;cursor:pointer}',
    '.sec-orig-bar button b{font:700 12px "JetBrains Mono",ui-monospace,monospace;background:#EEF2F7;color:#334155;border-radius:999px;padding:1px 8px}',
    '.sec-orig-bar button.zero{opacity:.55}',
    '.sec-orig-bar button.on{background:#0B5CAD;border-color:#0B5CAD;color:#fff}.sec-orig-bar button.on b{background:rgba(255,255,255,.22);color:#fff}',
    'html.dark .sec-orig-bar button,html[data-zelo-theme="dark"] .sec-orig-bar button{background:#111A2B;border-color:#24324A;color:#E5ECF5}',
    'html.dark .sec-orig-bar button b,html[data-zelo-theme="dark"] .sec-orig-bar button b{background:#1E293B;color:#E5ECF5}',
    'html.dark .sec-orig-bar button.on,html[data-zelo-theme="dark"] .sec-orig-bar button.on{background:#0B5CAD;border-color:#0B5CAD}',
    '.badge.sec-de{background:#EEF2FF;color:#3730A3}.badge.sec-de-sec{background:#E0F2FE;color:#075985}',
    'html.dark .badge.sec-de,html[data-zelo-theme="dark"] .badge.sec-de{background:rgba(99,102,241,.2);color:#C7D2FE}',
    'html.dark .badge.sec-de-sec,html[data-zelo-theme="dark"] .badge.sec-de-sec{background:rgba(14,165,233,.18);color:#BAE6FD}',
    '.sec-orig-vazio{padding:18px;text-align:center;color:#64748B;font-size:14px}'
  ].join('\n');

  // Origens, pela ordem pedida. A chave «sec» = registado na Secretaria directamente para a área.
  var ORIGENS = [
    { k: 'sec', t: 'Secretaria', nomes: ['Secretaria'] },
    { k: 'dg', t: 'Direcção Geral', nomes: [] },
    { k: 'rh', t: 'Recursos Humanos', nomes: ['Recursos Humanos'] },
    { k: 'enfermagem', t: 'Enfermagem', nomes: ['Direccao de Enfermagem', 'Dir. de Enfermagem'] },
    { k: 'cientifica', t: 'Pedagógica', nomes: ['Direccao Cientifica e Pedagogica', 'Dir. Cientifica e Pedagogica'] },
    { k: 'clinica', t: 'Clínica', nomes: ['Direccao Clinica'] },
    { k: 'administrativa', t: 'Administrativa', nomes: ['Direccao Administrativa', 'Dir. Administrativa'] }
  ];
  var BONITO = { 'Recursos Humanos': 'Recursos Humanos', 'Direccao de Enfermagem': 'Direcção de Enfermagem', 'Direccao Clinica': 'Direcção Clínica', 'Direccao Cientifica e Pedagogica': 'Direcção Científica e Pedagógica', 'Direccao Administrativa': 'Direcção Administrativa' };
  var filtro = {}; // por lista: 'todos' por omissão

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function docs() { try { return typeof getDocs === 'function' ? getDocs() : []; } catch (e) { return []; } }

  function origemDe(d, ak) {
    if (typeof estaNaArea === 'function' && !estaNaArea(d, ak)) return 'enc';
    var o = d && d.despacho && d.despacho.origem;
    if (!o) return 'dg';
    for (var i = 0; i < ORIGENS.length; i++) if (ORIGENS[i].nomes.indexOf(o) !== -1) return ORIGENS[i].k;
    return 'dg';
  }
  function textoOrigem(k) { for (var i = 0; i < ORIGENS.length; i++) if (ORIGENS[i].k === k) return ORIGENS[i].t; return ''; }

  // ── Instituições: lembrar e sugerir ──
  function instituicoes() {
    var cont = {}, forma = {};
    docs().forEach(function (d) {
      var n = String((d && d.instituicao) || '').trim(); if (!n) return;
      var k = norm(n); cont[k] = (cont[k] || 0) + 1; if (!forma[k]) forma[k] = n;
    });
    return Object.keys(cont).sort(function (a, b) { return cont[b] - cont[a] || forma[a].localeCompare(forma[b], 'pt'); }).map(function (k) { return forma[k]; });
  }
  var ultimaInst = '';
  function atualizarInstituicoes() {
    var dl = document.getElementById('sec-inst-dl'); if (!dl) return;
    var l = instituicoes(), assin = l.join('\u0001'); if (assin === ultimaInst) return; ultimaInst = assin;
    dl.innerHTML = l.slice(0, 400).map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('');
    var e = document.getElementById('e-inst'); if (e && !e.getAttribute('list')) { e.setAttribute('list', 'sec-inst-dl'); e.setAttribute('autocomplete', 'off'); }
  }
  window.secAtualizarInstituicoes = atualizarInstituicoes;

  // ── Menu: «Novo registo» ──
  function marcarNovo(on) {
    document.body.classList.toggle('sec-so-registo', !!on);
    Array.prototype.forEach.call(document.querySelectorAll('.nav-novo-reg,.nav-reg-doc'), function (n) { n.classList.toggle('active', !!on); });
    var tit = on ? 'Secretaria Geral — Registo de Documentos' : 'Secretaria Geral — Início';
    var pt = document.querySelector('#sec-dg .page-title'); if (pt) pt.textContent = tit;
    var tt = document.querySelector('#sec-dg .sgx-tit'); if (tt) tt.textContent = tit;
    if (on) { var dg = document.querySelector('.nav-item[data-section="sec-dg"]'); if (dg) dg.classList.remove('active'); }
  }
  window.secNovoRegisto = function () {
    if (typeof showSection === 'function') showSection('sec-dg');
    marcarNovo(true);
    atualizarInstituicoes();
    var card = document.getElementById('input-inst'); card = card && card.closest('.card');
    if (card) {
      var y = card.getBoundingClientRect().top + window.pageYOffset - 120;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
    var a = document.getElementById('input-area-reg'); if (a) setTimeout(function () { try { a.focus({ preventScroll: true }); } catch (e) { a.focus(); } }, 250);
  };
  function embrulharNavegacao() {
    ['showSection', 'showArea'].forEach(function (nome) {
      var f = window[nome]; if (typeof f !== 'function' || f.__secReg) return;
      var g = function () { marcarNovo(false); return f.apply(this, arguments); };
      g.__secReg = true; window[nome] = g;
    });
  }

  // ── Áreas: origem de cada documento recebido ──
  function embrulharCartoes() {
    var f = window.areaReceivedCard;
    if (typeof f === 'function' && !f.__secReg) {
      var g = function (d, ak) {
        var h = f.apply(this, arguments), o = origemDe(d, ak);
        h = h.replace('class="doc-card', 'data-origem="' + o + '" class="doc-card');
        if (o !== 'enc') {
          var b = o === 'sec' ? '<span class="badge sec-de-sec">Da Secretaria</span>' : '<span class="badge sec-de">De: ' + esc(o === 'dg' ? 'Direcção Geral' : textoOrigem(o)) + '</span>';
          h = h.replace(/(<span class="doc-num">[^<]*<\/span>)/, '$1' + b);
        }
        return h;
      };
      g.__secReg = true; window.areaReceivedCard = g;
    }
    // Despacho e documentos do dia: os registados directamente para uma área dizem-no.
    ['despachableCard', 'docCardSimple'].forEach(function (nome) {
      var f2 = window[nome]; if (typeof f2 !== 'function' || f2.__secReg) return;
      var g2 = function (d) {
        var h = f2.apply(this, arguments);
        if (d && d.despacho && d.despacho.direto) {
          var a = BONITO[d.despacho.area] || d.despacho.area;
          h = h.replace(/(<span class="doc-num">[^<]*<\/span>)/, '$1<span class="badge sec-de-sec">Registado para ' + esc(a) + '</span>');
          h = h.replace('<span class="badge badge-desp">Despachado</span>', '<span class="badge badge-desp">Enviado na entrada</span>');
        } else if (d && nome === 'docCardSimple' && !d.despacho && d.areaRegisto) {
          h = h.replace(/(<span class="doc-num">[^<]*<\/span>)/, '$1<span class="badge sec-de">Para a Direcção Geral</span>');
        }
        return h;
      };
      g2.__secReg = true; window[nome] = g2;
    });
  }

  function barraOrigem(listaId, ak) {
    var lista = document.getElementById(listaId); if (!lista) return;
    var bar = document.getElementById(listaId + '-orig');
    if (!bar) { bar = document.createElement('div'); bar.id = listaId + '-orig'; bar.className = 'sec-orig-bar'; lista.parentNode.insertBefore(bar, lista); }
    var cartoes = Array.prototype.slice.call(lista.querySelectorAll(':scope > [data-origem]'));
    var cont = { todos: 0, enc: 0 };
    cartoes.forEach(function (c) { var o = c.getAttribute('data-origem'); cont[o] = (cont[o] || 0) + 1; if (o !== 'enc') cont.todos++; });
    var proprios = { rh: 'rh', enfermagem: 'enfermagem', cientifica: 'cientifica', clinica: 'clinica', administrativa: 'administrativa' };
    var ops = [{ k: 'todos', t: 'Todos' }].concat(ORIGENS.filter(function (o) { return o.k !== proprios[ak]; }).map(function (o) { return { k: o.k, t: o.k === 'sec' ? 'Da Secretaria' : o.k === 'dg' ? 'Da Direcção Geral' : ({ rh: 'Do RH', enfermagem: 'Da Dir. de Enfermagem', cientifica: 'Da Dir. Pedagógica', clinica: 'Da Dir. Clínica', administrativa: 'Da Dir. Administrativa' })[o.k] }; }));
    if (cont.enc) ops.push({ k: 'enc', t: 'Enviados para outra área' });
    var sel = filtro[listaId] || 'todos'; if (!ops.some(function (o) { return o.k === sel; })) sel = 'todos';
    bar.innerHTML = ops.map(function (o) { var n = o.k === 'todos' ? cont.todos + (cont.enc || 0) : (cont[o.k] || 0); return '<button type="button" data-o="' + o.k + '" class="' + (o.k === sel ? 'on ' : '') + (n ? '' : 'zero') + '">' + esc(o.t) + ' <b>' + n + '</b></button>'; }).join('');
    bar.onclick = function (e) { var b = e.target.closest('button[data-o]'); if (!b) return; filtro[listaId] = b.getAttribute('data-o'); aplicar(); };
    function aplicar() {
      var s = filtro[listaId] || 'todos', vis = 0;
      bar.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-o') === s); });
      cartoes.forEach(function (c) { var ok = s === 'todos' || c.getAttribute('data-origem') === s; c.style.display = ok ? '' : 'none'; if (ok) vis++; });
      var v = lista.querySelector('.sec-orig-vazio');
      if (cartoes.length && !vis) { if (!v) { v = document.createElement('div'); v.className = 'sec-orig-vazio'; lista.appendChild(v); } v.textContent = 'Nenhum documento com esta origem. Escolha «Todos» para ver todos.'; }
      else if (v) v.remove();
    }
    aplicar();
  }
  function embrulharListas() {
    [['renderAreaReceived', 'area-docs-list', function () { return window.currentArea; }], ['renderRHReceived', 'rh-docs-list', function () { return 'rh'; }]].forEach(function (x) {
      var f = window[x[0]]; if (typeof f !== 'function' || f.__secReg) return;
      var g = function () { var r = f.apply(this, arguments); try { barraOrigem(x[1], x[2]()); } catch (e) { console.warn('[ZELO sec]', e); } return r; };
      g.__secReg = true; window[x[0]] = g;
    });
    var sw = window.switchAreaTab;
    if (typeof sw === 'function' && !sw.__secReg) {
      var g3 = function () { var r = sw.apply(this, arguments); var s = document.getElementById('area-int-so'), i = (window.AREA_INFO || {})[window.currentArea]; if (s && i) s.textContent = 'só da ' + (BONITO[i.dn] || i.label); return r; };
      g3.__secReg = true; window.switchAreaTab = g3;
    }
  }

  function medirTopo() {
    var h = document.querySelector('header'); var t = h ? Math.round(h.getBoundingClientRect().height) : 56;
    if (t > 20 && t < 200) document.documentElement.style.setProperty('--sec-topo', t + 'px');
  }
  function iniciar() {
    if (!document.getElementById('sec-reg-estilos')) { var st = document.createElement('style'); st.id = 'sec-reg-estilos'; st.textContent = CSS; document.head.appendChild(st); }
    embrulharNavegacao(); embrulharCartoes(); embrulharListas(); if (!document.body.classList.contains("sec-so-registo")) marcarNovo(false);
    medirTopo(); window.addEventListener('resize', medirTopo); setTimeout(medirTopo, 1500);
    atualizarInstituicoes();
    var inst = document.getElementById('input-inst'); if (inst) inst.addEventListener('focus', atualizarInstituicoes);
    var ar = document.getElementById('input-area-reg'); if (ar) ar.addEventListener('change', function () { ar.classList.remove('sec-falta'); });
    // Ao sincronizar documentos de outro computador, as sugestões acompanham.
    window.addEventListener('storage', function (e) { if (!e.key || e.key === 'hp_secretaria_docs') atualizarInstituicoes(); });
    setInterval(atualizarInstituicoes, 15000);
    // Os documentos do dia já no ecrã voltam a desenhar-se com as marcas novas.
    try { if (typeof renderToday === 'function') renderToday(); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
