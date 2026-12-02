// ── ZELO — Relatório Mensal do Hospital (Serviço de Estatística, só administradores) ──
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
  function tab(id) { return MOD.tabelas.filter(function (t) { return t.id === id; })[0]; }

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
        if (JSON.stringify(j) !== JSON.stringify(loc)) { docs[id] = j; gravarLocal(id, j); mudou = true; }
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
    MOD.tabelas.forEach(function (t) {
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
  function calcIndicadores(L, dias, nCol) {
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
    for (var c = 1; c <= nCol; c++) {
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
    }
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
    var L = clone(linhas || []), auto = {}, nC = t.cols.length - 1;
    if (t.texto) {
      if (t.interpretacao && ctx && ctx.indicadores) {
        L.forEach(function (l, r) {
          var n = norm(l[0]); MAPA_INT.some(function (mp) {
            if (!mp[0].test(n)) return false;
            var IL = ctx.indicadores, i = idxRotulo(IL, mp[1]);
            if (i >= 0) { l[1] = IL[i][IL[i].length - 1]; auto[r + ',1'] = true; }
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
      var aI = calcIndicadores(L, ctx && ctx.dias, nC - 1);
      L.forEach(function (l, r) { if (aI[r]) return; var s = 0, tem = false; for (var c = 1; c < t.colTotal; c++) { var x = num(l[c]); if (x != null) { s += x; tem = true; } } if (tem) { l[t.colTotal] = Math.round(s * 10) / 10; auto[r + ',' + t.colTotal] = true; } });
      calcIndicadores(L, ctx && ctx.dias, nC);
      Object.keys(aI).forEach(function (r) { for (var c = 1; c <= nC; c++) auto[r + ',' + c] = true; });
      return { L: L, auto: auto };
    }
    // coluna total
    if (t.colTotal) {
      var de = t.colTotalDe || []; if (!de.length) for (var c1 = 1; c1 < t.colTotal; c1++) de.push(c1);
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
  function colPrincipal(t) { if (t.colTotal) return t.colTotal; if (t.texto) return 1; return t.cols.length - 1; }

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
      if (t.interpretacao) { var ti = tab('t05'); ctx.indicadores = calcular(ti, d.tabelas.t05.linhas, tabelaCtxMes(ti, p.mes)).L; }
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
    if (t.interpretacao) { var ti2 = tab('t05'); ctx2.indicadores = calcular(ti2, tabelaPeriodo(ti2, p).linhas, { dias: dias }).L; }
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
      var g = function (re) { var i = idxRotulo(L, re); return i >= 0 ? num(L[i][L[i].length - 1]) : null; };
      var gA = function (re) { if (!Lant) return null; var i = idxRotulo(Lant, re); return i >= 0 ? num(Lant[i][Lant[i].length - 1]) : null; };
      var ser = t.cols.slice(1, t.colTotal), iTO = idxRotulo(L, /^taxa de ocupacao/), mx = null;
      if (iTO >= 0) ser.forEach(function (s, k) { var v = num(L[iTO][k + 1]); if (v != null && (!mx || v > mx.v)) mx = { s: s, v: v }; });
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
      var i = idxRotulo(L, /^taxa de ocupacao/), s = t.cols.slice(1, t.colTotal);
      return { type: 'bar', plugins: window.ZeloPBI && window.ZeloPBI.linhaRef ? [window.ZeloPBI.linhaRef(85, '#D64550', 'y', '85%')] : [], data: { labels: s, datasets: [{ label: 'Taxa de ocupação (%)', data: s.map(function (x, k) { return i >= 0 ? num(L[i][k + 1]) : null; }), backgroundColor: CORES.slice(0, s.length), zeloManterCores: true }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, suggestedMax: 100 } } } };
    }
    var partes = []; if (t.colTotal) { var de = t.colTotalDe || []; if (!de.length) for (var k = 1; k < t.colTotal; k++) de.push(k); partes = de; }
    if (t.descritiva) corpo = corpo.filter(function (l) { return !/c\.\s?c\.|\bcc\b/i.test(l[0]); });          // quantidades em c.c. não entram no mesmo gráfico
    var ord = corpo.filter(function (l) { return num(l[c]) != null; }).sort(function (a, b) { return (num(b[c]) || 0) - (num(a[c]) || 0); }).slice(0, 15);
    var curto = function (x) { x = String(x); return x.length > 34 ? x.slice(0, 33) + '…' : x; };
    if (partes.length > 1) return { type: 'bar', data: { labels: ord.map(function (l) { return curto(l[0]); }), datasets: partes.map(function (p, j) { return { label: t.cols[p], data: ord.map(function (l) { return num(l[p]) || 0; }), backgroundColor: CORES[j % CORES.length], stack: 's', zeloManterCores: true }; }) },
      options: { indexAxis: 'y', plugins: { legend: { display: true } }, scales: { x: { stacked: true, beginAtZero: true }, y: { stacked: true } } } };
    return { type: 'bar', data: { labels: ord.map(function (l) { return curto(l[0]); }), datasets: [{ label: t.cols[c], data: ord.map(function (l) { return num(l[c]); }), backgroundColor: ord.map(function (l, j) { return CORES[j % CORES.length]; }), zeloManterCores: true }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true } } } };
  }

  // ── desenho ──
  var selMode = {};
  function editavel() { return per.tipo === 'mensal'; }
  function htmlTabela(t, ant, rot, rotA, dPer) {
    var h = '';
      var P = tabelaPeriodo(t, per), PA = tabelaPeriodo(t, ant), C = calcular(t, P.linhas, P.ctx), CA = PA.comDados ? calcular(t, PA.linhas, PA.ctx) : null;
      var vA = CA && P.comDados ? valoresPorRotulo(t, CA.L) : null, cP = colPrincipal(t), ed = editavel(), tb = per.tipo === 'mensal' ? dPer.tabelas[t.id] : null;
      var sm = selMode[t.id] && ed;
      h += '<section class="rh-t' + (sm ? ' sel' : '') + '" id="rh-' + t.id + '" data-t="' + t.id + '"><header><span class="rh-num">Tabela ' + String(t.num).padStart(2, '0') + '</span><h3>' + esc(t.titulo) + '</h3><small>Hospital do Prenda · ' + esc(rot) + '</small></header>';
      h += '<div class="rh-bar">' + (ed ? '<button type="button" data-a="sel">' + (sm ? 'Cancelar seleção' : 'Selecionar') + '</button>' + (sm ? '<button type="button" data-a="sel-tudo">Selecionar tudo</button><button type="button" data-a="sel-preench">Selecionar preenchidos</button><span class="rh-cont">0 selecionadas</span>' : '') : '') +
        '<button type="button" data-a="copiar">Copiar</button>' + (ed ? '<button type="button" data-a="colar">Colar</button><button type="button" data-a="eliminar" class="perigo">Eliminar</button>' + (t.indicadores || t.fixo ? '' : '<button type="button" data-a="add">+ Linha</button><button type="button" data-a="remover" class="perigo">Retirar linhas</button>') + (tb && tb.removidas && tb.removidas.length ? '<button type="button" data-a="repor">Repor linhas retiradas (' + tb.removidas.length + ')</button>' : '') : '') +
        '<button type="button" data-a="csv">Baixar tabela (Excel)</button></div>';
      h += '<div class="rh-wrap"><table class="rh-tab"><thead><tr>' + (sm ? '<th class="rh-ck"></th>' : '') + (t.ranking ? '<th class="n">#</th>' : '') + t.cols.map(function (c, i) { return '<th' + (i ? ' class="n"' : '') + '>' + esc(c) + '</th>'; }).join('') + (t.texto ? '' : '<th class="n rh-var">Variação</th>') + '</tr></thead><tbody>';
      var ord = 0;
      C.L.forEach(function (l, r) {
        var tot = isTotal(l[0]) || (t.totaisLinhas && t.totaisLinhas[l[0]]);
        var k = t.indicadores ? r + '|' + norm(l[0]) : norm(l[0]), atual = num(l[cP]), antes = vA ? vA[k] : null;
        h += '<tr data-r="' + r + '"' + (tot ? ' class="tot"' : '') + '>' + (sm ? '<td class="rh-ck"><input type="checkbox" data-ck="' + r + '"></td>' : '') + (t.ranking ? '<td class="n rh-o">' + (tot ? '' : ++ord) + '</td>' : '');
        for (var c = 0; c < t.cols.length; c++) {
          var a = C.auto[r + ',' + c], v = l[c];
          if (c === 0) h += '<td>' + (ed && !t.indicadores ? '<input class="rh-in rh-lab" data-r="' + r + '" data-c="0" value="' + esc(v) + '">' : esc(v)) + '</td>';
          else if (a || !ed) h += '<td class="n' + (a ? ' auto' : '') + (t.texto ? ' txt' : '') + '"' + (a ? ' title="Calculado automaticamente"' : '') + '>' + esc(typeof v === 'number' ? fmt(v) : v) + '</td>';
          else h += '<td class="n' + (t.texto ? ' txt' : '') + '"><input class="rh-in' + (t.texto ? ' t' : '') + '" data-r="' + r + '" data-c="' + c + '" value="' + esc(typeof v === 'number' ? fmt(v) : v) + '"' + (t.texto ? '' : ' inputmode="decimal"') + '></td>';
        }
        if (!t.texto) h += '<td class="n rh-var" style="color:' + corVar(atual, antes) + '">' + esc(varTxt(atual, antes)) + '</td>';
        h += '</tr>';
      });
      h += '</tbody></table></div>';
      h += '<div class="rh-fonte">Fonte: ' + (ed ? '<input class="rh-fo" value="' + esc(tb ? tb.fonte : t.fonte) + '" placeholder="Fonte dos dados">' : esc((tb && tb.fonte) || t.fonte || '—')) + '</div>';
      h += '<div class="rh-graf"><div class="rh-graf-h"><b>Gráfico ' + String(t.num).padStart(2, '0') + ' — ' + esc(t.titulo) + '</b><button type="button" data-a="png">Baixar gráfico (PNG)</button></div>' + (window.ZeloPBI ? window.ZeloPBI.marca(cfgGrafico(t, C.L), Math.max(240, Math.min(15, C.L.length) * 26 + 70)) : '') + '</div>';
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
    var nCom = mesesDoPeriodo().filter(temDados).length;
    $('rh-info-per').textContent = per.tipo === 'mensal' ? (dPer.novo && per.mes !== MOD.mesModelo ? 'Mês ainda sem dados guardados — preencha as tabelas; grava sozinho.' : 'Editável · grava sozinho neste computador e no servidor') : 'Soma de ' + nCom + ' de ' + mesesDoPeriodo().length + ' mês(es) com dados · os valores editam-se no relatório mensal';
    MOD.tabelas.forEach(function (t) {
      if (t.sec !== secAtual) { secAtual = t.sec; h += '<h2 class="rh-sec">' + esc(t.sec) + '</h2>'; ind += '<div class="rh-ind-sec">' + esc(t.sec) + '</div>'; }
      ind += '<a href="#rh-' + t.id + '"><b>' + String(t.num).padStart(2, '0') + '</b> ' + esc(t.titulo) + '</a>';
      h += htmlTabela(t, ant, rot, rotA, dPer);
    });
    box.innerHTML = h;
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
  function linhasParaTexto(t, L, rs) { return [t.cols.join('\t')].concat(rs.map(function (r) { return L[r].map(function (v) { return typeof v === 'number' ? fmt(v) : (v == null ? '' : v); }).join('\t'); })).join('\n'); }
  function copiar(t, sec) {
    var P = tabelaPeriodo(t, per), C = calcular(t, P.linhas, P.ctx), rs = selMode[t.id] ? selecionadas(sec) : [];
    if (!rs.length) rs = C.L.map(function (l, i) { return i; });
    var txt = linhasParaTexto(t, C.L, rs);
    try { sessionStorage.setItem('zeloRHClip', JSON.stringify({ t: t.id, cols: t.cols, linhas: rs.map(function (r) { return C.L[r]; }) })); } catch (e) {}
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
    rows.forEach(function (row, k) {
      if (t.ranking && /^\d+$/.test(String(row[0]).trim()) && row.length > t.cols.length - 0) row = row.slice(1); // coluna «#»
      var alvo = -1;
      L.forEach(function (l, i) { if (alvo < 0 && norm(l[0]) && norm(l[0]) === norm(row[0])) alvo = i; });
      if (alvo < 0 && rs.length > k) alvo = rs[k];
      if (alvo < 0) { if (t.indicadores || t.fixo) return; var nova = [String(row[0] || '').trim()]; for (var c = 1; c < t.cols.length; c++) nova.push(''); var iT = -1; L.forEach(function (l, i) { if (iT < 0 && isTotal(l[0])) iT = i; }); if (iT >= 0) L.splice(iT, 0, nova); else L.push(nova); alvo = iT >= 0 ? iT : L.length - 1; novas++; }
      if (isTotal(L[alvo][0])) return;
      for (var c2 = 1; c2 < t.cols.length && c2 < row.length; c2++) L[alvo][c2] = valorCelula(t, c2, row[c2]);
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
    var x = tabelaMes(t.id); rs.forEach(function (r) { if (x.linhas[r] && !isTotal(x.linhas[r][0])) for (var c = 1; c < t.cols.length; c++) x.linhas[r][c] = ''; });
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
  function csv(t) {
    var P = tabelaPeriodo(t, per), C = calcular(t, P.linhas, P.ctx);
    var linhas = [t.cols].concat(C.L.map(function (l) { return l.map(function (v) { return typeof v === 'number' ? fmt(v) : v; }); }));
    var txt = '﻿' + linhas.map(function (l) { return l.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
    baixar(new Blob([txt], { type: 'text/csv;charset=utf-8' }), 'Tabela_' + String(t.num).padStart(2, '0') + '_' + idPeriodo() + '.csv');
  }
  function png(t, sec) {
    var cv = sec.querySelector('.rh-graf canvas'); if (!cv) { toast('O gráfico ainda não está pronto'); return; }
    var c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height + 60;
    var g = c2.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c2.width, c2.height);
    g.fillStyle = '#0F172A'; g.font = 'bold ' + Math.round(c2.width / 55) + 'px Inter, Arial, sans-serif';
    g.fillText('Gráfico ' + String(t.num).padStart(2, '0') + ' — ' + t.titulo + ' · ' + rotuloPeriodo(), 16, 36); g.drawImage(cv, 0, 60);
    c2.toBlob(function (b) { baixar(b, 'Grafico_' + String(t.num).padStart(2, '0') + '_' + idPeriodo() + '.png'); });
  }
  function baixar(blob, nome) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }

  function ligarEventos() {
    var box = $('rh-tabelas');
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var sec = b.closest('[data-t]'), t = tab(sec.dataset.t), a = b.dataset.a;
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
    });
    box.addEventListener('change', function (e) { if (e.target.matches('[data-ck]')) contar(e.target.closest('[data-t]')); });
    box.addEventListener('input', function (e) {
      var el = e.target, sec = el.closest('[data-t]'); if (!sec || !editavel()) return;
      var t = tab(sec.dataset.t), x = tabelaMes(t.id);
      if (el.classList.contains('rh-in')) {
        var r = +el.dataset.r, c = +el.dataset.c; if (!x.linhas[r]) return;
        x.linhas[r][c] = valorCelula(t, c, el.value); mudou(t.id); reRender({ t: t.id, r: r, c: c });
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
        row.forEach(function (v, j) { var c = c0 + j; if (c < t.cols.length) x.linhas[r][c] = valorCelula(t, c, v); });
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
      var y = window.ZeloPDF.cabecalho(d, 'Relatório ' + ({ mensal: 'Mensal', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' })[per.tipo] + ' do Hospital do Prenda', rot);
      var texto = function (t, tam, neg) {
        d.setFont('helvetica', neg ? 'bold' : 'normal'); d.setFontSize(tam || 9.5); d.setTextColor(30, 30, 30);
        d.splitTextToSize(String(t), CW).forEach(function (ln) { if (y > H - 24) { d.addPage(); y = 20; } d.text(ln, M, y); y += (tam || 9.5) * 0.45; }); y += 2;
      };
      var intro = $('rh-intro').value; if (intro.trim()) { y = window.ZeloPDF.secao(d, y, 'Introdução'); intro.split(/\n\n+/).forEach(function (p) { texto(p); }); }
      var secAt = '', ns = 0;
      MOD.tabelas.forEach(function (t) {
        if (t.sec !== secAt) { secAt = t.sec; y = window.ZeloPDF.secao(d, y + 2, (++ns) + '. ' + t.sec); }
        var P = tabelaPeriodo(t, per), PA = tabelaPeriodo(t, ant), C = calcular(t, P.linhas, P.ctx), CA = PA.comDados ? calcular(t, PA.linhas, PA.ctx) : null, vA = CA ? valoresPorRotulo(t, CA.L) : null, cP = colPrincipal(t);
        if (y > H - 50) { d.addPage(); y = 20; }
        d.setFont('helvetica', 'bold'); d.setFontSize(9.5); d.setTextColor(20, 20, 20);
        d.splitTextToSize('Tabela ' + String(t.num).padStart(2, '0') + ' – ' + t.titulo + '. Hospital do Prenda, ' + rot + '.', CW).forEach(function (ln) { d.text(ln, M, y); y += 4.4; });
        var semVar = t.texto || t.indicadores, ord = 0;
        var head = (t.ranking ? ['#'] : []).concat(t.cols).concat(semVar ? [] : ['Variação']);
        var body = C.L.map(function (l, r) {
          var tot = isTotal(l[0]) || (t.totaisLinhas && t.totaisLinhas[l[0]]), k = t.indicadores ? r + '|' + norm(l[0]) : norm(l[0]);
          return (t.ranking ? [tot ? '' : String(++ord)] : []).concat(l.map(function (v) { return typeof v === 'number' ? fmt(v) : (v == null ? '' : String(v)); })).concat(semVar ? [] : [varTxt(num(l[cP]), vA ? vA[k] : null)]);
        });
        y = window.ZeloPDF.autoTable(d, { startY: y, head: [head], body: body, styles: { fontSize: t.indicadores ? 6.5 : 8 }, tamanhoExato: !!t.indicadores, zeloGrafico: false });
        // o mesmo gráfico do ecrã
        var im = imgs[t.id];
        if (im && im.url) { var gh = CW * im.h / im.w; if (y + gh + 10 > H - 22) { d.addPage(); y = 20; } d.setFont('helvetica', 'bold'); d.setFontSize(8.5); d.setTextColor(40, 40, 40); d.text('Gráfico ' + String(t.num).padStart(2, '0') + ' – ' + t.titulo + '. ' + rot + '.', M, y + 1); try { d.addImage(im.url, 'JPEG', M, y + 3, CW, gh, undefined, 'FAST'); } catch (e) {} y += gh + 7; }
        var tb = per.tipo === 'mensal' ? docMes(per.mes).tabelas[t.id] : null, fonte = (tb && tb.fonte) || t.fonte;
        if (fonte) texto('Fonte: ' + fonte, 8);
        texto(analiseAuto(t, C.L, CA ? CA.L : null, rot, rotA));
        var an = per.tipo === 'mensal' ? (tb && tb.analise) : (((doc(idPeriodo()) || {}).analises || {})[t.id]);
        if (an && an.trim()) texto(an);
        y += 2;
      });
      window.ZeloPDF.rodape(d);
      d.save(('Relatorio_Hospital_do_Prenda_' + rot).replace(/[^\wÀ-ÿ]+/g, '_') + '.pdf');
      toast('PDF gerado — ' + rot);
    };
    var comImagens = function () {
      if (!window.ZeloPBI || !window.ZeloPBI.imagens) return go();
      var lista = MOD.tabelas.map(function (t) { var P = tabelaPeriodo(t, per), C = calcular(t, P.linhas, P.ctx), cfg = cfgGrafico(t, C.L); cfg.__w = 1000; cfg.__h = Math.max(300, Math.min(15, C.L.length) * 30 + 90); return cfg; });
      window.ZeloPBI.imagens(lista, 1000, 380).then(function (r) { MOD.tabelas.forEach(function (t, i) { imgs[t.id] = r[i]; }); go(); }, go);
    };
    toast('A preparar o PDF…');
    if (window.ZeloPdfTardio && !window.ZeloPdfTardio.pronto()) window.ZeloPdfTardio.carregar().then(comImagens); else comImagens();
  }

  // ── arranque ──
  function iniciar() {
    if (!MOD || !$('rh-tabelas')) return;
    var m = hojeMes(); m = mover(m, -1);                     // por omissão, o mês anterior (o que se está a fechar)
    per.mes = m; per.ano = +m.slice(0, 4);
    $('rh-mes').value = m; $('rh-ano').value = per.ano;
    ['rh-tipo', 'rh-mes', 'rh-ano', 'rh-n'].forEach(function (id) { $(id).addEventListener('change', lerSeletor); });
    $('rh-pdf').addEventListener('click', pdf);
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

  window.ZeloRH = { calcular: calcular, tabelaPeriodo: tabelaPeriodo, docMes: docMes, per: per, render: render, pdf: pdf, analiseAuto: analiseAuto, situacao: situacao, guardar: guardar, enviar: enviar, docs: docs, juntar: juntar };
})();
