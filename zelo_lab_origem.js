// ── ZELO — Laboratório: cada exame por origem (Banco de Urgência e Internamento) ──
// Usado pelos relatórios Mensal, Semanal, Trimestral, Semestral e Anual.
// Recebe o agregado {exame: {bu, int}} e as secções (categorias) da página.
// Mostra, para cada origem, a lista de exames com o número e a percentagem,
// do mais pedido para o menos pedido, e um gráfico Power BI colorido.
// No PDF acrescenta a mesma informação (tabelas e gráfico). Só lê os dados.
(function () {
  'use strict';
  if (window.ZeloLabOrigem) return;
  var COR_BU = '#D64550', COR_INT = '#118DFF', img = null;

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pc(v, t) { return t ? (v / t * 100).toFixed(1).replace('.', ',') + '%' : '0%'; }
  function cat(l) { l = String(l || ''); return l.charAt(0) + l.slice(1).toLowerCase(); }
  function secs() { try { return window.MRPT_SECTIONS || (typeof MRPT_SECTIONS !== 'undefined' ? MRPT_SECTIONS : []); } catch (e) { return []; } }

  // Linhas: {exame, categoria, bu, int, total} — todos os exames com movimento
  // (os da lista e os acrescentados que só aparecem no agregado).
  function linhas(agg) {
    agg = agg || {}; var vistos = {}, L = [];
    secs().forEach(function (s) {
      s.exames.forEach(function (e) {
        if (vistos[e]) return; vistos[e] = 1;
        var bu = +(agg[e] && agg[e].bu || 0), it = +(agg[e] && agg[e].int || 0);
        if (bu || it) L.push({ exame: e, categoria: cat(s.label), bu: bu, int: it, total: bu + it });
      });
    });
    Object.keys(agg).forEach(function (e) {
      if (vistos[e]) return; var bu = +(agg[e] && agg[e].bu || 0), it = +(agg[e] && agg[e].int || 0);
      if (bu || it) { var cid = typeof window.labCategoriaDe === 'function' ? window.labCategoriaDe(e) : null, sc = cid && secs().filter(function (x) { return x.id === cid; })[0]; L.push({ exame: e, categoria: sc ? cat(sc.label) : 'Bioquímica', bu: bu, int: it, total: bu + it }); }
    });
    return L;
  }
  function porOrigem(L, k) {
    return L.filter(function (l) { return l[k] > 0; }).sort(function (a, b) { return b[k] - a[k] || a.exame.localeCompare(b.exame, 'pt'); });
  }
  function grafico(L) {
    var top = L.slice().sort(function (a, b) { return b.total - a.total; }).slice(0, 15);
    return {
      type: 'bar',
      data: { labels: top.map(function (l) { return l.exame.length > 34 ? l.exame.slice(0, 33) + '…' : l.exame; }), datasets: [
        { label: 'Banco de Urgência', data: top.map(function (l) { return l.bu; }), backgroundColor: COR_BU, borderColor: COR_BU, zeloManterCores: true },
        { label: 'Internamento', data: top.map(function (l) { return l.int; }), backgroundColor: COR_INT, borderColor: COR_INT, zeloManterCores: true }] },
      options: { indexAxis: 'y', plugins: { legend: { display: true } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } },
      __n: top.length
    };
  }
  function lista(titulo, cor, L, k, tot) {
    var max = L.length ? L[0][k] : 1;
    return '<div class="lo-col"><h4 style="--c:' + cor + '">' + titulo + '<span>' + tot + ' exame(s)</span></h4>' +
      (L.length ? '<table><thead><tr><th>#</th><th>Exame</th><th>Categoria</th><th class="n">Nº</th><th class="n">%</th><th></th></tr></thead><tbody>' +
        L.map(function (l, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(l.exame) + '</td><td class="c">' + esc(l.categoria) + '</td><td class="n"><b>' + l[k] + '</b></td><td class="n">' + pc(l[k], tot) + '</td><td class="b"><i style="width:' + Math.round(l[k] / max * 100) + '%;background:' + cor + '"></i></td></tr>'; }).join('') +
        '</tbody><tfoot><tr><td></td><td>TOTAL</td><td></td><td class="n">' + tot + '</td><td class="n">100%</td><td></td></tr></tfoot></table>'
        : '<div class="lo-vazio">Sem exames desta origem no período.</div>') + '</div>';
  }
  var CSS = '.lo{margin-top:14px;border:1px solid var(--border,#E2E8F0);border-radius:12px;background:var(--surface,#fff);padding:12px 14px}' +
    '.lo>h3{margin:0 0 4px;font:800 .95rem Inter,Arial,sans-serif;color:var(--text,#0F172A)}.lo>p{margin:0 0 10px;font:600 .76rem Inter,Arial,sans-serif;color:#64748B}' +
    '.lo-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}.lo-col{min-width:0;overflow-x:auto}' +
    '.lo-col h4{margin:0 0 6px;display:flex;justify-content:space-between;align-items:center;font:800 .82rem Inter,Arial,sans-serif;color:var(--c);border-bottom:2px solid var(--c);padding-bottom:4px}.lo-col h4 span{font-weight:700;color:#64748B;font-size:.74rem}' +
    '.lo table{width:100%;border-collapse:collapse;font:600 .78rem Inter,Arial,sans-serif}.lo th{text-align:left;font-size:.68rem;text-transform:uppercase;color:#64748B;padding:5px 6px;border-bottom:1px solid #E2E8F0}' +
    '.lo td{padding:5px 6px;border-bottom:1px solid #F1F5F9;color:var(--text,#0F172A)}.lo td.c{color:#64748B;font-size:.72rem}.lo .n{text-align:right;white-space:nowrap}.lo td.b{width:70px}.lo td.b i{display:block;height:7px;border-radius:4px}' +
    '.lo tfoot td{font-weight:800;border-top:2px solid #CBD5E1}.lo-vazio{padding:10px;color:#64748B;font:600 .8rem Inter,Arial,sans-serif}' +
    'html[data-zelo-theme="dark"] .lo{background:#111C2E;border-color:#22324A}html[data-zelo-theme="dark"] .lo>h3,html[data-zelo-theme="dark"] .lo td{color:#E2E8F0}html[data-zelo-theme="dark"] .lo td,html[data-zelo-theme="dark"] .lo th{border-color:#22324A}' +
    '@media(max-width:760px){.lo-g{grid-template-columns:1fr}}';
  function estilo() { if (document.getElementById('lo-css')) return; var s = document.createElement('style'); s.id = 'lo-css'; s.textContent = CSS; document.head.appendChild(s); }

  function html(agg, periodo) {
    estilo();
    var L = linhas(agg), B = porOrigem(L, 'bu'), I = porOrigem(L, 'int');
    var tB = B.reduce(function (s, l) { return s + l.bu; }, 0), tI = I.reduce(function (s, l) { return s + l.int; }, 0);
    if (!L.length) return '';
    var g = grafico(L);
    return '<section class="lo" data-lo><h3>Cada exame por origem — Banco de Urgência e Internamento</h3><p>' + esc(periodo || '') + (periodo ? ' · ' : '') + 'Urgência: ' + tB + ' · Internamento: ' + tI + ' · do mais pedido para o menos pedido</p>' +
      (window.ZeloPBI ? window.ZeloPBI.marca(g, Math.max(220, g.__n * 30 + 70)) : '') +
      '<div class="lo-g">' + lista('Banco de Urgência', COR_BU, B, 'bu', tB) + lista('Internamento', COR_INT, I, 'int', tI) + '</div></section>';
  }
  // Põe (ou atualiza) o bloco dentro de um contentor da página.
  function mostrar(cont, agg, periodo) {
    if (!cont) return;
    var velho = cont.querySelector('[data-lo]'); if (velho) velho.remove();
    var h = html(agg, periodo); if (!h) return;
    cont.insertAdjacentHTML('beforeend', h);
  }

  // Prepara a imagem do gráfico (antes de criar o PDF) e chama fn.
  function prepararPDF(agg, fn) {
    img = null;
    var L = linhas(agg);
    if (!L.length || !window.ZeloPBI || !window.ZeloPBI.imagens) return fn();
    var g = grafico(L); g.__w = 900; g.__h = Math.max(260, g.__n * 34 + 80);
    window.ZeloPBI.imagens([g], 900, g.__h).then(function (r) { img = r && r[0]; fn(); }, function () { fn(); });
  }
  // Acrescenta a secção ao PDF (jsPDF + AutoTable). Devolve o novo y.
  function pdf(doc, cy, agg) {
    var L = linhas(agg); if (!L.length) return cy;
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 14, CW = W - 2 * M;
    var novaPag = function (alt) { if (cy + alt > H - 22) { doc.addPage(); cy = 20; } };
    var B = porOrigem(L, 'bu'), I = porOrigem(L, 'int');
    var tB = B.reduce(function (s, l) { return s + l.bu; }, 0), tI = I.reduce(function (s, l) { return s + l.int; }, 0);
    var titulo = function (t) {
      novaPag(30);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(20, 20, 20);
      doc.text(t.toUpperCase(), M, cy); doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.25); doc.line(M, cy + 1.6, M + CW, cy + 1.6);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0); cy += 6;
    };
    cy += 4;
    titulo('Cada exame por origem — Banco de Urgência e Internamento');
    if (img && img.url) {
      var h = CW * img.h / img.w; novaPag(h + 4);
      try { doc.addImage(img.url, 'JPEG', M, cy, CW, h, undefined, 'FAST'); } catch (e) {}
      cy += h + 4;
    }
    var tabela = function (t, Lx, k, tot, cor) {
      titulo(t + ' (' + tot + ' exames)');
      if (!Lx.length) { doc.setFontSize(9); doc.text('Sem exames desta origem no período.', M, cy + 2); cy += 8; return; }
      doc.autoTable({
        head: [['#', 'EXAME', 'CATEGORIA', 'Nº', '%']],
        body: Lx.map(function (l, i) { return [i + 1, l.exame, l.categoria, l[k], pc(l[k], tot)]; })
          .concat([[{ content: 'TOTAL', colSpan: 3, styles: { fontStyle: 'bold', fillColor: [232, 232, 232] } }, { content: tot, styles: { fontStyle: 'bold', fillColor: [232, 232, 232] } }, { content: '100%', styles: { fontStyle: 'bold', fillColor: [232, 232, 232] } }]]),
        startY: cy, margin: { left: M, right: M }, theme: 'grid',
        styles: { fontSize: 8, cellPadding: 1.8, lineColor: [60, 60, 60], lineWidth: 0.15, textColor: [20, 20, 20] },
        headStyles: { fillColor: cor, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.6 },
        columnStyles: { 0: { cellWidth: 9, halign: 'center' }, 2: { cellWidth: 34 }, 3: { cellWidth: 18, halign: 'center' }, 4: { cellWidth: 20, halign: 'center' } }
      });
      cy = doc.lastAutoTable.finalY + 8;
    };
    tabela('Exames do Banco de Urgência', B, 'bu', tB, [214, 69, 80]);
    tabela('Exames do Internamento', I, 'int', tI, [17, 141, 255]);
    img = null;
    return cy;
  }

  // ── Estudo: exames mais solicitados, variação e média por dia ──
  // I = { agg, ant (agg do período anterior), diasReg, diasCal, rotulo, rotuloAnt }
  function n1(v) { return v == null || !isFinite(v) ? '—' : (Math.round(v * 10) / 10).toFixed(1).replace('.', ','); }
  function varTxt(a, b) { var d = a - b; if (!b) return a ? '+' + a + ' (novo)' : '0'; var p = d / b * 100; return (d > 0 ? '+' : '') + d + ' (' + (p > 0 ? '+' : '') + p.toFixed(1).replace('.', ',') + '%)'; }
  function corVar(a, b) { return a > b ? '#1AAB40' : a < b ? '#D64550' : '#64748B'; }
  function estudo(I) {
    var A = linhas(I.agg), B = linhas(I.ant || {}), mB = {}, catB = {};
    B.forEach(function (l) { mB[l.exame] = l.total; catB[l.categoria] = (catB[l.categoria] || 0) + l.total; });
    var nomes = {}; A.forEach(function (l) { nomes[l.exame] = l; });
    B.forEach(function (l) { if (!nomes[l.exame]) nomes[l.exame] = { exame: l.exame, categoria: l.categoria, bu: 0, int: 0, total: 0 }; });
    var lista = Object.keys(nomes).map(function (k) { var l = nomes[k]; return { exame: l.exame, categoria: l.categoria, bu: l.bu, int: l.int, total: l.total, ant: mB[l.exame] || 0 }; })
      .sort(function (a, b) { return b.total - a.total || b.ant - a.ant || a.exame.localeCompare(b.exame, 'pt'); });
    var tot = A.reduce(function (s, l) { return s + l.total; }, 0), totAnt = B.reduce(function (s, l) { return s + l.total; }, 0);
    var cats = {}; A.forEach(function (l) { cats[l.categoria] = (cats[l.categoria] || 0) + l.total; });
    var listaCat = Object.keys(Object.assign({}, cats, catB)).map(function (c) { return { cat: c, total: cats[c] || 0, ant: catB[c] || 0 }; }).sort(function (a, b) { return b.total - a.total; });
    var subida = lista.filter(function (l) { return l.total > l.ant; }).sort(function (a, b) { return (b.total - b.ant) - (a.total - a.ant); })[0];
    var descida = lista.filter(function (l) { return l.total < l.ant; }).sort(function (a, b) { return (a.total - a.ant) - (b.total - b.ant); })[0];
    return { lista: lista, tot: tot, totAnt: totAnt, cats: listaCat, subida: subida, descida: descida, mediaReg: I.diasReg ? tot / I.diasReg : null, mediaCal: I.diasCal ? tot / I.diasCal : null };
  }
  function estudoHTML(I) {
    estilo();
    var E = estudo(I); if (!E.lista.length) return '';
    var dReg = I.diasReg || 0, k = function (cor, v, t) { return '<div style="border:1px solid #E2E8F0;border-top:4px solid ' + cor + ';border-radius:10px;padding:9px 11px;background:var(--surface,#fff)"><b style="display:block;font:800 1.12rem Inter,Arial,sans-serif;color:var(--text,#0F172A)">' + v + '</b><span style="font:600 .72rem Inter,Arial,sans-serif;color:#64748B">' + t + '</span></div>'; };
    var h = '<section class="lo" data-lo-estudo><h3>Estudo dos exames — ' + esc(I.rotulo || '') + '</h3><p>Comparação com ' + esc(I.rotuloAnt || 'o período anterior') + ' · ordenado do mais solicitado para o menos solicitado</p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:9px;margin:6px 0 12px">' +
      k('#118DFF', E.tot, 'exames no período · antes ' + E.totAnt + ' · <b style="color:' + corVar(E.tot, E.totAnt) + '">' + varTxt(E.tot, E.totAnt) + '</b>') +
      k('#1AAB40', n1(E.mediaReg), 'média de exames por dia registado (' + dReg + ' dia(s))') +
      k('#744EC2', n1(E.mediaCal), 'média por dia de calendário (' + (I.diasCal || 0) + ' dia(s))') +
      (E.lista[0] && E.lista[0].total ? k('#E66C37', esc(E.lista[0].exame), 'mais solicitado · ' + E.lista[0].total + ' exame(s)') : '') +
      (E.subida ? k('#1AAB40', esc(E.subida.exame), 'maior aumento · ' + varTxt(E.subida.total, E.subida.ant)) : '') +
      (E.descida ? k('#D64550', esc(E.descida.exame), 'maior descida · ' + varTxt(E.descida.total, E.descida.ant)) : '') + '</div>';
    if (window.ZeloPBI) {
      var top = E.lista.filter(function (l) { return l.total; }).slice(0, 12);
      if (top.length) h += '<div style="font:700 .8rem Inter,Arial,sans-serif;margin:6px 0">Exames mais solicitados — período atual e anterior</div>' + window.ZeloPBI.marca({ type: 'bar', data: { labels: top.map(function (l) { return l.exame.length > 30 ? l.exame.slice(0, 29) + '…' : l.exame; }), datasets: [
        { label: I.rotulo || 'Atual', data: top.map(function (l) { return l.total; }), backgroundColor: '#118DFF', zeloManterCores: true },
        { label: I.rotuloAnt || 'Anterior', data: top.map(function (l) { return l.ant; }), backgroundColor: '#C8C6C4', zeloManterCores: true }] },
        options: { indexAxis: 'y', plugins: { legend: { display: true } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } } }, Math.max(240, top.length * 34 + 70));
      var vv = E.lista.filter(function (l) { return l.total !== l.ant; }).sort(function (a, b) { return Math.abs(b.total - b.ant) - Math.abs(a.total - a.ant); }).slice(0, 12);
      if (vv.length) h += '<div style="font:700 .8rem Inter,Arial,sans-serif;margin:10px 0 6px">Variação em relação ao período anterior (nº de exames)</div>' + window.ZeloPBI.marca({ type: 'bar', data: { labels: vv.map(function (l) { return l.exame.length > 30 ? l.exame.slice(0, 29) + '…' : l.exame; }), datasets: [
        { label: 'Variação', data: vv.map(function (l) { return l.total - l.ant; }), backgroundColor: vv.map(function (l) { return l.total > l.ant ? '#1AAB40' : '#D64550'; }), zeloManterCores: true }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { ticks: { precision: 0 } } } } }, Math.max(220, vv.length * 30 + 60));
    }
    h += '<div class="lo-col" style="margin-top:10px"><h4 style="--c:#0B5CAD">Por categoria<span></span></h4><table><thead><tr><th>Categoria</th><th class="n">Nº</th><th class="n">%</th><th class="n">Média/dia</th><th class="n">Antes</th><th class="n">Variação</th></tr></thead><tbody>' +
      E.cats.map(function (c) { return '<tr><td>' + esc(c.cat) + '</td><td class="n"><b>' + c.total + '</b></td><td class="n">' + pc(c.total, E.tot) + '</td><td class="n">' + n1(dReg ? c.total / dReg : null) + '</td><td class="n">' + c.ant + '</td><td class="n" style="color:' + corVar(c.total, c.ant) + ';font-weight:700">' + varTxt(c.total, c.ant) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    h += '<div class="lo-col" style="margin-top:10px"><h4 style="--c:#0B5CAD">Todos os exames — do mais solicitado ao menos solicitado<span>' + E.lista.length + ' exame(s)</span></h4><table><thead><tr><th>#</th><th>Exame</th><th>Categoria</th><th class="n">Nº</th><th class="n">%</th><th class="n">Média/dia</th><th class="n">Urg.</th><th class="n">Int.</th><th class="n">Antes</th><th class="n">Variação</th></tr></thead><tbody>' +
      E.lista.map(function (l, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(l.exame) + '</td><td class="c">' + esc(l.categoria) + '</td><td class="n"><b>' + l.total + '</b></td><td class="n">' + pc(l.total, E.tot) + '</td><td class="n">' + n1(dReg ? l.total / dReg : null) + '</td><td class="n">' + l.bu + '</td><td class="n">' + l.int + '</td><td class="n">' + l.ant + '</td><td class="n" style="color:' + corVar(l.total, l.ant) + ';font-weight:700">' + varTxt(l.total, l.ant) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    return h;
  }
  function mostrarEstudo(cont, I) {
    if (!cont) return;
    var v = cont.querySelector('[data-lo-estudo]'); if (v) v.remove();
    var h = estudoHTML(I); if (h) cont.insertAdjacentHTML('beforeend', h);
  }
  function estudoPDF(doc, cy, I) {
    var E = estudo(I); if (!E.lista.length) return cy;
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 14, CW = W - 2 * M, dReg = I.diasReg || 0;
    var tit = function (t) { if (cy + 30 > H - 22) { doc.addPage(); cy = 20; } doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(20, 20, 20); doc.text(t.toUpperCase(), M, cy); doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.25); doc.line(M, cy + 1.6, M + CW, cy + 1.6); doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0); cy += 6; };
    var tab = function (o) { o.startY = cy; o.margin = { left: M, right: M }; o.theme = 'grid'; o.styles = Object.assign({ fontSize: 8, cellPadding: 1.8 }, o.styles || {}); doc.autoTable(o); cy = doc.lastAutoTable.finalY + 8; };
    cy += 4;
    tit('Estudo dos exames — ' + (I.rotulo || ''));
    tab({ head: [['Indicador', 'Valor']], zeloGrafico: false, body: [
      ['Exames no período', String(E.tot)], ['Período anterior (' + (I.rotuloAnt || '') + ')', String(E.totAnt)], ['Variação', varTxt(E.tot, E.totAnt)],
      ['Média de exames por dia registado (' + dReg + ' dia(s))', n1(E.mediaReg)], ['Média por dia de calendário (' + (I.diasCal || 0) + ' dia(s))', n1(E.mediaCal)],
      ['Exame mais solicitado', E.lista[0] && E.lista[0].total ? E.lista[0].exame + ' (' + E.lista[0].total + ')' : '—'],
      ['Maior aumento', E.subida ? E.subida.exame + ' ' + varTxt(E.subida.total, E.subida.ant) : '—'], ['Maior descida', E.descida ? E.descida.exame + ' ' + varTxt(E.descida.total, E.descida.ant) : '—']] });
    tit('Por categoria — comparação com o período anterior');
    tab({ head: [['Categoria', 'Nº', '%', 'Média/dia', 'Antes', 'Variação']], body: E.cats.map(function (c) { return [c.cat, String(c.total), pc(c.total, E.tot), n1(dReg ? c.total / dReg : null), String(c.ant), varTxt(c.total, c.ant)]; }) });
    tit('Exames mais solicitados — do maior para o menor');
    tab({ head: [['#', 'Exame', 'Categoria', 'Nº', '%', 'Média/dia', 'Antes', 'Variação']], body: E.lista.map(function (l, i) { return [String(i + 1), l.exame, l.categoria, String(l.total), pc(l.total, E.tot), n1(dReg ? l.total / dReg : null), String(l.ant), varTxt(l.total, l.ant)]; }),
      columnStyles: { 0: { cellWidth: 9 } } });
    return cy;
  }
  window.ZeloLabOrigem = { linhas: linhas, html: html, mostrar: mostrar, prepararPDF: prepararPDF, pdf: pdf, estudo: estudo, estudoHTML: estudoHTML, mostrarEstudo: mostrarEstudo, estudoPDF: estudoPDF };
})();
