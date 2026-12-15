// ── ZELO — Relatório Diário do Internamento (Serviço de Estatística) ──
// Escolhe-se o serviço (Medicina, Cirurgia geral, Maxilo-facial, Neurocirurgia,
// Nefrologia, Ortopedia, UCI) e regista-se, para cada doente:
//   • Entradas: idade, género e diagnóstico (com CID-10);
//   • Saídas: género, diagnóstico e tipo de saída (alta, transferência, óbito); idade opcional.
// Início (painel), Histórico, Relatórios e estudo (diário, semanal, mensal,
// trimestral, semestral, anual) com gráficos Power BI, estudo estatístico,
// estudo dos diagnósticos no modelo do Controlo de Pacientes (entradas, altas,
// transferências, óbitos), faixa etária e género, por serviço, pesquisa de uma
// doença e PDF (dia e período).
// Guarda neste computador (IndexedDB) e sincroniza campo a campo (Firebase):
//   registos/internamento_diario/<AAAA-MM-DD> = { savedAt, snapshot, camposTs, criadoPor }
//   snapshot.serv.<serviço> = { ent: {id: {o,i,s,d,c,x}}, sai: {id: {o,i,s,d,c,t,x}}, vz }
// Nada é apagado: retirar uma linha só a marca (x = 1) e deixa de contar.
(function () {
  'use strict';
  var FB = 'registos/internamento_diario';
  var store = ZeloArmazem.criar('intdia', function (k) { return /^intdia_/.test(k); });
  var SERV = [['medicina', 'Medicina'], ['cirurgia', 'Cirurgia geral'], ['maxilo', 'Maxilo-facial'], ['neurocirurgia', 'Neurocirurgia'], ['nefrologia', 'Nefrologia'], ['ortopedia', 'Ortopedia'], ['uci', 'UCI']];
  var SNOME = {}; SERV.forEach(function (s) { SNOME[s[0]] = s[1]; });
  var TIPOS = [['alta', 'Alta'], ['transf', 'Transferência'], ['obito', 'Óbito']];
  var TNOME = { alta: 'Alta', transf: 'Transferência', obito: 'Óbito' };
  var TCOR = { alta: '#059669', transf: '#7C3AED', obito: '#475569' };
  var FX = ['0–14', '15–24', '25–44', '45–64', '65+'];
  var GCOL = []; FX.forEach(function (f, i) { GCOL.push('m' + i, 'f' + i); });
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  // Diagnósticos comuns no internamento (sugestões; pode-se escrever qualquer
  // outro ou pesquisar no CID-10 completo; os já usados passam a ser sugeridos).
  var DIAG_BASE = [['Malária', 'B54'], ['Malária grave', 'B50.8'], ['Anemia', 'D64.9'], ['Anemia falciforme com crise', 'D57.0'], ['Sepsis', 'A41.9'], ['Pneumonia', 'J18.9'], ['Tuberculose pulmonar', 'A16'],
    ['Doença pelo VIH', 'B20'], ['Gastroenterite aguda', 'A09'], ['Febre tifoide', 'A01.0'], ['Meningite', 'G03.9'], ['Hipertensão arterial', 'I10'], ['Insuficiência cardíaca', 'I50'], ['Acidente vascular cerebral', 'I64'],
    ['Diabetes mellitus tipo 2', 'E11'], ['Cetoacidose diabética', 'E11.1'], ['Insuficiência renal aguda', 'N17'], ['Doença renal crónica', 'N18'], ['Desnutrição grave', 'E43'], ['Desidratação', 'E86'], ['Epilepsia', 'G40'],
    ['Traumatismo crânio-encefálico', 'S06.9'], ['Hematoma subdural', 'S06.5'], ['Hidrocefalia', 'G91'], ['Fractura do fémur', 'S72.9'], ['Fractura da tíbia', 'S82.2'], ['Fractura do úmero', 'S42.3'], ['Fractura do maxilar', 'S02.6'],
    ['Fractura da mandíbula', 'S02.6'], ['Celulite da face', 'L03.2'], ['Abscesso dentário', 'K04.7'], ['Apendicite aguda', 'K35'], ['Hérnia inguinal', 'K40'], ['Obstrução intestinal', 'K56'], ['Peritonite', 'K65'],
    ['Abdómen agudo', 'R10.0'], ['Queimadura', 'T30.0'], ['Politraumatismo', 'T07'], ['Pé diabético', 'E11.5'], ['Insuficiência respiratória', 'J96'], ['Choque séptico', 'R57.2'], ['Coma', 'R40.2']];
  var DIAG_SUG = DIAG_BASE.map(function (x) { return x[0]; }), DIAG_CID = {};
  // Chave compacta (sem acentos, espaços nem hífenes): «crânio-encefálico» = «cranioencefálico».
  function kc(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ''); }
  DIAG_BASE.forEach(function (x) { DIAG_CID[kc(x[0])] = x[1]; });

  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDias(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtD(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
  function num(v) { var n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; }
  function idadeV(v) { if (v === '' || v == null) return null; var n = parseInt(v, 10); return isNaN(n) || n < 0 ? null : Math.min(n, 130); }
  function n0(v) { return Number(v || 0).toLocaleString('pt-PT'); }
  function n1(v) { return (Math.round((v || 0) * 10) / 10).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function pct(a, b) { return b ? n1(a / b * 100) + '%' : '—'; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function quem() { try { return { nome: sessionStorage.getItem('zeloNome') || null, email: sessionStorage.getItem('zeloEmail') || null }; } catch (e) { return { nome: null, email: null }; } }
  function chaveNome(n) { return String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 80) || 'x'; }
  function nomeDiag(t) { t = String(t || '').trim().replace(/\s+/g, ' '); return window.ZeloDiag && t ? window.ZeloDiag.normalizar(t, DIAG_SUG) : t; }
  function cidDe(nome) {
    var k = kc(nome); if (!k) return '';
    if (DIAG_CID[k]) return DIAG_CID[k];
    var u = usadosCid()[k]; if (u) return u;
    if (window.ZeloCID && window.ZeloCID.porNome) { var r = window.ZeloCID.porNome(nome); if (r) return r[0]; }
    return '';
  }
  function toast(m, tipo) { var t = $('fs-toast'); if (!t) return; t.textContent = m; t.className = 'fs-toast on ' + (tipo || ''); clearTimeout(t._t); t._t = setTimeout(function () { t.className = 'fs-toast'; }, 2800); }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var ICO_AV = '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>';
  function bloqueado() { return !!window.__zeloAcessoBloqueado || (typeof window.zeloTemAcessoEdicao === 'function' && !window.zeloTemAcessoEdicao()); }
  function faixa(i) { if (i == null) return -1; return i < 15 ? 0 : i < 25 ? 1 : i < 45 ? 2 : i < 65 ? 3 : 4; }
  function novoId() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // ── Dados do dia ──
  function vServ() { return { ent: {}, sai: {}, vz: null }; }
  function vazio(d) { return { data: d, serv: {} }; }
  function normalizar(snap, d) {
    var r = vazio(d); snap = snap || {};
    Object.keys(snap).forEach(function (k) { if (k !== 'serv') r[k] = snap[k]; });
    Object.keys(snap.serv || {}).forEach(function (sk) {
      var o = snap.serv[sk]; if (!o || typeof o !== 'object') return;
      var s = r.serv[sk] = vServ();
      ['ent', 'sai'].forEach(function (g) { Object.keys(o[g] || {}).forEach(function (id) { var x = o[g][id]; if (x && typeof x === 'object') s[g][id] = Object.assign({}, x); }); });
      s.vz = o.vz == null ? null : o.vz;
      Object.keys(o).forEach(function (k) { if (k !== 'ent' && k !== 'sai' && k !== 'vz') s[k] = o[k]; });
    });
    r.data = d; return r;
  }
  function serv(r, sk) { return r.serv[sk] = r.serv[sk] || vServ(); }
  function lista(r, sk, g) {
    var s = r.serv[sk]; if (!s) return [];
    return Object.keys(s[g] || {}).map(function (id) { var x = s[g][id]; return Object.assign({ id: id }, x); })
      .filter(function (x) { return !x.x && (x.d || x.i != null || x.s || x.t); })
      .sort(function (a, b) { return (a.o || 0) - (b.o || 0) || a.id.localeCompare(b.id); });
  }
  function temServ(r, sk) { return lista(r, sk, 'ent').length > 0 || lista(r, sk, 'sai').length > 0 || !!(r.serv[sk] && r.serv[sk].vz); }
  function servsComDados(r) { return SERV.filter(function (s) { return temServ(r, s[0]); }).map(function (s) { return s[0]; }); }
  function contar(r, sk) {
    var e = lista(r, sk, 'ent'), s = lista(r, sk, 'sai'), c = { ent: e.length, entM: 0, entF: 0, sai: s.length, alta: 0, transf: 0, obito: 0 };
    e.forEach(function (x) { if (x.s === 'm') c.entM++; else if (x.s === 'f') c.entF++; });
    s.forEach(function (x) { if (c[x.t] != null) c[x.t]++; });
    return c;
  }
  function contarDia(r, filtro) {
    var t = { ent: 0, entM: 0, entF: 0, sai: 0, alta: 0, transf: 0, obito: 0 };
    SERV.forEach(function (s) { if (filtro && filtro !== s[0]) return; var c = contar(r, s[0]); Object.keys(t).forEach(function (k) { t[k] += c[k]; }); });
    return t;
  }

  function kDia(d) { return 'intdia_' + d; }
  function lerRegisto(d) { try { var r = JSON.parse(store.getItem(kDia(d)) || 'null'); return r && r.snapshot ? r : null; } catch (e) { return null; } }
  function gravarLocal(d, rec) { store.setItem(kDia(d), JSON.stringify(rec)); }
  function datasGuardadas() { return store.keys().filter(function (k) { return /^intdia_\d{4}-\d{2}-\d{2}$/.test(k); }).map(function (k) { return k.slice(7); }).filter(function (d) { return !!lerRegisto(d); }).sort(); }
  var _usados = null;
  function usadosCid() {
    if (_usados) return _usados;
    var u = {}; datasGuardadas().forEach(function (d) { var r = normalizar(lerRegisto(d).snapshot, d); SERV.forEach(function (s) { ['ent', 'sai'].forEach(function (g) { lista(r, s[0], g).forEach(function (x) { if (x.d) { var k = kc(x.d); if (x.c || !(k in u)) u[k] = x.c || u[k] || ''; } }); }); }); });
    return (_usados = u);
  }
  function juntar(local, remoto) {
    if (!local) return remoto; if (!remoto || !remoto.snapshot) return local;
    var J = window.zeloJuntarCampos; if (!J || !J.juntar) return (Number(remoto.savedAt) || 0) > (Number(local.savedAt) || 0) ? remoto : local;
    var r = J.juntar(local, remoto), d = (local.snapshot && local.snapshot.data) || remoto.snapshot.data;
    r.snapshot = normalizar(r.snapshot, d); return r;
  }
  var cur = null, base = null, baseTs = {}, dataAtual = null, sujo = false, tAuto = null, ultimoEnvio = {}, cancelarEscuta = null;
  var servAtual = 'medicina';
  try { var sv = sessionStorage.getItem('intdia_serv'); if (sv && SNOME[sv]) servAtual = sv; } catch (e) {}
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
    dataAtual = d; try { sessionStorage.setItem('intdia_dia', d); } catch (e) {}
    var rec = lerRegisto(d);
    if (rec) { cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d); baseTs = tsDoRegisto(rec); }
    else { cur = vazio(d); base = clone(cur); baseTs = {}; }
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
  function cartao(n, titulo, corpo, nota, cls) { return '<section class="fs-sec' + (cls ? ' ' + cls : '') + '"><header class="fs-sh"><i>' + n + '</i><h3>' + titulo + '</h3>' + (nota ? '<small>' + nota + '</small>' : '') + '</header><div class="fs-corpo">' + corpo + '</div></section>'; }
  function optsSexo(v, vazioTxt) { return '<option value=""' + (!v ? ' selected' : '') + '>' + (vazioTxt || 'Género') + '</option><option value="m"' + (v === 'm' ? ' selected' : '') + '>Masculino</option><option value="f"' + (v === 'f' ? ' selected' : '') + '>Feminino</option>'; }
  function optsTipo(v, vazioTxt) { return '<option value=""' + (!v ? ' selected' : '') + '>' + (vazioTxt || 'Tipo de saída') + '</option>' + TIPOS.map(function (t) { return '<option value="' + t[0] + '"' + (v === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join(''); }
  function datalistDiag() {
    var u = usadosCid(), extra = Object.keys(u).map(function (k) { return k; });
    var vistos = {}, h = '';
    DIAG_BASE.forEach(function (x) { vistos[kc(x[0])] = 1; h += '<option value="' + esc(x[0]) + '">' + esc(x[1]) + '</option>'; });
    datasGuardadas().slice(-400).forEach(function (d) { var r = normalizar(lerRegisto(d).snapshot, d); SERV.forEach(function (s) { ['ent', 'sai'].forEach(function (g) { lista(r, s[0], g).forEach(function (x) { var k = kc(x.d); if (x.d && !vistos[k]) { vistos[k] = 1; h += '<option value="' + esc(x.d) + '">Registado antes' + (x.c ? ' · ' + esc(x.c) : '') + '</option>'; } }); }); }); });
    return '<datalist id="in-dl">' + h + '</datalist>';
  }
  function desenharRegisto() {
    var r = cur, sk = servAtual, nm = SNOME[sk], h = '';
    h += '<section class="fs-sec in-escolha"><header class="fs-sh"><i>' + svg('<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4"/>') + '</i><h3>Serviço a preencher</h3><small>escolha o serviço · entradas / saídas do dia</small></header><div class="fs-corpo"><div class="in-servs" role="tablist" aria-label="Serviço">' +
      SERV.map(function (s) { var c = contar(r, s[0]), on = s[0] === sk, ok = temServ(r, s[0]); return '<button type="button" role="tab" aria-selected="' + on + '" class="in-sv' + (on ? ' on' : '') + (ok ? ' ok' : '') + '" data-serv="' + s[0] + '"><b>' + esc(s[1]) + '</b><small>' + (ok ? c.ent + ' entr. · ' + c.sai + ' saíd.' : 'por preencher') + '</small></button>'; }).join('') + '</div></div></section>';
    var le = lista(r, sk, 'ent'), ls = lista(r, sk, 'sai');
    h += cartao(1, 'Entradas — <span class="in-nm">' + esc(nm) + '</span>',
      '<div class="fs-add in-add" data-g="ent"><input type="number" min="0" max="130" inputmode="numeric" id="in-e-i" placeholder="Idade" aria-label="Idade em anos"><select id="in-e-s" aria-label="Género">' + optsSexo('') + '</select>' +
      '<input type="text" id="in-e-d" list="in-dl" placeholder="Diagnóstico de entrada — escreva, escolha ou pesquise no CID-10…" autocomplete="off" data-cid-busca="nome"><input type="text" id="in-e-c" placeholder="CID-10" autocomplete="off" data-cid-busca="codigo">' +
      '<button type="button" class="fs-btn" data-acao="add" data-g="ent">+ Adicionar entrada</button></div>' +
      '<p class="fs-nota">Idade em anos (menos de 1 ano: escreva 0). Carregue em Enter para adicionar; os dados também se corrigem na tabela.</p>' + tabelaRegisto(le, 'ent'),
      le.length + ' entrada(s)');
    h += cartao(2, 'Saídas — <span class="in-nm">' + esc(nm) + '</span>',
      '<div class="fs-add in-add in-add-s" data-g="sai"><input type="number" min="0" max="130" inputmode="numeric" id="in-s-i" placeholder="Idade" title="Opcional nas saídas" aria-label="Idade em anos (opcional)"><select id="in-s-s" aria-label="Género">' + optsSexo('') + '</select>' +
      '<input type="text" id="in-s-d" list="in-dl" placeholder="Diagnóstico — escreva, escolha ou pesquise no CID-10…" autocomplete="off" data-cid-busca="nome"><input type="text" id="in-s-c" placeholder="CID-10" autocomplete="off" data-cid-busca="codigo">' +
      '<select id="in-s-t" aria-label="Tipo de saída">' + optsTipo('') + '</select><button type="button" class="fs-btn" data-acao="add" data-g="sai">+ Adicionar saída</button></div>' +
      '<p class="fs-nota">Tipo de saída: alta, transferência ou óbito. A idade é opcional nas saídas.</p>' + tabelaRegisto(ls, 'sai'),
      ls.length + ' saída(s)');
    var vz = !!(r.serv[sk] && r.serv[sk].vz);
    h += '<label class="in-vz"><input type="checkbox" id="in-vz"' + (vz ? ' checked' : '') + (le.length || ls.length ? ' disabled' : '') + '> <span><b>Sem entradas nem saídas</b> em ' + esc(nm) + ' neste dia (o dia conta como preenchido, com zero)</span></label>';
    h += cartao(3, 'Resumo do dia — todos os serviços', tabelaResumoDia(r), 'clique num serviço para o preencher');
    h += datalistDiag();
    $('fs-form').innerHTML = h;
    atualizarTopo();
  }
  function tabelaRegisto(l, g) {
    if (!l.length) return '<p class="fs-vazio">' + (g === 'ent' ? 'Ainda sem entradas' : 'Ainda sem saídas') + ' neste serviço e neste dia.</p>';
    return '<div class="fs-wrap"><table class="fs-t in-reg"><thead><tr><th>N.º</th><th>Idade</th><th>Faixa</th><th>Género</th><th>Diagnóstico</th><th>CID-10</th>' + (g === 'sai' ? '<th>Tipo de saída</th>' : '') + '<th></th></tr></thead><tbody>' +
      l.map(function (x, i) {
        var fx = faixa(x.i), falta = (g === 'ent' && x.i == null) || !x.s || !x.d || (g === 'sai' && !x.t);
        return '<tr' + (falta ? ' class="falta"' : '') + '><td>' + (i + 1) + '</td><td><input type="number" min="0" max="130" inputmode="numeric" class="in-i" data-f="' + g + '|' + x.id + '|i" value="' + (x.i == null ? '' : x.i) + '" aria-label="Idade"></td><td class="in-fx">' + (fx < 0 ? '—' : FX[fx]) + '</td>' +
          '<td><select data-f="' + g + '|' + x.id + '|s" aria-label="Género" class="in-sx ' + (x.s || '') + '">' + optsSexo(x.s, '—') + '</select></td>' +
          '<td class="nm"><input type="text" class="in-d" list="in-dl" data-f="' + g + '|' + x.id + '|d" value="' + esc(x.d || '') + '" aria-label="Diagnóstico" data-cid-busca="nome"></td>' +
          '<td><input type="text" class="fs-cid" data-f="' + g + '|' + x.id + '|c" value="' + esc(x.c || '') + '" aria-label="CID-10" data-cid-busca="codigo"></td>' +
          (g === 'sai' ? '<td><select data-f="sai|' + x.id + '|t" aria-label="Tipo de saída" class="in-tp ' + (x.t || '') + '">' + optsTipo(x.t, '—') + '</select></td>' : '') +
          '<td class="ac"><button type="button" class="fs-x" data-rem="' + g + '|' + x.id + '" aria-label="Retirar" title="Retirar esta linha">' + svg('<path d="M18 6 6 18M6 6l12 12"/>') + '</button></td></tr>';
      }).join('') + '</tbody></table></div>' +
      (l.some(function (x) { return (g === 'ent' && x.i == null) || !x.s || !x.d || (g === 'sai' && !x.t); }) ? '<div class="fs-aviso">' + svg(ICO_AV) + 'Há linhas incompletas (a amarelo). Complete ' + (g === 'sai' ? 'o género, o diagnóstico e o tipo de saída' : 'a idade, o género e o diagnóstico') + '.</div>' : '');
  }
  function tabelaResumoDia(r) {
    var T = { ent: 0, entM: 0, entF: 0, sai: 0, alta: 0, transf: 0, obito: 0 };
    var linhas = SERV.map(function (s) {
      var c = contar(r, s[0]), ok = temServ(r, s[0]); Object.keys(T).forEach(function (k) { T[k] += c[k]; });
      return '<tr class="in-lk' + (s[0] === servAtual ? ' sel' : '') + '" data-serv="' + s[0] + '"><td><b>' + esc(s[1]) + '</b></td><td>' + (ok ? '<span class="in-ok">preenchido</span>' : '<span class="in-po">por preencher</span>') + '</td><td>' + c.ent + '</td><td class="m">' + c.entM + '</td><td class="f">' + c.entF + '</td><td>' + c.sai + '</td><td>' + c.alta + '</td><td>' + c.transf + '</td><td>' + c.obito + '</td></tr>';
    }).join('');
    return '<div class="fs-wrap"><table class="fs-t"><thead><tr><th>Serviço</th><th>Estado</th><th>Entradas</th><th>M</th><th>F</th><th>Saídas</th><th>Altas</th><th>Transf.</th><th>Óbitos</th></tr></thead><tbody>' + linhas +
      '</tbody><tfoot><tr><td>Total</td><td>' + servsComDados(r).length + ' de ' + SERV.length + '</td><td>' + T.ent + '</td><td>' + T.entM + '</td><td>' + T.entF + '</td><td>' + T.sai + '</td><td>' + T.alta + '</td><td>' + T.transf + '</td><td>' + T.obito + '</td></tr></tfoot></table></div>';
  }
  function atualizarTopo() {
    var c = contarDia(cur), kp = $('fs-kp');
    if (kp) kp.innerHTML = '<div class="a"><b>' + c.ent + '</b><small>Entradas</small></div><div><b>' + c.sai + '</b><small>Saídas</small></div><div><b>' + c.alta + '</b><small>Altas</small></div><div><b>' + c.transf + '</b><small>Transf.</small></div><div><b>' + c.obito + '</b><small>Óbitos</small></div>';
  }
  function adicionar(g) {
    var p = g === 'ent' ? 'in-e-' : 'in-s-', ii = $(p + 'i'), si = $(p + 's'), di = $(p + 'd'), ci = $(p + 'c'), ti = $(p + 't');
    var idade = idadeV(ii.value), sexo = si.value, nome = nomeDiag(di.value), cid = String(ci.value || '').trim().toUpperCase(), tipo = ti ? ti.value : '';
    if (!nome && cid && window.ZeloCID && window.ZeloCID.porCodigo) { var pc = window.ZeloCID.porCodigo(cid); if (pc) nome = nomeDiag(pc[1]); }
    if (idade == null && g === 'ent') { toast('Escreva a idade (em anos; menos de 1 ano: 0).', 'erro'); ii.focus(); return; }
    if (!sexo) { toast('Escolha o género.', 'erro'); si.focus(); return; }
    if (!nome) { toast('Escreva o diagnóstico.', 'erro'); di.focus(); return; }
    if (g === 'sai' && !tipo) { toast('Escolha o tipo de saída: alta, transferência ou óbito.', 'erro'); ti.focus(); return; }
    if (!cid) cid = cidDe(nome) || cidDe(di.value);
    var s = serv(cur, servAtual), id = novoId(), o = { o: Date.now(), i: idade, s: sexo, d: nome, c: cid || '' };
    if (g === 'sai') o.t = tipo;
    s[g][id] = o; s.vz = null;
    if (_usados) _usados[kc(nome)] = cid || _usados[kc(nome)] || '';
    desenharRegisto(); mudou();
    toast('✓ ' + (g === 'ent' ? 'Entrada' : 'Saída (' + TNOME[tipo] + ')') + ' em ' + SNOME[servAtual] + ': ' + (sexo === 'm' ? 'M' : 'F') + (idade == null ? ', sem idade' : ', ' + idade + ' anos') + ' — ' + nome, 'ok');
    var n2 = $(p + 'i'); if (n2) n2.focus();
  }
  function mudou() { sujo = true; estado('Alterações por guardar…', 'pend'); clearTimeout(tAuto); tAuto = setTimeout(function () { gravar(true); }, 1200); }
  function gravar(silencioso) {
    clearTimeout(tAuto);
    if (!dataAtual || !cur) return;
    if (bloqueado()) { if (!silencioso) toast('Sem permissão para gravar nesta página.', 'erro'); return; }
    var d = dataAtual, rec = porCima(lerRegisto(d), d);
    rec.criadoPor = quem(); gravarLocal(d, rec);
    cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d); baseTs = tsDoRegisto(rec); sujo = false;
    var h = new Date(); mostrarAutor(rec); estado('Guardado às ' + pad(h.getHours()) + ':' + pad(h.getMinutes()), 'ok');
    if (!silencioso) toast('✓ Relatório de ' + fmtD(d) + ' guardado.', 'ok');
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
    gravarLocal(d, junto); _usados = null;
    if (d === dataAtual) { var novo = sujo ? porCima(junto, d) : junto; cur = normalizar(clone(novo.snapshot), d); base = normalizar(clone(junto.snapshot), d); baseTs = tsDoRegisto(junto); if (!temFoco()) desenharRegisto(); else atualizarTopo(); mostrarAutor(junto); }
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
  // filtro: '' = todos os serviços, ou a chave de um serviço.
  function agregar(per, filtro) {
    var dias = [], regs = [], E = [], S = [], porServ = {};
    SERV.forEach(function (s) { porServ[s[0]] = { ent: 0, entM: 0, entF: 0, sai: 0, alta: 0, transf: 0, obito: 0, dias: 0 }; });
    datasGuardadas().forEach(function (d) {
      if (d < per.inicio || d > per.fim) return;
      var r = normalizar(lerRegisto(d).snapshot, d), sv = servsComDados(r).filter(function (k) { return !filtro || k === filtro; });
      if (!sv.length) return;
      dias.push(d); regs.push(r);
      sv.forEach(function (sk) {
        var c = contar(r, sk), P = porServ[sk]; Object.keys(c).forEach(function (k) { P[k] += c[k]; }); P.dias++;
        lista(r, sk, 'ent').forEach(function (x) { E.push({ data: d, serv: sk, i: x.i, s: x.s, d: x.d, c: x.c }); });
        lista(r, sk, 'sai').forEach(function (x) { S.push({ data: d, serv: sk, i: x.i, s: x.s, d: x.d, c: x.c, t: x.t }); });
      });
    });
    var fimEf = per.fim < hojeISO() ? per.fim : hojeISO(), emFalta = [];
    for (var d2 = per.inicio; d2 <= fimEf; d2 = addDias(d2, 1)) if (dias.indexOf(d2) < 0) emFalta.push(d2);
    var R = { periodo: per, filtro: filtro || '', dias: dias, nDias: dias.length, regs: regs, E: E, S: S, porServ: porServ, emFalta: emFalta };
    R.nE = E.length; R.nS = S.length;
    R.alta = S.filter(function (x) { return x.t === 'alta'; }); R.transf = S.filter(function (x) { return x.t === 'transf'; }); R.obito = S.filter(function (x) { return x.t === 'obito'; });
    R.dE = agruparDiag(E); R.dObito = agruparDiag(R.obito);
    return R;
  }
  // Diagnósticos: o mesmo nome escrito de outra forma junta-se; do mais frequente para o menos frequente.
  function agruparDiag(l) {
    var o = {};
    l.forEach(function (x) {
      var nm = nomeDiag(x.d) || 'Sem diagnóstico', k = chaveNome(nm), a = o[k] = o[k] || { nome: nm, cid: '', g: {}, n: 0, m: 0, f: 0, si: 0 };
      if (x.c && !a.cid) a.cid = x.c; a.n++;
      if (x.s === 'm') a.m++; else if (x.s === 'f') a.f++;
      var fx = faixa(x.i); if (fx >= 0 && (x.s === 'm' || x.s === 'f')) a.g[x.s + fx] = (a.g[x.s + fx] || 0) + 1; else a.si++;
    });
    return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
  }
  function porFaixa(l) { var t = FX.map(function () { return { m: 0, f: 0 }; }), si = 0; l.forEach(function (x) { var fx = faixa(x.i); if (fx >= 0 && (x.s === 'm' || x.s === 'f')) t[fx][x.s]++; else si++; }); return { t: t, si: si }; }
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
  function linhasRotulo(t) { var p = String(t || '').split(' '), o = [], l = ''; p.forEach(function (w) { if (l && (l + ' ' + w).length > 26) { o.push(l); l = w; } else l = l ? l + ' ' + w : w; }); if (l) o.push(l); return o.length > 1 ? o : String(t || ''); }
  function pbi(cfg, h) { return window.ZeloPBI ? window.ZeloPBI.marca(cfg, h) : ''; }
  function nomeFiltro(R) { return R.filtro ? SNOME[R.filtro] : 'Todos os serviços'; }
  function graficos(R, alto) {
    var h = '<div class="fs-gl">';
    if (R.nDias > 1) {
      var lab = R.regs.map(function (r) { return r.data.slice(8) + '/' + r.data.slice(5, 7); });
      h += '<section class="fs-sec fs-g"><h3>Entradas e saídas por dia <small>' + esc(nomeFiltro(R)) + '</small></h3>' + pbi({ type: 'bar', data: { labels: lab, datasets: [{ label: 'Entradas', data: R.regs.map(function (r) { return contarDia(r, R.filtro).ent; }), backgroundColor: '#118DFF', zeloManterCores: true }, { label: 'Saídas', data: R.regs.map(function (r) { return contarDia(r, R.filtro).sai; }), backgroundColor: '#12239E', zeloManterCores: true }] }, options: { scales: { y: { beginAtZero: true } }, plugins: { legend: { display: true } } } }, alto || 260) + '</section>';
    }
    h += '<section class="fs-sec fs-g"><h3>Saídas por tipo <small>' + n0(R.nS) + ' saídas</small></h3>' + pbi({ type: 'doughnut', data: { labels: ['Altas', 'Transferências', 'Óbitos'], datasets: [{ data: [R.alta.length, R.transf.length, R.obito.length], backgroundColor: [TCOR.alta, TCOR.transf, TCOR.obito], zeloManterCores: true }] }, options: { cutout: '58%', plugins: { legend: { display: true, position: 'right' } } } }, 280) + '</section>';
    if (!R.filtro) {
      h += '<section class="fs-sec fs-g"><h3>Entradas e saídas por serviço</h3>' + pbi({ type: 'bar', data: { labels: SERV.map(function (s) { return s[1]; }), datasets: [{ label: 'Entradas', data: SERV.map(function (s) { return R.porServ[s[0]].ent; }), backgroundColor: '#118DFF', zeloManterCores: true }, { label: 'Saídas', data: SERV.map(function (s) { return R.porServ[s[0]].sai; }), backgroundColor: '#12239E', zeloManterCores: true }] }, options: { indexAxis: 'y', plugins: { legend: { display: true } } } }, 300) + '</section>';
    }
    var pf = porFaixa(R.E);
    h += '<section class="fs-sec fs-g"><h3>Entradas por faixa etária e género <small>' + n0(R.nE) + ' entradas</small></h3>' + pbi({ type: 'bar', data: { labels: FX.map(function (f) { return f + ' anos'; }), datasets: [{ label: 'Masculino', data: pf.t.map(function (x) { return x.m; }), backgroundColor: '#2563EB', zeloManterCores: true }, { label: 'Feminino', data: pf.t.map(function (x) { return x.f; }), backgroundColor: '#DB2777', zeloManterCores: true }] }, options: { scales: { y: { beginAtZero: true } }, plugins: { legend: { display: true } } } }, 280) + '</section>';
    var dg = R.dE.slice(0, 10);
    if (dg.length) h += '<section class="fs-sec fs-g"><h3>Diagnósticos de entrada mais frequentes <small>top ' + dg.length + ' de ' + R.dE.length + '</small></h3>' + pbi({ type: 'bar', data: { labels: dg.map(function (x) { return linhasRotulo(x.nome); }), datasets: [{ label: 'Casos', data: dg.map(function (x) { return x.n; }) }] }, options: { indexAxis: 'y' } }, 300) + '</section>';
    if (R.dObito.length) { var dob = R.dObito.slice(0, 10); h += '<section class="fs-sec fs-g"><h3>Óbitos por diagnóstico <small>' + n0(R.obito.length) + ' óbito(s)</small></h3>' + pbi({ type: 'bar', data: { labels: dob.map(function (x) { return linhasRotulo(x.nome); }), datasets: [{ label: 'Óbitos', data: dob.map(function (x) { return x.n; }), backgroundColor: '#475569', zeloManterCores: true }] }, options: { indexAxis: 'y' } }, 300) + '</section>'; }
    return h + '</div>';
  }
  function kpis(R, R0) {
    var nd = R.nDias || 1, nd0 = R0 && R0.nDias, md = function (v, n) { return n ? v / n : null; };
    var M = R.E.filter(function (x) { return x.s === 'm'; }).length;
    return '<div class="fs-kpis">' +
      '<div class="a"><span>Entradas</span><b>' + n0(R.nE) + '</b><small>' + n1(R.nE / nd) + ' por dia · ' + M + ' M · ' + (R.nE - M) + ' F</small>' + varTxt(md(R.nE, nd), nd0 ? md(R0.nE, nd0) : null) + '</div>' +
      '<div><span>Saídas</span><b>' + n0(R.nS) + '</b><small>' + n1(R.nS / nd) + ' por dia</small>' + varTxt(md(R.nS, nd), nd0 ? md(R0.nS, nd0) : null) + '</div>' +
      '<div><span>Altas</span><b>' + n0(R.alta.length) + '</b><small>' + pct(R.alta.length, R.nS) + ' das saídas</small></div>' +
      '<div><span>Transferências</span><b>' + n0(R.transf.length) + '</b><small>' + pct(R.transf.length, R.nS) + ' das saídas</small></div>' +
      '<div class="ob"><span>Óbitos</span><b>' + n0(R.obito.length) + '</b><small>Mortalidade ' + pct(R.obito.length, R.nS) + ' das saídas</small>' + varTxt(md(R.obito.length, nd), nd0 ? md(R0.obito.length, nd0) : null, true) + '</div>' +
      '<div><span>Diagnóstico de entrada mais frequente</span><b class="txt">' + (R.dE[0] ? esc(R.dE[0].nome) : '—') + '</b><small>' + (R.dE[0] ? n0(R.dE[0].n) + ' casos (' + pct(R.dE[0].n, R.nE) + ')' : 'sem entradas') + '</small></div></div>';
  }
  function tabelaEstudo(R, R0) {
    var cd = function (k) { return function (r) { return contarDia(r, R.filtro)[k]; }; };
    var L = [['Entradas', cd('ent'), 1], ['Entradas · Masculino', cd('entM')], ['Entradas · Feminino', cd('entF')], ['Saídas', cd('sai'), 1], ['Saídas · Altas', cd('alta')], ['Saídas · Transferências', cd('transf')], ['Saídas · Óbitos', cd('obito')]];
    if (!R.filtro) SERV.forEach(function (s) { L.push(['Entradas · ' + s[1], function (r) { return contar(r, s[0]).ent; }]); });
    return '<div class="fs-wrap"><table class="fs-t fs-est"><thead><tr><th>Indicador</th><th>Total</th><th>%</th><th>Média/dia</th><th>Mínimo</th><th>Máximo</th><th>Moda</th><th>Desvio-padrão</th><th>Vs anterior</th></tr></thead><tbody>' +
      L.map(function (l) {
        var v = R.regs.map(l[1]), e = estV(v), e0 = R0 && R0.nDias ? estV(R0.regs.map(l[1])) : null, tot = /^Sa/.test(l[0]) ? R.nS : R.nE;
        return '<tr' + (l[2] ? ' class="g"' : '') + '><td>' + esc(l[0]) + '</td><td><b>' + n0(e ? e.soma : 0) + '</b></td><td>' + (l[2] ? '' : pct(e ? e.soma : 0, tot)) + '</td><td>' + (e ? n1(e.media) : '—') + '</td><td>' + (e ? n0(e.min) : '—') + '</td><td>' + (e ? n0(e.max) : '—') + '</td><td>' + (e ? n0(e.moda) : '—') + '</td><td>' + (e ? n1(e.dp) : '—') + '</td><td>' + (e && e0 ? varTxt(e.media, e0.media, /Óbitos/.test(l[0])) : '—') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="fs-nota">Estatísticas por dia com registo (' + R.nDias + ' dia(s)). Variação: média por dia face ao período anterior' + (R0 && R0.nDias ? ' (' + R0.nDias + ' dia(s))' : ' (sem registos)') + '.</p>';
  }
  function tabelaServicos(R) {
    var T = { ent: 0, entM: 0, entF: 0, sai: 0, alta: 0, transf: 0, obito: 0 };
    return '<div class="fs-wrap"><table class="fs-t"><thead><tr><th>Serviço</th><th>Dias</th><th>Entradas</th><th>M</th><th>F</th><th>% das entradas</th><th>Saídas</th><th>Altas</th><th>Transf.</th><th>Óbitos</th><th>Mortalidade</th></tr></thead><tbody>' +
      SERV.map(function (s) { var P = R.porServ[s[0]]; Object.keys(T).forEach(function (k) { T[k] += P[k]; }); return '<tr><td><b>' + esc(s[1]) + '</b></td><td>' + P.dias + '</td><td><b>' + P.ent + '</b></td><td class="m">' + P.entM + '</td><td class="f">' + P.entF + '</td><td>' + pct(P.ent, R.nE) + '</td><td><b>' + P.sai + '</b></td><td>' + P.alta + '</td><td>' + P.transf + '</td><td>' + P.obito + '</td><td>' + pct(P.obito, P.sai) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>Total</td><td>' + R.nDias + '</td><td>' + T.ent + '</td><td>' + T.entM + '</td><td>' + T.entF + '</td><td>100%</td><td>' + T.sai + '</td><td>' + T.alta + '</td><td>' + T.transf + '</td><td>' + T.obito + '</td><td>' + pct(T.obito, T.sai) + '</td></tr></tfoot></table></div>';
  }
  // Estudo dos diagnósticos — modelo do Controlo de Pacientes (separadores, indicadores e tabela por género e faixa etária).
  var ABAS = [['ent', 'Entradas'], ['alta', 'Saídas — altas'], ['transf', 'Saídas — transferências'], ['obito', 'Óbitos'], ['sai', 'Todas as saídas']], abaDiag = 'ent';
  function itensAba(R, a) { return a === 'ent' ? R.E : a === 'sai' ? R.S : R[a]; }
  function estudoDiag(R) {
    var l = itensAba(R, abaDiag), D = agruparDiag(l), tot = l.length, M = l.filter(function (x) { return x.s === 'm'; }).length, F = l.filter(function (x) { return x.s === 'f'; }).length;
    var pf = porFaixa(l), fxTop = -1, fxN = 0; pf.t.forEach(function (x, i) { if (x.m + x.f > fxN) { fxN = x.m + x.f; fxTop = i; } });
    var h = '<div class="in-abas" role="tablist">' + ABAS.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" class="' + (a[0] === abaDiag ? 'on' : '') + '" aria-selected="' + (a[0] === abaDiag) + '">' + a[1] + ' <span>' + itensAba(R, a[0]).length + '</span></button>'; }).join('') + '</div>';
    h += '<div class="in-dk"><div><b>' + D.length + '</b><small>Diagnósticos distintos</small></div><div><b>' + tot + '</b><small>Casos · ' + M + ' M · ' + F + ' F</small></div><div><b class="txt">' + (D[0] ? esc(D[0].nome) : '—') + '</b><small>' + (D[0] ? 'Mais frequente · ' + D[0].n + ' casos (' + pct(D[0].n, tot) + ')' : 'Sem casos') + '</small></div><div><b class="txt">' + (fxTop >= 0 ? FX[fxTop] + ' anos' : '—') + '</b><small>Faixa com mais casos</small></div></div>';
    if (!D.length) return h + '<p class="fs-vazio">Sem casos neste separador e neste período.</p>';
    var sm = function (c) { return D.reduce(function (a, x) { return a + (x.g[c] || 0); }, 0); };
    h += '<div class="fs-wrap"><table class="fs-t fs-diag in-dt"><thead><tr><th>N.º</th><th>Diagnóstico</th><th>CID-10</th><th>Casos</th><th>%</th><th>M</th><th>F</th>' + FX.map(function (f) { return '<th>' + f + ' M</th><th>' + f + ' F</th>'; }).join('') + '</tr></thead><tbody>' +
      D.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td class="nm"><b>' + esc(x.nome) + '</b></td><td>' + (x.cid ? '<code>' + esc(x.cid) + '</code>' : '—') + '</td><td><b>' + x.n + '</b></td><td>' + pct(x.n, tot) + '</td><td class="m">' + x.m + '</td><td class="f">' + x.f + '</td>' + GCOL.map(function (c) { return '<td>' + (x.g[c] || 0) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody><tfoot><tr><td></td><td>TOTAL</td><td></td><td>' + tot + '</td><td>100%</td><td>' + M + '</td><td>' + F + '</td>' + GCOL.map(function (c) { return '<td>' + sm(c) + '</td>'; }).join('') + '</tr></tfoot></table></div>' +
      '<p class="fs-nota">Todos os diagnósticos do período, do mais frequente para o menos frequente; cada diagnóstico aparece uma só vez (o mesmo nome escrito de outra forma junta-se).' + (pf.si ? ' ' + pf.si + ' caso(s) sem idade ou género indicado contam no total mas não nas faixas.' : '') + '</p>';
    return h;
  }
  function tabelaFaixaEnt(R) {
    var pf = porFaixa(R.E), tm = 0, tf = 0;
    return '<div class="fs-wrap"><table class="fs-t"><thead><tr><th>Faixa etária</th><th>Masculino</th><th>Feminino</th><th>Total</th><th>%</th></tr></thead><tbody>' +
      pf.t.map(function (x, i) { tm += x.m; tf += x.f; return '<tr><td>' + FX[i] + ' anos</td><td class="m">' + x.m + '</td><td class="f">' + x.f + '</td><td><b>' + (x.m + x.f) + '</b></td><td>' + pct(x.m + x.f, R.nE) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>Total</td><td>' + tm + '</td><td>' + tf + '</td><td>' + (tm + tf) + '</td><td>' + (R.nE ? '100%' : '—') + '</td></tr></tfoot></table></div>';
  }
  function tabelaFaixaSai(R) {
    var P = {}; TIPOS.forEach(function (t) { P[t[0]] = porFaixa(R[t[0]]); });
    var tot = FX.map(function (f, i) { return TIPOS.reduce(function (a, t) { return a + P[t[0]].t[i].m + P[t[0]].t[i].f; }, 0); });
    return '<div class="fs-wrap"><table class="fs-t"><thead><tr><th rowspan="2">Faixa etária</th>' + TIPOS.map(function (t) { return '<th colspan="2">' + (t[0] === 'obito' ? 'Óbitos' : t[1] === 'Alta' ? 'Altas' : 'Transferências') + '</th>'; }).join('') + '<th rowspan="2">Total</th></tr><tr>' + TIPOS.map(function () { return '<th>M</th><th>F</th>'; }).join('') + '</tr></thead><tbody>' +
      FX.map(function (f, i) { return '<tr><td>' + f + ' anos</td>' + TIPOS.map(function (t) { return '<td class="m">' + P[t[0]].t[i].m + '</td><td class="f">' + P[t[0]].t[i].f + '</td>'; }).join('') + '<td><b>' + tot[i] + '</b></td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>Total</td>' + TIPOS.map(function (t) { return '<td>' + P[t[0]].t.reduce(function (a, x) { return a + x.m; }, 0) + '</td><td>' + P[t[0]].t.reduce(function (a, x) { return a + x.f; }, 0) + '</td>'; }).join('') + '<td>' + tot.reduce(function (a, b) { return a + b; }, 0) + '</td></tr></tfoot></table></div>';
  }
  function itensPesquisa(R) {
    return R.E.map(function (x) { return { nome: x.d, cid: x.c, n: 1, sexo: x.s === 'm' ? 'M' : x.s === 'f' ? 'F' : '', faixa: faixa(x.i) >= 0 ? FX[faixa(x.i)] + ' anos' : '', data: x.data }; });
  }

  // ── Início (painel) ──
  var PAINEL = [['7d', '7 dias'], ['30d', '30 dias'], ['mes', 'Este mês'], ['trimestre', 'Trimestre'], ['ano', 'Este ano']], painelPer = 'mes';
  try { painelPer = sessionStorage.getItem('intdia_painel') || 'mes'; } catch (e) {}
  function desenharInicio() {
    var el = $('fs-inicio'); if (!el) return;
    var hoje = hojeISO(), per = periodo(painelPer, hoje), R = agregar(per, ''), R0 = agregar(painelPer === '7d' || painelPer === '30d' ? periodo(painelPer, addDias(per.inicio, -1)) : anteriorDe(per), '');
    var rh = lerRegisto(hoje), nh = rh ? servsComDados(normalizar(rh.snapshot, hoje)).length : 0;
    var h = '<div class="fs-hero"><div><b>Relatório Diário do Internamento</b><span>' + esc(per.label.replace(/^[^—]+— /, '')) + ' · ' + R.nDias + ' dia(s) com registo · hoje: ' + nh + ' de ' + SERV.length + ' serviços preenchidos</span>' +
      '<button type="button" class="fs-btn claro" data-ir="registo">' + (rh ? 'Abrir o relatório de hoje' : 'Preencher o relatório de hoje') + '</button></div>' +
      '<div class="fs-pers" role="tablist">' + PAINEL.map(function (p) { return '<button type="button" data-painel="' + p[0] + '" class="' + (p[0] === painelPer ? 'on' : '') + '" aria-selected="' + (p[0] === painelPer) + '">' + p[1] + '</button>'; }).join('') + '</div></div>';
    if (!R.nDias) { el.innerHTML = h + '<p class="fs-vazio">Sem registos neste período. Escolha outro separador ou preencha o relatório diário.</p>'; return; }
    el.innerHTML = h + kpis(R, R0) + graficos(R, 240) + '<h2 class="fs-sub">Por serviço</h2><section class="fs-sec"><div class="fs-corpo">' + tabelaServicos(R) + '</div></section>';
    if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(el); } catch (e) {}
  }

  // ── Histórico ──
  function desenharHistorico() {
    var el = $('fs-hist'); if (!el) return;
    var hoje = hojeISO(), desde = hoje.slice(0, 8) + '01'; if (addDias(hoje, -6) < desde) desde = addDias(hoje, -6);
    var falta = []; for (var dd = desde; dd <= hoje; dd = addDias(dd, 1)) { var rr = lerRegisto(dd); if (!rr || servsComDados(normalizar(rr.snapshot, dd)).length < SERV.length) falta.push(dd); }
    var ds = datasGuardadas().slice().reverse();
    var h = (falta.length ? '<section class="fs-sec aviso"><header class="fs-sh"><h3>Dias por completar</h3><small>' + falta.length + ' — sem registo ou com serviços por preencher · clique para abrir</small></header><div class="fs-corpo">' + falta.map(function (d) { var r2 = lerRegisto(d), n = r2 ? servsComDados(normalizar(r2.snapshot, d)).length : 0; return '<button type="button" class="fs-chip" data-abrir="' + d + '">' + fmtD(d) + (n ? ' · ' + n + '/' + SERV.length : '') + '</button>'; }).join(' ') + '</div></section>' : '');
    h += '<section class="fs-sec"><header class="fs-sh"><h3>Registos guardados</h3><small>' + ds.length + ' dia(s)</small></header><div class="fs-corpo">' + (ds.length ? '<div class="fs-wrap"><table class="fs-t"><thead><tr><th>Data</th><th>Serviços</th><th>Entradas</th><th>Saídas</th><th>Altas</th><th>Transf.</th><th>Óbitos</th><th>Última gravação</th><th></th></tr></thead><tbody>' +
      ds.map(function (d) { var rec = lerRegisto(d), s = normalizar(rec.snapshot, d), c = contarDia(s), sv = servsComDados(s); return '<tr><td><b>' + fmtD(d) + '</b></td><td title="' + esc(sv.map(function (k) { return SNOME[k]; }).join(', ')) + '">' + sv.length + ' de ' + SERV.length + '</td><td><b>' + c.ent + '</b></td><td><b>' + c.sai + '</b></td><td>' + c.alta + '</td><td>' + c.transf + '</td><td>' + c.obito + '</td><td>' + esc((rec.criadoPor && rec.criadoPor.nome) || '—') + '</td><td class="ac"><button type="button" class="fs-btn sm sec" data-abrir="' + d + '">Abrir</button><button type="button" class="fs-btn sm" data-pdf="' + d + '">PDF</button></td></tr>'; }).join('') +
      '</tbody></table></div>' : '<p class="fs-vazio">Ainda não há registos nesta página.</p>') + '</div></section>';
    el.innerHTML = h;
  }

  // ── Relatórios e estudo ──
  var ultimoR = null;
  function desenharRelatorio() {
    garantirCompleto();
    var out = $('fs-relatorio'); if (!out) return;
    var filtro = $('in-r-serv') ? $('in-r-serv').value : '';
    var per = periodo($('fs-r-tipo').value, $('fs-r-ref').value || hojeISO()), R = agregar(per, filtro), R0 = agregar(anteriorDe(per), filtro); ultimoR = { R: R, R0: R0 };
    var h = '<h2 class="fs-rtit">' + esc(per.label) + ' · ' + esc(nomeFiltro(R)) + ' <small>' + R.nDias + ' dia(s) com registo' + (R.emFalta.length ? ' · ' + R.emFalta.length + ' sem registo' : '') + '</small></h2>';
    if (!R.nDias) { out.innerHTML = h + '<p class="fs-vazio">Sem registos neste período' + (filtro ? ' para ' + esc(SNOME[filtro]) : '') + '.</p>'; return; }
    h += kpis(R, R0) + graficos(R) +
      (R.filtro ? '' : '<h2 class="fs-sub">Por serviço</h2><section class="fs-sec"><div class="fs-corpo">' + tabelaServicos(R) + '</div></section>') +
      '<h2 class="fs-sub">Estudo estatístico</h2><section class="fs-sec"><div class="fs-corpo">' + tabelaEstudo(R, R0) + '</div></section>' +
      '<section class="fs-sec"><header class="fs-sh"><i>Σ</i><h3>Estudo dos diagnósticos — entradas, saídas e óbitos</h3><small>n.º de casos por género e faixa etária (M = masculino · F = feminino)</small></header><div class="fs-corpo" id="in-estdiag">' + estudoDiag(R) + '</div></section>' +
      '<div class="fs-duas in-duas">' + cartao(2, 'Entradas por faixa etária e género', tabelaFaixaEnt(R), n0(R.nE) + ' entrada(s)') + cartao(3, 'Saídas por faixa etária, género e tipo', tabelaFaixaSai(R), n0(R.nS) + ' saída(s)') + '</div>' +
      '<section class="fs-sec"><header class="fs-sh"><i>' + svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>') + '</i><h3>Pesquisar uma doença nas entradas</h3><small>casos, frequência, género e idade</small></header><div id="fs-diag-pesq"></div></section>';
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
  function sx(s) { return s === 'm' ? 'M' : s === 'f' ? 'F' : '—'; }
  function pdfDiag(doc, Z, y, lista0) {
    var tot = lista0.reduce(function (a, x) { return a + x.n; }, 0), cel = function (v) { return v ? v : '–'; };
    var h1 = [{ content: 'N.º', rowSpan: 2 }, { content: 'Diagnóstico', rowSpan: 2 }, { content: 'CID', rowSpan: 2 }].concat(FX.map(function (f) { return { content: f + ' anos', colSpan: 2, styles: { halign: 'center' } }; })).concat([{ content: 'Total', colSpan: 4, styles: { halign: 'center' } }]);
    var h2 = []; FX.forEach(function () { h2.push('M', 'F'); }); h2.push('M', 'F', 'Total', '%');
    var body = lista0.map(function (x, i) { return [i + 1, x.nome, x.cid || '—'].concat(GCOL.map(function (c) { return cel(x.g[c] || 0); })).concat([x.m, x.f, x.n, pct(x.n, tot)]); });
    var M = lista0.reduce(function (a, x) { return a + x.m; }, 0), F = lista0.reduce(function (a, x) { return a + x.f; }, 0);
    body.push([{ content: 'TOTAL', colSpan: 3 }].concat(GCOL.map(function (c) { return lista0.reduce(function (a, x) { return a + (x.g[c] || 0); }, 0); })).concat([M, F, tot, '100%']));
    var cs = { 0: { halign: 'center', cellWidth: 9 }, 2: { halign: 'center', cellWidth: 16 } };
    for (var c = 3; c < 3 + GCOL.length + 4; c++) cs[c] = { halign: 'center', cellWidth: 11 };
    return Z.autoTable(doc, { startY: y, head: [h1, h2], body: body, tamanhoExato: true, styles: { fontSize: 8.5, cellPadding: 1.6 }, headStyles: { halign: 'center', valign: 'middle' }, columnStyles: cs,
      didParseCell: function (dt) { if (dt.section === 'body' && dt.cell.raw === '–') dt.cell.styles.textColor = [160, 160, 160]; } });
  }
  function pdfDia(d) {
    if (d === dataAtual && sujo) gravar(true);
    var rec = lerRegisto(d); if (!rec) { toast('Este dia ainda não tem registo.', 'erro'); return; }
    comPDF(function () {
      var s = normalizar(rec.snapshot, d), Z = window.ZeloPDF, doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), n = 0;
      var y = Z.cabecalho(doc, 'Relatório Diário do Internamento', 'Serviço de Estatística · Data: ' + fmtD(d));
      y = Z.secao(doc, y, (++n) + '. Resumo do dia por serviço');
      var T = { ent: 0, entM: 0, entF: 0, sai: 0, alta: 0, transf: 0, obito: 0 };
      y = Z.autoTable(doc, { startY: y, head: [['Serviço', 'Entradas', 'M', 'F', 'Saídas', 'Altas', 'Transf.', 'Óbitos']], body: SERV.map(function (sv) { var c = contar(s, sv[0]); Object.keys(T).forEach(function (k) { T[k] += c[k]; }); return [sv[1] + (temServ(s, sv[0]) ? '' : ' (por preencher)'), c.ent, c.entM, c.entF, c.sai, c.alta, c.transf, c.obito]; }).concat([['Total', T.ent, T.entM, T.entF, T.sai, T.alta, T.transf, T.obito]]), columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' }, 6: { halign: 'center' }, 7: { halign: 'center' } } });
      SERV.forEach(function (sv) {
        if (!temServ(s, sv[0])) return;
        var le = lista(s, sv[0], 'ent'), ls = lista(s, sv[0], 'sai');
        y = Z.secao(doc, y, (++n) + '. ' + sv[1]);
        if (!le.length && !ls.length) { y = Z.texto(doc, y, '', 'Sem entradas nem saídas neste dia.'); return; }
        y = Z.autoTable(doc, { startY: y, head: [['Entradas', 'Idade', 'Faixa', 'Género', 'Diagnóstico', 'CID-10']], body: le.length ? le.map(function (x, i) { return [i + 1, x.i == null ? '—' : x.i, faixa(x.i) >= 0 ? FX[faixa(x.i)] : '—', sx(x.s), x.d || '—', x.c || '—']; }) : [['—', '', '', '', 'Sem entradas', '']], columnStyles: { 0: { halign: 'center', cellWidth: 18 }, 1: { halign: 'center', cellWidth: 14 }, 2: { halign: 'center', cellWidth: 16 }, 3: { halign: 'center', cellWidth: 16 }, 5: { halign: 'center', cellWidth: 20 } } });
        y = Z.autoTable(doc, { startY: y, head: [['Saídas', 'Idade', 'Faixa', 'Género', 'Diagnóstico', 'CID-10', 'Tipo de saída']], body: ls.length ? ls.map(function (x, i) { return [i + 1, x.i == null ? '—' : x.i, faixa(x.i) >= 0 ? FX[faixa(x.i)] : '—', sx(x.s), x.d || '—', x.c || '—', TNOME[x.t] || '—']; }) : [['—', '', '', '', 'Sem saídas', '', '']], columnStyles: { 0: { halign: 'center', cellWidth: 16 }, 1: { halign: 'center', cellWidth: 13 }, 2: { halign: 'center', cellWidth: 15 }, 3: { halign: 'center', cellWidth: 15 }, 5: { halign: 'center', cellWidth: 18 }, 6: { halign: 'center', cellWidth: 26 } } });
      });
      Z.rodape(doc, quem().nome ? 'Exportado por: ' + quem().nome : '');
      doc.save('Internamento_Relatorio_Diario_' + d + '.pdf');
    });
  }
  function pdfRelatorio() {
    desenharRelatorio(); if (!ultimoR || !ultimoR.R.nDias) { toast('Sem registos neste período.', 'erro'); return; }
    var R = ultimoR.R, R0 = ultimoR.R0;
    comPDF(function () {
      var Z = window.ZeloPDF, doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }), nd = R.nDias || 1, n = 0;
      var y = Z.cabecalho(doc, 'Internamento — Relatório e estudo', R.periodo.label + ' · ' + nomeFiltro(R) + ' · ' + R.nDias + ' dia(s) com registo');
      y = Z.secao(doc, y, (++n) + '. Resumo do período');
      y = Z.indicadores(doc, y, [['Entradas', n0(R.nE) + ' (' + n1(R.nE / nd) + '/dia)'], ['Saídas', n0(R.nS)], ['Altas', n0(R.alta.length) + ' (' + pct(R.alta.length, R.nS) + ')'], ['Transferências', n0(R.transf.length) + ' (' + pct(R.transf.length, R.nS) + ')'], ['Óbitos', n0(R.obito.length) + ' (' + pct(R.obito.length, R.nS) + ')']]);
      if (!R.filtro) {
        y = Z.secao(doc, y + 2, (++n) + '. Por serviço');
        y = Z.autoTable(doc, { startY: y, head: [['Serviço', 'Dias', 'Entradas', 'M', 'F', '% entradas', 'Saídas', 'Altas', 'Transf.', 'Óbitos', 'Mortalidade']], body: SERV.map(function (s) { var P = R.porServ[s[0]]; return [s[1], P.dias, P.ent, P.entM, P.entF, pct(P.ent, R.nE), P.sai, P.alta, P.transf, P.obito, pct(P.obito, P.sai)]; }) });
      }
      y = Z.secao(doc, y, (++n) + '. Estudo estatístico (por dia)');
      var cd = function (k) { return function (r) { return contarDia(r, R.filtro)[k]; }; };
      var L = [['Entradas', cd('ent')], ['Saídas', cd('sai')], ['Altas', cd('alta')], ['Transferências', cd('transf')], ['Óbitos', cd('obito')]];
      y = Z.autoTable(doc, { startY: y, head: [['Indicador', 'Total', 'Média/dia', 'Mínimo', 'Máximo', 'Moda', 'Desvio-padrão', 'Vs anterior']], body: L.map(function (l) { var e = estV(R.regs.map(l[1])), e0 = R0 && R0.nDias ? estV(R0.regs.map(l[1])) : null; return [l[0], e.soma, n1(e.media), e.min, e.max, e.moda, n1(e.dp), e0 ? varTxt(e.media, e0.media).replace(/<[^>]+>/g, '') : '—']; }) });
      [['ent', 'Diagnósticos de entrada'], ['alta', 'Diagnósticos das altas'], ['transf', 'Diagnósticos das transferências'], ['obito', 'Diagnósticos dos óbitos']].forEach(function (a) {
        var D = agruparDiag(itensAba(R, a[0])); if (!D.length) return;
        y = Z.secao(doc, y, (++n) + '. ' + a[1] + ' — por género e faixa etária');
        y = pdfDiag(doc, Z, y, D);
      });
      y = Z.secao(doc, y, (++n) + '. Entradas e saídas por faixa etária e género');
      var pe = porFaixa(R.E), P = {}; TIPOS.forEach(function (t) { P[t[0]] = porFaixa(R[t[0]]); });
      y = Z.autoTable(doc, { startY: y, head: [['Faixa etária', 'Entradas M', 'Entradas F', 'Altas M', 'Altas F', 'Transf. M', 'Transf. F', 'Óbitos M', 'Óbitos F']], body: FX.map(function (f, i) { return [f + ' anos', pe.t[i].m, pe.t[i].f, P.alta.t[i].m, P.alta.t[i].f, P.transf.t[i].m, P.transf.t[i].f, P.obito.t[i].m, P.obito.t[i].f]; }) });
      y = Z.secao(doc, y, (++n) + '. Por dia');
      Z.autoTable(doc, { startY: y, head: [['Data', 'Serviços', 'Entradas', 'Saídas', 'Altas', 'Transf.', 'Óbitos']], body: R.regs.map(function (r) { var c = contarDia(r, R.filtro); return [fmtD(r.data), servsComDados(r).filter(function (k) { return !R.filtro || k === R.filtro; }).length, c.ent, c.sai, c.alta, c.transf, c.obito]; }) });
      Z.rodape(doc, quem().nome ? 'Exportado por: ' + quem().nome : '');
      doc.save('Internamento_Relatorio_' + (R.filtro || 'todos') + '_' + R.periodo.tipo + '_' + R.periodo.inicio + '_a_' + R.periodo.fim + '.pdf');
    });
  }

  // ── Navegação e eventos ──
  function vista() { var b = document.querySelector('.fs-nav .nav-item.on'); return b && b.dataset.vista; }
  function irPara(v) {
    document.querySelectorAll('.fs-nav .nav-item').forEach(function (b) { b.classList.toggle('on', b.dataset.vista === v); });
    document.querySelectorAll('.fs-vista').forEach(function (s) { s.hidden = s.id !== 'vista-' + v; });
    if (v === 'inicio') desenharInicio(); if (v === 'historico') desenharHistorico(); if (v === 'relatorio') desenharRelatorio();
    try { sessionStorage.setItem('intdia_vista', v); } catch (e) {}
    window.scrollTo(0, 0);
    marcarMenuServ();
  }
  function escolherServ(sk) { if (!SNOME[sk]) return; servAtual = sk; try { sessionStorage.setItem('intdia_serv', sk); } catch (e) {} desenharRegisto(); marcarMenuServ(); }
  // Serviços no menu lateral: um clique abre o relatório diário desse serviço
  var ICO_CAMA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/></svg>';
  function montarMenuServ() {
    var n = $('in-snav'); if (!n) return;
    n.innerHTML = SERV.map(function (s) { return '<button type="button" class="nav-item" data-smenu="' + s[0] + '">' + ICO_CAMA + esc(s[1]) + '</button>'; }).join('');
    marcarMenuServ();
  }
  function marcarMenuServ() {
    var reg = vista() === 'registo';
    document.querySelectorAll('#in-snav [data-smenu]').forEach(function (b) { var on = reg && b.dataset.smenu === servAtual; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }
  function campoMudou(el) {
    var p = el.dataset.f.split('|'), s = cur.serv[servAtual], o = s && s[p[0]] && s[p[0]][p[1]]; if (!o) return;
    var v = el.value;
    if (p[2] === 'i') { o.i = idadeV(v); var td = el.closest('tr').querySelector('.in-fx'); if (td) td.textContent = faixa(o.i) < 0 ? '—' : FX[faixa(o.i)]; }
    else if (p[2] === 'c') o.c = String(v || '').trim().toUpperCase();
    else if (p[2] === 'd') o.d = String(v || '').replace(/\s+/g, ' ').trimStart();
    else { o[p[2]] = v; el.className = el.className.replace(/\b(m|f|alta|transf|obito)\b/g, '').trim() + ' ' + v; }
    var tr = el.closest('tr'); if (tr) tr.classList.toggle('falta', (p[0] === 'ent' && o.i == null) || !o.s || !o.d || (p[0] === 'sai' && !o.t));
    atualizarTopo(); mudou();
  }
  function ligar() {
    var f = $('fs-form');
    f.addEventListener('input', function (e) { var el = e.target; if (el.dataset.f) campoMudou(el); else if (/^in-(e|s)-c$/.test(el.id)) el.dataset.auto = ''; });
    f.addEventListener('change', function (e) {
      var el = e.target;
      if (el.id === 'in-vz') { var s = serv(cur, servAtual); s.vz = el.checked ? 1 : null; desenharRegisto(); mudou(); return; }
      if (el.dataset.f) {
        var p = el.dataset.f.split('|');
        if (p[2] === 'd') { var o = cur.serv[servAtual][p[0]][p[1]]; o.d = nomeDiag(el.value); el.value = o.d; if (!o.c) { o.c = cidDe(o.d); var ci = el.closest('tr').querySelector('[data-f$="|c"]'); if (ci) ci.value = o.c; } mudou(); }
        else campoMudou(el);
        return;
      }
      // Ao escolher o diagnóstico no formulário de adicionar, preenche o CID (e vice-versa).
      var m = /^in-(e|s)-(d|c)$/.exec(el.id);
      if (m) {
        var di = $('in-' + m[1] + '-d'), ci2 = $('in-' + m[1] + '-c');
        // O CID posto automaticamente acompanha o diagnóstico; o escrito à mão não é tocado.
        if (m[2] === 'd' && (!ci2.value.trim() || ci2.dataset.auto)) { ci2.value = di.value.trim() ? (cidDe(nomeDiag(di.value)) || cidDe(di.value)) : ''; ci2.dataset.auto = ci2.value ? '1' : ''; }
        if (m[2] === 'c' && ci2.value.trim() && !di.value.trim() && window.ZeloCID && window.ZeloCID.porCodigo) { var pc = window.ZeloCID.porCodigo(ci2.value.trim()); if (pc) di.value = pc[1]; }
      }
    });
    f.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.altKey || e.ctrlKey) return;
      var m = /^in-(e|s)-(i|s|d|c|t)$/.exec(e.target.id);
      if (m) { if (document.querySelector('.zcb-dd') && /^(d|c)$/.test(m[2]) && getComputedStyle(document.querySelector('.zcb-dd')).display !== 'none') return; e.preventDefault(); adicionar(m[1] === 'e' ? 'ent' : 'sai'); }
    });
    document.addEventListener('click', function (e) {
      var nv = e.target.closest('.fs-nav [data-vista]'); if (nv) { irPara(nv.dataset.vista); return; }
      var sm = e.target.closest('#in-snav [data-smenu]'); if (sm) { if (vista() !== 'registo') irPara('registo'); escolherServ(sm.dataset.smenu); marcarMenuServ(); window.scrollTo(0, 0); return; }
      var ir = e.target.closest('[data-ir]'); if (ir) { if (ir.dataset.ir === 'registo') abrirDia(hojeISO()); irPara(ir.dataset.ir); return; }
      var ab = e.target.closest('[data-abrir]'); if (ab) { abrirDia(ab.dataset.abrir); irPara('registo'); return; }
      var pd = e.target.closest('[data-pdf]'); if (pd) { pdfDia(pd.dataset.pdf); return; }
      var sv = e.target.closest('#fs-form [data-serv]'); if (sv) { escolherServ(sv.dataset.serv); var c = document.querySelector('.in-escolha'); if (c && sv.tagName === 'TR') c.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      var pn = e.target.closest('[data-painel]'); if (pn) { painelPer = pn.dataset.painel; try { sessionStorage.setItem('intdia_painel', painelPer); } catch (x) {} desenharInicio(); return; }
      var rp = e.target.closest('[data-per]'); if (rp) { $('fs-r-tipo').value = rp.dataset.per; document.querySelectorAll('[data-per]').forEach(function (b) { b.classList.toggle('on', b === rp); }); desenharRelatorio(); return; }
      var ab2 = e.target.closest('[data-aba]'); if (ab2 && ultimoR) { abaDiag = ab2.dataset.aba; $('in-estdiag').innerHTML = estudoDiag(ultimoR.R); return; }
      var a = e.target.closest('#fs-form [data-acao="add"]'); if (a) { adicionar(a.dataset.g); return; }
      var rm = e.target.closest('#fs-form [data-rem]'); if (rm) {
        var q = rm.dataset.rem.split('|'), o = cur.serv[servAtual] && cur.serv[servAtual][q[0]][q[1]];
        if (o && confirm('Retirar esta ' + (q[0] === 'ent' ? 'entrada' : 'saída') + ' (' + (o.d || 'sem diagnóstico') + ')?')) { o.x = 1; desenharRegisto(); mudou(); }
        return;
      }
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
    if ($('in-r-serv')) { $('in-r-serv').innerHTML = '<option value="">Todos os serviços</option>' + SERV.map(function (s) { return '<option value="' + s[0] + '">' + esc(s[1]) + '</option>'; }).join(''); $('in-r-serv').addEventListener('change', desenharRelatorio); }
    $('fs-r-pdf').addEventListener('click', pdfRelatorio);
    window.addEventListener('beforeunload', function () { if (sujo) gravar(true); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && sujo) gravar(true); });
  }
  function arrancar() {
    ligar();
    var dia = null; try { dia = sessionStorage.getItem('intdia_dia'); } catch (e) {}
    abrirDia(dia && dia <= hojeISO() ? dia : hojeISO());
    var v = null; try { v = sessionStorage.getItem('intdia_vista'); } catch (e) {}
    montarMenuServ();
    irPara(v || 'inicio');
    acessoConfirmado().then(function (ok) { if (ok) puxarTodos(); });
  }
  store.pronto.then(function () { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar(); });
  window.ZeloIntDiario = { abrirDia: abrirDia, gravar: gravar, agregar: agregar, periodo: periodo, pdfDia: pdfDia, escolherServ: escolherServ, SERV: SERV, estado: function () { return { dataAtual: dataAtual, cur: cur, sujo: sujo, serv: servAtual }; } };
})();
