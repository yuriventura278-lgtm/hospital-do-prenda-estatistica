// ── ZELO — Consulta Externa · design «Painel Profissional» + modelo A (Controlo de Pacientes) ──
// Modelo A: menu lateral em LISTA (sem barras de separadores), faixa azul com os totais do dia,
// «Médicos do dia» em tabela e, por baixo, a ficha do médico escolhido.
// Camada de apresentação por cima da página existente:
//  • barra superior com separadores (Início, Registo diário, Escala, Histórico, Relatório);
//  • Início com indicadores, especialidades do dia, produção de hoje e gráficos Power BI;
//  • Registo diário com a lista «Médicos do dia» e atalhos para as secções da ficha.
// Não grava nada: só LÊ os dados (CE.Store) e usa os botões/funções que já existem.
// As partes antigas do Início ficam na página (escondidas) e continuam a ser atualizadas.
(function () {
  'use strict';
  if (window.__zeloCePainel) return; window.__zeloCePainel = true;

  var DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  var DIAS_C = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  var PBI = ['#118DFF', '#12239E', '#E66C37', '#6B007B', '#E044A7', '#744EC2', '#D9B300', '#D64550', '#197278', '#1AAB40'];
  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function hojeISO() { return iso(new Date()); }
  function n(v) { return Number(v) || 0; }
  function soma(o) { return Object.keys(o || {}).reduce(function (a, k) { return a + n(o[k]); }, 0); }
  function sigla(nome) {
    var p = String(nome || '').split(' ').filter(function (x) { return x && x.length > 2 && !/^(dra?|enf|enfa|prof|profa|sr|sra)\.?$/i.test(x); });
    if (p.length >= 2) return (p[0][0] + p[1][0]).toUpperCase();
    return String(nome || '?').slice(0, 2).toUpperCase();
  }
  function fmtPct(v) { return (Math.round(v * 10) / 10).toString().replace('.', ',') + '%'; }
  function c2() { return escuro() ? '#8EA2FF' : PBI[1]; }
  function escuro() { return document.documentElement.getAttribute('data-zelo-theme') === 'dark'; }
  function listaEsp() { return (window.CE && CE.ESPECIALIDADES) || []; }
  function totalDoentes(s) {
    if (s.totalDoentes != null) return n(s.totalDoentes);
    return soma(s.faixaMasculino) + soma(s.faixaFeminino);
  }
  function nomesMedicos(s) {
    var out = [];
    (s.medicos || []).forEach(function (m) {
      String(m && m.nome || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) {
        if (x !== 'Hospital de Dia') out.push(x);
      });
    });
    if (!out.length && s.medico) out.push(s.medico);
    return out;
  }

  /* ================= barra superior ================= */
  var tabsEl = null;
  function montarTabs() {
    var header = document.querySelector('header'); if (!header || tabsEl) return;
    tabsEl = document.createElement('nav');
    tabsEl.className = 'ceb-tabs'; tabsEl.setAttribute('aria-label', 'Secções da Consulta Externa');
    var titulos = { dashboard: 'Início', registo: 'Registo diário', escala: 'Escala', historico: 'Histórico', relatorio: 'Relatório', backup: 'Dados' };
    document.querySelectorAll('.sidebar .nav-item[data-view]').forEach(function (it) {
      var v = it.dataset.view, b = document.createElement('button');
      b.type = 'button'; b.className = 'ceb-tab'; b.dataset.view = v; b.textContent = titulos[v] || it.textContent.trim();
      b.addEventListener('click', function () {
        if (v === 'registo' && !$('f-especialidade').value) { abrirMenu(); return; }
        it.click();
      });
      tabsEl.appendChild(b);
    });
    // Barra própria por baixo do cabeçalho (o cabeçalho do sistema não leva estes botões).
    header.parentNode.insertBefore(tabsEl, header.nextSibling);
    var acertar = function () { tabsEl.style.top = (header.getBoundingClientRect().height || 58) + 'px'; };
    acertar(); window.addEventListener('resize', acertar); setTimeout(acertar, 800); setTimeout(acertar, 2500);
    var menu = $('btn-menu');
    if (menu && !menu.querySelector('.ceb-menu-txt')) {
      var sp = document.createElement('span'); sp.className = 'ceb-menu-txt'; sp.textContent = 'Especialidades';
      menu.appendChild(sp); menu.title = 'Especialidades e menu';
    }
    sincronizarTabs();
  }
  function abrirMenu() { var s = $('sidebar'), o = $('sb-overlay'); if (s) s.classList.add('open'); if (o) o.classList.add('on'); }
  function viewAtual() { var v = document.querySelector('.view.on'); return v ? v.id.replace('view-', '') : ''; }
  function sincronizarTabs() {
    if (!tabsEl) return;
    var v = viewAtual(), bk = $('nav-backup');
    tabsEl.querySelectorAll('.ceb-tab').forEach(function (b) {
      b.classList.toggle('on', b.dataset.view === v);
      if (b.dataset.view === 'backup') b.style.display = bk && bk.style.display === 'none' ? 'none' : '';
    });
  }

  /* ================= Menu lateral em lista (modelo A · Controlo de Pacientes) ================= */
  // O menu lateral original (#sidebar) passa a ficar sempre visível no computador,
  // arrumado em grupos: Consulta Externa (com as partes da ficha por baixo de
  // «Registo diário»), Dados, Especialidades e Ações da página (zelo_menu_pagina.js).
  // Os itens são os MESMOS elementos (só mudam de sítio), por isso fazem o mesmo.
  var subLista = null, espLista = null;
  function grupo(sb, antes, titulo, itens) {
    var hr = document.createElement('hr'); hr.className = 'sb-divider';
    var t = document.createElement('div'); t.className = 'sb-sec'; t.textContent = titulo;
    var l = document.createElement('div'); l.className = 'nav-list';
    itens.forEach(function (x) { if (x) l.appendChild(x); });
    sb.insertBefore(hr, antes); sb.insertBefore(t, antes); sb.insertBefore(l, antes);
    return t;
  }
  function montarLateral() {
    var sb = $('sidebar'); if (!sb || sb.__ceb) return; sb.__ceb = true;
    sb.classList.add('ceb-side');
    var reg = $('nav-registo'), esc0 = $('nav-escala');
    // partes da ficha (por baixo de «Registo diário»)
    subLista = document.createElement('div'); subLista.className = 'ceb-sub'; subLista.setAttribute('aria-label', 'Partes da ficha do médico');
    if (reg && reg.parentNode) reg.parentNode.insertBefore(subLista, reg.nextSibling);
    subLista.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ceb-sec]'); if (!b) return;
      irSecao(b.getAttribute('data-ceb-sec'));
      fecharMenu();
    });
    // grupo «Dados»: Histórico, Relatório e Dados (este só para administradores)
    var hEsp = Array.prototype.filter.call(sb.querySelectorAll('.sb-sec'), function (x) { return /Especialidades/i.test(x.textContent); })[0];
    var antesHr = hEsp && hEsp.previousElementSibling && hEsp.previousElementSibling.tagName === 'HR' ? hEsp.previousElementSibling : hEsp;
    var bk = $('nav-backup'), listaSist = bk && bk.parentNode;
    grupo(sb, antesHr, 'Dados', [$('nav-historico'), $('nav-relatorio'), bk]);
    // a secção «Sistema» fica vazia → escondida (não é apagada)
    var tSist = Array.prototype.filter.call(sb.querySelectorAll('.sb-sec'), function (x) { return /^Sistema$/i.test(x.textContent.trim()); })[0];
    if (tSist && listaSist && !listaSist.children.length) {
      [tSist.previousElementSibling, tSist, listaSist].forEach(function (x) { if (x && (x === listaSist || x === tSist || x.tagName === 'HR')) x.classList.add('ceb-vazio-esc'); });
    }
    // Especialidades: lista que se abre e fecha (fica sempre a da especialidade atual)
    espLista = $('nav-especialidades');
    if (hEsp && espLista) {
      hEsp.classList.add('ceb-esp-t'); hEsp.setAttribute('role', 'button'); hEsp.tabIndex = 0;
      hEsp.innerHTML = '<span>Especialidades</span><em>' + espLista.children.length + '</em><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
      var abertas = false; try { abertas = localStorage.getItem('ce_esp_abertas') === '1'; } catch (e) {}
      var aplicar = function () { espLista.classList.toggle('ceb-fechada', !abertas); hEsp.classList.toggle('aberta', abertas); hEsp.setAttribute('aria-expanded', String(abertas)); };
      var alternar = function () { abertas = !abertas; try { localStorage.setItem('ce_esp_abertas', abertas ? '1' : '0'); } catch (e) {} aplicar(); };
      hEsp.addEventListener('click', alternar);
      hEsp.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } });
      aplicar();
    }
    // acompanhar a altura real do cabeçalho
    var header = document.querySelector('header');
    var acertar = function () { var h = header ? header.getBoundingClientRect().height : 0; if (h) { sb.style.top = h + 'px'; } };
    acertar(); window.addEventListener('resize', acertar); setTimeout(acertar, 800); setTimeout(acertar, 2500);
    var menu = $('btn-menu');
    if (menu && !menu.querySelector('.ceb-menu-txt')) {
      var sp = document.createElement('span'); sp.className = 'ceb-menu-txt'; sp.textContent = 'Menu';
      menu.appendChild(sp); menu.title = 'Menu da Consulta Externa';
    }
  }
  function fecharMenu() { var sb = $('sidebar'), o = $('sb-overlay'); if (sb) sb.classList.remove('open'); if (o) o.classList.remove('on'); }

  /* ================= Início ================= */
  var painel = null, filtro = 'todas', procura = '', ultimo = null, aRender = false;
  function montarPainel() {
    var vd = $('view-dashboard'); if (!vd || painel) return;
    Array.prototype.forEach.call(vd.children, function (c) { c.classList.add('ceb-legado'); });
    painel = document.createElement('div'); painel.id = 'ceb-painel';
    vd.insertBefore(painel, vd.firstChild);
    painel.addEventListener('click', function (e) {
      var t = e.target.closest('[data-ceb-esp]');
      if (t) { abrirEspecialidade(t.getAttribute('data-ceb-esp')); return; }
      var f = e.target.closest('[data-ceb-flt]');
      if (f) { filtro = f.getAttribute('data-ceb-flt'); desenharLista(); return; }
      if (e.target.closest('[data-ceb-novo]')) abrirMenu();
    });
    painel.addEventListener('input', function (e) {
      if (e.target.id === 'ceb-procura') { procura = e.target.value; desenharLista(); }
    });
  }
  function abrirEspecialidade(esp) {
    var it = document.querySelector('.nav-item[data-especialidade="' + (window.CSS && CSS.escape ? CSS.escape(esp) : esp) + '"]');
    if (it) it.click();
  }

  function calcular(sessoes) {
    var hoje = hojeISO(), mes = hoje.slice(0, 7);
    var porDia = {};
    sessoes.forEach(function (s) { if (s && s.data) (porDia[s.data] = porDia[s.data] || []).push(s); });
    var doDia = function (d) { return porDia[d] || []; };
    var tot = function (arr, c) { return arr.reduce(function (a, s) { return a + n(s[c]); }, 0); };
    var hs = doDia(hoje);
    var r = { hoje: hoje, ag: tot(hs, 'agendados'), re: tot(hs, 'realizadas'), au: tot(hs, 'canceladas') };
    var ontem = new Date(); ontem.setDate(ontem.getDate() - 1);
    r.agOntem = tot(doDia(iso(ontem)), 'agendados');
    // por especialidade (hoje)
    var pe = {};
    hs.forEach(function (s) {
      var e = pe[s.especialidade] = pe[s.especialidade] || { ag: 0, re: 0, au: 0, med: {}, ta: 0 };
      e.ag += n(s.agendados); e.re += n(s.realizadas); e.au += n(s.canceladas);
      nomesMedicos(s).forEach(function (x) { e.med[x.toLowerCase()] = 1; });
      (s.medicos || []).forEach(function (m) { if (m && m.acrescido) e.ta++; });
    });
    r.porEsp = pe;
    var meds = {}; Object.keys(pe).forEach(function (k) { Object.keys(pe[k].med).forEach(function (x) { meds[x] = 1; }); });
    r.nMed = Object.keys(meds).length;
    // 7 dias e sparklines
    r.d7 = [];
    for (var i = 6; i >= 0; i--) {
      var dt = new Date(); dt.setDate(dt.getDate() - i);
      var a = doDia(iso(dt));
      r.d7.push({ rot: DIAS_C[dt.getDay()] + ' ' + p2(dt.getDate()), ag: tot(a, 'agendados'), re: tot(a, 'realizadas'), au: tot(a, 'canceladas') });
    }
    // mês
    var sm = sessoes.filter(function (s) { return s && s.data && s.data.indexOf(mes) === 0; });
    var fx = (window.CE && CE.FAIXAS_ORDEM) || [];
    r.fxM = fx.map(function () { return 0; }); r.fxF = fx.map(function () { return 0; });
    var diag = {}, rot = {}, espMes = {}, ta = {};
    sm.forEach(function (s) {
      fx.forEach(function (f, j) { r.fxM[j] += n((s.faixaMasculino || {})[f]); r.fxF[j] += n((s.faixaFeminino || {})[f]); });
      var dg = s.diagnosticos || {};
      if (window.CE && CE.unificarDiag) { try { dg = CE.unificarDiag(dg); } catch (e) {} }
      Object.keys(dg).forEach(function (k) {
        var c = String(k).trim().toLowerCase(); if (!c) return;
        diag[c] = (diag[c] || 0) + n(dg[k]); rot[c] = rot[c] || k;
      });
      espMes[s.especialidade] = (espMes[s.especialidade] || 0) + totalDoentes(s);
      var todaTarde = s.turno === 'Tarde / Horas Extra';
      (s.medicos || []).forEach(function (m) {
        if (!m || (!m.acrescido && !todaTarde)) return;
        var medicosP = String(m.nome || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        medicosP.concat(m.enfermeiras || []).forEach(function (p) {
          var t = ta[p] = ta[p] || { vezes: {}, horas: 0, med: medicosP.indexOf(p) > -1 };
          var ch = s.data + '|' + s.especialidade;
          if (!t.vezes[ch]) { t.vezes[ch] = 1; t.horas += m.acrescido ? n(m.acrescidoHoras) : 0; }
        });
      });
    });
    r.fx = fx;
    r.diag = Object.keys(diag).map(function (k) { return [rot[k], diag[k]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 7);
    r.espMes = Object.keys(espMes).map(function (k) { return [k, espMes[k]]; }).filter(function (x) { return x[1] > 0; }).sort(function (a, b) { return b[1] - a[1]; });
    r.ta = Object.keys(ta).map(function (k) { return { nome: k, vezes: Object.keys(ta[k].vezes).length, horas: ta[k].horas, med: ta[k].med }; })
      .sort(function (a, b) { return b.vezes - a.vezes || a.nome.localeCompare(b.nome); });
    r.mesTxt = new Date().toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });
    return r;
  }

  function spark(vals) {
    var mx = Math.max.apply(null, vals.concat([1]));
    return '<div class="ceb-spark" aria-hidden="true">' + vals.map(function (v) { return '<i style="height:' + Math.max(8, Math.round(v / mx * 100)) + '%"></i>'; }).join('') + '</div>';
  }

  function desenhar(r) {
    if (!painel) return;
    var d = new Date();
    var nEsp = listaEsp().length, feitas = Object.keys(r.porEsp).length;
    var dif = r.agOntem ? Math.round((r.ag - r.agOntem) / r.agOntem * 100) : null;
    var pRe = r.ag ? r.re / r.ag * 100 : 0, pAu = r.ag ? r.au / r.ag * 100 : 0;
    var media = r.nMed ? (r.re / r.nMed) : 0;
    var h = '';
    h += '<div class="ceb-bc">Consulta Externa › <b>Painel de hoje</b> · ' + DIAS[d.getDay()] + ', ' + d.toLocaleDateString('pt-PT') +
      '<span class="ceb-bc-acts"><button type="button" class="ceb-btn pri" data-ceb-novo>+ Registo diário</button></span></div>';
    // indicadores
    var s6 = r.d7.slice(1);
    h += '<div class="ceb-kstrip">' +
      '<div class="ceb-ks"><span>Agendadas</span><b id="ceb-k-ag">' + r.ag + '</b><em class="' + (dif == null ? '' : dif >= 0 ? 'ceb-up' : 'ceb-dn') + '">' +
        (dif == null ? 'hoje' : (dif >= 0 ? '▲ ' : '▼ ') + Math.abs(dif) + '% vs. ontem') + '</em>' + spark(s6.map(function (x) { return x.ag; })) + '</div>' +
      '<div class="ceb-ks"><span>Realizadas</span><b id="ceb-k-re">' + r.re + '</b><em class="ceb-up">' + (r.ag ? fmtPct(pRe) + ' das agendadas' : 'hoje') + '</em>' + spark(s6.map(function (x) { return x.re; })) + '</div>' +
      '<div class="ceb-ks"><span>Ausentes</span><b id="ceb-k-au">' + r.au + '</b><em class="ceb-dn">' + (r.ag ? fmtPct(pAu) + ' de faltas' : 'hoje') + '</em>' + spark(s6.map(function (x) { return x.au; })) + '</div>' +
      '<div class="ceb-ks"><span>Especialidades</span><b>' + feitas + ' / ' + nEsp + '</b><em class="ceb-wa">' + (nEsp - feitas) + ' por registar</em></div>' +
      '<div class="ceb-ks"><span>Médicos</span><b>' + r.nMed + '</b><em style="color:var(--cb-tx2)">' + (r.nMed ? 'média ' + media.toFixed(1).replace('.', ',') + ' consultas' : 'hoje') + '</em></div>' +
    '</div>';
    // especialidades + produção + 7 dias
    h += '<div class="ceb-lay">';
    h += '<section class="ceb-pn ceb-esp"><div class="ceb-ph"><h3>Especialidades</h3><span>hoje</span></div>' +
      '<input type="search" id="ceb-procura" class="ceb-srch" placeholder="🔍 Procurar especialidade…" value="' + esc(procura) + '" aria-label="Procurar especialidade">' +
      '<div class="ceb-flt" id="ceb-flt"></div><div class="ceb-elist" id="ceb-elist"></div></section>';
    var linhas = Object.keys(r.porEsp).sort(function (a, b) { return r.porEsp[b].re - r.porEsp[a].re; });
    h += '<section class="ceb-pn"><div class="ceb-ph"><h3>Produção de hoje por especialidade</h3><span>agendadas · realizadas · ausentes</span></div>';
    if (!linhas.length) h += '<div class="ceb-vazio">Ainda sem registos hoje. Escolha uma especialidade à esquerda para começar.</div>';
    else {
      h += '<div class="ceb-tbw"><table class="ceb-tb"><thead><tr><th>Especialidade</th><th class="n">Médicos</th><th class="n">Agend.</th><th class="n">Realiz.</th><th class="n">Aus.</th><th>Realização</th><th>Estado</th></tr></thead><tbody>' +
        linhas.map(function (k) {
          var e = r.porEsp[k], p = e.ag ? Math.round(e.re / e.ag * 100) : (e.re ? 100 : 0);
          return '<tr class="cl" data-ceb-esp="' + esc(k) + '" title="Abrir o registo de ' + esc(k) + '"><td><b>' + esc(k) + '</b></td><td class="n">' + (Object.keys(e.med).length || '—') + '</td>' +
            '<td class="n">' + e.ag + '</td><td class="n">' + e.re + '</td><td class="n">' + e.au + '</td>' +
            '<td style="white-space:nowrap"><span class="ceb-mini"><i style="width:' + Math.min(100, p) + '%"></i></span>' + p + '%</td>' +
            '<td><span class="ceb-badge ok">Guardado</span>' + (e.ta ? ' <span class="ceb-badge ta" title="Médico(s) com trabalho acrescido">Acrescido ' + e.ta + '</span>' : '') + '</td></tr>';
        }).join('') +
        '<tr><td><b>Total</b></td><td class="n">' + (r.nMed || '—') + '</td><td class="n"><b>' + r.ag + '</b></td><td class="n"><b>' + r.re + '</b></td><td class="n"><b>' + r.au + '</b></td><td>' + (r.ag ? Math.round(pRe) + '%' : '—') + '</td><td></td></tr>' +
        '</tbody></table></div>';
    }
    h += '</section>';
    var mxAg = Math.max.apply(null, r.d7.map(function (x) { return x.ag; }).concat([1]));
    h += '<section class="ceb-pn ceb-7d"><div class="ceb-ph"><h3>Consultas · últimos 7 dias</h3></div><div class="ceb-pb">' +
      grafico({
        type: 'bar',
        data: { labels: r.d7.map(function (x) { return x.rot; }), datasets: [
          { type: 'bar', label: 'Realizadas', data: r.d7.map(function (x) { return x.re; }), backgroundColor: PBI[0], order: 2 },
          { type: 'line', label: 'Agendadas', data: r.d7.map(function (x) { return x.ag; }), borderColor: c2(), backgroundColor: c2(), pointRadius: 3, tension: .25, order: 1 }
        ] },
        options: { plugins: { legend: { position: 'top', align: 'start' } }, scales: { y: { beginAtZero: true, suggestedMax: mxAg * 1.15 } } }
      }, 230) +
      '</div><div class="ceb-nota">' + (r.diag.length ? 'Diagnóstico mais frequente do mês: <b>' + esc(r.diag[0][0]) + ' (' + r.diag[0][1] + ')</b>' : 'Ainda sem diagnósticos este mês.') + '</div></section>';
    h += '</div>';
    // linha de baixo: faixa × género, género, diagnósticos
    var tM = r.fxM.reduce(function (a, b) { return a + b; }, 0), tF = r.fxF.reduce(function (a, b) { return a + b; }, 0);
    h += '<div class="ceb-g3">';
    h += '<section class="ceb-pn"><div class="ceb-ph"><h3>Doentes por faixa etária e género</h3><span>' + esc(r.mesTxt) + '</span></div><div class="ceb-pb">' +
      (tM + tF ? grafico({
        type: 'bar',
        data: { labels: r.fx.map(function (f) { return String(f).replace(' anos', ''); }), datasets: [
          { label: 'Masculino', data: r.fxM, backgroundColor: PBI[0] }, { label: 'Feminino', data: r.fxF, backgroundColor: c2() }] },
        options: { plugins: { legend: { position: 'top', align: 'start' } }, scales: { y: { beginAtZero: true } } }
      }, 240) : '<div class="ceb-vazio">Ainda sem doentes este mês.</div>') + '</div></section>';
    h += '<section class="ceb-pn"><div class="ceb-ph"><h3>Género</h3><span>' + esc(r.mesTxt) + '</span></div><div class="ceb-pb">' +
      (tM + tF ? grafico({
        type: 'doughnut',
        data: { labels: ['Masculino', 'Feminino'], datasets: [{ data: [tM, tF], backgroundColor: [PBI[0], c2()], zeloManterCores: true, borderWidth: 2 }] },
        options: { cutout: '62%', plugins: { legend: { position: 'right' } } }
      }, 240) + '<div class="ceb-nota" style="text-align:center;padding-bottom:0">Total: <b>' + (tM + tF) + '</b> doentes · M ' + tM + ' · F ' + tF + '</div>'
      : '<div class="ceb-vazio">Ainda sem doentes este mês.</div>') + '</div></section>';
    h += '<section class="ceb-pn"><div class="ceb-ph"><h3>Diagnósticos mais frequentes</h3><span>' + esc(r.mesTxt) + '</span></div><div class="ceb-pb">' +
      (r.diag.length ? grafico({
        type: 'bar',
        data: { labels: r.diag.map(function (x) { return String(x[0]).length > 26 ? String(x[0]).slice(0, 25) + '…' : x[0]; }), datasets: [{ label: 'Casos', data: r.diag.map(function (x) { return x[1]; }), backgroundColor: PBI[0] }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } } }
      }, Math.max(200, r.diag.length * 34 + 40)) : '<div class="ceb-vazio">Ainda sem diagnósticos este mês.</div>') + '</div></section>';
    h += '</div>';
    // produtividade do mês por especialidade + trabalho acrescido
    var topEsp = r.espMes.slice(0, 10);
    h += '<div class="ceb-g2">';
    h += '<section class="ceb-pn"><div class="ceb-ph"><h3>Produtividade do mês por especialidade</h3><span>doentes observados · ' + esc(r.mesTxt) + '</span></div><div class="ceb-pb">' +
      (topEsp.length ? grafico({
        type: 'bar',
        data: { labels: topEsp.map(function (x) { return x[0]; }), datasets: [{ label: 'Doentes', data: topEsp.map(function (x) { return x[1]; }), backgroundColor: PBI[0] }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } } }
      }, Math.max(200, topEsp.length * 30 + 40)) +
      '<div class="ceb-nota" style="padding:8px 0 0">Total do mês: <b>' + r.espMes.reduce(function (a, x) { return a + x[1]; }, 0) + '</b> doentes em ' + r.espMes.length + ' especialidade(s)' + (r.espMes.length > 10 ? ' (10 maiores no gráfico)' : '') + '.</div>'
      : '<div class="ceb-vazio">Ainda sem dados este mês.</div>') + '</div></section>';
    h += '<section class="ceb-pn"><div class="ceb-ph"><h3>Trabalho acrescido</h3><span>quem e quantas vezes · ' + esc(r.mesTxt) + '</span></div><div class="ceb-pb ceb-talist">' +
      (r.ta.length ? r.ta.slice(0, 8).map(function (t) {
        return '<div class="r"><span class="av">' + esc(sigla(t.nome)) + '</span><div><b>' + esc(t.nome) + '</b><small>' + (t.med ? 'Médico' : 'Equipa de apoio') + (t.horas ? ' · ' + t.horas + ' h' : '') + '</small></div><em>' + t.vezes + '×</em></div>';
      }).join('') + (r.ta.length > 8 ? '<div class="ceb-nota" style="padding:8px 0 0">+ ' + (r.ta.length - 8) + ' pessoa(s). Lista completa no Relatório.</div>' : '')
      : '<div class="ceb-vazio">Ninguém marcou trabalho acrescido este mês.</div>') + '</div></section>';
    h += '</div>';
    painel.innerHTML = h;
    desenharLista();
    if (window.ZeloPBI) ZeloPBI.montar(painel);
  }

  function grafico(cfg, altura) {
    if (!window.ZeloPBI) return '<div class="ceb-vazio">Gráfico indisponível.</div>';
    var cor = escuro() ? '#A9B6C8' : '#52627A', grade = escuro() ? 'rgba(255,255,255,.08)' : 'rgba(15,35,64,.08)';
    cfg.options = cfg.options || {};
    cfg.options.plugins = cfg.options.plugins || {};
    if (cfg.options.plugins.legend && cfg.options.plugins.legend.display !== false) cfg.options.plugins.legend.labels = { color: cor, usePointStyle: true, boxWidth: 8 };
    if (cfg.type !== 'doughnut') {
      cfg.options.scales = cfg.options.scales || {};
      ['x', 'y'].forEach(function (a) { var s = cfg.options.scales[a] = cfg.options.scales[a] || {}; s.ticks = Object.assign({ color: cor }, s.ticks || {}); s.grid = Object.assign({ color: grade }, s.grid || {}); });
    }
    return ZeloPBI.marca(cfg, altura);
  }

  function desenharLista() {
    var r = ultimo; if (!r || !painel) return;
    var el = $('ceb-elist'), fl = $('ceb-flt'); if (!el || !fl) return;
    var todas = listaEsp(), feitas = todas.filter(function (e) { return r.porEsp[e]; });
    fl.innerHTML = [['todas', 'Todas ' + todas.length], ['feitas', 'Feitas ' + feitas.length], ['falta', 'Falta ' + (todas.length - feitas.length)]].map(function (x) {
      return '<button type="button" data-ceb-flt="' + x[0] + '" class="' + (filtro === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
    }).join('');
    var q = (procura || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    var lst = todas.filter(function (e) {
      if (filtro === 'feitas' && !r.porEsp[e]) return false;
      if (filtro === 'falta' && r.porEsp[e]) return false;
      return !q || e.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').indexOf(q) > -1;
    });
    el.innerHTML = lst.length ? lst.map(function (e) {
      var x = r.porEsp[e];
      return '<button type="button" class="ceb-er" data-ceb-esp="' + esc(e) + '"><span class="sg">' + esc(sigla(e)) + '</span><span class="nm">' + esc(e) + '</span>' +
        (x ? '<em class="ceb-up">✓ ' + x.re + '</em>' : '<em class="ceb-wa">falta</em>') + '</button>';
    }).join('') : '<div class="ceb-vazio">Nenhuma especialidade.</div>';
  }

  function render() {
    if (!painel || aRender || !window.CE || !CE.Store || !CE.Store.getAllSessoes) return;
    aRender = true;
    CE.Store.getAllSessoes().then(function (ss) {
      aRender = false;
      try { ultimo = calcular(ss || []); desenhar(ultimo); } catch (e) { console.warn('ZELO painel CE:', e); }
    }, function () { aRender = false; });
  }

  /* ================= Registo diário (modelo A) ================= */
  var regLay = null, heroEl = null, diaEl = null, regPend = false, aba = 'medicos', procuraReg = '';
  var IC = {
    plus: '<path d="M12 5v14M5 12h14"/>', chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    pdf: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    chev: '<path d="m9 6 6 6-6 6"/>', sum: '<path d="M18 5H7l6 7-6 7h11"/>'
  };
  function ic(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + '</svg>'; }
  function montarRegisto() {
    var vr = $('view-registo'), cont = $('registo-form-conteudo'); if (!vr || !cont || regLay) return;
    var ident = cont.querySelector('.sec'); if (ident) ident.classList.add('ceb-ident');
    var pager = $('medico-pager'), btnRes = $('btn-ir-resumo'), pags = $('paginas-medicos'), res = $('pagina-resumo');
    if (!pager || !pags || !res) return;
    // faixa azul (data e hora, especialidade, turno e totais do dia)
    heroEl = document.createElement('div'); heroEl.className = 'ceb-hero'; heroEl.setAttribute('aria-live', 'polite');
    cont.insertBefore(heroEl, ident || cont.firstChild);
    heroEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-ceb-esp-trocar]')) { var sel = $('f-especialidade'); if (sel && sel.offsetParent) { sel.focus(); try { sel.showPicker && sel.showPicker(); } catch (x) {} } else { var sb = $('sidebar'); if (sb) { sb.classList.add('open'); var o = $('sb-overlay'); if (o && innerWidth <= 860) o.classList.add('on'); } } }
    });
    regLay = document.createElement('div'); regLay.className = 'ceb-reg-a';
    pager.parentNode.insertBefore(regLay, pager);
    // ações
    var acts = document.createElement('div'); acts.className = 'ceb-acts';
    acts.innerHTML = '<button type="button" class="ceb-btn pri big" id="ceb-add-med">' + ic('plus') + 'Adicionar médico</button>' +
      '<button type="button" class="ceb-btn big" id="ceb-ir-resumo">' + ic('chart') + 'Resumo do dia</button>' +
      '<button type="button" class="ceb-btn big" id="ceb-pdf-dia">' + ic('pdf') + 'PDF do dia</button>';
    regLay.appendChild(acts);
    // cartão «Médicos do dia · Diagnósticos · Proveniência»
    diaEl = document.createElement('section'); diaEl.className = 'ceb-pn ceb-dia'; diaEl.setAttribute('aria-label', 'Médicos do dia');
    diaEl.innerHTML = '<div class="ceb-abas" role="tablist"></div><div class="ceb-srch-w">' + ic('search') + '<input type="search" id="ceb-reg-procura" placeholder="Procurar médico, sala ou diagnóstico…" aria-label="Procurar"></div><div class="ceb-dia-c"></div>';
    regLay.appendChild(diaEl);
    var main = document.createElement('div'); main.className = 'ceb-reg-main';
    regLay.appendChild(main);
    [pager, btnRes, pags, res].forEach(function (x) { if (x) main.appendChild(x); });
    var ir = function (idx) {
      if (window.CE && CE.Registo && CE.Registo.irParaPagina) CE.Registo.irParaPagina(idx);
      var top = main.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    };
    diaEl.addEventListener('click', function (e) {
      var a = e.target.closest('[data-ceb-aba]'); if (a) { aba = a.getAttribute('data-ceb-aba'); desenharReg(); return; }
      var b = e.target.closest('[data-ceb-pag]'); if (b) ir(Number(b.getAttribute('data-ceb-pag')));
    });
    diaEl.addEventListener('keydown', function (e) { var b = e.target.closest('[data-ceb-pag]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ir(Number(b.getAttribute('data-ceb-pag'))); } });
    $('ceb-reg-procura').addEventListener('input', function () { procuraReg = this.value; desenharReg(); });
    $('ceb-add-med').addEventListener('click', function () {
      var b = document.querySelector('.pagina-medico.ativa .btn-medico-seguinte') || document.querySelector('.pagina-medico .btn-medico-seguinte');
      if (b) b.click();
      else if (window.toast) window.toast('Nesta especialidade não há vários médicos por dia.');
    });
    $('ceb-ir-resumo').addEventListener('click', function () { ir(document.querySelectorAll('#paginas-medicos .pagina-medico').length); });
    $('ceb-pdf-dia').addEventListener('click', function () { var b = $('btn-pdf-especialidade-dia'); if (b) b.click(); });
    new MutationObserver(pedirReg).observe(pags, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    new MutationObserver(pedirReg).observe(res, { attributes: true, attributeFilter: ['style'] });
    cont.addEventListener('input', pedirReg);
    cont.addEventListener('change', pedirReg);
    cont.addEventListener('click', function () { setTimeout(pedirReg, 60); });
    var sel = $('f-especialidade'); if (sel) sel.addEventListener('change', pedirReg);
    var tg = $('turno-toggle'); if (tg) new MutationObserver(pedirReg).observe(tg, { attributes: true, attributeFilter: ['data-ativo'] });
    setInterval(relogio, 1000);
    window.addEventListener('scroll', function () { (window.requestAnimationFrame || setTimeout)(marcarSecao); }, { passive: true });
    pedirReg();
  }
  function relogio() {
    var el = heroEl && heroEl.querySelector('.ceb-hr-dt'); if (!el) return;
    var d = new Date(); el.textContent = p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' — ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
  }
  function pedirReg() { if (regPend) return; regPend = true; (window.requestAnimationFrame || setTimeout)(function () { regPend = false; desenharReg(); }); }
  function nomesPag(p) { return Array.prototype.map.call(p.querySelectorAll('.medico-nome-chips .enf-chip'), function (c) { return c.dataset.nome; }).filter(Boolean); }
  function blocoPor(p, re) { return Array.prototype.filter.call(p.querySelectorAll('.lista-enfermeiras'), function (bl) { var h = bl.querySelector('.la-head b'); return h && re.test(h.textContent); })[0]; }
  function dadosPagina(p, i, hd) {
    var nm = nomesPag(p), ag = n((p.querySelector('.m-agendados') || {}).value), reV = (p.querySelector('.m-realizadas') || {}).value, re = n(reV), au = n((p.querySelector('.m-canceladas') || {}).value);
    var eq = blocoPor(p, /Turno/), equipa = eq ? Array.prototype.map.call(eq.querySelectorAll('.enf-chip'), function (c) { return c.dataset.nome || c.textContent.trim(); }).filter(Boolean) : [];
    var hm = 0, mu = 0;
    Array.prototype.forEach.call(p.querySelectorAll('.fam-input'), function (x) { hm += n(x.value); });
    Array.prototype.forEach.call(p.querySelectorAll('.faf-input'), function (x) { mu += n(x.value); });
    var diags = Array.prototype.map.call(p.querySelectorAll('.diag-lista .dgm-card'), function (c) {
      var m = 0, f = 0; c.querySelectorAll('.dgm-in[data-g="M"]').forEach(function (x) { m += n(x.value); }); c.querySelectorAll('.dgm-in[data-g="F"]').forEach(function (x) { f += n(x.value); });
      var t = n((c.querySelector('.dgm-tot') || {}).textContent); return { nome: c.getAttribute('data-diag'), m: m, f: f, t: Math.max(t, m + f) };
    });
    Array.prototype.forEach.call(p.querySelectorAll('.diag-lista .lista-qtd-item'), function (it) {
      var nmE = it.querySelector('.lq-nome'), q = n((it.querySelector('.lq-qtd') || {}).textContent); if (!nmE) return;
      diags.push({ nome: (nmE.firstChild && nmE.firstChild.nodeType === 3 ? nmE.firstChild.nodeValue : nmE.textContent).trim(), m: 0, f: 0, t: q });
    });
    var provs = Array.prototype.map.call(p.querySelectorAll('.prov-lista .lista-qtd-item'), function (it) {
      var nmE = it.querySelector('.lq-nome'); return { nome: nmE ? (nmE.firstChild && nmE.firstChild.nodeType === 3 ? nmE.firstChild.nodeValue : nmE.textContent).trim() : '', q: n((it.querySelector('.lq-qtd') || {}).textContent) };
    }).filter(function (x) { return x.nome; });
    var sd = hm + mu, estado;
    if (!hd && !nm.length) estado = ['pe', 'Falta médico'];
    else if (reV === '' || reV == null) estado = ['nn', 'Em preenchimento'];
    else if (!hd && eq && !equipa.length) estado = ['pe', 'Falta equipa'];
    else if (re && !diags.length) estado = ['pe', 'Falta diagnósticos'];
    else if (re && sd !== re) estado = ['pe', 'Género/idade ' + sd + '/' + re];
    else if (!hd && re && provs.reduce(function (a, x) { return a + x.q; }, 0) !== re) estado = ['pe', 'Proveniência ' + provs.reduce(function (a, x) { return a + x.q; }, 0) + '/' + re];
    else estado = ['ok', 'Completo'];
    var sala = (p.querySelector('.m-sala') || {}).value;
    var ta = p.querySelector('.m-acrescido'); ta = !!(ta && ta.checked);
    return { i: i, on: p.classList.contains('ativa'), nome: nm.length ? nm.join(', ') : (hd ? 'Hospital de Dia' : 'Médico ' + (i + 1) + ' (sem nome)'), av: nm.length ? sigla(nm[0]) : String(i + 1),
      sala: sala, equipa: equipa, ag: ag, re: re, au: au, hm: hm, mu: mu, diags: diags, provs: provs, estado: estado, ta: ta };
  }
  function semAc(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function desenharReg() {
    if (!diaEl) return;
    var pags = Array.prototype.slice.call(document.querySelectorAll('#paginas-medicos .pagina-medico'));
    var resumoOn = $('pagina-resumo') && $('pagina-resumo').style.display !== 'none';
    var esp = ($('f-especialidade') || {}).value || '', hd = esp === 'Hospital de Dia';
    var L = pags.map(function (p, i) { return dadosPagina(p, i, hd); });
    var T = L.reduce(function (a, x) { a.ag += x.ag; a.re += x.re; a.au += x.au; a.hm += x.hm; a.mu += x.mu; return a; }, { ag: 0, re: 0, au: 0, hm: 0, mu: 0 });
    // diagnósticos e proveniência do dia (todos os médicos)
    var D = {}, P = {};
    L.forEach(function (x) {
      x.diags.forEach(function (d) { var k = semAc(d.nome); var o = D[k] = D[k] || { nome: d.nome, m: 0, f: 0, t: 0, med: {} }; o.m += d.m; o.f += d.f; o.t += d.t; o.med[x.nome] = 1; });
      x.provs.forEach(function (d) { var k = semAc(d.nome); var o = P[k] = P[k] || { nome: d.nome, q: 0, med: {} }; o.q += d.q; o.med[x.nome] = 1; });
    });
    var Dl = Object.keys(D).map(function (k) { return D[k]; }).sort(function (a, b) { return b.t - a.t || a.nome.localeCompare(b.nome, 'pt'); });
    var Pl = Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.q - a.q || a.nome.localeCompare(b.nome, 'pt'); });
    // faixa azul
    if (heroEl) {
      var turnoT = ($('turno-toggle') || {}).getAttribute && $('turno-toggle').getAttribute('data-ativo') === '1' ? 'Tarde · horas acrescidas' : 'Manhã · normal';
      var dReg = ($('f-data') || {}).value, dTxt = dReg ? dReg.split('-').reverse().join('/') : '—';
      var k = function (v, t, c) { return '<div><b' + (c ? ' style="color:' + c + '"' : '') + '>' + v + '</b><em>' + t + '</em></div>'; };
      var h = '<div class="ceb-hr-l"><small>Data e hora atual</small><div class="ceb-hr-dt"></div>' +
        '<div class="ceb-hr-in"><span>Especialidade</span><button type="button" class="ceb-hr-ch" data-ceb-esp-trocar>' + esc(esp || 'Escolher') + ' ' + ic('chev') + '</button>' +
        '<span>Turno</span><span class="ceb-hr-ch fixo">' + turnoT + '</span><span>Registo de</span><span class="ceb-hr-ch fixo">' + dTxt + '</span></div></div>' +
        '<div class="ceb-hr-k">' + k(hd ? '—' : L.length, 'Médicos') + k(T.ag, 'Agendadas') + k(T.re, 'Realizadas') + k(T.au, 'Ausentes', '#FCD34D') + k(T.hm, 'Homens', '#93C5FD') + k(T.mu, 'Mulheres', '#F9A8D4') + '</div>';
      if (heroEl.__h !== h) { heroEl.innerHTML = h; heroEl.__h = h; relogio(); }
    }
    var add = $('ceb-add-med'); if (add) add.style.display = hd ? 'none' : '';
    // separadores
    var abas = [['medicos', hd ? 'Registo do dia' : 'Médicos do dia', L.length], ['diag', 'Diagnósticos', Dl.length], ['prov', 'Proveniência', Pl.length]];
    var ab = diaEl.querySelector('.ceb-abas'), hA = abas.map(function (a) { return '<button type="button" role="tab" aria-selected="' + (aba === a[0]) + '" class="' + (aba === a[0] ? 'on' : '') + '" data-ceb-aba="' + a[0] + '">' + a[1] + ' <i>' + a[2] + '</i></button>'; }).join('');
    if (ab.__h !== hA) { ab.innerHTML = hA; ab.__h = hA; }
    var q = semAc(procuraReg.trim()), c = diaEl.querySelector('.ceb-dia-c'), h2 = '';
    if (aba === 'medicos') {
      var Lf = L.filter(function (x) { return !q || semAc(x.nome + ' ' + (x.sala || '') + ' ' + x.equipa.join(' ') + ' ' + x.diags.map(function (d) { return d.nome; }).join(' ')).indexOf(q) > -1; });
      h2 = '<div class="ceb-tr h"><span></span><span>Médico</span><span class="n">Agendadas</span><span class="n">Realizadas</span><span class="n">Ausentes</span><span>Estado</span><span></span></div>' +
        (Lf.length ? Lf.map(function (x) {
          return '<div class="ceb-tr' + (x.on ? ' sel' : '') + '" role="button" tabindex="0" data-ceb-pag="' + x.i + '"><span class="av">' + esc(x.av) + '</span>' +
            '<span class="nm"><b>' + esc(x.nome) + (x.ta ? '<span class="ta" title="Trabalho acrescido">TA</span>' : '') + '</b><small>' + esc([x.sala ? 'Sala ' + x.sala : '', x.equipa.length ? 'Enf. ' + x.equipa.join(', ') : ''].filter(Boolean).join(' · ') || '—') + '</small></span>' +
            '<span class="n" data-r="Agend.">' + x.ag + '</span><span class="n" data-r="Realiz.">' + x.re + '</span><span class="n" data-r="Aus.">' + x.au + '</span>' +
            '<span><span class="ceb-badge ' + x.estado[0] + '">' + esc(x.estado[1]) + '</span></span><span class="ch">' + ic('chev') + '</span></div>';
        }).join('') : '<div class="ceb-vazio">Nenhum médico corresponde à procura.</div>') +
        '<div class="ceb-tr rs' + (resumoOn ? ' sel' : '') + '" role="button" tabindex="0" data-ceb-pag="' + pags.length + '"><span class="av">' + ic('sum') + '</span><span class="nm"><b>Resumo do dia</b><small>Totais de todos os médicos e guardar a especialidade</small></span>' +
        '<span class="n" data-r="Agend.">' + T.ag + '</span><span class="n" data-r="Realiz.">' + T.re + '</span><span class="n" data-r="Aus.">' + T.au + '</span><span></span><span class="ch">' + ic('chev') + '</span></div>';
    } else if (aba === 'diag') {
      var Df = Dl.filter(function (d) { return !q || semAc(d.nome).indexOf(q) > -1; }), tD = Dl.reduce(function (a, d) { return a + d.t; }, 0);
      h2 = Df.length ? '<div class="ceb-tr dg h"><span>N.º</span><span>Diagnóstico</span><span class="n">M</span><span class="n">F</span><span class="n">Total</span><span>Médico(s)</span></div>' +
        Df.map(function (d, i) { return '<div class="ceb-tr dg"><span class="nº">' + (i + 1) + '</span><span class="nm"><b>' + esc(d.nome) + '</b></span><span class="n m" data-r="M">' + d.m + '</span><span class="n f" data-r="F">' + d.f + '</span><span class="n" data-r="Total"><b>' + d.t + '</b></span><span class="md">' + esc(Object.keys(d.med).join(', ')) + '</span></div>'; }).join('') +
        '<div class="ceb-tr dg tot"><span></span><span class="nm"><b>Total</b></span><span class="n m">' + Dl.reduce(function (a, d) { return a + d.m; }, 0) + '</span><span class="n f">' + Dl.reduce(function (a, d) { return a + d.f; }, 0) + '</span><span class="n"><b>' + tD + '</b></span><span></span></div>'
        : '<div class="ceb-vazio">' + (Dl.length ? 'Nenhum diagnóstico corresponde à procura.' : 'Ainda sem diagnósticos neste dia. Preencha-os na ficha de cada médico.') + '</div>';
    } else {
      var Pf = Pl.filter(function (d) { return !q || semAc(d.nome).indexOf(q) > -1; }), tP = Pl.reduce(function (a, d) { return a + d.q; }, 0);
      h2 = Pf.length ? '<div class="ceb-tr pv h"><span>N.º</span><span>Proveniência</span><span class="n">Doentes</span><span>Médico(s)</span></div>' +
        Pf.map(function (d, i) { return '<div class="ceb-tr pv"><span class="nº">' + (i + 1) + '</span><span class="nm"><b>' + esc(d.nome) + '</b></span><span class="n" data-r="Doentes"><b>' + d.q + '</b></span><span class="md">' + esc(Object.keys(d.med).join(', ')) + '</span></div>'; }).join('') +
        '<div class="ceb-tr pv tot"><span></span><span class="nm"><b>Total</b></span><span class="n"><b>' + tP + '</b></span><span></span></div>'
        : '<div class="ceb-vazio">' + (Pl.length ? 'Nenhuma proveniência corresponde à procura.' : 'Ainda sem proveniência neste dia.') + '</div>';
    }
    if (c.__h !== h2) { c.innerHTML = h2; c.__h = h2; }
    var ativa = document.querySelector('#paginas-medicos .pagina-medico.ativa');
    if (ativa) separadores(ativa); else if (subLista) { subLista.innerHTML = ''; subLista.__h = ''; }
  }
  function irSecao(k) {
    var p = document.querySelector('#paginas-medicos .pagina-medico.ativa'); if (!p) return;
    var alvo = k === '0' ? p : p.querySelectorAll('.lista-enfermeiras')[Number(k) - 1];
    if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // Realça no menu a parte da ficha que está à vista.
  function marcarSecao() {
    if (!subLista || !subLista.children.length) return;
    var p = document.querySelector('#paginas-medicos .pagina-medico.ativa'); if (!p) return;
    var lim = 140, atual = '0';
    Array.prototype.forEach.call(p.querySelectorAll('.lista-enfermeiras'), function (bl, i) { if (bl.getBoundingClientRect().top < lim) atual = String(i + 1); });
    Array.prototype.forEach.call(subLista.querySelectorAll('[data-ceb-sec]'), function (b) { b.classList.toggle('on', b.getAttribute('data-ceb-sec') === atual); });
  }

  // Atalhos para as secções da ficha do médico (rolam até à secção; nada fica escondido).
  function separadores(p) {
    var bar = p.querySelector(':scope > .ceb-stabs');
    if (!bar) {
      bar = document.createElement('nav'); bar.className = 'ceb-stabs'; bar.setAttribute('aria-label', 'Secções da ficha');
      p.insertBefore(bar, p.firstChild);
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-ceb-sec]'); if (!b) return;
        var alvo = b.getAttribute('data-ceb-sec') === '0' ? p : p.querySelectorAll('.lista-enfermeiras')[Number(b.getAttribute('data-ceb-sec')) - 1];
        if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    var ag = n((p.querySelector('.m-agendados') || {}).value), re = n((p.querySelector('.m-realizadas') || {}).value);
    var secs = [{ k: '0', t: 'Consultas', b: (p.querySelector('.m-realizadas') || {}).value === '' ? ['pe', 'falta'] : ['ok', re + (ag ? '/' + ag : '')] }];
    Array.prototype.forEach.call(p.querySelectorAll('.lista-enfermeiras'), function (bl, i) {
      var hd = bl.querySelector('.la-head b'); if (!hd) return;
      var t = hd.textContent.replace(/\*|—.*$/g, '').trim(), badge = null;
      if (/^Médico/.test(t)) { t = 'Médico'; var c = bl.querySelectorAll('.enf-chip').length; badge = c ? ['ok', c] : ['pe', 'falta']; }
      else if (/Turno/.test(t)) { t = 'Equipa'; var c2 = bl.querySelectorAll('.enf-chip').length; badge = c2 ? ['ok', c2] : ['pe', 'falta']; }
      else if (/Faixa/.test(t)) {
        t = 'Faixa etária'; var sm = 0;
        Array.prototype.forEach.call(bl.querySelectorAll('.fam-input,.faf-input'), function (x) { sm += n(x.value); });
        badge = sm ? [sm === re ? 'ok' : 'pe', sm + (re ? '/' + re : '')] : ['pe', 'falta'];
      }
      else if (/Proveni/.test(t)) { var c3 = bl.querySelectorAll('.prov-lista .lista-qtd-item').length; badge = c3 ? ['ok', c3] : null; }
      else if (/Diagn/.test(t)) {
        var c4 = bl.querySelectorAll('.diag-lista .lista-qtd-item, .diag-lista .dgm-card').length, sd = 0;
        Array.prototype.forEach.call(p.querySelectorAll('.fam-input,.faf-input'), function (x) { sd += n(x.value); });
        badge = c4 ? [sd === re ? 'ok' : 'pe', sd + (re ? '/' + re : '')] : (re ? ['pe', 'falta'] : null);
      }
      secs.push({ k: String(i + 1), t: t, b: badge });
    });
    var html = secs.map(function (s) { return '<button type="button" data-ceb-sec="' + s.k + '">' + esc(s.t) + (s.b ? ' <i class="' + s.b[0] + '">' + esc(s.b[1]) + '</i>' : '') + '</button>'; }).join('');
    if (bar.__h !== html) { bar.innerHTML = html; bar.__h = html; }
    if (subLista) {
      var hs = secs.map(function (s, i) { return '<button type="button" class="ceb-si" data-ceb-sec="' + s.k + '"><span>' + (i + 1) + ' · ' + esc(s.t) + '</span>' + (s.b ? '<i class="' + s.b[0] + '">' + esc(s.b[1]) + '</i>' : '') + '</button>'; }).join('');
      if (subLista.__h !== hs) { subLista.__h = hs; subLista.innerHTML = hs; marcarSecao(); }
    }
  }

  /* ================= arranque ================= */
  function ligar() {
    if (!window.CE || !CE.Dashboard || !$('view-dashboard')) return setTimeout(ligar, 120);
    document.body.classList.add('ceb');
    // Rodapé comum: as margens negativas acompanham o espaço interior atual (ao rodar/redimensionar).
    var acertarRodape = function () {
      var f = document.querySelector('.main-content > .zr-rodape'); if (!f) return;
      var cp = getComputedStyle(f.parentNode);
      f.style.setProperty('margin-left', -(parseFloat(cp.paddingLeft) || 0) + 'px', 'important');
      f.style.setProperty('margin-right', -(parseFloat(cp.paddingRight) || 0) + 'px', 'important');
    };
    window.addEventListener('resize', function () { (window.requestAnimationFrame || setTimeout)(acertarRodape); });
    setTimeout(acertarRodape, 400);
    montarLateral(); montarPainel(); montarRegisto();
    var orig = CE.Dashboard.refresh;
    if (typeof orig === 'function' && !orig.__ceb) {
      CE.Dashboard.refresh = function () {
        var r = orig.apply(this, arguments);
        Promise.resolve(r).then(render, render);
        return r;
      };
      CE.Dashboard.refresh.__ceb = true;
    }
    document.querySelectorAll('.view').forEach(function (v) {
      new MutationObserver(function () { sincronizarTabs(); document.body.classList.toggle('ceb-em-registo', viewAtual() === 'registo'); if (v.id === 'view-dashboard' && v.classList.contains('on')) render(); }).observe(v, { attributes: true, attributeFilter: ['class'] });
    });
    window.addEventListener('zelo-gate-ready', sincronizarTabs);
    new MutationObserver(function () { if (viewAtual() === 'dashboard') { painel && painel.querySelectorAll('[data-zelo-pbi]').forEach(function (x) { x.remove(); }); render(); } })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-zelo-theme'] });
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
})();
