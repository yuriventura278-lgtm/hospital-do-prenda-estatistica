// ── ZELO — Secretaria Geral: painel do mês no Início (gráficos Power BI) ──
// Fica no Início (Direcção Geral), por baixo da faixa azul e por cima do registo.
// É sempre do mês escolhido (por omissão o actual), com comparação com o mesmo
// período do mês anterior. SÓ LÊ os documentos (getDocs) — não grava, não muda
// e não esconde nenhum registo. Volta a desenhar-se quando os dados mudam
// (registo, despacho, entrada, sincronização) e quando o tema muda.
(function () {
  'use strict';
  if (window.__zeloSecPainel) return;
  window.__zeloSecPainel = true;

  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var PBI = ['#118DFF', '#12239E', '#E66C37', '#6B007B', '#E044A7', '#744EC2', '#D9B300', '#D64550', '#197278', '#1AAB40'];
  var mesSel = null, raiz = null, timer = null, ultimaAssin = '';

  function p2(x) { return String(x).padStart(2, '0'); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function mesAtual() { return mesSel || hojeISO().slice(0, 7); }
  function mesMais(m, k) { var a = +m.slice(0, 4), b = +m.slice(5, 7) - 1 + k; a += Math.floor(b / 12); b = ((b % 12) + 12) % 12; return a + '-' + p2(b + 1); }
  function mesNome(m) { return MESES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4); }
  function diasNoMes(m) { return new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function escuro() { var r = document.documentElement; return r.classList.contains('dark') || r.getAttribute('data-zelo-theme') === 'dark'; }
  function c2() { return escuro() ? '#8FA2FF' : PBI[1]; }
  function dec(v) { return (Math.round(v * 10) / 10).toString().replace('.', ','); }
  function pct(v) { return dec(v) + '%'; }
  function docs() { try { return (window.getDocs && window.getDocs()) || []; } catch (e) { return []; } }
  function semAcentos(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  // Textos guardados sem acentos (valores antigos) mostrados com acentos — o dado não muda.
  var ACENTOS = [[/\bOficio\b/g, 'Ofício'], [/\bServico\b/g, 'Serviço'], [/\bCobranca\b/g, 'Cobrança'], [/\bSolicitacao\b/g, 'Solicitação'], [/\bEstagio\b/g, 'Estágio'],
    [/\bVoluntario\b/g, 'Voluntário'], [/\bSubsidio\b/g, 'Subsídio'], [/\bFerias\b/g, 'Férias'], [/\bDeclaracao\b/g, 'Declaração'], [/\bAmamentacao\b/g, 'Amamentação'],
    [/\bDireccao\b/g, 'Direcção'], [/\bArea\b/g, 'Área'], [/\bClinica\b/g, 'Clínica'], [/\bCientifica\b/g, 'Científica'], [/\bPedagogica\b/g, 'Pedagógica']];
  function bonito(t) { var s = String(t || ''); ACENTOS.forEach(function (r) { s = s.replace(r[0], r[1]); }); return s; }
  function curto(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function dias(a, b) { var x = new Date(a + 'T12:00:00').getTime(), y = new Date(b + 'T12:00:00').getTime(); return isNaN(x) || isNaN(y) ? null : Math.round((y - x) / 864e5); }

  function tipoDe(d) { var t = d.tipoDoc || 'Sem tipo'; return t === 'Outro' && d.tipoDocExtra ? d.tipoDocExtra : t; }
  function assuntoDe(d) { var a = d.assunto || 'Sem assunto'; return a === 'Outro' && d.assuntoExtra ? d.assuntoExtra : a; }
  function destinoDe(d) {
    var x = d.despacho || {}; var a = x.area || '';
    if (a === 'Pessoa Singular') return 'Pessoa singular';
    if (a === 'Outra Area') return x.outraArea || 'Outro destino';
    return a || 'Sem destino';
  }
  function contar(arr, fn) {
    var m = {}, rot = {};
    arr.forEach(function (d) { var v = String(fn(d) || '').trim(); if (!v) return; var k = semAcentos(v).toLowerCase(); m[k] = (m[k] || 0) + 1; rot[k] = rot[k] || v; });
    return Object.keys(m).map(function (k) { return [bonito(rot[k]), m[k]]; }).sort(function (a, b) { return b[1] - a[1] || String(a[0]).localeCompare(String(b[0])); });
  }

  function calcular() {
    var todos = docs(), hoje = hojeISO(), mes = mesAtual(), mAnt = mesMais(mes, -1);
    var r = { mes: mes, mesTxt: mesNome(mes), mesAtual: mes === hoje.slice(0, 7) };
    var limDia = r.mesAtual ? +hoje.slice(8, 10) : 31;
    r.comp = r.mesAtual ? 'dias 1–' + limDia + ' de ' + mesNome(mAnt) : mesNome(mAnt);
    var dm = todos.filter(function (d) { return d && typeof d.data === 'string' && d.data.indexOf(mes) === 0; });
    var da = todos.filter(function (d) { return d && typeof d.data === 'string' && d.data.indexOf(mAnt) === 0 && +d.data.slice(8, 10) <= limDia; });
    function ind(l) {
      var desp = l.filter(function (d) { return d.despacho; }), rec = l.filter(function (d) { return d.recepcao; });
      var tempos = desp.filter(function (d) { return !d.despacho.direto; }).map(function (d) { return dias(d.data, d.despacho.data); }).filter(function (v) { return v != null && v >= 0; });
      return {
        tot: l.length, desp: desp.length, pend: l.length - desp.length, rec: rec.length,
        urg: l.filter(function (d) { return d.urgente; }).length,
        venc: l.filter(function (d) { return d.prazo && !d.despacho && d.prazo < hoje; }).length,
        tempo: tempos.length ? tempos.reduce(function (a, b) { return a + b; }, 0) / tempos.length : null,
        inst: contar(l, function (d) { return d.instituicao; }).length
      };
    }
    r.M = ind(dm); r.A = ind(da);
    var nd = diasNoMes(mes), ult = r.mesAtual ? limDia : nd;
    r.dias = [];
    for (var i = 1; i <= nd; i++) {
      var k = mes + '-' + p2(i), l = dm.filter(function (d) { return d.data === k; });
      r.dias.push({ d: i, desp: l.filter(function (d) { return d.despacho; }).length, pend: l.filter(function (d) { return !d.despacho; }).length, fut: i > ult });
    }
    r.tipos = contar(dm, tipoDe);
    r.assuntos = contar(dm, assuntoDe);
    r.destinos = contar(dm.filter(function (d) { return d.despacho; }), destinoDe);
    r.inst = contar(dm, function (d) { return d.instituicao; });
    r.estado = [['Por despachar', r.M.pend], ['Sem entrada na área', r.M.desp - dm.filter(function (d) { return d.despacho && d.recepcao; }).length], ['Com entrada na área', dm.filter(function (d) { return d.despacho && d.recepcao; }).length]];
    return r;
  }

  function grafico(cfg, altura) {
    if (!window.ZeloPBI) return '<div class="sgp-vazio">Gráfico indisponível.</div>';
    var cor = escuro() ? '#A9B6C8' : '#52627A', grade = escuro() ? 'rgba(255,255,255,.08)' : 'rgba(15,35,64,.08)';
    cfg.options = cfg.options || {}; cfg.options.plugins = cfg.options.plugins || {};
    if (cfg.options.plugins.legend && cfg.options.plugins.legend.display !== false) cfg.options.plugins.legend.labels = { color: cor, usePointStyle: true, boxWidth: 8 };
    if (cfg.type !== 'doughnut') {
      cfg.options.scales = cfg.options.scales || {};
      ['x', 'y'].forEach(function (a) { var s = cfg.options.scales[a] = cfg.options.scales[a] || {}; s.ticks = Object.assign({ color: cor }, s.ticks || {}); s.grid = Object.assign({ color: grade }, s.grid || {}); });
    }
    return ZeloPBI.marca(cfg, altura);
  }
  function barrasH(lista, rotulo, cor, max, nc) {
    var l = lista.slice(0, max || 10);
    return grafico({
      type: 'bar',
      data: { labels: l.map(function (x) { return curto(x[0], nc || 34); }), datasets: [{ label: rotulo, data: l.map(function (x) { return x[1]; }), backgroundColor: cor || PBI[0] }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { title: function (it) { return it.length ? l[it[0].dataIndex][0] : ''; } } } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } }
    }, Math.max(200, l.length * 30 + 40));
  }
  function anel(lista, max) {
    var l = lista.slice(0, max || 8);
    return grafico({
      type: 'doughnut',
      data: { labels: l.map(function (x) { return curto(x[0], 30); }), datasets: [{ data: l.map(function (x) { return x[1]; }), backgroundColor: PBI.slice(0, l.length), zeloManterCores: true, borderWidth: 2 }] },
      options: { cutout: '60%', plugins: { legend: { position: 'right' } } }
    }, 240);
  }
  function painel(tit, sub, corpo, nota) {
    return '<section class="sgp-pn"><div class="sgp-ph"><h3>' + tit + '</h3><span>' + sub + '</span></div><div class="sgp-pb">' + corpo + '</div>' + (nota ? '<div class="sgp-nota">' + nota + '</div>' : '') + '</section>';
  }

  function desenhar() {
    if (!raiz) return;
    var r = calcular(), M = r.M, A = r.A, vs = r.mesAtual ? 'mesmo período' : 'mês anterior';
    var vazio = '<div class="sgp-vazio">Sem documentos registados em ' + esc(r.mesTxt) + '.</div>';
    var kv = function (a, b, inv) {
      if (!b) return '<em class="sgp-cz">' + (a ? 'sem dados no ' + vs : '—') + '</em>';
      var v = (a - b) / b * 100, bom = inv ? v <= 0 : v >= 0;
      return '<em class="' + (bom ? 'sgp-up' : 'sgp-dn') + '">' + (v >= 0 ? '▲ ' : '▼ ') + pct(Math.abs(v)) + ' vs. ' + vs + '</em>';
    };
    var tD = M.tot ? M.desp / M.tot * 100 : 0, tR = M.desp ? M.rec / M.desp * 100 : 0;
    var seta = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>', setaD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
    var h = '<div class="sgp-bar"><div><h2>Painel do mês</h2><span>' + esc(r.mesTxt) + (r.mesAtual ? ' · até hoje' : '') + ' · comparação com ' + esc(r.comp) + '</span></div>' +
      '<div class="sgp-nav"><button type="button" class="sgp-btn" data-sgp-mes="-1" aria-label="Mês anterior">' + seta + '</button>' +
      '<input type="month" id="sgp-mes" value="' + r.mes + '" max="' + hojeISO().slice(0, 7) + '" aria-label="Escolher o mês">' +
      '<button type="button" class="sgp-btn" data-sgp-mes="1" aria-label="Mês seguinte"' + (r.mesAtual ? ' disabled' : '') + '>' + setaD + '</button></div></div>';
    h += '<div class="sgp-ks">' +
      '<div class="sgp-k"><span>Documentos recebidos</span><b>' + M.tot + '</b>' + kv(M.tot, A.tot) + '</div>' +
      '<div class="sgp-k"><span>Despachados</span><b>' + M.desp + '</b><em class="sgp-cz">' + (M.tot ? pct(tD) + ' dos recebidos' : '—') + '</em></div>' +
      '<div class="sgp-k"><span>Por despachar</span><b>' + M.pend + '</b><em class="' + (M.pend ? 'sgp-wa' : 'sgp-up') + '">' + (M.pend ? 'aguardam despacho' : 'tudo despachado') + '</em></div>' +
      '<div class="sgp-k"><span>Com entrada na área</span><b>' + M.rec + '</b><em class="sgp-cz">' + (M.desp ? pct(tR) + ' dos despachados' : '—') + '</em></div>' +
      '<div class="sgp-k"><span>Urgentes</span><b>' + M.urg + '</b><em class="sgp-cz">registados no mês</em></div>' +
      '<div class="sgp-k"><span>Prazo vencido</span><b>' + M.venc + '</b><em class="' + (M.venc ? 'sgp-dn' : 'sgp-up') + '">' + (M.venc ? 'por despachar' : 'nenhum') + '</em></div>' +
      '<div class="sgp-k"><span>Tempo médio até despacho</span><b>' + (M.tempo == null ? '—' : dec(M.tempo)) + '</b><em class="sgp-cz">' + (M.tempo == null ? 'sem despachos' : 'dia(s)') + '</em></div>' +
      '<div class="sgp-k"><span>Instituições / pessoas</span><b>' + M.inst + '</b><em class="sgp-cz">enviaram documentos</em></div>' +
    '</div>';
    var tem = M.tot > 0;
    h += '<div class="sgp-g2">' +
      painel('Evolução diária do mês', 'despachados · por despachar',
        tem ? grafico({
          type: 'bar',
          data: { labels: r.dias.map(function (x) { return x.d; }), datasets: [
            { label: 'Despachados', data: r.dias.map(function (x) { return x.desp; }), backgroundColor: PBI[0], stack: 's' },
            { label: 'Por despachar', data: r.dias.map(function (x) { return x.pend; }), backgroundColor: PBI[2], stack: 's' }] },
          options: { plugins: { legend: { position: 'top', align: 'start' } }, scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } }
        }, 250) : vazio) +
      painel('Estado dos documentos', 'por despachar · despachados · com entrada', tem ? grafico({
          type: 'doughnut',
          data: { labels: r.estado.map(function (x) { return x[0]; }), datasets: [{ data: r.estado.map(function (x) { return x[1]; }), backgroundColor: [PBI[2], PBI[0], '#1AAB40'], zeloManterCores: true, borderWidth: 2 }] },
          options: { cutout: '60%', plugins: { legend: { position: 'right' } } }
        }, 250) : vazio) +
      '</div>';
    h += '<div class="sgp-g3">' +
      painel('Por tipo de documento', esc(r.mesTxt), r.tipos.length ? anel(r.tipos, 8) : vazio, r.tipos.length > 8 ? r.tipos.length + ' tipos · 8 maiores no gráfico' : '') +
      painel('Assuntos mais frequentes', esc(r.mesTxt), r.assuntos.length ? barrasH(r.assuntos, 'Documentos', PBI[0], 8, 20) : vazio, r.assuntos.length > 8 ? r.assuntos.length + ' assuntos · 8 maiores no gráfico' : '') +
      painel('Despachos por destino', esc(r.mesTxt), r.destinos.length ? barrasH(r.destinos, 'Despachos', PBI[4], 8, 20) : '<div class="sgp-vazio">Sem despachos em ' + esc(r.mesTxt) + '.</div>', r.destinos.length > 8 ? r.destinos.length + ' destinos · 8 maiores no gráfico' : '') +
      '</div>';
    h += '<div class="sgp-g1">' +
      painel('Instituições e pessoas que mais enviaram', 'documentos recebidos · ' + esc(r.mesTxt), r.inst.length ? barrasH(r.inst, 'Documentos', PBI[1], 10) : vazio,
        r.inst.length ? 'Total: <b>' + M.tot + '</b> documento(s) de ' + r.inst.length + ' instituição(ões)/pessoa(s)' + (r.inst.length > 10 ? ' · 10 maiores no gráfico (lista completa nas Estatísticas e na Pesquisa)' : '') + '.' : '') +
      '</div>';
    raiz.innerHTML = h;
    if (window.ZeloPBI) ZeloPBI.montar(raiz);
  }

  var CSS = [
    '.sgp{margin:0 0 16px}',
    '.sgp *{box-sizing:border-box}',
    '.sgp-bar{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:4px 0 10px}',
    '.sgp-bar h2{margin:0;font:800 1.05rem "Plus Jakarta Sans",Inter,Arial,sans-serif;color:var(--sgx-tx,#0F1B2D)}',
    '.sgp-bar span{font:500 .76rem Inter,Arial,sans-serif;color:var(--sgx-mut,#64748B)}',
    '.sgp-nav{display:flex;gap:6px;align-items:center}',
    '.sgp-btn{width:34px;height:34px;border-radius:9px;border:1px solid var(--sgx-br,#E3E8F0);background:var(--sgx-sf,#fff);color:var(--sgx-tx,#0F1B2D);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}',
    '.sgp-btn svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}',
    '.sgp-btn:disabled{opacity:.4;cursor:default}',
    '.sgp-nav input{height:34px;border-radius:9px;border:1px solid var(--sgx-br,#E3E8F0);background:var(--sgx-sf,#fff);color:var(--sgx-tx,#0F1B2D);padding:0 10px;font:600 .82rem Inter,Arial,sans-serif;color-scheme:light dark}',
    '.sgp-ks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:var(--sgx-sf,#fff);border:1px solid var(--sgx-br,#E3E8F0);border-radius:14px;overflow:hidden;margin-bottom:14px}',
    '.sgp-k{padding:14px 16px;border-right:1px solid var(--sgx-br,#E3E8F0);border-bottom:1px solid var(--sgx-br,#E3E8F0);min-width:0}',
    '.sgp-k:nth-child(4n){border-right:0}.sgp-k:nth-last-child(-n+4){border-bottom:0}',
    '.sgp-k span{display:block;font:700 .64rem Inter,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--sgx-mut,#64748B)}',
    '.sgp-k b{display:block;font:800 1.55rem "Plus Jakarta Sans",Inter,Arial,sans-serif;color:var(--sgx-tx,#0F1B2D);margin:4px 0 2px}',
    '.sgp-k em{font:600 .72rem Inter,Arial,sans-serif;font-style:normal}',
    '.sgp-up{color:#0E8A4A}.sgp-dn{color:#D13438}.sgp-wa{color:#B76E00}.sgp-cz{color:var(--sgx-mut,#64748B)}',
    'html.dark .sgp-up{color:#4ADE80}html.dark .sgp-dn{color:#F87171}html.dark .sgp-wa{color:#FBBF24}',
    '.sgp-g2,.sgp-g3,.sgp-g1{display:grid;gap:14px;margin-bottom:14px}',
    '.sgp-g2{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}.sgp-g3{grid-template-columns:repeat(3,minmax(0,1fr))}.sgp-g1{grid-template-columns:minmax(0,1fr)}',
    '.sgp-pn{background:var(--sgx-sf,#fff);border:1px solid var(--sgx-br,#E3E8F0);border-radius:14px;min-width:0;display:flex;flex-direction:column}',
    '.sgp-ph{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:12px 16px;border-bottom:1px solid var(--sgx-br,#E3E8F0)}',
    '.sgp-ph h3{margin:0;font:800 .88rem Inter,Arial,sans-serif;color:var(--sgx-tx,#0F1B2D)}',
    '.sgp-ph span{font:500 .72rem Inter,Arial,sans-serif;color:var(--sgx-mut,#64748B);text-align:right}',
    '.sgp-pb{padding:12px 14px;flex:1}',
    '.sgp-nota{padding:0 16px 12px;font:500 .74rem Inter,Arial,sans-serif;color:var(--sgx-mut,#64748B)}',
    '.sgp-nota b{color:var(--sgx-tx,#0F1B2D)}',
    '.sgp-vazio{padding:28px 10px;text-align:center;font:500 .8rem Inter,Arial,sans-serif;color:var(--sgx-mut,#64748B)}',
    '@media(max-width:1100px){.sgp-g3{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.sgp-g2{grid-template-columns:minmax(0,1fr)}}',
    '@media(max-width:700px){.sgp-ks{grid-template-columns:repeat(2,minmax(0,1fr))}.sgp-k:nth-child(4n){border-right:1px solid var(--sgx-br,#E3E8F0)}.sgp-k:nth-child(2n){border-right:0}' +
      '.sgp-k:nth-last-child(-n+4){border-bottom:1px solid var(--sgx-br,#E3E8F0)}.sgp-k:nth-last-child(-n+2){border-bottom:0}.sgp-k b{font-size:1.3rem}' +
      '.sgp-g3{grid-template-columns:minmax(0,1fr)}.sgp-nav{width:100%}.sgp-nav input{flex:1;min-width:0}}'
  ].join('\n');

  function ativo() { var s = document.getElementById('sec-dg'); return !!(s && s.classList.contains('active')); }
  function pedir(forcar) {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (!raiz || !ativo()) return;
      // Só volta a desenhar se os dados, o mês ou o tema mudaram (sem trabalho repetido).
      var ds = docs(), assin = mesAtual() + '|' + escuro() + '|' + ds.length + '|' + JSON.stringify(ds.map(function (d) { return [d.id || d.numProcesso, d.data, d.tipoDoc, d.tipoDocExtra, d.assunto, d.assuntoExtra, d.instituicao, d.urgente, d.prazo, !!d.despacho, d.despacho && d.despacho.area, d.despacho && d.despacho.outraArea, d.despacho && d.despacho.data, !!d.recepcao]; }));
      if (!forcar && assin === ultimaAssin) return;
      ultimaAssin = assin;
      try { desenhar(); } catch (e) { console.warn('ZELO painel Secretaria:', e); }
    }, 120);
  }

  function montar() {
    var sec = document.getElementById('sec-dg');
    if (!sec || document.getElementById('sgp-painel')) return;
    var st = document.createElement('style'); st.id = 'sgp-estilos'; st.textContent = CSS; document.head.appendChild(st);
    raiz = document.createElement('div'); raiz.id = 'sgp-painel'; raiz.className = 'sgp';
    var antes = sec.querySelector(':scope > .sg-duas') || sec.querySelector(':scope > .card');
    if (antes) sec.insertBefore(raiz, antes); else sec.appendChild(raiz);
    raiz.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sgp-mes]'); if (!b || b.disabled) return;
      var nm = mesMais(mesAtual(), +b.getAttribute('data-sgp-mes')); mesSel = nm >= hojeISO().slice(0, 7) ? null : nm; pedir(true);
    });
    raiz.addEventListener('change', function (e) {
      if (e.target.id !== 'sgp-mes' || !/^\d{4}-\d{2}$/.test(e.target.value)) return;
      mesSel = e.target.value >= hojeISO().slice(0, 7) ? null : e.target.value; pedir(true);
    });
    if (window.MutationObserver) {
      // dados novos (registo, edição, sincronização) → a lista do dia é redesenhada
      ['today-list', 'desp-list', 'area-docs-list', 'pesq-results'].forEach(function (id) {
        var l = document.getElementById(id); if (l) new MutationObserver(function () { pedir(false); }).observe(l, { childList: true });
      });
      new MutationObserver(function () { if (ativo()) pedir(true); }).observe(sec, { attributes: true, attributeFilter: ['class'] });
      new MutationObserver(function () { pedir(false); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-zelo-theme'] });
    }
    window.addEventListener('storage', function () { pedir(false); });
    pedir(true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(montar, 0); });
  else setTimeout(montar, 0);
})();
