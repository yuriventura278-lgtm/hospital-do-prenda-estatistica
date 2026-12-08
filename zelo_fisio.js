// ── ZELO — Fisioterapia: Movimento Diário (ficha do Serviço de Estatística) ──
//   1. Doentes atendidos · internos (10 serviços de origem)
//   2. Doentes atendidos · externos (ambulatório, consultas)
//   3. Resumo do dia (totais automáticos + n.º de profissionais)
//   4. Diagnósticos (diagnóstico + CID + género + faixa etária + n.º)
//   5. Observações
// Início (painel por período), Histórico, Relatórios e estudo (diário a anual)
// com gráficos Power BI, tabela de estudo, diagnósticos por género e idade,
// pesquisa de uma doença e PDF (ficha do dia e relatório do período).
// Guarda neste computador (IndexedDB) e sincroniza campo a campo (Firebase):
//   registos/fisioterapia_movimento/<AAAA-MM-DD> = { savedAt, snapshot, camposTs, criadoPor }
// Os registos da página antiga (registos/fisioterapia) não são apagados: ficam
// no «Arquivo de registos antigos».
(function () {
  'use strict';
  var FB = 'registos/fisioterapia_movimento';
  var store = ZeloArmazem.criar('fisio', function (k) { return /^fisio_/.test(k); });
  var INT = [['uci', 'UCI'], ['medicina', 'Medicina'], ['cirurgia', 'Cirurgia'], ['nefrologia', 'Nefrologia'], ['ortopedia', 'Ortopedia'], ['neurocirurgia', 'Neurocirurgia'],
    ['urologia', 'Urologia'], ['neurologia', 'Neurologia'], ['maxilo', 'Maxilo-facial'], ['bu', 'Banco de Urgência (B.U.)']];
  var EXT = [['ambulatorio', 'Ambulatório'], ['consultas', 'Consultas']];
  var FX = ['0–14', '15–24', '25–44', '45–64', '65+'];
  var GCOL = []; FX.forEach(function (f, i) { GCOL.push('m' + i, 'f' + i); });
  // Catálogo de diagnósticos da Fisioterapia (com CID-10), por área. Pode-se
  // escrever qualquer outro diagnóstico (ou pesquisar no CID-10 completo): os
  // que forem registados passam a aparecer nas sugestões.
  var DIAG_CAT = [
    ['Coluna e tronco', [['Lombalgia', 'M54.5'], ['Lombociatalgia', 'M54.4'], ['Ciática', 'M54.3'], ['Cervicalgia', 'M54.2'], ['Dorsalgia', 'M54.6'], ['Hérnia discal lombar', 'M51.1'], ['Hérnia discal cervical', 'M50.1'],
      ['Espondilartrose', 'M47.9'], ['Espondilolistese', 'M43.1'], ['Escoliose', 'M41.9'], ['Cifose', 'M40.2'], ['Estenose do canal vertebral', 'M48.0'], ['Torcicolo', 'M43.6'], ['Fractura vertebral (reabilitação)', 'T08']]],
    ['Membro superior', [['Síndrome do conflito subacromial', 'M75.4'], ['Tendinite da coifa dos rotadores', 'M75.1'], ['Capsulite adesiva (ombro congelado)', 'M75.0'], ['Bursite do ombro', 'M75.5'], ['Luxação do ombro (reabilitação)', 'S43.0'],
      ['Epicondilite lateral', 'M77.1'], ['Epicondilite medial', 'M77.0'], ['Síndrome do túnel cárpico', 'G56.0'], ['Tenossinovite de De Quervain', 'M65.4'], ['Dedo em gatilho', 'M65.3'], ['Fractura do úmero (reabilitação)', 'S42.3'],
      ['Fractura do rádio (reabilitação)', 'S52.5'], ['Fractura do punho (reabilitação)', 'S62.8'], ['Rigidez articular do cotovelo', 'M24.6']]],
    ['Membro inferior', [['Gonartrose', 'M17.9'], ['Coxartrose', 'M16.9'], ['Condromalácia rotuliana', 'M22.4'], ['Lesão do ligamento cruzado anterior', 'S83.5'], ['Lesão do menisco', 'S83.2'], ['Entorse do joelho', 'S83.6'],
      ['Entorse do tornozelo', 'S93.4'], ['Tendinite de Aquiles', 'M76.6'], ['Fascite plantar', 'M72.2'], ['Bursite trocantérica', 'M70.6'], ['Fractura do fémur (reabilitação)', 'S72.9'], ['Fractura do colo do fémur (reabilitação)', 'S72.0'],
      ['Fractura da tíbia (reabilitação)', 'S82.2'], ['Fractura do tornozelo (reabilitação)', 'S82.8'], ['Prótese total da anca (reabilitação)', 'Z96.6'], ['Prótese total do joelho (reabilitação)', 'Z96.6'], ['Amputação do membro inferior (reabilitação)', 'Z89.6'], ['Pé plano', 'M21.4']]],
    ['Reumatologia e dor', [['Artrite reumatoide', 'M06.9'], ['Osteoartrose generalizada', 'M15.9'], ['Gota', 'M10.9'], ['Espondilite anquilosante', 'M45'], ['Fibromialgia', 'M79.7'], ['Osteoporose', 'M81.9'], ['Tendinite', 'M77.9'],
      ['Mialgia', 'M79.1'], ['Contractura muscular', 'M62.4'], ['Rigidez articular', 'M25.6'], ['Atrofia muscular por desuso', 'M62.5']]],
    ['Neurologia', [['Hemiparesia (sequela de AVC)', 'I69.4'], ['Hemiplegia', 'G81.9'], ['Paraplegia', 'G82.2'], ['Tetraplegia', 'G82.5'], ['Traumatismo crânio-encefálico (reabilitação)', 'S06.9'], ['Lesão medular (reabilitação)', 'T09.3'],
      ['Paralisia facial periférica (paralisia de Bell)', 'G51.0'], ['Doença de Parkinson', 'G20'], ['Esclerose múltipla', 'G35'], ['Polineuropatia', 'G62.9'], ['Neuropatia diabética', 'E14.4'], ['Síndrome de Guillain-Barré', 'G61.0'],
      ['Lesão do plexo braquial', 'G54.0'], ['Lesão de nervo periférico', 'T14.4'], ['Ataxia', 'R27.0'], ['Distúrbio do equilíbrio / vertigem', 'R42'], ['Mielopatia', 'G95.9']]],
    ['Pediatria e desenvolvimento', [['Paralisia cerebral', 'G80.9'], ['Atraso do desenvolvimento psicomotor', 'F88'], ['Pé boto (pé torto congénito)', 'Q66.0'], ['Torcicolo congénito', 'Q68.0'], ['Paralisia braquial obstétrica', 'P14.3'],
      ['Displasia da anca', 'Q65.8'], ['Síndrome de Down (estimulação)', 'Q90.9'], ['Hipotonia', 'P94.2'], ['Espinha bífida', 'Q05.9'], ['Perturbação do espectro do autismo (motricidade)', 'F84.0']]],
    ['Respiratória e cardiovascular', [['Pneumonia (fisioterapia respiratória)', 'J18.9'], ['Doença pulmonar obstrutiva crónica (DPOC)', 'J44.9'], ['Asma', 'J45.9'], ['Bronquiolite', 'J21.9'], ['Bronquiectasias', 'J47'],
      ['Derrame pleural (reabilitação)', 'J90'], ['Tuberculose pulmonar (sequelas)', 'B90.9'], ['COVID-19 (sequelas / reabilitação)', 'U09.9'], ['Pós-operatório torácico / abdominal', 'Z48.8'], ['Insuficiência cardíaca (reabilitação)', 'I50.9'],
      ['Linfedema', 'I89.0'], ['Insuficiência venosa crónica', 'I87.2'], ['Doente crítico / imobilizado (UCI)', 'Z74.0']]],
    ['Outros', [['Queimadura (reabilitação)', 'T30.0'], ['Cicatriz retráctil', 'L90.5'], ['Incontinência urinária', 'R32'], ['Disfunção do pavimento pélvico', 'N81.9'], ['Pós-parto (reabilitação)', 'Z39.2'], ['Disfunção temporomandibular', 'K07.6'],
      ['Fractura da mandíbula (reabilitação)', 'S02.6'], ['Obesidade (exercício terapêutico)', 'E66.9'], ['Idoso com risco de queda', 'R29.6']]]
  ];
  var DIAG_SUG = [], DIAG_CID = {};
  DIAG_CAT.forEach(function (g) { g[1].forEach(function (d) { DIAG_SUG.push(d[0]); DIAG_CID[d[0].toLowerCase()] = d[1]; }); });
  function cidDoCatalogo(nome) { return DIAG_CID[String(nome || '').toLowerCase()] || ''; }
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
  function chaveNome(n) { return String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 80) || 'x'; }
  function nomeDiag(t) { return window.ZeloDiag ? window.ZeloDiag.normalizar(t, DIAG_SUG) : String(t || '').trim(); }
  function toast(m, tipo) { var t = $('fs-toast'); if (!t) return; t.textContent = m; t.className = 'fs-toast on ' + (tipo || ''); clearTimeout(t._t); t._t = setTimeout(function () { t.className = 'fs-toast'; }, 2800); }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  function bloqueado() { return !!window.__zeloAcessoBloqueado || (typeof window.zeloTemAcessoEdicao === 'function' && !window.zeloTemAcessoEdicao()); }

  // ── Dados do dia ──
  function vazio(d) { var r = { data: d, resp: '', int: {}, ext: {}, consG: { m: null, f: null }, altas: { m: null, f: null }, prof: null, obs: '', diag: {} }; INT.forEach(function (x) { r.int[x[0]] = null; }); EXT.forEach(function (x) { r.ext[x[0]] = null; }); return r; }
  function normalizar(snap, d) {
    var r = vazio(d);
    Object.keys(snap || {}).forEach(function (k) { if ((k === 'int' || k === 'ext' || k === 'diag' || k === 'consG' || k === 'altas') && snap[k] && typeof snap[k] === 'object') Object.assign(r[k], snap[k]); else r[k] = snap[k]; });
    r.data = d; return r;
  }
  function somaO(o) { return Object.keys(o || {}).reduce(function (a, k) { return a + num(o[k]); }, 0); }
  function totInt(r) { return INT.reduce(function (a, x) { return a + num(r.int[x[0]]); }, 0); }
  function totExt(r) { return EXT.reduce(function (a, x) { return a + num(r.ext[x[0]]); }, 0); }
  function somaMF(o) { return num(o && o.m) + num(o && o.f); }
  function temMF(o) { return !!o && ((o.m != null && o.m !== '') || (o.f != null && o.f !== '')); }
  function vMF(v) { return v == null || v === '' ? '' : num(v); }
  function somaG(g) { return GCOL.reduce(function (a, c) { return a + num(g && g[c]); }, 0); }
  function listaDiag(r) { return Object.keys(r.diag || {}).map(function (k) { var x = r.diag[k] || {}; return { k: k, nome: x.nome, cid: x.cid || '', g: x.g || {}, n: somaG(x.g) }; }).filter(function (x) { return x.nome && x.n; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); }); }

  function kDia(d) { return 'fisio_' + d; }
  function lerRegisto(d) { try { var r = JSON.parse(store.getItem(kDia(d)) || 'null'); return r && r.snapshot ? r : null; } catch (e) { return null; } }
  function gravarLocal(d, rec) { store.setItem(kDia(d), JSON.stringify(rec)); }
  function datasGuardadas() { return store.keys().filter(function (k) { return /^fisio_\d{4}-\d{2}-\d{2}$/.test(k); }).map(function (k) { return k.slice(6); }).filter(function (d) { return !!lerRegisto(d); }).sort(); }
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
    dataAtual = d; try { sessionStorage.setItem('fisio_dia', d); } catch (e) {}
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
  function inp(path, v, extra) { return '<input type="number" min="0" inputmode="numeric" data-p="' + path + '" value="' + (v == null ? '' : esc(v)) + '" placeholder="—"' + (extra || '') + '>'; }
  function cartao(n, titulo, corpo, nota) { return '<section class="fs-sec"><header class="fs-sh"><i>' + n + '</i><h3>' + esc(titulo) + '</h3>' + (nota ? '<small>' + nota + '</small>' : '') + '</header><div class="fs-corpo">' + corpo + '</div></section>'; }
  function desenharRegisto() {
    var r = cur, h = '';
    h += '<label class="fs-resp"><span>Fisioterapeuta responsável</span><input type="text" data-top="resp" list="fs-resp-dl" value="' + esc(r.resp || '') + '" placeholder="Nome do fisioterapeuta responsável — escreva ou escolha" autocomplete="off"><datalist id="fs-resp-dl">' + nomesResp().map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('') + '</datalist></label>';
    h += cartao(1, 'Doentes atendidos · internos', '<div class="fs-grade">' + INT.map(function (x, i) { return '<label class="fs-c' + (num(r.int[x[0]]) ? ' on' : '') + '"><span><em>' + (i + 1) + '</em>' + esc(x[1]) + '</span>' + inp('int.' + x[0], r.int[x[0]]) + '</label>'; }).join('') + '</div><p class="fs-tot">Total de internos: <output id="fs-t-int">' + n0(totInt(r)) + '</output></p>', 'por serviço de origem');
    h += '<div class="fs-duas">' + cartao(2, 'Doentes atendidos · externos', '<div class="fs-grade g2">' + EXT.map(function (x, i) { return '<label class="fs-c' + (num(r.ext[x[0]]) ? ' on' : '') + '"><span><em>' + (i + 1) + '</em>' + esc(x[1]) + '</span>' + inp('ext.' + x[0], r.ext[x[0]]) + '</label>'; }).join('') + '</div>' + blocoMF('consG', 'Consultas por género', 'quantos masculinos e femininos', r.consG) + '<div id="fs-cg-av"></div>' + blocoMF('altas', 'Altas por género', 'doentes com alta da fisioterapia', r.altas) + '<p class="fs-tot">Total de altas: <output id="fs-t-alt">' + n0(somaMF(r.altas)) + '</output></p><p class="fs-tot">Total de externos: <output id="fs-t-ext">' + n0(totExt(r)) + '</output></p>', 'tipo de atendimento') +
      cartao(3, 'Resumo do dia', '<div class="fs-res"><div class="a"><b id="fs-r-int">' + n0(totInt(r)) + '</b><small>Total de internos</small></div><div class="a"><b id="fs-r-ext">' + n0(totExt(r)) + '</b><small>Total de externos</small></div><div class="a"><b id="fs-r-tot">' + n0(totInt(r) + totExt(r)) + '</b><small>Total geral de doentes atendidos</small></div>' +
        '<label><input type="number" min="0" inputmode="numeric" data-top="prof" value="' + (r.prof == null ? '' : esc(r.prof)) + '" placeholder="—"><small>N.º de profissionais em serviço</small></label></div>', 'totais automáticos') + '</div>';
    h += cartao(4, 'Diagnósticos dos doentes atendidos', tabelaDiag() + '<div id="fs-diag-av"></div>', 'diagnóstico + género + faixa etária + n.º de casos');
    h += cartao(5, 'Observações', '<textarea data-top="obs" rows="3" placeholder="Ocorrências e observações do dia">' + esc(r.obs || '') + '</textarea>');
    $('fs-form').innerHTML = h;
    atualizarTotais();
  }
  function blocoMF(chave, titulo, nota, o) {
    o = o || {};
    return '<div class="fs-mf"><p class="fs-mf-t"><b>' + esc(titulo) + '</b><small>' + esc(nota) + '</small></p><div class="fs-grade g2">' +
      [['m', 'Masculino'], ['f', 'Feminino']].map(function (g) { return '<label class="fs-c' + (num(o[g[0]]) ? ' on' : '') + '"><span><em>' + g[0].toUpperCase() + '</em>' + g[1] + '</span>' + inp(chave + '.' + g[0], o[g[0]]) + '</label>'; }).join('') + '</div></div>';
  }
  // Fisioterapeutas já usados (em todos os dias guardados) + os lembrados neste computador.
  var K_RESP = 'fisio_resp_lembrados';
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
  var selDiag = { sx: 'm', fx: '2' };
  function tabelaDiag() {
    var l = listaDiag(cur);
    var tab = l.length ? '<div class="fs-wrap"><table class="fs-t fs-diag"><thead><tr><th rowspan="2">N.º</th><th rowspan="2">Diagnóstico</th><th rowspan="2">CID</th>' + FX.map(function (f) { return '<th colspan="2">' + f + ' anos</th>'; }).join('') + '<th rowspan="2">Total</th><th rowspan="2"></th></tr><tr>' + FX.map(function () { return '<th>M</th><th>F</th>'; }).join('') + '</tr></thead><tbody>' +
      l.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td class="nm"><b>' + esc(x.nome) + '</b></td><td><input type="text" class="fs-cid" data-cid="' + x.k + '" value="' + esc(x.cid) + '" placeholder="CID"></td>' + GCOL.map(function (c) { return '<td>' + inp('diag.' + x.k + '.g.' + c, x.g[c] == null ? '' : x.g[c]) + '</td>'; }).join('') + '<td class="t"><output id="fs-dt-' + x.k + '">' + x.n + '</output></td><td><button type="button" class="fs-x" data-rem="' + x.k + '" aria-label="Remover" title="Remover">' + svg('<path d="M18 6 6 18M6 6l12 12"/>') + '</button></td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td colspan="3">Total</td>' + GCOL.map(function (c) { return '<td class="t" id="fs-dc-' + c + '">' + l.reduce(function (a, x) { return a + num(x.g[c]); }, 0) + '</td>'; }).join('') + '<td class="t" id="fs-dtot">' + l.reduce(function (a, x) { return a + x.n; }, 0) + '</td><td></td></tr></tfoot></table></div>' : '<p class="fs-vazio">Ainda sem diagnósticos neste dia.</p>';
    // Sugestões: o catálogo da Fisioterapia + todos os diagnósticos já registados (também os escritos à mão).
    var usados = {}; datasGuardadas().forEach(function (d) { var r = lerRegisto(d); Object.keys((r && r.snapshot && r.snapshot.diag) || {}).forEach(function (k) { var x = r.snapshot.diag[k]; if (x && x.nome) usados[x.nome] = x.cid || usados[x.nome] || ''; }); });
    var extra = Object.keys(usados).filter(function (n) { return DIAG_SUG.indexOf(n) < 0; }).sort(function (a2, b2) { return a2.localeCompare(b2, 'pt'); });
    return tab + '<div class="fs-add"><input type="text" id="fs-dn" list="fs-dl" placeholder="Diagnóstico — escreva, escolha ou pesquise no CID-10…" autocomplete="off" data-cid-busca="nome"><datalist id="fs-dl">' +
      DIAG_CAT.map(function (g) { return g[1].map(function (d) { return '<option value="' + esc(d[0]) + '">' + esc(g[0]) + ' · ' + d[1] + '</option>'; }).join(''); }).join('') +
      extra.map(function (n) { return '<option value="' + esc(n) + '">Registado antes' + (usados[n] ? ' · ' + esc(usados[n]) : '') + '</option>'; }).join('') + '</datalist>' +
      '<input type="text" id="fs-dc" placeholder="CID (opcional)" autocomplete="off" data-cid-busca="codigo">' +
      '<select id="fs-dsx" aria-label="Género"><option value="m"' + (selDiag.sx === 'm' ? ' selected' : '') + '>Masculino</option><option value="f"' + (selDiag.sx === 'f' ? ' selected' : '') + '>Feminino</option></select>' +
      '<select id="fs-dfx" aria-label="Faixa etária">' + FX.map(function (f, i) { return '<option value="' + i + '"' + (selDiag.fx === String(i) ? ' selected' : '') + '>' + f + ' anos</option>'; }).join('') + '</select>' +
      '<input type="number" min="1" id="fs-dq" placeholder="N.º de casos" inputmode="numeric"><button type="button" class="fs-btn" data-acao="addDiag">+ Adicionar</button></div>' +
      '<p class="fs-nota">Escolha o diagnóstico, o género, a faixa etária e o n.º de casos e carregue em Enter. O mesmo diagnóstico soma-se na mesma linha; os números também se corrigem na tabela.</p>';
  }
  function adicionarDiag() {
    var ni = $('fs-dn'), nome = nomeDiag((ni.value || '').trim().replace(/\s+/g, ' ')), cid = ($('fs-dc').value || '').trim().toUpperCase(), sx = $('fs-dsx').value, fx = $('fs-dfx').value, q = num($('fs-dq').value);
    if (!nome && cid && window.ZeloCID && window.ZeloCID.porCodigo) { var pc = window.ZeloCID.porCodigo(cid); if (pc) nome = nomeDiag(pc[1]); }
    if (!nome) { toast('Escreva o diagnóstico.', 'erro'); ni.focus(); return; }
    if (!q) { toast('Escreva o n.º de casos.', 'erro'); $('fs-dq').focus(); return; }
    selDiag = { sx: sx, fx: fx };
    if (!cid) cid = cidDoCatalogo(nome) || cidDoCatalogo((ni.value || '').trim());
    var k = chaveNome(nome), novoDiag = !cur.diag[k] && DIAG_SUG.indexOf(nome) < 0, o = cur.diag[k] = cur.diag[k] || { nome: nome, cid: '', g: {} };
    o.g = o.g || {}; if (cid && !o.cid) o.cid = cid;
    o.g[sx + fx] = num(o.g[sx + fx]) + q;
    desenharRegisto(); mudou();
    toast('✓ ' + nome + ': +' + q + ' (' + (sx === 'm' ? 'M' : 'F') + ', ' + FX[+fx] + ' anos)' + (novoDiag ? ' — diagnóstico novo, fica nas sugestões' : ''), 'ok');
    var n2 = $('fs-dn'); if (n2) n2.focus();
  }
  function atualizarTotais() {
    var r = cur, s = function (id, v) { var e = $(id); if (e) e.textContent = n0(v); };
    s('fs-t-int', totInt(r)); s('fs-t-ext', totExt(r)); s('fs-t-alt', somaMF(r.altas));
    var cg = $('fs-cg-av'), nc = num(r.ext.consultas), ng = somaMF(r.consG);
    if (cg) cg.innerHTML = temMF(r.consG) && ng !== nc ? '<div class="fs-aviso">' + svg('<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>') + 'Masculino + Feminino (' + ng + ') ≠ Consultas (' + nc + '). Confirme os números.</div>' : ''; s('fs-r-int', totInt(r)); s('fs-r-ext', totExt(r)); s('fs-r-tot', totInt(r) + totExt(r));
    var l = listaDiag(r); l.forEach(function (x) { s('fs-dt-' + x.k, x.n); }); GCOL.forEach(function (c) { s('fs-dc-' + c, l.reduce(function (a, x) { return a + num(x.g[c]); }, 0)); });
    var td = l.reduce(function (a, x) { return a + x.n; }, 0); s('fs-dtot', td);
    var av = $('fs-diag-av'), tg = totInt(r) + totExt(r);
    if (av) av.innerHTML = td && tg && td !== tg ? '<div class="fs-aviso">' + svg('<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>') + 'Casos nos diagnósticos (' + td + ') ≠ total geral de doentes atendidos (' + tg + '). Confirme se faltam diagnósticos.</div>' : '';
    var kp = $('fs-kp'); if (kp) kp.innerHTML = '<div><b>' + n0(totInt(r)) + '</b><small>Internos</small></div><div><b>' + n0(totExt(r)) + '</b><small>Externos</small></div><div class="a"><b>' + n0(totInt(r) + totExt(r)) + '</b><small>Total</small></div><div><b>' + (r.prof == null || r.prof === '' ? '—' : n0(r.prof)) + '</b><small>Profissionais</small></div>';
  }
  function definir(path, v) { var p = path.split('.'), o = cur; for (var i = 0; i < p.length - 1; i++) { if (o[p[i]] == null || typeof o[p[i]] !== 'object') o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = v; }
  function mudou() { sujo = true; estado('Alterações por guardar…', 'pend'); clearTimeout(tAuto); tAuto = setTimeout(function () { gravar(true); }, 1200); }
  function gravar(silencioso) {
    clearTimeout(tAuto);
    if (!dataAtual || !cur) return;
    if (bloqueado()) { if (!silencioso) toast('Sem permissão para gravar nesta página.', 'erro'); return; }
    var d = dataAtual, rec = porCima(lerRegisto(d), d);
    rec.criadoPor = quem(); gravarLocal(d, rec); lembrarResp(rec.snapshot && rec.snapshot.resp);
    cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d); baseTs = tsDoRegisto(rec); sujo = false;
    var h = new Date(); estado('Guardado às ' + pad(h.getHours()) + ':' + pad(h.getMinutes()), 'ok'); mostrarAutor(rec); estado('Guardado às ' + pad(h.getHours()) + ':' + pad(h.getMinutes()), 'ok');
    if (!silencioso) toast('✓ Movimento de ' + fmtD(d) + ' guardado.', 'ok');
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
  function aposMudanca() { var v = vista(); if (v === 'historico') desenharHistorico(); if (v === 'inicio') desenharInicio(); if (v === 'relatorio') desenharRelatorio(); }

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
    var T = { int: {}, ext: {}, consG: { m: 0, f: 0 }, altas: { m: 0, f: 0 }, diag: {}, prof: 0, profDias: 0 };
    INT.forEach(function (x) { T.int[x[0]] = 0; }); EXT.forEach(function (x) { T.ext[x[0]] = 0; });
    regs.forEach(function (r) {
      INT.forEach(function (x) { T.int[x[0]] += num(r.int[x[0]]); }); EXT.forEach(function (x) { T.ext[x[0]] += num(r.ext[x[0]]); });
      ['m', 'f'].forEach(function (g) { T.consG[g] += num(r.consG && r.consG[g]); T.altas[g] += num(r.altas && r.altas[g]); });
      if (r.prof != null && r.prof !== '') { T.prof += num(r.prof); T.profDias++; }
      listaDiag(r).forEach(function (x) { var nm = nomeDiag(x.nome), k = chaveNome(nm), o = T.diag[k] = T.diag[k] || { nome: nm, cid: '', g: {}, n: 0 }; if (x.cid && !o.cid) o.cid = x.cid; GCOL.forEach(function (c) { o.g[c] = num(o.g[c]) + num(x.g[c]); }); o.n += x.n; });
    });
    var fimEf = per.fim < hojeISO() ? per.fim : hojeISO(), emFalta = [];
    for (var d = per.inicio; d <= fimEf; d = addDias(d, 1)) if (dias.indexOf(d) < 0) emFalta.push(d);
    var tInt = somaO(T.int), tExt = somaO(T.ext);
    return { periodo: per, dias: dias, nDias: dias.length, regs: regs, T: T, tInt: tInt, tExt: tExt, total: tInt + tExt, emFalta: emFalta,
      diag: Object.keys(T.diag).map(function (k) { return T.diag[k]; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); }) };
  }
  function estV(vals) {
    var n = vals.length; if (!n) return null;
    var soma = vals.reduce(function (a, b) { return a + b; }, 0), media = soma / n, o = vals.slice().sort(function (a, b) { return a - b; }), c = {}, mx = 0, moda = o[0];
    vals.forEach(function (v) { c[v] = (c[v] || 0) + 1; if (c[v] > mx || (c[v] === mx && v < moda)) { mx = c[v]; moda = v; } });
    return { soma: soma, media: media, min: o[0], max: o[n - 1], moda: moda, dp: Math.sqrt(vals.reduce(function (a, v) { return a + (v - media) * (v - media); }, 0) / n) };
  }
  function varTxt(a, b, mauSobe) {
    if (b == null || a == null) return '<em class="fs-var">—</em>';
    var dlt = b ? (a - b) / b * 100 : (a ? null : 0); if (dlt == null) return '<em class="fs-var">novo</em>';
    var cls = Math.abs(dlt) < 0.05 ? '' : ((dlt > 0) === !!mauSobe ? 'mau' : 'bom');
    return '<em class="fs-var ' + cls + '">' + (dlt > 0 ? '+' : dlt < 0 ? '−' : '') + n1(Math.abs(dlt)) + '%</em>';
  }
  // Nomes longos em várias linhas, para o gráfico não cortar o texto.
  function linhasRotulo(t) { var p = String(t || '').split(' '), o = [], l = ''; p.forEach(function (w) { if (l && (l + ' ' + w).length > 26) { o.push(l); l = w; } else l = l ? l + ' ' + w : w; }); if (l) o.push(l); return o.length > 1 ? o : String(t || ''); }
  function pbi(cfg, h) { return window.ZeloPBI ? window.ZeloPBI.marca(cfg, h) : ''; }
  function graficos(R, alto) {
    var lab = R.regs.map(function (r) { return r.data.slice(8) + '/' + r.data.slice(5, 7); });
    var oi = INT.map(function (x) { return [x[1], R.T.int[x[0]]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var h = '<div class="fs-gl">';
    if (R.nDias > 1) h += '<section class="fs-sec fs-g"><h3>Doentes atendidos por dia <small>internos e externos</small></h3>' + pbi({ type: 'bar', data: { labels: lab, datasets: [{ label: 'Internos', data: R.regs.map(totInt), backgroundColor: '#118DFF', stack: 's', zeloManterCores: true }, { label: 'Externos', data: R.regs.map(totExt), backgroundColor: '#12239E', stack: 's', zeloManterCores: true }] }, options: { scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } }, plugins: { legend: { display: true } } } }, alto || 260) + '</section>';
    h += '<section class="fs-sec fs-g"><h3>Internos por serviço de origem <small>' + n0(R.tInt) + ' doentes</small></h3>' + pbi({ type: 'bar', data: { labels: oi.map(function (x) { return x[0]; }), datasets: [{ label: 'Doentes', data: oi.map(function (x) { return x[1]; }) }] }, options: { indexAxis: 'y' } }, 300) + '</section>';
    h += '<section class="fs-sec fs-g"><h3>Internos e externos <small>' + n0(R.total) + ' atendidos</small></h3>' + pbi({ type: 'doughnut', data: { labels: ['Internos', 'Externos'].concat(EXT.map(function (x) { return 'Externos · ' + x[1]; })).slice(0, 2), datasets: [{ data: [R.tInt, R.tExt], backgroundColor: ['#118DFF', '#12239E'], zeloManterCores: true }] }, options: { cutout: '58%', plugins: { legend: { display: true, position: 'right' } } } }, 300) + '</section>';
    var dg = R.diag.slice(0, 10);
    if (dg.length) h += '<section class="fs-sec fs-g"><h3>Diagnósticos mais frequentes <small>top ' + dg.length + ' de ' + R.diag.length + '</small></h3>' + pbi({ type: 'bar', data: { labels: dg.map(function (x) { return linhasRotulo(x.nome); }), datasets: [{ label: 'Casos', data: dg.map(function (x) { return x.n; }) }] }, options: { indexAxis: 'y' } }, 300) + '</section>';
    return h + '</div>';
  }
  function kpis(R, R0) {
    var nd = R.nDias || 1, nd0 = R0 && R0.nDias;
    var md = function (v, n) { return n ? v / n : null; };
    var topO = INT.slice().sort(function (a, b) { return R.T.int[b[0]] - R.T.int[a[0]]; })[0];
    return '<div class="fs-kpis">' +
      '<div class="a"><span>Doentes atendidos</span><b>' + n0(R.total) + '</b><small>' + n1(R.total / nd) + ' por dia</small>' + varTxt(md(R.total, nd), nd0 ? md(R0.total, nd0) : null) + '</div>' +
      '<div><span>Internos</span><b>' + n0(R.tInt) + '</b><small>' + pct(R.tInt, R.total) + ' do total</small>' + varTxt(md(R.tInt, nd), nd0 ? md(R0.tInt, nd0) : null) + '</div>' +
      '<div><span>Externos</span><b>' + n0(R.tExt) + '</b><small>' + pct(R.tExt, R.total) + ' do total</small>' + varTxt(md(R.tExt, nd), nd0 ? md(R0.tExt, nd0) : null) + '</div>' +
      '<div><span>Serviço que mais envia</span><b class="txt">' + (topO && R.T.int[topO[0]] ? esc(topO[1]) : '—') + '</b><small>' + (topO && R.T.int[topO[0]] ? n0(R.T.int[topO[0]]) + ' (' + pct(R.T.int[topO[0]], R.tInt) + ' dos internos)' : '') + '</small></div>' +
      '<div><span>Diagnóstico mais frequente</span><b class="txt">' + (R.diag[0] ? esc(R.diag[0].nome) : '—') + '</b><small>' + (R.diag[0] ? n0(R.diag[0].n) + ' casos' : 'sem diagnósticos') + '</small></div>' +
      '<div><span>Profissionais por dia</span><b>' + (R.T.profDias ? n1(R.T.prof / R.T.profDias) : '—') + '</b><small>' + (R.T.profDias ? n1(R.total / Math.max(1, R.T.prof)) + ' doentes por profissional' : '') + '</small></div></div>';
  }
  function tabelaEstudo(R, R0) {
    var L = [['Doentes atendidos (total)', function (r) { return totInt(r) + totExt(r); }]].concat([['Internos', totInt]]).concat(INT.map(function (x) { return ['Internos · ' + x[1], function (r) { return num(r.int[x[0]]); }]; }))
      .concat([['Externos', totExt]]).concat(EXT.map(function (x) { return ['Externos · ' + x[1], function (r) { return num(r.ext[x[0]]); }]; }))
      .concat([['Consultas · Masculino', function (r) { return temMF(r.consG) ? num(r.consG.m) : null; }], ['Consultas · Feminino', function (r) { return temMF(r.consG) ? num(r.consG.f) : null; }], ['Altas', function (r) { return temMF(r.altas) ? somaMF(r.altas) : null; }], ['Altas · Masculino', function (r) { return temMF(r.altas) ? num(r.altas.m) : null; }], ['Altas · Feminino', function (r) { return temMF(r.altas) ? num(r.altas.f) : null; }]]).concat([['Profissionais em serviço', function (r) { return r.prof == null || r.prof === '' ? null : num(r.prof); }, 1]]);
    return '<div class="fs-wrap"><table class="fs-t fs-est"><thead><tr><th>Indicador</th><th>Total</th><th>%</th><th>Média/dia</th><th>Mínimo</th><th>Máximo</th><th>Moda</th><th>Desvio-padrão</th><th>Vs anterior</th></tr></thead><tbody>' +
      L.map(function (l) {
        var v = R.regs.map(l[1]).filter(function (x) { return x != null; }), e = estV(v), v0 = R0 ? R0.regs.map(l[1]).filter(function (x) { return x != null; }) : [], e0 = estV(v0), stock = l[2];
        var grupo = /^(Doentes|Internos$|Externos$|Altas$)/.test(l[0]);
        return '<tr' + (grupo ? ' class="g"' : '') + '><td>' + esc(l[0]) + '</td><td><b>' + (stock ? '—' : n0(e ? e.soma : 0)) + '</b></td><td>' + (stock || l[0] === 'Doentes atendidos (total)' ? '' : pct(e ? e.soma : 0, R.total)) + '</td><td>' + (e ? n1(e.media) : '—') + '</td><td>' + (e ? n0(e.min) : '—') + '</td><td>' + (e ? n0(e.max) : '—') + '</td><td>' + (e ? n0(e.moda) : '—') + '</td><td>' + (e ? n1(e.dp) : '—') + '</td><td>' + (e && e0 ? varTxt(e.media, e0.media) : '—') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="fs-nota">Estatísticas por dia com registo (' + R.nDias + ' dia(s)). Variação: média por dia face ao período anterior' + (R0 && R0.nDias ? ' (' + R0.nDias + ' dia(s))' : ' (sem registos)') + '.</p>';
  }
  function tabelaDiagEstudo(R) {
    if (!R.diag.length) return '<p class="fs-vazio">Sem diagnósticos registados no período.</p>';
    var tot = R.diag.reduce(function (a, x) { return a + x.n; }, 0), sm = function (c) { return R.diag.reduce(function (a, x) { return a + num(x.g[c]); }, 0); };
    var M = R.diag.reduce(function (a, x) { return a + FX.reduce(function (b, f, i) { return b + num(x.g['m' + i]); }, 0); }, 0);
    return '<p class="fs-nota" style="margin-top:0">' + R.diag.length + ' diagnóstico(s) distinto(s) · ' + n0(tot) + ' caso(s) · ' + n0(M) + ' M · ' + n0(tot - M) + ' F — do mais frequente para o menos frequente.</p><div class="fs-wrap"><table class="fs-t fs-diag"><thead><tr><th>N.º</th><th>Diagnóstico</th><th>CID</th><th>Casos</th><th>%</th><th>M</th><th>F</th>' + FX.map(function (f) { return '<th>' + f + ' M</th><th>' + f + ' F</th>'; }).join('') + '</tr></thead><tbody>' +
      R.diag.map(function (x, i) { var m = FX.reduce(function (a, f, j) { return a + num(x.g['m' + j]); }, 0); return '<tr><td>' + (i + 1) + '</td><td class="nm"><b>' + esc(x.nome) + '</b></td><td>' + esc(x.cid || '—') + '</td><td><b>' + n0(x.n) + '</b></td><td>' + pct(x.n, tot) + '</td><td class="m">' + m + '</td><td class="f">' + (x.n - m) + '</td>' + GCOL.map(function (c) { return '<td>' + num(x.g[c]) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody><tfoot><tr><td></td><td>Total</td><td></td><td>' + n0(tot) + '</td><td>100%</td><td>' + n0(M) + '</td><td>' + n0(tot - M) + '</td>' + GCOL.map(function (c) { return '<td>' + sm(c) + '</td>'; }).join('') + '</tr></tfoot></table></div>';
  }
  function itensPesquisa(R) {
    var it = [];
    R.regs.forEach(function (r) { listaDiag(r).forEach(function (x) { GCOL.forEach(function (c) { var v = num(x.g[c]); if (v) it.push({ nome: x.nome, cid: x.cid, n: v, sexo: c.charAt(0) === 'm' ? 'M' : 'F', faixa: FX[+c.slice(1)] + ' anos', data: r.data }); }); }); });
    return it;
  }

  // ── Início (painel) ──
  var PAINEL = [['7d', '7 dias'], ['30d', '30 dias'], ['mes', 'Este mês'], ['trimestre', 'Trimestre'], ['ano', 'Este ano']], painelPer = 'mes';
  try { painelPer = sessionStorage.getItem('fisio_painel') || 'mes'; } catch (e) {}
  function desenharInicio() {
    var el = $('fs-inicio'); if (!el) return;
    var hoje = hojeISO(), per = periodo(painelPer, hoje), R = agregar(per), R0 = agregar(painelPer === '7d' || painelPer === '30d' ? periodo(painelPer, addDias(per.inicio, -1)) : anteriorDe(per));
    var h = '<div class="fs-hero"><div><b>Fisioterapia — Movimento diário</b><span>' + esc(per.label.replace(/^[^—]+— /, '')) + ' · ' + R.nDias + ' dia(s) com registo' + (R0.nDias ? ' · comparado com o período anterior' : '') + '</span>' +
      '<button type="button" class="fs-btn claro" data-ir="registo">' + (lerRegisto(hoje) ? 'Abrir o registo de hoje' : 'Preencher o registo de hoje') + '</button></div>' +
      '<div class="fs-pers" role="tablist">' + PAINEL.map(function (p) { return '<button type="button" data-painel="' + p[0] + '" class="' + (p[0] === painelPer ? 'on' : '') + '" aria-selected="' + (p[0] === painelPer) + '">' + p[1] + '</button>'; }).join('') + '</div></div>';
    if (!R.nDias) { el.innerHTML = h + '<p class="fs-vazio">Sem registos neste período. Escolha outro separador ou preencha o registo diário.</p>'; return; }
    el.innerHTML = h + kpis(R, R0) + graficos(R, 240) + '<h2 class="fs-sub">Estudo do período</h2><section class="fs-sec"><div class="fs-corpo">' + tabelaEstudo(R, R0) + '</div></section>';
    if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(el); } catch (e) {}
  }

  // ── Histórico ──
  function desenharHistorico() {
    var el = $('fs-hist'); if (!el) return;
    var hoje = hojeISO(), desde = hoje.slice(0, 8) + '01'; if (addDias(hoje, -6) < desde) desde = addDias(hoje, -6);
    var falta = []; for (var dd = desde; dd <= hoje; dd = addDias(dd, 1)) if (!lerRegisto(dd)) falta.push(dd);
    var ds = datasGuardadas().slice().reverse();
    var h = (falta.length ? '<section class="fs-sec aviso"><header class="fs-sh"><h3>Dias sem registo</h3><small>' + falta.length + ' — clique para preencher</small></header><div class="fs-corpo">' + falta.map(function (d) { return '<button type="button" class="fs-chip" data-abrir="' + d + '">' + fmtD(d) + '</button>'; }).join(' ') + '</div></section>' : '');
    h += '<section class="fs-sec"><header class="fs-sh"><h3>Registos guardados</h3><small>' + ds.length + ' dia(s)</small></header><div class="fs-corpo">' + (ds.length ? '<div class="fs-wrap"><table class="fs-t"><thead><tr><th>Data</th><th>Internos</th><th>Externos</th><th>Total</th><th>Profissionais</th><th>Diagnósticos</th><th>Responsável</th><th></th></tr></thead><tbody>' +
      ds.map(function (d) { var rec = lerRegisto(d), s = normalizar(rec.snapshot, d), ld = listaDiag(s); return '<tr><td><b>' + fmtD(d) + '</b></td><td>' + n0(totInt(s)) + '</td><td>' + n0(totExt(s)) + '</td><td><b>' + n0(totInt(s) + totExt(s)) + '</b></td><td>' + (s.prof == null || s.prof === '' ? '—' : n0(s.prof)) + '</td><td>' + ld.length + ' (' + ld.reduce(function (a, x) { return a + x.n; }, 0) + ' casos)</td><td>' + esc(s.resp || (rec.criadoPor && rec.criadoPor.nome) || '—') + '</td><td class="ac"><button type="button" class="fs-btn sm sec" data-abrir="' + d + '">Abrir</button><button type="button" class="fs-btn sm" data-pdf="' + d + '">PDF</button></td></tr>'; }).join('') +
      '</tbody></table></div>' : '<p class="fs-vazio">Ainda não há registos nesta página.</p>') + '</div></section>';
    h += '<p class="fs-nota">Os registos da página antiga da Fisioterapia continuam guardados e podem ser consultados no <a href="arquivo_registos_antigos.html">Arquivo de registos antigos</a>.</p>';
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
      '<h2 class="fs-sub">Estudo estatístico</h2><section class="fs-sec"><div class="fs-corpo">' + tabelaEstudo(R, R0) + '</div></section>' +
      '<section class="fs-sec"><header class="fs-sh"><i>' + svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>') + '</i><h3>Pesquisar uma doença no período</h3><small>casos, frequência, género e idade</small></header><div id="fs-diag-pesq"></div></section>' +
      '<section class="fs-sec"><header class="fs-sh"><i>Σ</i><h3>Todos os diagnósticos — por género e faixa etária</h3></header><div class="fs-corpo">' + tabelaDiagEstudo(R) + '</div></section>';
    if (R.emFalta.length) h += '<section class="fs-sec aviso"><header class="fs-sh"><h3>Dias sem registo no período</h3><small>' + R.emFalta.length + '</small></header><div class="fs-corpo">' + R.emFalta.slice(0, 60).map(function (d) { return '<button type="button" class="fs-chip" data-abrir="' + d + '">' + fmtD(d) + '</button>'; }).join(' ') + '</div></section>';
    out.innerHTML = h;
    if (window.ZeloDiagPesquisa) window.ZeloDiagPesquisa.montar($('fs-diag-pesq'), function () { return { itens: itensPesquisa(R), faixas: FX.map(function (f) { return f + ' anos'; }), periodo: per.label.replace(/^[^—]+— /, ''), dias: R.nDias }; });
    if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(out); } catch (e) {}
  }

  // ── PDF ──
  function comPDF(fn) {
    var ok = function () { return window.jspdf && window.jspdf.jsPDF && typeof window.jspdf.jsPDF.API.autoTable === 'function'; };
    if (ok()) return fn();
    var t = window.ZeloPdfTardio; (t && t.carregar ? t.carregar() : Promise.resolve(false)).then(function (r) { if (r || ok()) fn(); else toast('O gerador de PDF não carregou. Verifique a ligação e tente de novo.', 'erro'); });
  }
  // Diagnósticos no PDF: cada faixa etária com colunas M e F separadas, totais por género e quadro-resumo.
  function pdfDiag(doc, Z, y, lista, rel) {
    var tot = lista.reduce(function (a, x) { return a + x.n; }, 0);
    var mS = function (x) { return FX.reduce(function (a, f, i) { return a + num(x.g['m' + i]); }, 0); };
    var cel = function (v) { return v ? v : '–'; };
    var h1 = (rel ? [{ content: 'N.º', rowSpan: 2 }] : []).concat([{ content: 'Diagnóstico', rowSpan: 2 }, { content: 'CID', rowSpan: 2 }])
      .concat(FX.map(function (f) { return { content: f + ' anos', colSpan: 2, styles: { halign: 'center' } }; }))
      .concat([{ content: 'Total', colSpan: rel ? 4 : 3, styles: { halign: 'center' } }]);
    var h2 = []; FX.forEach(function () { h2.push('M', 'F'); }); h2.push('M', 'F', 'Total'); if (rel) h2.push('%');
    var body = lista.map(function (x, i) { var m = mS(x); return (rel ? [i + 1] : []).concat([x.nome, x.cid || '—']).concat(GCOL.map(function (c) { return cel(num(x.g[c])); })).concat([m, x.n - m, x.n]).concat(rel ? [pct(x.n, tot)] : []); });
    var M = lista.reduce(function (a, x) { return a + mS(x); }, 0);
    var n0c = rel ? 3 : 2;
    body.push([{ content: 'TOTAL', colSpan: n0c }].concat(GCOL.map(function (c) { return lista.reduce(function (a, x) { return a + num(x.g[c]); }, 0); })).concat([M, tot - M, tot]).concat(rel ? ['100%'] : []));
    var cs = {}, fs = rel ? 8.5 : 8.5;
    for (var c = n0c; c < n0c + GCOL.length + 3 + (rel ? 1 : 0); c++) cs[c] = { halign: 'center', cellWidth: rel ? 11 : 9.5 };
    for (var c2 = n0c + GCOL.length; c2 < n0c + GCOL.length + 3; c2++) cs[c2] = { halign: 'center', cellWidth: rel ? 12 : 10.5, fontStyle: 'bold' };
    if (rel) cs[0] = { halign: 'center', cellWidth: 9 };
    cs[n0c - 1] = { halign: 'center', cellWidth: rel ? 16 : 14 };
    y = Z.autoTable(doc, { startY: y, head: [h1, h2], body: body, tamanhoExato: true, styles: { fontSize: fs, cellPadding: 1.6 }, headStyles: { halign: 'center', valign: 'middle' }, columnStyles: cs,
      didParseCell: function (dt) { if (dt.section === 'body' && dt.cell.raw === '–') dt.cell.styles.textColor = [160, 160, 160]; } });
    // Quadro-resumo por faixa etária e género.
    var fxM = FX.map(function (f, i) { return lista.reduce(function (a, x) { return a + num(x.g['m' + i]); }, 0); }), fxF = FX.map(function (f, i) { return lista.reduce(function (a, x) { return a + num(x.g['f' + i]); }, 0); });
    var b2 = FX.map(function (f, i) { var t = fxM[i] + fxF[i]; return [f + ' anos', fxM[i], pct(fxM[i], t), fxF[i], pct(fxF[i], t), t, pct(t, tot)]; });
    b2.push(['TOTAL', M, pct(M, tot), tot - M, pct(tot - M, tot), tot, '100%']);
    y = Z.secao(doc, y, (rel ? '5.1' : '4.1') + ' Casos por faixa etária e género');
    return Z.autoTable(doc, { startY: y, head: [['Faixa etária', 'Masculino', '% M', 'Feminino', '% F', 'Total', '% do total']], body: b2, tamanhoExato: true, styles: { fontSize: rel ? 9.5 : 9, cellPadding: 1.6 }, columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center', fontStyle: 'bold' }, 6: { halign: 'center' } } });
  }
  function pdfDia(d) {
    if (d === dataAtual && sujo) gravar(true);
    var rec = lerRegisto(d); if (!rec) { toast('Este dia ainda não tem registo.', 'erro'); return; }
    comPDF(function () {
      var s = normalizar(rec.snapshot, d), Z = window.ZeloPDF, doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
      var y = Z.cabecalho(doc, 'Movimento Diário da Fisioterapia', 'Serviço de Fisioterapia · Data: ' + fmtD(d) + (s.resp ? ' · Fisioterapeuta responsável: ' + s.resp : ''));
      y = Z.secao(doc, y, '1. Doentes atendidos · internos');
      y = Z.autoTable(doc, { startY: y, head: [['N.º', 'Serviço de origem', 'N.º de doentes']], body: INT.map(function (x, i) { return [i + 1, x[1], s.int[x[0]] == null || s.int[x[0]] === '' ? '' : num(s.int[x[0]])]; }).concat([['', 'Total de internos', totInt(s)]]), columnStyles: { 0: { halign: 'center', cellWidth: 12 }, 2: { halign: 'center' } } });
      y = Z.secao(doc, y, '2. Doentes atendidos · externos');
      y = Z.autoTable(doc, { startY: y, head: [['N.º', 'Tipo de atendimento', 'N.º de doentes']], body: EXT.map(function (x, i) { return [i + 1, x[1], s.ext[x[0]] == null || s.ext[x[0]] === '' ? '' : num(s.ext[x[0]])]; }).concat([['', 'Total de externos', totExt(s)]]), columnStyles: { 0: { halign: 'center', cellWidth: 12 }, 2: { halign: 'center' } } });
      y = Z.autoTable(doc, { startY: y, head: [['Indicador', 'Masculino', 'Feminino', 'Total']], body: [['Consultas', vMF(s.consG.m), vMF(s.consG.f), temMF(s.consG) ? somaMF(s.consG) : ''], ['Altas', vMF(s.altas.m), vMF(s.altas.f), temMF(s.altas) ? somaMF(s.altas) : '']], columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center', fontStyle: 'bold' } } });
      y = Z.secao(doc, y, '3. Resumo do dia');
      y = Z.autoTable(doc, { startY: y, head: [['Total de internos', 'Total de externos', 'Total geral de doentes atendidos', 'N.º de profissionais em serviço']], body: [[totInt(s), totExt(s), totInt(s) + totExt(s), s.prof == null || s.prof === '' ? '—' : num(s.prof)]], styles: { halign: 'center' } });
      var ld = listaDiag(s);
      y = Z.secao(doc, y, '4. Diagnósticos');
      y = ld.length ? pdfDiag(doc, Z, y, ld, false) : Z.texto(doc, y, '', 'Sem diagnósticos registados.');
      y = Z.secao(doc, y, '5. Observações');
      Z.texto(doc, y, '', s.obs || '—');
      Z.rodape(doc, quem().nome ? 'Exportado por: ' + quem().nome : '');
      doc.save('Fisioterapia_Movimento_' + d + '.pdf');
    });
  }
  function pdfRelatorio() {
    desenharRelatorio(); if (!ultimoR || !ultimoR.R.nDias) { toast('Sem registos neste período.', 'erro'); return; }
    var R = ultimoR.R, R0 = ultimoR.R0;
    comPDF(function () {
      var Z = window.ZeloPDF, doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }), nd = R.nDias || 1;
      var y = Z.cabecalho(doc, 'Fisioterapia — Relatório e estudo', R.periodo.label + ' · ' + R.nDias + ' dia(s) com registo');
      y = Z.secao(doc, y, '1. Resumo do período');
      y = Z.indicadores(doc, y, [['Doentes atendidos', n0(R.total)], ['Por dia', n1(R.total / nd)], ['Internos', n0(R.tInt) + ' (' + pct(R.tInt, R.total) + ')'], ['Externos', n0(R.tExt) + ' (' + pct(R.tExt, R.total) + ')'], ['Profissionais/dia', R.T.profDias ? n1(R.T.prof / R.T.profDias) : '—']]);
      y = Z.secao(doc, y + 2, '2. Internos por serviço de origem');
      y = Z.autoTable(doc, { startY: y, head: [['Serviço de origem', 'Doentes', '% dos internos', 'Média/dia']], body: INT.map(function (x) { return [x[1], R.T.int[x[0]], pct(R.T.int[x[0]], R.tInt), n1(R.T.int[x[0]] / nd)]; }).sort(function (a, b) { return b[1] - a[1]; }).concat([['Total de internos', R.tInt, '100%', n1(R.tInt / nd)]]) });
      y = Z.secao(doc, y, '3. Externos');
      y = Z.autoTable(doc, { startY: y, head: [['Tipo de atendimento', 'Doentes', '% dos externos', 'Média/dia']], body: EXT.map(function (x) { return [x[1], R.T.ext[x[0]], pct(R.T.ext[x[0]], R.tExt), n1(R.T.ext[x[0]] / nd)]; }).concat([['Total de externos', R.tExt, '100%', n1(R.tExt / nd)]]) });
      var cG = R.T.consG, aG = R.T.altas, tc = cG.m + cG.f, ta = aG.m + aG.f;
      y = Z.autoTable(doc, { startY: y, head: [['Indicador', 'Masculino', '% M', 'Feminino', '% F', 'Total', 'Média/dia']], body: [['Consultas', cG.m, pct(cG.m, tc), cG.f, pct(cG.f, tc), tc, n1(tc / nd)], ['Altas', aG.m, pct(aG.m, ta), aG.f, pct(aG.f, ta), ta, n1(ta / nd)]], columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center', fontStyle: 'bold' }, 6: { halign: 'center' } } });
      y = Z.secao(doc, y, '4. Estudo estatístico (por dia)');
      var L = [['Doentes atendidos', function (r) { return totInt(r) + totExt(r); }], ['Internos', totInt], ['Externos', totExt]];
      y = Z.autoTable(doc, { startY: y, head: [['Indicador', 'Total', 'Média/dia', 'Mínimo', 'Máximo', 'Moda', 'Desvio-padrão', 'Vs anterior']], body: L.map(function (l) { var e = estV(R.regs.map(l[1])), e0 = R0 && R0.nDias ? estV(R0.regs.map(l[1])) : null; return [l[0], e.soma, n1(e.media), e.min, e.max, e.moda, n1(e.dp), e0 ? varTxt(e.media, e0.media).replace(/<[^>]+>/g, '').replace(/[▲▼] ?/, '') : '—']; }) });
      y = Z.secao(doc, y, '5. Diagnósticos por género e faixa etária');
      y = R.diag.length ? pdfDiag(doc, Z, y, R.diag, true) : Z.texto(doc, y, '', 'Sem diagnósticos no período.');
      y = Z.secao(doc, y, '6. Por dia');
      Z.autoTable(doc, { startY: y, head: [['Data', 'Internos', 'Externos', 'Total', 'Consultas M/F', 'Altas M/F', 'Profissionais', 'Responsável']], body: R.regs.map(function (r) { return [fmtD(r.data), totInt(r), totExt(r), totInt(r) + totExt(r), temMF(r.consG) ? num(r.consG.m) + ' / ' + num(r.consG.f) : '—', temMF(r.altas) ? num(r.altas.m) + ' / ' + num(r.altas.f) : '—', r.prof == null || r.prof === '' ? '—' : num(r.prof), r.resp || '—']; }) });
      Z.rodape(doc, quem().nome ? 'Exportado por: ' + quem().nome : '');
      doc.save('Fisioterapia_Relatorio_' + R.periodo.tipo + '_' + R.periodo.inicio + '_a_' + R.periodo.fim + '.pdf');
    });
  }

  // ── Navegação e eventos ──
  function vista() { var b = document.querySelector('.fs-nav .nav-item.on'); return b && b.dataset.vista; }
  function irPara(v) {
    document.querySelectorAll('.fs-nav .nav-item').forEach(function (b) { b.classList.toggle('on', b.dataset.vista === v); });
    document.querySelectorAll('.fs-vista').forEach(function (s) { s.hidden = s.id !== 'vista-' + v; });
    if (v === 'inicio') desenharInicio(); if (v === 'historico') desenharHistorico(); if (v === 'relatorio') desenharRelatorio();
    try { sessionStorage.setItem('fisio_vista', v); } catch (e) {}
    window.scrollTo(0, 0);
  }
  function ligar() {
    var f = $('fs-form');
    f.addEventListener('input', function (e) {
      var el = e.target;
      if (el.dataset.p) {
        var p = el.dataset.p, v = el.value === '' ? null : num(el.value);
        if (/^diag\./.test(p)) { var pp = p.split('.'), o = cur.diag[pp[1]]; if (o) { o.g = o.g || {}; o.g[pp[3]] = v; } }
        else definir(p, v);
        var c = el.closest('.fs-c'); if (c) c.classList.toggle('on', num(el.value) > 0);
        atualizarTotais(); mudou();
      } else if (el.dataset.top) { cur[el.dataset.top] = el.type === 'number' ? (el.value === '' ? null : num(el.value)) : el.value; atualizarTotais(); mudou(); }
      else if (el.dataset.cid) { var od = cur.diag[el.dataset.cid]; if (od) { od.cid = el.value.trim().toUpperCase(); mudou(); } }
    });
    f.addEventListener('change', function (e) { if (e.target.id === 'fs-dsx' || e.target.id === 'fs-dfx') selDiag = { sx: $('fs-dsx').value, fx: $('fs-dfx').value }; });
    f.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && /^fs-d(n|c|q)$/.test(e.target.id)) { e.preventDefault(); adicionarDiag(); return; }
      var t = e.target; if (!t.dataset.p || e.altKey || e.ctrlKey) return;
      if (e.key === 'Enter') { e.preventDefault(); var todos = Array.prototype.filter.call(f.querySelectorAll('input[data-p]'), function (x) { return x.offsetParent !== null; }), i = todos.indexOf(t), alvo = todos[i + (e.shiftKey ? -1 : 1)]; if (alvo) { alvo.focus(); try { alvo.select(); } catch (x) {} } }
    });
    document.addEventListener('click', function (e) {
      var nv = e.target.closest('.fs-nav [data-vista]'); if (nv) { irPara(nv.dataset.vista); return; }
      var ir = e.target.closest('[data-ir]'); if (ir) { if (ir.dataset.ir === 'registo') abrirDia(hojeISO()); irPara(ir.dataset.ir); return; }
      var ab = e.target.closest('[data-abrir]'); if (ab) { abrirDia(ab.dataset.abrir); irPara('registo'); return; }
      var pd = e.target.closest('[data-pdf]'); if (pd) { pdfDia(pd.dataset.pdf); return; }
      var pn = e.target.closest('[data-painel]'); if (pn) { painelPer = pn.dataset.painel; try { sessionStorage.setItem('fisio_painel', painelPer); } catch (x) {} desenharInicio(); return; }
      var rp = e.target.closest('[data-per]'); if (rp) { $('fs-r-tipo').value = rp.dataset.per; document.querySelectorAll('[data-per]').forEach(function (b) { b.classList.toggle('on', b === rp); }); desenharRelatorio(); return; }
      var a = e.target.closest('[data-acao]'); if (a && a.dataset.acao === 'addDiag') { adicionarDiag(); return; }
      var rm = e.target.closest('#fs-form [data-rem]'); if (rm) { var o = cur.diag[rm.dataset.rem]; if (o && confirm('Retirar «' + o.nome + '» deste dia?')) { o.g = {}; desenharRegisto(); mudou(); } return; }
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
    var dia = null; try { dia = sessionStorage.getItem('fisio_dia'); } catch (e) {}
    abrirDia(dia || hojeISO());
    var v = null; try { v = sessionStorage.getItem('fisio_vista'); } catch (e) {}
    irPara(v || 'inicio');
    acessoConfirmado().then(function (ok) { if (ok) puxarTodos(); });
  }
  store.pronto.then(function () { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar(); });
  window.ZeloFisio = { abrirDia: abrirDia, gravar: gravar, agregar: agregar, periodo: periodo, pdfDia: pdfDia, estado: function () { return { dataAtual: dataAtual, cur: cur, sujo: sujo }; } };
})();
