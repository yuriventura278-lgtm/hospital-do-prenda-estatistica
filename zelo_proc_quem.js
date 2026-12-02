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
      '<div class="period-row"><label>Mês</label><input type="month" id="pq-mes" value="' + hojeISO().slice(0, 7) + '"><button type="button" class="btn-load" id="pq-carregar">Carregar</button><button type="button" class="btn-load" id="pq-pdf" style="background:#334155">PDF</button></div>' +
      '<div id="pq-conteudo"><div class="pq-est">Escolha o mês e clique em Carregar.</div></div>';
    main.appendChild(sec);
    // Telemóvel: a secção nunca passa a largura do ecrã (as tabelas deslizam dentro da caixa).
    function ajustar() { sec.style.maxWidth = ''; if (window.innerWidth > 760 || !sec.classList.contains('active')) return; var r = sec.getBoundingClientRect(), pd = 0; try { pd = parseFloat(getComputedStyle(main).paddingRight) || 0; } catch (e) {} sec.style.maxWidth = Math.max(240, window.innerWidth - Math.max(0, r.left) - pd - 4) + 'px'; }
    window.addEventListener('resize', ajustar); it.addEventListener('click', function () { setTimeout(ajustar, 0); });
    sec.__ajustar = ajustar;
    document.getElementById('pq-carregar').addEventListener('click', carregar);
    document.getElementById('pq-mes').addEventListener('change', carregar);
    document.getElementById('pq-pdf').addEventListener('click', pdf);
  }
  var tent = 0; (function esperar() { if (document.getElementById('rpt-nav') && document.querySelector('main.main-content')) return montar(); if (++tent < 80) setTimeout(esperar, 150); })();

  window.ZeloProcQuem = { carregar: carregar, lerMes: lerMes, analisar: analisar, pdf: pdf, SERVICOS: SERVICOS };
})();
