// ── ZELO — Bloco Operatório: estudo das cirurgias por especialidade ──
// Para cada período (diário, semanal, mensal, trimestral, semestral, anual):
//   • Urgentes e eletivas por especialidade (qual a especialidade que mais opera)
//   • Género por especialidade (urgentes e eletivas)
//   • Faixa etária por especialidade
//   • Diagnósticos por especialidade, com urgentes/eletivas, género e faixa etária
//   • Diagnósticos mais frequentes no período
// Diagnósticos na forma normal (zelo_diag.js): "HTA" e "Hipertensão arterial"
// contam juntos. Respeita o filtro "Tipo" (Todos / Urgentes / Eletivas).
// Aparece no ecrã (_renderHistReport) e no PDF do período (_buildAndPrintPeriodPDF).
(function () {
  'use strict';
  if (window.ZeloBlocoEstudo) return;
  var FAIXAS = ['0-4', '5-14', '15-24', '25-44', '45-64', '65+'];
  var ROT_FAIXA = { '0-4': '0–4 anos', '5-14': '5–14 anos', '15-24': '15–24 anos', '25-44': '25–44 anos', '45-64': '45–64 anos', '65+': '65+ anos', '?': 'Sem idade' };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pct(a, b) { return b ? (Math.round(a / b * 1000) / 10).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%' : '0,0%'; }
  function faixa(idade) {
    var t = String(idade == null ? '' : idade).toLowerCase().trim();
    if (!t || t === '—' || t === '-') return '?';
    var n = parseFloat(t.replace(',', '.'));
    if (isNaN(n)) return '?';
    if (/m[eê]s|dia|sem/.test(t)) n = 0;            // "3 meses", "10 dias": menos de 1 ano
    if (n < 5) return '0-4'; if (n < 15) return '5-14'; if (n < 25) return '15-24'; if (n < 45) return '25-44'; if (n < 65) return '45-64'; return '65+';
  }
  // "Apendicite aguda [CID K35]; Hérnia inguinal [CID K40]" → ["Apendicite aguda", "Hérnia inguinal"]
  function diagnosticos(texto) {
    var t = String(texto == null ? '' : texto).trim();
    if (!t || t === '—' || t === '-') return ['Sem diagnóstico'];
    var l = t.split(/\s*;\s*|\n/).map(function (x) { return x.replace(/\[\s*CID[^\]]*\]/gi, '').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    if (!l.length) return ['Sem diagnóstico'];
    var vistos = {};
    return l.map(function (x) { return window.ZeloDiag ? (window.ZeloDiag.normalizar(x) || x) : x.charAt(0).toUpperCase() + x.slice(1); })
      .filter(function (x) { var k = window.ZeloDiag ? window.ZeloDiag.chaveTexto(x) : x.toLowerCase(); if (vistos[k]) return false; vistos[k] = 1; return true; });
  }
  function novoC() { return { n: 0, urg: 0, elet: 0, M: 0, F: 0, semSexo: 0, uM: 0, uF: 0, eM: 0, eF: 0, fx: {} }; }
  function contar(c, s, pfx) {
    c.n++; c[pfx]++;
    var sx = s.sexo === 'M' ? 'M' : s.sexo === 'F' ? 'F' : null;
    if (sx) { c[sx]++; c[(pfx === 'urg' ? 'u' : 'e') + sx]++; } else c.semSexo++;
    var f = faixa(s.idade); c.fx[f] = (c.fx[f] || 0) + 1;
  }
  function predominante(fx) {
    var m = null, v = 0; Object.keys(fx || {}).forEach(function (k) { if (k !== '?' && fx[k] > v) { v = fx[k]; m = k; } });
    return m ? ROT_FAIXA[m] : '—';
  }

  // ── Recolha ──
  function calcular(dates, filtro) {
    var porEsp = {}, porDiag = {}, total = novoC(), dias = 0;
    (dates || []).forEach(function (d) {
      var day = typeof window._getStoredDay === 'function' ? window._getStoredDay(d) : null; if (!day) return;
      dias++;
      [['urg', (day.surgeries && day.surgeries.urg) || []], ['elet', (day.surgeries && day.surgeries.elet) || []]].forEach(function (par) {
        var pfx = par[0]; if (filtro && filtro !== 'all' && filtro !== pfx) return;
        par[1].forEach(function (s) {
          if (!s) return;
          var esp = s.esp && s.esp !== '—' ? s.esp : 'Sem especialidade';
          var e = porEsp[esp] || (porEsp[esp] = Object.assign(novoC(), { nome: esp, diags: {} }));
          contar(e, s, pfx); contar(total, s, pfx);
          diagnosticos(s.diag).forEach(function (dg) {
            var x = e.diags[dg] || (e.diags[dg] = Object.assign(novoC(), { nome: dg })); contar(x, s, pfx);
            var g = porDiag[dg] || (porDiag[dg] = Object.assign(novoC(), { nome: dg, esps: {} })); contar(g, s, pfx);
            g.esps[esp] = (g.esps[esp] || 0) + 1;
          });
        });
      });
    });
    var esps = Object.keys(porEsp).map(function (k) { return porEsp[k]; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
    var diags = Object.keys(porDiag).map(function (k) { return porDiag[k]; }).filter(function (d) { return d.nome !== 'Sem diagnóstico'; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
    function maior(campo) { var m = null; esps.forEach(function (e) { if (e[campo] > 0 && (!m || e[campo] > m[campo])) m = e; }); return m; }
    return { esps: esps, diags: diags, total: total, dias: dias, maisTotal: maior('n'), maisUrg: maior('urg'), maisElet: maior('elet'),
      genero: total.M > total.F ? 'Masculino' : total.F > total.M ? 'Feminino' : (total.M ? 'Igual' : '—'), faixaPred: predominante(total.fx), diagTop: diags[0] || null };
  }
  function linhasTabelas(E) {
    var T = E.total;
    var t1 = E.esps.map(function (e) { return [e.nome, e.urg, e.elet, e.n, pct(e.n, T.n), pct(e.urg, e.n)]; });
    t1.push(['TOTAL', T.urg, T.elet, T.n, '100%', pct(T.urg, T.n)]);
    var t2 = E.esps.map(function (e) { return [e.nome, e.uM, e.uF, e.eM, e.eF, e.M, e.F, pct(e.M, e.M + e.F) + ' / ' + pct(e.F, e.M + e.F)]; });
    t2.push(['TOTAL', T.uM, T.uF, T.eM, T.eF, T.M, T.F, pct(T.M, T.M + T.F) + ' / ' + pct(T.F, T.M + T.F)]);
    var t3 = E.esps.map(function (e) { return [e.nome].concat(FAIXAS.map(function (f) { return e.fx[f] || 0; }), [e.fx['?'] || 0, predominante(e.fx)]); });
    t3.push(['TOTAL'].concat(FAIXAS.map(function (f) { return T.fx[f] || 0; }), [T.fx['?'] || 0, predominante(T.fx)]));
    var t5 = E.diags.slice(0, 20).map(function (d, i) {
      var espP = Object.keys(d.esps).sort(function (a, b) { return d.esps[b] - d.esps[a]; })[0] || '—';
      return [i + 1, d.nome, d.n, d.urg, d.elet, d.M, d.F, predominante(d.fx), espP];
    });
    return { t1: t1, t2: t2, t3: t3, t5: t5 };
  }
  function diagsDaEsp(e) {
    return Object.keys(e.diags).map(function (k) { return e.diags[k]; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
  }

  // ── Ecrã ──
  var CSS = '<style id="zbe-css">.zbe{margin-bottom:16px}.zbe h4{margin:18px 0 8px;font-size:.92rem}.zbe .zbe-nota{font-size:.78rem;color:var(--muted,#64748b);margin:0 0 10px}' +
    '.zbe-kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;margin-bottom:6px}.zbe-kpi{border:1px solid var(--border,#e2e8f0);border-left:4px solid var(--c,#0d8fa8);border-radius:10px;padding:10px 12px}' +
    '.zbe-kpi b{display:block;font-size:1.05rem}.zbe-kpi span{font-size:.75rem;color:var(--muted,#64748b)}.zbe-wrap{overflow-x:auto}.zbe table{width:100%;border-collapse:collapse;font-size:.8rem}' +
    '.zbe th,.zbe td{padding:6px 7px;border-bottom:1px solid var(--border,#e2e8f0);text-align:right;white-space:nowrap}.zbe th:first-child,.zbe td:first-child{text-align:left;white-space:normal}' +
    '.zbe th{background:rgba(13,143,168,.08);font-size:.72rem;text-transform:uppercase;letter-spacing:.4px}.zbe tr.tot td{font-weight:800;background:rgba(13,143,168,.05)}.zbe .zbe-esp{margin:14px 0 4px;font-weight:800;font-size:.84rem}</style>';
  // Colunas de texto à esquerda, números à direita.
  function tabelaHtml(cab, linhas) {
    var texto = cab.map(function (c, i) { return linhas.some(function (l) { return l[0] !== 'TOTAL' && typeof l[i] === 'string' && !/^[\d.,%\s\/]+$/.test(l[i]) && l[i] !== '—'; }); });
    var al = function (i) { return texto[i] ? ' style="text-align:left;white-space:normal"' : ''; };
    return '<div class="zbe-wrap"><table><thead><tr>' + cab.map(function (c, i) { return '<th' + al(i) + '>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      linhas.map(function (l) { return '<tr' + (l[0] === 'TOTAL' ? ' class="tot"' : '') + '>' + l.map(function (c, i) { return '<td' + al(i) + '>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function html(dates, filtro) {
    var E = calcular(dates, filtro); if (!E.total.n) return '';
    var L = linhasTabelas(E);
    var tipo = filtro === 'urg' ? ' (só urgentes)' : filtro === 'elet' ? ' (só eletivas)' : '';
    var h = (document.getElementById('zbe-css') ? '' : CSS) + '<div class="card resumo zbe"><div class="card-title">Estudo por especialidade, diagnóstico, faixa etária e género' + esc(tipo) + '</div>';
    h += '<div class="zbe-kpis">' +
      kpi(E.maisTotal ? E.maisTotal.nome + ' (' + E.maisTotal.n + ')' : '—', 'Especialidade que mais operou', '#0d8fa8') +
      kpi(E.maisUrg ? E.maisUrg.nome + ' (' + E.maisUrg.urg + ')' : '—', 'Mais cirurgias urgentes', '#ef4444') +
      kpi(E.maisElet ? E.maisElet.nome + ' (' + E.maisElet.elet + ')' : '—', 'Mais cirurgias eletivas', '#06b6d4') +
      kpi(E.genero + ' (' + E.total.M + ' M · ' + E.total.F + ' F)', 'Género predominante', '#7c3aed') +
      kpi(E.faixaPred, 'Faixa etária predominante', '#d97706') +
      kpi(E.diagTop ? E.diagTop.nome + ' (' + E.diagTop.n + ')' : '—', 'Diagnóstico mais frequente', '#059669') + '</div>';
    h += '<h4>1. Urgentes e eletivas por especialidade</h4>' + tabelaHtml(['Especialidade', 'Urgentes', 'Eletivas', 'Total', '% do total', '% urgentes'], L.t1);
    h += '<h4>2. Género por especialidade</h4>' + tabelaHtml(['Especialidade', 'Urg. M', 'Urg. F', 'Elet. M', 'Elet. F', 'Total M', 'Total F', '% M / % F'], L.t2);
    h += '<h4>3. Faixa etária por especialidade</h4>' + tabelaHtml(['Especialidade'].concat(FAIXAS.map(function (f) { return ROT_FAIXA[f]; }), ['Sem idade', 'Predominante']), L.t3);
    h += '<h4>4. Diagnósticos por especialidade</h4><p class="zbe-nota">Cada diagnóstico com urgentes/eletivas, género e faixa etária predominante.</p>';
    E.esps.forEach(function (e) {
      var ds = diagsDaEsp(e);
      h += '<div class="zbe-esp">' + esc(e.nome) + ' — ' + e.n + ' cirurgia(s) · ' + e.urg + ' urgente(s) · ' + e.elet + ' eletiva(s)</div>' +
        tabelaHtml(['Diagnóstico', 'Total', '%', 'Urgentes', 'Eletivas', 'M', 'F', 'Faixa predominante'], ds.map(function (d) { return [d.nome, d.n, pct(d.n, e.n), d.urg, d.elet, d.M, d.F, predominante(d.fx)]; }));
    });
    if (L.t5.length) h += '<h4>5. Diagnósticos mais frequentes no período</h4>' + tabelaHtml(['#', 'Diagnóstico', 'Total', 'Urgentes', 'Eletivas', 'M', 'F', 'Faixa predominante', 'Especialidade principal'], L.t5);
    return h + '</div>';
  }
  function kpi(v, rot, cor) { return '<div class="zbe-kpi" style="--c:' + cor + '"><b>' + esc(v) + '</b><span>' + esc(rot) + '</span></div>'; }

  // ── PDF (no PDF do período) ──
  function pdf(doc, yy, dates, filtro, sec) {
    var Z = window.ZeloPDF; if (!Z || !Z.autoTable) return { y: yy, sec: sec };
    var E = calcular(dates, filtro); if (!E.total.n) return { y: yy, sec: sec };
    var L = linhasTabelas(E), limpar = function (l) { return l.map(function (r) { return r.map(function (c) { return String(c).replace(/–/g, '-'); }); }); };
    var negrito = function (data) { if (data.section === 'body' && data.row.raw && data.row.raw[0] === 'TOTAL') data.cell.styles.fontStyle = 'bold'; };
    yy = Z.secao(doc, yy, (++sec) + '. Estudo por especialidade — destaques');
    yy = Z.indicadores(doc, yy, [['Mais operou', E.maisTotal ? E.maisTotal.nome + ' (' + E.maisTotal.n + ')' : '-'], ['Mais urgentes', E.maisUrg ? E.maisUrg.nome + ' (' + E.maisUrg.urg + ')' : '-'], ['Mais eletivas', E.maisElet ? E.maisElet.nome + ' (' + E.maisElet.elet + ')' : '-']]);
    yy = Z.indicadores(doc, yy, [['Género predominante', E.genero + ' (' + E.total.M + 'M/' + E.total.F + 'F)'], ['Faixa predominante', E.faixaPred.replace(/–/g, '-')], ['Diagnóstico mais frequente', E.diagTop ? E.diagTop.nome + ' (' + E.diagTop.n + ')' : '-']]);
    yy = Z.secao(doc, yy, (++sec) + '. Urgentes e eletivas por especialidade');
    yy = Z.autoTable(doc, { startY: yy, head: [['Especialidade', 'Urgentes', 'Eletivas', 'Total', '% do total', '% urgentes']], body: limpar(L.t1) });
    yy = Z.secao(doc, yy, (++sec) + '. Género por especialidade');
    yy = Z.autoTable(doc, { startY: yy, head: [['Especialidade', 'Urg. M', 'Urg. F', 'Elet. M', 'Elet. F', 'Total M', 'Total F', '% M / % F']], body: limpar(L.t2), styles: { fontSize: 9 }, headStyles: { fontSize: 9 } });
    yy = Z.secao(doc, yy, (++sec) + '. Faixa etária por especialidade');
    yy = Z.autoTable(doc, { startY: yy, head: [['Especialidade'].concat(FAIXAS, ['S/ idade', 'Predom.'])], body: limpar(L.t3).map(function (r) { r[r.length - 1] = r[r.length - 1].replace(' anos', ''); return r; }), styles: { fontSize: 8 }, headStyles: { fontSize: 8 } });
    yy = Z.secao(doc, yy, (++sec) + '. Diagnósticos por especialidade');
    var corpo = [];
    E.esps.forEach(function (e) {
      corpo.push([{ content: e.nome + ' — ' + e.n + ' cirurgia(s): ' + e.urg + ' urgente(s), ' + e.elet + ' eletiva(s)', colSpan: 8, styles: { fontStyle: 'bold', fillColor: [232, 239, 252] } }]);
      diagsDaEsp(e).forEach(function (d) { corpo.push([d.nome, d.n, pct(d.n, e.n), d.urg, d.elet, d.M, d.F, predominante(d.fx).replace(/–/g, '-').replace(' anos', '')]); });
    });
    yy = Z.autoTable(doc, { startY: yy, head: [['Diagnóstico', 'Total', '%', 'Urg.', 'Elet.', 'M', 'F', 'Faixa predom.']], body: corpo, styles: { fontSize: 8 }, headStyles: { fontSize: 8 } });
    if (L.t5.length) {
      yy = Z.secao(doc, yy, (++sec) + '. Diagnósticos mais frequentes no período');
      yy = Z.autoTable(doc, { startY: yy, head: [['#', 'Diagnóstico', 'Total', 'Urg.', 'Elet.', 'M', 'F', 'Faixa predom.', 'Especialidade']], body: limpar(L.t5).map(function (r) { r[7] = r[7].replace(' anos', ''); return r; }), styles: { fontSize: 8 }, headStyles: { fontSize: 8 } });
    }
    return { y: yy, sec: sec };
  }

  window.ZeloBlocoEstudo = { calcular: calcular, html: html, pdf: pdf, faixa: faixa, diagnosticos: diagnosticos };
})();
