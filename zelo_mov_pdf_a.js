// ── ZELO — Movimento Hospitalar: PDF mensal «Modelo A» e painel Power BI ──
// Partilhado pelas 11 páginas de Movimento (as que usam zelo_mov_v2.js).
//
// • PDF mensal na horizontal (Modelo A, escolhido pelo hospital): todos os
//   dias 1–31 em colunas e o movimento em linhas — existência anterior,
//   admitidos (diretos, transferidos), saídos (altas, falecidos < 48 h /
//   > 48 h, transferidos), ficam existindo, nº de camas reais, dias-cama e
//   dias-doente — com o total do mês; por baixo os indicadores hospitalares;
//   na folha seguinte os gráficos Power BI.
//   Ficam existindo = existência anterior + admitidos − saídos (as mesmas
//   contas da página: resolveValue / getExistencia / getExistindo).
// • Os relatórios trimestral, semestral e anual continuam com o PDF de sempre.
// • Painel Power BI no ecrã (por baixo do resumo), para o mês ou o período.
//
// Só lê os dados: não grava nada.
(function () {
  'use strict';
  if (window.ZeloMovPdfA) return;

  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var MES3 = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  var EDIT = ['diretos', 'transferidos_adm', 'altas', 'transferidos_sai', 'menos_48', 'mais_48', 'dia_cama', 'dia_doente'];
  // [id, rótulo, nível] — nível 0 = linha principal, 1 = parcela, 2 = sub-parcela
  var LINHAS = [
    ['existencia', 'Existência anterior', 0], ['admitidos', 'Admitidos', 0], ['diretos', 'Diretos', 1], ['transferidos_adm', 'Transferidos', 1],
    ['saidos', 'Saídos', 0], ['altas', 'Altas / vivos', 1], ['falecidos', 'Falecidos', 1], ['menos_48', '< 48 horas', 2], ['mais_48', '> 48 horas', 2],
    ['transferidos_sai', 'Transferidos', 1], ['existindo', 'Ficam existindo', 0], ['camas', 'N.º de camas reais', 0], ['dia_cama', 'Dias-cama', 0], ['dia_doente', 'Dias-doente', 0]
  ];

  function pronto() { return typeof data !== 'undefined' && typeof currentMonth !== 'undefined' && currentMonth && typeof resolveValue === 'function'; }
  function servico() { var t = document.title.split('—'); return (t[t.length - 1] || '').trim(); }
  function nomeMes(m) { var p = m.split('-'); return MESES[+p[1] - 1] + ' de ' + p[0]; }
  function hojeMes() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function raw(m, id, d) {
    try { var mm = typeof peekMonth === 'function' ? peekMonth(m) : (data[m] || {}); var v = mm[id] ? mm[id][d] : null; if (v === null || v === undefined || v === '') return null; v = parseInt(v, 10); return isNaN(v) ? null : v; } catch (e) { return null; }
  }
  function preenchido(m, d) { return EDIT.some(function (id) { return raw(m, id, d) != null; }); }
  // Dias com valores a mostrar: meses passados = todos; mês atual/futuro =
  // até ao último dia registado (os dias seguintes ainda não aconteceram).
  function diasVisiveis(m) {
    var n = getDaysInMonth(m); if (m < hojeMes()) return n;
    var u = 0; for (var d = 0; d < n; d++) if (preenchido(m, d)) u = d + 1;
    return u;
  }
  function camasDia(m, d) { var v = raw(m, 'dia_cama', d); return v != null && v > 0 ? v : getCapacity(); }
  function valor(id, m, d) {
    if (id === 'camas') return camasDia(m, d);
    if (id === 'dia_cama' || id === 'dia_doente') return raw(m, id, d);
    return resolveValue(id, d, m);
  }

  // Números do mês (iguais aos do ecrã).
  function mes(m) {
    var n = getDaysInMonth(m), vis = diasVisiveis(m), nPre = 0, linhas = {};
    for (var d = 0; d < n; d++) if (preenchido(m, d)) nPre++;
    LINHAS.forEach(function (L) {
      var v = [], soma = 0, conta = 0;
      for (var d = 0; d < 31; d++) {
        if (d >= n || d >= vis) { v.push(null); continue; }
        var x = valor(L[0], m, d); v.push(x);
        if (x != null) { soma += x; conta++; }
      }
      var tot;
      if (L[0] === 'existencia') tot = vis ? getExistencia(0, m) : null;
      else if (L[0] === 'existindo') tot = vis ? getExistindo(vis - 1, m) : null;
      else if (L[0] === 'camas') tot = conta ? Math.round(soma / conta * 10) / 10 : null;
      else tot = soma;
      linhas[L[0]] = { v: v, t: tot };
    });
    var dc = 0, dd = 0, ex = 0, diasDC = 0, sai = 0, ob = 0, m48 = 0;
    for (var e = 0; e < n; e++) {
      var vdc = raw(m, 'dia_cama', e); if (vdc != null) { dc += vdc; diasDC++; }
      dd += raw(m, 'dia_doente', e) || 0; ex += resolveValue('existindo', e, m);
      sai += resolveValue('saidos', e, m); ob += resolveValue('menos_48', e, m) + resolveValue('mais_48', e, m); m48 += resolveValue('menos_48', e, m);
    }
    var den = dc > 0 ? dc : n * getCapacity(), num = dd > 0 ? dd : ex;
    var ind = window.ZeloMovAuto && window.ZeloMovAuto.indicadores ? window.ZeloMovAuto.indicadores({ dc: den, dd: num, dias: diasDC || n, saidos: sai, obitos: ob, ob48: m48 }) : null;
    return { m: m, n: n, vis: vis, nPre: nPre, L: linhas, ind: ind, den: den, num: num };
  }

  function fmt(v, suf) {
    if (window.ZeloMovAuto && window.ZeloMovAuto.fmtInd) return window.ZeloMovAuto.fmtInd(v, suf);
    return v == null || !isFinite(v) ? '—' : v.toFixed(1).replace('.', ',') + (suf === '%' ? '%' : '');
  }
  function indicadoresLista(R) {
    var I = R.ind || {};
    return [
      [fmt(I.taxa, '%'), 'Taxa de ocupação', 'dias-doente ÷ dias-cama × 100'],
      [fmt(I.estadia, ' dias'), 'Demora média (dias)', 'dias-doente ÷ saídos'],
      [fmt(I.rotacao, ''), 'Índice de rotação', 'saídos ÷ camas reais'],
      [fmt(I.intervalo, ' dias'), 'Intervalo de substituição (dias)', '(dias-cama − dias-doente) ÷ saídos'],
      [fmt(I.mortLiquida, '%'), 'Mortalidade líquida', 'óbitos > 48 h ÷ (saídos − óbitos < 48 h)'],
      [fmt(I.mortBruta, '%'), 'Mortalidade bruta', 'óbitos ÷ saídos × 100'],
      [fmt(I.camasReais, ''), 'Média de camas reais', 'dias-cama ÷ dias']
    ];
  }

  // ── Gráficos Power BI (os mesmos no ecrã e no PDF) ──
  function cfgs(months) {
    var P = window.ZeloPBI, G = [], mensal = months.length === 1;
    if (mensal) {
      var m = months[0], n = getDaysInMonth(m), vis = diasVisiveis(m), lab = [], intern = [], ent = [], sai = [], ocup = [];
      for (var d = 0; d < n; d++) {
        lab.push(String(d + 1));
        if (d >= vis) { intern.push(null); ent.push(null); sai.push(null); ocup.push(null); continue; }
        var ex = getExistindo(d, m), cam = camasDia(m, d), ddv = raw(m, 'dia_doente', d);
        intern.push(ex); ent.push(resolveValue('admitidos', d, m)); sai.push(resolveValue('saidos', d, m));
        ocup.push(cam ? Math.round((ddv != null ? ddv : ex) / cam * 1000) / 10 : null);
      }
      G.push({ t: 'Doentes internados por dia (ficam existindo) e camas', largo: true, cfg: { type: 'line', plugins: P && P.linhaRef ? [P.linhaRef(getCapacity(), '#E66C37', 'y', getCapacity() + ' camas')] : [],
        data: { labels: lab, datasets: [{ label: 'Ficam existindo', data: intern, borderColor: '#118DFF', backgroundColor: 'rgba(17,141,255,.15)', fill: true, tension: .25, pointRadius: 2.5, spanGaps: false, zeloManterCores: true }] },
        options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, suggestedMax: getCapacity() + 2, ticks: { precision: 0 } } } } } });
      G.push({ t: 'Admitidos e saídos por dia', largo: true, cfg: { type: 'bar', data: { labels: lab, datasets: [
        { label: 'Admitidos', data: ent, backgroundColor: '#1AAB40', zeloManterCores: true }, { label: 'Saídos', data: sai, backgroundColor: '#E66C37', zeloManterCores: true }] },
        options: { plugins: { legend: { display: true } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } } });
      G.push({ t: 'Taxa de ocupação por dia (%)', largo: true, cfg: { type: 'bar', plugins: P && P.linhaRef ? [P.linhaRef(85, '#D64550', 'y', '85%')] : [],
        data: { labels: lab, datasets: [{ label: 'Ocupação %', data: ocup, backgroundColor: ocup.map(function (v) { return v == null ? '#C8C6C4' : v > 100 ? '#D64550' : v >= 85 ? '#E66C37' : v >= 60 ? '#118DFF' : '#D9B300'; }), zeloManterCores: true }] },
        options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, suggestedMax: 100 } } } } });
    } else {
      var cats = months.map(function (x) { return MES3[+x.split('-')[1] - 1] + ' ' + x.slice(2, 4); });
      G.push({ t: 'Admitidos e saídos por mês', largo: true, cfg: { type: 'bar', data: { labels: cats, datasets: [
        { label: 'Admitidos', data: months.map(function (x) { return sumCategoryInMonth('admitidos', x); }), backgroundColor: '#1AAB40', zeloManterCores: true },
        { label: 'Saídos', data: months.map(function (x) { return sumCategoryInMonth('saidos', x); }), backgroundColor: '#E66C37', zeloManterCores: true }] },
        options: { plugins: { legend: { display: true } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } } });
      G.push({ t: 'Taxa de ocupação por mês (%)', largo: true, cfg: { type: 'bar', plugins: P && P.linhaRef ? [P.linhaRef(85, '#D64550', 'y', '85%')] : [],
        data: { labels: cats, datasets: [{ label: 'Ocupação %', data: months.map(function (x) { var R = mes(x); return R.ind && R.ind.taxa != null ? Math.round(R.ind.taxa * 10) / 10 : null; }), backgroundColor: '#118DFF', zeloManterCores: true }] },
        options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, suggestedMax: 100 } } } } });
    }
    var s = function (id) { return months.reduce(function (a, x) { return a + sumCategoryInMonth(id, x); }, 0); };
    var sv = [s('altas'), s('transferidos_sai'), s('menos_48'), s('mais_48')];
    if (sv.some(Boolean)) G.push({ t: 'Como saíram', cfg: { type: 'doughnut', data: { labels: ['Altas / vivos', 'Transferidos', 'Óbitos < 48 h', 'Óbitos > 48 h'], datasets: [{ data: sv, backgroundColor: ['#1AAB40', '#744EC2', '#D64550', '#6B007B'], borderColor: '#fff', zeloManterCores: true }] }, options: { cutout: '56%', plugins: { legend: { display: true, position: 'right' } } } } });
    var av = [s('diretos'), s('transferidos_adm')];
    if (av.some(Boolean)) G.push({ t: 'Como entraram', cfg: { type: 'doughnut', data: { labels: ['Diretos', 'Transferidos'], datasets: [{ data: av, backgroundColor: ['#118DFF', '#E044A7'], borderColor: '#fff', zeloManterCores: true }] }, options: { cutout: '56%', plugins: { legend: { display: true, position: 'right' } } } } });
    return G;
  }

  // ── Painel no ecrã ──
  var CSS = '.mpa{margin:16px 0}.mpa-h{display:flex;align-items:center;gap:8px;font:800 1rem Inter,Arial,sans-serif;color:#0F172A;margin:6px 0 10px}.mpa-h i{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:8px;background:#0B5CAD;color:#fff;font-style:normal;font-size:.8rem}.mpa-h small{font-weight:600;color:#64748B;font-size:.78rem}' +
    '.mpa-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.mpa-g figure{margin:0;background:#fff;border:1px solid #E2E8F0;border-radius:14px;padding:12px 14px;min-width:0}.mpa-g figure.largo{grid-column:1/-1}.mpa-g figcaption{font:700 .84rem Inter,Arial,sans-serif;color:#334155;margin-bottom:6px}' +
    '.mpa-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}.mpa-k div{background:#fff;border:1px solid #E2E8F0;border-top:4px solid var(--c);border-radius:12px;padding:10px 12px}.mpa-k b{display:block;font:800 1.35rem Inter,Arial,sans-serif;color:#0F172A}.mpa-k span{font:700 .74rem Inter,Arial,sans-serif;color:#475569}.mpa-k small{display:block;font:600 .68rem Inter,Arial,sans-serif;color:#94A3B8;margin-top:2px}' +
    'html[data-zelo-theme="dark"] .mpa-g figure,html[data-zelo-theme="dark"] .mpa-k div{background:#111C2E;border-color:#22324A}html[data-zelo-theme="dark"] .mpa-h,html[data-zelo-theme="dark"] .mpa-g figcaption,html[data-zelo-theme="dark"] .mpa-k b{color:#E2E8F0}html[data-zelo-theme="dark"] .mpa-k span{color:#BFD3EE}' +
    '@media(max-width:760px){.mpa-g{grid-template-columns:1fr}}';
  var CORES_K = ['#118DFF', '#1AAB40', '#744EC2', '#D9B300', '#6B007B', '#D64550', '#E66C37'];
  function painel() {
    if (!pronto() || !window.ZeloPBI) return;
    if (!document.getElementById('mpa-css')) { var st = document.createElement('style'); st.id = 'mpa-css'; st.textContent = CSS; document.head.appendChild(st); }
    var ref = document.getElementById('m2Resumo') || document.querySelector('.table-section'); if (!ref) return;
    var el = document.getElementById('mpaPainel');
    if (!el) { el = document.createElement('div'); el.id = 'mpaPainel'; el.className = 'mpa'; ref.parentNode.insertBefore(el, ref.nextSibling); }
    var months = getPeriodMonths(), mensal = months.length === 1, R = mensal ? mes(months[0]) : null;
    var k = '';
    if (R) k = '<div class="mpa-k">' + indicadoresLista(R).map(function (x, i) { return '<div style="--c:' + CORES_K[i % CORES_K.length] + '"><b>' + x[0] + '</b><span>' + x[1] + '</span><small>' + x[2] + '</small></div>'; }).join('') + '</div>';
    el.innerHTML = '<div class="mpa-h"><i>PBI</i>Painel Power BI<small>' + (mensal ? nomeMes(months[0]) : (typeof getPeriodLabel === 'function' ? getPeriodLabel() : '')) + '</small></div>' + k +
      '<div class="mpa-g">' + cfgs(months).map(function (g) { return '<figure class="' + (g.largo ? 'largo' : '') + '"><figcaption>' + g.t + '</figcaption>' + window.ZeloPBI.marca(g.cfg, g.largo ? 250 : 240) + '</figure>'; }).join('') + '</div>';
  }
  var tPainel = null;
  function pedirPainel() { clearTimeout(tPainel); tPainel = setTimeout(function () { try { painel(); } catch (e) { console.warn('ZELO painel', e); } }, 450); }

  // ── PDF mensal Modelo A ──
  function pdfMensal(imgs) {
    var m = currentMonth, R = mes(m), sv = servico();
    var doc = ZeloPDF.novo({ orientation: 'landscape' });
    var W = doc.internal.pageSize.getWidth(), M = 10, CW = W - 2 * M;
    var titulo = 'Movimento Hospitalar Mensal — ' + sv;
    var y = ZeloPDF.cabecalho(doc, titulo, nomeMes(m) + ' · ' + R.nPre + ' de ' + R.n + ' dias preenchidos');
    doc.setFontSize(8.5); var x = M;
    [['Serviço:', sv], ['Camas do serviço:', String(getCapacity())], ['Mês:', nomeMes(m)], ['Dias preenchidos:', R.nPre + ' de ' + R.n]].forEach(function (p) {
      doc.setFont('helvetica', 'bold'); doc.text(p[0], x, y); var w = doc.getTextWidth(p[0]) + 1.5;
      doc.setFont('helvetica', 'normal'); doc.text(p[1], x + w, y); x += w + doc.getTextWidth(p[1]) + 12;
    });
    y += 4;
    y = ZeloPDF.secao(doc, y, '1. Movimento diário (1 a 31)');
    var nivel = {}; LINHAS.forEach(function (L) { nivel[L[1] + '|' + L[0]] = L[2]; });
    var head = [['Movimento'].concat(Array.from({ length: 31 }, function (_, i) { return String(i + 1); })).concat(['Total'])];
    var body = LINHAS.map(function (L) {
      var r = R.L[L[0]], rot = (L[2] === 2 ? '      ' : L[2] === 1 ? '   ' : '') + L[1];
      var tot = r.t == null ? '' : (L[0] === 'camas' ? String(r.t).replace('.', ',') : String(r.t));
      return [rot].concat(r.v.map(function (v, d) { return d >= R.n ? '' : (v == null ? '' : (v === 0 && L[2] > 0 ? '' : String(v))); })).concat([tot]);
    });
    var colW = (CW - 33 - 13) / 31, cs = { 0: { cellWidth: 33, halign: 'left' } };
    for (var c = 1; c <= 31; c++) cs[c] = { cellWidth: colW, halign: 'center' };
    cs[32] = { cellWidth: 13, halign: 'center', fontStyle: 'bold' };
    y = ZeloPDF.autoTable(doc, {
      head: head, body: body, startY: y, margin: { left: M, right: M }, tamanhoExato: true, theme: 'grid',
      styles: { fontSize: 6.6, cellPadding: { top: 1.1, bottom: 1.1, left: 0.4, right: 0.4 }, halign: 'center', valign: 'middle', lineColor: [60, 60, 60], lineWidth: 0.15, textColor: [20, 20, 20] },
      headStyles: { fontSize: 6.8, fontStyle: 'bold', halign: 'center', fillColor: [240, 240, 240], textColor: [20, 20, 20] },
      columnStyles: cs,
      didParseCell: function (h) {
        if (h.section !== 'body') return;
        var L = LINHAS[h.row.index]; if (!L) return;
        if (h.column.index === 0) h.cell.styles.halign = 'left';
        if (L[2] === 0) h.cell.styles.fontStyle = 'bold';
        if (L[2] === 2) h.cell.styles.fontStyle = 'italic';
        if (L[0] === 'existindo') h.cell.styles.fillColor = [232, 232, 232];
        if (h.column.index > R.n && h.column.index <= 31) h.cell.styles.fillColor = [246, 246, 246];
      }
    });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(80, 80, 80);
    var nota = 'Ficam existindo = existência anterior + admitidos - saídos. Total de «Existência anterior» = a do dia 1; total de «Ficam existindo» = a do último dia registado; total de «N.º de camas reais» = média do mês (dias-cama do dia ou, se vazio, as camas do serviço).' + (R.n < 31 ? ' Os dias ' + (R.n + 1) + (R.n < 30 ? '–31' : '') + ' não existem neste mês.' : '') + (R.vis < R.n ? ' Dias ' + (R.vis + 1) + '–' + R.n + ' ainda sem registo.' : '');
    doc.text(doc.splitTextToSize(nota, CW), M, y - 1.5); doc.setTextColor(0, 0, 0);
    y += 6;
    y = ZeloPDF.secao(doc, y, '2. Indicadores hospitalares do mês');
    var IL = indicadoresLista(R);
    y = ZeloPDF.indicadores(doc, y, IL.map(function (x) { return [x[1], x[0]]; }));
    doc.setFontSize(6.8); doc.setTextColor(90, 90, 90);
    doc.text(doc.splitTextToSize(IL.map(function (x) { return x[1] + ': ' + x[2].replace(/−/g, '-'); }).join('  ·  '), CW), M, y + 1); doc.setTextColor(0, 0, 0);
    var G = (imgs || []).filter(function (g) { return g.img; });
    if (G.length) {
      doc.addPage(); y = 26;
      y = ZeloPDF.secao(doc, y, '3. Painel Power BI');
      var gap = 5, meio = (CW - gap) / 2, col = 0, alt = 0, H = doc.internal.pageSize.getHeight();
      G.forEach(function (g) {
        var w = g.largo ? CW : meio, h = w * g.img.h / g.img.w;
        if (g.largo && col) { y += alt; col = 0; alt = 0; }
        if (!col && y + h + 9 > H - 16) { doc.addPage(); y = 26; }
        var xx = M + (col ? meio + gap : 0);
        doc.setDrawColor(200, 200, 200); doc.setLineWidth(0.2); doc.roundedRect(xx, y, w, h + 7, 1.5, 1.5);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(40, 40, 40); doc.text(g.t, xx + 2.5, y + 4.6);
        try { doc.addImage(g.img.url, 'JPEG', xx + 1, y + 6, w - 2, h, undefined, 'FAST'); } catch (e) {}
        alt = Math.max(alt, h + 10);
        if (g.largo || col) { y += alt; col = 0; alt = 0; } else col = 1;
      });
      doc.setTextColor(0, 0, 0); doc.setFont('helvetica', 'normal');
    }
    ZeloPDF.rodape(doc);
    doc.save(('Movimento_' + sv + '_' + nomeMes(m)).replace(/[^\wÀ-ÿ]+/g, '_') + '.pdf');
    var fb = document.getElementById('feedback'); if (fb) fb.textContent = 'PDF mensal gerado — ' + nomeMes(m);
  }
  function gerarMensal() {
    if (!window.ZeloPDF || !window.jspdf) return false;
    var G = cfgs([currentMonth]);
    if (!window.ZeloPBI || !window.ZeloPBI.imagens) { pdfMensal([]); return true; }
    window.ZeloPBI.imagens(G.map(function (g) { g.cfg.__w = g.largo ? 1400 : 560; g.cfg.__h = g.largo ? 270 : 280; return g.cfg; }), 1100, 300).then(function (im) {
      pdfMensal(G.map(function (g, i) { return { t: g.t, largo: g.largo, img: im[i] }; }));
    }, function () { pdfMensal([]); });
    return true;
  }

  // ── Ligação à página ──
  function ligar() {
    var orig = window.generateReportPDF;
    if (typeof orig === 'function' && !orig.__mpa) {
      var novo = function () {
        if (pronto() && currentView === 'mensal') { try { if (gerarMensal()) return; } catch (e) { console.warn('ZELO PDF Modelo A', e); } }
        return orig.apply(this, arguments);
      };
      novo.__mpa = true; window.generateReportPDF = novo;
      try { generateReportPDF = novo; } catch (e) {}
    }
    var up = window.updateStats;
    if (typeof up === 'function' && !up.__mpa) {
      var nu = function () { var r = up.apply(this, arguments); pedirPainel(); return r; };
      nu.__mpa = true; nu.__m2 = up.__m2; window.updateStats = nu;
      try { updateStats = nu; } catch (e) {}
    }
    pedirPainel();
  }
  // Espera que a página e o zelo_mov_v2.js estejam prontos (o v2 envolve updateStats).
  var tent = 0, iv = setInterval(function () {
    tent++;
    if (pronto() && (window.updateStats && window.updateStats.__m2 || tent > 40)) { clearInterval(iv); ligar(); }
    else if (tent > 120) clearInterval(iv);
  }, 150);

  window.ZeloMovPdfA = { mes: mes, cfgs: cfgs, painel: painel, gerarMensal: gerarMensal, LINHAS: LINHAS };
})();
