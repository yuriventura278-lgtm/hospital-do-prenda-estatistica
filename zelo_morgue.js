// ── ZELO — Morgue: Registo diário de óbitos (Formulário de Controlo de Óbitos) ──
//   Registo diário: responsável da área, data e cada óbito (serviço, certificação
//   ou verificação, género e idade).
//   Mapa mensal: feito sozinho a partir dos dias, com as colunas do formulário em
//   papel (Data | Secções | Total | Verificação | Género Masc./Fem. | TOTAL).
// Início (painel Power BI por período), Histórico, Relatórios e estudo e PDF.
// Guarda neste computador (IndexedDB) e sincroniza campo a campo (Firebase):
//   registos/morgue_obitos/<AAAA-MM-DD> = { savedAt, snapshot, camposTs, criadoPor }
// Um óbito «retirado» não é apagado: fica guardado com ret=true e pode ser reposto.
(function () {
  'use strict';
  var FB = 'registos/morgue_obitos';
  var store = ZeloArmazem.criar('morgue', function (k) { return /^morgue_/.test(k); });
  // Secções do formulário em papel (pela mesma ordem).
  var SERV = [['bu', 'BU'], ['medicina', 'Medicina'], ['cirurgia', 'Cirurgia'], ['uci', 'UCI'], ['neurocirurgia', 'Neurocirurgia'], ['ortopedia', 'Ortopedia'],
    ['peq_cirurgia', 'Peq. cirurgia'], ['nefrologia', 'Nefrologia'], ['maxilo', 'Maxilo-Facial']];
  var SERV_NOME = {}; SERV.forEach(function (s) { SERV_NOME[s[0]] = s[1]; });
  var TIPO = { cert: 'Certificação', verif: 'Verificação' };
  var SEXO = { m: 'Masculino', f: 'Feminino' };
  var UN = { a: 'anos', m: 'meses', d: 'dias' };
  var FX = ['< 1 ano', '1–14', '15–24', '25–44', '45–64', '65+'];
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDias(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtD(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
  function num(v) { var n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; }
  function n0(v) { return Number(v || 0).toLocaleString('pt-PT'); }
  function n1(v) { return (Math.round((v || 0) * 10) / 10).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function pct(a, b) { return b ? n1(a / b * 100) + '%' : '—'; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function quem() { try { return { nome: sessionStorage.getItem('zeloNome') || null, email: sessionStorage.getItem('zeloEmail') || null }; } catch (e) { return { nome: null, email: null }; } }
  function toast(m, tipo) { var t = $('fs-toast'); if (!t) return; t.textContent = m; t.className = 'fs-toast on ' + (tipo || ''); clearTimeout(t._t); t._t = setTimeout(function () { t.className = 'fs-toast'; }, 2800); }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var IC_OK = '<path d="M20 6 9 17l-5-5"/>';
  function bloqueado() { return !!window.__zeloAcessoBloqueado || (typeof window.zeloTemAcessoEdicao === 'function' && !window.zeloTemAcessoEdicao()); }
  function novoId() { return 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // ── Dados do dia ──
  function vazio(d) { return { data: d, resp: '', obitos: {}, obs: '' }; }
  function normalizar(snap, d) {
    var r = vazio(d);
    Object.keys(snap || {}).forEach(function (k) { if (k === 'obitos' && snap[k] && typeof snap[k] === 'object') Object.assign(r.obitos, snap[k]); else r[k] = snap[k]; });
    r.data = d; return r;
  }
  function valido(o) { return !!o && !!o.serv && !!o.tipo && !!o.sexo; }
  // Óbitos ativos do dia (os retirados ficam guardados, mas não contam).
  function lista(r) { return Object.keys((r && r.obitos) || {}).map(function (k) { var o = r.obitos[k] || {}; return { id: k, serv: o.serv, tipo: o.tipo, sexo: o.sexo, idade: o.idade, un: o.un || 'a', ord: Number(o.ord) || 0, ret: !!o.ret }; }).filter(function (o) { return valido(o) && !o.ret; }).sort(function (a, b) { return a.ord - b.ord || (a.id < b.id ? -1 : 1); }); }
  function retirados(r) { return Object.keys((r && r.obitos) || {}).filter(function (k) { var o = r.obitos[k]; return o && o.ret && valido(o); }); }
  function anosDe(o) { if (o.idade == null || o.idade === '') return null; var v = Number(o.idade); if (!isFinite(v) || v < 0) return null; return o.un === 'm' ? v / 12 : o.un === 'd' ? v / 365 : v; }
  function faixa(o) { var a = anosDe(o); if (a == null) return -1; return a < 1 ? 0 : a < 15 ? 1 : a < 25 ? 2 : a < 45 ? 3 : a < 65 ? 4 : 5; }
  function idadeTxt(o) { if (o.idade == null || o.idade === '') return '—'; var v = num(o.idade), u = o.un || 'a'; return v + ' ' + (v === 1 ? { a: 'ano', m: 'mês', d: 'dia' }[u] : UN[u]); }
  function contar(l) {
    var c = { total: l.length, cert: 0, verif: 0, m: 0, f: 0, serv: {}, fx: FX.map(function () { return { m: 0, f: 0 }; }), semIdade: 0, somaAnos: 0, nAnos: 0 };
    SERV.forEach(function (s) { c.serv[s[0]] = { total: 0, cert: 0, verif: 0, m: 0, f: 0 }; });
    l.forEach(function (o) {
      c[o.tipo] = (c[o.tipo] || 0) + 1; c[o.sexo] = (c[o.sexo] || 0) + 1;
      var s = c.serv[o.serv] = c.serv[o.serv] || { total: 0, cert: 0, verif: 0, m: 0, f: 0 }; s.total++; s[o.tipo]++; s[o.sexo]++;
      var fx = faixa(o); if (fx < 0) c.semIdade++; else { c.fx[fx][o.sexo]++; c.somaAnos += anosDe(o); c.nAnos++; }
    });
    return c;
  }

  function kDia(d) { return 'morgue_' + d; }
  function lerRegisto(d) { try { var r = JSON.parse(store.getItem(kDia(d)) || 'null'); return r && r.snapshot ? r : null; } catch (e) { return null; } }
  function gravarLocal(d, rec) { store.setItem(kDia(d), JSON.stringify(rec)); }
  function datasGuardadas() { return store.keys().filter(function (k) { return /^morgue_\d{4}-\d{2}-\d{2}$/.test(k); }).map(function (k) { return k.slice(7); }).filter(function (d) { return !!lerRegisto(d); }).sort(); }
  function juntar(local, remoto) {
    if (!local) return remoto; if (!remoto || !remoto.snapshot) return local;
    var J = window.zeloJuntarCampos; if (!J || !J.juntar) return (Number(remoto.savedAt) || 0) > (Number(local.savedAt) || 0) ? remoto : local;
    var r = J.juntar(local, remoto), d = (local.snapshot && local.snapshot.data) || remoto.snapshot.data;
    r.snapshot = normalizar(r.snapshot, d); return r;
  }
  var cur = null, base = null, baseTs = {}, dataAtual = null, sujo = false, tAuto = null, ultimoEnvio = {}, cancelarEscuta = null, editar = null;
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
    dataAtual = d; editar = null; try { sessionStorage.setItem('morgue_dia', d); } catch (e) {}
    var rec = lerRegisto(d);
    if (rec) { cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d); baseTs = tsDoRegisto(rec); }
    else {
      cur = vazio(d); base = clone(cur); baseTs = {};
      var ant = datasGuardadas().filter(function (x) { return x < d; }).pop();
      if (ant) { var a = lerRegisto(ant).snapshot; if (a.resp) cur.resp = a.resp; }   // responsável do último dia (editável)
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
  function cartao(n, titulo, corpo, nota) { return '<section class="fs-sec"><header class="fs-sh"><i>' + n + '</i><h3>' + esc(titulo) + '</h3>' + (nota ? '<small>' + nota + '</small>' : '') + '</header><div class="fs-corpo">' + corpo + '</div></section>'; }
  var sel = { serv: '', tipo: 'cert', sexo: '', un: 'a' };
  function seg(nome, opcoes, valor) { return '<div class="mg-seg" role="group" data-seg="' + nome + '">' + opcoes.map(function (o) { return '<button type="button" data-v="' + o[0] + '" class="' + (o[0] === valor ? 'on' : '') + '" aria-pressed="' + (o[0] === valor) + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
  function badge(t) { return '<span class="mg-b ' + t + '">' + TIPO[t] + '</span>'; }
  function desenharRegisto() {
    var r = cur, l = lista(r), h = '';
    h += '<div class="mg-topo"><label class="fs-resp"><span>Responsável da área *</span><input type="text" data-top="resp" list="mg-resp-dl" value="' + esc(r.resp || '') + '" placeholder="Nome do responsável da área — escreva ou escolha" autocomplete="off"><datalist id="mg-resp-dl">' + nomesResp().map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('') + '</datalist></label></div>';
    var e = editar && r.obitos[editar] ? r.obitos[editar] : null, v = e ? { serv: e.serv, tipo: e.tipo, sexo: e.sexo, un: e.un || 'a', idade: e.idade } : { serv: sel.serv, tipo: sel.tipo, sexo: sel.sexo, un: sel.un, idade: '' };
    var form = '<div class="mg-form' + (e ? ' ed' : '') + '">' +
      '<label class="mg-f"><span>Serviço</span><select id="mg-serv"><option value="">Escolha o serviço…</option>' + SERV.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === v.serv ? ' selected' : '') + '>' + esc(s[1]) + '</option>'; }).join('') + '</select></label>' +
      '<div class="mg-f"><span>Certificação ou verificação</span>' + seg('tipo', [['cert', 'Certificação'], ['verif', 'Verificação']], v.tipo) + '</div>' +
      '<div class="mg-f"><span>Género</span>' + seg('sexo', [['m', 'Masculino'], ['f', 'Feminino']], v.sexo) + '</div>' +
      '<div class="mg-f"><span>Idade</span><div class="mg-idade"><input type="number" min="0" max="130" inputmode="numeric" id="mg-idade" placeholder="—" value="' + (v.idade == null ? '' : esc(v.idade)) + '"><select id="mg-un" aria-label="Unidade da idade">' + Object.keys(UN).map(function (u) { return '<option value="' + u + '"' + (u === v.un ? ' selected' : '') + '>' + UN[u] + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="mg-f mg-acoes">' + (e ? '<button type="button" class="fs-btn" data-acao="guardarEd">' + svg(IC_OK) + 'Guardar alteração</button><button type="button" class="fs-btn sec" data-acao="cancelarEd">Cancelar</button>' : '<button type="button" class="fs-btn" data-acao="add">+ Adicionar</button>') + '</div></div>' +
      '<p class="fs-nota">' + (e ? 'A corrigir o óbito n.º ' + (l.map(function (x) { return x.id; }).indexOf(editar) + 1) + '. Altere os campos e carregue em «Guardar alteração».' : 'Escolha o serviço, certificação ou verificação, o género e a idade e carregue em «+ Adicionar» (ou Enter na idade). Repita para cada óbito do dia.') + '</p>';
    h += cartao(1, e ? 'Corrigir óbito' : 'Registar óbito', form, 'um de cada vez');
    var tab = l.length ? '<div class="fs-wrap"><table class="fs-t mg-lista"><thead><tr><th>N.º</th><th>Serviço</th><th>Tipo</th><th>Género</th><th>Idade</th><th></th></tr></thead><tbody>' +
      l.map(function (o, i) { return '<tr' + (o.id === editar ? ' class="ed"' : '') + '><td>' + (i + 1) + '</td><td><b>' + esc(SERV_NOME[o.serv] || o.serv) + '</b></td><td>' + badge(o.tipo) + '</td><td class="' + o.sexo + '">' + SEXO[o.sexo] + '</td><td>' + esc(idadeTxt(o)) + '</td><td class="ac"><button type="button" class="fs-btn sm sec" data-ed="' + o.id + '">Editar</button><button type="button" class="fs-btn sm sec mg-ret" data-ret="' + o.id + '">Retirar</button></td></tr>'; }).join('') +
      '</tbody></table></div>' : '<p class="fs-vazio">Ainda sem óbitos neste dia. Se não houve óbitos, carregue em «Guardar o dia» para o dia ficar registado com zero.</p>';
    var rt = retirados(r);
    if (rt.length) tab += '<p class="fs-nota mg-rets">' + rt.length + ' óbito(s) retirado(s) neste dia (continuam guardados): ' + rt.map(function (k) { var o = r.obitos[k]; return '<button type="button" class="fs-chip" data-repor="' + k + '" title="Repor este óbito">Repor ' + esc(SERV_NOME[o.serv] || o.serv) + ' · ' + (o.sexo === 'm' ? 'M' : 'F') + ' · ' + esc(idadeTxt(o)) + '</button>'; }).join(' ') + '</p>';
    h += cartao(2, 'Óbitos de ' + fmtD(r.data), tab, '<span id="mg-n">' + l.length + '</span> registado(s)');
    h += cartao(3, 'Resumo do dia', '<div class="fs-res mg-res" id="mg-res"></div><div id="mg-porserv"></div>', 'totais automáticos');
    h += cartao(4, 'Observações', '<textarea data-top="obs" rows="3" placeholder="Ocorrências e observações do dia">' + esc(r.obs || '') + '</textarea>');
    $('fs-form').innerHTML = h;
    atualizarTotais();
  }
  // Responsáveis já usados (em todos os dias guardados) + os lembrados neste computador.
  var K_RESP = 'morgue_resp_lembrados';
  function nomesResp() {
    var vistos = {}, out = [];
    function por(n) { n = String(n || '').trim().replace(/\s+/g, ' '); var k = n.toLowerCase(); if (n && !vistos[k]) { vistos[k] = 1; out.push(n); } }
    datasGuardadas().slice().reverse().forEach(function (d) { var rr = lerRegisto(d); if (rr && rr.snapshot) por(rr.snapshot.resp); });
    try { (JSON.parse(localStorage.getItem(K_RESP) || '[]') || []).forEach(por); } catch (e) {}
    return out;
  }
  function lembrarResp(n) {
    n = String(n || '').trim().replace(/\s+/g, ' '); if (!n) return;
    try { var l = JSON.parse(localStorage.getItem(K_RESP) || '[]') || []; l = [n].concat(l.filter(function (x) { return String(x).toLowerCase() !== n.toLowerCase(); })).slice(0, 30); localStorage.setItem(K_RESP, JSON.stringify(l)); } catch (e) {}
  }
  function lerForm() {
    var segV = function (n) { var b = document.querySelector('[data-seg="' + n + '"] button.on'); return b ? b.dataset.v : ''; };
    var id = $('mg-idade'), iv = id ? id.value.trim() : '';
    return { serv: $('mg-serv').value, tipo: segV('tipo'), sexo: segV('sexo'), idade: iv === '' ? null : num(iv), un: $('mg-un').value || 'a', idadeTxt: iv };
  }
  function validar(f) {
    if (!f.serv) { toast('Escolha o serviço.', 'erro'); $('mg-serv').focus(); return false; }
    if (!f.tipo) { toast('Escolha certificação ou verificação.', 'erro'); return false; }
    if (!f.sexo) { toast('Escolha o género.', 'erro'); return false; }
    if (f.idadeTxt === '') { toast('Escreva a idade.', 'erro'); $('mg-idade').focus(); return false; }
    var lim = { a: 130, m: 36, d: 60 }[f.un];
    if (!/^\d+$/.test(f.idadeTxt) || f.idade > lim) { toast('Idade inválida (até ' + lim + ' ' + UN[f.un] + ').', 'erro'); $('mg-idade').focus(); return false; }
    return true;
  }
  function adicionar() {
    var f = lerForm(); if (!validar(f)) return;
    sel = { serv: f.serv, tipo: f.tipo, sexo: '', un: 'a' };
    var id = novoId(); cur.obitos[id] = { serv: f.serv, tipo: f.tipo, sexo: f.sexo, idade: f.idade, un: f.un, ord: Date.now() };
    desenharRegisto(); mudou();
    toast('Óbito adicionado: ' + SERV_NOME[f.serv] + ' · ' + TIPO[f.tipo] + ' · ' + SEXO[f.sexo] + ' · ' + idadeTxt(f), 'ok');
    var s = $('mg-serv'); if (s) s.focus();
  }
  function guardarEdicao() {
    var o = cur.obitos[editar]; if (!o) { editar = null; desenharRegisto(); return; }
    var f = lerForm(); if (!validar(f)) return;
    o.serv = f.serv; o.tipo = f.tipo; o.sexo = f.sexo; o.idade = f.idade; o.un = f.un;
    editar = null; desenharRegisto(); mudou(); toast('Óbito corrigido.', 'ok');
  }
  function atualizarTotais() {
    var l = lista(cur), c = contar(l);
    var res = $('mg-res'); if (res) res.innerHTML = '<div class="a"><b>' + c.total + '</b><small>Total do dia</small></div><div><b>' + c.cert + '</b><small>Certificação</small></div><div><b>' + c.verif + '</b><small>Verificação</small></div><div><b>' + c.m + '</b><small>Masculino</small></div><div><b>' + c.f + '</b><small>Feminino</small></div>';
    var ps = $('mg-porserv'); if (ps) { var sv = SERV.filter(function (s) { return c.serv[s[0]].total; }); ps.innerHTML = sv.length ? '<p class="fs-nota">Por serviço: ' + sv.map(function (s) { return '<b>' + esc(s[1]) + '</b> ' + c.serv[s[0]].total; }).join(' · ') + '</p>' : ''; }
    var kp = $('fs-kp'); if (kp) kp.innerHTML = '<div class="a"><b>' + c.total + '</b><small>Óbitos</small></div><div><b>' + c.cert + '</b><small>Certificação</small></div><div><b>' + c.verif + '</b><small>Verificação</small></div><div><b>' + c.m + '/' + c.f + '</b><small>M / F</small></div>';
  }
  function mudou() { sujo = true; estado('Alterações por guardar…', 'pend'); clearTimeout(tAuto); tAuto = setTimeout(function () { gravar(true); }, 1200); }
  function gravar(silencioso) {
    clearTimeout(tAuto);
    if (!dataAtual || !cur) return;
    if (bloqueado()) { if (!silencioso) toast('Sem permissão para gravar nesta página.', 'erro'); return; }
    if (!silencioso && !String(cur.resp || '').trim()) { toast('Escreva o nome do responsável da área.', 'erro'); var ri = document.querySelector('[data-top="resp"]'); if (ri) ri.focus(); return; }
    var d = dataAtual, rec = porCima(lerRegisto(d), d);
    rec.criadoPor = quem(); gravarLocal(d, rec); lembrarResp(rec.snapshot && rec.snapshot.resp);
    cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d); baseTs = tsDoRegisto(rec); sujo = false;
    var h = new Date(); mostrarAutor(rec); estado('Guardado às ' + pad(h.getHours()) + ':' + pad(h.getMinutes()), 'ok');
    if (!silencioso) toast('Dia ' + fmtD(d) + ' guardado (' + lista(cur).length + ' óbito(s)).', 'ok');
    enviar(d, rec);
  }
  function enviar(d, rec) {
    if (typeof window.zeloQueueWrite !== 'function' || bloqueado()) return;
    ultimoEnvio[d] = rec.savedAt;
    window.zeloQueueWrite(FB + '/' + d, rec).then(function (r) { if (r && r.dados && r.dados.snapshot) aplicarRemoto(d, r.dados, true); if (r && r.queued) estado('Guardado neste computador — será enviado quando houver ligação', 'pend'); }).catch(function () {});
  }
  function fbPronto() { return window.__fbReady && typeof window.__fbGet === 'function'; }
  function esperarFb(ms) { return new Promise(function (res) { var t0 = Date.now(); (function v() { if (fbPronto()) return res(true); if (Date.now() - t0 > (ms || 20000)) return res(false); setTimeout(v, 200); })(); }); }
  function acessoConfirmado() { return new Promise(function (res) { var t0 = Date.now(); (function v() { if (window.__zeloAcessoBloqueado) return res(false); var vis = getComputedStyle(document.documentElement).visibility === 'visible'; if (vis && Date.now() - t0 > 300) return res(true); if (Date.now() - t0 > 30000) return res(!window.__zeloAcessoBloqueado); setTimeout(v, 150); })(); }); }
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
      var ler = lerForcado ? lerForcado() : typeof window.zeloLerHistorico === 'function' ? window.zeloLerHistorico(FB) : window.__fbGet(FB);
      return Promise.resolve(ler).then(function (todos) {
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
  function aposMudanca() { var v = vista(); if (v === 'historico') desenharHistorico(); if (v === 'inicio') desenharInicio(); if (v === 'relatorio') desenharRelatorio(); if (v === 'mapa') desenharMapa(); }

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
  function agregar(per) {
    var dias = datasGuardadas().filter(function (d) { return d >= per.inicio && d <= per.fim; });
    var regs = dias.map(function (d) { return normalizar(lerRegisto(d).snapshot, d); });
    var todos = []; regs.forEach(function (r) { lista(r).forEach(function (o) { o.data = r.data; todos.push(o); }); });
    var fimEf = per.fim < hojeISO() ? per.fim : hojeISO(), emFalta = [];
    for (var d = per.inicio; d <= fimEf; d = addDias(d, 1)) if (dias.indexOf(d) < 0) emFalta.push(d);
    return { periodo: per, dias: dias, nDias: dias.length, regs: regs, obitos: todos, C: contar(todos), emFalta: emFalta };
  }
  // ── Estudo estatístico (por dia com registo) ──
  function estV(v) {
    if (!v.length) return null;
    var soma = v.reduce(function (a, x) { return a + x; }, 0), media = soma / v.length;
    var cont = {}, moda = v[0], mx = 0; v.forEach(function (x) { cont[x] = (cont[x] || 0) + 1; if (cont[x] > mx || (cont[x] === mx && x > moda)) { mx = cont[x]; moda = x; } });
    var dp = Math.sqrt(v.reduce(function (a, x) { return a + (x - media) * (x - media); }, 0) / v.length);
    return { soma: soma, media: media, min: Math.min.apply(null, v), max: Math.max.apply(null, v), moda: moda, dp: dp };
  }
  function calcEstudo(R, R0) {
    var L = [{ grupo: 'Óbitos' }, { lbl: 'Óbitos (total)', fn: function (c) { return c.total; }, forte: true }, { lbl: 'Certificação', fn: function (c) { return c.cert; } }, { lbl: 'Verificação', fn: function (c) { return c.verif; } },
      { lbl: 'Masculino', fn: function (c) { return c.m; } }, { lbl: 'Feminino', fn: function (c) { return c.f; } }, { grupo: 'Por serviço' }]
      .concat(SERV.map(function (s) { return { lbl: s[1], fn: function (c) { return (c.serv[s[0]] || {}).total || 0; } }; }))
      .concat([{ grupo: 'Por faixa etária' }]).concat(FX.map(function (f, i) { return { lbl: f === '< 1 ano' ? f : f + ' anos', fn: function (c) { return c.fx[i].m + c.fx[i].f; } }; }));
    var C1 = R.regs.map(function (r) { return contar(lista(r)); }), C0 = R0 && R0.regs.length ? R0.regs.map(function (r) { return contar(lista(r)); }) : null;
    return L.map(function (l) { return l.grupo ? l : { lbl: l.lbl, forte: l.forte, e: estV(C1.map(l.fn)), e0: C0 ? estV(C0.map(l.fn)) : null }; });
  }
  function varPct(a, b) { if (b == null || a == null) return '—'; if (!b) return a ? 'novo' : '0%'; var d = (a - b) / b * 100; return (d > 0 ? '+' : d < 0 ? '-' : '') + n1(Math.abs(d)) + '%'; }
  function celulasEstudo(x) { var e = x.e; if (!e) return ['—', '—', '—', '—', '—', '—', '—']; return [n0(e.soma), n1(e.media), n0(e.min), n0(e.max), n0(e.moda), n1(e.dp), varPct(e.media, x.e0 ? x.e0.media : null)]; }
  var CAB_ESTUDO = ['Indicador', 'Total', 'Média/dia', 'Mínimo', 'Máximo', 'Moda', 'Desvio-padrão', 'Vs anterior'];
  function tabelaEstudo(R, R0) {
    return '<section class="fs-sec"><header class="fs-sh"><i>Σ</i><h3>Estudo estatístico</h3><small>por dia com registo</small></header><div class="fs-corpo"><div class="fs-wrap"><table class="fs-t fs-est"><thead><tr>' + CAB_ESTUDO.map(function (c, i) { return '<th' + (i ? ' class="c"' : '') + '>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      calcEstudo(R, R0).map(function (x) {
        if (x.grupo) return '<tr class="g"><td colspan="8">' + esc(x.grupo) + '</td></tr>';
        return '<tr><td>' + (x.forte ? '<b>' + esc(x.lbl) + '</b>' : esc(x.lbl)) + '</td>' + celulasEstudo(x).map(function (c, i) { return '<td class="c">' + (i === 0 ? '<b>' + c + '</b>' : c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div><p class="fs-nota">Estatísticas por dia com registo (' + R.nDias + ' dia(s)). «Vs anterior»: média por dia face ao período anterior' + (R0 && R0.nDias ? ' (' + R0.nDias + ' dia(s))' : ' (sem registos)') + '.</p></div></section>';
  }
  function varTxt(a, b) {
    if (b == null || a == null) return '<em class="fs-var">—</em>';
    var dlt = b ? (a - b) / b * 100 : (a ? null : 0); if (dlt == null) return '<em class="fs-var">novo</em>';
    var cls = Math.abs(dlt) < 0.05 ? '' : dlt > 0 ? 'mau' : 'bom';
    return '<em class="fs-var ' + cls + '">' + (dlt > 0 ? '+' : dlt < 0 ? '−' : '') + n1(Math.abs(dlt)) + '%</em>';
  }
  function pbi(cfg, h) { return window.ZeloPBI ? window.ZeloPBI.marca(cfg, h) : ''; }
  function graficos(R, alto) {
    var C = R.C, h = '<div class="fs-gl">';
    var lab = R.regs.map(function (r) { return r.data.slice(8) + '/' + r.data.slice(5, 7); });
    if (R.nDias > 1) h += '<section class="fs-sec fs-g"><h3>Óbitos por dia <small>certificação e verificação</small></h3>' + pbi({ type: 'bar', data: { labels: lab, datasets: [{ label: 'Certificação', data: R.regs.map(function (r) { return contar(lista(r)).cert; }), backgroundColor: '#118DFF', stack: 's', zeloManterCores: true }, { label: 'Verificação', data: R.regs.map(function (r) { return contar(lista(r)).verif; }), backgroundColor: '#12239E', stack: 's', zeloManterCores: true }] }, options: { scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } }, plugins: { legend: { display: true } } } }, alto || 260) + '</section>';
    var sv = SERV.map(function (s) { return [s[1], C.serv[s[0]].total]; }).sort(function (a, b) { return b[1] - a[1]; });
    h += '<section class="fs-sec fs-g"><h3>Óbitos por serviço <small>' + n0(C.total) + ' óbitos</small></h3>' + pbi({ type: 'bar', data: { labels: sv.map(function (x) { return x[0]; }), datasets: [{ label: 'Óbitos', data: sv.map(function (x) { return x[1]; }) }] }, options: { indexAxis: 'y', scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } } }, 300) + '</section>';
    h += '<section class="fs-sec fs-g"><h3>Certificação e verificação <small>' + pct(C.verif, C.total) + ' verificações</small></h3>' + pbi({ type: 'doughnut', data: { labels: ['Certificação', 'Verificação'], datasets: [{ data: [C.cert, C.verif], backgroundColor: ['#118DFF', '#12239E'], zeloManterCores: true }] }, options: { cutout: '58%', plugins: { legend: { display: true, position: 'right' } } } }, 260) + '</section>';
    h += '<section class="fs-sec fs-g"><h3>Óbitos por faixa etária e género <small>M ' + C.m + ' · F ' + C.f + '</small></h3>' + pbi({ type: 'bar', data: { labels: FX.map(function (f) { return f === '< 1 ano' ? f : f + ' anos'; }), datasets: [{ label: 'Masculino', data: C.fx.map(function (x) { return x.m; }), backgroundColor: '#118DFF', zeloManterCores: true }, { label: 'Feminino', data: C.fx.map(function (x) { return x.f; }), backgroundColor: '#E66C37', zeloManterCores: true }] }, options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }, plugins: { legend: { display: true } } } }, 260) + '</section>';
    return h + '</div>';
  }
  function kpis(R, R0) {
    var C = R.C, nd = R.nDias || 1, md = function (v, n) { return n ? v / n : null; };
    var top = SERV.slice().sort(function (a, b) { return C.serv[b[0]].total - C.serv[a[0]].total; })[0];
    return '<div class="fs-kpis">' +
      '<div class="a"><span>Óbitos</span><b>' + n0(C.total) + '</b><small>' + n1(C.total / nd) + ' por dia</small>' + varTxt(md(C.total, nd), R0 && R0.nDias ? md(R0.C.total, R0.nDias) : null) + '</div>' +
      '<div><span>Certificação</span><b>' + n0(C.cert) + '</b><small>' + pct(C.cert, C.total) + ' do total</small></div>' +
      '<div><span>Verificação</span><b>' + n0(C.verif) + '</b><small>' + pct(C.verif, C.total) + ' do total</small></div>' +
      '<div><span>Masculino / Feminino</span><b>' + n0(C.m) + ' / ' + n0(C.f) + '</b><small>' + pct(C.m, C.total) + ' masculino</small></div>' +
      '<div><span>Idade média</span><b>' + (C.nAnos ? n1(C.somaAnos / C.nAnos) : '—') + '</b><small>' + (C.nAnos ? 'anos' : 'sem idades') + '</small></div>' +
      '<div><span>Serviço com mais óbitos</span><b class="txt">' + (top && C.serv[top[0]].total ? esc(top[1]) : '—') + '</b><small>' + (top && C.serv[top[0]].total ? n0(C.serv[top[0]].total) + ' (' + pct(C.serv[top[0]].total, C.total) + ')' : '') + '</small></div></div>';
  }
  function tabelaServ(R) {
    var C = R.C;
    return '<div class="fs-wrap"><table class="fs-t"><thead><tr><th>Serviço</th><th>Óbitos</th><th>%</th><th>Certificação</th><th>Verificação</th><th>Masculino</th><th>Feminino</th></tr></thead><tbody>' +
      SERV.map(function (s) { var x = C.serv[s[0]]; return '<tr><td><b>' + esc(s[1]) + '</b></td><td><b>' + x.total + '</b></td><td>' + pct(x.total, C.total) + '</td><td>' + x.cert + '</td><td>' + x.verif + '</td><td class="m">' + x.m + '</td><td class="f">' + x.f + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>Total</td><td>' + C.total + '</td><td>' + (C.total ? '100%' : '—') + '</td><td>' + C.cert + '</td><td>' + C.verif + '</td><td>' + C.m + '</td><td>' + C.f + '</td></tr></tfoot></table></div>';
  }
  function tabelaFx(R) {
    var C = R.C, tot = C.total - C.semIdade;
    return '<div class="fs-wrap"><table class="fs-t"><thead><tr><th>Faixa etária</th><th>Masculino</th><th>Feminino</th><th>Total</th><th>%</th></tr></thead><tbody>' +
      FX.map(function (f, i) { var x = C.fx[i]; return '<tr><td><b>' + (f === '< 1 ano' ? f : f + ' anos') + '</b></td><td class="m">' + x.m + '</td><td class="f">' + x.f + '</td><td><b>' + (x.m + x.f) + '</b></td><td>' + pct(x.m + x.f, tot) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>Total</td><td>' + C.fx.reduce(function (a, x) { return a + x.m; }, 0) + '</td><td>' + C.fx.reduce(function (a, x) { return a + x.f; }, 0) + '</td><td>' + tot + '</td><td>' + (tot ? '100%' : '—') + '</td></tr></tfoot></table></div>' +
      (C.semIdade ? '<p class="fs-nota">' + C.semIdade + ' óbito(s) sem idade registada.</p>' : '');
  }

  // ── Início (painel) ──
  var PAINEL = [['7d', '7 dias'], ['30d', '30 dias'], ['mes', 'Este mês'], ['trimestre', 'Trimestre'], ['ano', 'Este ano']], painelPer = 'mes';
  try { painelPer = sessionStorage.getItem('morgue_painel') || 'mes'; } catch (e) {}
  function desenharInicio() {
    var el = $('fs-inicio'); if (!el) return;
    var hoje = hojeISO(), per = periodo(painelPer, hoje), R = agregar(per), R0 = agregar(painelPer === '7d' || painelPer === '30d' ? periodo(painelPer, addDias(per.inicio, -1)) : anteriorDe(per));
    var h = '<div class="fs-hero"><div><b>Morgue — Registo diário de óbitos</b><span>' + esc(per.label.replace(/^[^—]+— /, '')) + ' · ' + R.nDias + ' dia(s) com registo' + (R0.nDias ? ' · comparado com o período anterior' : '') + '</span>' +
      '<button type="button" class="fs-btn claro" data-ir="registo">' + (lerRegisto(hoje) ? 'Abrir o registo de hoje' : 'Preencher o registo de hoje') + '</button></div>' +
      '<div class="fs-pers" role="tablist">' + PAINEL.map(function (p) { return '<button type="button" data-painel="' + p[0] + '" class="' + (p[0] === painelPer ? 'on' : '') + '" aria-selected="' + (p[0] === painelPer) + '">' + p[1] + '</button>'; }).join('') + '</div></div>';
    if (!R.nDias) { el.innerHTML = h + '<p class="fs-vazio">Sem registos neste período. Escolha outro separador ou preencha o registo diário.</p>'; return; }
    el.innerHTML = h + kpis(R, R0) + graficos(R, 240) + '<h2 class="fs-sub">Por serviço</h2><section class="fs-sec"><div class="fs-corpo">' + tabelaServ(R) + '</div></section>';
    if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(el); } catch (e) {}
  }

  // ── Mapa mensal (como o formulário em papel) ──
  var mapaMes = null;
  try { mapaMes = sessionStorage.getItem('morgue_mapa'); } catch (e) {}
  function mapaDados(ym) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7), nd = new Date(y, m, 0).getDate(), linhas = [], T = { serv: {}, total: 0, verif: 0, m: 0, f: 0 };
    SERV.forEach(function (s) { T.serv[s[0]] = 0; });
    for (var i = 1; i <= nd; i++) {
      var d = ym + '-' + pad(i), rec = lerRegisto(d), l = rec ? lista(normalizar(rec.snapshot, d)) : null, c = l ? contar(l) : null;
      if (c) { SERV.forEach(function (s) { T.serv[s[0]] += c.serv[s[0]].total; }); T.total += c.total; T.verif += c.verif; T.m += c.m; T.f += c.f; }
      linhas.push({ d: d, dia: i, c: c, futuro: d > hojeISO() });
    }
    return { ym: ym, label: MESES[m - 1] + ' de ' + y, linhas: linhas, T: T };
  }
  function desenharMapa() {
    garantirCompleto();
    var el = $('mg-mapa'); if (!el) return;
    var ym = mapaMes || hojeISO().slice(0, 7), M = mapaDados(ym), cel = function (c, v) { return c ? (v ? '<b>' + v + '</b>' : '<span class="z">0</span>') : ''; };
    var reg = M.linhas.filter(function (x) { return x.c; }).length;
    var h = '<div class="fs-filtros mg-mesbar"><button type="button" class="fs-btn sec" data-mes="-1">‹ Mês anterior</button><input type="month" id="mg-mes" value="' + ym + '" max="' + hojeISO().slice(0, 7) + '" aria-label="Mês"><button type="button" class="fs-btn sec" data-mes="1"' + (ym >= hojeISO().slice(0, 7) ? ' disabled' : '') + '>Mês seguinte ›</button><span class="mg-mes-l">' + esc(M.label) + ' · ' + reg + ' dia(s) com registo</span><button type="button" class="fs-btn" id="mg-mapa-pdf">' + svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>') + 'PDF do mês</button></div>';
    h += '<section class="fs-sec"><header class="fs-sh"><i>' + svg('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>') + '</i><h3>Mapa mensal de controlo de óbitos</h3><small>' + esc(M.label) + ' · preenchido a partir do registo diário</small></header><div class="fs-corpo"><div class="fs-wrap"><table class="fs-t mg-mapa"><thead><tr><th rowspan="2">Data</th><th colspan="' + SERV.length + '" class="c">Secção</th><th rowspan="2" class="c">Total</th><th rowspan="2" class="c">Verificação</th><th colspan="2" class="c">Género</th></tr><tr>' +
      SERV.map(function (s) { return '<th class="c">' + esc(s[1]) + '</th>'; }).join('') + '<th class="c">Masc.</th><th class="c">Fem.</th></tr></thead><tbody>' +
      M.linhas.map(function (x) { var c = x.c; return '<tr class="' + (c ? '' : x.futuro ? 'fut' : 'sem') + '"><td><button type="button" class="mg-dia" data-abrir="' + x.d + '"' + (x.futuro ? ' disabled' : '') + ' title="' + (c ? 'Abrir o registo do dia' : 'Dia sem registo — clique para preencher') + '">' + pad(x.dia) + '</button></td>' + SERV.map(function (s) { return '<td class="c">' + cel(c, c && c.serv[s[0]].total) + '</td>'; }).join('') + '<td class="c t">' + cel(c, c && c.total) + '</td><td class="c">' + cel(c, c && c.verif) + '</td><td class="c m">' + cel(c, c && c.m) + '</td><td class="c f">' + cel(c, c && c.f) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>TOTAL</td>' + SERV.map(function (s) { return '<td class="c">' + M.T.serv[s[0]] + '</td>'; }).join('') + '<td class="c">' + M.T.total + '</td><td class="c">' + M.T.verif + '</td><td class="c">' + M.T.m + '</td><td class="c">' + M.T.f + '</td></tr></tfoot></table></div>' +
      '<p class="fs-nota">Os números somam-se sozinhos a partir do registo diário. Dias com «0» foram guardados sem óbitos; dias em branco ainda não têm registo (clique no dia para preencher). Total = certificações + verificações.</p></div></section>';
    el.innerHTML = h;
  }
  function pdfMapa() {
    var ym = mapaMes || hojeISO().slice(0, 7), M = mapaDados(ym);
    comPDF(function () {
      var Z = window.ZeloPDF, doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      var y = Z.cabecalho(doc, 'Formulário de Controlo de Óbitos', 'Morgue · Mapa mensal · ' + M.label);
      var h1 = [{ content: 'Data', rowSpan: 2 }, { content: 'SECÇÃO', colSpan: SERV.length, styles: { halign: 'center' } }, { content: 'Total', rowSpan: 2 }, { content: 'Verificação', rowSpan: 2 }, { content: 'GÉNERO', colSpan: 2, styles: { halign: 'center' } }];
      var h2 = SERV.map(function (s) { return s[1]; }).concat(['Masc.', 'Fem.']);
      var v = function (c, n) { return c ? n : ''; };
      var body = M.linhas.map(function (x) { var c = x.c; return [pad(x.dia)].concat(SERV.map(function (s) { return v(c, c && c.serv[s[0]].total); })).concat([v(c, c && c.total), v(c, c && c.verif), v(c, c && c.m), v(c, c && c.f)]); });
      body.push([{ content: 'TOTAL', styles: { fontStyle: 'bold' } }].concat(SERV.map(function (s) { return M.T.serv[s[0]]; })).concat([M.T.total, M.T.verif, M.T.m, M.T.f]).map(function (c) { return typeof c === 'object' ? c : { content: c, styles: { fontStyle: 'bold' } }; }));
      var cs = {}; for (var c = 0; c < SERV.length + 5; c++) cs[c] = { halign: 'center' };
      y = Z.autoTable(doc, { startY: y, head: [h1, h2], body: body, styles: { fontSize: 7.5, cellPadding: 0.9 }, headStyles: { halign: 'center', valign: 'middle', fontSize: 7.5 }, columnStyles: cs });
      Z.rodape(doc, quem().nome ? 'Exportado por: ' + quem().nome : '');
      doc.save('Morgue_Mapa_Obitos_' + ym + '.pdf');
    });
  }

  // ── Histórico ──
  function desenharHistorico() {
    var el = $('fs-hist'); if (!el) return;
    garantirCompleto();
    var hoje = hojeISO(), desde = hoje.slice(0, 8) + '01'; if (addDias(hoje, -6) < desde) desde = addDias(hoje, -6);
    var falta = []; for (var dd = desde; dd <= hoje; dd = addDias(dd, 1)) if (!lerRegisto(dd)) falta.push(dd);
    var ds = datasGuardadas().slice().reverse();
    var h = (falta.length ? '<section class="fs-sec aviso"><header class="fs-sh"><h3>Dias sem registo</h3><small>' + falta.length + ' — clique para preencher</small></header><div class="fs-corpo">' + falta.map(function (d) { return '<button type="button" class="fs-chip" data-abrir="' + d + '">' + fmtD(d) + '</button>'; }).join(' ') + '</div></section>' : '');
    h += '<section class="fs-sec"><header class="fs-sh"><h3>Registos guardados</h3><small>' + ds.length + ' dia(s)</small></header><div class="fs-corpo">' + (ds.length ? '<div class="fs-wrap"><table class="fs-t"><thead><tr><th>Data</th><th>Óbitos</th><th>Certificação</th><th>Verificação</th><th>Masc.</th><th>Fem.</th><th>Responsável da área</th><th></th></tr></thead><tbody>' +
      ds.map(function (d) { var rec = lerRegisto(d), s = normalizar(rec.snapshot, d), c = contar(lista(s)); return '<tr><td><b>' + fmtD(d) + '</b></td><td><b>' + c.total + '</b></td><td>' + c.cert + '</td><td>' + c.verif + '</td><td class="m">' + c.m + '</td><td class="f">' + c.f + '</td><td>' + esc(s.resp || (rec.criadoPor && rec.criadoPor.nome) || '—') + '</td><td class="ac"><button type="button" class="fs-btn sm sec" data-abrir="' + d + '">Abrir</button><button type="button" class="fs-btn sm" data-pdf="' + d + '">PDF</button></td></tr>'; }).join('') +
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
    h += kpis(R, R0) + graficos(R) +
      '<section class="fs-sec"><header class="fs-sh"><i>Σ</i><h3>Óbitos por serviço</h3><small>certificação, verificação e género</small></header><div class="fs-corpo">' + tabelaServ(R) + '</div></section>' +
      '<section class="fs-sec"><header class="fs-sh"><i>Σ</i><h3>Óbitos por faixa etária e género</h3></header><div class="fs-corpo">' + tabelaFx(R) + '</div></section>' +
      tabelaEstudo(R, R0);
    if (R.emFalta.length) h += '<section class="fs-sec aviso"><header class="fs-sh"><h3>Dias sem registo no período</h3><small>' + R.emFalta.length + '</small></header><div class="fs-corpo">' + R.emFalta.slice(0, 60).map(function (d) { return '<button type="button" class="fs-chip" data-abrir="' + d + '">' + fmtD(d) + '</button>'; }).join(' ') + '</div></section>';
    out.innerHTML = h;
    if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(out); } catch (e) {}
  }

  // ── PDF ──
  function comPDF(fn) {
    var ok = function () { return window.jspdf && window.jspdf.jsPDF && typeof window.jspdf.jsPDF.API.autoTable === 'function'; };
    if (ok()) return fn();
    var t = window.ZeloPdfTardio; (t && t.carregar ? t.carregar() : Promise.resolve(false)).then(function (r) { if (r || ok()) fn(); else toast('O gerador de PDF não carregou. Verifique a ligação e tente de novo.', 'erro'); });
  }
  function pdfDia(d) {
    if (d === dataAtual && sujo) gravar(true);
    var rec = lerRegisto(d); if (!rec) { toast('Este dia ainda não tem registo.', 'erro'); return; }
    comPDF(function () {
      var s = normalizar(rec.snapshot, d), l = lista(s), c = contar(l), Z = window.ZeloPDF, doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
      var y = Z.cabecalho(doc, 'Controlo de Óbitos — Registo diário', 'Morgue · Data: ' + fmtD(d) + (s.resp ? ' · Responsável da área: ' + s.resp : ''));
      y = Z.secao(doc, y, '1. Óbitos do dia');
      y = l.length ? Z.autoTable(doc, { startY: y, head: [['N.º', 'Serviço', 'Certificação / Verificação', 'Género', 'Idade']], body: l.map(function (o, i) { return [i + 1, SERV_NOME[o.serv] || o.serv, TIPO[o.tipo], SEXO[o.sexo], idadeTxt(o)]; }), columnStyles: { 0: { halign: 'center', cellWidth: 12 }, 3: { halign: 'center' }, 4: { halign: 'center' } } }) : Z.texto(doc, y, '', 'Sem óbitos neste dia.');
      y = Z.secao(doc, y, '2. Resumo do dia');
      y = Z.autoTable(doc, { startY: y, head: [['Total de óbitos', 'Certificação', 'Verificação', 'Masculino', 'Feminino']], body: [[c.total, c.cert, c.verif, c.m, c.f]], styles: { halign: 'center' } });
      var sv = SERV.filter(function (x) { return c.serv[x[0]].total; });
      if (sv.length) { y = Z.secao(doc, y, '3. Por serviço'); y = Z.autoTable(doc, { startY: y, head: [['Serviço', 'Total', 'Certificação', 'Verificação', 'Masculino', 'Feminino']], body: sv.map(function (x) { var o = c.serv[x[0]]; return [x[1], o.total, o.cert, o.verif, o.m, o.f]; }), columnStyles: { 1: { halign: 'center', fontStyle: 'bold' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' } } }); }
      y = Z.secao(doc, y, (sv.length ? '4' : '3') + '. Observações');
      Z.texto(doc, y, '', s.obs || '—');
      Z.rodape(doc, quem().nome ? 'Exportado por: ' + quem().nome : '');
      doc.save('Morgue_Obitos_' + d + '.pdf');
    });
  }
  function pdfRelatorio() {
    desenharRelatorio(); if (!ultimoR || !ultimoR.R.nDias) { toast('Sem registos neste período.', 'erro'); return; }
    var R = ultimoR.R, C = R.C;
    comPDF(function () {
      var Z = window.ZeloPDF, doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }), nd = R.nDias || 1;
      var y = Z.cabecalho(doc, 'Morgue — Relatório de óbitos', R.periodo.label + ' · ' + R.nDias + ' dia(s) com registo');
      y = Z.secao(doc, y, '1. Resumo do período');
      y = Z.indicadores(doc, y, [['Óbitos', n0(C.total)], ['Por dia', n1(C.total / nd)], ['Certificação', n0(C.cert) + ' (' + pct(C.cert, C.total) + ')'], ['Verificação', n0(C.verif) + ' (' + pct(C.verif, C.total) + ')'], ['Masc. / Fem.', n0(C.m) + ' / ' + n0(C.f)], ['Idade média', C.nAnos ? n1(C.somaAnos / C.nAnos) + ' anos' : '—']]);
      y = Z.secao(doc, y + 2, '2. Óbitos por serviço');
      y = Z.autoTable(doc, { startY: y, head: [['Serviço', 'Óbitos', '%', 'Certificação', 'Verificação', 'Masculino', 'Feminino']], body: SERV.map(function (s) { var x = C.serv[s[0]]; return [s[1], x.total, pct(x.total, C.total), x.cert, x.verif, x.m, x.f]; }).concat([['Total', C.total, C.total ? '100%' : '—', C.cert, C.verif, C.m, C.f]]) });
      y = Z.secao(doc, y, '3. Óbitos por faixa etária e género');
      var tot = C.total - C.semIdade;
      y = Z.autoTable(doc, { startY: y, head: [['Faixa etária', 'Masculino', 'Feminino', 'Total', '%']], body: FX.map(function (f, i) { var x = C.fx[i]; return [f === '< 1 ano' ? f : f + ' anos', x.m, x.f, x.m + x.f, pct(x.m + x.f, tot)]; }).concat([['Total', C.fx.reduce(function (a, x) { return a + x.m; }, 0), C.fx.reduce(function (a, x) { return a + x.f; }, 0), tot, tot ? '100%' : '—']]) });
      if (C.semIdade) y = Z.texto(doc, y, '', C.semIdade + ' óbito(s) sem idade registada.');
      y = Z.secao(doc, y, '4. Estudo estatístico (por dia com registo)');
      y = Z.autoTable(doc, { startY: y, head: [CAB_ESTUDO], body: calcEstudo(R, ultimoR.R0).map(function (x) { return x.grupo ? [{ content: x.grupo, colSpan: 8, styles: { fontStyle: 'bold', fillColor: [234, 241, 250] } }] : [x.lbl].concat(celulasEstudo(x)); }), styles: { fontSize: 8, cellPadding: 1.2 }, columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' }, 6: { halign: 'center' }, 7: { halign: 'center' } }, zeloGrafico: false });
      y = Z.secao(doc, y, '5. Por dia');
      Z.autoTable(doc, { startY: y, head: [['Data', 'Óbitos', 'Certificação', 'Verificação', 'Masculino', 'Feminino', 'Responsável da área']], body: R.regs.map(function (r) { var c = contar(lista(r)); return [fmtD(r.data), c.total, c.cert, c.verif, c.m, c.f, r.resp || '—']; }) });
      Z.rodape(doc, quem().nome ? 'Exportado por: ' + quem().nome : '');
      doc.save('Morgue_Relatorio_' + R.periodo.tipo + '_' + R.periodo.inicio + '_a_' + R.periodo.fim + '.pdf');
    });
  }

  // ── Navegação e eventos ──
  function vista() { var b = document.querySelector('.fs-nav .nav-item.on'); return b && b.dataset.vista; }
  function irPara(v) {
    if (!document.getElementById('vista-' + v)) v = 'inicio';
    document.querySelectorAll('.fs-nav .nav-item').forEach(function (b) { b.classList.toggle('on', b.dataset.vista === v); });
    document.querySelectorAll('.fs-vista').forEach(function (s) { s.hidden = s.id !== 'vista-' + v; });
    if (v === 'inicio') desenharInicio(); if (v === 'historico') desenharHistorico(); if (v === 'relatorio') desenharRelatorio(); if (v === 'mapa') desenharMapa();
    try { sessionStorage.setItem('morgue_vista', v); } catch (e) {}
    window.scrollTo(0, 0);
  }
  function mudarMes(delta) {
    var ym = mapaMes || hojeISO().slice(0, 7), y = +ym.slice(0, 4), m = +ym.slice(5, 7) + delta;
    if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
    var n = y + '-' + pad(m); if (n > hojeISO().slice(0, 7)) return;
    mapaMes = n; try { sessionStorage.setItem('morgue_mapa', n); } catch (e) {} desenharMapa();
  }
  function ligar() {
    var f = $('fs-form');
    f.addEventListener('input', function (e) {
      var el = e.target;
      if (el.dataset.top) { cur[el.dataset.top] = el.value; mudou(); }
    });
    f.addEventListener('change', function (e) { if (e.target.id === 'mg-serv' && !editar) sel.serv = e.target.value; if (e.target.id === 'mg-un' && !editar) sel.un = e.target.value; });
    f.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.id === 'mg-idade') { e.preventDefault(); if (editar) guardarEdicao(); else adicionar(); }
    });
    document.addEventListener('change', function (e) { if (e.target.id === 'mg-mes' && e.target.value) { var v = e.target.value > hojeISO().slice(0, 7) ? hojeISO().slice(0, 7) : e.target.value; mapaMes = v; try { sessionStorage.setItem('morgue_mapa', v); } catch (x) {} desenharMapa(); } });
    document.addEventListener('click', function (e) {
      var nv = e.target.closest('.fs-nav [data-vista]'); if (nv) { irPara(nv.dataset.vista); return; }
      var ir = e.target.closest('[data-ir]'); if (ir) { if (ir.dataset.ir === 'registo') abrirDia(hojeISO()); irPara(ir.dataset.ir); return; }
      var ab = e.target.closest('[data-abrir]'); if (ab) { if (ab.disabled) return; abrirDia(ab.dataset.abrir); irPara('registo'); return; }
      var pd = e.target.closest('[data-pdf]'); if (pd) { pdfDia(pd.dataset.pdf); return; }
      var pn = e.target.closest('[data-painel]'); if (pn) { painelPer = pn.dataset.painel; try { sessionStorage.setItem('morgue_painel', painelPer); } catch (x) {} desenharInicio(); return; }
      var rp = e.target.closest('[data-per]'); if (rp) { $('fs-r-tipo').value = rp.dataset.per; document.querySelectorAll('[data-per]').forEach(function (b) { b.classList.toggle('on', b === rp); }); desenharRelatorio(); return; }
      var ms = e.target.closest('[data-mes]'); if (ms) { mudarMes(+ms.dataset.mes); return; }
      if (e.target.closest('#mg-mapa-pdf')) { pdfMapa(); return; }
      var sg = e.target.closest('#fs-form .mg-seg button'); if (sg) { var g = sg.parentNode; g.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === sg); b.setAttribute('aria-pressed', b === sg); }); if (!editar) sel[g.dataset.seg] = sg.dataset.v; return; }
      var a = e.target.closest('#fs-form [data-acao]'); if (a) { if (a.dataset.acao === 'add') adicionar(); else if (a.dataset.acao === 'guardarEd') guardarEdicao(); else { editar = null; desenharRegisto(); } return; }
      var ed = e.target.closest('#fs-form [data-ed]'); if (ed) { editar = ed.dataset.ed; desenharRegisto(); var fm = document.querySelector('.mg-form'); if (fm) fm.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      var rt = e.target.closest('#fs-form [data-ret]'); if (rt) { var o = cur.obitos[rt.dataset.ret]; if (o && confirm('Retirar este óbito (' + (SERV_NOME[o.serv] || o.serv) + ', ' + SEXO[o.sexo] + ', ' + idadeTxt(o) + ') do dia ' + fmtD(dataAtual) + '?\nFica guardado e pode ser reposto.')) { o.ret = true; if (editar === rt.dataset.ret) editar = null; desenharRegisto(); mudou(); } return; }
      var rpz = e.target.closest('#fs-form [data-repor]'); if (rpz) { var o2 = cur.obitos[rpz.dataset.repor]; if (o2) { o2.ret = null; desenharRegisto(); mudou(); toast('Óbito reposto.', 'ok'); } return; }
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
    var dia = null; try { dia = sessionStorage.getItem('morgue_dia'); } catch (e) {}
    abrirDia(dia || hojeISO());
    var v = null; try { v = sessionStorage.getItem('morgue_vista'); } catch (e) {}
    irPara(v || 'inicio');
    acessoConfirmado().then(function (ok) { if (ok) puxarTodos(); });
  }
  store.pronto.then(function () { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar(); });
  window.ZeloMorgue = { abrirDia: abrirDia, gravar: gravar, agregar: agregar, periodo: periodo, mapa: mapaDados, pdfDia: pdfDia, pdfMapa: pdfMapa, estado: function () { return { dataAtual: dataAtual, cur: cur, sujo: sujo }; } };
})();
