// ── ZELO — Ficha diária genérica (modelo de design da Fisioterapia e da Morgue) ──
// Cada página descreve a sua ficha em papel (secções, campos, listas e grelhas)
// em window.ZELO_FICHA e este módulo faz o resto, igual em todas as páginas:
//   Início (painel Power BI), Registo diário, Histórico, Relatórios e estudo e PDF.
// Guarda neste computador (IndexedDB) e sincroniza campo a campo (Firebase):
//   <fb>/<AAAA-MM-DD> = { savedAt, snapshot, camposTs, criadoPor }
// Nada se apaga: uma linha «retirada» de uma lista fica guardada (ret=true) e pode
// ser reposta.
//
// Tipos de secção:
//   pessoas : campos de texto curtos (nomes)              snap[k][campo] = 'texto'
//   numeros : campos numéricos (+ total automático e linhas extra com nome)
//                                                         snap[k][campo] = n · snap[k]._x0 = { n, q }
//   lista   : linhas acrescentadas pelo utilizador        snap[k][id] = { col: v, ord, ret }
//   grelha  : linhas fixas × colunas                      snap[k][linha][col] = v
//   resumo  : valores calculados (só leitura)
//   texto   : caixas de texto longas                      snap[k][campo] = 'texto'
(function () {
  'use strict';
  var S = window.ZELO_FICHA; if (!S) return;
  var FB = S.fb, PRE = S.id + '_';
  var store = ZeloArmazem.criar(S.id, function (k) { return k.indexOf(PRE) === 0; });
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDias(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtD(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
  function num(v) { var n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; }
  function vazioV(v) { return v == null || v === ''; }
  function n0(v) { return Number(v || 0).toLocaleString('pt-PT'); }
  function n1(v) { return (Math.round((v || 0) * 10) / 10).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function pct(a, b) { return b ? n1(a / b * 100) + '%' : '—'; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function quem() { try { return { nome: sessionStorage.getItem('zeloNome') || null, email: sessionStorage.getItem('zeloEmail') || null }; } catch (e) { return { nome: null, email: null }; } }
  function toast(m, tipo) { var t = $('fs-toast'); if (!t) return; t.textContent = m; t.className = 'fs-toast on ' + (tipo || ''); clearTimeout(t._t); t._t = setTimeout(function () { t.className = 'fs-toast'; }, 2800); }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var IC_AV = '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>';
  function bloqueado() { return !!window.__zeloAcessoBloqueado || (typeof window.zeloTemAcessoEdicao === 'function' && !window.zeloTemAcessoEdicao()); }
  function novoId() { return 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  var SEC = {}; S.seccoes.forEach(function (s, i) { s.n = i + 1; SEC[s.k] = s; });

  // ── Dados do dia ──
  function vazio(d) { var r = { data: d }; S.seccoes.forEach(function (s) { if (s.tipo !== 'resumo') r[s.k] = {}; }); return r; }
  function normalizar(snap, d) {
    var r = vazio(d);
    Object.keys(snap || {}).forEach(function (k) { if (SEC[k] && snap[k] && typeof snap[k] === 'object') r[k] = clone(snap[k]); else if (!SEC[k]) r[k] = snap[k]; });
    r.data = d; return r;
  }
  function v(r, s, c) { return r[s] ? r[s][c] : null; }
  function linhasLista(r, s) {
    var o = r[s.k] || {};
    return Object.keys(o).filter(function (id) { var x = o[id]; return x && typeof x === 'object' && !x.ret; }).map(function (id) { return Object.assign({ id: id }, o[id]); })
      .sort(function (a, b) { return (Number(a.ord) || 0) - (Number(b.ord) || 0) || (a.id < b.id ? -1 : 1); });
  }
  function linhaCheia(s, x) { return s.colunas.some(function (c) { return !vazioV(x[c.k]); }); }
  // Linhas «Outro (escreva)»: as da configuração, mais as que já têm dados
  // guardados (nunca se escondem) e as acrescentadas com «+ Adicionar outro».
  var MAIS_X = {};
  function nExtras(r, s) {
    if (!s.extras) return 0;
    var n = s.extras, o = (r && r[s.k]) || {};
    Object.keys(o).forEach(function (k) { var m = /^_x(\d+)$/.exec(k); if (m) n = Math.max(n, Number(m[1]) + 1); });
    if (r === cur && MAIS_X[s.k]) n = Math.max(n, MAIS_X[s.k]);
    return n;
  }
  function extras(r, s) { var out = []; for (var i = 0; i < nExtras(r, s); i++) { var x = (r[s.k] || {})['_x' + i] || {}; out.push({ i: i, n: x.n || '', q: x.q }); } return out; }
  // Total de uma secção numérica (campos com soma) ou de uma coluna de lista/grelha.
  function totalNumeros(r, s) { var t = 0; s.campos.forEach(function (c) { if (!c.foraTotal) t += num(v(r, s.k, c.k)); }); extras(r, s).forEach(function (x) { t += num(x.q); }); return t; }
  function totalCol(r, s, col) {
    if (s.tipo === 'lista') return linhasLista(r, s).reduce(function (a, x) { return a + num(x[col]); }, 0);
    return s.linhas.reduce(function (a, l) { var o = (r[s.k] || {})[l.k] || {}; return a + num(o[col]); }, 0);
  }
  function nLista(r, s) { return linhasLista(r, s).filter(function (x) { return linhaCheia(s, x); }).length; }
  // Ferramentas que as páginas usam nos indicadores, gráficos e avisos.
  var F = { num: num, v: v, total: function (r, k) { return totalNumeros(r, SEC[k]); }, totalCol: function (r, k, c) { return totalCol(r, SEC[k], c); }, linhas: function (r, k) { return nLista(r, SEC[k]); }, lista: function (r, k) { return linhasLista(r, SEC[k]).filter(function (x) { return linhaCheia(SEC[k], x); }); }, linhasDe: function (k) { return SEC[k].linhas; } };

  function kDia(d) { return PRE + d; }
  function lerRegisto(d) { try { var r = JSON.parse(store.getItem(kDia(d)) || 'null'); return r && r.snapshot ? r : null; } catch (e) { return null; } }
  function gravarLocal(d, rec) { store.setItem(kDia(d), JSON.stringify(rec)); }
  var reDia = new RegExp('^' + PRE + '\\d{4}-\\d{2}-\\d{2}$');
  function datasGuardadas() { return store.keys().filter(function (k) { return reDia.test(k); }).map(function (k) { return k.slice(PRE.length); }).filter(function (d) { return !!lerRegisto(d); }).sort(); }
  function juntar(local, remoto) {
    if (!local) return remoto; if (!remoto || !remoto.snapshot) return local;
    var J = window.zeloJuntarCampos; if (!J || !J.juntar) return (Number(remoto.savedAt) || 0) > (Number(local.savedAt) || 0) ? remoto : local;
    var r = J.juntar(local, remoto), d = (local.snapshot && local.snapshot.data) || remoto.snapshot.data;
    r.snapshot = normalizar(r.snapshot, d); return r;
  }
  var cur = null, base = null, baseTs = {}, dataAtual = null, sujo = false, tAuto = null, ultimoEnvio = {}, cancelarEscuta = null;
  function porCima(rec, d) {
    var J = window.zeloJuntarCampos, agora = Date.now(), snap = clone(cur); snap.data = d;
    if (!J) return { savedAt: agora, snapshot: snap, camposTs: {} };
    var bP = J.achatar(base || {}), nP = J.achatar(snap), t = Object.assign({}, baseTs), ks = {};
    Object.keys(bP).concat(Object.keys(nP)).forEach(function (k) { ks[k] = 1; });
    Object.keys(ks).forEach(function (k) { var a = bP[k] == null || bP[k] === '' ? null : bP[k], b = nP[k] == null || nP[k] === '' ? null : nP[k]; if (JSON.stringify(a) !== JSON.stringify(b)) t[k] = agora; else if (t[k] == null) t[k] = 0; });
    var meu = { savedAt: agora, snapshot: snap, camposTs: J.tsPara(t) };
    if (!rec || !rec.snapshot) return meu;
    var r = juntar(meu, rec); r.savedAt = agora; return r;
  }
  function tsDoRegisto(rec) { var J = window.zeloJuntarCampos; return J && rec && rec.camposTs ? J.tsDe(rec.camposTs) : {}; }

  // ── Registo diário ──
  function abrirDia(d) {
    if (d > hojeISO()) { toast('Ainda não é possível preencher o dia ' + fmtD(d) + '.', 'erro'); var di = $('fs-data'); if (di && dataAtual) di.value = dataAtual; return; }
    if (sujo && dataAtual) gravar(true);
    dataAtual = d; try { sessionStorage.setItem(PRE + 'dia', d); } catch (e) {}
    var rec = lerRegisto(d);
    if (rec) { cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d); baseTs = tsDoRegisto(rec); }
    else {
      cur = vazio(d); base = clone(cur); baseTs = {};
      // Campos que passam do último dia guardado (ex.: máquinas disponíveis), sempre editáveis.
      var ant = datasGuardadas().filter(function (x) { return x < d; }).pop();
      if (ant && S.herdar) { var a = normalizar(lerRegisto(ant).snapshot, ant); S.herdar.forEach(function (k) { if (a[k]) cur[k] = clone(a[k]); }); }
    }
    sujo = false;
    var di2 = $('fs-data'); if (di2) di2.value = d;
    var dl = $('fs-dia-longo'); if (dl) { var tx = new Date(d + 'T00:00:00').toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); dl.textContent = tx.charAt(0).toUpperCase() + tx.slice(1); }
    desenharRegisto(); mostrarAutor(rec); escutarDia(d);
  }
  function mostrarAutor(rec) {
    var el = $('fs-autor'); if (!el) return;
    if (rec && rec.criadoPor && rec.criadoPor.nome) { var h = new Date(Number(rec.savedAt) || Date.now()); el.innerHTML = 'Última gravação: <b>' + esc(rec.criadoPor.nome) + '</b> às ' + pad(h.getHours()) + ':' + pad(h.getMinutes()); }
    else el.textContent = rec ? 'Guardado neste computador' : 'Dia ainda não guardado';
    estado(rec ? 'Guardado' : 'Dia ainda não guardado', rec ? 'ok' : 'pend');
  }
  function estado(t, tipo) { var el = $('fs-estado'); if (el) { el.textContent = t; el.dataset.tipo = tipo || ''; } }
  function cartao(s, corpo, nota) { return '<section class="fs-sec" id="fc-s-' + s.k + '"><header class="fs-sh"><i>' + s.n + '</i><h3>' + esc(s.titulo) + '</h3>' + (nota ? '<small>' + nota + '</small>' : '') + '</header><div class="fs-corpo">' + corpo + '</div></section>'; }
  function inN(p, val, extra) { return '<input type="number" min="0" inputmode="numeric" data-p="' + p + '" value="' + (vazioV(val) ? '' : esc(val)) + '" placeholder="—"' + (extra || '') + '>'; }
  function inT(p, val, ph, lista) { return '<input type="text" data-p="' + p + '" data-t="1" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '" autocomplete="off"' + (lista ? ' list="' + lista + '"' : '') + '>'; }
  function inSel(p, val, ops) { return '<select data-p="' + p + '" data-t="1"><option value=""></option>' + ops.map(function (o) { return '<option' + (o === val ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'; }
  function campoCol(p, c, val) { return c.tipo === 'num' ? inN(p, val) : c.tipo === 'sel' ? inSel(p, val, c.opcoes || []) : inT(p, val, c.ph || c.lbl, c.lista ? 'fc-dl-' + c.lista : null); }
  function corpoSec(s) {
    var r = cur, o = r[s.k] || {};
    if (s.tipo === 'pessoas') return '<div class="fc-pes' + (s.colunas === 1 ? ' um' : '') + '">' + s.campos.map(function (c) { return '<label class="fc-pc"><span>' + esc(c.lbl) + '</span>' + (c.longo ? '<textarea rows="2" data-p="' + s.k + '.' + c.k + '" data-t="1" placeholder="' + esc(c.ph || 'Nomes') + '">' + esc(o[c.k] || '') + '</textarea>' : inT(s.k + '.' + c.k, o[c.k], c.ph || 'Nome', 'fc-dl-nomes')) + '</label>'; }).join('') + '</div>';
    if (s.tipo === 'texto') return s.campos.map(function (c) { return '<label class="fc-tx"><span>' + esc(c.lbl) + '</span><textarea rows="' + (c.linhas || 3) + '" data-p="' + s.k + '.' + c.k + '" data-t="1" placeholder="' + esc(c.ph || '') + '">' + esc(o[c.k] || '') + '</textarea></label>'; }).join('');
    if (s.tipo === 'numeros') {
      var h = '<div class="fs-grade fc-g' + (s.cols || 5) + '">' + s.campos.map(function (c, i) { return '<label class="fs-c' + (num(o[c.k]) ? ' on' : '') + '"><span>' + (s.semNumero ? '' : '<em>' + (i + 1) + '</em>') + esc(c.lbl) + '</span>' + inN(s.k + '.' + c.k, o[c.k]) + '</label>'; }).join('') +
        extras(r, s).map(function (x, j) { return '<label class="fs-c fc-x' + (num(x.q) ? ' on' : '') + '"><span><em>' + (s.campos.length + j + 1) + '</em>' + inT(s.k + '._x' + x.i + '.n', x.n, s.extraPh || 'Outro (escreva)') + '</span>' + inN(s.k + '._x' + x.i + '.q', x.q) + '</label>'; }).join('') + '</div>';
      if (s.extras) h += '<div class="fc-lbar"><button type="button" class="fs-btn sec" data-mais="' + s.k + '">+ Adicionar outro</button></div>';
      if (s.total !== false) h += '<p class="fs-tot">' + esc(s.totalLbl || 'Total') + ': <output id="fc-t-' + s.k + '">' + n0(totalNumeros(r, s)) + '</output></p>';
      return h;
    }
    if (s.tipo === 'resumo') return '<div class="fs-res fc-res" id="fc-r-' + s.k + '"></div>' + (s.nota ? '<p class="fs-nota">' + esc(s.nota) + '</p>' : '');
    if (s.tipo === 'lista') {
      var l = linhasLista(r, s), rt = Object.keys(o).filter(function (id) { return o[id] && o[id].ret; });
      var h2 = '<div class="fs-wrap"><table class="fs-t fc-lista"><thead><tr><th>N.º</th>' + s.colunas.map(function (c) { return '<th' + (c.tipo === 'num' ? ' class="c"' : '') + '>' + esc(c.lbl) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
        (l.length ? l.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td>' + s.colunas.map(function (c) { return '<td class="' + (c.tipo === 'num' ? 'n' : 'w') + '">' + campoCol(s.k + '.' + x.id + '.' + c.k, c, x[c.k]) + '</td>'; }).join('') + '<td class="ac"><button type="button" class="fs-x" data-ret="' + s.k + '.' + x.id + '" title="Retirar linha" aria-label="Retirar linha">' + svg('<path d="M18 6 6 18M6 6l12 12"/>') + '</button></td></tr>'; }).join('') : '<tr><td colspan="' + (s.colunas.length + 2) + '" class="fs-vazio">Sem linhas. Carregue em «+ Acrescentar linha».</td></tr>') +
        '</tbody></table></div><div class="fc-lbar"><button type="button" class="fs-btn sec" data-add="' + s.k + '">+ Acrescentar linha</button>' + (s.totalCol ? '<span class="fs-tot">' + esc(s.totalLbl || 'Total') + ': <output id="fc-t-' + s.k + '">' + n0(totalCol(r, s, s.totalCol)) + '</output></span>' : '<span class="fs-tot">' + esc(s.totalLbl || 'Total') + ': <output id="fc-t-' + s.k + '">' + n0(nLista(r, s)) + '</output></span>') + '</div>';
      if (rt.length) h2 += '<p class="fs-nota">' + rt.length + ' linha(s) retirada(s) (continuam guardadas): ' + rt.map(function (id) { var x = o[id]; return '<button type="button" class="fs-chip" data-repor="' + s.k + '.' + id + '">Repor ' + esc(s.colunas.map(function (c) { return x[c.k]; }).filter(function (z) { return !vazioV(z); }).slice(0, 2).join(' · ') || 'linha') + '</button>'; }).join(' ') + '</p>';
      return h2;
    }
    if (s.tipo === 'grelha') {
      var numC = s.colunas.filter(function (c) { return c.tipo === 'num'; }), grp = null;
      var head = s.grupos ? '<tr><th rowspan="2" colspan="' + (s.temGrupo ? 2 : 1) + '">' + esc(s.lblLinha || 'Serviço') + '</th>' + s.grupos.map(function (g) { return '<th colspan="' + g.n + '" class="c">' + esc(g.lbl) + '</th>'; }).join('') + '</tr><tr>' + s.colunas.map(function (c) { return '<th class="c">' + esc(c.lbl) + '</th>'; }).join('') + '</tr>'
        : '<tr><th colspan="' + (s.temGrupo ? 2 : 1) + '">' + esc(s.lblLinha || 'Serviço') + '</th>' + s.colunas.map(function (c) { return '<th class="c">' + esc(c.lbl) + '</th>'; }).join('') + '</tr>';
      var body = s.linhas.map(function (l) {
        var ol = o[l.k] || {}, g = '';
        if (s.temGrupo) { if (l.grupo && l.grupo !== grp) { var n = s.linhas.filter(function (z) { return z.grupo === l.grupo; }).length; g = '<td rowspan="' + n + '" class="fc-gr">' + esc(l.grupo) + '</td>'; } else if (!l.grupo) g = ''; grp = l.grupo || null; }
        return '<tr>' + g + '<td' + (s.temGrupo && !l.grupo ? ' colspan="2"' : '') + ' class="nm"><b>' + esc(l.lbl) + '</b></td>' + s.colunas.map(function (c) { return '<td class="' + (c.tipo === 'num' ? 'n' : 'w') + '">' + campoCol(s.k + '.' + l.k + '.' + c.k, c, ol[c.k]) + '</td>'; }).join('') + '</tr>';
      }).join('');
      var foot = numC.length ? '<tfoot><tr><td colspan="' + (s.temGrupo ? 2 : 1) + '">Total</td>' + s.colunas.map(function (c) { return '<td class="c">' + (c.tipo === 'num' ? '<output id="fc-t-' + s.k + '-' + c.k + '">' + n0(totalCol(r, s, c.k)) + '</output>' : '') + '</td>'; }).join('') + '</tr></tfoot>' : '';
      return '<div class="fs-wrap"><table class="fs-t fc-grelha"><thead>' + head + '</thead><tbody>' + body + '</tbody>' + foot + '</table></div>' + (s.nota ? '<p class="fs-nota">' + esc(s.nota) + '</p>' : '');
    }
    return '';
  }
  function desenharRegisto() {
    var h = '';
    S.seccoes.forEach(function (s) { h += cartao(s, corpoSec(s), s.notaTopo ? esc(s.notaTopo) : ''); });
    h += '<div id="fc-avisos"></div>';
    var nomes = nomesUsados();
    h += '<datalist id="fc-dl-nomes">' + nomes.map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('') + '</datalist>';
    Object.keys(S.listas || {}).forEach(function (k) { h += '<datalist id="fc-dl-' + k + '">' + S.listas[k].map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('') + '</datalist>'; });
    $('fs-form').innerHTML = h;
    atualizarTotais();
  }
  // Nomes já escritos nas secções de pessoas (para sugerir).
  function nomesUsados() {
    var vistos = {}, out = [];
    datasGuardadas().slice(-60).reverse().forEach(function (d) { var rr = lerRegisto(d), sn = rr && rr.snapshot; if (!sn) return; S.seccoes.forEach(function (s) { if (s.tipo !== 'pessoas') return; Object.keys(sn[s.k] || {}).forEach(function (c) { String(sn[s.k][c] || '').split(/[,;\n]/).forEach(function (n) { n = n.trim().replace(/\s+/g, ' '); var k = n.toLowerCase(); if (n && n.length < 60 && !vistos[k]) { vistos[k] = 1; out.push(n); } }); }); }); });
    return out.slice(0, 80);
  }
  function atualizarTotais() {
    var r = cur, s1 = function (id, val) { var e = $(id); if (e) e.textContent = n0(val); };
    S.seccoes.forEach(function (s) {
      if (s.tipo === 'numeros' && s.total !== false) s1('fc-t-' + s.k, totalNumeros(r, s));
      if (s.tipo === 'lista') s1('fc-t-' + s.k, s.totalCol ? totalCol(r, s, s.totalCol) : nLista(r, s));
      if (s.tipo === 'grelha') s.colunas.forEach(function (c) { if (c.tipo === 'num') s1('fc-t-' + s.k + '-' + c.k, totalCol(r, s, c.k)); });
      if (s.tipo === 'resumo') { var el = $('fc-r-' + s.k); if (el) el.innerHTML = s.campos.map(function (c, i) { return '<div' + (i === 0 ? ' class="a"' : '') + '><b>' + n0(c.fn(r, F)) + '</b><small>' + esc(c.lbl) + '</small></div>'; }).join(''); }
    });
    var av = $('fc-avisos'), l = S.avisos ? S.avisos(r, F) : [];
    if (av) av.innerHTML = l.map(function (t) { return '<div class="fs-aviso">' + svg(IC_AV) + esc(t) + '</div>'; }).join('');
    var kp = $('fs-kp'); if (kp) kp.innerHTML = (S.barra || []).map(function (b, i) { return '<div' + (i === 0 ? ' class="a"' : '') + '><b>' + n0(b.fn(r, F)) + '</b><small>' + esc(b.lbl) + '</small></div>'; }).join('');
  }
  function definir(path, val) { var p = path.split('.'), o = cur; for (var i = 0; i < p.length - 1; i++) { if (o[p[i]] == null || typeof o[p[i]] !== 'object') o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = val; }
  function ler(path) { var p = path.split('.'), o = cur; for (var i = 0; i < p.length; i++) { if (o == null) return undefined; o = o[p[i]]; } return o; }
  function mudou() { sujo = true; estado('Alterações por guardar…', 'pend'); clearTimeout(tAuto); tAuto = setTimeout(function () { gravar(true); }, 1200); }
  function gravar(silencioso) {
    clearTimeout(tAuto);
    if (!dataAtual || !cur) return;
    if (bloqueado()) { if (!silencioso) toast('Sem permissão para gravar nesta página.', 'erro'); return; }
    var d = dataAtual, rec = porCima(lerRegisto(d), d);
    rec.criadoPor = quem(); gravarLocal(d, rec);
    cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d); baseTs = tsDoRegisto(rec); sujo = false;
    var h = new Date(); mostrarAutor(rec); estado('Guardado às ' + pad(h.getHours()) + ':' + pad(h.getMinutes()), 'ok');
    if (!silencioso) toast('Dia ' + fmtD(d) + ' guardado.', 'ok');
    enviar(d, rec);
  }
  function enviar(d, rec) {
    if (typeof window.zeloQueueWrite !== 'function' || bloqueado()) return;
    ultimoEnvio[d] = rec.savedAt;
    window.zeloQueueWrite(FB + '/' + d, rec).then(function (r) { if (r && r.dados && r.dados.snapshot) aplicarRemoto(d, r.dados, true); if (r && r.queued) estado('Guardado neste computador — será enviado quando houver ligação', 'pend'); }).catch(function () {});
  }
  function fbPronto() { return window.__fbReady && typeof window.__fbGet === 'function'; }
  function esperarFb(ms) { return new Promise(function (res) { var t0 = Date.now(); (function w() { if (fbPronto()) return res(true); if (Date.now() - t0 > (ms || 20000)) return res(false); setTimeout(w, 200); })(); }); }
  function acessoConfirmado() { return new Promise(function (res) { var t0 = Date.now(); (function w() { if (window.__zeloAcessoBloqueado) return res(false); var vis = getComputedStyle(document.documentElement).visibility === 'visible'; if (vis && Date.now() - t0 > 300) return res(true); if (Date.now() - t0 > 30000) return res(!window.__zeloAcessoBloqueado); setTimeout(w, 150); })(); }); }
  function aplicarRemoto(d, remoto, deEnvio) {
    if (!remoto || !remoto.snapshot) return false;
    var local = lerRegisto(d), junto = juntar(local, remoto);
    junto.snapshot = normalizar(junto.snapshot, d);
    junto.savedAt = Math.max(Number(local && local.savedAt) || 0, Number(remoto.savedAt) || Date.parse(remoto.savedAt) || 0);
    if (!junto.criadoPor) junto.criadoPor = remoto.criadoPor || (local && local.criadoPor) || null;
    if (local && JSON.stringify(junto.snapshot) === JSON.stringify(normalizar(local.snapshot, d))) return false;
    gravarLocal(d, junto);
    if (d === dataAtual) { var novo = sujo ? porCima(junto, d) : junto; cur = normalizar(clone(novo.snapshot), d); base = normalizar(clone(junto.snapshot), d); baseTs = tsDoRegisto(junto); if (!temFoco()) desenharRegisto(); mostrarAutor(junto); }
    if (!deEnvio && local && JSON.stringify(junto.snapshot) !== JSON.stringify(normalizar(remoto.snapshot, d))) enviar(d, junto);
    return true;
  }
  function temFoco() { var a = document.activeElement; return a && $('fs-form') && $('fs-form').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); }
  function escutarDia(d) {
    if (cancelarEscuta) { try { cancelarEscuta(); } catch (e) {} cancelarEscuta = null; }
    Promise.all([esperarFb(), acessoConfirmado()]).then(function (r) {
      if (!(r[0] && r[1]) || typeof window.__fbListen !== 'function' || d !== dataAtual) return;
      if (cancelarEscuta) { try { cancelarEscuta(); } catch (e) {} cancelarEscuta = null; }
      cancelarEscuta = window.__fbListen(FB + '/' + d, function (remoto) { if (!remoto || d !== dataAtual) return; if (Number(remoto.savedAt) === ultimoEnvio[d]) return; aplicarRemoto(d, remoto); });
    });
  }
  function puxarTodos(lerForcado) {
    return esperarFb().then(function (ok) {
      if (!ok) return 0;
      var lr = lerForcado ? lerForcado() : typeof window.zeloLerHistorico === 'function' ? window.zeloLerHistorico(FB) : window.__fbGet(FB);
      return Promise.resolve(lr).then(function (todos) {
        if (lerForcado && !todos) return 0;
        var n = 0; Object.keys(todos || {}).forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d) && aplicarRemoto(d, todos[d])) n++; });
        var desde = (window.zeloLerHistorico && window.zeloLerHistorico.desde && window.zeloLerHistorico.desde[FB]) || '';
        datasGuardadas().forEach(function (d) { if (d >= desde && (!todos || !todos[d])) { var r = lerRegisto(d); if (r) enviar(d, r); } });
        if (n) aposMudanca();
        return n;
      });
    }).catch(function () { return 0; });
  }
  var completoPedido = false;
  function garantirCompleto() {
    if (completoPedido || !(window.zeloLerHistorico && window.zeloLerHistorico.completo)) return;
    completoPedido = true;
    acessoConfirmado().then(function (ok) { if (ok) puxarTodos(function () { return window.zeloLerHistorico.completo(FB); }); });
  }
  function aposMudanca() { var w = vista(); if (w === 'historico') desenharHistorico(); if (w === 'inicio') desenharInicio(); if (w === 'relatorio') desenharRelatorio(); }

  // ── Períodos e agregação ──
  function periodo(tipo, ref) {
    ref = ref || hojeISO(); var y = +ref.slice(0, 4), m = +ref.slice(5, 7), ini, fim, label;
    function ult(yy, mm) { return new Date(yy, mm, 0).getDate(); }
    if (tipo === 'dia') { ini = fim = ref; label = 'Diário — ' + fmtD(ref); }
    else if (tipo === 'semana') { var dw = (new Date(ref + 'T00:00:00').getDay() + 6) % 7; ini = addDias(ref, -dw); fim = addDias(ini, 6); label = 'Semanal — ' + fmtD(ini) + ' a ' + fmtD(fim); }
    else if (tipo === '7d' || tipo === '30d') { var nn = tipo === '7d' ? 7 : 30; ini = addDias(ref, -(nn - 1)); fim = ref; label = 'Últimos ' + nn + ' dias — ' + fmtD(ini) + ' a ' + fmtD(fim); }
    else if (tipo === 'mes') { ini = y + '-' + pad(m) + '-01'; fim = y + '-' + pad(m) + '-' + pad(ult(y, m)); label = 'Mensal — ' + MESES[m - 1] + ' de ' + y; }
    else if (tipo === 'trimestre') { var t = Math.floor((m - 1) / 3); ini = y + '-' + pad(t * 3 + 1) + '-01'; fim = y + '-' + pad(t * 3 + 3) + '-' + pad(ult(y, t * 3 + 3)); label = 'Trimestral — ' + (t + 1) + 'º trimestre de ' + y; }
    else if (tipo === 'semestre') { var sm = m <= 6 ? 0 : 1; ini = y + '-' + (sm ? '07' : '01') + '-01'; fim = y + '-' + (sm ? '12-31' : '06-30'); label = 'Semestral — ' + (sm + 1) + 'º semestre de ' + y; }
    else { tipo = 'ano'; ini = y + '-01-01'; fim = y + '-12-31'; label = 'Anual — ' + y; }
    return { tipo: tipo, inicio: ini, fim: fim, label: label };
  }
  function anteriorDe(p) { return periodo(p.tipo, addDias(p.inicio, -1)); }
  // Somas do período: cada campo numérico, cada coluna numérica e o n.º de linhas das listas.
  function agregar(per) {
    var dias = datasGuardadas().filter(function (d) { return d >= per.inicio && d <= per.fim; });
    var regs = dias.map(function (d) { return normalizar(lerRegisto(d).snapshot, d); });
    var fimEf = per.fim < hojeISO() ? per.fim : hojeISO(), emFalta = [];
    for (var d = per.inicio; d <= fimEf; d = addDias(d, 1)) if (dias.indexOf(d) < 0) emFalta.push(d);
    var soma = function (fn) { return regs.reduce(function (a, r) { return a + (Number(fn(r, F)) || 0); }, 0); };
    return { periodo: per, dias: dias, nDias: dias.length, regs: regs, emFalta: emFalta, soma: soma };
  }
  function itensSec(s, R) {   // [[rótulo, total do período]] de uma secção numérica
    if (s.tipo === 'numeros') {
      var it = s.campos.map(function (c) { return [c.lbl, R.soma(function (r) { return num(v(r, s.k, c.k)); })]; });
      var ex = {}; R.regs.forEach(function (r) { extras(r, s).forEach(function (x) { if (x.n && num(x.q)) { var k = x.n.trim(); ex[k] = (ex[k] || 0) + num(x.q); } }); });
      return it.concat(Object.keys(ex).map(function (k) { return [k, ex[k]]; }));
    }
    if (s.tipo === 'grelha') { var c0 = s.graficoCol || (s.colunas.filter(function (c) { return c.tipo === 'num'; })[0] || {}).k; return s.linhas.map(function (l) { return [(l.grupo ? l.grupo + ' · ' : '') + l.lbl, R.soma(function (r) { return num(((r[s.k] || {})[l.k] || {})[c0]); })]; }); }
    if (s.tipo === 'lista' && s.agruparPor) { var g = {}; R.regs.forEach(function (r) { F.lista(r, s.k).forEach(function (x) { var k = String(x[s.agruparPor] || '').trim() || '(sem indicação)'; g[k] = (g[k] || 0) + (s.totalCol ? num(x[s.totalCol]) : 1); }); }); return Object.keys(g).map(function (k) { return [k, g[k]]; }); }
    return null;
  }
  function varTxt(a, b) {
    if (b == null || a == null) return '<em class="fs-var">—</em>';
    var dlt = b ? (a - b) / b * 100 : (a ? null : 0); if (dlt == null) return '<em class="fs-var">novo</em>';
    return '<em class="fs-var">' + (dlt > 0 ? '+' : dlt < 0 ? '−' : '') + n1(Math.abs(dlt)) + '%</em>';
  }
  function pbi(cfg, h) { return window.ZeloPBI ? window.ZeloPBI.marca(cfg, h) : ''; }
  function rotulo(t) { var p = String(t || '').split(' '), o = [], l = ''; p.forEach(function (w) { if (l && (l + ' ' + w).length > 24) { o.push(l); l = w; } else l = l ? l + ' ' + w : w; }); if (l) o.push(l); return o.length > 1 ? o : String(t || ''); }
  function graficos(R, alto) {
    var h = '<div class="fs-gl">';
    if (R.nDias > 1 && S.porDia) h += '<section class="fs-sec fs-g"><h3>' + esc(S.porDia.lbl) + ' por dia</h3>' + pbi({ type: 'bar', data: { labels: R.regs.map(function (r) { return r.data.slice(8) + '/' + r.data.slice(5, 7); }), datasets: [{ label: S.porDia.lbl, data: R.regs.map(function (r) { return S.porDia.fn(r, F); }) }] }, options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } }, alto || 260) + '</section>';
    (S.graficos || []).forEach(function (g) {
      var s = SEC[g.sec], it = (g.dados ? g.dados(R, F) : itensSec(s, R)) || [];
      if (!g.zeros) it = it.filter(function (x) { return x[1]; });
      if (!it.length) return;
      if (g.ordenar !== false) it.sort(function (a, b) { return b[1] - a[1]; });
      var tot = it.reduce(function (a, x) { return a + x[1]; }, 0);
      if (g.tipo === 'donut') h += '<section class="fs-sec fs-g"><h3>' + esc(g.titulo) + ' <small>' + n0(tot) + '</small></h3>' + pbi({ type: 'doughnut', data: { labels: it.map(function (x) { return x[0]; }), datasets: [{ data: it.map(function (x) { return x[1]; }) }].map(function (d) { if (g.cores) { d.backgroundColor = g.cores; d.zeloManterCores = true; } return d; }) }, options: { cutout: '58%', plugins: { legend: { display: true, position: 'right' } } } }, 280) + '</section>';
      else h += '<section class="fs-sec fs-g"><h3>' + esc(g.titulo) + ' <small>' + n0(tot) + '</small></h3>' + pbi({ type: 'bar', data: { labels: it.map(function (x) { return rotulo(x[0]); }), datasets: [{ label: g.serie || 'Total', data: it.map(function (x) { return x[1]; }) }] }, options: { indexAxis: g.tipo === 'colunas' ? 'x' : 'y', scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } } }, Math.max(240, Math.min(520, 34 * it.length + 60))) + '</section>';
    });
    return h + '</div>';
  }
  function kpis(R, R0) {
    var nd = R.nDias || 1;
    return '<div class="fs-kpis">' + (S.kpis || []).slice(0, 6).map(function (k, i) {
      var t = R.soma(k.fn), t0 = R0 && R0.nDias ? R0.soma(k.fn) : null;
      return '<div' + (i === 0 ? ' class="a"' : '') + '><span>' + esc(k.lbl) + '</span><b>' + n0(t) + '</b><small>' + n1(t / nd) + ' por dia</small>' + (k.semVar ? '' : varTxt(t / nd, t0 == null ? null : t0 / R0.nDias)) + '</div>';
    }).join('') + '</div>';
  }
  function tabelasSec(R) {
    var nd = R.nDias || 1, h = '';
    S.seccoes.forEach(function (s) {
      if (s.tipo === 'grelha') {
        var nc = s.colunas.filter(function (c) { return c.tipo === 'num'; }); if (!nc.length) return;
        var tc = nc.map(function (c) { return R.soma(function (r) { return totalCol(r, s, c.k); }); });
        h += '<section class="fs-sec"><header class="fs-sh"><i>' + s.n + '</i><h3>' + esc(s.titulo) + '</h3><small>totais do período</small></header><div class="fs-corpo"><div class="fs-wrap"><table class="fs-t"><thead><tr><th>' + esc(s.lblLinha || 'Serviço') + '</th>' + nc.map(function (c) { return '<th class="c">' + esc((c.grupo ? c.grupo + ' · ' : '') + c.lbl) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          s.linhas.map(function (l) { return '<tr><td><b>' + esc((l.grupo ? l.grupo + ' · ' : '') + l.lbl) + '</b></td>' + nc.map(function (c) { return '<td class="c">' + n0(R.soma(function (r) { return num(((r[s.k] || {})[l.k] || {})[c.k]); })) + '</td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody><tfoot><tr><td>Total</td>' + tc.map(function (t) { return '<td class="c">' + n0(t) + '</td>'; }).join('') + '</tr></tfoot></table></div></div></section>';
        return;
      }
      var it = itensSec(s, R); if (!it) return;
      if (s.tipo === 'lista') it.sort(function (a, b) { return b[1] - a[1]; });
      var tot = it.reduce(function (a, x) { return a + x[1]; }, 0);
      h += '<section class="fs-sec"><header class="fs-sh"><i>' + s.n + '</i><h3>' + esc(s.titulo) + '</h3><small>totais do período</small></header><div class="fs-corpo"><div class="fs-wrap"><table class="fs-t"><thead><tr><th>' + esc(s.lblItem || 'Item') + '</th><th class="c">Total</th><th class="c">%</th><th class="c">Média/dia</th></tr></thead><tbody>' +
        (it.length ? it.map(function (x) { return '<tr><td><b>' + esc(x[0]) + '</b></td><td class="c"><b>' + n0(x[1]) + '</b></td><td class="c">' + (s.total === false ? '—' : pct(x[1], tot)) + '</td><td class="c">' + n1(x[1] / nd) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="fs-vazio">Sem dados.</td></tr>') +
        '</tbody>' + (s.total === false ? '' : '<tfoot><tr><td>Total</td><td class="c">' + n0(tot) + '</td><td class="c">' + (tot ? '100%' : '—') + '</td><td class="c">' + n1(tot / nd) + '</td></tr></tfoot>') + '</table></div></div></section>';
    });
    return h;
  }

  // ── Estudo estatístico (por dia com registo) ──
  // Para cada indicador: total, média, mínimo, máximo, moda, desvio-padrão e
  // variação da média diária face ao período anterior. Secções de «existência»
  // (estoque: true) não somam dias — o total fica «—».
  function estV(v) {
    if (!v.length) return null;
    var soma = v.reduce(function (a, x) { return a + x; }, 0), media = soma / v.length;
    var cont = {}, moda = v[0], mx = 0; v.forEach(function (x) { cont[x] = (cont[x] || 0) + 1; if (cont[x] > mx || (cont[x] === mx && x > moda)) { mx = cont[x]; moda = x; } });
    var dp = Math.sqrt(v.reduce(function (a, x) { return a + (x - media) * (x - media); }, 0) / v.length);
    return { soma: soma, media: media, min: Math.min.apply(null, v), max: Math.max.apply(null, v), moda: moda, dp: dp };
  }
  function linhasEstudo() {
    var L = [];
    if ((S.kpis || []).length) { L.push({ grupo: 'Indicadores principais' }); S.kpis.forEach(function (k) { L.push({ lbl: k.lbl, fn: k.fn }); }); }
    S.seccoes.forEach(function (s) {
      var est = !!s.estoque, G = [];
      if (s.tipo === 'numeros') {
        s.campos.forEach(function (c) { G.push({ lbl: c.lbl, fn: function (r) { return num(v(r, s.k, c.k)); }, est: est }); });
        if (s.extras) G.push({ lbl: 'Outros (escritos à mão)', fn: function (r) { return extras(r, s).reduce(function (a, x) { return a + num(x.q); }, 0); }, est: est });
        if (s.total !== false) G.push({ lbl: 'Total', fn: function (r) { return totalNumeros(r, s); }, est: est, forte: true });
      } else if (s.tipo === 'grelha') {
        s.colunas.forEach(function (c) { if (c.tipo === 'num') G.push({ lbl: (c.grupo ? c.grupo + ' · ' : '') + c.lbl + ' (total dos serviços)', fn: function (r) { return totalCol(r, s, c.k); }, est: est }); });
      } else if (s.tipo === 'lista') {
        G.push({ lbl: s.totalLbl || s.titulo, fn: function (r) { return s.totalCol ? totalCol(r, s, s.totalCol) : nLista(r, s); }, est: est, forte: true });
      } else if (s.tipo === 'resumo') {
        s.campos.forEach(function (c) { G.push({ lbl: c.lbl, fn: function (r) { var x = Number(c.fn(r, F)); return isFinite(x) ? x : 0; }, est: est }); });
      }
      if (G.length) { L.push({ grupo: s.titulo }); L = L.concat(G); }
    });
    return L;
  }
  function calcEstudo(R, R0) {
    return linhasEstudo().map(function (l) {
      if (l.grupo) return l;
      var e = estV(R.regs.map(function (r) { return Number(l.fn(r, F)) || 0; })), e0 = R0 && R0.regs.length ? estV(R0.regs.map(function (r) { return Number(l.fn(r, F)) || 0; })) : null;
      return { lbl: l.lbl, est: l.est, forte: l.forte, e: e, e0: e0 };
    });
  }
  function varPct(a, b) { if (b == null || a == null) return '—'; if (!b) return a ? 'novo' : '0%'; var d = (a - b) / b * 100; return (d > 0 ? '+' : d < 0 ? '-' : '') + n1(Math.abs(d)) + '%'; }
  function celulasEstudo(x) {
    var e = x.e; if (!e) return ['—', '—', '—', '—', '—', '—', '—'];
    return [x.est ? '—' : n0(e.soma), n1(e.media), n0(e.min), n0(e.max), n0(e.moda), n1(e.dp), varPct(e.media, x.e0 ? x.e0.media : null)];
  }
  var CAB_ESTUDO = ['Indicador', 'Total', 'Média/dia', 'Mínimo', 'Máximo', 'Moda', 'Desvio-padrão', 'Vs anterior'];
  function tabelaEstudo(R, R0) {
    var L = calcEstudo(R, R0);
    return '<section class="fs-sec"><header class="fs-sh"><i>Σ</i><h3>Estudo estatístico</h3><small>por dia com registo</small></header><div class="fs-corpo"><div class="fs-wrap"><table class="fs-t fs-est"><thead><tr>' + CAB_ESTUDO.map(function (c, i) { return '<th' + (i ? ' class="c"' : '') + '>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      L.map(function (x) {
        if (x.grupo) return '<tr class="g"><td colspan="8">' + esc(x.grupo) + '</td></tr>';
        return '<tr><td>' + (x.forte ? '<b>' + esc(x.lbl) + '</b>' : esc(x.lbl)) + '</td>' + celulasEstudo(x).map(function (c, i) { return '<td class="c">' + (i === 0 ? '<b>' + c + '</b>' : c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div><p class="fs-nota">Estatísticas por dia com registo (' + R.nDias + ' dia(s)). «Vs anterior»: média por dia face ao período anterior' + (R0 && R0.nDias ? ' (' + R0.nDias + ' dia(s))' : ' (sem registos)') + '. Nas existências e no material o total não se soma entre dias.</p></div></section>';
  }

  // ── Início (painel) ──
  var PAINEL = [['7d', '7 dias'], ['30d', '30 dias'], ['mes', 'Este mês'], ['trimestre', 'Trimestre'], ['ano', 'Este ano']], painelPer = 'mes';
  try { painelPer = sessionStorage.getItem(PRE + 'painel') || 'mes'; } catch (e) {}
  function desenharInicio() {
    var el = $('fs-inicio'); if (!el) return;
    var hoje = hojeISO(), per = periodo(painelPer, hoje), R = agregar(per), R0 = agregar(painelPer === '7d' || painelPer === '30d' ? periodo(painelPer, addDias(per.inicio, -1)) : anteriorDe(per));
    var h = '<div class="fs-hero"><div><b>' + esc(S.titulo) + '</b><span>' + esc(per.label.replace(/^[^—]+— /, '')) + ' · ' + R.nDias + ' dia(s) com registo' + (R0.nDias ? ' · comparado com o período anterior' : '') + '</span>' +
      '<button type="button" class="fs-btn claro" data-ir="registo">' + (lerRegisto(hoje) ? 'Abrir o registo de hoje' : 'Preencher o registo de hoje') + '</button></div>' +
      '<div class="fs-pers" role="tablist">' + PAINEL.map(function (p) { return '<button type="button" data-painel="' + p[0] + '" class="' + (p[0] === painelPer ? 'on' : '') + '" aria-selected="' + (p[0] === painelPer) + '">' + p[1] + '</button>'; }).join('') + '</div></div>';
    if (!R.nDias) { el.innerHTML = h + '<p class="fs-vazio">Sem registos neste período. Escolha outro separador ou preencha o registo diário.</p>'; return; }
    el.innerHTML = h + kpis(R, R0) + graficos(R, 240);
    if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(el); } catch (e) {}
  }

  // ── Histórico ──
  function desenharHistorico() {
    var el = $('fs-hist'); if (!el) return;
    garantirCompleto();
    var hoje = hojeISO(), desde = hoje.slice(0, 8) + '01'; if (addDias(hoje, -6) < desde) desde = addDias(hoje, -6);
    var falta = []; for (var dd = desde; dd <= hoje; dd = addDias(dd, 1)) if (!lerRegisto(dd)) falta.push(dd);
    var ds = datasGuardadas().slice().reverse(), H = S.historico || [];
    var h = (falta.length ? '<section class="fs-sec aviso"><header class="fs-sh"><h3>Dias sem registo</h3><small>' + falta.length + ' — clique para preencher</small></header><div class="fs-corpo">' + falta.map(function (d) { return '<button type="button" class="fs-chip" data-abrir="' + d + '">' + fmtD(d) + '</button>'; }).join(' ') + '</div></section>' : '');
    h += '<section class="fs-sec"><header class="fs-sh"><h3>Registos guardados</h3><small>' + ds.length + ' dia(s)</small></header><div class="fs-corpo">' + (ds.length ? '<div class="fs-wrap"><table class="fs-t"><thead><tr><th>Data</th>' + H.map(function (c) { return '<th>' + esc(c.lbl) + '</th>'; }).join('') + '<th>Gravado por</th><th></th></tr></thead><tbody>' +
      ds.map(function (d) { var rec = lerRegisto(d), s = normalizar(rec.snapshot, d); return '<tr><td><b>' + fmtD(d) + '</b></td>' + H.map(function (c) { var x = c.fn(s, F); return '<td>' + (typeof x === 'number' ? n0(x) : esc(x || '—')) + '</td>'; }).join('') + '<td>' + esc((rec.criadoPor && rec.criadoPor.nome) || '—') + '</td><td class="ac"><button type="button" class="fs-btn sm sec" data-abrir="' + d + '">Abrir</button><button type="button" class="fs-btn sm" data-pdf="' + d + '">PDF</button></td></tr>'; }).join('') +
      '</tbody></table></div>' : '<p class="fs-vazio">Ainda não há registos nesta página.</p>') + '</div></section>';
    el.innerHTML = h;
  }

  // ── Relatórios e estudo ──
  var ultimoR = null;
  function desenharRelatorio() {
    garantirCompleto();
    var out = $('fs-relatorio'); if (!out) return;
    var per = periodo($('fs-r-tipo').value, $('fs-r-ref').value || hojeISO()), R = agregar(per), R0 = agregar(anteriorDe(per)); ultimoR = { R: R, R0: R0 };
    var h = '<h2 class="fs-rtit">' + esc(per.label) + ' <small>' + R.nDias + ' dia(s) com registo' + (R.emFalta.length ? ' · ' + R.emFalta.length + ' sem registo' : '') + '</small></h2>';
    if (!R.nDias) { out.innerHTML = h + '<p class="fs-vazio">Sem registos neste período.</p>'; return; }
    h += kpis(R, R0) + graficos(R) + '<h2 class="fs-sub">Estudo do período</h2>' + tabelaEstudo(R, R0) + tabelasSec(R);
    if (R.emFalta.length) h += '<section class="fs-sec aviso"><header class="fs-sh"><h3>Dias sem registo no período</h3><small>' + R.emFalta.length + '</small></header><div class="fs-corpo">' + R.emFalta.slice(0, 60).map(function (d) { return '<button type="button" class="fs-chip" data-abrir="' + d + '">' + fmtD(d) + '</button>'; }).join(' ') + '</div></section>';
    out.innerHTML = h;
    if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(out); } catch (e) {}
  }

  // ── PDF (modelo comum ZeloPDF — não alterado) ──
  function comPDF(fn) {
    var ok = function () { return window.jspdf && window.jspdf.jsPDF && typeof window.jspdf.jsPDF.API.autoTable === 'function'; };
    if (ok()) return fn();
    var t = window.ZeloPdfTardio; (t && t.carregar ? t.carregar() : Promise.resolve(false)).then(function (r) { if (r || ok()) fn(); else toast('O gerador de PDF não carregou. Verifique a ligação e tente de novo.', 'erro'); });
  }
  function vt(x) { return vazioV(x) ? '' : String(x); }
  function pdfSec(doc, Z, y, s, r) {
    var o = r[s.k] || {}, CEN = { halign: 'center' };
    y = Z.secao(doc, y, s.n + '. ' + s.titulo);
    if (s.tipo === 'pessoas') return Z.autoTable(doc, { startY: y, head: [['Função', 'Nome(s)']], body: s.campos.map(function (c) { return [c.lbl, vt(o[c.k]) || '—']; }), columnStyles: { 0: { cellWidth: 70, fontStyle: 'bold' } } });
    if (s.tipo === 'texto') { s.campos.forEach(function (c) { y = Z.texto(doc, y, s.campos.length > 1 ? c.lbl : '', vt(o[c.k]) || '—'); }); return y; }
    if (s.tipo === 'numeros') {
      var b = s.campos.map(function (c, i) { return [i + 1, c.lbl, vt(o[c.k])]; }).concat(extras(r, s).filter(function (x) { return x.n || !vazioV(x.q); }).map(function (x, j) { return [s.campos.length + j + 1, x.n || '—', vt(x.q)]; }));
      if (s.total !== false) b.push([{ content: s.totalLbl || 'Total', colSpan: 2, styles: { fontStyle: 'bold' } }, { content: totalNumeros(r, s), styles: { fontStyle: 'bold' } }]);
      return Z.autoTable(doc, { startY: y, head: [['N.º', s.lblItem || 'Item', 'Quant.']], body: b, columnStyles: { 0: { halign: 'center', cellWidth: 12 }, 2: { halign: 'center', cellWidth: 26 } } });
    }
    if (s.tipo === 'resumo') return Z.autoTable(doc, { startY: y, head: [s.campos.map(function (c) { return c.lbl; })], body: [s.campos.map(function (c) { return c.fn(r, F); })], styles: CEN });
    if (s.tipo === 'lista') {
      var l = F.lista(r, s.k);
      y = Z.autoTable(doc, { startY: y, head: [['N.º'].concat(s.colunas.map(function (c) { return c.lbl; }))], body: l.length ? l.map(function (x, i) { return [i + 1].concat(s.colunas.map(function (c) { return vt(x[c.k]); })); }) : [[{ content: 'Sem registos.', colSpan: s.colunas.length + 1 }]], columnStyles: { 0: { halign: 'center', cellWidth: 12 } } });
      return Z.texto(doc, y, s.totalLbl || 'Total', String(s.totalCol ? totalCol(r, s, s.totalCol) : l.length));
    }
    if (s.tipo === 'grelha') {
      var nc = s.colunas, cs = {}; nc.forEach(function (c, i) { cs[i + 1] = { halign: 'center' }; });
      var head = s.grupos ? [[{ content: s.lblLinha || 'Serviço', rowSpan: 2 }].concat(s.grupos.map(function (g) { return { content: g.lbl, colSpan: g.n, styles: { halign: 'center' } }; })), nc.map(function (c) { return c.lbl; })] : [[s.lblLinha || 'Serviço'].concat(nc.map(function (c) { return c.lbl; }))];
      var body = s.linhas.map(function (l) { var ol = o[l.k] || {}; return [(l.grupo ? l.grupo + ' · ' : '') + l.lbl].concat(nc.map(function (c) { return vt(ol[c.k]); })); });
      if (nc.some(function (c) { return c.tipo === 'num'; })) body.push([{ content: 'Total', styles: { fontStyle: 'bold' } }].concat(nc.map(function (c) { return c.tipo === 'num' ? { content: totalCol(r, s, c.k), styles: { fontStyle: 'bold' } } : ''; })));
      return Z.autoTable(doc, { startY: y, head: head, body: body, styles: { fontSize: nc.length > 6 ? 7.5 : 9, cellPadding: 1.3 }, headStyles: { halign: 'center', valign: 'middle' }, columnStyles: cs, zeloGrafico: !nc.some(function (c) { return c.tipo === 'sel'; }) });
    }
    return y;
  }
  function pdfDia(d) {
    if (d === dataAtual && sujo) gravar(true);
    var rec = lerRegisto(d); if (!rec) { toast('Este dia ainda não tem registo.', 'erro'); return; }
    comPDF(function () {
      var r = normalizar(rec.snapshot, d), Z = window.ZeloPDF, doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
      var y = Z.cabecalho(doc, S.tituloPdf || S.titulo, S.subPdf + ' · Data: ' + fmtD(d) + ' · Turno: 24 horas');
      S.seccoes.forEach(function (s) { y = pdfSec(doc, Z, y, s, r); });
      if (S.assinatura) { y = Z.texto(doc, y + 6, '', '____________________________________________'); Z.texto(doc, y, '', S.assinatura); }
      Z.rodape(doc, quem().nome ? 'Exportado por: ' + quem().nome : '');
      doc.save(S.ficheiro + '_' + d + '.pdf');
    });
  }
  function pdfRelatorio() {
    desenharRelatorio(); if (!ultimoR || !ultimoR.R.nDias) { toast('Sem registos neste período.', 'erro'); return; }
    var R = ultimoR.R;
    comPDF(function () {
      var Z = window.ZeloPDF, doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }), nd = R.nDias || 1, n = 1;
      var y = Z.cabecalho(doc, S.titulo + ' — Relatório e estudo', R.periodo.label + ' · ' + R.nDias + ' dia(s) com registo');
      y = Z.secao(doc, y, (n++) + '. Resumo do período');
      y = Z.indicadores(doc, y, (S.kpis || []).slice(0, 6).map(function (k) { var t = R.soma(k.fn); return [k.lbl, n0(t) + ' (' + n1(t / nd) + '/dia)']; }));
      y += 2;
      S.seccoes.forEach(function (s) {
        if (s.tipo === 'grelha') {
          var nc = s.colunas.filter(function (c) { return c.tipo === 'num'; }); if (!nc.length) return;
          y = Z.secao(doc, y, (n++) + '. ' + s.titulo);
          y = Z.autoTable(doc, { startY: y, head: [[s.lblLinha || 'Serviço'].concat(nc.map(function (c) { return (c.grupo ? c.grupo + ' · ' : '') + c.lbl; }))], body: s.linhas.map(function (l) { return [(l.grupo ? l.grupo + ' · ' : '') + l.lbl].concat(nc.map(function (c) { return R.soma(function (r) { return num(((r[s.k] || {})[l.k] || {})[c.k]); }); })); }).concat([['Total'].concat(nc.map(function (c) { return R.soma(function (r) { return totalCol(r, s, c.k); }); }))]), styles: { fontSize: 8.5 } });
          return;
        }
        var it = itensSec(s, R); if (!it) return;
        var tot = it.reduce(function (a, x) { return a + x[1]; }, 0);
        y = Z.secao(doc, y, (n++) + '. ' + s.titulo);
        y = Z.autoTable(doc, { startY: y, head: [[s.lblItem || 'Item', 'Total', '%', 'Média/dia']], body: it.map(function (x) { return [x[0], x[1], s.total === false ? '—' : pct(x[1], tot), n1(x[1] / nd)]; }).concat(s.total === false ? [] : [['Total', tot, tot ? '100%' : '—', n1(tot / nd)]]) });
      });
      y = Z.secao(doc, y, (n++) + '. Estudo estatístico (por dia com registo)');
      y = Z.autoTable(doc, { startY: y, head: [CAB_ESTUDO], body: calcEstudo(R, ultimoR.R0).map(function (x) { return x.grupo ? [{ content: x.grupo, colSpan: 8, styles: { fontStyle: 'bold', fillColor: [234, 241, 250] } }] : [x.lbl].concat(celulasEstudo(x)); }), styles: { fontSize: 8, cellPadding: 1.2 }, columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' }, 6: { halign: 'center' }, 7: { halign: 'center' } }, zeloGrafico: false });
      var H = S.historico || [];
      y = Z.secao(doc, y, (n++) + '. Por dia');
      Z.autoTable(doc, { startY: y, head: [['Data'].concat(H.map(function (c) { return c.lbl; }))], body: R.regs.map(function (r) { return [fmtD(r.data)].concat(H.map(function (c) { var x = c.fn(r, F); return x == null || x === '' ? '—' : x; })); }) });
      Z.rodape(doc, quem().nome ? 'Exportado por: ' + quem().nome : '');
      doc.save(S.ficheiro + '_Relatorio_' + R.periodo.tipo + '_' + R.periodo.inicio + '_a_' + R.periodo.fim + '.pdf');
    });
  }

  // ── Navegação e eventos ──
  function vista() { var b = document.querySelector('.fs-nav .nav-item.on'); return b && b.dataset.vista; }
  function irPara(w) {
    if (!document.getElementById('vista-' + w)) w = 'inicio';
    document.querySelectorAll('.fs-nav .nav-item').forEach(function (b) { b.classList.toggle('on', b.dataset.vista === w); });
    document.querySelectorAll('.fs-vista').forEach(function (s) { s.hidden = s.id !== 'vista-' + w; });
    if (w === 'inicio') desenharInicio(); if (w === 'historico') desenharHistorico(); if (w === 'relatorio') desenharRelatorio();
    try { sessionStorage.setItem(PRE + 'vista', w); } catch (e) {}
    window.scrollTo(0, 0);
  }
  function ligar() {
    var f = $('fs-form');
    function aoMudar(e) {
      var el = e.target, p = el.dataset.p; if (!p) return;
      var val = el.dataset.t ? el.value : (el.value === '' ? null : num(el.value));
      definir(p, val);
      var c = el.closest('.fs-c'); if (c && !el.dataset.t) c.classList.toggle('on', num(el.value) > 0);
      atualizarTotais(); mudou();
    }
    f.addEventListener('input', aoMudar);
    f.addEventListener('change', function (e) { if (e.target.tagName === 'SELECT') aoMudar(e); });
    f.addEventListener('keydown', function (e) {
      var t = e.target; if (!t.dataset.p || e.altKey || e.ctrlKey || t.tagName === 'TEXTAREA' || e.key !== 'Enter') return;
      e.preventDefault(); var todos = Array.prototype.filter.call(f.querySelectorAll('[data-p]'), function (x) { return x.offsetParent !== null && x.tagName !== 'TEXTAREA'; }), i = todos.indexOf(t), alvo = todos[i + (e.shiftKey ? -1 : 1)]; if (alvo) { alvo.focus(); try { alvo.select(); } catch (x) {} }
    });
    document.addEventListener('click', function (e) {
      var nv = e.target.closest('.fs-nav [data-vista]'); if (nv) { irPara(nv.dataset.vista); return; }
      var ir = e.target.closest('[data-ir]'); if (ir) { if (ir.dataset.ir === 'registo') abrirDia(hojeISO()); irPara(ir.dataset.ir); return; }
      var ab = e.target.closest('[data-abrir]'); if (ab) { abrirDia(ab.dataset.abrir); irPara('registo'); return; }
      var pd = e.target.closest('[data-pdf]'); if (pd) { pdfDia(pd.dataset.pdf); return; }
      var pn = e.target.closest('[data-painel]'); if (pn) { painelPer = pn.dataset.painel; try { sessionStorage.setItem(PRE + 'painel', painelPer); } catch (x) {} desenharInicio(); return; }
      var rp = e.target.closest('[data-per]'); if (rp) { $('fs-r-tipo').value = rp.dataset.per; document.querySelectorAll('[data-per]').forEach(function (b) { b.classList.toggle('on', b === rp); }); desenharRelatorio(); return; }
      var mx = e.target.closest('#fs-form [data-mais]'); if (mx) { var mk = mx.dataset.mais, n = nExtras(cur, SEC[mk]); MAIS_X[mk] = n + 1; desenharRegisto(); var novo = document.querySelector('#fc-s-' + mk + ' [data-p="' + mk + '._x' + n + '.n"]'); if (novo) novo.focus(); return; }
      var ad = e.target.closest('#fs-form [data-add]'); if (ad) { var sk = ad.dataset.add, id = novoId(); cur[sk] = cur[sk] || {}; cur[sk][id] = { ord: Date.now() }; desenharRegisto(); mudou(); var ins = document.querySelectorAll('#fc-s-' + sk + ' tbody tr:last-child [data-p]'); if (ins[0]) ins[0].focus(); return; }
      var rt = e.target.closest('#fs-form [data-ret]'); if (rt) { var x = ler(rt.dataset.ret); if (x && (!linhaCheia(SEC[rt.dataset.ret.split('.')[0]], x) || confirm('Retirar esta linha?\nFica guardada e pode ser reposta.'))) { x.ret = true; desenharRegisto(); mudou(); } return; }
      var rz = e.target.closest('#fs-form [data-repor]'); if (rz) { var x2 = ler(rz.dataset.repor); if (x2) { x2.ret = null; desenharRegisto(); mudou(); toast('Linha reposta.', 'ok'); } return; }
    });
    $('fs-data').max = hojeISO();
    $('fs-data').addEventListener('change', function () { if (this.value) abrirDia(this.value); });
    $('fs-ant').addEventListener('click', function () { abrirDia(addDias(dataAtual, -1)); });
    $('fs-seg').addEventListener('click', function () { abrirDia(addDias(dataAtual, 1)); });
    if ($('fs-hoje')) $('fs-hoje').addEventListener('click', function () { abrirDia(hojeISO()); });
    $('fs-guardar').addEventListener('click', function () { gravar(false); });
    $('fs-pdf-dia').addEventListener('click', function () { if (sujo || !lerRegisto(dataAtual)) gravar(true); pdfDia(dataAtual); });
    $('fs-r-ref').value = hojeISO();
    $('fs-r-ref').addEventListener('change', desenharRelatorio);
    $('fs-r-pdf').addEventListener('click', pdfRelatorio);
    window.addEventListener('beforeunload', function () { if (sujo) gravar(true); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && sujo) gravar(true); });
  }
  function arrancar() {
    ligar();
    var dia = null; try { dia = sessionStorage.getItem(PRE + 'dia'); } catch (e) {}
    abrirDia(dia || hojeISO());
    var w = null; try { w = sessionStorage.getItem(PRE + 'vista'); } catch (e) {}
    irPara(w || 'inicio');
    acessoConfirmado().then(function (ok) { if (ok) puxarTodos(); });
  }
  store.pronto.then(function () { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar(); });
  window.ZeloFicha = { abrirDia: abrirDia, gravar: gravar, agregar: agregar, periodo: periodo, pdfDia: pdfDia, F: F, estado: function () { return { dataAtual: dataAtual, cur: cur, sujo: sujo }; } };
})();
