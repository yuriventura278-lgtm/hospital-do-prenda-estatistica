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
  window.ZeloLabOrigem = { linhas: linhas, html: html, mostrar: mostrar, prepararPDF: prepararPDF, pdf: pdf };
})();
