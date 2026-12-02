// ── ZELO — Procedimentos de Enfermagem: «Quem preencheu» ──
// Novo relatório em todas as páginas de procedimentos (cada serviço e Geral).
// Para cada dia do mês escolhido mostra, por serviço:
//   • quem preencheu primeiro e a que hora (1.ª gravação do dia);
//   • quem fez a última alteração e a que hora; nº de gravações;
//   • a ordem dos serviços nesse dia — qual o serviço que preencheu primeiro;
//   • os serviços que ainda não preencheram.
// E um resumo do mês: quantas vezes cada serviço foi o 1.º a preencher, dias
// preenchidos e hora média do 1.º preenchimento.
// Fonte: o histórico de gravações que cada página já escreve no servidor
// (registos_enf/<serviço>/<dia>/historico — nome e hora de cada gravação);
// nos dias sem histórico usa o autor guardado no dia (criadoPor / _ts).
// Só lê: não grava nada no servidor. Dias com mais de 7 dias já preenchidos ficam em cache
// neste computador para não voltar a pedir (internet lenta).
(function () {
  'use strict';
  if (window.__zeloProcQuem) return;
  window.__zeloProcQuem = true;

  var SERVICOS = [
    ['banco_urgencia', 'Banco de Urgência'], ['bloco_operatorio', 'Bloco Operatório'], ['cirurgia', 'Cirurgia Geral'],
    ['consulta_externa', 'Consulta Externa'], ['hospital_dia', 'Hospital de Dia'], ['maxilo_facial', 'Maxilo-Facial'],
    ['medicina_homem', 'Medicina Homem'], ['medicina_mulher', 'Medicina Mulher'], ['nefrologia', 'Nefrologia'],
    ['neurocirurgia', 'Neurocirurgia'], ['ortopedia', 'Ortopedia'], ['uci_intermedio', 'UCI / Cuidados Intermédios'],
    ['geral', 'Página Geral']
  ];
  var NOME = {}; SERVICOS.forEach(function (s) { NOME[s[0]] = s[1]; });
  var CACHE = 'zeloProcQuem_v1';
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  function slugAtual() { try { return FB_SLUG; } catch (e) { return null; } }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dois(n) { if (typeof window.zeloDoisNomes === 'function') return window.zeloDoisNomes(n); var p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[p.length - 1] : (p[0] || ''); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hojeISO() { return iso(new Date()); }
  function hora(ts) { var d = new Date(ts); return isNaN(d) ? '—' : String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  // hora; se a gravação foi noutro dia, junta a data (ex.: 02/12 08:10)
  function quando(ts, dia) { var d = new Date(ts); if (isNaN(d)) return '—'; var dd = iso(d); return (dd !== dia ? dd.slice(8, 10) + '/' + dd.slice(5, 7) + ' ' : '') + hora(ts); }
  function minutosDoDia(ts) { var d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); }
  function hm(min) { if (min == null || isNaN(min)) return '—'; min = Math.round(min); return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); }

  // Atraso = tempo desde o início do dia (00:00) até à 1.ª gravação desse dia.
  function atrasoMin(ts, dia) { return Math.max(0, Math.round((Date.parse(ts) - new Date(dia + 'T00:00:00').getTime()) / 60000)); }
  function atrasoTxt(min) { if (min == null || isNaN(min)) return '—'; min = Math.round(min); var d = Math.floor(min / 1440), r = min % 1440; return d === 0 ? hm(r) + ' (no dia)' : '+' + d + ' d ' + hm(r); }
  // média do atraso como duração (ex.: 6 h 55 · 1 d 4 h)
  function durTxt(min) { if (min == null || isNaN(min)) return '—'; min = Math.round(min); var d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60; return d ? d + ' d ' + h + ' h' : h + ' h ' + String(m).padStart(2, '0'); }
  function corAtraso(min) { return min == null ? '#C8C6C4' : min <= 12 * 60 ? '#1AAB40' : min <= 24 * 60 ? '#D9B300' : min <= 48 * 60 ? '#E66C37' : '#D64550'; }
  function lerCache() { try { return JSON.parse(localStorage.getItem(CACHE) || '{}') || {}; } catch (e) { return {}; } }
  function gravarCache(c) { try { localStorage.setItem(CACHE, JSON.stringify(c)); } catch (e) {} }

  // Info de um serviço num dia: { p: {nome, ts}, u: {nome, ts}, n, nomes[] } ou null (não preencheu)
  async function infoDia(slug, dia) {
    var get = window.__fbGet; if (typeof get !== 'function') return undefined;
    var base = 'registos_enf/' + slug + '/' + dia, h = null;
    try { h = await get(base + '/historico'); } catch (e) { return undefined; }
    var L = [];
    if (h && typeof h === 'object') Object.keys(h).forEach(function (k) { var x = h[k]; if (x && x.ts && !isNaN(Date.parse(x.ts))) L.push({ nome: dois(x.nome || 'Utilizador'), ts: x.ts }); });
    if (!L.length) {
      // dia gravado antes de haver histórico: autor guardado no próprio dia
      try {
        var cp = await get(base + '/snapshot/raw/criadoPor'), t = await get(base + '/snapshot/raw/_ts');
        var ts = typeof t === 'number' ? new Date(t).toISOString() : (t && !isNaN(Date.parse(t)) ? t : null);
        if (ts) L.push({ nome: dois((cp && cp.nome) || 'Não registado'), ts: ts, semHist: true });
      } catch (e) {}
    }
    if (!L.length) return null;
    L.sort(function (a, b) { return a.ts.localeCompare(b.ts); });
    var nomes = []; L.forEach(function (x) { if (nomes.indexOf(x.nome) === -1) nomes.push(x.nome); });
    return { p: L[0], u: L[L.length - 1], n: L.length, nomes: nomes, aprox: !!L[0].semHist };
  }

  // Lê o mês inteiro (todos os serviços), com no máx. 10 pedidos ao mesmo tempo.
  async function lerMes(mes, progresso) {
    var p = mes.split('-'), n = new Date(+p[0], +p[1], 0).getDate(), hoje = hojeISO(), dias = [];
    for (var d = 1; d <= n; d++) { var dd = mes + '-' + String(d).padStart(2, '0'); if (dd <= hoje) dias.push(dd); }
    var cache = lerCache(), limite = iso(new Date(Date.now() - 7 * 86400000)), tarefas = [], R = {};
    dias.forEach(function (dd) { R[dd] = {}; SERVICOS.forEach(function (s) { tarefas.push([s[0], dd]); }); });
    var feitas = 0, falhas = 0, i = 0;
    async function trabalhador() {
      while (i < tarefas.length) {
        var t = tarefas[i++], k = t[0] + '|' + t[1];
        if (t[1] < limite && Object.prototype.hasOwnProperty.call(cache, k)) { R[t[1]][t[0]] = cache[k]; }
        else {
          var v = await infoDia(t[0], t[1]);
          if (v === undefined) falhas++;
          else { R[t[1]][t[0]] = v; if (t[1] < limite && v) cache[k] = v; }
        }
        feitas++; if (progresso && feitas % 20 === 0) progresso(feitas, tarefas.length);
      }
    }
    var ts = []; for (var w = 0; w < 10; w++) ts.push(trabalhador());
    await Promise.all(ts);
    gravarCache(cache);
    return { mes: mes, dias: dias, R: R, falhas: falhas };
  }

  function analisar(M) {
    var rank = {}; SERVICOS.forEach(function (s) { rank[s[0]] = { primeiro: 0, dias: 0, somaMin: 0, nMin: 0, gravacoes: 0, atrasos: [], noDia: 0, seguinte: 0, depois: 0 }; });
    var porDia = M.dias.map(function (dd) {
      var feitos = SERVICOS.filter(function (s) { return M.R[dd][s[0]]; }).map(function (s) { return { slug: s[0], i: M.R[dd][s[0]] }; })
        .sort(function (a, b) { return a.i.p.ts.localeCompare(b.i.p.ts); });
      var falta = SERVICOS.filter(function (s) { return s[0] !== 'geral' && M.R[dd][s[0]] === null; }).map(function (s) { return s[0]; });
      feitos.forEach(function (f, pos) {
        var r = rank[f.slug]; r.dias++; r.gravacoes += f.i.n;
        if (pos === 0) r.primeiro++;
        if (iso(new Date(f.i.p.ts)) === dd) { r.somaMin += minutosDoDia(f.i.p.ts); r.nMin++; }
        var a = atrasoMin(f.i.p.ts, dd); f.atraso = a; r.atrasos.push(a);
        if (a < 1440) r.noDia++; else if (a < 2880) r.seguinte++; else r.depois++;
      });
      return { dia: dd, feitos: feitos, falta: falta };
    });
    var lista = SERVICOS.map(function (s) {
      var r = rank[s[0]], at = r.atrasos.slice().sort(function (a, b) { return a - b; });
      var med = at.length ? at.reduce(function (a, b) { return a + b; }, 0) / at.length : null;
      return { slug: s[0], nome: s[1], primeiro: r.primeiro, dias: r.dias, semRegisto: M.dias.length - r.dias, media: r.nMin ? r.somaMin / r.nMin : null, gravacoes: r.gravacoes,
        atraso: med, rapido: at.length ? at[0] : null, lento: at.length ? at[at.length - 1] : null, noDia: r.noDia, seguinte: r.seguinte, depois: r.depois };
    })
      .filter(function (x) { return x.slug !== 'geral' || x.dias; })
      // do mais rápido (menor atraso médio) para o mais atrasado; sem registo no fim
      .sort(function (a, b) { return (a.atraso == null ? 1e12 : a.atraso) - (b.atraso == null ? 1e12 : b.atraso) || b.dias - a.dias || a.nome.localeCompare(b.nome, 'pt'); });
    return { porDia: porDia, ranking: lista };
  }

  // ── Ecrã ──
  var CSS = '.pq-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:4px 0 14px}.pq-k div{background:var(--surface,#fff);border:1px solid var(--border,#E2E8F0);border-top:4px solid var(--c);border-radius:10px;padding:10px 12px}.pq-k b{display:block;font:800 1.15rem Inter,Arial,sans-serif;color:var(--text,#0F172A)}.pq-k span{font:600 .72rem Inter,Arial,sans-serif;color:var(--muted,#64748B)}' +
    '.pq-t{width:100%;border-collapse:collapse;font:500 .8rem Inter,Arial,sans-serif;margin-bottom:16px}.pq-t th{text-align:left;font-size:.66rem;text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#64748B);border-bottom:2px solid var(--border,#E2E8F0);padding:6px 7px}.pq-t td{border-bottom:1px solid var(--border,#EEF2F7);padding:6px 7px;vertical-align:top;color:var(--text,#0F172A)}.pq-t td.n{text-align:right;white-space:nowrap}' +
    '.pq-1{display:inline-block;background:#1AAB40;color:#fff;border-radius:999px;padding:1px 8px;font-weight:700;font-size:.7rem}.pq-ord span{display:inline-block;margin:1px 6px 1px 0;white-space:nowrap}.pq-ord i{font-style:normal;color:var(--muted,#64748B)}.pq-falta{color:#B45309;font-size:.74rem}' +
    '.pq-h{font:800 .9rem Inter,Arial,sans-serif;color:var(--text,#0F172A);margin:16px 0 8px}.pq-wrap{overflow-x:auto}.pq-est{color:var(--muted,#64748B);font-size:.78rem;padding:10px 0}.pq-eu td{background:rgba(17,141,255,.07)}#sec-quem{min-width:0;max-width:100%}#sec-quem .pq-wrap{max-width:100%}@media(max-width:760px){#sec-quem .pq-t{min-width:640px}}';
  function estilo() { if (document.getElementById('pq-css')) return; var s = document.createElement('style'); s.id = 'pq-css'; s.textContent = CSS; document.head.appendChild(s); }

  var ultimo = null;
  function desenhar(M, A) {
    var box = document.getElementById('pq-conteudo'); if (!box) return;
    var eu = slugAtual(), indiv = eu && eu !== 'geral';
    var top = A.ranking[0], p = M.mes.split('-');
    var meus = indiv ? A.porDia.map(function (x) { var pos = -1; x.feitos.forEach(function (f, i) { if (f.slug === eu) pos = i; }); return { x: x, pos: pos }; }) : [];
    var h = '<div class="pq-k">' +
      '<div style="--c:#118DFF"><b>' + M.dias.length + '</b><span>dias em ' + MESES[+p[1] - 1] + ' de ' + p[0] + '</span></div>' +
      (function () {
        var c = A.ranking.filter(function (r) { return r.atraso != null; }), lento = c[c.length - 1], semMais = A.ranking.slice().sort(function (a, b) { return b.semRegisto - a.semRegisto; })[0];
        var k = '';
        if (c.length) k += '<div style="--c:#1AAB40"><b>' + esc(c[0].nome) + '</b><span>mais rápido · atraso médio ' + durTxt(c[0].atraso) + '</span></div>';
        if (c.length > 1) k += '<div style="--c:#D64550"><b>' + esc(lento.nome) + '</b><span>mais atrasado · atraso médio ' + durTxt(lento.atraso) + '</span></div>';
        if (semMais && semMais.semRegisto) k += '<div style="--c:#E66C37"><b>' + esc(semMais.nome) + '</b><span>mais dias sem registo · ' + semMais.semRegisto + ' dia(s)</span></div>';
        if (indiv) { var pos = c.map(function (r) { return r.slug; }).indexOf(eu); k += '<div style="--c:#744EC2"><b>' + (pos >= 0 ? (pos + 1) + '.º de ' + c.length : '—') + '</b><span>posição de ' + esc(NOME[eu] || eu) + ' em rapidez</span></div>'; }
        return k;
      })() +

      '</div>';
    if (M.falhas) h += '<div class="pq-est">Atenção: ' + M.falhas + ' leitura(s) falharam (rede). Carregue de novo para completar.</div>';
    // 1) Este serviço, dia a dia
    if (indiv) {
      h += '<div class="pq-h">' + esc(NOME[eu] || eu) + ' — quem preencheu em cada dia</div><div class="pq-wrap"><table class="pq-t"><thead><tr><th>Dia</th><th>1.º preenchimento (quem · hora)</th><th>Atraso</th><th>Última alteração (quem · hora)</th><th class="n">Gravações</th><th>Pessoas</th><th>Ordem entre os serviços</th></tr></thead><tbody>' +
        meus.map(function (m) {
          var dd = m.x.dia, wd = SEM[new Date(dd + 'T00:00:00').getDay()], i = m.pos >= 0 ? m.x.feitos[m.pos].i : null;
          return '<tr><td><b>' + dd.slice(8, 10) + '</b> ' + wd + '</td>' + (i ? '<td>' + esc(i.p.nome) + ' · <b>' + quando(i.p.ts, dd) + '</b>' + (i.aprox ? ' <small>(sem histórico)</small>' : '') + '</td><td style="color:' + corAtraso(atrasoMin(i.p.ts, dd)) + ';font-weight:700">' + atrasoTxt(atrasoMin(i.p.ts, dd)) + '</td><td>' + esc(i.u.nome) + ' · ' + quando(i.u.ts, dd) + '</td><td class="n">' + i.n + '</td><td>' + esc(i.nomes.join(', ')) + '</td><td>' + (m.pos === 0 ? '<span class="pq-1">1.º</span>' : (m.pos + 1) + '.º de ' + m.x.feitos.length) + '</td>'
            : '<td colspan="6" class="pq-falta">Sem registo neste dia</td>') + '</tr>';
        }).join('') + '</tbody></table></div>';
    }
    // 2) Resumo: quem preenche primeiro
    h += '<div class="pq-h">Rapidez no preenchimento — do mais rápido ao mais atrasado</div><div class="pq-est" style="padding:0 0 6px">Atraso = tempo desde o início do dia (00:00) até à 1.ª gravação desse dia. «+1 d» = preenchido no dia seguinte.</div><div class="pq-wrap"><table class="pq-t"><thead><tr><th class="n">#</th><th>Serviço</th><th class="n">Atraso médio</th><th class="n">Mais rápido</th><th class="n">Mais lento</th><th class="n">No próprio dia</th><th class="n">Dia seguinte</th><th class="n">2+ dias depois</th><th class="n">Sem registo</th><th class="n">Dias em 1.º lugar</th></tr></thead><tbody>' +
      A.ranking.map(function (r, i) { return '<tr' + (r.slug === eu ? ' class="pq-eu"' : '') + '><td class="n">' + (r.atraso == null ? '—' : (i + 1) + '.º') + '</td><td>' + esc(r.nome) + '</td><td class="n" style="color:' + corAtraso(r.atraso) + ';font-weight:800">' + durTxt(r.atraso) + '</td><td class="n">' + atrasoTxt(r.rapido) + '</td><td class="n">' + atrasoTxt(r.lento) + '</td><td class="n">' + r.noDia + '</td><td class="n">' + r.seguinte + '</td><td class="n">' + r.depois + '</td><td class="n">' + r.semRegisto + '</td><td class="n">' + r.primeiro + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (window.ZeloPBI) {
      var rk = A.ranking.filter(function (r) { return r.dias; });
      if (rk.length) h += '<div class="pq-h" style="font-size:.8rem">Atraso médio (horas desde as 00:00 do dia) — verde: até 12 h · amarelo: até 24 h · laranja: dia seguinte · vermelho: 2+ dias</div>' + window.ZeloPBI.marca({ type: 'bar', data: { labels: rk.map(function (r) { return r.nome; }), datasets: [
        { label: 'Atraso médio (horas)', data: rk.map(function (r) { return Math.round(r.atraso / 6) / 10; }), backgroundColor: rk.map(function (r) { return corAtraso(r.atraso); }), zeloManterCores: true }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } } } }, Math.max(220, rk.length * 34 + 60)) +
        '<div class="pq-h" style="font-size:.8rem">Quando preenchem — dias no próprio dia, no dia seguinte, mais tarde e sem registo</div>' + window.ZeloPBI.marca({ type: 'bar', data: { labels: A.ranking.map(function (r) { return r.nome; }), datasets: [
        { label: 'No próprio dia', data: A.ranking.map(function (r) { return r.noDia; }), backgroundColor: '#1AAB40', stack: 's', zeloManterCores: true },
        { label: 'Dia seguinte', data: A.ranking.map(function (r) { return r.seguinte; }), backgroundColor: '#E66C37', stack: 's', zeloManterCores: true },
        { label: '2+ dias depois', data: A.ranking.map(function (r) { return r.depois; }), backgroundColor: '#D64550', stack: 's', zeloManterCores: true },
        { label: 'Sem registo', data: A.ranking.map(function (r) { return r.semRegisto; }), backgroundColor: '#C8C6C4', stack: 's', zeloManterCores: true }] },
        options: { indexAxis: 'y', plugins: { legend: { display: true } }, scales: { x: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }, y: { stacked: true } } } }, Math.max(240, A.ranking.length * 30 + 70));
    }
    // 3) Todos os serviços, dia a dia (ordem de preenchimento)
    h += '<div class="pq-h">Ordem de preenchimento em cada dia — todos os serviços</div><div class="pq-wrap"><table class="pq-t"><thead><tr><th>Dia</th><th>Serviço que preencheu primeiro</th><th>Ordem dos serviços (hora · quem)</th><th>Ainda sem registo</th></tr></thead><tbody>' +
      A.porDia.slice().reverse().map(function (x) {
        var dd = x.dia, f0 = x.feitos[0];
        return '<tr><td><b>' + dd.slice(8, 10) + '</b> ' + SEM[new Date(dd + 'T00:00:00').getDay()] + '</td><td>' + (f0 ? '<span class="pq-1">1.º</span> <b>' + esc(NOME[f0.slug]) + '</b><br>' + quando(f0.i.p.ts, dd) + ' · ' + esc(f0.i.p.nome) : '<span class="pq-falta">Nenhum serviço preencheu</span>') + '</td>' +
          '<td class="pq-ord">' + x.feitos.map(function (f, i) { return '<span>' + (i + 1) + '. ' + esc(NOME[f.slug]) + ' <i>' + quando(f.i.p.ts, dd) + ' · ' + esc(f.i.p.nome) + '</i></span>'; }).join('') + '</td>' +
          '<td class="pq-falta">' + x.falta.map(function (s) { return esc(NOME[s]); }).join(', ') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    box.innerHTML = h;
    if (window.ZeloPBI && window.ZeloPBI.montar) window.ZeloPBI.montar(box);
    var sq = document.getElementById('sec-quem'); if (sq && sq.__ajustar) sq.__ajustar();
  }

  async function carregar() {
    var inp = document.getElementById('pq-mes'), box = document.getElementById('pq-conteudo');
    if (!inp || !box) return;
    var mes = inp.value || hojeISO().slice(0, 7);
    box.innerHTML = '<div class="pq-est">A ler os registos de ' + SERVICOS.length + ' serviços…</div>';
    var t0 = Date.now(); while (typeof window.__fbGet !== 'function' && Date.now() - t0 < 15000) await new Promise(function (r) { setTimeout(r, 300); });
    if (typeof window.__fbGet !== 'function') { box.innerHTML = '<div class="pq-est">Sem ligação ao servidor de momento. Tente novamente.</div>'; return; }
    var M = await lerMes(mes, function (a, b) { var e = box.querySelector('.pq-est'); if (e) e.textContent = 'A ler os registos… ' + Math.round(a / b * 100) + '%'; });
    var A = analisar(M); ultimo = { M: M, A: A };
    desenhar(M, A);
  }

  // ── PDF (modelo comum: zelo_pdf.js; a tabela-resumo ganha gráfico automático) ──
  function pdf() {
    if (!ultimo) { carregar().then(function () { if (ultimo) pdf(); }); return; }
    if (!window.ZeloPDF || !window.jspdf) return;
    var M = ultimo.M, A = ultimo.A, eu = slugAtual(), indiv = eu && eu !== 'geral', p = M.mes.split('-');
    var doc = window.ZeloPDF.novo({ orientation: 'landscape' });
    var y = window.ZeloPDF.cabecalho(doc, 'Procedimentos de Enfermagem — Quem preencheu', (indiv ? (NOME[eu] || eu) + ' · ' : 'Todos os serviços · ') + MESES[+p[1] - 1] + ' de ' + p[0]);
    var n = 0;
    if (indiv) {
      y = window.ZeloPDF.secao(doc, y, (++n) + '. ' + (NOME[eu] || eu) + ' — quem preencheu em cada dia');
      y = window.ZeloPDF.autoTable(doc, { startY: y, zeloGrafico: false, head: [['Dia', '1.º preenchimento', 'Hora', 'Atraso', 'Última alteração', 'Hora', 'Gravações', 'Ordem entre os serviços']],
        body: A.porDia.map(function (x) {
          var pos = -1; x.feitos.forEach(function (f, i) { if (f.slug === eu) pos = i; }); var i = pos >= 0 ? x.feitos[pos].i : null, dd = x.dia;
          return i ? [dd.slice(8, 10) + ' ' + SEM[new Date(dd + 'T00:00:00').getDay()], i.p.nome, quando(i.p.ts, dd), atrasoTxt(atrasoMin(i.p.ts, dd)), i.u.nome, quando(i.u.ts, dd), String(i.n), pos === 0 ? '1.º' : (pos + 1) + '.º de ' + x.feitos.length]
            : [dd.slice(8, 10) + ' ' + SEM[new Date(dd + 'T00:00:00').getDay()], { content: 'Sem registo neste dia', colSpan: 7 }];
        }) });
    }
    y = window.ZeloPDF.secao(doc, y, (++n) + '. Rapidez no preenchimento — do mais rápido ao mais atrasado');
    y = window.ZeloPDF.autoTable(doc, { startY: y, zeloGrafico: false, head: [['#', 'Serviço', 'Atraso médio', 'Mais rápido', 'Mais lento', 'No próprio dia', 'Dia seguinte', '2+ dias depois', 'Sem registo', 'Dias em 1.º lugar']],
      body: A.ranking.map(function (r, i) { return [r.atraso == null ? '—' : (i + 1) + '.º', r.nome, durTxt(r.atraso), atrasoTxt(r.rapido), atrasoTxt(r.lento), String(r.noDia), String(r.seguinte), String(r.depois), String(r.semRegisto), String(r.primeiro)]; }) });
    // gráfico: quando preenchem (no dia / dia seguinte / mais tarde / sem registo)
    y = window.ZeloPDF.autoTable(doc, { startY: y, head: [['Serviço', 'No próprio dia', 'Dia seguinte', '2+ dias depois', 'Sem registo']],
      body: A.ranking.map(function (r) { return [r.nome, String(r.noDia), String(r.seguinte), String(r.depois), String(r.semRegisto)]; }) });
    doc.setFontSize(7.5); doc.setTextColor(90, 90, 90); doc.text('Atraso = tempo desde as 00:00 do dia até à 1.ª gravação desse dia. «+1 d» = preenchido no dia seguinte.', 14, y); doc.setTextColor(0, 0, 0); y += 6;
    y = window.ZeloPDF.secao(doc, y, (++n) + '. Ordem de preenchimento em cada dia — todos os serviços');
    y = window.ZeloPDF.autoTable(doc, { startY: y, zeloGrafico: false, head: [['Dia', '1.º a preencher', 'Ordem dos serviços (hora · quem)', 'Sem registo']],
      body: A.porDia.map(function (x) {
        var dd = x.dia, f0 = x.feitos[0];
        return [dd.slice(8, 10) + ' ' + SEM[new Date(dd + 'T00:00:00').getDay()], f0 ? NOME[f0.slug] + ' — ' + quando(f0.i.p.ts, dd) + ' · ' + f0.i.p.nome : 'Nenhum',
          x.feitos.map(function (f, i) { return (i + 1) + '. ' + NOME[f.slug] + ' ' + quando(f.i.p.ts, dd) + ' · ' + f.i.p.nome; }).join('\n'), x.falta.map(function (s) { return NOME[s]; }).join(', ')];
      }), columnStyles: { 0: { cellWidth: 18 }, 1: { cellWidth: 62 }, 3: { cellWidth: 70 } }, styles: { fontSize: 8 }, tamanhoExato: true });
    window.ZeloPDF.rodape(doc);
    doc.save(('Procedimentos_Quem_preencheu_' + (indiv ? (NOME[eu] || eu) : 'Todos') + '_' + M.mes).replace(/[^\wÀ-ÿ-]+/g, '_') + '.pdf');
  }

  // ── Montagem: item no menu «Relatórios» e a secção ──
  function montar() {
    var nav = document.getElementById('rpt-nav'), main = document.querySelector('main.main-content');
    if (!nav || !main || document.getElementById('sec-quem')) return;
    estilo();
    var it = document.createElement('div'); it.className = 'nav-item rpt'; it.dataset.view = 'quem';
    it.innerHTML = '<span class="ni-icon"><svg class="svc-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3 3-4.6 5.5-4.6s4.7 1.6 5.5 4.6"/><path d="M17 8.5v3l2 1.3"/><circle cx="17.5" cy="11" r="4"/></svg></span><span class="ni-label">Quem preencheu</span>';
    it.addEventListener('click', function () { if (typeof switchView === 'function') switchView('quem'); var b = document.getElementById('pq-conteudo'); if (b && !b.dataset.ok) { b.dataset.ok = '1'; carregar(); } });
    nav.appendChild(it);
    var sec = document.createElement('div'); sec.className = 'section'; sec.id = 'sec-quem';
    sec.innerHTML = '<div class="rpt-hdr"><span class="rpt-badge rb-day">Quem preencheu</span><h2 class="rpt-title">Quem preencheu, rapidez e atrasos de cada serviço</h2></div>' +
      '<div class="period-row"><label>Mês</label><input type="month" id="pq-mes" value="' + hojeISO().slice(0, 7) + '"><button type="button" class="btn-load" id="pq-carregar">Carregar</button><button type="button" class="btn-load" id="pq-pdf" style="background:#334155">PDF</button>' +
      '<button type="button" class="btn-load" id="pq-faltas-ver" style="background:#B91C1C">Não preencheram</button><button type="button" class="btn-load" id="pq-faltas-pdf" style="background:#7F1D1D">PDF · não preencheram</button><button type="button" class="btn-load" id="pq-faltas-png" style="background:#7F1D1D">Imagem · não preencheram</button></div>' +
      '<div id="pq-faltas"></div>' +
      '<div id="pq-conteudo"><div class="pq-est">Escolha o mês e clique em Carregar.</div></div>';
    main.appendChild(sec);
    // Telemóvel: a secção nunca passa a largura do ecrã (as tabelas deslizam dentro da caixa).
    function ajustar() { sec.style.maxWidth = ''; if (window.innerWidth > 760 || !sec.classList.contains('active')) return; var r = sec.getBoundingClientRect(), pd = 0; try { pd = parseFloat(getComputedStyle(main).paddingRight) || 0; } catch (e) {} sec.style.maxWidth = Math.max(240, window.innerWidth - Math.max(0, r.left) - pd - 4) + 'px'; }
    window.addEventListener('resize', ajustar); it.addEventListener('click', function () { setTimeout(ajustar, 0); });
    sec.__ajustar = ajustar;
    document.getElementById('pq-carregar').addEventListener('click', carregar);
    document.getElementById('pq-mes').addEventListener('change', carregar);
    document.getElementById('pq-pdf').addEventListener('click', pdf);
    document.getElementById('pq-faltas-ver').addEventListener('click', function () { faltas('ver'); });
    document.getElementById('pq-faltas-pdf').addEventListener('click', function () { faltas('pdf'); });
    document.getElementById('pq-faltas-png').addEventListener('click', function () { faltas('png'); });
  }
  var tent = 0; (function esperar() { if (document.getElementById('rpt-nav') && document.querySelector('main.main-content')) return montar(); if (++tent < 80) setTimeout(esperar, 150); })();

  // ══ Serviços que NÃO preencheram — grelha do mês (dias × serviços) ══
  // Lê o dia inteiro de cada serviço no servidor (registos_enf/<serviço>/<dia>) e
  // classifica: «ok» (gravado com valores), «vazio» (gravado mas sem nenhum valor)
  // ou «sem» (nada gravado). Não depende do histórico de autores (um dia gravado sem
  // histórico conta como preenchido). Só lê; não grava nada.
  var META = /^(savedAt|criadoPor|atualizadoPor|historico|_ts|ts|updatedAt|date|data|dia|nome|email|uid|turno|responsavel|enfermeiro|obs|observacoes|notas)$/i;
  function temValor(v, k) {
    if (k != null && META.test(String(k))) return false;
    if (v == null) return false;
    if (typeof v === 'number') return isFinite(v) && v !== 0;
    if (typeof v === 'string') { var t = v.trim(); if (!t || t === '0' || t === '-' || t === '—') return false; return /\d/.test(t) ? parseFloat(t.replace(',', '.')) !== 0 : false; }
    if (typeof v === 'boolean') return false;
    if (typeof v === 'object') return Object.keys(v).some(function (kk) { return temValor(v[kk], kk); });
    return false;
  }
  var SERV_F = SERVICOS.filter(function (s) { return s[0] !== 'geral'; });
  async function estadoDia(slug, dia) {
    var get = window.__fbGet; if (typeof get !== 'function') return undefined;
    var v; try { v = await get('registos_enf/' + slug + '/' + dia + '/snapshot'); } catch (e) { return undefined; }
    if (v == null) {
      // sem snapshot: ainda pode haver gravação noutro formato (savedAt sem snapshot)
      var sa = null; try { sa = await get('registos_enf/' + slug + '/' + dia + '/savedAt'); } catch (e) { return undefined; }
      return sa ? 'vazio' : 'sem';
    }
    return temValor(v.raw !== undefined ? v.raw : v) || temValor(v.sub) ? 'ok' : 'vazio';
  }
  async function lerFaltas(mes, progresso) {
    var p = mes.split('-'), n = new Date(+p[0], +p[1], 0).getDate(), hoje = hojeISO(), dias = [];
    for (var d = 1; d <= n; d++) { var dd = mes + '-' + String(d).padStart(2, '0'); if (dd <= hoje) dias.push(dd); }
    var tarefas = [], R = {}, falhas = 0, feitas = 0, i = 0;
    dias.forEach(function (dd) { R[dd] = {}; SERV_F.forEach(function (s) { tarefas.push([s[0], dd]); }); });
    async function trab() {
      while (i < tarefas.length) {
        var t = tarefas[i++], v = await estadoDia(t[0], t[1]);
        if (v === undefined) { falhas++; v = '?'; }
        R[t[1]][t[0]] = v; feitas++; if (progresso && feitas % 12 === 0) progresso(feitas, tarefas.length);
      }
    }
    var ws = []; for (var w = 0; w < 8; w++) ws.push(trab());
    await Promise.all(ws);
    var porServ = {}; SERV_F.forEach(function (s) { porServ[s[0]] = { sem: 0, vazio: 0, ok: 0, f: 0 }; });
    dias.forEach(function (dd) { SERV_F.forEach(function (s) { var e = R[dd][s[0]]; porServ[s[0]][e === '?' ? 'f' : e]++; }); });
    return { mes: mes, dias: dias, R: R, porServ: porServ, falhas: falhas, lidoEm: new Date() };
  }
  var ultFaltas = null;
  function tituloMes(mes) { var p = mes.split('-'); return MESES[+p[1] - 1] + ' de ' + p[0]; }
  function faltaDoDia(F, dd) { return SERV_F.filter(function (s) { return F.R[dd][s[0]] === 'sem'; }).map(function (s) { return s[1]; }); }
  function vazioDoDia(F, dd) { return SERV_F.filter(function (s) { return F.R[dd][s[0]] === 'vazio'; }).map(function (s) { return s[1]; }); }
  function desenharFaltas(F) {
    var box = document.getElementById('pq-faltas'); if (!box) return;
    var COR = { ok: '#E8F6EE', sem: '#FDE2E2', vazio: '#FFF4D6', '?': '#EEE' }, TX = { ok: '✓', sem: '✗', vazio: '0', '?': '?' }, TC = { ok: '#15803D', sem: '#B91C1C', vazio: '#92400E', '?': '#666' };
    var totSem = 0; F.dias.forEach(function (dd) { totSem += faltaDoDia(F, dd).length; });
    var h = '<div class="pq-h">Serviços que não preencheram os Procedimentos de Enfermagem — ' + tituloMes(F.mes) + ' (dias ' + F.dias[0].slice(8) + '–' + F.dias[F.dias.length - 1].slice(8) + ')</div>' +
      '<p style="font-size:.78rem;color:#555;margin:4px 0 8px">✗ não preencheu · 0 gravou o dia sem nenhum valor · ✓ preencheu. Lido do servidor em ' + F.lidoEm.toLocaleString('pt-PT') + '. ' + totSem + ' falta(s) no mês.' + (F.falhas ? ' <b style="color:#B91C1C">Atenção: ' + F.falhas + ' leitura(s) sem resposta do servidor (marcadas com ?) — carregue de novo.</b>' : '') + '</p>' +
      '<div class="pq-wrap"><table class="pq-t" style="font-size:.72rem"><thead><tr><th>Dia</th>' + SERV_F.map(function (s) { return '<th style="text-align:center">' + esc(s[1]) + '</th>'; }).join('') + '<th>Não preencheram</th></tr></thead><tbody>' +
      F.dias.map(function (dd) {
        var f = faltaDoDia(F, dd);
        return '<tr><td><b>' + dd.slice(8) + '</b> ' + SEM[new Date(dd + 'T00:00:00').getDay()] + '</td>' + SERV_F.map(function (s) { var e = F.R[dd][s[0]]; return '<td style="text-align:center;background:' + COR[e] + ';color:' + TC[e] + ';font-weight:700">' + TX[e] + '</td>'; }).join('') + '<td style="color:#B91C1C">' + (f.length ? esc(f.join(', ')) : '<span style="color:#15803D">Todos preencheram</span>') + '</td></tr>';
      }).join('') +
      '</tbody><tfoot><tr><td><b>Dias sem preencher</b></td>' + SERV_F.map(function (s) { var x = F.porServ[s[0]]; return '<td style="text-align:center;font-weight:800;color:' + (x.sem ? '#B91C1C' : '#15803D') + '">' + x.sem + (x.vazio ? ' <span style="color:#92400E">(+' + x.vazio + ' a 0)</span>' : '') + '</td>'; }).join('') + '<td></td></tr></tfoot></table></div>';
    box.innerHTML = h;
  }
  async function faltas(acao) {
    var inp = document.getElementById('pq-mes'), box = document.getElementById('pq-faltas'); if (!inp || !box) return;
    var mes = inp.value || hojeISO().slice(0, 7);
    if (!ultFaltas || ultFaltas.mes !== mes || acao === 'ver') {
      box.innerHTML = '<div class="pq-est">A ler os dias de ' + SERV_F.length + ' serviços no servidor…</div>';
      var t0 = Date.now(); while (typeof window.__fbGet !== 'function' && Date.now() - t0 < 15000) await new Promise(function (r) { setTimeout(r, 300); });
      if (typeof window.__fbGet !== 'function') { box.innerHTML = '<div class="pq-est">Sem ligação ao servidor de momento. Tente novamente.</div>'; return; }
      ultFaltas = await lerFaltas(mes, function (a, b) { var e = box.querySelector('.pq-est'); if (e) e.textContent = 'A ler os dias… ' + Math.round(a / b * 100) + '%'; });
    }
    desenharFaltas(ultFaltas);
    if (acao === 'pdf') pdfFaltas(ultFaltas);
    if (acao === 'png') pngFaltas(ultFaltas);
  }
  function pdfFaltas(F) {
    if (!window.ZeloPDF || !window.jspdf) { alert('O gerador de PDF ainda está a carregar — tente de novo dentro de instantes.'); return; }
    var doc = window.ZeloPDF.novo({ orientation: 'landscape' });
    var y = window.ZeloPDF.cabecalho(doc, 'Procedimentos de Enfermagem — Serviços que não preencheram', tituloMes(F.mes) + ' · dias ' + F.dias[0].slice(8) + ' a ' + F.dias[F.dias.length - 1].slice(8));
    y = window.ZeloPDF.secao(doc, y, '1. Lista por dia');
    y = window.ZeloPDF.autoTable(doc, { startY: y, zeloGrafico: false, head: [['Dia', 'Serviços que não preencheram', 'Nº', 'Gravaram sem valores']],
      body: F.dias.map(function (dd) { var f = faltaDoDia(F, dd), v = vazioDoDia(F, dd); return [dd.slice(8) + '/' + dd.slice(5, 7) + ' ' + SEM[new Date(dd + 'T00:00:00').getDay()], f.length ? f.join(', ') : 'Todos preencheram', String(f.length), v.join(', ') || '—']; }),
      columnStyles: { 0: { cellWidth: 22 }, 2: { cellWidth: 12, halign: 'center' }, 3: { cellWidth: 60 } }, styles: { fontSize: 8 } });
    y = window.ZeloPDF.secao(doc, y, '2. Grelha do mês (✗ não preencheu · 0 sem valores · ✓ preencheu)');
    var head = [['Dia'].concat(SERV_F.map(function (s) { return s[1]; }))];
    var TXP = { ok: 'OK', sem: 'X', vazio: '0', '?': '?' };
    y = window.ZeloPDF.autoTable(doc, { startY: y, zeloGrafico: false, head: head,
      body: F.dias.map(function (dd) { return [dd.slice(8) + ' ' + SEM[new Date(dd + 'T00:00:00').getDay()]].concat(SERV_F.map(function (s) { return TXP[F.R[dd][s[0]]]; })); })
        .concat([['Dias sem preencher'].concat(SERV_F.map(function (s) { var x = F.porServ[s[0]]; return String(x.sem) + (x.vazio ? ' (+' + x.vazio + ' a 0)' : ''); }))]),
      styles: { fontSize: 6.5, halign: 'center', cellPadding: 1 }, headStyles: { fontSize: 6 }, columnStyles: { 0: { halign: 'left', cellWidth: 20 } },
      didParseCell: function (d) { if (d.section !== 'body' || d.column.index === 0) return; var t = String(d.cell.raw); if (t === 'X') { d.cell.styles.fillColor = [253, 226, 226]; d.cell.styles.textColor = [185, 28, 28]; d.cell.styles.fontStyle = 'bold'; } else if (t === 'OK') { d.cell.styles.fillColor = [232, 246, 238]; d.cell.styles.textColor = [21, 128, 61]; } else if (t === '0') { d.cell.styles.fillColor = [255, 244, 214]; d.cell.styles.textColor = [146, 64, 14]; } } });
    y = window.ZeloPDF.secao(doc, y, '3. Total de dias sem preencher por serviço');
    y = window.ZeloPDF.autoTable(doc, { startY: y, head: [['Serviço', 'Dias sem preencher', 'Dias gravados sem valores', 'Dias preenchidos']],
      body: SERV_F.map(function (s) { return [s[1], F.porServ[s[0]].sem, F.porServ[s[0]].vazio, F.porServ[s[0]].ok]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], 'pt'); }) });
    doc.setFontSize(7.5); doc.setTextColor(90, 90, 90); doc.text('Lido do servidor em ' + F.lidoEm.toLocaleString('pt-PT') + (F.falhas ? ' · ' + F.falhas + ' leitura(s) sem resposta (?)' : '') + '. «Sem valores»: o dia foi gravado mas todos os campos estão vazios ou a zero.', 14, Math.min(y, 200));
    window.ZeloPDF.rodape(doc);
    doc.save(('Procedimentos_Nao_preencheram_' + F.mes).replace(/[^\wÀ-ÿ-]+/g, '_') + '.pdf');
  }
  function pngFaltas(F) {
    var colW = 92, dayW = 70, listW = 430, rowH = 24, topo = 92, n = F.dias.length;
    var W = dayW + SERV_F.length * colW + listW + 40, H = topo + 60 + (n + 1) * rowH + 60, esc2 = 2;
    var c = document.createElement('canvas'); c.width = W * esc2; c.height = H * esc2; var g = c.getContext('2d'); g.scale(esc2, esc2);
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#0B5CAD'; g.fillRect(0, 0, W, 64);
    g.fillStyle = '#fff'; g.font = '700 20px Inter, Arial'; g.fillText('Procedimentos de Enfermagem — Serviços que não preencheram', 20, 30);
    g.font = '500 13px Inter, Arial'; g.fillText('Hospital do Prenda · ' + tituloMes(F.mes) + ' · dias ' + F.dias[0].slice(8) + ' a ' + F.dias[n - 1].slice(8) + ' · lido em ' + F.lidoEm.toLocaleString('pt-PT'), 20, 51);
    g.fillStyle = '#444'; g.font = '500 12px Inter, Arial'; g.fillText('✗ não preencheu   0 gravou sem valores   ✓ preencheu' + (F.falhas ? '   ? sem resposta do servidor (' + F.falhas + ')' : ''), 20, 82);
    var x0 = 20, y = topo + 8;
    function cabec(t, x, w) { g.save(); g.beginPath(); g.rect(x, y, w, 52); g.clip(); var pal = t.split(' '), l1 = '', ls = []; pal.forEach(function (p) { if ((l1 + ' ' + p).trim().length > 13) { ls.push(l1.trim()); l1 = p; } else l1 += ' ' + p; }); ls.push(l1.trim()); ls.slice(0, 3).forEach(function (L, i) { g.fillText(L, x + w / 2, y + 16 + i * 14); }); g.restore(); }
    g.fillStyle = '#F2F5F9'; g.fillRect(x0, y, W - 40, 52); g.fillStyle = '#334155'; g.font = '700 11px Inter, Arial'; g.textAlign = 'center';
    cabec('Dia', x0, dayW); SERV_F.forEach(function (s, i) { cabec(s[1], x0 + dayW + i * colW, colW); }); g.textAlign = 'left'; g.fillText('Não preencheram', x0 + dayW + SERV_F.length * colW + 8, y + 30);
    y += 52;
    var COR = { ok: '#E8F6EE', sem: '#FDE2E2', vazio: '#FFF4D6', '?': '#EEEEEE' }, TC = { ok: '#15803D', sem: '#B91C1C', vazio: '#92400E', '?': '#666' }, TX = { ok: '✓', sem: '✗', vazio: '0', '?': '?' };
    F.dias.forEach(function (dd, r) {
      var fds = /^(0|6)$/.test(String(new Date(dd + 'T00:00:00').getDay()));
      g.fillStyle = fds ? '#F8FAFC' : '#fff'; g.fillRect(x0, y, W - 40, rowH);
      g.fillStyle = '#111'; g.font = '700 12px Inter, Arial'; g.textAlign = 'left'; g.fillText(dd.slice(8) + ' ' + SEM[new Date(dd + 'T00:00:00').getDay()], x0 + 8, y + 16);
      SERV_F.forEach(function (s, i) { var e = F.R[dd][s[0]], x = x0 + dayW + i * colW; g.fillStyle = COR[e]; g.fillRect(x + 2, y + 2, colW - 4, rowH - 4); g.fillStyle = TC[e]; g.font = '800 13px Inter, Arial'; g.textAlign = 'center'; g.fillText(TX[e], x + colW / 2, y + 17); });
      var f = faltaDoDia(F, dd), t = f.length ? f.join(', ') : 'Todos preencheram'; g.textAlign = 'left'; g.font = '500 11px Inter, Arial'; g.fillStyle = f.length ? '#B91C1C' : '#15803D';
      while (g.measureText(t).width > listW - 16 && t.length > 4) t = t.slice(0, -2); if (t !== (f.length ? f.join(', ') : 'Todos preencheram')) t = t.replace(/,?\s*$/, '') + '…';
      g.fillText(t, x0 + dayW + SERV_F.length * colW + 8, y + 16);
      g.strokeStyle = '#E3E6EA'; g.beginPath(); g.moveTo(x0, y + rowH); g.lineTo(W - 20, y + rowH); g.stroke();
      y += rowH;
    });
    g.fillStyle = '#F2F5F9'; g.fillRect(x0, y, W - 40, rowH + 6); g.fillStyle = '#111'; g.font = '800 11px Inter, Arial'; g.textAlign = 'left'; g.fillText('Dias sem', x0 + 8, y + 12); g.fillText('preencher', x0 + 8, y + 25);
    SERV_F.forEach(function (s, i) { var x2 = F.porServ[s[0]]; g.textAlign = 'center'; g.fillStyle = x2.sem ? '#B91C1C' : '#15803D'; g.font = '800 14px Inter, Arial'; g.fillText(String(x2.sem) + (x2.vazio ? ' (+' + x2.vazio + ')' : ''), x0 + dayW + i * colW + colW / 2, y + 20); });
    g.textAlign = 'left'; g.fillStyle = '#666'; g.font = '500 11px Inter, Arial'; g.fillText('(+n) = dias gravados sem valores. ZELO — Serviço de Estatística.', x0, y + rowH + 28);
    var a = document.createElement('a'); a.download = 'Procedimentos_Nao_preencheram_' + F.mes + '.png'; a.href = c.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove();
  }

  window.ZeloProcQuem = { carregar: carregar, lerMes: lerMes, analisar: analisar, pdf: pdf, SERVICOS: SERVICOS, lerFaltas: lerFaltas, faltas: faltas, temValor: temValor };
})();
