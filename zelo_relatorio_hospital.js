// ── ZELO — Relatório mensal do hospital (Serviço de Estatística, só administradores) ──
// As 17 tabelas do relatório oficial (zelo_rh_modelo.js), por ordem, com:
//   • valores editáveis mês a mês; totais e indicadores calculados sozinhos;
//   • linhas que se acrescentam/retiram (as retiradas ficam guardadas e podem ser repostas);
//   • Selecionar / Selecionar tudo / Selecionar preenchidos / Copiar / Colar / Eliminar,
//     como nos Procedimentos, e colar um bloco do Excel (Ctrl+V) a partir de qualquer célula;
//   • em cada tabela: gráfico (Power BI, para baixar em PNG), análise automática,
//     variação em relação ao período anterior e texto de análise editável;
//   • relatórios Mensal, Trimestral, Semestral e Anual (somas dos meses) e PDF.
// Gravação: neste computador e no servidor (registos_sistemas_locais/relatorio_hospital/<mês>),
// tabela a tabela — a versão mais recente de cada tabela ganha; nada é apagado.
(function () {
  'use strict';
  if (window.ZeloRH) return;
  var MOD = window.ZELO_RH_MODELO;
  var FB = 'registos_sistemas_locais/relatorio_hospital';
  var LSK = 'zeloRH_';
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var CORES = ['#118DFF', '#E66C37', '#1AAB40', '#E044A7', '#744EC2', '#D9B300', '#12239E', '#D64550', '#197278', '#6B007B', '#0FA3B1', '#F28C28'];

  // ── utilitários ──
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = String(v == null ? '' : v).replace(/ /g, ' ').trim(); if (!s || s === '-' || s === '—') return null;
    s = s.replace(/\s/g, '').replace(/%$/, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    var n = parseFloat(s); return isNaN(n) || !/^-?\d*\.?\d+$/.test(s) ? null : n;
  }
  function fmt(v, dec) {
    if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) return '';
    if (typeof v !== 'number') return String(v);
    var d = dec != null ? dec : (Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1);
    return v.toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function isTotal(l) { return /^total/i.test(String(l || '').trim()); }
  function diasNoMes(m) { var p = m.split('-').map(Number); return new Date(p[0], p[1], 0).getDate(); }
  function mesNome(m) { var p = m.split('-'); return MESES[+p[1] - 1] + ' ' + p[0]; }
  function mover(m, n) { var p = m.split('-').map(Number); var d = new Date(p[0], p[1] - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function hojeMes() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function quem() { try { return sessionStorage.getItem('zeloNome') || ''; } catch (e) { return ''; } }
  function toast(m) { if (typeof window.showToast === 'function') return window.showToast(m); var t = $('rh-toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 2600); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  // ── Estrutura editável (vale para todos os meses): tabelas novas, colunas novas, nomes, e o
  // que se retira — que fica só escondido (os dados ficam guardados e podem ser repostos).
  // Guardada como um documento à parte: registos_sistemas_locais/relatorio_hospital/estrutura.
  function estrutura() { var e = doc('estrutura'); if (!e) { e = { tabelas: {} }; docs.estrutura = e; } e.tabelas = e.tabelas || {}; return e; }
  var cacheTab = null;
  function estruturaMudou(id) { var e = estrutura(); if (id) { e.tabelas[id] = e.tabelas[id] || {}; e.tabelas[id].ts = Date.now(); } cacheTab = null; guardar('estrutura'); }
  function tabelas(todas) {
    if (!cacheTab) {
      var E = estrutura().tabelas, defs = MOD.tabelas.map(function (t) { var d = clone(t); d.baseLen = t.cols.length; return d; });
      Object.keys(E).forEach(function (id) { if (E[id] && E[id].extra && E[id].def) defs.push(clone(E[id].def)); });
      var secs = []; defs.forEach(function (d) { if (secs.indexOf(d.sec) < 0) secs.push(d.sec); });
      var ord = []; secs.forEach(function (sc) { defs.forEach(function (d) { if (d.sec === sc) ord.push(d); }); });
      var n = 0;
      ord.forEach(function (d) {
        var e = E[d.id] || {};
        if (e.cols && e.cols.length >= d.cols.length) d.cols = e.cols.slice();
        if (e.titulo) d.titulo = e.titulo;
        d.ocultas = (e.ocultas || []).slice(); d.removida = e.removida || null;
        var base = d.baseLen || d.cols.length, orig = [], novas = [];
        d.cols.forEach(function (c, i) { if (i && d.ocultas.indexOf(i) >= 0) return; (i < base ? orig : novas).push(i); });
        // colunas novas entram antes da coluna Total (se houver), senão no fim
        var pT = d.colTotal ? orig.indexOf(d.colTotal) : -1;
        d.vis = pT >= 0 ? orig.slice(0, pT).concat(novas).concat(orig.slice(pT)) : orig.concat(novas);
        var semTot = d.vis.filter(function (c) { return c && c !== d.colTotal; });
        d.deTotal = d.colTotalDe ? d.colTotalDe.filter(function (c) { return d.ocultas.indexOf(c) < 0; }).concat(novas.filter(function (c) { return c !== d.colTotal; })) : semTot;
        d.servicos = semTot;
        if (!d.removida) d.num = ++n;
      });
      cacheTab = ord;
    }
    return todas ? cacheTab : cacheTab.filter(function (d) { return !d.removida; });
  }
  function tab(id) { return tabelas(true).filter(function (t) { return t.id === id; })[0]; }
  function pad(l, n) { while (l.length < n) l.push(''); for (var i = 0; i < l.length; i++) if (l[i] == null) l[i] = ''; return l; }

  // ── armazenamento ──
  var docs = {};                         // mês/período → documento
  function lerLocal(id) { try { var r = localStorage.getItem(LSK + id); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
  function gravarLocal(id, d) { try { localStorage.setItem(LSK + id, JSON.stringify(d)); } catch (e) { console.warn('ZELO RH: armazenamento local cheio', e); } }
  // Junta duas versões tabela a tabela (a mais recente de cada tabela ganha); nada se perde.
  function juntar(a, b) {
    if (!a) return b ? clone(b) : null; if (!b) return clone(a);
    var o = clone(a); o.tabelas = o.tabelas || {};
    Object.keys(b.tabelas || {}).forEach(function (k) { var x = o.tabelas[k], y = b.tabelas[k]; if (!x || (y && (y.ts || 0) > (x.ts || 0))) o.tabelas[k] = clone(y); });
    ['intro', 'analises'].forEach(function (k) { if ((b[k + 'Ts'] || 0) > (o[k + 'Ts'] || 0)) { o[k] = clone(b[k]); o[k + 'Ts'] = b[k + 'Ts']; } });
    o.savedAt = Math.max(a.savedAt || 0, b.savedAt || 0);
    return o;
  }
  function doc(id) { if (!docs[id]) docs[id] = lerLocal(id); return docs[id]; }
  var tGravar = {}, pendentes = {};
  function guardar(id) {
    var d = docs[id]; if (!d) return;
    d.savedAt = Date.now(); d.por = quem();
    gravarLocal(id, d); pendentes[id] = true; estado('A guardar…');
    clearTimeout(tGravar[id]);
    tGravar[id] = setTimeout(function () { enviar(id); }, 900);
  }
  function enviar(id) {
    var d = docs[id]; if (!d) return;
    var w = window.zeloQueueWrite || window.__fbSet;
    if (typeof w !== 'function') { estado('Guardado neste computador (sem ligação ao servidor)'); return; }
    // antes de enviar, junta com o que estiver no servidor (outro computador pode ter gravado outras tabelas)
    var ler = typeof window.__fbGet === 'function' ? window.__fbGet(FB + '/' + id).catch(function () { return null; }) : Promise.resolve(null);
    ler.then(function (r) {
      var j = juntar(d, r); docs[id] = j; gravarLocal(id, j);
      return Promise.resolve(w(FB + '/' + id, j));
    }).then(function () { delete pendentes[id]; estado('Guardado · ' + new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })); },
      function () { estado('Guardado neste computador — será enviado quando houver ligação'); });
  }
  function estado(t) { var e = $('rh-estado'); if (e) e.textContent = t; }
  function puxarServidor() {
    if (typeof window.__fbGet !== 'function') return Promise.resolve(false);
    return window.__fbGet(FB).then(function (todos) {
      if (!todos || typeof todos !== 'object') return false;
      var mudou = false;
      Object.keys(todos).forEach(function (id) {
        var loc = doc(id), j = juntar(loc, todos[id]);
        if (JSON.stringify(j) !== JSON.stringify(loc)) { docs[id] = j; gravarLocal(id, j); mudou = true; if (id === 'estrutura') cacheTab = null; }
      });
      return mudou;
    }).catch(function () { return false; });
  }

  // ── documento de um mês (com a estrutura certa, mesmo se ainda vazio) ──
  function linhasVazias(t, base) {
    return (base || t.linhas).map(function (l) { return [l[0]].concat(l.slice(1).map(function () { return ''; })); });
  }
  // Mês sem nada guardado: Outubro de 2026 = valores do documento; outros = estrutura do
  // último mês guardado (as linhas acrescentadas mantêm-se) ou do modelo, com valores vazios.
  function docMes(m) {
    var d = doc(m);
    if (!d) { d = { mes: m, tabelas: {}, novo: true }; }
    tabelas(true).forEach(function (t) {
      var x0 = d.tabelas[t.id];
      // Tabela ainda não preenchida neste mês (ts 0): volta a seguir a estrutura mais recente do mês anterior
      if (x0 && ((x0.ts || 0) > 0 || x0.modelo || (x0.removidas && x0.removidas.length))) return;
      if (m === MOD.mesModelo) { d.tabelas[t.id] = { linhas: clone(t.linhas), analise: t.analise || '', fonte: t.fonte || '', ts: 0, modelo: true }; return; }
      var ant = null;
      for (var i = 1; i <= 24 && !ant; i++) { var x = doc(mover(m, -i)); if (x && x.tabelas && x.tabelas[t.id]) ant = x.tabelas[t.id]; }
      d.tabelas[t.id] = { linhas: linhasVazias(t, ant ? ant.linhas : null), analise: '', fonte: (ant && ant.fonte) || t.fonte || '', ts: 0 };
      if (t.texto && ant) d.tabelas[t.id].linhas = ant.linhas.map(function (l) { return [l[0], '', l[2] || '', '', '']; });
    });
    if (d.intro == null) d.intro = m === MOD.mesModelo ? MOD.intro : '';
    docs[m] = d;
    return d;
  }

  // ── cálculos ──
  // Indicadores hospitalares (Tabela 05): linhas calculadas a partir das linhas base.
  function idxRotulo(L, re, depois) { for (var i = depois || 0; i < L.length; i++) if (re.test(norm(L[i][0]))) return i; return -1; }
  function calcIndicadores(L, dias, cs) {
    var iEx = idxRotulo(L, /^existencia/), iAd = idxRotulo(L, /^admitidos/), iSa = idxRotulo(L, /^saidos/);
    var iDir = idxRotulo(L, /^directos|^diretos/), iTrA = iAd >= 0 ? idxRotulo(L, /^transferidos/, iAd + 1) : -1;
    var iViv = idxRotulo(L, /^vivos/), iFal = idxRotulo(L, /^falecidos/), iM48 = idxRotulo(L, /^menos de 48/), iP48 = idxRotulo(L, /^48 horas|^mais de 48/);
    var iTrS = iSa >= 0 ? idxRotulo(L, /^transferidos/, iSa + 1) : -1, iFic = idxRotulo(L, /^ficam/), iCam = idxRotulo(L, /camas reais/);
    var iDC = idxRotulo(L, /^dias camas?$/), iDD = idxRotulo(L, /^dias doentes?$/), iDE = idxRotulo(L, /^dias estadia/), iTO = idxRotulo(L, /^taxa de ocupacao/);
    var iME = idxRotulo(L, /^media de estadia/), iIR = idxRotulo(L, /^indice de rotacao/), iIS = idxRotulo(L, /^intervalo de substituicao/);
    var iML = idxRotulo(L, /^mortalidade liquida/), iMB = idxRotulo(L, /^mortalidade bruta/);
    var auto = {}; [iAd, iSa, iFal, iFic, iDE, iTO, iME, iIR, iIS, iML, iMB].forEach(function (i) { if (i >= 0) auto[i] = true; });
    var v = function (i, c) { return i < 0 ? null : num(L[i][c]); }, s0 = function (x) { return x == null ? 0 : x; };
    var put = function (i, c, x) { if (i >= 0) L[i][c] = x == null || !isFinite(x) ? '' : Math.round(x * 10) / 10; };
    cs.forEach(function (c) {
      var dir = v(iDir, c), tra = v(iTrA, c); if (dir != null || tra != null) put(iAd, c, s0(dir) + s0(tra));
      var m48 = v(iM48, c), p48 = v(iP48, c); if (m48 != null || p48 != null) put(iFal, c, s0(m48) + s0(p48));
      // Saídos = Vivos + Falecidos (os «Transferidos» são uma parte dos que saem vivos — como no relatório oficial)
      var viv = v(iViv, c), fal = v(iFal, c); if (viv != null || fal != null) put(iSa, c, s0(viv) + s0(fal));
      var ex = v(iEx, c), ad = v(iAd, c), sa = v(iSa, c); if (ex != null || ad != null || sa != null) put(iFic, c, s0(ex) + s0(ad) - s0(sa));
      var dc = v(iDC, c), dd = v(iDD, c), cam = v(iCam, c); sa = v(iSa, c); fal = v(iFal, c); p48 = v(iP48, c);
      put(iDE, c, dd != null && dias ? dd / dias : null);
      put(iTO, c, dd != null && dc ? dd / dc * 100 : null);
      put(iME, c, dd != null && sa ? dd / sa : null);
      put(iIR, c, sa != null && cam ? sa / cam : null);
      put(iIS, c, dc != null && dd != null && sa ? Math.max(0, dc - dd) / sa : null);
      put(iML, c, sa ? s0(p48) / sa * 100 : null);
      put(iMB, c, sa ? s0(fal) / sa * 100 : null);
    });
    return auto;
  }
  // Situação face ao valor de referência (ex.: «65-85%», «>4», «<5%», «5-10 dias»).
  function situacao(valor, ref) {
    var v = num(valor); if (v == null || !ref) return '';
    var r = String(ref).replace(/,/g, '.'), m;
    if ((m = r.match(/(\d+(?:\.\d+)?)\s*[-–a]\s*(\d+(?:\.\d+)?)/))) { var a = +m[1], b = +m[2]; return v < a ? 'Abaixo' : v > b ? 'Acima' : 'Dentro do padrão'; }
    if ((m = r.match(/^\s*>\s*=?\s*(\d+(?:\.\d+)?)/))) return v >= +m[1] ? 'Dentro do padrão' : 'Abaixo';
    if ((m = r.match(/^\s*<\s*=?\s*(\d+(?:\.\d+)?)/))) return v <= +m[1] ? 'Dentro do padrão' : 'Acima';
    return '';
  }
  var MAPA_INT = [[/ocupacao/, /^taxa de ocupacao/], [/media de estadia/, /^media de estadia/], [/rotacao/, /^indice de rotacao/], [/substituicao/, /^intervalo de substituicao/],
    [/mortalidade liquida/, /^mortalidade liquida/], [/mortalidade bruta/, /^mortalidade bruta/], [/dias doentes/, /^dias doentes?$/], [/dias camas/, /^dias camas?$/]];

  // Devolve { L (linhas com os valores calculados), auto (células calculadas: 'r,c') }.
  function calcular(t, linhas, ctx) {
    var L = clone(linhas || []).map(function (l) { return pad(Array.isArray(l) ? l : [], t.cols.length); }), auto = {}, nC = t.cols.length - 1;
    if (t.texto) {
      if (t.interpretacao && ctx && ctx.indicadores) {
        L.forEach(function (l, r) {
          var n = norm(l[0]); MAPA_INT.some(function (mp) {
            if (!mp[0].test(n)) return false;
            var IL = ctx.indicadores, i = idxRotulo(IL, mp[1]);
            if (i >= 0) { l[1] = IL[i][ctx.colTot || IL[i].length - 1]; auto[r + ',1'] = true; }
            return true;
          });
          var s = situacao(l[1], l[2]); if (s) { l[3] = s; auto[r + ',3'] = true; }
        });
      }
      return { L: L, auto: auto };
    }
    if (t.indicadores) {
      // Existência anterior vazia → «ficam existindo» do mês anterior
      if (ctx && ctx.exAnterior) { var iE = idxRotulo(L, /^existencia/); if (iE >= 0) for (var c0 = 1; c0 < t.cols.length; c0++) if (num(L[iE][c0]) == null && ctx.exAnterior[c0] != null) { L[iE][c0] = ctx.exAnterior[c0]; auto[iE + ',' + c0] = true; } }
      // coluna Total geral = soma dos serviços (só linhas base); depois os indicadores de cada coluna
      var aI = calcIndicadores(L, ctx && ctx.dias, t.servicos);
      L.forEach(function (l, r) { if (aI[r]) return; var s = 0, tem = false; t.servicos.forEach(function (c) { var x = num(l[c]); if (x != null) { s += x; tem = true; } }); if (tem) { l[t.colTotal] = Math.round(s * 10) / 10; auto[r + ',' + t.colTotal] = true; } });
      calcIndicadores(L, ctx && ctx.dias, [t.colTotal]);
      Object.keys(aI).forEach(function (r) { t.vis.forEach(function (c) { if (c) auto[r + ',' + c] = true; }); });
      return { L: L, auto: auto };
    }
    // coluna total
    if (t.colTotal) {
      var de = t.deTotal || [];
      L.forEach(function (l, r) { var s = 0, tem = false; de.forEach(function (c) { var x = num(l[c]); if (x != null) { s += x; tem = true; } }); l[t.colTotal] = tem ? s : ''; auto[r + ',' + t.colTotal] = true; });
    }
    // linha(s) de total
    var cols = []; for (var c2 = 1; c2 < t.cols.length; c2++) cols.push(c2);
    if (t.totaisLinhas) {
      Object.keys(t.totaisLinhas).forEach(function (lab) {
        var r = -1; L.forEach(function (l, i) { if (norm(l[0]) === norm(lab)) r = i; }); if (r < 0) return;
        var parts = t.totaisLinhas[lab].map(norm);
        cols.forEach(function (c) { var s = 0; L.forEach(function (l) { if (parts.indexOf(norm(l[0])) >= 0) { var x = num(l[c]); if (x != null) s += x; } }); L[r][c] = s; auto[r + ',' + c] = true; });
      });
    } else if (t.linhaTotal) {
      L.forEach(function (l, r) {
        if (!isTotal(l[0])) return;
        cols.forEach(function (c) { var s = 0; L.forEach(function (x, i) { if (i !== r && !isTotal(x[0])) { var n = num(x[c]); if (n != null) s += n; } }); l[c] = s; auto[r + ',' + c] = true; });
      });
    }
    return { L: L, auto: auto };
  }
  // Coluna principal (para gráficos, variação e análise): a coluna Total, senão a última de números.
  function colPrincipal(t) { if (t.colTotal && t.ocultas.indexOf(t.colTotal) < 0) return t.colTotal; if (t.texto) return 1; var v = t.vis.filter(function (c) { return c; }); return v.length ? v[v.length - 1] : 1; }

  // ── períodos ──
  var per = { tipo: 'mensal', mes: null, ano: null, n: 1 };
  function mesesDoPeriodo(p) {
    p = p || per;
    if (p.tipo === 'mensal') return [p.mes];
    var tam = p.tipo === 'trimestral' ? 3 : p.tipo === 'semestral' ? 6 : 12, ini = (p.n - 1) * tam + 1, o = [];
    for (var i = 0; i < tam; i++) o.push(p.ano + '-' + String(ini + i).padStart(2, '0'));
    return o;
  }
  function periodoAnterior(p) {
    p = p || per; var q = clone(p);
    if (q.tipo === 'mensal') { q.mes = mover(q.mes, -1); return q; }
    var max = q.tipo === 'trimestral' ? 4 : q.tipo === 'semestral' ? 2 : 1;
    if (q.tipo === 'anual') { q.ano = q.ano - 1; return q; }
    q.n--; if (q.n < 1) { q.n = max; q.ano--; } return q;
  }
  function rotuloPeriodo(p) {
    p = p || per;
    if (p.tipo === 'mensal') return mesNome(p.mes);
    if (p.tipo === 'trimestral') return p.n + 'º Trimestre de ' + p.ano;
    if (p.tipo === 'semestral') return p.n + 'º Semestre de ' + p.ano;
    return 'Ano de ' + p.ano;
  }
  function idPeriodo(p) { p = p || per; return p.tipo === 'mensal' ? p.mes : p.tipo === 'trimestral' ? p.ano + '-T' + p.n : p.tipo === 'semestral' ? p.ano + '-S' + p.n : String(p.ano); }
  function temDados(m) { var d = doc(m); return !!(d && d.tabelas && Object.keys(d.tabelas).some(function (k) { return (d.tabelas[k].ts || 0) > 0; })) || m === MOD.mesModelo; }
  // Tabela de um período: no mês, os valores do mês; nos outros, a soma dos meses (linha a linha, pelo nome).
  function tabelaPeriodo(t, p) {
    var ms = mesesDoPeriodo(p), dias = ms.reduce(function (s, m) { return s + diasNoMes(m); }, 0);
    if (p.tipo === 'mensal') {
      var d = docMes(p.mes), x = d.tabelas[t.id];
      var ctx = { dias: dias };
      if (t.indicadores) { var dA = doc(mover(p.mes, -1)); if (dA && dA.tabelas && dA.tabelas[t.id]) { var cA = calcular(t, dA.tabelas[t.id].linhas, { dias: diasNoMes(mover(p.mes, -1)) }).L, iF = idxRotulo(cA, /^ficam/); if (iF >= 0) ctx.exAnterior = cA[iF].map(num); } }
      if (t.interpretacao) { var ti = tab('t05'); ctx.indicadores = calcular(ti, d.tabelas.t05.linhas, tabelaCtxMes(ti, p.mes)).L; ctx.colTot = ti.colTotal; }
      return { linhas: x.linhas, ctx: ctx, meses: [p.mes], comDados: temDados(p.mes) ? 1 : 0 };
    }
    var usados = ms.filter(temDados), ordem = [], soma = {}, nM = {}, primeiro = {}, ultimo = {};
    usados.forEach(function (m) {
      var tb = docMes(m).tabelas[t.id]; if (!tb) return;
      var calc = t.indicadores ? calcular(t, tb.linhas, tabelaCtxMes(t, m)).L : tb.linhas;
      calc.forEach(function (l, r) {
        var k = t.indicadores ? r + '|' + norm(l[0]) : norm(l[0]); if (!k) return;
        if (!soma[k]) { soma[k] = [l[0]].concat(l.slice(1).map(function () { return null; })); ordem.push(k); nM[k] = 0; primeiro[k] = l; }
        ultimo[k] = l; nM[k]++;
        for (var c = 1; c < t.cols.length; c++) { if (t.texto) { if (l[c] !== '' && l[c] != null) soma[k][c] = l[c]; continue; } var n = num(l[c]); if (n != null) soma[k][c] = (soma[k][c] || 0) + n; }
      });
    });
    var L = ordem.map(function (k) {
      var l = soma[k].map(function (v) { return v == null ? '' : v; });
      if (t.indicadores) { var n0 = norm(l[0]); if (/^existencia/.test(n0)) l = clone(primeiro[k]); if (/camas reais/.test(n0)) l = l.map(function (v, c) { return c && v !== '' ? Math.round(v / nM[k] * 10) / 10 : v; }); }
      return l;
    });
    if (t.ranking) { var tot = L.filter(function (l) { return isTotal(l[0]); }); L = L.filter(function (l) { return !isTotal(l[0]); }).sort(function (a, b) { return (num(b[1]) || 0) - (num(a[1]) || 0); }).concat(tot); }
    if (!L.length) L = linhasVazias(t);
    var ctx2 = { dias: dias };
    if (t.interpretacao) { var ti2 = tab('t05'); ctx2.indicadores = calcular(ti2, tabelaPeriodo(ti2, p).linhas, { dias: dias }).L; ctx2.colTot = ti2.colTotal; }
    return { linhas: L, ctx: ctx2, meses: usados, comDados: usados.length };
  }
  function tabelaCtxMes(t, m) {
    var ctx = { dias: diasNoMes(m) };
    if (t.indicadores) { var dA = doc(mover(m, -1)); if (dA && dA.tabelas && dA.tabelas[t.id]) { var cA = calcular(t, dA.tabelas[t.id].linhas, { dias: diasNoMes(mover(m, -1)) }).L, iF = idxRotulo(cA, /^ficam/); if (iF >= 0) ctx.exAnterior = cA[iF].map(num); } }
    return ctx;
  }

  // ── variação e análise automática ──
  function valoresPorRotulo(t, L) { var c = colPrincipal(t), o = {}; L.forEach(function (l, r) { var k = t.indicadores ? r + '|' + norm(l[0]) : norm(l[0]); o[k] = num(l[c]); }); return o; }
  function varTxt(a, b) { if (a == null || b == null) return ''; if (b === 0) return a ? 'novo' : '0'; var d = a - b, p = d / b * 100; return (d > 0 ? '+' : '') + fmt(Math.round(d * 10) / 10) + ' (' + (p > 0 ? '+' : '') + p.toFixed(1).replace('.', ',') + '%)'; }
  function corVar(a, b) { return a == null || b == null ? '#64748B' : a > b ? '#15803D' : a < b ? '#B91C1C' : '#64748B'; }
  function analiseAuto(t, L, Lant, rot, rotAnt) {
    var c = colPrincipal(t), nome = t.cols[c] === 'Total' || /^total/i.test(t.cols[c]) ? '' : ' (' + t.cols[c] + ')';
    if (t.texto) {
      var foraR = L.filter(function (l) { return /acima|abaixo/i.test(String(l[3] || '')); }).map(function (l) { return l[0] + ' ' + String(l[3]).toLowerCase() + ' do valor de referência (' + fmt(num(l[1])) + ' · referência ' + l[2] + ')'; });
      return foraR.length ? 'Indicadores fora do padrão: ' + foraR.join('; ') + '.' : 'Todos os indicadores com valor de referência estão dentro do padrão.';
    }
    if (t.indicadores) {
      var g = function (re) { var i = idxRotulo(L, re); return i >= 0 ? num(L[i][t.colTotal]) : null; };
      var gA = function (re) { if (!Lant) return null; var i = idxRotulo(Lant, re); return i >= 0 ? num(Lant[i][t.colTotal]) : null; };
      var iTO = idxRotulo(L, /^taxa de ocupacao/), mx = null;
      if (iTO >= 0) t.servicos.forEach(function (c) { var v = num(L[iTO][c]); if (v != null && (!mx || v > mx.v)) mx = { s: t.cols[c], v: v }; });
      var partes = [];
      [['Admitidos', /^admitidos/], ['Saídos', /^saidos/], ['Taxa de ocupação', /^taxa de ocupacao/, '%'], ['Média de estadia', /^media de estadia/, ' dias'], ['Mortalidade bruta', /^mortalidade bruta/, '%']].forEach(function (x) {
        var v = g(x[1]); if (v == null) return; var a = gA(x[1]);
        partes.push(x[0] + ': ' + fmt(v) + (x[2] || '') + (a != null ? ' (' + varTxt(v, a) + ' em relação a ' + rotAnt + ')' : ''));
      });
      return partes.length ? 'No período, ' + partes.join('; ') + '.' + (mx ? ' Maior taxa de ocupação: ' + mx.s + ' (' + fmt(mx.v) + '%).' : '') : 'Sem dados no período.';
    }
    if (t.descritiva) {
      // linhas de natureza diferente (não se somam): descreve cada uma, com a variação
      var antD = Lant ? valoresPorRotulo(t, Lant) : null, ref = t.refLinha != null && L[t.refLinha] ? num(L[t.refLinha][c]) : null;
      var it = L.map(function (l) { var v = num(l[c]); if (v == null) return ''; var a = antD ? antD[norm(l[0])] : null;
        return l[0] + ': ' + fmt(v) + (ref && l !== L[t.refLinha] ? ' (' + (v / ref * 100).toFixed(1).replace('.', ',') + '% dos ' + String(L[t.refLinha][0]).toLowerCase() + ')' : '') + (a != null ? ' [' + varTxt(v, a) + ']' : ''); }).filter(Boolean);
      return it.length ? 'Durante o período em análise — ' + it.join('; ') + '.' + (antD ? ' Entre parênteses rectos, a variação em relação a ' + rotAnt + '.' : '') : 'Sem valores registados no período.';
    }
    var corpo = L.filter(function (l) { return !isTotal(l[0]) && !(t.totaisLinhas && t.totaisLinhas[l[0]]); }).map(function (l) { return { n: l[0], v: num(l[c]) }; }).filter(function (x) { return x.v != null; });
    var linhaTot = L.filter(function (l) { return isTotal(l[0]); })[0], tot = linhaTot ? num(linhaTot[c]) : corpo.reduce(function (s, x) { return s + x.v; }, 0);
    if (!corpo.length || !tot) return 'Sem valores registados no período.';
    var ord = corpo.slice().sort(function (a, b) { return b.v - a.v; });
    var txt = 'Durante o período em análise registaram-se ' + fmt(tot) + nome.toLowerCase() + ', com predomínio de ' + ord[0].n + ' (' + fmt(ord[0].v) + '; ' + (ord[0].v / tot * 100).toFixed(1).replace('.', ',') + '%)';
    if (ord[1] && ord[1].v) txt += ', seguido de ' + ord[1].n + ' (' + fmt(ord[1].v) + ')' + (ord[2] && ord[2].v ? ' e ' + ord[2].n + ' (' + fmt(ord[2].v) + ')' : '');
    txt += '.';
    if (Lant) {
      var ant = valoresPorRotulo(t, Lant), tA = null;
      Lant.forEach(function (l) { if (isTotal(l[0])) tA = num(l[c]); });
      if (tA == null) tA = corpo.reduce(function (s, x) { var v = ant[norm(x.n)]; return v != null ? s + v : s; }, 0) || null;
      if (tA) txt += ' Em relação a ' + rotAnt + ' (' + fmt(tA) + '), a variação foi de ' + varTxt(tot, tA) + '.';
      var vs = corpo.map(function (x) { return { n: x.n, d: x.v - (ant[norm(x.n)] || 0) }; }).filter(function (x) { return x.d; }).sort(function (a, b) { return b.d - a.d; });
      if (vs.length) { if (vs[0].d > 0) txt += ' Maior aumento: ' + vs[0].n + ' (+' + fmt(vs[0].d) + ').'; var u = vs[vs.length - 1]; if (u.d < 0) txt += ' Maior descida: ' + u.n + ' (' + fmt(u.d) + ').'; }
    }
    return txt;
  }

  // ── gráfico de cada tabela ──
  function cfgGrafico(t, L) {
    var c = colPrincipal(t), corpo = L.filter(function (l) { return !isTotal(l[0]) && !(t.totaisLinhas && t.totaisLinhas[l[0]]); });
    if (t.texto) {
      var it = corpo.filter(function (l) { return num(l[1]) != null && !/^dias/i.test(norm(l[0])); });
      return { type: 'bar', data: { labels: it.map(function (l) { return l[0]; }), datasets: [{ label: 'Valor', data: it.map(function (l) { return num(l[1]); }), backgroundColor: it.map(function (l) { return /acima|abaixo/i.test(String(l[3])) ? '#D64550' : '#1AAB40'; }), zeloManterCores: true }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } } };
    }
    if (t.indicadores) {
      var i = idxRotulo(L, /^taxa de ocupacao/), s = t.servicos.map(function (c) { return t.cols[c]; });
      return { type: 'bar', plugins: window.ZeloPBI && window.ZeloPBI.linhaRef ? [window.ZeloPBI.linhaRef(85, '#D64550', 'y', '85%')] : [], data: { labels: s, datasets: [{ label: 'Taxa de ocupação (%)', data: t.servicos.map(function (c) { return i >= 0 ? num(L[i][c]) : null; }), backgroundColor: CORES.slice(0, s.length), zeloManterCores: true }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, suggestedMax: 100 } } } };
    }
    var partes = t.colTotal ? (t.deTotal || []).slice() : [];
    if (t.descritiva) corpo = corpo.filter(function (l) { return !/c\.\s?c\.|\bcc\b/i.test(l[0]); });          // quantidades em c.c. não entram no mesmo gráfico
    var ord = corpo.filter(function (l) { return num(l[c]) != null; }).sort(function (a, b) { return (num(b[c]) || 0) - (num(a[c]) || 0); }).slice(0, 15);
    var curto = function (x) { x = String(x); return x.length > 34 ? x.slice(0, 33) + '…' : x; };
    if (partes.length > 1) return { type: 'bar', data: { labels: ord.map(function (l) { return curto(l[0]); }), datasets: partes.map(function (p, j) { return { label: t.cols[p], data: ord.map(function (l) { return num(l[p]) || 0; }), backgroundColor: CORES[j % CORES.length], stack: 's', zeloManterCores: true }; }) },
      options: { indexAxis: 'y', plugins: { legend: { display: true } }, scales: { x: { stacked: true, beginAtZero: true }, y: { stacked: true } } } };
    return { type: 'bar', data: { labels: ord.map(function (l) { return curto(l[0]); }), datasets: [{ label: t.cols[c], data: ord.map(function (l) { return num(l[c]); }), backgroundColor: ord.map(function (l, j) { return CORES[j % CORES.length]; }), zeloManterCores: true }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } } } };
  }

  // ── gráfico de pizza (partes de um todo) ──
  function pizzaFazSentido(t) { return !t.texto && !t.indicadores; }
  function tipoGrafico(t) { var e = (estrutura().tabelas[t.id] || {}).grafico; if (e === 'pizza' && !pizzaFazSentido(t)) e = 'barras'; return e || (pizzaFazSentido(t) ? 'ambos' : 'barras'); }
  function cfgPizza(t, L) {
    var c = colPrincipal(t), corpo = L.filter(function (l) { return !isTotal(l[0]) && !(t.totaisLinhas && t.totaisLinhas[l[0]]); });
    if (t.descritiva) corpo = corpo.filter(function (l) { return !/c\.\s?c\.|\bcc\b/i.test(l[0]); });
    if (t.refLinha != null) corpo = corpo.filter(function (l, i) { return i !== t.refLinha; });
    var it = corpo.map(function (l) { return { n: String(l[0]), v: num(l[c]) }; }).filter(function (x) { return x.v != null && x.v > 0; }).sort(function (a, b) { return b.v - a.v; });
    if (it.length > 10) { var resto = it.slice(9).reduce(function (s, x) { return s + x.v; }, 0); it = it.slice(0, 9).concat([{ n: 'Outros', v: resto }]); }
    var curto = function (x) { return x.length > 30 ? x.slice(0, 29) + '…' : x; };
    return { type: 'pie', data: { labels: it.map(function (x) { return curto(x.n); }), datasets: [{ data: it.map(function (x) { return x.v; }), backgroundColor: it.map(function (x, j) { return CORES[j % CORES.length]; }), borderColor: '#fff', borderWidth: 1.5, zeloManterCores: true }] },
      options: { zeloPizza: true, plugins: { legend: { display: true, position: 'right' } } } };
  }

  // ── desenho ──
  var selMode = {};
  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var IC = {
    mais: svg('<path d="M12 5v14M5 12h14"/>'), acima: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'), abaixo: svg('<path d="M12 5v14M5 12l7 7 7-7"/>'),
    copiar: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'), excel: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>'),
    pontos: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="19" r="1.7" fill="currentColor"/></svg>',
    retirar: svg('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'), repor: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'), sel: svg('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/>'),
    colar: svg('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V2h6v2"/>'), limpar: svg('<path d="M20 20H9L4 15l10-10 7 7-6 6"/>'), img: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>'),
    col: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/>'), lapis: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>')
  };
  // gráficos do ecrã com o dobro da resolução (letras e barras nítidas)
  function nitido(cfg) { cfg.options = cfg.options || {}; cfg.options.devicePixelRatio = Math.max(2, window.devicePixelRatio || 1); return cfg; }
  function editavel() { return per.tipo === 'mensal'; }
  function htmlTabela(t, ant, rot, rotA, dPer) {
    var h = '';
      var P = tabelaPeriodo(t, per), PA = tabelaPeriodo(t, ant), C = calcular(t, P.linhas, P.ctx), CA = PA.comDados ? calcular(t, PA.linhas, PA.ctx) : null;
      var vA = CA && P.comDados ? valoresPorRotulo(t, CA.L) : null, cP = colPrincipal(t), ed = editavel(), tb = per.tipo === 'mensal' ? dPer.tabelas[t.id] : null;
      var sm = selMode[t.id] && ed;
      var ferr = ed && !t.indicadores && !t.fixo, nRem = tb && tb.removidas ? tb.removidas.length : 0;
      h += '<section class="rh-t' + (sm ? ' sel' : '') + ((per.tipo === 'mensal' ? tb && ((tb.ts || 0) > 0 || tb.modelo) : P.comDados) ? ' cheia' : '') + '" id="rh-' + t.id + '" data-t="' + t.id + '"><header><span class="rh-num">Tabela ' + String(t.num).padStart(2, '0') + '</span><h3>' + esc(t.titulo) + '</h3><small>Hospital do Prenda · ' + esc(rot) + '</small>' +
        '<span class="rh-t-acc"><button type="button" class="rh-ib" data-a="copiar" title="Copiar a tabela" aria-label="Copiar a tabela">' + IC.copiar + '</button><button type="button" class="rh-ib" data-a="csv" title="Baixar tabela (Excel)" aria-label="Baixar tabela (Excel)">' + IC.excel + '</button><button type="button" class="rh-ib" data-a="menu-tab" title="Mais opções da tabela" aria-label="Mais opções da tabela" aria-haspopup="menu">' + IC.pontos + '</button></span></header>';
      if (sm) h += '<div class="rh-bar"><button type="button" data-a="sel-tudo">Selecionar tudo</button><button type="button" data-a="sel-preench">Selecionar preenchidos</button><span class="rh-cont">0 selecionadas</span><button type="button" data-a="copiar">Copiar</button><button type="button" data-a="colar">Colar</button><button type="button" data-a="eliminar" class="perigo">Limpar valores</button>' + (ferr ? '<button type="button" data-a="remover" class="perigo">Retirar linhas</button>' : '') + '<button type="button" data-a="sel">Cancelar seleção</button></div>';
      h += '<div class="rh-wrap"><table class="rh-tab"><thead><tr>' + (ferr ? '<th class="rh-rt" aria-label="Inserir linha"></th>' : '') + (sm ? '<th class="rh-ck"></th>' : '') + (t.ranking ? '<th class="n">#</th>' : '') + t.vis.map(function (i) { return '<th' + (i ? ' class="n"' : '') + '>' + esc(t.cols[i]) + '</th>'; }).join('') + (t.texto ? '' : '<th class="n rh-var">Variação</th>') + (ferr ? '<th class="rh-rt" aria-label="Opções da linha"></th>' : '') + '</tr></thead><tbody>';
      var ord = 0;
      C.L.forEach(function (l, r) {
        var tot = isTotal(l[0]) || (t.totaisLinhas && t.totaisLinhas[l[0]]);
        var k = t.indicadores ? r + '|' + norm(l[0]) : norm(l[0]), atual = num(l[cP]), antes = vA ? vA[k] : null;
        h += '<tr data-r="' + r + '"' + (tot ? ' class="tot"' : '') + '>' + (ferr ? '<td class="rh-rt">' + (tot ? '' : '<button type="button" class="rh-mais" data-a="lin-abaixo" data-r="' + r + '" title="Inserir linha abaixo" aria-label="Inserir linha abaixo">' + IC.mais + '</button>') + '</td>' : '') + (sm ? '<td class="rh-ck"><input type="checkbox" data-ck="' + r + '"></td>' : '') + (t.ranking ? '<td class="n rh-o">' + (tot ? '' : ++ord) + '</td>' : '');
        t.vis.forEach(function (c) {
          var a = C.auto[r + ',' + c], v = l[c];
          if (c === 0) h += '<td>' + (ed && !t.indicadores ? '<input class="rh-in rh-lab" data-r="' + r + '" data-c="0" value="' + esc(v) + '">' : esc(v)) + '</td>';
          else if (a || !ed) h += '<td class="n' + (a ? ' auto' : '') + (t.texto ? ' txt' : '') + '"' + (a ? ' title="Calculado automaticamente"' : '') + '>' + esc(typeof v === 'number' ? fmt(v) : v) + '</td>';
          else h += '<td class="n' + (t.texto ? ' txt' : '') + '"><input class="rh-in' + (t.texto ? ' t' : '') + '" data-r="' + r + '" data-c="' + c + '" value="' + esc(typeof v === 'number' ? fmt(v) : v) + '"' + (t.texto ? '' : ' inputmode="decimal"') + '></td>';
        });
        if (!t.texto) h += '<td class="n rh-var" style="color:' + corVar(atual, antes) + '">' + esc(varTxt(atual, antes)) + '</td>';
        if (ferr) h += '<td class="rh-rt">' + (tot ? '' : '<button type="button" class="rh-pt" data-a="menu-lin" data-r="' + r + '" title="Opções da linha" aria-label="Opções da linha" aria-haspopup="menu">' + IC.pontos + '</button>') + '</td>';
        h += '</tr>';
      });
      h += '</tbody></table></div>';
      if (nRem) h += '<div class="rh-fonte">' + nRem + ' linha(s) retirada(s) neste mês — continuam guardadas · <button type="button" class="rh-ib" style="width:auto;height:26px;padding:0 9px;font:700 12px Inter,sans-serif;color:var(--azul)" data-a="repor">Repor</button></div>';
      h += '<div class="rh-fonte">Fonte: ' + (ed ? '<input class="rh-fo" value="' + esc(tb ? tb.fonte : t.fonte) + '" placeholder="Fonte dos dados">' : esc((tb && tb.fonte) || t.fonte || '—')) + '</div>';
      var tg = tipoGrafico(t), altB = Math.max(240, Math.min(15, C.L.length) * 26 + 70);
      var gB = tg !== 'pizza' && window.ZeloPBI ? '<div class="rh-g1">' + window.ZeloPBI.marca(nitido(cfgGrafico(t, C.L)), altB) + '</div>' : '';
      var gP = tg !== 'barras' && pizzaFazSentido(t) && window.ZeloPBI ? '<div class="rh-g1">' + window.ZeloPBI.marca(nitido(cfgPizza(t, C.L)), 300) + '</div>' : '';
      h += '<div class="rh-graf"><div class="rh-graf-h"><b>Gráfico ' + String(t.num).padStart(2, '0') + ' — ' + esc(t.titulo) + '</b><span class="rh-graf-a">' +
        (pizzaFazSentido(t) && ed ? '<select data-tipo-graf aria-label="Tipo de gráfico"><option value="ambos"' + (tg === 'ambos' ? ' selected' : '') + '>Barras e pizza</option><option value="barras"' + (tg === 'barras' ? ' selected' : '') + '>Barras</option><option value="pizza"' + (tg === 'pizza' ? ' selected' : '') + '>Pizza</option></select>' : '') +
        '<button type="button" data-a="png">Baixar gráfico (PNG)</button></span></div><div class="rh-gs' + (gB && gP ? ' dois' : '') + '">' + gB + gP + '</div></div>';
      var anEd = per.tipo === 'mensal' ? (tb ? tb.analise : '') : ((dPer.analises || {})[t.id] || '');
      h += '<div class="rh-an"><b>Análise</b><p>' + esc(analiseAuto(t, C.L, CA ? CA.L : null, rot, rotA)) + '</p><textarea class="rh-ta" rows="3" placeholder="Análise / observações do serviço (opcional)">' + esc(anEd) + '</textarea></div></section>';
    return h;
  }
  // Redesenha só uma tabela (e as que dependem dela: Tabela 05 → 06)
  function renderTabela(id) {
    var ant = periodoAnterior(), rot = rotuloPeriodo(), rotA = rotuloPeriodo(ant), dPer = per.tipo === 'mensal' ? docMes(per.mes) : (doc(idPeriodo()) || { analises: {} });
    (id === 't05' ? ['t05', 't06'] : [id]).forEach(function (k) {
      var el = $('rh-' + k); if (!el) return;
      var w = document.createElement('div'); w.innerHTML = htmlTabela(tab(k), ant, rot, rotA, dPer);
      var novo = w.firstElementChild; el.parentNode.replaceChild(novo, el);
      if (window.ZeloPBI && window.ZeloPBI.montar) window.ZeloPBI.montar(novo);
    });
  }
  function render() {
    var box = $('rh-tabelas'); if (!box) return;
    var ant = periodoAnterior(), rot = rotuloPeriodo(), rotA = rotuloPeriodo(ant), secAtual = '', h = '', ind = '';
    var dPer = per.tipo === 'mensal' ? docMes(per.mes) : (doc(idPeriodo()) || { analises: {} });
    $('rh-titulo-per').textContent = rot;
    var pp = $('rh-papel-per'); if (pp) pp.textContent = 'Serviço de Estatística · ' + rot;
    var nCom = mesesDoPeriodo().filter(temDados).length;
    $('rh-info-per').textContent = per.tipo === 'mensal' ? (dPer.novo && per.mes !== MOD.mesModelo ? 'Mês ainda sem dados guardados — preencha as tabelas; grava sozinho.' : 'Editável · grava sozinho neste computador e no servidor') : 'Soma de ' + nCom + ' de ' + mesesDoPeriodo().length + ' mês(es) com dados · os valores editam-se no relatório mensal';
    tabelas().forEach(function (t) {
      if (t.sec !== secAtual) { secAtual = t.sec; h += '<h2 class="rh-sec">' + esc(t.sec) + (editavel() ? '<button type="button" class="rh-sec-b" data-nova-tab="' + esc(t.sec) + '">+ Tabela nesta secção</button>' : '') + '</h2>'; ind += '<div class="rh-ind-sec">' + esc(t.sec) + '</div>'; }
      ind += '<a href="#rh-' + t.id + '"><span><b>' + String(t.num).padStart(2, '0') + '</b> ' + esc(t.titulo) + '</span><i class="rh-dot" aria-hidden="true"></i></a>';
      h += htmlTabela(t, ant, rot, rotA, dPer);
    });
    var ret = tabelas(true).filter(function (t) { return t.removida; });
    if (ret.length) h += '<section class="rh-t rh-ret"><h3>Tabelas retiradas (' + ret.length + ')</h3><p>Os dados destas tabelas continuam guardados em todos os meses.</p>' + ret.map(function (t) { return '<div class="rh-ret-l"><span>' + esc(t.titulo) + '</span><button type="button" data-repor-tab="' + t.id + '">Repor</button></div>'; }).join('') + '</section>';
    box.innerHTML = h;
    renderAnos();
    var ix = $('rh-indice'); if (ix) ix.innerHTML = ind;
    var it = $('rh-intro'); if (it) { it.value = per.tipo === 'mensal' ? (dPer.intro || '') : ((dPer.analises || {})._intro || ''); }
    if (window.ZeloPBI && window.ZeloPBI.montar) window.ZeloPBI.montar(box);
  }

  // ── edição ──
  // Na edição usa a tabela que já está em memória (não a recria) — nada do que se escreve/cola se perde.
  function tabelaMes(id) { var d = docs[per.mes]; if (!d || !d.tabelas || !d.tabelas[id]) d = docMes(per.mes); return d.tabelas[id]; }
  function mudou(id) { var x = tabelaMes(id); x.ts = Date.now(); delete x.modelo; var d = docs[per.mes]; delete d.novo; guardar(per.mes); }
  var tRender = null;
  function reRender(foco) {
    clearTimeout(tRender);
    tRender = setTimeout(function () {
      var y = window.scrollY; if (foco) renderTabela(foco.t); else render(); window.scrollTo(0, y);
      if (foco) { var e = document.querySelector('[data-t="' + foco.t + '"] .rh-in[data-r="' + foco.r + '"][data-c="' + foco.c + '"]'); if (e) { e.focus(); try { e.setSelectionRange(e.value.length, e.value.length); } catch (x) {} } }
    }, 400);
  }
  function valorCelula(t, c, txt) { if (c === 0 || t.texto) return txt; var n = num(txt); return n == null ? (String(txt).trim() ? String(txt).trim() : '') : n; }
  function selecionadas(sec) { return Array.prototype.map.call(sec.querySelectorAll('[data-ck]:checked'), function (c) { return +c.dataset.ck; }); }
  function contar(sec) { var e = sec.querySelector('.rh-cont'); if (e) e.textContent = selecionadas(sec).length + ' selecionadas'; }
  function visCols(t) { return t.vis.map(function (c) { return t.cols[c]; }); }
  function visLinha(t, l) { return t.vis.map(function (c) { var v = l[c]; return typeof v === 'number' ? fmt(v) : (v == null ? '' : v); }); }
  function linhasParaTexto(t, L, rs) { return [visCols(t).join('\t')].concat(rs.map(function (r) { return visLinha(t, L[r]).join('\t'); })).join('\n'); }
  function copiar(t, sec) {
    var P = tabelaPeriodo(t, per), C = calcular(t, P.linhas, P.ctx), rs = selMode[t.id] ? selecionadas(sec) : [];
    if (!rs.length) rs = C.L.map(function (l, i) { return i; });
    var txt = linhasParaTexto(t, C.L, rs);
    try { sessionStorage.setItem('zeloRHClip', JSON.stringify({ t: t.id, cols: visCols(t), linhas: rs.map(function (r) { return visLinha(t, C.L[r]); }) })); } catch (e) {}
    var ok = function () { toast('Copiadas ' + rs.length + ' linha(s) — pode colar aqui, noutro mês ou no Excel'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, ok); else ok();
  }
  function textoParaLinhas(txt) {
    return String(txt || '').replace(/\r/g, '').split('\n').filter(function (l) { return l.trim() !== ''; }).map(function (l) { return l.split('\t'); });
  }
  // Cola linhas: as que têm o mesmo nome atualizam essa linha; as outras entram como linhas novas
  // (ou, se houver linhas selecionadas, preenchem essas pela ordem).
  function colarLinhas(t, sec, rows) {
    var x = tabelaMes(t.id), L = x.linhas, rs = selMode[t.id] ? selecionadas(sec) : [], n = 0, novas = 0;
    if (rows.length && norm(rows[0][0]) === norm(t.cols[0])) rows = rows.slice(1);           // cabeçalho
    L.forEach(function (l) { pad(l, t.cols.length); });
    rows.forEach(function (row, k) {
      if (t.ranking && /^\d+$/.test(String(row[0]).trim()) && row.length > t.cols.length - 0) row = row.slice(1); // coluna «#»
      var alvo = -1;
      L.forEach(function (l, i) { if (alvo < 0 && norm(l[0]) && norm(l[0]) === norm(row[0])) alvo = i; });
      if (alvo < 0 && rs.length > k) alvo = rs[k];
      if (alvo < 0) { if (t.indicadores || t.fixo) return; var nova = [String(row[0] || '').trim()]; for (var c = 1; c < t.cols.length; c++) nova.push(''); var iT = -1; L.forEach(function (l, i) { if (iT < 0 && isTotal(l[0])) iT = i; }); if (iT >= 0) L.splice(iT, 0, nova); else L.push(nova); alvo = iT >= 0 ? iT : L.length - 1; novas++; }
      if (isTotal(L[alvo][0])) return;
      pad(L[alvo], t.cols.length);
      for (var j = 1; j < t.vis.length && j < row.length; j++) { var c2 = t.vis[j]; L[alvo][c2] = valorCelula(t, c2, row[j]); }
      n++;
    });
    if (!n) { toast('Nada para colar'); return; }
    mudou(t.id); renderTabela(t.id); toast('Coladas ' + n + ' linha(s)' + (novas ? ' (' + novas + ' nova(s))' : ''));
  }
  function colar(t, sec) {
    var usar = function (txt) {
      var rows = textoParaLinhas(txt);
      if (!rows.length) { var c = null; try { c = JSON.parse(sessionStorage.getItem('zeloRHClip') || 'null'); } catch (e) {} if (c && c.linhas) rows = c.linhas.map(function (l) { return l.map(function (v) { return typeof v === 'number' ? fmt(v) : String(v == null ? '' : v); }); }); }
      if (!rows.length) { toast('Nada copiado ainda — use «Copiar» primeiro ou copie do Excel'); return; }
      colarLinhas(t, sec, rows);
    };
    if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(usar, function () { usar(''); }); else usar('');
  }
  function eliminar(t, sec) {
    var rs = selMode[t.id] ? selecionadas(sec) : [];
    if (!rs.length) { toast('Selecione primeiro as linhas («Selecionar»)'); return; }
    if (!confirm('Limpar os valores de ' + rs.length + ' linha(s) desta tabela? (os nomes das linhas ficam)')) return;
    var x = tabelaMes(t.id); rs.forEach(function (r) { if (x.linhas[r] && !isTotal(x.linhas[r][0])) { pad(x.linhas[r], t.cols.length); t.vis.forEach(function (c) { if (c) x.linhas[r][c] = ''; }); } });
    mudou(t.id); renderTabela(t.id); toast('Valores limpos em ' + rs.length + ' linha(s)');
  }
  function remover(t, sec) {
    var rs = selMode[t.id] ? selecionadas(sec) : [];
    if (!rs.length) { toast('Selecione primeiro as linhas a retirar («Selecionar»)'); return; }
    if (!confirm('Retirar ' + rs.length + ' linha(s) desta tabela neste mês? Ficam guardadas e podem ser repostas.')) return;
    var x = tabelaMes(t.id); x.removidas = x.removidas || [];
    rs.sort(function (a, b) { return b - a; }).forEach(function (r) { if (x.linhas[r] && !isTotal(x.linhas[r][0])) { x.removidas.push({ linha: x.linhas[r], pos: r, em: Date.now(), por: quem() }); x.linhas.splice(r, 1); } });
    mudou(t.id); renderTabela(t.id); toast('Linhas retiradas (podem ser repostas)');
  }
  function repor(t) {
    var x = tabelaMes(t.id); if (!x.removidas || !x.removidas.length) return;
    x.removidas.slice().reverse().forEach(function (o) { var iT = -1; x.linhas.forEach(function (l, i) { if (iT < 0 && isTotal(l[0])) iT = i; }); var p = Math.min(o.pos, iT >= 0 ? iT : x.linhas.length); x.linhas.splice(p, 0, o.linha); });
    x.removidas = []; mudou(t.id); renderTabela(t.id); toast('Linhas repostas');
  }
  function addLinha(t) {
    var x = tabelaMes(t.id), nova = ['']; for (var c = 1; c < t.cols.length; c++) nova.push('');
    var iT = -1; x.linhas.forEach(function (l, i) { if (iT < 0 && isTotal(l[0])) iT = i; });
    if (iT >= 0) x.linhas.splice(iT, 0, nova); else x.linhas.push(nova);
    mudou(t.id); renderTabela(t.id);
    var r = iT >= 0 ? iT : x.linhas.length - 1, e = document.querySelector('[data-t="' + t.id + '"] .rh-in[data-r="' + r + '"][data-c="0"]'); if (e) e.focus();
  }
  // ── menus (tabela e linha) — uma janela pequena junto ao botão ──
  var menuAb = null;
  function fecharMenu() { if (!menuAb) return; menuAb.el.remove(); if (menuAb.btn) { menuAb.btn.classList.remove('on'); menuAb.btn.setAttribute('aria-expanded', 'false'); } menuAb = null; }
  function abrirMenu(btn, itens, aoEscolher) {
    var era = menuAb && menuAb.btn === btn; fecharMenu(); if (era) return;
    var m = document.createElement('div'); m.className = 'rh-menu'; m.setAttribute('role', 'menu');
    m.innerHTML = itens.map(function (it) {
      if (it === '-') return '<hr>';
      if (it.titulo) return '<div class="rh-menu-t">' + esc(it.titulo) + '</div>';
      return '<button type="button" role="menuitem" data-m="' + it.a + '"' + (it.perigo ? ' class="perigo"' : '') + (it.off ? ' disabled' : '') + '>' + (it.ic || '') + esc(it.txt) + '</button>';
    }).join('');
    document.body.appendChild(m);
    menuAb = { el: m, btn: btn }; posMenu();
    btn.classList.add('on'); btn.setAttribute('aria-expanded', 'true');
    m.addEventListener('click', function (e) { var b = e.target.closest('[data-m]'); if (!b || b.disabled) return; var a = b.dataset.m; fecharMenu(); aoEscolher(a); });
    var pr = m.querySelector('button:not([disabled])'); if (pr) pr.focus();
  }
  document.addEventListener('mousedown', function (e) { if (menuAb && !menuAb.el.contains(e.target) && e.target.closest('[data-a="menu-tab"],[data-a="menu-lin"]') !== menuAb.btn) fecharMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharMenu(); });
  // a janela acompanha o botão quando a página se desloca; fecha se o botão sair do ecrã
  function posMenu() {
    if (!menuAb) return; var m = menuAb.el, r = menuAb.btn.getBoundingClientRect();
    if (!menuAb.btn.isConnected || r.bottom < 0 || r.top > window.innerHeight) { fecharMenu(); return; }
    var w = m.offsetWidth, h = m.offsetHeight, x = Math.min(r.right - w, window.innerWidth - w - 8), y = r.bottom + 4;
    if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 4);
    m.style.left = Math.max(8, x) + 'px'; m.style.top = y + 'px';
  }
  window.addEventListener('scroll', posMenu, true);
  window.addEventListener('resize', fecharMenu);
  function eTotal(t, l) { return !l || isTotal(l[0]) || !!(t.totaisLinhas && t.totaisLinhas[l[0]]); }
  function menuLinha(t, r, btn) {
    var L = tabelaMes(t.id).linhas, ant = L[r - 1], seg = L[r + 1];
    abrirMenu(btn, [
      { a: 'lin-abaixo', txt: 'Inserir linha abaixo', ic: IC.mais }, { a: 'lin-acima', txt: 'Inserir linha acima', ic: IC.acima },
      { a: 'lin-dup', txt: 'Duplicar linha', ic: IC.copiar }, '-',
      { a: 'lin-cima', txt: 'Mover para cima', ic: IC.acima, off: !ant || eTotal(t, ant) }, { a: 'lin-baixo', txt: 'Mover para baixo', ic: IC.abaixo, off: !seg || eTotal(t, seg) }, '-',
      { a: 'lin-ret', txt: 'Retirar linha (fica guardada)', ic: IC.retirar, perigo: true }
    ], function (a) { linhaOp(t, a, r); });
  }
  function menuTabela(t, btn) {
    var ed = editavel(), ferr = ed && !t.indicadores && !t.fixo, tb = ed ? tabelaMes(t.id) : null, nRem = tb && tb.removidas ? tb.removidas.length : 0, it = [];
    if (ed) {
      it.push({ titulo: 'Linhas' });
      if (ferr) it.push({ a: 'add', txt: 'Linha nova no fim', ic: IC.mais });
      it.push({ a: 'sel', txt: selMode[t.id] ? 'Cancelar seleção' : 'Selecionar linhas', ic: IC.sel }, { a: 'colar', txt: 'Colar (do Excel ou de outro mês)', ic: IC.colar }, { a: 'eliminar', txt: 'Limpar valores (linhas selecionadas)', ic: IC.limpar, perigo: true });
      if (ferr) it.push({ a: 'remover', txt: 'Retirar linhas selecionadas', ic: IC.retirar, perigo: true });
      if (nRem) it.push({ a: 'repor', txt: 'Repor linhas retiradas (' + nRem + ')', ic: IC.repor });
      it.push('-');
    }
    it.push({ titulo: 'Gráfico e tabela' }, { a: 'png', txt: 'Baixar gráfico (PNG, alta resolução)', ic: IC.img }, { a: 'csv', txt: 'Baixar tabela (Excel)', ic: IC.excel }, { a: 'copiar', txt: 'Copiar a tabela', ic: IC.copiar });
    if (ed) {
      it.push('-', { titulo: 'Estrutura (em todos os meses)' }, { a: 'col-add', txt: 'Acrescentar coluna', ic: IC.col }, { a: 'col-ren', txt: 'Renomear coluna', ic: IC.lapis }, { a: 'col-ret', txt: 'Retirar coluna', ic: IC.retirar, perigo: true });
      if (t.ocultas.length) it.push({ a: 'col-repor', txt: 'Repor colunas retiradas (' + t.ocultas.length + ')', ic: IC.repor });
      it.push({ a: 'tab-ren', txt: 'Renomear tabela', ic: IC.lapis }, { a: 'tab-ret', txt: 'Retirar tabela', ic: IC.retirar, perigo: true });
    }
    abrirMenu(btn, it, function (a) { acao(a, t, null, null); });
  }
  // Inserir / duplicar / mover / retirar uma linha (como no Word). Retirar guarda a linha — pode ser reposta.
  function linhaOp(t, a, r) {
    if (!editavel() || t.indicadores || t.fixo) return;
    var x = tabelaMes(t.id), L = x.linhas; if (!L[r] || eTotal(t, L[r])) return;
    L.forEach(function (l) { pad(l, t.cols.length); });
    var vazia = function () { var n = ['']; for (var c = 1; c < t.cols.length; c++) n.push(''); return n; }, foco = r;
    if (a === 'lin-abaixo') { L.splice(r + 1, 0, vazia()); foco = r + 1; }
    else if (a === 'lin-acima') { L.splice(r, 0, vazia()); foco = r; }
    else if (a === 'lin-dup') { L.splice(r + 1, 0, [String(L[r][0] || '') + ' (cópia)'].concat(clone(L[r].slice(1)))); foco = r + 1; }
    else if (a === 'lin-cima') { if (!L[r - 1] || eTotal(t, L[r - 1])) return; var c1 = L[r - 1]; L[r - 1] = L[r]; L[r] = c1; foco = r - 1; }
    else if (a === 'lin-baixo') { if (!L[r + 1] || eTotal(t, L[r + 1])) return; var c2 = L[r + 1]; L[r + 1] = L[r]; L[r] = c2; foco = r + 1; }
    else if (a === 'lin-ret') {
      if (!confirm('Retirar a linha «' + (L[r][0] || 'sem nome') + '» desta tabela neste mês?\nFica guardada e pode ser reposta.')) return;
      x.removidas = x.removidas || []; x.removidas.push({ linha: L[r], pos: r, em: Date.now(), por: quem() }); L.splice(r, 1); foco = -1;
    } else return;
    clearTimeout(tRender); mudou(t.id); renderTabela(t.id);
    if (a === 'lin-ret') { toast('Linha retirada — pode repô-la («Repor»)'); return; }
    var e = document.querySelector('[data-t="' + t.id + '"] .rh-in[data-r="' + foco + '"][data-c="0"]'); if (e) { e.focus(); if (a === 'lin-dup') e.select(); }
    if (a === 'lin-abaixo' || a === 'lin-acima') toast('Linha nova — escreva o nome e os valores');
  }
  function csv(t) {
    var P = tabelaPeriodo(t, per), C = calcular(t, P.linhas, P.ctx);
    var linhas = [visCols(t)].concat(C.L.map(function (l) { return visLinha(t, l); }));
    var txt = '﻿' + linhas.map(function (l) { return l.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
    baixar(new Blob([txt], { type: 'text/csv;charset=utf-8' }), 'Tabela_' + String(t.num).padStart(2, '0') + '_' + idPeriodo() + '.csv');
  }
  // PNG em alta resolução (3×): desenhado fora do ecrã, com o título por cima.
  function png(t, sec) {
    var P = tabelaPeriodo(t, per), C = calcular(t, P.linhas, P.ctx), tg = tipoGrafico(t), cfgs = [], suf = [];
    if (tg !== 'pizza') { var cb = cfgGrafico(t, C.L); cb.__w = 1100; cb.__h = Math.max(320, Math.min(15, C.L.length) * 32 + 100); cfgs.push(cb); suf.push('_barras'); }
    if (tg !== 'barras' && pizzaFazSentido(t)) { var cp = cfgPizza(t, C.L); cp.__w = 1100; cp.__h = 460; cfgs.push(cp); suf.push('_pizza'); }
    if (!cfgs.length || !window.ZeloPBI || !window.ZeloPBI.imagens) { toast('O gráfico ainda não está pronto'); return; }
    cfgs.forEach(function (c) { c.__dpr = 3; c.__png = true; });
    window.ZeloPBI.imagens(cfgs, 1100, 400).then(function (r) {
      r.forEach(function (im, k) { if (im && im.url) pngUm(t, im, cfgs.length > 1 ? suf[k] : ''); else toast('Não foi possível desenhar o gráfico'); });
    });
  }
  function pngUm(t, im, suf) {
    var img = new Image();
    img.onload = function () {
      var esc3 = img.width / im.w, topo = Math.round(64 * esc3), c2 = document.createElement('canvas'); c2.width = img.width; c2.height = img.height + topo;
      var g = c2.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c2.width, c2.height);
      g.fillStyle = '#0F172A'; g.font = 'bold ' + Math.round(19 * esc3) + 'px Inter, Arial, sans-serif';
      g.fillText('Gráfico ' + String(t.num).padStart(2, '0') + ' — ' + t.titulo + ' · ' + rotuloPeriodo(), Math.round(18 * esc3), Math.round(40 * esc3)); g.drawImage(img, 0, topo);
      c2.toBlob(function (b) { baixar(b, 'Grafico_' + String(t.num).padStart(2, '0') + suf + '_' + idPeriodo() + '.png'); });
    };
    img.src = im.url;
  }
  function baixar(blob, nome) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }


  // ── janela simples de formulário (sem «prompt» do navegador) ──
  function pedir(titulo, campos, botao) {
    return new Promise(function (ok) {
      var ov = document.createElement('div'); ov.className = 'rh-mod';
      ov.innerHTML = '<form class="rh-mod-c" role="dialog" aria-label="' + esc(titulo) + '"><h3>' + esc(titulo) + '</h3>' + campos.map(function (c, i) {
        if (c.tipo === 'select') return '<label>' + esc(c.rot) + '<select name="f' + i + '">' + c.opcoes.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(c.valor) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>';
        if (c.tipo === 'check') return '<label class="ck"><input type="checkbox" name="f' + i + '"' + (c.valor ? ' checked' : '') + '> ' + esc(c.rot) + '</label>';
        return '<label>' + esc(c.rot) + '<input name="f' + i + '" value="' + esc(c.valor || '') + '" placeholder="' + esc(c.ph || '') + '"></label>';
      }).join('') + '<div class="rh-mod-b"><button type="button" data-x>Cancelar</button><button type="submit" class="p">' + esc(botao || 'Confirmar') + '</button></div></form>';
      document.body.appendChild(ov);
      var f = ov.querySelector('form'), fim = function (v) { ov.remove(); ok(v); };
      f.addEventListener('submit', function (e) { e.preventDefault(); fim(campos.map(function (c, i) { var el = f.elements['f' + i]; return c.tipo === 'check' ? el.checked : el.value.trim(); })); });
      ov.querySelector('[data-x]').addEventListener('click', function () { fim(null); });
      ov.addEventListener('click', function (e) { if (e.target === ov) fim(null); });
      var pr = f.querySelector('input,select'); if (pr) pr.focus();
    });
  }
  function eTab(id) { var e = estrutura(); e.tabelas[id] = e.tabelas[id] || {}; return e.tabelas[id]; }
  // ── estrutura: colunas ──
  function colAdd(t) {
    pedir('Nova coluna — ' + t.titulo, [{ rot: 'Nome da coluna', valor: '', ph: 'ex.: Pediatria' }], 'Acrescentar').then(function (v) {
      if (!v || !v[0]) return;
      var x = eTab(t.id); x.cols = t.cols.concat([v[0]]); estruturaMudou(t.id); render(); toast('Coluna «' + v[0] + '» acrescentada (em todos os meses)');
    });
  }
  function colEscolher(t, titulo) { return t.vis.filter(function (c) { return c; }).map(function (c) { return [c, t.cols[c]]; }); }
  function colRen(t) {
    pedir('Renomear coluna — ' + t.titulo, [{ rot: 'Coluna', tipo: 'select', opcoes: colEscolher(t) }, { rot: 'Novo nome', valor: '' }], 'Renomear').then(function (v) {
      if (!v || !v[1]) return; var x = eTab(t.id); x.cols = t.cols.slice(); x.cols[+v[0]] = v[1]; estruturaMudou(t.id); render(); toast('Coluna renomeada');
    });
  }
  function colRet(t) {
    var op = colEscolher(t); if (op.length < 1) return;
    pedir('Retirar coluna — ' + t.titulo, [{ rot: 'Coluna a retirar (os valores ficam guardados e pode repor)', tipo: 'select', opcoes: op }], 'Retirar').then(function (v) {
      if (!v) return; var x = eTab(t.id); x.cols = t.cols.slice(); x.ocultas = (x.ocultas || []).concat([+v[0]]); estruturaMudou(t.id); render(); toast('Coluna retirada — os valores continuam guardados');
    });
  }
  function colRepor(t) { var x = eTab(t.id); x.ocultas = []; estruturaMudou(t.id); render(); toast('Colunas repostas, com os valores'); }
  // ── estrutura: tabelas ──
  function tabRen(t) {
    pedir('Renomear tabela', [{ rot: 'Título', valor: t.titulo }], 'Renomear').then(function (v) { if (!v || !v[0]) return; eTab(t.id).titulo = v[0]; estruturaMudou(t.id); render(); });
  }
  function tabRet(t) {
    if (!confirm('Retirar a Tabela ' + String(t.num).padStart(2, '0') + ' — ' + t.titulo + ' do relatório?\nOs dados de todos os meses ficam guardados e a tabela pode ser reposta.')) return;
    eTab(t.id).removida = { em: Date.now(), por: quem() }; estruturaMudou(t.id); render(); toast('Tabela retirada — pode repô-la no fim da página');
  }
  function tabRepor(id) { eTab(id).removida = null; estruturaMudou(id); render(); toast('Tabela reposta, com os dados'); }
  function tabAdd(sec) {
    var secs = []; tabelas(true).forEach(function (t) { if (secs.indexOf(t.sec) < 0) secs.push(t.sec); });
    pedir('Nova tabela', [
      { rot: 'Título', valor: '', ph: 'ex.: Consultas de Pediatria' },
      { rot: 'Secção', tipo: 'select', valor: sec || secs[0], opcoes: secs.map(function (x) { return [x, x]; }).concat([['__nova', 'Nova secção…']]) },
      { rot: 'Nome da nova secção (se escolheu «Nova secção»)', valor: '' },
      { rot: 'Colunas (separadas por ponto e vírgula)', valor: 'Designação; Nº' },
      { rot: 'Linha de TOTAL (soma das linhas)', tipo: 'check', valor: true },
      { rot: 'Coluna Total (soma das colunas de números)', tipo: 'check', valor: false }
    ], 'Criar tabela').then(function (v) {
      if (!v) return;
      if (!v[0]) { toast('Escreva o título da tabela'); return; }
      var sc = v[1] === '__nova' ? (v[2] || 'Outras tabelas') : v[1];
      var cols = v[3].split(';').map(function (x) { return x.trim(); }).filter(Boolean); if (cols.length < 2) cols = [cols[0] || 'Designação', 'Nº'];
      var def = { id: 'x' + Date.now().toString(36), sec: sc, titulo: v[0], fonte: '', cols: cols, linhas: [], analise: '', linhaTotal: !!v[4], criado: Date.now(), por: quem() };
      if (v[5]) { def.cols = cols.concat(['Total']); def.colTotal = def.cols.length - 1; }
      def.baseLen = def.cols.length;
      var vazia = [''].concat(def.cols.slice(1).map(function () { return ''; }));
      def.linhas = [vazia.slice()].concat(def.linhaTotal ? [['TOTAL'].concat(vazia.slice(1))] : []);
      var x = eTab(def.id); x.extra = true; x.def = def; estruturaMudou(def.id); render();
      var el = $('rh-' + def.id); if (el) el.scrollIntoView({ behavior: 'smooth' });
      toast('Tabela criada — aparece em todos os meses');
    });
  }
  // ── arquivo por anos ──
  function anosComDados() {
    var a = {}; a[new Date().getFullYear()] = 1; if (per.ano) a[per.ano] = 1; if (per.mes) a[+per.mes.slice(0, 4)] = 1;
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i), m = k && k.indexOf(LSK) === 0 && k.slice(LSK.length).match(/^(\d{4})/); if (m) a[+m[1]] = 1; } } catch (e) {}
    Object.keys(docs).forEach(function (k) { var m = k.match(/^(\d{4})/); if (m && docs[k] && docs[k].tabelas && Object.keys(docs[k].tabelas).some(function (t) { return (docs[k].tabelas[t].ts || 0) > 0; })) a[+m[1]] = 1; });
    return Object.keys(a).map(Number).sort(function (x, y) { return y - x; });
  }
  function renderAnos() {
    var box = $('rh-anos'); if (!box) return;
    var MES3 = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    var anoAt = per.tipo === 'mensal' ? +per.mes.slice(0, 4) : per.ano;
    box.innerHTML = anosComDados().map(function (a) {
      var on = function (tipo, n) { if (per.tipo !== tipo) return false; if (tipo === 'mensal') return per.mes === a + '-' + String(n).padStart(2, '0'); return per.ano === a && (tipo === 'anual' || per.n === n); };
      var chip = function (tipo, n, txt, tem) { return '<button type="button" class="rh-chip' + (on(tipo, n) ? ' on' : '') + (tem ? ' tem' : '') + '" data-ano="' + a + '" data-tipo="' + tipo + '" data-n="' + n + '"' + (tem ? ' title="Com dados"' : '') + '>' + txt + '</button>'; };
      var meses = MES3.map(function (m, i) { return chip('mensal', i + 1, m, temDados(a + '-' + String(i + 1).padStart(2, '0'))); }).join('');
      return '<details class="rh-ano"' + (a === anoAt ? ' open' : '') + '><summary>' + a + '</summary><div class="rh-chips">' + meses + '<span class="rh-sep"></span>' +
        [1, 2, 3, 4].map(function (q) { return chip('trimestral', q, q + 'º Trim.'); }).join('') + [1, 2].map(function (q) { return chip('semestral', q, q + 'º Sem.'); }).join('') + chip('anual', 1, 'Anual') + '</div></details>';
    }).join('');
  }
  function irPara(tipo, ano, n) {
    per.tipo = tipo; per.ano = ano; per.n = n;
    if (tipo === 'mensal') per.mes = ano + '-' + String(n).padStart(2, '0');
    $('rh-tipo').value = tipo; if (per.mes) $('rh-mes').value = per.mes; $('rh-ano').value = ano;
    $('rh-mes').hidden = tipo !== 'mensal'; $('rh-ano').hidden = tipo === 'mensal'; $('rh-n').hidden = tipo === 'mensal' || tipo === 'anual';
    if (tipo === 'trimestral' || tipo === 'semestral') { var max = tipo === 'trimestral' ? 4 : 2, el = $('rh-n'); el.innerHTML = ''; for (var i = 1; i <= max; i++) el.innerHTML += '<option value="' + i + '">' + i + 'º ' + (tipo === 'trimestral' ? 'trimestre' : 'semestre') + '</option>'; el.value = String(n); }
    render(); window.scrollTo({ top: 0 });
  }
  function ligarEventos() {
    var box = $('rh-tabelas');
    box.addEventListener('click', function (e) {
      var nt = e.target.closest('[data-nova-tab]'); if (nt) return tabAdd(nt.dataset.novaTab);
      var rp = e.target.closest('[data-repor-tab]'); if (rp) return tabRepor(rp.dataset.reporTab);
      var b = e.target.closest('[data-a]'); if (!b) return;
      var sec = b.closest('[data-t]'), t = tab(sec.dataset.t), a = b.dataset.a;
      if (a === 'menu-tab') return menuTabela(t, b);
      if (a === 'menu-lin') return menuLinha(t, +b.dataset.r, b);
      return acao(a, t, sec, b.dataset.r != null ? +b.dataset.r : null);
    });
    box.addEventListener('change', function (e) {
      if (e.target.matches('[data-ck]')) contar(e.target.closest('[data-t]'));
      if (e.target.matches('[data-tipo-graf]')) { var id = e.target.closest('[data-t]').dataset.t; eTab(id).grafico = e.target.value; estruturaMudou(id); renderTabela(id); }
    });
    ligarResto(box);
  }
  function acao(a, t, sec, r) {
      if (!sec) sec = $('rh-' + t.id);
      if (/^lin-/.test(a)) return linhaOp(t, a, r);
      if (a === 'sel') { selMode[t.id] = !selMode[t.id]; renderTabela(t.id); return; }
      if (a === 'sel-tudo') { sec.querySelectorAll('[data-ck]').forEach(function (c) { c.checked = true; }); contar(sec); return; }
      if (a === 'sel-preench') { sec.querySelectorAll('tbody tr').forEach(function (tr) { var ck = tr.querySelector('[data-ck]'); if (!ck) return; ck.checked = Array.prototype.some.call(tr.querySelectorAll('.rh-in:not(.rh-lab)'), function (i) { return i.value.trim() !== ''; }); }); contar(sec); return; }
      if (a === 'copiar') return copiar(t, sec);
      if (a === 'colar') return colar(t, sec);
      if (a === 'eliminar') return eliminar(t, sec);
      if (a === 'remover') return remover(t, sec);
      if (a === 'repor') return repor(t);
      if (a === 'add') return addLinha(t);
      if (a === 'csv') return csv(t);
      if (a === 'png') return png(t, sec);
      if (a === 'col-add') return colAdd(t);
      if (a === 'col-ren') return colRen(t);
      if (a === 'col-ret') return colRet(t);
      if (a === 'col-repor') return colRepor(t);
      if (a === 'tab-ren') return tabRen(t);
      if (a === 'tab-ret') return tabRet(t);
  }
  function ligarResto(box) {
    box.addEventListener('input', function (e) {
      var el = e.target, sec = el.closest('[data-t]'); if (!sec || !editavel()) return;
      var t = tab(sec.dataset.t), x = tabelaMes(t.id);
      if (el.classList.contains('rh-in')) {
        var r = +el.dataset.r, c = +el.dataset.c; if (!x.linhas[r]) return;
        pad(x.linhas[r], t.cols.length); x.linhas[r][c] = valorCelula(t, c, el.value); mudou(t.id); reRender({ t: t.id, r: r, c: c });
      } else if (el.classList.contains('rh-fo')) { x.fonte = el.value; mudou(t.id); }
      else if (el.classList.contains('rh-ta')) { x.analise = el.value; mudou(t.id); }
    });
    // texto de análise nos períodos (trimestral, semestral, anual)
    box.addEventListener('input', function (e) {
      if (editavel() || !e.target.classList.contains('rh-ta')) return;
      var id = idPeriodo(), d = docs[id] || doc(id) || { periodo: id, analises: {} }; d.analises = d.analises || {};
      d.analises[e.target.closest('[data-t]').dataset.t] = e.target.value; d.analisesTs = Date.now(); docs[id] = d; guardar(id);
    });
    // Colar um bloco (Excel) numa célula: distribui pelas células à direita e abaixo (acrescenta linhas se faltar)
    box.addEventListener('paste', function (e) {
      var el = e.target; if (!el.classList || !el.classList.contains('rh-in') || !editavel()) return;
      var txt = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(txt)) return;
      e.preventDefault();
      var sec = el.closest('[data-t]'), t = tab(sec.dataset.t), x = tabelaMes(t.id), r0 = +el.dataset.r, c0 = +el.dataset.c, rows = textoParaLinhas(txt);
      rows.forEach(function (row, i) {
        var r = r0 + i;
        while (!x.linhas[r] || (isTotal(x.linhas[r][0]) && i > 0 && c0 === 0)) { if (t.indicadores || t.fixo) return; var nova = ['']; for (var c = 1; c < t.cols.length; c++) nova.push(''); var iT = -1; x.linhas.forEach(function (l, j) { if (iT < 0 && isTotal(l[0])) iT = j; }); if (iT >= 0 && iT <= r) x.linhas.splice(iT, 0, nova); else x.linhas.push(nova); }
        if (isTotal(x.linhas[r][0])) return;
        pad(x.linhas[r], t.cols.length); var p0 = t.vis.indexOf(c0);
        row.forEach(function (v, j) { var c = t.vis[p0 + j]; if (c != null) x.linhas[r][c] = valorCelula(t, c, v); });
      });
      mudou(t.id); renderTabela(t.id); toast('Colado: ' + rows.length + ' linha(s)');
    });
    // Ctrl+C com linhas selecionadas copia essas linhas
    box.addEventListener('keydown', function (e) {
      var el = e.target;
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') { var sec = el.closest && el.closest('[data-t]'); if (sec && selMode[sec.dataset.t] && selecionadas(sec).length && !(window.getSelection() && String(window.getSelection()))) { e.preventDefault(); copiar(tab(sec.dataset.t), sec); } }
      if (!el.classList || !el.classList.contains('rh-in')) return;
      var mv = { ArrowDown: [1, 0], ArrowUp: [-1, 0], Enter: [1, 0] }[e.key];
      if (mv) { var s = el.closest('[data-t]'), n = s.querySelector('.rh-in[data-r="' + (+el.dataset.r + mv[0]) + '"][data-c="' + el.dataset.c + '"]'); if (n) { e.preventDefault(); n.focus(); n.select(); } }
    });
    var anos = $('rh-anos'); if (anos) anos.addEventListener('click', function (e) { var c = e.target.closest('.rh-chip'); if (c) irPara(c.dataset.tipo, +c.dataset.ano, +c.dataset.n); });
    var bt = $('rh-nova-tabela'); if (bt) bt.addEventListener('click', function () { if (!editavel()) { toast('As tabelas acrescentam-se no relatório Mensal'); return; } tabAdd(); });
    $('rh-intro').addEventListener('input', function (e) {
      if (editavel()) { var d = docMes(per.mes); d.intro = e.target.value; d.introTs = Date.now(); delete d.novo; guardar(per.mes); }
      else { var id = idPeriodo(), d2 = docs[id] || doc(id) || { periodo: id, analises: {} }; d2.analises = d2.analises || {}; d2.analises._intro = e.target.value; d2.analisesTs = Date.now(); docs[id] = d2; guardar(id); }
    });
  }

  // ── seletor de período ──
  function lerSeletor() {
    per.tipo = $('rh-tipo').value;
    $('rh-mes').hidden = per.tipo !== 'mensal'; $('rh-ano').hidden = per.tipo === 'mensal'; $('rh-n').hidden = per.tipo === 'mensal' || per.tipo === 'anual';
    if (per.tipo === 'mensal') per.mes = $('rh-mes').value || per.mes;
    else {
      per.ano = +$('rh-ano').value || new Date().getFullYear();
      var n = $('rh-n'), max = per.tipo === 'trimestral' ? 4 : 2, v = +n.value || 1;
      n.innerHTML = ''; for (var i = 1; i <= max; i++) n.innerHTML += '<option value="' + i + '">' + i + 'º ' + (per.tipo === 'trimestral' ? 'trimestre' : 'semestre') + '</option>';
      n.value = String(Math.min(v, max)); per.n = per.tipo === 'anual' ? 1 : +n.value;
    }
    render();
  }

  // ── PDF ──
  function pdf() {
    var imgs = {};
    var go = function () {
      if (!window.ZeloPDF || !window.jspdf) { toast('O gerador de PDF não carregou — tente outra vez'); return; }
      var d = window.ZeloPDF.novo({ orientation: 'portrait' }), W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(), M = 14, CW = W - 28;
      var rot = rotuloPeriodo(), ant = periodoAnterior(), rotA = rotuloPeriodo(ant);
      var y = window.ZeloPDF.cabecalho(d, per.tipo === 'mensal' ? 'Relatório mensal do hospital' : 'Relatório mensal do hospital — ' + ({ trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' })[per.tipo], 'Hospital do Prenda · ' + rot);
      var texto = function (t, tam, neg) {
        d.setFont('helvetica', neg ? 'bold' : 'normal'); d.setFontSize(tam || 9.5); d.setTextColor(30, 30, 30);
        d.splitTextToSize(String(t), CW).forEach(function (ln) { if (y > H - 24) { d.addPage(); y = 20; } d.text(ln, M, y); y += (tam || 9.5) * 0.45; }); y += 2;
      };
      var intro = $('rh-intro').value; if (intro.trim()) { y = window.ZeloPDF.secao(d, y, 'Introdução'); intro.split(/\n\n+/).forEach(function (p) { texto(p); }); }
      var secAt = '', ns = 0;
      tabelas().forEach(function (t) {
        if (t.sec !== secAt) { secAt = t.sec; y = window.ZeloPDF.secao(d, y + 2, (++ns) + '. ' + t.sec); }
        var P = tabelaPeriodo(t, per), PA = tabelaPeriodo(t, ant), C = calcular(t, P.linhas, P.ctx), CA = PA.comDados ? calcular(t, PA.linhas, PA.ctx) : null, vA = CA ? valoresPorRotulo(t, CA.L) : null, cP = colPrincipal(t);
        if (y > H - 50) { d.addPage(); y = 20; }
        d.setFont('helvetica', 'bold'); d.setFontSize(9.5); d.setTextColor(20, 20, 20);
        d.splitTextToSize('Tabela ' + String(t.num).padStart(2, '0') + ' – ' + t.titulo + '. Hospital do Prenda, ' + rot + '.', CW).forEach(function (ln) { d.text(ln, M, y); y += 4.4; });
        var semVar = t.texto || t.indicadores, ord = 0;
        var head = (t.ranking ? ['#'] : []).concat(visCols(t)).concat(semVar ? [] : ['Variação']);
        var body = C.L.map(function (l, r) {
          var tot = isTotal(l[0]) || (t.totaisLinhas && t.totaisLinhas[l[0]]), k = t.indicadores ? r + '|' + norm(l[0]) : norm(l[0]);
          return (t.ranking ? [tot ? '' : String(++ord)] : []).concat(visLinha(t, l).map(String)).concat(semVar ? [] : [varTxt(num(l[cP]), vA ? vA[k] : null)]);
        });
        y = window.ZeloPDF.autoTable(d, { startY: y, head: [head], body: body, styles: { fontSize: t.indicadores ? 6.5 : 8 }, tamanhoExato: !!t.indicadores, zeloGrafico: false });
        // o mesmo gráfico do ecrã
        [imgs[t.id], imgs[t.id + '|p']].forEach(function (im) {
        if (im && im.url) { var gh = CW * im.h / im.w; if (y + gh + 10 > H - 22) { d.addPage(); y = 20; } d.setFont('helvetica', 'bold'); d.setFontSize(8.5); d.setTextColor(40, 40, 40); d.text('Gráfico ' + String(t.num).padStart(2, '0') + ' – ' + t.titulo + '. ' + rot + '.', M, y + 1); try { d.addImage(im.url, 'JPEG', M, y + 3, CW, gh, undefined, 'FAST'); } catch (e) {} y += gh + 7; }
        });
        var tb = per.tipo === 'mensal' ? docMes(per.mes).tabelas[t.id] : null, fonte = (tb && tb.fonte) || t.fonte;
        if (fonte) texto('Fonte: ' + fonte, 8);
        texto(analiseAuto(t, C.L, CA ? CA.L : null, rot, rotA));
        var an = per.tipo === 'mensal' ? (tb && tb.analise) : (((doc(idPeriodo()) || {}).analises || {})[t.id]);
        if (an && an.trim()) texto(an);
        y += 2;
      });
      window.ZeloPDF.rodape(d);
      d.save(('Relatorio_mensal_do_hospital_' + rot).replace(/[^\wÀ-ÿ]+/g, '_') + '.pdf');
      toast('PDF gerado — ' + rot);
    };
    var comImagens = function () {
      if (!window.ZeloPBI || !window.ZeloPBI.imagens) return go();
      var lista = [], chaves = [];
      tabelas().forEach(function (t) { var P = tabelaPeriodo(t, per), C = calcular(t, P.linhas, P.ctx), tg = tipoGrafico(t);
        if (tg !== 'pizza') { var cfg = cfgGrafico(t, C.L); cfg.__w = 1000; cfg.__h = Math.max(300, Math.min(15, C.L.length) * 30 + 90); cfg.__dpr = 2.5; cfg.__q = 0.92; lista.push(cfg); chaves.push(t.id); }
        if (tg !== 'barras' && pizzaFazSentido(t)) { var cp = cfgPizza(t, C.L); cp.__w = 1000; cp.__h = 420; cp.__dpr = 2.5; cp.__q = 0.92; lista.push(cp); chaves.push(t.id + '|p'); } });
      window.ZeloPBI.imagens(lista, 1000, 380).then(function (r) { chaves.forEach(function (k, i) { imgs[k] = r[i]; }); go(); }, go);
    };
    toast('A preparar o PDF…');
    if (window.ZeloPdfTardio && !window.ZeloPdfTardio.pronto()) window.ZeloPdfTardio.carregar().then(comImagens); else comImagens();
  }

  // ── Word (.docx): o relatório completo, para editar no Word ──
  function word() {
    if (!window.ZeloDocx) { toast('O gerador de Word não carregou — recarregue a página'); return; }
    toast('A preparar o Word…');
    var rot = rotuloPeriodo(), ant = periodoAnterior(), rotA = rotuloPeriodo(ant), lista = [], chaves = [];
    tabelas().forEach(function (t) {
      var P = tabelaPeriodo(t, per), C = calcular(t, P.linhas, P.ctx), tg = tipoGrafico(t);
      if (tg !== 'pizza') { var cb = cfgGrafico(t, C.L); cb.__w = 1000; cb.__h = Math.max(300, Math.min(15, C.L.length) * 30 + 90); lista.push(cb); chaves.push(t.id); }
      if (tg !== 'barras' && pizzaFazSentido(t)) { var cp = cfgPizza(t, C.L); cp.__w = 1000; cp.__h = 420; lista.push(cp); chaves.push(t.id + '|p'); }
    });
    lista.forEach(function (c) { c.__dpr = 2.5; c.__png = true; });
    var go = function (res) {
      var imgs = {}; chaves.forEach(function (k, i) { imgs[k] = res && res[i]; });
      var B = [], tipoNome = per.tipo === 'mensal' ? '' : ' — ' + ({ trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' })[per.tipo];
      B.push({ t: 'titulo', texto: 'Relatório mensal do hospital' + tipoNome });
      B.push({ t: 'p', texto: 'Hospital do Prenda · Serviço de Estatística · ' + rot, cor: '64748B', jc: 'left' });
      var intro = $('rh-intro').value; if (intro.trim()) { B.push({ t: 'h1', texto: 'Introdução' }); intro.split(/\n\n+/).forEach(function (p) { B.push({ t: 'p', texto: p }); }); }
      var secAt = '', ns = 0;
      tabelas().forEach(function (t) {
        if (t.sec !== secAt) { secAt = t.sec; B.push({ t: 'h1', texto: (++ns) + '. ' + t.sec }); }
        var P = tabelaPeriodo(t, per), PA = tabelaPeriodo(t, ant), C = calcular(t, P.linhas, P.ctx), CA = PA.comDados ? calcular(t, PA.linhas, PA.ctx) : null, vA = CA ? valoresPorRotulo(t, CA.L) : null, cP = colPrincipal(t);
        B.push({ t: 'h2', texto: 'Tabela ' + String(t.num).padStart(2, '0') + ' – ' + t.titulo + '. Hospital do Prenda, ' + rot + '.' });
        var semVar = t.texto || t.indicadores, ord = 0, tot = [];
        var head = (t.ranking ? ['#'] : []).concat(visCols(t)).concat(semVar ? [] : ['Variação']);
        var body = C.L.map(function (l, r) {
          var eT = eTotal(t, l), k = t.indicadores ? r + '|' + norm(l[0]) : norm(l[0]); if (eT) tot.push(r);
          return (t.ranking ? [eT ? '' : String(++ord)] : []).concat(visLinha(t, l).map(String)).concat(semVar ? [] : [varTxt(num(l[cP]), vA ? vA[k] : null)]);
        });
        var o0 = t.ranking ? 1 : 0, nums = head.map(function (_, i) { return i; }).filter(function (i) { return i !== o0 && !t.texto; });
        B.push({ t: 'tabela', head: head, body: body, tot: tot, num: nums, pequena: head.length > 7 });
        [imgs[t.id], imgs[t.id + '|p']].forEach(function (im) { if (im && im.url) B.push({ t: 'img', url: im.url, w: im.w, h: im.h, legenda: 'Gráfico ' + String(t.num).padStart(2, '0') + ' – ' + t.titulo + '. ' + rot + '.' }); });
        var tb = per.tipo === 'mensal' ? docMes(per.mes).tabelas[t.id] : null, fonte = (tb && tb.fonte) || t.fonte;
        if (fonte) B.push({ t: 'p', texto: 'Fonte: ' + fonte, tam: 8.5, it: true, cor: '64748B', jc: 'left' });
        B.push({ t: 'p', texto: analiseAuto(t, C.L, CA ? CA.L : null, rot, rotA) });
        var an = per.tipo === 'mensal' ? (tb && tb.analise) : (((doc(idPeriodo()) || {}).analises || {})[t.id]);
        if (an && an.trim()) B.push({ t: 'p', texto: an });
      });
      try {
        var blob = window.ZeloDocx.criar(B, { rodape: 'Hospital do Prenda · Serviço de Estatística · Relatório ' + rot, titulo: 'Relatório mensal do hospital — ' + rot });
        baixar(blob, ('Relatorio_mensal_do_hospital_' + rot).replace(/[^\wÀ-ÿ]+/g, '_') + '.docx'); toast('Word gerado — ' + rot);
      } catch (e) { console.warn('ZELO RH: Word', e); toast('Não foi possível gerar o Word — tente outra vez'); }
    };
    if (window.ZeloPBI && window.ZeloPBI.imagens) window.ZeloPBI.imagens(lista, 1000, 380).then(go, function () { go(null); }); else go(null);
  }
  // ── Excel: todas as tabelas do período numa só folha (CSV) ──
  function excelTudo() {
    var out = [['Relatório mensal do hospital — ' + rotuloPeriodo()], []];
    tabelas().forEach(function (t) {
      var P = tabelaPeriodo(t, per), C = calcular(t, P.linhas, P.ctx);
      out.push(['Tabela ' + String(t.num).padStart(2, '0') + ' — ' + t.titulo]); out.push(visCols(t)); C.L.forEach(function (l) { out.push(visLinha(t, l)); }); out.push([]);
    });
    var txt = '\ufeff' + out.map(function (l) { return l.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
    baixar(new Blob([txt], { type: 'text/csv;charset=utf-8' }), 'Relatorio_hospital_' + idPeriodo() + '.csv'); toast('Excel gerado — todas as tabelas');
  }

  // ── arranque ──
  function iniciar() {
    if (!MOD || !$('rh-tabelas')) return;
    var m = hojeMes(); m = mover(m, -1);                     // por omissão, o mês anterior (o que se está a fechar)
    per.mes = m; per.ano = +m.slice(0, 4);
    $('rh-mes').value = m; $('rh-ano').value = per.ano;
    ['rh-tipo', 'rh-mes', 'rh-ano', 'rh-n'].forEach(function (id) { $(id).addEventListener('change', lerSeletor); });
    $('rh-pdf').addEventListener('click', pdf);
    var bw = $('rh-word'); if (bw) bw.addEventListener('click', word);
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rh-acao]'); if (!b) return; var a = b.dataset.rhAcao;
      if (a === 'pdf') pdf(); else if (a === 'word') word(); else if (a === 'excel') excelTudo();
      else if (a === 'nova') { if (!editavel()) { toast('As tabelas acrescentam-se no relatório Mensal'); return; } tabAdd(); }
    });
    ligarEventos(); render();
    // dados de outros computadores
    var t0 = Date.now();
    (function esperar() {
      if (typeof window.__fbGet === 'function') { puxarServidor().then(function (mud) { if (mud) render(); estado('Sincronizado com o servidor'); }); return; }
      if (Date.now() - t0 < 15000) setTimeout(esperar, 400); else estado('Sem ligação ao servidor — a usar os dados deste computador');
    })();
    window.addEventListener('beforeunload', function (e) { if (Object.keys(pendentes).length) { Object.keys(pendentes).forEach(enviar); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  window.ZeloRH = { tabelas: tabelas, tab: tab, estrutura: estrutura, estruturaMudou: estruturaMudou, irPara: irPara, tabAdd: tabAdd, calcular: calcular, tabelaPeriodo: tabelaPeriodo, docMes: docMes, per: per, render: render, pdf: pdf, word: word, excel: excelTudo, linhaOp: linhaOp, analiseAuto: analiseAuto, situacao: situacao, guardar: guardar, enviar: enviar, docs: docs, juntar: juntar };
})();
