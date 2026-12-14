// ── ZELO — Estudo comum: mais solicitados, variação e média por dia ──
// Usado pela Imagiologia e pela Hemoterapia (o Laboratório tem o seu, igual,
// em zelo_lab_origem.js). Cada página dá a lista de itens do período atual e
// do anterior; aqui faz-se o estudo no ecrã (cartões, gráficos, tabelas) e
// no PDF (modelo comum). Só lê os dados.
//
// I = {
//   titulo: 'Estudo dos exames', unidade: 'exames',
//   itens:  [{ nome, cat, total, partes: { 'Urg.': n, ... } }],   // período atual
//   ant:    [{ nome, cat, total }],                                  // período anterior
//   partesNomes: ['Urg.', 'Aut.', 'Int.'],
//   diasReg, diasCal, rotulo, rotuloAnt
// }
(function () {
  'use strict';
  if (window.ZeloEstudo) return;

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n1(v) { return v == null || !isFinite(v) ? '—' : (Math.round(v * 10) / 10).toFixed(1).replace('.', ','); }
  function pc(v, t) { return t ? (v / t * 100).toFixed(1).replace('.', ',') + '%' : '0%'; }
  function varTxt(a, b) { var d = a - b; if (!b) return a ? '+' + a + ' (novo)' : '0'; var p = d / b * 100; return (d > 0 ? '+' : '') + d + ' (' + (p > 0 ? '+' : '') + p.toFixed(1).replace('.', ',') + '%)'; }
  function corVar(a, b) { return a > b ? '#1AAB40' : a < b ? '#D64550' : '#64748B'; }

  function calcular(I) {
    var mapa = {}, ordem = [];
    (I.itens || []).forEach(function (x) { var k = x.cat + '|' + x.nome; if (!mapa[k]) { mapa[k] = { nome: x.nome, cat: x.cat, total: 0, ant: 0, partes: {} }; ordem.push(k); } mapa[k].total += +x.total || 0; Object.keys(x.partes || {}).forEach(function (p) { mapa[k].partes[p] = (mapa[k].partes[p] || 0) + (+x.partes[p] || 0); }); });
    (I.ant || []).forEach(function (x) { var k = x.cat + '|' + x.nome; if (!mapa[k]) { mapa[k] = { nome: x.nome, cat: x.cat, total: 0, ant: 0, partes: {} }; ordem.push(k); } mapa[k].ant += +x.total || 0; });
    var lista = ordem.map(function (k) { return mapa[k]; }).filter(function (l) { return l.total || l.ant; })
      .sort(function (a, b) { return b.total - a.total || b.ant - a.ant || a.nome.localeCompare(b.nome, 'pt'); });
    var tot = 0, totAnt = 0, cats = {}, catOrd = [];
    lista.forEach(function (l) { tot += l.total; totAnt += l.ant; if (!cats[l.cat]) { cats[l.cat] = { cat: l.cat, total: 0, ant: 0 }; catOrd.push(l.cat); } cats[l.cat].total += l.total; cats[l.cat].ant += l.ant; });
    var listaCat = catOrd.map(function (c) { return cats[c]; }).sort(function (a, b) { return b.total - a.total; });
    var subida = lista.filter(function (l) { return l.total > l.ant; }).sort(function (a, b) { return (b.total - b.ant) - (a.total - a.ant); })[0];
    var descida = lista.filter(function (l) { return l.total < l.ant; }).sort(function (a, b) { return (a.total - a.ant) - (b.total - b.ant); })[0];
    return { lista: lista, tot: tot, totAnt: totAnt, cats: listaCat, subida: subida, descida: descida,
      mediaReg: I.diasReg ? tot / I.diasReg : null, mediaCal: I.diasCal ? tot / I.diasCal : null };
  }

  var CSS = '.zest{margin-top:16px;border:1px solid var(--border,#E2E8F0);border-radius:12px;background:var(--surface,#fff);padding:12px 14px}' +
    '.zest h3{margin:0 0 3px;font:800 .98rem Inter,Arial,sans-serif;color:var(--text,#0F172A)}.zest>p{margin:0 0 10px;font:600 .76rem Inter,Arial,sans-serif;color:#64748B}' +
    '.zest-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:9px;margin:6px 0 12px}.zest-k div{border:1px solid var(--border,#E2E8F0);border-top:4px solid var(--c);border-radius:10px;padding:9px 11px;background:var(--surface,#fff)}.zest-k b{display:block;font:800 1.12rem Inter,Arial,sans-serif;color:var(--text,#0F172A)}.zest-k span{font:600 .72rem Inter,Arial,sans-serif;color:#64748B}' +
    '.zest-g{font:700 .8rem Inter,Arial,sans-serif;margin:10px 0 6px;color:var(--text,#0F172A)}.zest-w{overflow-x:auto;margin-top:10px}' +
    '.zest table{width:100%;border-collapse:collapse;font:600 .78rem Inter,Arial,sans-serif;min-width:560px}.zest th{text-align:left;font-size:.67rem;text-transform:uppercase;color:#64748B;padding:5px 6px;border-bottom:2px solid var(--border,#E2E8F0)}.zest td{padding:5px 6px;border-bottom:1px solid var(--border,#F1F5F9);color:var(--text,#0F172A)}.zest .n{text-align:right;white-space:nowrap}.zest td.c{color:#64748B;font-size:.72rem}' +
    'html[data-zelo-theme="dark"] .zest,html[data-zelo-theme="dark"] .zest-k div,html.dark .zest,html.dark .zest-k div{background:#111C2E;border-color:#22324A}html[data-zelo-theme="dark"] .zest h3,html[data-zelo-theme="dark"] .zest td,html[data-zelo-theme="dark"] .zest-k b,html[data-zelo-theme="dark"] .zest-g,html.dark .zest h3,html.dark .zest td,html.dark .zest-k b,html.dark .zest-g{color:#E2E8F0}';
  function estilo() { if (document.getElementById('zest-css')) return; var s = document.createElement('style'); s.id = 'zest-css'; s.textContent = CSS; document.head.appendChild(s); }
  function curto(t) { t = String(t); return t.length > 32 ? t.slice(0, 31) + '…' : t; }

  function html(I) {
    estilo();
    var E = calcular(I); if (!E.lista.length) return '';
    var un = I.unidade || 'registos', dR = I.diasReg || 0, P = I.partesNomes || [];
    var k = function (cor, v, t) { return '<div style="--c:' + cor + '"><b>' + v + '</b><span>' + t + '</span></div>'; };
    var h = '<section class="zest" data-zest><h3>' + esc(I.titulo || 'Estudo') + ' — ' + esc(I.rotulo || '') + '</h3><p>Comparação com ' + esc(I.rotuloAnt || 'o período anterior') + ' · do mais solicitado para o menos solicitado</p><div class="zest-k">' +
      k('#118DFF', E.tot, un + ' no período · antes ' + E.totAnt + ' · <b style="display:inline;font-size:.72rem;color:' + corVar(E.tot, E.totAnt) + '">' + varTxt(E.tot, E.totAnt) + '</b>') +
      k('#1AAB40', n1(E.mediaReg), 'média por dia registado (' + dR + ' dia(s))') +
      k('#744EC2', n1(E.mediaCal), 'média por dia de calendário (' + (I.diasCal || 0) + ' dia(s))') +
      (E.lista[0] && E.lista[0].total ? k('#E66C37', esc(E.lista[0].nome), 'mais solicitado · ' + E.lista[0].total) : '') +
      (E.subida ? k('#1AAB40', esc(E.subida.nome), 'maior aumento · ' + varTxt(E.subida.total, E.subida.ant)) : '') +
      (E.descida ? k('#D64550', esc(E.descida.nome), 'maior descida · ' + varTxt(E.descida.total, E.descida.ant)) : '') + '</div>';
    if (window.ZeloPBI) {
      var top = E.lista.filter(function (l) { return l.total; }).slice(0, 12);
      if (top.length) h += '<div class="zest-g">Mais solicitados — período atual e anterior</div>' + window.ZeloPBI.marca({ type: 'bar', data: { labels: top.map(function (l) { return curto(l.nome); }), datasets: [
        { label: I.rotulo || 'Atual', data: top.map(function (l) { return l.total; }), backgroundColor: '#118DFF', zeloManterCores: true },
        { label: I.rotuloAnt || 'Anterior', data: top.map(function (l) { return l.ant; }), backgroundColor: '#C8C6C4', zeloManterCores: true }] },
        options: { indexAxis: 'y', plugins: { legend: { display: true } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } } }, Math.max(240, top.length * 34 + 70));
      var vv = E.lista.filter(function (l) { return l.total !== l.ant; }).sort(function (a, b) { return Math.abs(b.total - b.ant) - Math.abs(a.total - a.ant); }).slice(0, 12);
      if (vv.length) h += '<div class="zest-g">Variação em relação ao período anterior</div>' + window.ZeloPBI.marca({ type: 'bar', data: { labels: vv.map(function (l) { return curto(l.nome); }), datasets: [
        { label: 'Variação', data: vv.map(function (l) { return l.total - l.ant; }), backgroundColor: vv.map(function (l) { return l.total > l.ant ? '#1AAB40' : '#D64550'; }), zeloManterCores: true }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { ticks: { precision: 0 } } } } }, Math.max(220, vv.length * 30 + 60));
      if (E.cats.length > 1) h += '<div class="zest-g">Por grupo</div>' + window.ZeloPBI.marca({ type: 'doughnut', data: { labels: E.cats.map(function (c) { return c.cat; }), datasets: [{ data: E.cats.map(function (c) { return c.total; }), backgroundColor: (window.ZeloPBI.CORES || []).slice(0, E.cats.length), borderColor: '#fff', zeloManterCores: true }] }, options: { cutout: '56%', plugins: { legend: { display: true, position: 'right' } } } }, 240);
    }
    h += '<div class="zest-w"><table><thead><tr><th>Grupo</th><th class="n">Nº</th><th class="n">%</th><th class="n">Média/dia</th><th class="n">Antes</th><th class="n">Variação</th></tr></thead><tbody>' +
      E.cats.map(function (c) { return '<tr><td>' + esc(c.cat) + '</td><td class="n"><b>' + c.total + '</b></td><td class="n">' + pc(c.total, E.tot) + '</td><td class="n">' + n1(dR ? c.total / dR : null) + '</td><td class="n">' + c.ant + '</td><td class="n" style="color:' + corVar(c.total, c.ant) + ';font-weight:700">' + varTxt(c.total, c.ant) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    h += '<div class="zest-w"><table><thead><tr><th>#</th><th>Nome</th><th>Grupo</th><th class="n">Nº</th><th class="n">%</th><th class="n">Média/dia</th>' + P.map(function (p) { return '<th class="n">' + esc(p) + '</th>'; }).join('') + '<th class="n">Antes</th><th class="n">Variação</th></tr></thead><tbody>' +
      E.lista.map(function (l, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(l.nome) + '</td><td class="c">' + esc(l.cat) + '</td><td class="n"><b>' + l.total + '</b></td><td class="n">' + pc(l.total, E.tot) + '</td><td class="n">' + n1(dR ? l.total / dR : null) + '</td>' + P.map(function (p) { return '<td class="n">' + (l.partes[p] || 0) + '</td>'; }).join('') + '<td class="n">' + l.ant + '</td><td class="n" style="color:' + corVar(l.total, l.ant) + ';font-weight:700">' + varTxt(l.total, l.ant) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    return h;
  }
  function mostrar(cont, I, depois) {
    if (!cont) return;
    var v = (cont.parentNode || cont).querySelector('[data-zest]'); if (v) v.remove();
    var h = html(I); if (!h) return;
    if (depois) cont.insertAdjacentHTML('afterend', h); else cont.insertAdjacentHTML('beforeend', h);
    if (window.ZeloPBI && window.ZeloPBI.montar) window.ZeloPBI.montar(cont.parentNode || cont);
  }
  function pdf(doc, cy, I) {
    var E = calcular(I); if (!E.lista.length) return cy;
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 14, CW = W - 2 * M, dR = I.diasReg || 0, P = I.partesNomes || [];
    var tit = function (t) { if (cy + 30 > H - 22) { doc.addPage(); cy = 20; } doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(20, 20, 20); doc.text(String(t).toUpperCase(), M, cy); doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.25); doc.line(M, cy + 1.6, M + CW, cy + 1.6); doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0); cy += 6; };
    var tab = function (o) { o.startY = cy; o.margin = { left: M, right: M }; o.theme = 'grid'; o.styles = Object.assign({ fontSize: 8, cellPadding: 1.8 }, o.styles || {}); doc.autoTable(o); cy = doc.lastAutoTable.finalY + 8; };
    cy += 4;
    tit((I.titulo || 'Estudo') + ' — ' + (I.rotulo || ''));
    tab({ head: [['Indicador', 'Valor']], zeloGrafico: false, body: [
      [(I.unidade || 'Registos').replace(/^./, function (c) { return c.toUpperCase(); }) + ' no período', String(E.tot)], ['Período anterior (' + (I.rotuloAnt || '') + ')', String(E.totAnt)], ['Variação', varTxt(E.tot, E.totAnt)],
      ['Média por dia registado (' + dR + ' dia(s))', n1(E.mediaReg)], ['Média por dia de calendário (' + (I.diasCal || 0) + ' dia(s))', n1(E.mediaCal)],
      ['Mais solicitado', E.lista[0] && E.lista[0].total ? E.lista[0].nome + ' (' + E.lista[0].total + ')' : '—'],
      ['Maior aumento', E.subida ? E.subida.nome + ' ' + varTxt(E.subida.total, E.subida.ant) : '—'], ['Maior descida', E.descida ? E.descida.nome + ' ' + varTxt(E.descida.total, E.descida.ant) : '—']] });
    tit('Por grupo — comparação com o período anterior');
    tab({ head: [['Grupo', 'Nº', '%', 'Média/dia', 'Antes', 'Variação']], body: E.cats.map(function (c) { return [c.cat, String(c.total), pc(c.total, E.tot), n1(dR ? c.total / dR : null), String(c.ant), varTxt(c.total, c.ant)]; }) });
    tit('Do mais solicitado ao menos solicitado');
    tab({ head: [['#', 'Nome', 'Grupo', 'Nº', '%', 'Média/dia'].concat(P).concat(['Antes', 'Variação'])],
      body: E.lista.map(function (l, i) { return [String(i + 1), l.nome, l.cat, String(l.total), pc(l.total, E.tot), n1(dR ? l.total / dR : null)].concat(P.map(function (p) { return String(l.partes[p] || 0); })).concat([String(l.ant), varTxt(l.total, l.ant)]); }),
      columnStyles: { 0: { cellWidth: 9 } } });
    return cy;
  }
  // Datas do período anterior: meses inteiros → os mesmos meses antes; senão o mesmo nº de dias antes.
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function datasAnteriores(datas) {
    if (!datas || !datas.length) return [];
    var a = datas[0], b = datas[datas.length - 1];
    var ultimoDia = function (s) { var p = s.split('-').map(Number); return new Date(p[0], p[1], 0).getDate(); };
    if (a.slice(8) === '01' && +b.slice(8) === ultimoDia(b)) {
      var pa = a.split('-').map(Number), pb = b.split('-').map(Number), meses = (pb[0] - pa[0]) * 12 + (pb[1] - pa[1]) + 1;
      var ini = new Date(pa[0], pa[1] - 1 - meses, 1), fim = new Date(pa[0], pa[1] - 1, 0), out = [];
      for (var d = new Date(ini); d <= fim; d.setDate(d.getDate() + 1)) out.push(iso(d));
      return out;
    }
    var n = datas.length;
    return datas.map(function (s) { var d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() - n); return iso(d); });
  }
  function diasCalendario(datas) { var h = iso(new Date()); return (datas || []).filter(function (d) { return d <= h; }).length; }
  function rotuloAnterior(datas) {
    var A = datasAnteriores(datas); if (!A.length) return 'o período anterior';
    var f = function (s) { return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4); };
    return f(A[0]) + ' a ' + f(A[A.length - 1]);
  }
  window.ZeloEstudo = { calcular: calcular, html: html, mostrar: mostrar, pdf: pdf, datasAnteriores: datasAnteriores, diasCalendario: diasCalendario, rotuloAnterior: rotuloAnterior };
})();
