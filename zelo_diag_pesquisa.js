// ── ZELO — Pesquisa de um diagnóstico no período do relatório ──
// Em cada relatório (diário, semanal, mensal, trimestral, semestral, anual):
// escreve-se o nome de uma doença e aparece o n.º de casos, a frequência
// (% e posição entre todos os diagnósticos do período), o género, a faixa
// etária, a evolução no período e um pequeno estudo com as conclusões.
// O mesmo diagnóstico escrito de outra forma conta como um só (ZeloDiag) e,
// quando há CID, o mesmo CID junta-se.
//
// Cada página dá os dados do período com:
//   ZeloDiagPesquisa.montar(elemento, function () { return {
//     itens: [{ nome, cid?, n?, sexo: 'M'|'F'|null, faixa: 'rótulo'|null, data: 'AAAA-MM-DD'|null, grupo?: 'Entradas' }],
//     faixas: ['0–14 anos', …], periodo: 'Novembro de 2026', dias: 30, grupos?: ['Entradas', …], notaSemGF?: 'texto'
//   }; });
(function () {
  'use strict';
  if (window.ZeloDiagPesquisa) return;
  var estado = {};   // por elemento (id): o que foi escrito
  var seq = 0;

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function semAcento(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
  function norm(nome) { var n = String(nome || '').trim(); if (n && window.ZeloDiag) n = window.ZeloDiag.normalizar(n) || n; return n; }
  function chave(nome) { return window.ZeloDiag && window.ZeloDiag.chaveTexto ? window.ZeloDiag.chaveTexto(nome) : semAcento(nome); }
  function n1(v) { return (Math.round(v * 10) / 10).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function pct(a, b) { return b ? n1(a / b * 100) + '%' : '—'; }
  function fmtD(s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : ''; }

  // Agrupa todos os itens do período por diagnóstico (sem repetidos).
  function agrupar(itens) {
    var g = {}, ordem = [];
    itens.forEach(function (x) {
      var nome = norm(x.nome); if (!nome) return;
      var k = chave(nome), o = g[k];
      if (!o) { o = g[k] = { k: k, nomes: {}, cids: {}, itens: [], n: 0 }; ordem.push(k); }
      var v = Number(x.n) > 0 ? Number(x.n) : 1;
      o.n += v; o.nomes[nome] = (o.nomes[nome] || 0) + v;
      var cid = String(x.cid || '').trim().toUpperCase(); if (cid && cid !== '—') o.cids[cid] = (o.cids[cid] || 0) + v;
      o.itens.push(x);
    });
    var top = function (m) { return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; })[0] || ''; };
    var porCid = {};
    ordem.forEach(function (k) { var c = top(g[k].cids); if (c) (porCid[c] = porCid[c] || []).push(k); });
    Object.keys(porCid).forEach(function (c) {
      var ks = porCid[c]; if (ks.length < 2) return;
      ks.sort(function (a, b) { return g[b].n - g[a].n; });
      var al = g[ks[0]];
      ks.slice(1).forEach(function (k) { var o = g[k]; al.n += o.n; al.itens = al.itens.concat(o.itens); Object.keys(o.nomes).forEach(function (nm) { al.nomes[nm] = (al.nomes[nm] || 0) + o.nomes[nm]; }); Object.keys(o.cids).forEach(function (cc) { al.cids[cc] = (al.cids[cc] || 0) + o.cids[cc]; }); delete g[k]; });
    });
    return Object.keys(g).map(function (k) { var o = g[k]; o.nome = top(o.nomes); o.cid = top(o.cids); o.variantes = Object.keys(o.nomes); return o; })
      .sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
  }
  // Diagnósticos que correspondem ao que foi escrito (igual, ou contém).
  function procurar(lista, q) {
    var qn = norm(q), qk = chave(qn), qs = semAcento(q);
    if (!qs) return { exatos: [], parciais: [] };
    var exatos = lista.filter(function (o) { return o.k === qk || semAcento(o.cid) === qs || o.variantes.some(function (v) { return semAcento(v) === qs; }); });
    var parciais = lista.filter(function (o) { return exatos.indexOf(o) < 0 && (semAcento(o.nome).indexOf(qs) >= 0 || o.variantes.some(function (v) { return semAcento(v).indexOf(qs) >= 0; }) || (o.cid && semAcento(o.cid).indexOf(qs) === 0)); });
    return { exatos: exatos, parciais: parciais };
  }

  function estudo(sel, D, lista, totalCasos) {
    var itens = [].concat.apply([], sel.map(function (o) { return o.itens; }));
    var n = sel.reduce(function (a, o) { return a + o.n; }, 0);
    var nome = sel.length === 1 ? sel[0].nome : sel.map(function (o) { return o.nome; }).join(' + ');
    var pos = sel.length === 1 ? lista.indexOf(sel[0]) + 1 : null;
    var M = 0, F = 0, N = 0, fx = {}, porData = {}, porGrupo = {}, semFx = 0;
    itens.forEach(function (x) {
      var v = Number(x.n) > 0 ? Number(x.n) : 1, s = x.sexo === 'M' || x.sexo === 'F' ? x.sexo : 'N';
      if (s === 'M') M += v; else if (s === 'F') F += v; else N += v;
      var f = x.faixa || null; if (f) { fx[f] = fx[f] || { M: 0, F: 0, N: 0, T: 0 }; fx[f][s] += v; fx[f].T += v; } else semFx += v;
      if (x.data) porData[x.data] = (porData[x.data] || 0) + v;
      if (x.grupo) porGrupo[x.grupo] = (porGrupo[x.grupo] || 0) + v;
    });
    var faixas = (D.faixas || []).concat(Object.keys(fx).filter(function (f) { return (D.faixas || []).indexOf(f) < 0; }));
    var fxTop = faixas.slice().sort(function (a, b) { return ((fx[b] || {}).T || 0) - ((fx[a] || {}).T || 0); })[0];
    var datas = Object.keys(porData).sort(), diaMax = datas.slice().sort(function (a, b) { return porData[b] - porData[a] || a.localeCompare(b); })[0];
    var dias = D.dias || datas.length || 1;
    // Conclusões
    var C = [];
    C.push('<b>' + n.toLocaleString('pt-PT') + '</b> caso(s) de <b>' + esc(nome) + '</b> em ' + esc(D.periodo || 'período') + ' — ' + pct(n, totalCasos) + ' de todos os diagnósticos' + (pos ? ' (' + pos + '.º mais frequente de ' + lista.length + ')' : '') + '.');
    if (M + F && M === F) C.push('Igual número de homens e mulheres (' + M + ' e ' + F + ').');
    else if (M + F) C.push('Predomina o sexo <b>' + (M >= F ? 'masculino' : 'feminino') + '</b>: ' + (M >= F ? M : F) + ' de ' + (M + F) + ' com género registado (' + pct(M >= F ? M : F, M + F) + ')' + (M && F ? '; razão M:F = ' + n1(M / F) + ':1' : '') + '.');
    if (fxTop && fx[fxTop] && fx[fxTop].T) C.push('Faixa etária com mais casos: <b>' + esc(fxTop) + '</b> (' + fx[fxTop].T + ', ' + pct(fx[fxTop].T, n - semFx) + ' dos casos com idade).');
    if (diaMax) C.push('Média de <b>' + n1(n / dias) + '</b> caso(s) por dia; dia com mais casos: <b>' + fmtD(diaMax) + '</b> (' + porData[diaMax] + '); ' + datas.length + ' dia(s) com casos.');
    if (N || semFx) C.push('<span class="zdp-mut">' + (N ? N + ' caso(s) sem género registado. ' : '') + (semFx ? semFx + ' caso(s) sem faixa etária. ' : '') + esc(D.notaSemGF || '') + '</span>');
    var h = '<div class="zdp-res"><div class="zdp-kpis">' +
      '<div><b>' + n.toLocaleString('pt-PT') + '</b><span>casos</span></div>' +
      '<div><b>' + pct(n, totalCasos) + '</b><span>frequência · ' + (pos ? pos + '.º de ' + lista.length : sel.length + ' diagnósticos') + '</span></div>' +
      '<div><b>' + n1(n / dias) + '</b><span>por dia · ' + datas.length + ' dia(s) com casos</span></div>' +
      '<div><b class="m">' + M + '</b><span>masculino · ' + pct(M, M + F) + '</span></div>' +
      '<div><b class="f">' + F + '</b><span>feminino · ' + pct(F, M + F) + '</span></div></div>' +
      '<ul class="zdp-conc">' + C.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ul>';
    // Faixa × género
    if (faixas.length) h += '<h5>Por faixa etária e género</h5><div class="zdp-wrap"><table class="zdp-t"><thead><tr><th>Faixa etária</th><th>M</th><th>F</th>' + (N ? '<th>s/ gén.</th>' : '') + '<th>Total</th><th>%</th></tr></thead><tbody>' +
      faixas.map(function (f) { var q = fx[f] || { M: 0, F: 0, N: 0, T: 0 }; return '<tr' + (q.T ? (f === fxTop ? ' class="top"' : '') : ' class="zero"') + '><td>' + esc(f) + '</td><td>' + q.M + '</td><td>' + q.F + '</td>' + (N ? '<td>' + q.N + '</td>' : '') + '<td><b>' + q.T + '</b></td><td>' + pct(q.T, n) + '</td></tr>'; }).join('') +
      (semFx ? '<tr class="zero"><td>Sem faixa etária</td><td colspan="' + (N ? 3 : 2) + '"></td><td><b>' + semFx + '</b></td><td>' + pct(semFx, n) + '</td></tr>' : '') +
      '<tr class="tot"><td>Total</td><td>' + M + '</td><td>' + F + '</td>' + (N ? '<td>' + N + '</td>' : '') + '<td>' + n + '</td><td>100%</td></tr></tbody></table></div>';
    // Por grupo
    var gk = (D.grupos || Object.keys(porGrupo)).filter(function (g) { return porGrupo[g]; });
    if (gk.length > 1 || (gk.length === 1 && D.grupos)) h += '<h5>Por tipo</h5><div class="zdp-wrap"><table class="zdp-t"><thead><tr>' + gk.map(function (g) { return '<th>' + esc(g) + '</th>'; }).join('') + '</tr></thead><tbody><tr>' + gk.map(function (g) { return '<td><b>' + porGrupo[g] + '</b></td>'; }).join('') + '</tr></tbody></table></div>';
    // Evolução no período
    if (datas.length > 1) {
      var lab = datas, val = datas.map(function (d) { return porData[d]; });
      if (datas.length > 62) { var pm = {}; datas.forEach(function (d) { var m = d.slice(0, 7); pm[m] = (pm[m] || 0) + porData[d]; }); lab = Object.keys(pm).sort(); val = lab.map(function (m) { return pm[m]; }); lab = lab.map(function (m) { return m.slice(5, 7) + '/' + m.slice(0, 4); }); }
      else lab = lab.map(function (d) { return d.slice(8, 10) + '/' + d.slice(5, 7); });
      h += '<h5>Evolução no período</h5>' + (window.ZeloPBI ? window.ZeloPBI.marca({ type: 'bar', data: { labels: lab, datasets: [{ label: nome, data: val }] } }, 200) : '');
    }
    if (sel.length === 1 && sel[0].variantes.length > 1) h += '<p class="zdp-mut">Escrito no registo como: ' + sel[0].variantes.map(esc).join(' · ') + ' — contado como um só diagnóstico.</p>';
    return h + '</div>';
  }

  function desenhar(el) {
    var st = estado[el.id] || (estado[el.id] = { q: '', escolha: null });
    var D = {}; try { D = el.__zdpObter() || {}; } catch (e) { D = {}; }
    var lista = agrupar(D.itens || []), total = lista.reduce(function (a, o) { return a + o.n; }, 0);
    var dl = 'zdp-dl-' + el.id;
    var cab = '<div class="zdp-cab"><label class="zdp-q"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input type="search" list="' + dl + '" data-zdp-q placeholder="Escreva o nome de uma doença ou o CID…" value="' + esc(st.q) + '" autocomplete="off" aria-label="Pesquisar diagnóstico"></label>' +
      '<span class="zdp-per">' + esc(D.periodo || '') + ' · ' + lista.length + ' diagnóstico(s) · ' + total.toLocaleString('pt-PT') + ' caso(s)</span></div>' +
      '<datalist id="' + dl + '">' + lista.slice(0, 400).map(function (o) { return '<option value="' + esc(o.nome) + '">' + o.n + ' caso(s)</option>'; }).join('') + '</datalist>';
    var corpo = '';
    if (!lista.length) corpo = '<p class="zdp-mut">Sem diagnósticos registados neste período.</p>';
    else if (!st.q.trim()) corpo = '<p class="zdp-mut">Mais frequentes: ' + lista.slice(0, 8).map(function (o) { return '<button type="button" class="zdp-chip" data-zdp-esc="' + esc(o.nome) + '">' + esc(o.nome) + ' <small>' + o.n + '</small></button>'; }).join(' ') + '</p>';
    else {
      var R = procurar(lista, st.q), sel;
      if (st.escolha) sel = lista.filter(function (o) { return o.k === st.escolha; });
      if (!sel || !sel.length) sel = R.exatos.length ? R.exatos : R.parciais.length === 1 ? R.parciais : null;
      var outros = R.parciais.filter(function (o) { return !sel || sel.indexOf(o) < 0; });
      if (sel && sel.length) corpo = estudo(sel, D, lista, total);
      else if (R.parciais.length) corpo = '<p class="zdp-mut">' + R.parciais.length + ' diagnóstico(s) contêm «' + esc(st.q) + '» — escolha um:</p>';
      else corpo = '<p class="zdp-mut">Nenhum caso de «' + esc(st.q) + '» neste período.</p>';
      if (outros.length) corpo += '<p class="zdp-mut">' + (sel ? 'Também contêm «' + esc(st.q) + '»: ' : '') + outros.slice(0, 20).map(function (o) { return '<button type="button" class="zdp-chip" data-zdp-k="' + esc(o.k) + '">' + esc(o.nome) + ' <small>' + o.n + '</small></button>'; }).join(' ') + '</p>';
    }
    var a = document.activeElement, foco = a && a.hasAttribute && a.hasAttribute('data-zdp-q') && el.contains(a), pos = foco ? a.selectionStart : null;
    el.innerHTML = cab + '<div class="zdp-corpo">' + corpo + '</div>';
    if (foco) { var i = el.querySelector('[data-zdp-q]'); i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) {} }
    if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(el); } catch (e) {}
  }
  function montar(el, obter) {
    if (!el) return;
    if (!el.id) el.id = 'zdp' + (++seq);
    el.__zdpObter = obter; el.classList.add('zdp');
    if (!el.__zdpLigado) {
      el.__zdpLigado = true;
      var t = null;
      el.addEventListener('input', function (e) { if (!e.target.hasAttribute('data-zdp-q')) return; var st = estado[el.id]; st.q = e.target.value; st.escolha = null; clearTimeout(t); t = setTimeout(function () { desenhar(el); }, 250); });
      el.addEventListener('click', function (e) {
        var c = e.target.closest('[data-zdp-esc],[data-zdp-k]'); if (!c) return;
        var st = estado[el.id];
        if (c.dataset.zdpEsc) { st.q = c.dataset.zdpEsc; st.escolha = null; } else { st.escolha = c.dataset.zdpK; st.q = c.textContent.replace(/\s*\d+\s*$/, '').trim(); }
        desenhar(el);
      });
    }
    desenhar(el);
  }

  var css = document.createElement('style');
  css.textContent = [
    '.zdp{display:block;padding:12px 16px 16px}.zdp-cab{display:flex;flex-wrap:wrap;gap:10px;align-items:center}',
    '.zdp-q{flex:1 1 320px;display:flex;align-items:center;gap:8px;height:44px;border:1.5px solid #CBD5E1;border-radius:12px;padding:0 12px;background:#fff}',
    '.zdp-q:focus-within{border-color:#0B5CAD;box-shadow:0 0 0 3px rgba(11,92,173,.15)}.zdp-q svg{width:18px;height:18px;fill:none;stroke:#64748B;stroke-width:2;stroke-linecap:round;flex:none}',
    '.zdp-q input{border:0;outline:0;flex:1;min-width:0;font:500 .95rem Inter,Arial,sans-serif;background:transparent;color:#0F172A;height:40px}',
    '.zdp-per{font:600 .78rem Inter,Arial,sans-serif;color:#64748B}.zdp-mut{font-size:.82rem;color:#64748B;margin:10px 0 0}',
    '.zdp-chip{border:1px solid #D7E2F0;background:#F4F8FD;color:#0B5CAD;border-radius:999px;padding:4px 10px;margin:3px 2px;font:600 .78rem Inter,Arial,sans-serif;cursor:pointer}.zdp-chip small{color:#64748B;font-weight:700}',
    '.zdp-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:14px 0 6px}.zdp-kpis div{border:1px solid #E3E8F0;border-radius:12px;padding:10px 12px;min-width:0}',
    '.zdp-kpis b{display:block;font:800 1.35rem Inter,Arial,sans-serif;color:#0F172A}.zdp-kpis b.m{color:#1D4ED8}.zdp-kpis b.f{color:#BE185D}.zdp-kpis span{font-size:.74rem;color:#64748B}',
    '.zdp-conc{margin:8px 0 4px;padding-left:18px;font-size:.86rem;line-height:1.55;color:#1F2937}.zdp h5{font:800 .7rem Inter,Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:#475569;margin:14px 0 6px}',
    '.zdp-wrap{overflow-x:auto}.zdp-t{width:100%;border-collapse:collapse;font:500 .84rem Inter,Arial,sans-serif}.zdp-t th{background:#E9EEF4;color:#3E5C87;text-align:left;padding:7px 10px;font-size:.66rem;letter-spacing:.06em;text-transform:uppercase}',
    '.zdp-t td{padding:7px 10px;border-bottom:1px solid #EEF2F7;color:#1F2937}.zdp-t tr.top td{background:#FFF7E6}.zdp-t tr.zero td{color:#94A3B8}.zdp-t tr.tot td{font-weight:800;background:#F1F5F9}',
    'html[data-zelo-theme="dark"] .zdp-q{background:#0F1828;border-color:#2A3A55}html[data-zelo-theme="dark"] .zdp-q input{color:#E6ECF5}html[data-zelo-theme="dark"] .zdp-kpis div{border-color:#1F2A3D}',
    'html[data-zelo-theme="dark"] .zdp-kpis b,html[data-zelo-theme="dark"] .zdp-conc,html[data-zelo-theme="dark"] .zdp-t td{color:#E6ECF5}html[data-zelo-theme="dark"] .zdp-t th{background:#1B2638;color:#BFD3EE}',
    'html[data-zelo-theme="dark"] .zdp-t tr.tot td{background:#0F1828}html[data-zelo-theme="dark"] .zdp-t tr.top td{background:#2A1C10}html[data-zelo-theme="dark"] .zdp-chip{background:#16263C;border-color:#24406A;color:#7DB1EA}',
    '@media (max-width:760px){.zdp-kpis{grid-template-columns:1fr 1fr}}'
  ].join('\n');
  (document.head || document.documentElement).appendChild(css);

  window.ZeloDiagPesquisa = { montar: montar, atualizar: function (el) { if (el && el.__zdpObter) desenhar(el); }, agrupar: agrupar };
})();
