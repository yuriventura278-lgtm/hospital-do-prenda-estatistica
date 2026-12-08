// ── ZELO — Consulta Externa · design «Painel Profissional» (modelo B) ──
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
    var p = String(nome || '').split(' ').filter(function (x) { return x && x.length > 2; });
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

  /* ================= Registo diário ================= */
  var regLay = null, medsEl = null, railEl = null, regPend = false;
  function montarRegisto() {
    var vr = $('view-registo'), cont = $('registo-form-conteudo'); if (!vr || !cont || regLay) return;
    var ident = cont.querySelector('.sec'); if (ident) ident.classList.add('ceb-ident');
    var pager = $('medico-pager'), btnRes = $('btn-ir-resumo'), pags = $('paginas-medicos'), res = $('pagina-resumo');
    if (!pager || !pags || !res) return;
    regLay = document.createElement('div'); regLay.className = 'ceb-reg-lay';
    var aside = document.createElement('aside'); aside.className = 'ceb-pn ceb-meds'; aside.setAttribute('aria-label', 'Médicos do dia');
    aside.innerHTML = '<div class="ceb-ph"><h3>Médicos do dia</h3><span id="ceb-meds-n"></span></div><div id="ceb-meds-l"></div>' +
      '<div class="ceb-meds-add"><button type="button" class="ceb-btn pri" id="ceb-add-med">+ Adicionar médico</button></div>' +
      '<div class="ceb-meds-tot" id="ceb-meds-tot"></div>';
    var main = document.createElement('div'); main.className = 'ceb-reg-main';
    railEl = document.createElement('div'); railEl.className = 'ceb-rail'; railEl.setAttribute('aria-label', 'Médicos do dia');
    pager.parentNode.insertBefore(regLay, pager);
    regLay.appendChild(aside); regLay.appendChild(main);
    main.appendChild(railEl);
    [pager, btnRes, pags, res].forEach(function (x) { if (x) main.appendChild(x); });
    medsEl = aside;
    var ir = function (e) {
      var b = e.target.closest('[data-ceb-pag]'); if (!b) return;
      if (window.CE && CE.Registo && CE.Registo.irParaPagina) CE.Registo.irParaPagina(Number(b.getAttribute('data-ceb-pag')));
      var top = regLay.getBoundingClientRect().top + window.scrollY - 70;
      if (window.scrollY > top) window.scrollTo({ top: top, behavior: 'smooth' });
    };
    aside.addEventListener('click', ir); railEl.addEventListener('click', ir);
    $('ceb-add-med').addEventListener('click', function () {
      var b = document.querySelector('.pagina-medico.ativa .btn-medico-seguinte') || document.querySelector('.pagina-medico .btn-medico-seguinte');
      if (b) b.click();
      else if (window.toast) window.toast('Nesta especialidade não há vários médicos por dia.');
    });
    new MutationObserver(pedirReg).observe(pags, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    new MutationObserver(pedirReg).observe(res, { attributes: true, attributeFilter: ['style'] });
    cont.addEventListener('input', pedirReg);
    cont.addEventListener('click', function () { setTimeout(pedirReg, 60); });
    pedirReg();
  }
  function pedirReg() { if (regPend) return; regPend = true; (window.requestAnimationFrame || setTimeout)(function () { regPend = false; desenharReg(); }); }
  function nomesPag(p) { return Array.prototype.map.call(p.querySelectorAll('.medico-nome-chips .enf-chip'), function (c) { return c.dataset.nome; }).filter(Boolean); }
  function desenharReg() {
    if (!medsEl) return;
    var pags = Array.prototype.slice.call(document.querySelectorAll('#paginas-medicos .pagina-medico'));
    var resumoOn = $('pagina-resumo') && $('pagina-resumo').style.display !== 'none';
    var tAg = 0, tRe = 0, tAu = 0, hd = ($('f-especialidade') || {}).value === 'Hospital de Dia';
    var itens = pags.map(function (p, i) {
      var nm = nomesPag(p), ag = n((p.querySelector('.m-agendados') || {}).value), re = n((p.querySelector('.m-realizadas') || {}).value), au = n((p.querySelector('.m-canceladas') || {}).value);
      tAg += ag; tRe += re; tAu += au;
      var ta = p.querySelector('.m-acrescido'); ta = ta && ta.checked;
      var nome = nm.length ? nm.join(', ') : (hd ? 'Hospital de Dia' : 'Médico ' + (i + 1) + ' (sem nome)');
      var sala = (p.querySelector('.m-sala') || {}).value;
      var pct = ag ? Math.round(re / ag * 100) : null;
      return { i: i, on: p.classList.contains('ativa'), nome: nome, av: nm.length ? sigla(nm[0]) : String(i + 1), ta: ta,
        sub: (sala ? 'Sala ' + sala + ' · ' : '') + re + (hd ? ' consultas' : '/' + ag + ' consultas'), pct: pct };
    });
    $('ceb-meds-l').innerHTML = itens.map(function (x) {
      return '<button type="button" class="ceb-mr' + (x.on ? ' on' : '') + '" data-ceb-pag="' + x.i + '"><span class="a">' + esc(x.av) + '</span>' +
        '<span class="t"><b>' + esc(x.nome) + (x.ta ? '<span class="ta" title="Trabalho acrescido">TA</span>' : '') + '</b><small>' + esc(x.sub) + '</small></span>' +
        (x.pct != null ? '<em class="' + (x.pct >= 80 ? 'ceb-up' : 'ceb-wa') + '">' + x.pct + '%</em>' : '') + '</button>';
    }).join('') +
      '<button type="button" class="ceb-mr' + (resumoOn ? ' on' : '') + '" data-ceb-pag="' + pags.length + '"><span class="a">Σ</span><span class="t"><b>Resumo do dia</b><small>Totais e guardar especialidade</small></span></button>';
    $('ceb-meds-n').textContent = pags.length + (pags.length === 1 ? ' médico' : ' médicos');
    $('ceb-meds-tot').innerHTML = '<div><b>' + tAg + '</b><span>Agend.</span></div><div><b>' + tRe + '</b><span>Realiz.</span></div><div><b>' + tAu + '</b><span>Ausentes</span></div>';
    $('ceb-add-med').parentNode.style.display = hd ? 'none' : '';
    railEl.innerHTML = itens.map(function (x) {
      return '<button type="button" class="' + (x.on ? 'on' : '') + '" data-ceb-pag="' + x.i + '">' + esc(x.nome.length > 22 ? x.nome.slice(0, 21) + '…' : x.nome) + (x.ta ? ' · TA' : '') + '</button>';
    }).join('') + '<button type="button" class="' + (resumoOn ? 'on' : '') + '" data-ceb-pag="' + pags.length + '">Σ Resumo</button>';
    var ativa = document.querySelector('#paginas-medicos .pagina-medico.ativa');
    if (ativa) separadores(ativa);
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
    montarTabs(); montarPainel(); montarRegisto();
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
      new MutationObserver(function () { sincronizarTabs(); if (v.id === 'view-dashboard' && v.classList.contains('on')) render(); }).observe(v, { attributes: true, attributeFilter: ['class'] });
    });
    window.addEventListener('zelo-gate-ready', sincronizarTabs);
    new MutationObserver(function () { if (viewAtual() === 'dashboard') { painel && painel.querySelectorAll('[data-zelo-pbi]').forEach(function (x) { x.remove(); }); render(); } })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-zelo-theme'] });
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
})();
