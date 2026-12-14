// ── ZELO — Movimento do Banco de Urgência (Relatório diário · turno de 24 h) ──
// Segue o modelo oficial «Relatório Diário do Banco de Urgência» (8 secções):
//   1 Triagem de Manchester × especialidade   2 Internamentos, óbitos e verificações
//   3 Camas e existência no banco (SOH/SOM) + pequena cirurgia
//   4 Atendidos por especialidade e faixa etária + movimento (médica/cirúrgica)
//   5 Sinistralidade   6 Transferências recebidas / efectuadas / por especialidade
//   7 20 principais diagnósticos dos observados   8 10 principais diagnósticos dos óbitos
// Mais: médicos de banco (cadastro por especialidade) e a equipa de cada dia,
// relatório mensal (e outros períodos) com gráficos, e PDF do dia e do relatório.
// Guarda neste computador (IndexedDB, zelo_armazem.js) e sincroniza com os
// outros computadores (Firebase, campo a campo — nada se perde).
// Servidor: registos_sistemas_locais/bu_movimento/<AAAA-MM-DD>  e  …/bu_movimento_medicos/<id>
// (a página antiga «banco_urgencia.html» e os seus dados ficam intactos).
(function () {
  'use strict';
  var FB = 'registos_sistemas_locais/bu_movimento';
  var FB_MED = 'registos_sistemas_locais/bu_movimento_medicos';
  var FB_UN = 'registos_sistemas_locais/bu_movimento_hospitais';
  var store = ZeloArmazem.criar('bu_movimento', function (k) { return /^bum_/.test(k); });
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
  function toast(m, tipo) { var t = $('bu-toast'); if (!t) return; t.textContent = m; t.className = 'bu-toast on ' + (tipo || ''); clearTimeout(t._t); t._t = setTimeout(function () { t.className = 'bu-toast'; }, 2600); }
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  // ── Estrutura do modelo ──
  var CORES = [['vermelho', 'Vermelho', '#DC2626'], ['laranja', 'Laranja', '#EA580C'], ['amarelo', 'Amarelo', '#EAB308'], ['verde', 'Verde', '#16A34A'], ['azul', 'Azul', '#2563EB']];
  var ESP_TRI = [['medicina', 'Medicina'], ['cirurgia', 'Cirurgia'], ['maxilo', 'Maxilo-facial'], ['neurocirurgia', 'Neurocirurgia'], ['oftalmologia', 'Oftalmologia'], ['ortotrauma', 'Ortotraumatologia']];
  var ESP_INT = [['medicina', 'Medicina'], ['cirurgia', 'Cirurgia'], ['maxilo', 'Maxilo-facial'], ['neurocirurgia', 'Neurocirurgia'], ['ortotrauma', 'Ortotraumatologia']];
  var LIN_INT = [['internados', 'Internados'], ['obitos', 'Óbitos'], ['verificacoes', 'Verificações']];
  var ESP_IDADE = [['medicina', 'Medicina interna'], ['cirurgia', 'Cirurgia geral'], ['ortotrauma', 'Ortopedia e traumatologia'], ['maxilo', 'Maxilo-facial'], ['orl', 'ORL'], ['neurocirurgia', 'Neurocirurgia'], ['oftalmologia', 'Oftalmologia']];
  var MOV = [['observados', 'Doentes observados'], ['vindos', 'Vindos de outros hospitais'], ['transfInt', 'Transferidos para internamento'], ['altas', 'Altas'], ['falecidos', 'Falecidos'], ['transfOutras', 'Transferidos para outras unidades']];
  var SINIS = [['agressao', 'Agressão física'], ['trabalho', 'Acidente de trabalho'], ['domestico', 'Acidente doméstico'], ['desportivo', 'Acidente desportivo'], ['escolar', 'Acidente escolar'], ['atropelamento', 'Atropelamento'], ['pessoal', 'Acidente pessoal'],
    ['queimadura', 'Queimadura'], ['violacao', 'Violação'], ['armaBranca', 'Ferimentos por arma branca'], ['armaFogo', 'Ferimentos por arma de fogo'], ['afogamento', 'Afogamento'], ['quedas', 'Quedas'], ['viacao', 'Acidente de viação'], ['posTrauma', 'Pós-trauma']];
  var UN_REC = ['CETEP', 'Cardeal Dom Alexandre do Nascimento', 'Casa Militar', 'Centro de Saúde da Samba', 'Clínica Caridade', 'Clínica do Exército', 'Hospital dos Cajueiros', 'Neves Bendinha', 'Josina Machel',
    'Hospital Municipal do Cazenga', 'Hospital Municipal do Sambizanga', 'Divina Providência', 'Lucrécia Paim', 'Pedalé', 'IACC', 'Aconchego de Menezes', 'IONA', 'TAAG', 'Bombeiros', 'Hospital Municipal 4 de Fevereiro'];
  var UN_EF = ['CETEP', 'Oncologia', 'Cardeal', 'Pedalé', 'Psiquiatria', 'Ngangula', 'Josina Machel', 'Dom Emílio'];
  var ESP_TRANSF = ['Cirurgia geral', 'Maxilo-facial + ORL', 'Medicina interna', 'Neurocirurgia', 'Ortopedia'];
  var ESP_MED = ['Medicina Interna', 'Cirurgia Geral', 'Ortopedia e Traumatologia', 'Maxilo-Facial', 'ORL', 'Neurocirurgia', 'Oftalmologia', 'Bloco Operatório', 'Imagiologia', 'UCI'];
  var DIAG_SUG = ['Malária', 'Malária grave', 'Hipertensão arterial', 'Acidente vascular cerebral', 'Gastroenterite aguda', 'Pneumonia', 'Traumatismo crânio-encefálico', 'Politraumatismo', 'Apendicite aguda', 'Anemia', 'Diabetes mellitus descompensada', 'Insuficiência cardíaca'];
  // Diagnósticos: casos por género (M/F) e faixa etária
  var FX = ['0–14', '15–24', '25–44', '45–64', '65+'];
  var GCOL = []; FX.forEach(function (f, i) { GCOL.push('m' + i, 'f' + i); });
  function somaG(g) { return GCOL.reduce(function (a, c) { return a + num(g && g[c]); }, 0); }
  function temG(g) { return !!g && GCOL.some(function (c) { return g[c] != null && g[c] !== ''; }); }
  function totD(x) { return x && x.sem != null ? num(x.n) : x && temG(x.g) ? somaG(x.g) : num(x && x.n); }
  function sexoD(x, s) { return x && x.g ? FX.reduce(function (a, f, i) { return a + num(x.g[s + i]); }, 0) : 0; }
  function faixaD(x, i) { return x && x.g ? num(x.g['m' + i]) + num(x.g['f' + i]) : 0; }
  // CID dos diagnósticos mais comuns no banco (o resto: correspondência exacta no catálogo, ou escolha na pesquisa)
  var CID_COMUNS = [[/^malaria grave/, 'B50.8'], [/^malaria/, 'B54'], [/^hipertensao arterial/, 'I10'], [/^crise hipertensiva/, 'I10'], [/^(avc|acidente vascular cerebral)/, 'I64'],
    [/^gastroenterite/, 'A09'], [/^pneumonia/, 'J18'], [/^(tce|traumatismo cranio ?encefalico)/, 'S06.9'], [/^politraumatismo/, 'T07'], [/^apendicite/, 'K35'],
    [/^anemia falciforme/, 'D57.0'], [/^anemia/, 'D64.9'], [/^diabetes/, 'E14'], [/^insuficiencia cardiaca/, 'I50'], [/^sepsis|^septicemia/, 'A41.9'], [/^asma/, 'J45'],
    [/^meningite/, 'G03.9'], [/^epilepsia/, 'G40'], [/^desidratacao/, 'E86'], [/^febre tifoide/, 'A01.0'], [/^tuberculose/, 'A16'], [/^desnutricao/, 'E43'], [/^queimadura/, 'T30'], [/^abdomen agudo/, 'R10.0']];
  function cidDe(nome) {
    try {
      var c = window.ZeloCID && window.ZeloCID.porNome && window.ZeloCID.porNome(nome); if (c) return c[0];
      var t = String(nome || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-–]/g, ' ').trim();
      for (var i = 0; i < CID_COMUNS.length; i++) if (CID_COMUNS[i][0].test(t)) return CID_COMUNS[i][1];
    } catch (e) {}
    return '';
  }
  function svg(d, cls) { return '<svg class="' + (cls || 'bu-ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var IC_SIN = {
    posTrauma: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    agressao: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    trabalho: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
    domestico: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    desportivo: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 7V3M16 10l4-1.5M14.5 14.5l2.5 3.5M9.5 14.5L7 18M8 10L4 8.5"/>',
    escolar: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
    atropelamento: '<circle cx="13" cy="4.5" r="2"/><path d="M9 21l2.5-6.5L14 17v4M8.5 11l3-3 3 3 3 1M11.5 14.5L10 10"/>',
    pessoal: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    queimadura: '<path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-9-1 2-2 3-3 3 0-2-1-4-3-6 0 4-4 6-4 12 0 4 3 7 7 7z"/>',
    violacao: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v5M12 16h.01"/>',
    armaBranca: '<path d="M14.5 3.5l6 6L9 15l-3-3z"/><path d="M7.5 13.5L3 18l3 3 4.5-4.5"/>',
    armaFogo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    afogamento: '<path d="M2 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><circle cx="12" cy="6" r="2.5"/>',
    quedas: '<path d="M4 20h4v-4h4v-4h4V8h4"/><path d="M7 4v6M4.5 7.5L7 10l2.5-2.5"/>',
    viacao: '<path d="M5 17h14v-5l-2-5H7l-2 5z"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/><path d="M5 12h14"/>'
  };
  var IC = {
    equipa: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 5.5 5"/>',
    dobrar: '<path d="M6 9l6 6 6-6"/>', busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', aviso: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>'
  };
  function zeros(lista) { var o = {}; lista.forEach(function (x) { o[x[0]] = null; }); return o; }
  function vazio(d) {
    var tri = {}; CORES.forEach(function (c) { tri[c[0]] = zeros(ESP_TRI); });
    var it = {}; LIN_INT.forEach(function (l) { it[l[0]] = zeros(ESP_INT); });
    var idade = {}; ESP_IDADE.forEach(function (e) { idade[e[0]] = { menor: null, maior: null }; });
    var mov = {}; MOV.forEach(function (m) { mov[m[0]] = { medica: null, cirurgica: null }; });
    return { data: d, responsavel: '', triagem: tri, intern: it, camas: { soh: null, som: null }, exist: { soh: null, som: null }, pequenaCirurgia: null,
      idade: idade, mov: mov, sinis: zeros(SINIS), transfRec: {}, transfEf: {}, transfEsp: {}, diag: {}, diagObitos: {}, equipa: {} };
  }
  function nomeDiag(t) { return window.ZeloDiag ? window.ZeloDiag.normalizar(t, DIAG_SUG) : String(t || '').trim(); }
  function somaO(o) { return Object.keys(o || {}).reduce(function (a, k) { var v = o[k]; return a + (v && typeof v === 'object' ? totD(v) : num(v)); }, 0); }
  function totTriEsp(r, e) { return CORES.reduce(function (a, c) { return a + num(r.triagem[c[0]][e]); }, 0); }
  function totTriCor(r, c) { return ESP_TRI.reduce(function (a, e) { return a + num(r.triagem[c][e[0]]); }, 0); }
  function totTri(r) { return CORES.reduce(function (a, c) { return a + totTriCor(r, c[0]); }, 0); }
  function totInt(r, l) { return ESP_INT.reduce(function (a, e) { return a + num(r.intern[l][e[0]]); }, 0); }
  function totIdade(r, k) { return ESP_IDADE.reduce(function (a, e) { return a + num(r.idade[e[0]][k]); }, 0); }
  function totMov(r, m) { return num(r.mov[m].medica) + num(r.mov[m].cirurgica); }
  // ── Urgência clínica × cirúrgica, preenchida a partir de cima ──
  // Clínica (médica): Medicina. Cirúrgica: Cirurgia, Maxilo-facial,
  // Neurocirurgia, Oftalmologia e Ortotraumatologia.
  //  • Doentes observados = observados por triagem de Manchester de cada grupo.
  //  • Falecidos = óbitos por especialidade (Internamentos) de cada grupo.
  // Dias antigos sem triagem / sem óbitos por especialidade ficam com os
  // números escritos à mão (nada fica escondido).
  var CLINICAS = ['medicina'];
  function eClinica(e) { return CLINICAS.indexOf(e) >= 0; }
  function vazioV(v) { return v == null || v === ''; }
  function temTri(r) { return CORES.some(function (c) { return ESP_TRI.some(function (e) { return !vazioV(r.triagem[c[0]][e[0]]); }); }); }
  function temOb(r) { return ESP_INT.some(function (e) { return !vazioV(r.intern.obitos[e[0]]); }); }
  function temInt(r) { return ESP_INT.some(function (e) { return !vazioV(r.intern.internados[e[0]]); }); }
  function intGrupo(r, clin) { return ESP_INT.reduce(function (a, e) { return a + (eClinica(e[0]) === clin ? num(r.intern.internados[e[0]]) : 0); }, 0); }
  function triGrupo(r, clin) { return ESP_TRI.reduce(function (a, e) { return a + (eClinica(e[0]) === clin ? totTriEsp(r, e[0]) : 0); }, 0); }
  function obGrupo(r, clin) { return ESP_INT.reduce(function (a, e) { return a + (eClinica(e[0]) === clin ? num(r.intern.obitos[e[0]]) : 0); }, 0); }
  function movAuto(r) {
    if (!r || !r.mov) return {};
    var a = {};
    if (temTri(r)) { r.mov.observados.medica = triGrupo(r, true); r.mov.observados.cirurgica = triGrupo(r, false); a.observados = 1; }
    if (temOb(r)) { r.mov.falecidos.medica = obGrupo(r, true); r.mov.falecidos.cirurgica = obGrupo(r, false); a.falecidos = 1; }
    if (temInt(r)) { r.mov.transfInt.medica = intGrupo(r, true); r.mov.transfInt.cirurgica = intGrupo(r, false); a.transfInt = 1; }
    // Transferências com especialidade → vindos / transferidos para outras unidades.
    if (trClass(r.transfRec)) { r.mov.vindos.medica = trGrupo(r.transfRec, true); r.mov.vindos.cirurgica = trGrupo(r.transfRec, false); a.vindos = 1; }
    if (trClass(r.transfEf)) {
      r.mov.transfOutras.medica = trGrupo(r.transfEf, true); r.mov.transfOutras.cirurgica = trGrupo(r.transfEf, false); a.transfOutras = 1;
      // Transferências por especialidade (do modelo) = efectuadas, somadas por especialidade.
      r.transfEsp = r.transfEsp || {};
      var pe = {}; linhasTr(r.transfEf).forEach(function (x) { if (x.esp && x.esp !== 'sem') { var nm = ESP_PARA_TRANSF[x.esp] || espNome(x.esp); pe[nm] = (pe[nm] || 0) + x.n; } });
      ESP_TRANSF.concat(Object.keys(pe)).forEach(function (nm) { var k = chaveNome(nm); if (ESP_TRANSF.indexOf(nm) >= 0 || pe[nm]) { r.transfEsp[k] = r.transfEsp[k] || { nome: nm, n: null }; r.transfEsp[k].n = pe[nm] || null; } });
      a.transfEsp = 1;
    }
    return a;
  }
  // ── Transferências: cada uma com a unidade (hospital) e a especialidade ──
  // transfRec/transfEf[k] = { nome, n, e: { medicina: 2, ortotrauma: 1, … } }, n = soma de e.
  // Registos antigos só com n continuam a aparecer («sem especialidade»).
  var ESP_PARA_TRANSF = { medicina: 'Medicina interna', cirurgia: 'Cirurgia geral', maxilo: 'Maxilo-facial + ORL', orl: 'Maxilo-facial + ORL', neurocirurgia: 'Neurocirurgia', ortotrauma: 'Ortopedia', oftalmologia: 'Oftalmologia' };
  function espNome(k) { var e = ESP_IDADE.filter(function (x) { return x[0] === k; })[0]; return e ? e[1] : (k === 'sem' ? 'Sem especialidade' : String(k)); }
  function temE(x) { return !!x && !!x.e && typeof x.e === 'object' && Object.keys(x.e).some(function (k) { return !vazioV(x.e[k]); }); }
  function somaE(e) { return Object.keys(e || {}).reduce(function (a, k) { return a + num(e[k]); }, 0); }
  function linhasTr(o) {
    var l = [];
    Object.keys(o || {}).forEach(function (k) {
      var x = o[k]; if (!x || typeof x !== 'object') return; var nome = x.nome || k;
      if (temE(x)) Object.keys(x.e).forEach(function (es) { if (!vazioV(x.e[es])) l.push({ k: k, nome: nome, esp: es, n: num(x.e[es]) }); });
      else if (!vazioV(x.n) && num(x.n) > 0) l.push({ k: k, nome: nome, esp: null, n: num(x.n) });
    });
    return l;
  }
  function trGrupo(o, clin) { return linhasTr(o).reduce(function (a, x) { return a + (x.esp && x.esp !== 'sem' && eClinica(x.esp) === clin ? x.n : 0); }, 0); }
  // Só se preenche sozinho quando todas as transferências do dia têm especialidade.
  function trClass(o) { var l = linhasTr(o); return l.length > 0 && l.every(function (x) { return x.esp && x.esp !== 'sem'; }); }
  var ORIGEM_MOV = { observados: 'Preenchido automaticamente a partir dos observados por triagem de Manchester', transfInt: 'Preenchido automaticamente a partir dos internados por especialidade', falecidos: 'Preenchido automaticamente a partir dos óbitos por especialidade', vindos: 'Preenchido automaticamente a partir das transferências recebidas (com especialidade)', transfOutras: 'Preenchido automaticamente a partir das transferências efectuadas (com especialidade)' };
  function movAutoEcra(raiz) {
    var a = movAuto(cur);
    ['observados', 'vindos', 'transfInt', 'falecidos', 'transfOutras'].forEach(function (m) {
      ['medica', 'cirurgica'].forEach(function (g) {
        var el = raiz.querySelector('input[data-p="mov.' + m + '.' + g + '"]'); if (!el) return;
        if (a[m]) { el.value = cur.mov[m][g] == null ? '' : cur.mov[m][g]; el.readOnly = true; el.classList.add('bu-auto'); el.title = ORIGEM_MOV[m]; }
        else { el.readOnly = false; el.classList.remove('bu-auto'); el.removeAttribute('title'); }
      });
    });
    Array.prototype.forEach.call(raiz.querySelectorAll('input[data-p^="transfEsp."]'), function (el) {
      var pp = el.dataset.p.split('.'), x = cur.transfEsp && cur.transfEsp[pp[1]];
      if (a.transfEsp) { el.value = x && x.n != null ? x.n : ''; el.readOnly = true; el.classList.add('bu-auto'); el.title = 'Preenchido automaticamente a partir das transferências efectuadas (com especialidade)'; var un = el.closest('.bu-un'); if (un) un.classList.toggle('on', num(el.value) > 0); }
      else { el.readOnly = false; el.classList.remove('bu-auto'); el.removeAttribute('title'); }
    });
  }
  function lista(o) { return Object.keys(o || {}).map(function (k) { var x = o[k] || {}; return { k: k, nome: x.nome, cid: x.cid || '', g: x.g || {}, n: totD(x) }; }).filter(function (x) { return x.nome; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); }); }

  // ── Armazenamento e junção campo a campo (igual ao DNH) ──
  function kDia(d) { return 'bum_' + d; }
  function lerRegisto(d) { try { var r = JSON.parse(store.getItem(kDia(d)) || 'null'); return r && r.snapshot ? r : null; } catch (e) { return null; } }
  function gravarLocal(d, rec) { store.setItem(kDia(d), JSON.stringify(rec)); }
  function datasGuardadas() { return store.keys().filter(function (k) { return /^bum_\d{4}-\d{2}-\d{2}$/.test(k); }).map(function (k) { return k.slice(4); }).filter(function (d) { return !!lerRegisto(d); }).sort(); }
  function normalizar(snap, d) {
    var r = vazio(d);
    Object.keys(snap || {}).forEach(function (k) {
      var v = snap[k];
      if (v && typeof v === 'object' && !Array.isArray(v) && r[k] && typeof r[k] === 'object') {
        Object.keys(v).forEach(function (j) { if (v[j] && typeof v[j] === 'object' && r[k][j] && typeof r[k][j] === 'object' && !Array.isArray(v[j])) Object.assign(r[k][j], v[j]); else r[k][j] = v[j]; });
      } else r[k] = v;
    });
    r.data = d; return r;
  }
  function juntar(local, remoto) {
    if (!local) return remoto; if (!remoto || !remoto.snapshot) return local;
    var J = window.zeloJuntarCampos; if (!J || !J.juntar) return (Number(remoto.savedAt) || 0) > (Number(local.savedAt) || 0) ? remoto : local;
    var r = J.juntar(local, remoto), d = (local.snapshot && local.snapshot.data) || remoto.snapshot.data;
    r.snapshot = normalizar(r.snapshot, d); return r;
  }
  function porCima(rec, d) {
    var J = window.zeloJuntarCampos, agora = Date.now(), snap = clone(cur); snap.data = d;
    if (!J) return { savedAt: agora, snapshot: snap, camposTs: {} };
    var bP = J.achatar(base || {}), nP = J.achatar(snap), t = Object.assign({}, baseTs), ks = {};
    Object.keys(bP).concat(Object.keys(nP)).forEach(function (k) { ks[k] = 1; });
    Object.keys(ks).forEach(function (k) {
      var a = bP[k] == null || bP[k] === '' ? null : bP[k], b = nP[k] == null || nP[k] === '' ? null : nP[k];
      if (JSON.stringify(a) !== JSON.stringify(b)) t[k] = agora; else if (t[k] == null) t[k] = 0;
    });
    var meu = { savedAt: agora, snapshot: snap, camposTs: J.tsPara(t) };
    if (!rec || !rec.snapshot) return meu;
    var r = juntar(meu, rec); r.savedAt = agora; return r;
  }
  function tsDoRegisto(rec) { var J = window.zeloJuntarCampos; return J && rec && rec.camposTs ? J.tsDe(rec.camposTs) : {}; }

  // ── Médicos de banco (cadastro) ──
  function medicos() { try { return JSON.parse(store.getItem('bum_medicos') || '{}') || {}; } catch (e) { return {}; } }
  function gravarMedicos(m) { store.setItem('bum_medicos', JSON.stringify(m)); }
  function listaMedicos(soAtivos) { var m = medicos(); return Object.keys(m).map(function (id) { return Object.assign({ id: id }, m[id]); }).filter(function (x) { return x.nome && !x.apagado && (!soAtivos || x.ativo !== false); }).sort(function (a, b) { return (a.esp || '').localeCompare(b.esp || '', 'pt') || a.nome.localeCompare(b.nome, 'pt'); }); }
  function enviarMedico(id) {
    var m = medicos()[id]; if (!m || typeof window.zeloQueueWrite !== 'function' || bloqueado()) return;
    window.zeloQueueWrite(FB_MED + '/' + id, m).catch(function () {});
  }
  function aplicarMedicosRemotos(todos) {
    if (!todos || typeof todos !== 'object') return 0;
    var m = medicos(), n = 0;
    Object.keys(todos).forEach(function (id) { var r = todos[id]; if (!r || !r.nome) return; var l = m[id]; if (!l || (Number(r.ts) || 0) > (Number(l.ts) || 0)) { m[id] = r; n++; } });
    Object.keys(m).forEach(function (id) { if (!todos[id]) enviarLater.push(id); });
    if (n) gravarMedicos(m);
    return n;
  }
  var enviarLater = [];
  // ── Hospitais registados (unidades de origem/destino das transferências) ──
  function hospitais() { try { return JSON.parse(store.getItem('bum_hospitais') || '{}') || {}; } catch (e) { return {}; } }
  function gravarHospitais(m) { store.setItem('bum_hospitais', JSON.stringify(m)); }
  function listaHospitais(tipo) { var m = hospitais(); return Object.keys(m).map(function (id) { return Object.assign({ id: id }, m[id]); }).filter(function (x) { return x.nome && !x.apagado && (!tipo || x.tipo === tipo); }).sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); }); }
  function enviarHospital(id) { var m = hospitais()[id]; if (!m || typeof window.zeloQueueWrite !== 'function' || bloqueado()) return; window.zeloQueueWrite(FB_UN + '/' + id, m).catch(function () {}); }
  function aplicarHospitaisRemotos(todos) {
    var m = hospitais(), n = 0, faltam = [];
    if (todos && typeof todos === 'object') Object.keys(todos).forEach(function (id) { var r = todos[id]; if (!r || !r.nome) return; var l = m[id]; if (!l || (Number(r.ts) || 0) > (Number(l.ts) || 0)) { m[id] = r; n++; } });
    Object.keys(m).forEach(function (id) { if (!todos || !todos[id]) faltam.push(id); });
    if (n) gravarHospitais(m);
    faltam.forEach(enviarHospital);
    return n;
  }
  function registarHospital(nome, tipo) {
    var m = hospitais(), fixas = (tipo === 'rec' ? UN_REC : UN_EF).map(chaveNome);
    if (fixas.indexOf(chaveNome(nome)) >= 0 || Object.keys(m).some(function (id) { return !m[id].apagado && m[id].tipo === tipo && chaveNome(m[id].nome) === chaveNome(nome); })) return false;
    var id = 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    m[id] = { nome: nome, tipo: tipo, ts: Date.now(), criadoPor: quem().nome || null };
    gravarHospitais(m); enviarHospital(id); return true;
  }
  function unidadesFixas(chave) {
    if (chave === 'transfRec') return UN_REC.concat(listaHospitais('rec').map(function (x) { return x.nome; }));
    if (chave === 'transfEf') return UN_EF.concat(listaHospitais('ef').map(function (x) { return x.nome; }));
    return ESP_TRANSF;
  }

  // ── Estado do ecrã ──
  var cur = null, base = null, baseTs = {}, dataAtual = null, sujo = false, tAuto = null, ultimoEnvio = {}, cancelarEscuta = null;
  function abrirDia(d) {
    if (d > hojeISO()) { toast('Ainda não é possível preencher o movimento de ' + fmtD(d) + '.', 'erro'); var di = $('bu-data'); if (di && dataAtual) di.value = dataAtual; return; }
    if (sujo && dataAtual) gravar(true);
    dataAtual = d; try { sessionStorage.setItem('bu_dia', d); } catch (e) {}
    var rec = lerRegisto(d);
    if (rec) { cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d); baseTs = tsDoRegisto(rec); }
    else {
      cur = vazio(d); base = clone(cur); baseTs = {};
      // Nº de camas e responsável: os do último dia preenchido (editáveis).
      var ant = datasGuardadas().filter(function (x) { return x < d; }).pop();
      if (ant) { var a = lerRegisto(ant).snapshot; cur.camas = { soh: a.camas && a.camas.soh, som: a.camas && a.camas.som }; }
    }
    sujo = false;
    var di2 = $('bu-data'); if (di2) di2.value = d;
    var dl = $('bu-dia-longo'); if (dl) { var dt = new Date(d + 'T00:00:00'); var tx = dt.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); dl.textContent = tx.charAt(0).toUpperCase() + tx.slice(1); }
    desenharRegisto(); mostrarAutor(rec); escutarDia(d);
  }
  function mostrarAutor(rec) {
    var el = $('bu-autor'); if (!el) return;
    if (rec && rec.criadoPor && rec.criadoPor.nome) { var h = new Date(Number(rec.savedAt) || Date.now()); el.innerHTML = 'Última gravação: <b>' + esc(rec.criadoPor.nome) + '</b> às ' + pad(h.getHours()) + ':' + pad(h.getMinutes()); }
    else el.textContent = rec ? 'Guardado neste computador' : 'Dia ainda não guardado';
    estado(rec ? 'Guardado' : 'Dia ainda não guardado', rec ? 'ok' : 'pend');
  }
  function estado(txt, tipo) { var el = $('bu-estado'); if (el) { el.textContent = txt; el.dataset.tipo = tipo || ''; } }

  // ── Registo diário ──
  function inp(path, v, extra) { return '<input type="number" min="0" inputmode="numeric" data-p="' + path + '" value="' + (v == null ? '' : esc(v)) + '" placeholder="—"' + (extra || '') + '>'; }
  function tot(id, v) { return '<output id="' + id + '">' + n0(v) + '</output>'; }
  var dobradas = {};
  function cartao(n, id, titulo, corpo, sub) {
    return '<section class="bu-sec bu-fsec' + (dobradas[id] ? ' dobrada' : '') + '" id="sec-' + id + '"><header class="bu-sh"><i>' + n + '</i><div class="bu-sht"><h3>' + esc(titulo) + '</h3>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><span class="bu-res" id="res-' + id + '"></span>' +
      '<button type="button" class="bu-dob" data-dobrar="' + id + '" title="' + (dobradas[id] ? 'Abrir' : 'Recolher') + '" aria-expanded="' + (dobradas[id] ? 'false' : 'true') + '">' + svg(IC.dobrar) + '</button></header>' +
      '<div class="bu-corpo">' + corpo + '<div class="bu-aviso" id="av-' + id + '" hidden></div></div></section>';
  }
  function tabelaUnidades(chave, fixas, rotulo) {
    fixas = unidadesFixas(chave);
    var o = cur[chave] || {}, ks = fixas.map(chaveNome);
    var itens = fixas.map(function (u) { var k = chaveNome(u); return { k: k, nome: u, v: o[k] && o[k].n, extra: false }; });
    Object.keys(o).forEach(function (k) { if (ks.indexOf(k) < 0 && o[k] && o[k].nome) itens.push({ k: k, nome: o[k].nome, v: o[k].n, extra: true }); });
    // os que têm casos primeiro (ordem do modelo dentro de cada grupo)
    itens = itens.filter(function (x) { return num(x.v) > 0; }).concat(itens.filter(function (x) { return !(num(x.v) > 0); }));
    var esp = chave === 'transfEsp';
    var topo = esp ? '<div class="bu-add bu-busca"><input type="text" placeholder="Outra especialidade…" data-addnome="' + chave + '"><button type="button" class="bu-btn sec" data-add="' + chave + '">+ Adicionar</button></div>'
      : '<div class="bu-add bu-busca"><label class="bu-bin">' + svg(IC.busca) + '<input type="text" placeholder="Procurar ou registar hospital…" data-addnome="' + chave + '" data-filtro="' + chave + '" autocomplete="off"></label>' +
        '<label class="bu-sw"><input type="checkbox" data-socasos="' + chave + '"><i></i>Só com casos</label><button type="button" class="bu-btn sec" data-add="' + chave + '">+ Registar hospital</button></div>';
    return topo + '<div class="bu-uns" id="uns-' + chave + '">' + itens.map(function (x) {
      return '<div class="bu-un' + (num(x.v) > 0 ? ' on' : '') + '" data-un="' + esc(chaveNome(x.nome).replace(/_/g, ' ')) + '"><span title="' + esc(x.nome) + '">' + esc(x.nome) + '</span>' + (x.extra ? '<button type="button" class="bu-x" data-rem="' + chave + '.' + x.k + '" title="Remover deste dia">×</button>' : '') + inp(chave + '.' + x.k + '.n', x.v, ' data-nome="' + esc(x.nome) + '"') + '</div>';
    }).join('') + '</div><p class="bu-vazio bu-nada" id="nada-' + chave + '" hidden>Nenhum hospital com esse nome — carregue em «+ Registar hospital» para o acrescentar.</p>' +
      '<p class="bu-tot-linha">' + rotulo + ' · total ' + tot('tot-' + chave, somaO(o)) + '</p>';
  }
  var selEsp = {};
  function tabelaTransf(chave) {
    var rec = chave === 'transfRec', o = cur[chave] || {}, l = linhasTr(o), hs = unidadesFixas(chave), rotU = rec ? 'Unidade de origem' : 'Unidade de destino';
    var add = '<div class="bu-add bu-trf-add"><label class="bu-bin">' + svg(IC.busca) + '<input type="text" list="dl-' + chave + '" placeholder="' + rotU + ' — procurar ou escrever" data-addnome="' + chave + '" autocomplete="off" aria-label="' + rotU + '"></label>' +
      '<datalist id="dl-' + chave + '">' + hs.map(function (h) { return '<option value="' + esc(h) + '">'; }).join('') + '</datalist>' +
      '<select data-addesp="' + chave + '" aria-label="Especialidade"><option value="">Especialidade…</option>' + ESP_IDADE.map(function (e) { return '<option value="' + e[0] + '"' + (selEsp[chave] === e[0] ? ' selected' : '') + '>' + e[1] + '</option>'; }).join('') + '</select>' +
      '<input type="number" min="1" inputmode="numeric" class="bu-qt2" placeholder="N.º" data-addn="' + chave + '" aria-label="Número de doentes"><button type="button" class="bu-btn" data-add="' + chave + '">+ Adicionar</button></div>';
    var tab = l.length ? '<div class="bu-wrap"><table class="bu-tab bu-trf"><thead><tr><th>' + rotU + '</th><th>Especialidade</th><th>N.º</th><th></th></tr></thead><tbody>' + l.map(function (x) {
      var path = x.esp ? chave + '.' + x.k + '.e.' + x.esp : chave + '.' + x.k + '.n', sem = !x.esp || x.esp === 'sem';
      var tag = sem ? '<span class="bu-tag sem">sem especialidade</span>' : eClinica(x.esp) ? '<span class="bu-tag cl">clínica</span>' : '<span class="bu-tag ci">cirúrgica</span>';
      return '<tr><td>' + esc(x.nome) + '</td><td>' + (sem ? '' : esc(espNome(x.esp)) + ' ') + tag + '</td><td>' + inp(path, x.n, ' data-nome="' + esc(x.nome) + '"') + '</td><td><button type="button" class="bu-x" data-remtr="' + path + '" title="Remover" aria-label="Remover">×</button></td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="bu-vazio">Ainda sem transferências ' + (rec ? 'recebidas' : 'efectuadas') + ' neste dia.</p>';
    return add + tab + '<p class="bu-tot-linha">' + (rec ? 'Recebidas' : 'Efectuadas') + ' · total ' + tot('tot-' + chave, somaO(o)) + ' · clínica ' + tot('trc-' + chave, trGrupo(o, true)) + ' · cirúrgica ' + tot('trg-' + chave, trGrupo(o, false)) + '</p>';
  }
  function filtrar(chave) {
    var q = document.querySelector('[data-filtro="' + chave + '"]'), so = document.querySelector('[data-socasos="' + chave + '"]'), box = $('uns-' + chave); if (!box) return;
    var t = chaveNome(q && q.value || '').replace(/_/g, ' ').replace(/^x$/, ''), vis = 0;
    Array.prototype.forEach.call(box.querySelectorAll('.bu-un'), function (u) {
      var v = num(u.querySelector('input').value), ok = (!t || u.dataset.un.indexOf(t) >= 0) && (!(so && so.checked) || v > 0);
      u.hidden = !ok; if (ok) vis++;
    });
    var nd = $('nada-' + chave); if (nd) nd.hidden = !(t && !vis);
  }
  var selDiag = {};
  function sel(ch) { return selDiag[ch] || { sx: 'm', fx: '0' }; }
  function atalhos(chave) {
    if (!dataAtual) return '';
    var mes = dataAtual.slice(0, 7), c = {}, ja = {}; Object.keys(cur[chave] || {}).forEach(function (k) { ja[chaveNome(nomeDiag((cur[chave][k] || {}).nome))] = 1; });
    datasGuardadas().filter(function (d) { return d.slice(0, 7) === mes && d !== dataAtual; }).forEach(function (d) {
      var sn = lerRegisto(d).snapshot[chave] || {}; lista(sn).forEach(function (x) { var nm = nomeDiag(x.nome), k = chaveNome(nm); if (ja[k]) return; c[k] = c[k] || { nome: nm, cid: x.cid || cidDe(nm), n: 0 }; c[k].n += x.n || 1; });
    });
    var l = Object.keys(c).map(function (k) { return c[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8);
    if (!l.length) return '';
    return '<div class="bu-lab">Mais usados este mês — um clique escolhe</div><div class="bu-atalhos">' + l.map(function (x) { return '<button type="button" data-atalho="' + chave + '" data-nome="' + esc(x.nome) + '" data-cid="' + esc(x.cid || '') + '">+ ' + esc(x.nome) + (x.cid ? ' <small>' + esc(x.cid) + '</small>' : '') + '</button>'; }).join('') + '</div>';
  }
  function colTot(o, c) { return Object.keys(o || {}).reduce(function (a, k) { return a + num(o[k] && o[k].g && o[k].g[c]); }, 0); }
  function tabelaDiag(chave, max, rot) {
    var o = cur[chave], l = lista(o);
    var cab = '<thead><tr><th rowspan="2">N.º</th><th rowspan="2">CID</th><th rowspan="2" class="bu-dnome">Diagnóstico</th>' + FX.map(function (f) { return '<th colspan="2" class="bu-fx">' + f + ' anos</th>'; }).join('') + '<th rowspan="2">' + rot + '</th></tr><tr class="bu-sx">' + FX.map(function () { return '<th>M</th><th>F</th>'; }).join('') + '</tr></thead>';
    var linhas = l.map(function (x, i) {
      return '<tr><td class="n">' + (i + 1) + '</td><td class="bu-cidc"><input type="text" class="bu-cid" data-txt="' + chave + '.' + x.k + '.cid" data-cid-busca="codigo" autocomplete="off" value="' + esc(x.cid) + '" placeholder="CID"></td><td class="bu-dnome">' + esc(x.nome) + ' <button type="button" class="bu-x" data-rem="' + chave + '.' + x.k + '" title="Remover">×</button></td>' +
        GCOL.map(function (c) { return '<td class="g ' + c[0] + '">' + inp(chave + '.' + x.k + '.g.' + c, x.g[c]) + '</td>'; }).join('') +
        '<td class="t">' + tot('dt-' + chave + '-' + x.k, x.n) + '</td></tr>';
    }).join('');
    var pe = '<tfoot><tr><td colspan="3">Total</td>' + GCOL.map(function (c) { return '<td class="t">' + tot('dc-' + chave + '-' + c, colTot(o, c)) + '</td>'; }).join('') + '<td class="t">' + tot('tot-' + chave, somaO(o)) + '</td></tr></tfoot>';
    return (l.length ? '<div class="bu-wrap"><table class="bu-tab bu-grade bu-diag">' + cab + '<tbody>' + linhas + '</tbody>' + pe + '</table></div>' : '<p class="bu-vazio">Ainda sem diagnósticos.</p>') +
      (l.length < max || true ? atalhos(chave) + '<div class="bu-add bu-add-diag"><input type="text" placeholder="Diagnóstico — nome, abreviatura ou CID…" data-cid-busca="nome" autocomplete="off" data-addnome="' + chave + '"><input type="text" class="bu-qt" placeholder="CID" data-cid-busca="codigo" autocomplete="off" data-addcid="' + chave + '">' +
        '<select data-addsx="' + chave + '" aria-label="Género"><option value="m"' + (sel(chave).sx === 'm' ? ' selected' : '') + '>Masculino</option><option value="f"' + (sel(chave).sx === 'f' ? ' selected' : '') + '>Feminino</option></select>' +
        '<select data-addfx="' + chave + '" aria-label="Faixa etária">' + FX.map(function (f, i) { return '<option value="' + i + '"' + (sel(chave).fx === String(i) ? ' selected' : '') + '>' + f + ' anos</option>'; }).join('') + '</select>' +
        '<input type="number" min="1" inputmode="numeric" class="bu-qt2" placeholder="N.º de casos" data-addn="' + chave + '"><button type="button" class="bu-btn" data-add="' + chave + '">+ Adicionar</button></div>' +
        '<p class="bu-nota">Escolha o diagnóstico, o género, a faixa etária e o n.º de casos, e carregue em Enter. Se o diagnóstico já estiver na lista, os casos somam-se. Também pode corrigir os números diretamente na tabela.' + (l.length >= max ? ' (O modelo pede os ' + max + ' principais.)' : '') + '</p>' : '');
  }
  function semAcento(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function selecionadosHTML(eq) {
    var m = medicos(), ids = Object.keys(eq || {}).filter(function (k) { return eq[k] && m[k]; });
    if (!ids.length) return '<span class="bu-eq-semnada">Nenhum médico escolhido para este dia.</span>';
    return ids.map(function (id) { return '<span class="bu-eq-esc"><b>' + esc(m[id].nome) + '</b> · ' + esc(m[id].esp || 'Outra') + '<button type="button" data-eqrem="' + id + '" title="Retirar do dia" aria-label="Retirar ' + esc(m[id].nome) + '">×</button></span>'; }).join('');
  }
  function desenharRegisto() {
    var r = cur, h = '';
    // Equipa de banco do dia
    var meds = listaMedicos(true), eq = r.equipa || {};
    var porEsp = {}; meds.forEach(function (m) { (porEsp[m.esp || 'Outra'] = porEsp[m.esp || 'Outra'] || []).push(m); });
    // Campo de pesquisa + lista de todos os médicos cadastrados (com a especialidade).
    var ordem = meds.slice().sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt'); });
    h += cartao(svg(IC.equipa), 'equipa', 'Equipa de banco do dia', meds.length ?
      '<div class="bu-eq-sel" id="bu-eq-sel">' + selecionadosHTML(eq) + '</div>' +
      '<label class="bu-eq-busca"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
        '<input type="search" id="bu-eq-q" autocomplete="off" placeholder="Pesquisar médico — nome ou especialidade" aria-label="Pesquisar médico de banco"></label>' +
      '<div class="bu-eq-lista" id="bu-eq-lista">' + ordem.map(function (m) {
        return '<label class="bu-medlin' + (eq[m.id] ? ' on' : '') + '" data-busca="' + esc(semAcento(m.nome + ' ' + (m.esp || ''))) + '"><input type="checkbox" data-eq="' + m.id + '"' + (eq[m.id] ? ' checked' : '') + '><i></i><b>' + esc(m.nome) + '</b><span>' + esc(m.esp || 'Outra') + '</span></label>';
      }).join('') + '<p class="bu-vazio" id="bu-eq-nada" hidden>Nenhum médico encontrado.</p></div>' +
      '<p class="bu-nota">' + Object.keys(eq).filter(function (k) { return eq[k]; }).length + ' médico(s) de banco neste dia.</p>'
      : '<p class="bu-vazio">Ainda não há médicos cadastrados. <button type="button" class="bu-btn sec" data-vai="medicos">Cadastrar médicos</button></p>', 'pesquise e marque quem fez o banco neste dia');
    // 1 Triagem
    var t1 = '<div class="bu-wrap"><table class="bu-tab bu-grade"><thead><tr><th></th>' + ESP_TRI.map(function (e) { return '<th>' + e[1] + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody>' +
      CORES.map(function (c) { return '<tr class="bu-lcor" style="--c:' + c[2] + '"><th class="bu-cor"><i></i>' + c[1] + '</th>' + ESP_TRI.map(function (e) { return '<td>' + inp('triagem.' + c[0] + '.' + e[0], r.triagem[c[0]][e[0]]) + '</td>'; }).join('') + '<td class="t">' + tot('tri-c-' + c[0], totTriCor(r, c[0])) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>Total</td>' + ESP_TRI.map(function (e) { return '<td class="t">' + tot('tri-e-' + e[0], totTriEsp(r, e[0])) + '</td>'; }).join('') + '<td class="t">' + tot('tri-tot', totTri(r)) + '</td></tr></tfoot></table></div>';
    h += cartao(1, 'triagem', 'Observados por triagem de Manchester', t1, 'por especialidade');
    // 2 Internamentos
    var t2 = '<div class="bu-wrap"><table class="bu-tab bu-grade"><thead><tr><th></th>' + ESP_INT.map(function (e) { return '<th>' + e[1] + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody>' +
      LIN_INT.map(function (l) { return '<tr><th>' + l[1] + '</th>' + ESP_INT.map(function (e) { return '<td>' + inp('intern.' + l[0] + '.' + e[0], r.intern[l[0]][e[0]]) + '</td>'; }).join('') + '<td class="t">' + tot('int-' + l[0], totInt(r, l[0])) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    h += cartao(2, 'intern', 'Internamentos, óbitos e verificações por especialidade', t2);
    // 3 Camas
    var t3 = '<div class="bu-duas"><div class="bu-wrap"><table class="bu-tab bu-grade"><thead><tr><th></th><th>SOH</th><th>SOM</th><th>Total</th></tr></thead><tbody>' +
      '<tr><th>N.º de camas</th><td>' + inp('camas.soh', r.camas.soh) + '</td><td>' + inp('camas.som', r.camas.som) + '</td><td class="t">' + tot('camas-tot', num(r.camas.soh) + num(r.camas.som)) + '</td></tr>' +
      '<tr><th>Existência de pacientes no banco</th><td>' + inp('exist.soh', r.exist.soh) + '</td><td>' + inp('exist.som', r.exist.som) + '</td><td class="t">' + tot('exist-tot', num(r.exist.soh) + num(r.exist.som)) + '</td></tr></tbody></table></div>' +
      '<label class="bu-campo"><span>N.º de pacientes na pequena cirurgia</span>' + inp('pequenaCirurgia', r.pequenaCirurgia) + '</label></div>';
    h += cartao(3, 'camas', 'Camas e existência de pacientes no banco', t3);
    // 4 Idade + movimento
    var t4a = '<table class="bu-tab bu-grade"><thead><tr><th>N.º</th><th>Especialidade</th><th>Menor de 15 anos</th><th>15 anos e mais</th><th>Total</th></tr></thead><tbody>' +
      ESP_IDADE.map(function (e, i) { return '<tr><td class="n">' + (i + 1) + '</td><th>' + e[1] + '</th><td>' + inp('idade.' + e[0] + '.menor', r.idade[e[0]].menor) + '</td><td>' + inp('idade.' + e[0] + '.maior', r.idade[e[0]].maior) + '</td><td class="t">' + tot('id-' + e[0], num(r.idade[e[0]].menor) + num(r.idade[e[0]].maior)) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td colspan="2">Total geral</td><td class="t">' + tot('id-menor', totIdade(r, 'menor')) + '</td><td class="t">' + tot('id-maior', totIdade(r, 'maior')) + '</td><td class="t">' + tot('id-tot', totIdade(r, 'menor') + totIdade(r, 'maior')) + '</td></tr></tfoot></table>';
    var au = movAuto(r), ro = function (m) { return au[m] ? ' readonly class="bu-auto" title="' + ORIGEM_MOV[m] + '"' : ''; };
    var t4b = '<table class="bu-tab bu-grade"><thead><tr><th>N.º</th><th>Movimento</th><th>Urgência médica (clínica)</th><th>Urgência cirúrgica</th><th>Total</th></tr></thead><tbody>' +
      MOV.map(function (m, i) { return '<tr><td class="n">' + (i + 1) + '</td><th>' + m[1] + '</th><td>' + inp('mov.' + m[0] + '.medica', r.mov[m[0]].medica, ro(m[0])) + '</td><td>' + inp('mov.' + m[0] + '.cirurgica', r.mov[m[0]].cirurgica, ro(m[0])) + '</td><td class="t">' + tot('mov-' + m[0], totMov(r, m[0])) + '</td></tr>'; }).join('') + '</tbody></table>';
    h += cartao(4, 'idade', 'Doentes atendidos por especialidade e faixa etária · Movimento do banco de urgência', '<div class="bu-duas"><div class="bu-wrap">' + t4a + '</div><div class="bu-wrap">' + t4b + '<p class="bu-nota">Doentes observados, transferidos para internamento e falecidos preenchem-se sozinhos a partir da triagem de Manchester e dos internados e óbitos por especialidade: <b>clínica</b> = Medicina; <b>cirúrgica</b> = Cirurgia, Maxilo-facial, Neurocirurgia, Oftalmologia e Ortotraumatologia.</p></div></div>');
    // 5 Sinistralidade
    h += cartao(5, 'sinis', 'Doentes atendidos por sinistralidade', '<div class="bu-mos">' + SINIS.map(function (s) {
      return '<div class="bu-ti' + (num(r.sinis[s[0]]) > 0 ? ' on' : '') + '" id="ti-' + s[0] + '">' + svg(IC_SIN[s[0]], 'bu-tic') + '<span>' + s[1] + '</span><div class="bu-st"><button type="button" data-passo="sinis.' + s[0] + '" data-d="-1" aria-label="Menos">−</button>' + inp('sinis.' + s[0], r.sinis[s[0]], ' aria-label="' + s[1] + '"') + '<button type="button" data-passo="sinis.' + s[0] + '" data-d="1" aria-label="Mais">+</button></div></div>';
    }).join('') + '</div><p class="bu-tot-linha">Total: ' + tot('sinis-tot', somaO(r.sinis)) + '</p>');
    // 6 Transferências
    h += cartao(6, 'transf', 'Transferências recebidas e efectuadas', '<div class="bu-duas"><div><div class="bu-lab">Recebidas — de outros hospitais</div>' + tabelaTransf('transfRec') + '</div><div><div class="bu-lab">Efectuadas — para outros hospitais</div>' + tabelaTransf('transfEf') + '<div class="bu-lab" style="margin-top:18px">Transferências por especialidade</div>' + tabelaUnidades('transfEsp', ESP_TRANSF, 'Por especialidade') + '</div></div>' +
      '<p class="bu-nota">Escolha a unidade, a especialidade e o n.º de doentes e carregue em «+ Adicionar» (ou Enter). Uma unidade nova fica registada para os dias seguintes. Quando todas as transferências do dia têm especialidade, o movimento («Vindos de outros hospitais» e «Transferidos para outras unidades») e as transferências por especialidade preenchem-se sozinhos: clínica = Medicina; cirúrgica = restantes especialidades.</p>', 'cada transferência com a unidade e a especialidade');
    // 7 e 8 Diagnósticos
    h += cartao(7, 'diag', '20 principais diagnósticos dos observados', tabelaDiag('diag', 20, 'N.º de casos'));
    h += cartao(8, 'diagObitos', '10 principais diagnósticos dos óbitos', tabelaDiag('diagObitos', 10, 'N.º de óbitos'));
    $('bu-form').innerHTML = h;
    movAutoEcra($('bu-form'));
    verificar(); progresso();
  }
  function definir(path, valor) {
    var p = path.split('.'), o = cur;
    for (var i = 0; i < p.length - 1; i++) { if (o[p[i]] == null || typeof o[p[i]] !== 'object') o[p[i]] = {}; o = o[p[i]]; }
    o[p[p.length - 1]] = valor;
  }
  function atualizarTotais() {
    var r = cur, s = function (id, v) { var el = $(id); if (el) el.textContent = n0(v); };
    CORES.forEach(function (c) { s('tri-c-' + c[0], totTriCor(r, c[0])); }); ESP_TRI.forEach(function (e) { s('tri-e-' + e[0], totTriEsp(r, e[0])); }); s('tri-tot', totTri(r));
    LIN_INT.forEach(function (l) { s('int-' + l[0], totInt(r, l[0])); });
    s('camas-tot', num(r.camas.soh) + num(r.camas.som)); s('exist-tot', num(r.exist.soh) + num(r.exist.som));
    ESP_IDADE.forEach(function (e) { s('id-' + e[0], num(r.idade[e[0]].menor) + num(r.idade[e[0]].maior)); }); s('id-menor', totIdade(r, 'menor')); s('id-maior', totIdade(r, 'maior')); s('id-tot', totIdade(r, 'menor') + totIdade(r, 'maior'));
    MOV.forEach(function (m) { s('mov-' + m[0], totMov(r, m[0])); });
    s('sinis-tot', somaO(r.sinis)); ['transfRec', 'transfEf', 'transfEsp', 'diag', 'diagObitos'].forEach(function (k) { s('tot-' + k, somaO(r[k])); });
    ['transfRec', 'transfEf'].forEach(function (k) { s('trc-' + k, trGrupo(r[k], true)); s('trg-' + k, trGrupo(r[k], false)); });
    ['diag', 'diagObitos'].forEach(function (ch) { Object.keys(r[ch] || {}).forEach(function (k) { s('dt-' + ch + '-' + k, totD(r[ch][k])); }); GCOL.forEach(function (c) { s('dc-' + ch + '-' + c, colTot(r[ch], c)); }); });
    SINIS.forEach(function (x) { var t = $('ti-' + x[0]); if (t) t.classList.toggle('on', num(r.sinis[x[0]]) > 0); });
    verificar(); progresso();
  }
  function verificar() {
    var r = cur, av = [], tri = totTri(r), idade = totIdade(r, 'menor') + totIdade(r, 'maior'), obs = totMov(r, 'observados');
    var A = function (sec, t, ir, irTxt) { av.push({ sec: sec, t: t, ir: ir, irTxt: irTxt }); };
    if (tri && obs && tri !== obs) A('triagem', 'Observados por triagem <b>' + tri + '</b> ≠ doentes observados no movimento <b>' + obs + '</b>', 'idade', 'ir para o movimento');
    if (tri && idade && tri !== idade) A('triagem', 'Observados por triagem <b>' + tri + '</b> ≠ total por faixa etária <b>' + idade + '</b>', 'idade', 'ir para a faixa etária');
    var ob1 = totInt(r, 'obitos'), ob2 = totMov(r, 'falecidos');
    if ((ob1 || ob2) && ob1 !== ob2) A('intern', 'Óbitos por especialidade <b>' + ob1 + '</b> ≠ falecidos no movimento <b>' + ob2 + '</b>', 'idade', 'ir para o movimento');
    var ex = num(r.exist.soh) + num(r.exist.som), cm = num(r.camas.soh) + num(r.camas.som);
    if (cm && ex > cm) A('camas', 'Existência no banco <b>' + ex + '</b> maior do que o número de camas <b>' + cm + '</b>');
    var dOb = somaO(r.diagObitos); if (dOb && ob2 && dOb !== ob2) A('diagObitos', 'Casos nos diagnósticos dos óbitos <b>' + dOb + '</b> ≠ falecidos no movimento <b>' + ob2 + '</b>', 'idade', 'ir para o movimento');
    NOMES_SEC.forEach(function (sx) {
      var el = $('av-' + sx[0]); if (!el) return;
      var meus = av.filter(function (a) { return a.sec === sx[0]; });
      el.hidden = !meus.length;
      el.innerHTML = meus.map(function (a) { return '<div>' + svg(IC.aviso) + '<span>' + a.t + (a.ir ? ' — <button type="button" class="bu-ir" data-ir-sec="' + a.ir + '">' + a.irTxt + '</button>' : '') + '</span></div>'; }).join('');
    });
    var an = $('bu-avisos-n'); if (an) { an.textContent = av.length ? av.length + ' aviso(s)' : 'Tudo coerente'; an.dataset.ok = av.length ? '0' : '1'; }
    return av;
  }
  function preenchida(id) {
    var r = cur;
    switch (id) {
      case 'equipa': return Object.keys(r.equipa || {}).some(function (k) { return r.equipa[k]; });
      case 'triagem': return totTri(r) > 0; case 'intern': return LIN_INT.some(function (l) { return totInt(r, l[0]) > 0; });
      case 'camas': return num(r.exist.soh) + num(r.exist.som) + num(r.pequenaCirurgia) > 0 || r.exist.soh === 0 || r.exist.som === 0;
      case 'idade': return totIdade(r, 'menor') + totIdade(r, 'maior') + MOV.reduce(function (a, m) { return a + totMov(r, m[0]); }, 0) > 0;
      case 'sinis': return somaO(r.sinis) > 0; case 'transf': return somaO(r.transfRec) + somaO(r.transfEf) + somaO(r.transfEsp) > 0;
      case 'diag': return lista(r.diag).length > 0; case 'diagObitos': return lista(r.diagObitos).length > 0;
    }
    return false;
  }
  var NOMES_SEC = [['equipa', 'Equipa de banco'], ['triagem', 'Observados por triagem'], ['intern', 'Internamentos e óbitos'], ['camas', 'Camas e existência'], ['idade', 'Faixa etária e movimento'], ['sinis', 'Sinistralidade'], ['transf', 'Transferências'], ['diag', 'Diagnósticos'], ['diagObitos', 'Diagnósticos dos óbitos']];
  function resumoSec(id) {
    var r = cur;
    switch (id) {
      case 'equipa': var nm = Object.keys(r.equipa || {}).filter(function (k) { return r.equipa[k]; }).map(function (k) { var m = medicos()[k]; return m ? m.nome : null; }).filter(Boolean); return nm.length ? esc(nm.join(' · ')) : 'ninguém marcado';
      case 'triagem': return 'Total <b>' + n0(totTri(r)) + '</b>';
      case 'intern': return 'Internados <b>' + n0(totInt(r, 'internados')) + '</b> · Óbitos <b>' + n0(totInt(r, 'obitos')) + '</b> · Verificações <b>' + n0(totInt(r, 'verificacoes')) + '</b>';
      case 'camas': return 'Existência <b>' + n0(num(r.exist.soh) + num(r.exist.som)) + '/' + n0(num(r.camas.soh) + num(r.camas.som)) + '</b> · Pequena cirurgia <b>' + n0(r.pequenaCirurgia) + '</b>';
      case 'idade': return 'Observados <b>' + n0(totMov(r, 'observados')) + '</b> · Altas <b>' + n0(totMov(r, 'altas')) + '</b>';
      case 'sinis': return 'Total <b>' + n0(somaO(r.sinis)) + '</b>';
      case 'transf': return 'Recebidas <b>' + n0(somaO(r.transfRec)) + '</b> · Efectuadas <b>' + n0(somaO(r.transfEf)) + '</b>';
      case 'diag': case 'diagObitos': return n0(lista(r[id]).length) + ' diagnóstico(s) · <b>' + n0(somaO(r[id])) + '</b> ' + (id === 'diag' ? 'casos' : 'óbitos');
    }
    return '';
  }
  function progresso() {
    var feitas = 0;
    NOMES_SEC.forEach(function (sx) { var ok = preenchida(sx[0]); if (ok) feitas++; var sec = $('sec-' + sx[0]); if (sec) sec.classList.toggle('feita', ok); var rs = $('res-' + sx[0]); if (rs) rs.innerHTML = resumoSec(sx[0]); });
    var sg = $('bu-segs'); if (sg) sg.innerHTML = NOMES_SEC.map(function (sx) { return '<button type="button" data-ir-sec="' + sx[0] + '" class="' + (preenchida(sx[0]) ? 'ok' : '') + '" title="' + sx[1] + '"></button>'; }).join('');
    var kp = $('bu-rkp'), r = cur;
    if (kp && r) kp.innerHTML = '<div><b>' + n0(totTri(r) || totMov(r, 'observados')) + '</b><small>Observados</small></div><div><b>' + n0(totInt(r, 'internados')) + '</b><small>Internados</small></div><div class="r"><b>' + n0(totInt(r, 'obitos') || totMov(r, 'falecidos')) + '</b><small>Óbitos</small></div>' +
      '<div><b>' + n0(num(r.exist.soh) + num(r.exist.som)) + '/' + n0(num(r.camas.soh) + num(r.camas.som)) + '</b><small>Existência/camas</small></div><div class="v"><b>' + feitas + ' de ' + NOMES_SEC.length + '</b><small>Secções</small></div>';
    var el = $('bu-seccoes');
    if (!el) { NOMES_SEC.forEach(function (s) { var sec = $('sec-' + s[0]); if (sec) sec.classList.toggle('feita', preenchida(s[0])); }); return; }
    var feitas = 0, li = NOMES_SEC.map(function (s) { var ok = preenchida(s[0]); if (ok) feitas++; var sec = $('sec-' + s[0]); if (sec) sec.classList.toggle('feita', ok); return '<button type="button" data-ir-sec="' + s[0] + '" class="' + (ok ? 'feita' : '') + '"><i></i>' + s[1] + '</button>'; }).join('');
    el.innerHTML = '<h4>Secções do relatório</h4><div class="bu-prog"><div><span>Preenchido</span><b>' + feitas + ' de ' + NOMES_SEC.length + '</b></div><div class="barra"><i style="width:' + Math.round(feitas / NOMES_SEC.length * 100) + '%"></i></div></div>' + li;
  }
  function ligarEventos() {
    var raiz = $('bu-form');
    raiz.addEventListener('input', function (e) {
      var el = e.target;
      if (el.id === 'bu-eq-q') {   // pesquisa de médicos: só filtra a lista (não altera o registo)
        var q = semAcento(el.value).trim(), n = 0;
        Array.prototype.forEach.call(raiz.querySelectorAll('#bu-eq-lista .bu-medlin'), function (l) { var ok = !q || q.split(/\s+/).every(function (p) { return l.dataset.busca.indexOf(p) >= 0; }); l.hidden = !ok; if (ok) n++; });
        var nd = raiz.querySelector('#bu-eq-nada'); if (nd) nd.hidden = n > 0;
        return;
      }
      if (el.dataset.p) {
        var p = el.dataset.p, v = el.value === '' ? null : num(el.value);
        if (/^(transfRec|transfEf|transfEsp|diag|diagObitos)\./.test(p)) {
          var pp = p.split('.'); if (!cur[pp[0]][pp[1]]) cur[pp[0]][pp[1]] = { nome: el.dataset.nome || pp[1], n: null };
          var ob = cur[pp[0]][pp[1]];
          if (pp[2] === 'g') { ob.g = ob.g || {}; ob.g[pp[3]] = v; ob.n = temG(ob.g) ? somaG(ob.g) : null; }
          else if (pp[2] === 'e') { ob.e = ob.e || {}; ob.e[pp[3]] = v; ob.n = temE(ob) ? somaE(ob.e) : null; }
          else ob.n = v;
        }
        else definir(p, v);
        if (/^(triagem\.|intern\.(obitos|internados)\.|transfRec\.|transfEf\.)/.test(p)) movAutoEcra(raiz);
        atualizarTotais(); mudou();
        var un = el.closest('.bu-un'); if (un) un.classList.toggle('on', num(el.value) > 0);
      } else if (el.dataset.filtro) { filtrar(el.dataset.filtro); }
      else if (el.dataset.top) { cur[el.dataset.top] = el.value; progresso(); mudou(); }
      else if (el.dataset.txt) { var tp = el.dataset.txt.split('.'); if (cur[tp[0]][tp[1]]) { cur[tp[0]][tp[1]][tp[2]] = el.value.trim().toUpperCase(); mudou(); } }
    });
    raiz.addEventListener('change', function (e) {
      var el = e.target;
      if (el.dataset.socasos) { filtrar(el.dataset.socasos); return; }
      if (el.dataset.addesp) { selEsp[el.dataset.addesp] = el.value; return; }
      if (el.dataset.addsx || el.dataset.addfx) { var cc = el.dataset.addsx || el.dataset.addfx, sl = sel(cc); selDiag[cc] = { sx: el.dataset.addsx ? el.value : sl.sx, fx: el.dataset.addfx ? el.value : sl.fx }; return; }
      if (el.dataset.eq) { cur.equipa = cur.equipa || {}; cur.equipa[el.dataset.eq] = el.checked ? true : null; var ch = el.closest('.bu-chip,.bu-medlin'); if (ch) ch.classList.toggle('on', el.checked); var se = raiz.querySelector('#bu-eq-sel'); if (se) se.innerHTML = selecionadosHTML(cur.equipa); var nt = raiz.querySelector('#sec-equipa .bu-nota'); if (nt) nt.textContent = Object.keys(cur.equipa).filter(function (k) { return cur.equipa[k]; }).length + ' médico(s) de banco neste dia.'; progresso(); mudou(); }
    });
    raiz.addEventListener('click', function (e) {
      var rm = e.target.closest('[data-eqrem]');
      if (rm) { var cx = raiz.querySelector('input[data-eq="' + rm.dataset.eqrem + '"]'); if (cx) { cx.checked = false; cx.dispatchEvent(new Event('change', { bubbles: true })); } return; }
      var ps = e.target.closest('[data-passo]'); if (ps) { var ip = raiz.querySelector('input[data-p="' + ps.dataset.passo + '"]'); if (ip) { ip.value = Math.max(0, num(ip.value) + (+ps.dataset.d)) || ''; if (ip.value === '0') ip.value = ''; ip.dispatchEvent(new Event('input', { bubbles: true })); } return; }
      var db = e.target.closest('[data-dobrar]'); if (db) { var id = db.dataset.dobrar, sc = $('sec-' + id); dobradas[id] = !dobradas[id]; if (sc) sc.classList.toggle('dobrada', !!dobradas[id]); db.title = dobradas[id] ? 'Abrir' : 'Recolher'; db.setAttribute('aria-expanded', dobradas[id] ? 'false' : 'true'); return; }
      var sh = e.target.closest('.bu-sh'); if (sh && !e.target.closest('button,input,a')) { var b2 = sh.querySelector('[data-dobrar]'); if (b2 && dobradas[b2.dataset.dobrar]) b2.click(); return; }
      var at = e.target.closest('[data-atalho]'); if (at) { var ch = at.dataset.atalho, ni = raiz.querySelector('[data-addnome="' + ch + '"]'), ci = raiz.querySelector('[data-addcid="' + ch + '"]'), qi = raiz.querySelector('[data-addn="' + ch + '"]'); if (ni) ni.value = at.dataset.nome; if (ci) ci.value = at.dataset.cid; if (qi) qi.focus(); return; }
      var a = e.target.closest('[data-add]'); if (a) { adicionar(a.dataset.add); return; }
      var rt = e.target.closest('[data-remtr]'); if (rt) {
        var tp = rt.dataset.remtr.split('.'), ox = cur[tp[0]] && cur[tp[0]][tp[1]];
        if (ox) { if (tp[2] === 'e') { ox.e[tp[3]] = null; ox.n = temE(ox) ? somaE(ox.e) : null; } else ox.n = null; }
        movAuto(cur); desenharRegisto(); mudou(); return;
      }
      var r = e.target.closest('[data-rem]'); if (r) { var pp = r.dataset.rem.split('.'); delete cur[pp[0]][pp[1]]; desenharRegisto(); mudou(); return; }
    });
    raiz.addEventListener('keydown', function (e) {
      var t = e.target, k = t.dataset.addnome || t.dataset.addcid || t.dataset.addn || t.dataset.addesp;
      if (e.key === 'Enter' && k && !e.defaultPrevented) { if (t.dataset.filtro && !t.value.trim()) return; e.preventDefault(); adicionar(k); return; }
      if (!t.dataset.p || e.altKey || e.ctrlKey || e.metaKey) return;
      // como numa folha de cálculo: Enter = seguinte; setas movem entre células
      var todos = Array.prototype.filter.call(raiz.querySelectorAll('input[data-p]'), function (x) { return x.offsetParent !== null; }), i = todos.indexOf(t), alvo = null;
      if (e.key === 'Enter' || e.key === 'ArrowRight') alvo = todos[i + (e.shiftKey && e.key === 'Enter' ? -1 : 1)];
      else if (e.key === 'ArrowLeft') alvo = todos[i - 1];
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        var td = t.closest('td'), tr = td && td.parentElement;
        if (tr && tr.parentElement) {
          var col = Array.prototype.indexOf.call(tr.children, td), lin = e.key === 'ArrowUp' ? tr.previousElementSibling : tr.nextElementSibling;
          var c2 = lin && lin.children[col]; alvo = c2 && c2.querySelector('input[data-p]');
        }
        if (!alvo) alvo = todos[i + (e.key === 'ArrowUp' ? -1 : 1)];
      } else return;
      e.preventDefault();
      if (alvo) { alvo.focus(); try { alvo.select(); } catch (x) {} }
    });
  }
  function adicionar(chave) {
    var ni = $('bu-form').querySelector('[data-addnome="' + chave + '"]'), ci = $('bu-form').querySelector('[data-addcid="' + chave + '"]');
    var nome = (ni && ni.value || '').trim().replace(/\s+/g, ' '), cid = (ci && ci.value || '').trim().toUpperCase();
    var diag = chave === 'diag' || chave === 'diagObitos';
    if (!nome && diag && cid && window.ZeloCID && window.ZeloCID.porCodigo) { var pc = window.ZeloCID.porCodigo(cid); if (pc) nome = pc[1]; }
    if (!nome) { toast('Escreva o nome.', 'erro'); if (ni) ni.focus(); return; }
    if (diag) nome = nomeDiag(nome);
    var k = chaveNome(nome), foco = null;
    if (diag) {
      var qi = $('bu-form').querySelector('[data-addn="' + chave + '"]'), sxi = $('bu-form').querySelector('[data-addsx="' + chave + '"]'), fxi = $('bu-form').querySelector('[data-addfx="' + chave + '"]');
      var qn = num(qi && qi.value), sx = sxi ? sxi.value : 'm', fx = fxi ? fxi.value : '0';
      selDiag[chave] = { sx: sx, fx: fx };
      if (!cur[chave][k]) cur[chave][k] = { nome: nome, cid: cid || cidDe(nome), n: null, g: {} };
      var ob = cur[chave][k]; ob.g = ob.g || {}; if (cid && !ob.cid) ob.cid = cid;
      if (qn) { ob.g[sx + fx] = num(ob.g[sx + fx]) + qn; ob.n = somaG(ob.g); toast('✓ ' + nome + ': +' + qn + ' (' + (sx === 'm' ? 'M' : 'F') + ', ' + FX[+fx] + ' anos)', 'ok'); }
      else toast('Diagnóstico adicionado — escreva o n.º de casos na linha dele.');
      foco = qn ? null : chave + '.' + k + '.g.' + sx + fx;
    } else if (chave === 'transfRec' || chave === 'transfEf') {
      var ei = $('bu-form').querySelector('[data-addesp="' + chave + '"]'), es = ei ? ei.value : '', qi2 = $('bu-form').querySelector('[data-addn="' + chave + '"]'), q2 = num(qi2 && qi2.value) || 1;
      if (!es) { toast('Escolha a especialidade.', 'erro'); if (ei) ei.focus(); return; }
      selEsp[chave] = es;
      // nome como está na lista (mesma unidade escrita de outra forma não se duplica)
      var conhecido = unidadesFixas(chave).filter(function (u) { return chaveNome(u) === k; })[0];
      if (conhecido) nome = conhecido; else if (registarHospital(nome, chave === 'transfRec' ? 'rec' : 'ef')) toast('✓ ' + nome + ' registado.', 'ok');
      var ot = cur[chave][k] = cur[chave][k] || { nome: nome, n: null };
      if (!ot.nome) ot.nome = nome;
      if (!temE(ot) && num(ot.n) > 0) ot.e = { sem: num(ot.n) };   // número antigo sem especialidade continua
      ot.e = ot.e || {}; ot.e[es] = num(ot.e[es]) + q2; ot.n = somaE(ot.e);
      toast('✓ ' + nome + ' · ' + espNome(es) + ': +' + q2, 'ok');
      movAuto(cur); desenharRegisto(); mudou();
      var nv = $('bu-form').querySelector('[data-addnome="' + chave + '"]'); if (nv) nv.focus();
      return;
    } else if (!cur[chave][k]) { cur[chave][k] = { nome: nome, n: null }; foco = chave + '.' + k + '.n'; }
    desenharRegisto(); mudou();
    var fi = foco && $('bu-form').querySelector('[data-p="' + foco + '"]'); if (fi) fi.focus(); else { var novo = $('bu-form').querySelector('[data-addnome="' + chave + '"]'); if (novo) novo.focus(); }
  }
  function mudou() { sujo = true; estado('Alterações por guardar…', 'pend'); clearTimeout(tAuto); tAuto = setTimeout(function () { gravar(true); }, 1200); }

  // ── Gravar e sincronizar ──
  function gravar(silencioso) {
    clearTimeout(tAuto);
    if (!dataAtual || !cur || bloqueado()) return;
    movAuto(cur);
    var d = dataAtual, rec = porCima(lerRegisto(d), d);
    rec.criadoPor = quem(); gravarLocal(d, rec);
    cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d); baseTs = tsDoRegisto(rec); sujo = false;
    var h = new Date(); estado('Guardado às ' + pad(h.getHours()) + ':' + pad(h.getMinutes()), 'ok'); mostrarAutor(rec); estado('Guardado às ' + pad(h.getHours()) + ':' + pad(h.getMinutes()), 'ok');
    if (!silencioso) toast('✓ Movimento de ' + fmtD(d) + ' guardado.', 'ok');
    enviar(d, rec); aposGravar();
  }
  function enviar(d, rec) {
    if (typeof window.zeloQueueWrite !== 'function' || bloqueado()) return;
    ultimoEnvio[d] = rec.savedAt;
    window.zeloQueueWrite(FB + '/' + d, rec).then(function (r) {
      if (r && r.dados && r.dados.snapshot) aplicarRemoto(d, r.dados, true);
      if (r && r.queued) estado('Guardado neste computador — será enviado quando houver ligação', 'pend');
    }).catch(function () {});
  }
  function fbPronto() { return window.__fbReady && typeof window.__fbGet === 'function'; }
  function esperarFb(ms) { return new Promise(function (res) { var t0 = Date.now(); (function v() { if (fbPronto()) return res(true); if (Date.now() - t0 > (ms || 20000)) return res(false); setTimeout(v, 200); })(); }); }
  function aplicarRemoto(d, remoto, deEnvio) {
    if (!remoto || !remoto.snapshot) return false;
    var local = lerRegisto(d), junto = juntar(local, remoto);
    junto.snapshot = normalizar(junto.snapshot, d);
    junto.savedAt = Math.max(Number(local && local.savedAt) || 0, Number(remoto.savedAt) || 0);
    if (!junto.criadoPor) junto.criadoPor = remoto.criadoPor || (local && local.criadoPor) || null;
    if (local && JSON.stringify(junto.snapshot) === JSON.stringify(normalizar(local.snapshot, d))) return false;
    gravarLocal(d, junto);
    if (d === dataAtual) {
      var novo = sujo ? porCima(junto, d) : junto;
      cur = normalizar(clone(novo.snapshot), d); base = normalizar(clone(junto.snapshot), d); baseTs = tsDoRegisto(junto);
      var foco = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.p;
      desenharRegisto(); mostrarAutor(junto);
      if (foco) { var f = $('bu-form').querySelector('[data-p="' + foco + '"]'); if (f) f.focus(); }
    }
    if (!deEnvio && local && JSON.stringify(junto.snapshot) !== JSON.stringify(normalizar(remoto.snapshot, d))) enviar(d, junto);
    return true;
  }
  function escutarDia(d) {
    if (cancelarEscuta) { try { cancelarEscuta(); } catch (e) {} cancelarEscuta = null; }
    Promise.all([esperarFb(), acessoConfirmado()]).then(function (r) {
      if (!r[0] || !r[1] || typeof window.__fbListen !== 'function' || d !== dataAtual) return;
      cancelarEscuta = window.__fbListen(FB + '/' + d, function (remoto) { if (!remoto || d !== dataAtual || Number(remoto.savedAt) === ultimoEnvio[d]) return; aplicarRemoto(d, remoto); });
    });
  }
  // Ao abrir: todos os dias e médicos gravados noutros computadores juntam-se aos daqui.
  function puxarTodos(lerForcado) {
    return esperarFb().then(function (ok) {
      if (!ok) return 0;
      if (lerForcado) return Promise.resolve(lerForcado()).then(function (todos) {
        if (!todos) return 0;
        var n = 0;
        Object.keys(todos).forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d) && aplicarRemoto(d, todos[d])) n++; });
        datasGuardadas().forEach(function (d) { if (!todos[d]) { var r = lerRegisto(d); if (r) enviar(d, r); } });
        if (n) aposGravar();
        return n;
      });
      // Dias: só o que falta (zeloLerHistorico: a 1.ª vez tudo; depois os últimos 60 dias; uma vez por mês tudo).
      var lerDias = typeof window.zeloLerHistorico === 'function' ? window.zeloLerHistorico(FB) : window.__fbGet(FB);
      return Promise.all([lerDias, window.__fbGet(FB_MED), window.__fbGet(FB_UN)]).then(function (res) {
        var todos = res[0] || {}, n = 0;
        var desde = (window.zeloLerHistorico && window.zeloLerHistorico.desde && window.zeloLerHistorico.desde[FB]) || '';
        Object.keys(todos).forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d) && aplicarRemoto(d, todos[d])) n++; });
        datasGuardadas().forEach(function (d) { if (d >= desde && !todos[d]) { var r = lerRegisto(d); if (r) enviar(d, r); } });
        enviarLater = []; var nm = aplicarMedicosRemotos(res[1]); enviarLater.forEach(enviarMedico); nm += aplicarHospitaisRemotos(res[2]);
        if (nm && dataAtual && !sujo) desenharRegisto();
        if (n || nm) aposGravar();
        return n;
      });
    }).catch(function () { return 0; });
  }

  // ═════════════ Médicos de banco ═════════════
  function desenharMedicos() {
    var el = $('bu-medicos'); if (!el) return;
    var ls = listaMedicos(false), mes = hojeISO().slice(0, 7);
    var cont = bancosPorMedico(mes + '-01', mes + '-31');
    var h = '<section class="bu-sec"><h3><i>+</i>Cadastrar médico de banco</h3><div class="bu-medform"><label class="bu-campo"><span>Nome do médico</span><input type="text" id="bu-med-nome" placeholder="Ex.: Dr. João Manuel"></label>' +
      '<label class="bu-campo"><span>Especialidade</span><select id="bu-med-esp">' + ESP_MED.map(function (e) { return '<option>' + e + '</option>'; }).join('') + '</select></label><button type="button" class="bu-btn" id="bu-med-add">Cadastrar</button></div></section>';
    if (!ls.length) { el.innerHTML = h + '<p class="bu-vazio">Ainda não há médicos cadastrados.</p>'; return; }
    var porEsp = {}; ls.forEach(function (m) { (porEsp[m.esp || 'Outra'] = porEsp[m.esp || 'Outra'] || []).push(m); });
    h += '<section class="bu-sec"><h3><i>' + ls.length + '</i>Médicos cadastrados<small>bancos feitos em ' + MESES[+mes.slice(5) - 1].toLowerCase() + '</small></h3>' + Object.keys(porEsp).sort().map(function (e) {
      return '<h4>' + esc(e) + ' <small>' + porEsp[e].length + '</small></h4><table class="bu-tab"><thead><tr><th>Médico</th><th>Bancos este mês</th><th>Estado</th><th></th></tr></thead><tbody>' + porEsp[e].map(function (m) {
        return '<tr class="' + (m.ativo === false ? 'inativo' : '') + '"><td><b>' + esc(m.nome) + '</b></td><td class="v"><span class="bu-pill">' + (cont[m.id] || 0) + '</span></td><td>' + (m.ativo === false ? 'Inativo' : 'Ativo') + '</td><td class="acoes"><button type="button" class="bu-btn sm sec" data-med-ativo="' + m.id + '">' + (m.ativo === false ? 'Reativar' : 'Desativar') + '</button></td></tr>';
      }).join('') + '</tbody></table>';
    }).join('') + '<p class="bu-nota">Desativar tira o médico da lista do dia, mas mantém os bancos que já fez nos relatórios.</p></section>';
    el.innerHTML = h;
  }
  function secHospitais() {
    var bloco = function (tipo, tit) {
      var l = listaHospitais(tipo);
      return '<div><h4>' + tit + '</h4>' + (l.length ? '<table class="bu-tab"><tbody>' + l.map(function (x) { return '<tr><td>' + esc(x.nome) + '</td><td class="acoes"><button type="button" class="bu-btn sm sec" data-hosp-rem="' + x.id + '">Tirar da lista</button></td></tr>'; }).join('') + '</tbody></table>' : '<p class="bu-vazio">Nenhum registado além dos do modelo.</p>') +
        '<div class="bu-add"><input type="text" placeholder="Nome do hospital…" data-hosp-nome="' + tipo + '"><button type="button" class="bu-btn sec" data-hosp-add="' + tipo + '">+ Registar</button></div></div>';
    };
    return '<section class="bu-sec"><h3><i>H</i>Hospitais registados<small>aparecem nas transferências de todos os dias</small></h3><div class="bu-duas">' + bloco('rec', 'Transferências recebidas — unidades de origem') + bloco('ef', 'Transferências efectuadas — unidades de destino') + '</div><p class="bu-nota">Tirar da lista não apaga os casos já registados nos dias anteriores.</p></section>';
  }
  function addHospitalVista(tipo) {
    var i = document.querySelector('[data-hosp-nome="' + tipo + '"]'), nome = (i && i.value || '').trim().replace(/\s+/g, ' ');
    if (!nome) { toast('Escreva o nome do hospital.', 'erro'); if (i) i.focus(); return; }
    if (registarHospital(nome, tipo)) toast('✓ ' + nome + ' registado.', 'ok'); else toast('Esse hospital já está na lista.', 'erro');
    desenharMedicos(); if (cur) desenharRegisto();
  }
  function addMedico() {
    var nome = ($('bu-med-nome').value || '').trim().replace(/\s+/g, ' '), esp = $('bu-med-esp').value;
    if (!nome) { toast('Escreva o nome do médico.', 'erro'); $('bu-med-nome').focus(); return; }
    var m = medicos(), ja = Object.keys(m).filter(function (id) { return chaveNome(m[id].nome) === chaveNome(nome) && !m[id].apagado; })[0];
    if (ja) { toast('Esse médico já está cadastrado.', 'erro'); return; }
    var id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    m[id] = { nome: nome, esp: esp, ativo: true, ts: Date.now(), criadoPor: quem().nome || null };
    gravarMedicos(m); enviarMedico(id); toast('✓ ' + nome + ' cadastrado.', 'ok');
    desenharMedicos(); if (cur) desenharRegisto();
  }
  function bancosPorMedico(ini, fim) {
    var c = {}; datasGuardadas().filter(function (d) { return d >= ini && d <= fim; }).forEach(function (d) { var eq = lerRegisto(d).snapshot.equipa || {}; Object.keys(eq).forEach(function (id) { if (eq[id]) c[id] = (c[id] || 0) + 1; }); });
    return c;
  }

  // ═════════════ Histórico ═════════════
  function desenharHistorico() {
    var el = $('bu-hist'); if (!el) return;
    var ds = datasGuardadas().slice().reverse();
    if (!ds.length) { el.innerHTML = '<p class="bu-vazio">Ainda não há dias guardados.</p>'; return; }
    el.innerHTML = '<div class="bu-wrap"><table class="bu-tab"><thead><tr><th>Data</th><th>Observados</th><th>Internados</th><th>Óbitos</th><th>Transf. recebidas</th><th>Médicos de banco</th><th></th></tr></thead><tbody>' + ds.map(function (d) {
      var r = normalizar(lerRegisto(d).snapshot, d), eq = Object.keys(r.equipa || {}).filter(function (k) { return r.equipa[k]; }).length;
      return '<tr><td><b>' + fmtD(d) + '</b></td><td class="v">' + n0(totTri(r) || totMov(r, 'observados')) + '</td><td class="v">' + n0(totInt(r, 'internados')) + '</td><td class="v">' + n0(totInt(r, 'obitos')) + '</td><td class="v">' + n0(somaO(r.transfRec)) + '</td><td class="v">' + eq + '</td><td class="acoes"><button type="button" class="bu-btn sm sec" data-abrir="' + d + '">Abrir</button><button type="button" class="bu-btn sm" data-pdf="' + d + '">PDF</button></td></tr>';
    }).join('') + '</tbody></table></div>';
  }

  // ═════════════ Relatório ═════════════
  function periodo(tipo, ref) {
    ref = ref || hojeISO(); var y = +ref.slice(0, 4), m = +ref.slice(5, 7), ini, fim, label;
    function ult(yy, mm) { return new Date(yy, mm, 0).getDate(); }
    if (tipo === 'dia') { ini = fim = ref; label = 'Diário — ' + fmtD(ref); }
    else if (tipo === 'semana') { var dw = (new Date(ref + 'T00:00:00').getDay() + 6) % 7; ini = addDias(ref, -dw); fim = addDias(ini, 6); label = 'Semanal — ' + fmtD(ini) + ' a ' + fmtD(fim); }
    else if (tipo === 'mes') { ini = y + '-' + pad(m) + '-01'; fim = y + '-' + pad(m) + '-' + pad(ult(y, m)); label = 'Mensal — ' + MESES[m - 1] + ' de ' + y; }
    else if (tipo === 'trimestre') { var t = Math.floor((m - 1) / 3); ini = y + '-' + pad(t * 3 + 1) + '-01'; fim = y + '-' + pad(t * 3 + 3) + '-' + pad(ult(y, t * 3 + 3)); label = 'Trimestral — ' + (t + 1) + 'º trimestre de ' + y; }
    else if (tipo === 'semestre') { var s = m <= 6 ? 0 : 1; ini = y + '-' + (s ? '07' : '01') + '-01'; fim = y + '-' + (s ? '12-31' : '06-30'); label = 'Semestral — ' + (s + 1) + 'º semestre de ' + y; }
    else { tipo = 'ano'; ini = y + '-01-01'; fim = y + '-12-31'; label = 'Anual — ' + y; }
    return { tipo: tipo, inicio: ini, fim: fim, label: label };
  }
  function agregar(per) {
    var dias = datasGuardadas().filter(function (d) { return d >= per.inicio && d <= per.fim; });
    var regs = dias.map(function (d) { return normalizar(lerRegisto(d).snapshot, d); });
    var T = vazio(per.inicio);
    function somaEm(alvo, fonte) { Object.keys(fonte).forEach(function (k) { var v = fonte[k]; if (v && typeof v === 'object') { if ('nome' in v) { var eD = alvo === T.diag || alvo === T.diagObitos, kk = eD ? chaveNome(nomeDiag(v.nome)) : k; alvo[kk] = alvo[kk] || { nome: eD ? nomeDiag(v.nome) : v.nome, n: 0, g: {}, cid: '', sem: 0 }; var a = alvo[kk]; a.n += totD(v); if (alvo === T.transfRec || alvo === T.transfEf) { a.e = a.e || {}; if (temE(v)) Object.keys(v.e).forEach(function (es) { if (!vazioV(v.e[es])) a.e[es] = num(a.e[es]) + num(v.e[es]); }); else if (num(v.n)) a.e.sem = num(a.e.sem) + num(v.n); } if (v.cid && !a.cid) a.cid = v.cid; if (!a.cid) a.cid = cidDe(a.nome); if (temG(v.g)) GCOL.forEach(function (c) { a.g[c] = num(a.g[c]) + num(v.g[c]); }); else a.sem += num(v.n); } else { alvo[k] = alvo[k] || {}; somaEm(alvo[k], v); } } else if (k !== 'data' && typeof v !== 'string') alvo[k] = num(alvo[k]) + num(v); }); }
    regs.forEach(function (r) { ['triagem', 'intern', 'idade', 'mov', 'sinis', 'transfRec', 'transfEf', 'transfEsp', 'diag', 'diagObitos'].forEach(function (s) { somaEm(T[s], r[s]); }); T.pequenaCirurgia = num(T.pequenaCirurgia) + num(r.pequenaCirurgia); });
    // Mesmo código CID com nomes diferentes → uma só linha (fica o nome com mais casos).
    ['diag', 'diagObitos'].forEach(function (s) {
      var porCid = {};
      Object.keys(T[s]).forEach(function (k) { var x = T[s][k]; if (!x || !x.cid) return; var c = String(x.cid).toUpperCase(); (porCid[c] = porCid[c] || []).push(k); });
      Object.keys(porCid).forEach(function (c) {
        var ks = porCid[c]; if (ks.length < 2) return;
        ks.sort(function (a, b) { return T[s][b].n - T[s][a].n; });
        var alvo = T[s][ks[0]];
        ks.slice(1).forEach(function (k) { var x = T[s][k]; alvo.n += x.n; alvo.sem = num(alvo.sem) + num(x.sem); GCOL.forEach(function (g) { if (x.g && x.g[g] != null) alvo.g[g] = num(alvo.g[g]) + num(x.g[g]); }); delete T[s][k]; });
      });
    });
    var fimEf = per.fim < hojeISO() ? per.fim : hojeISO(), emFalta = [];
    for (var dx = per.inicio; dx <= fimEf; dx = addDias(dx, 1)) if (dias.indexOf(dx) < 0) emFalta.push(dx);
    var cont = bancosPorMedico(per.inicio, per.fim), meds = medicos();
    var bancos = Object.keys(cont).map(function (id) { var m = meds[id] || {}; return { id: id, nome: m.nome || '(médico removido)', esp: m.esp || '—', n: cont[id] }; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
    var exist = regs.map(function (r) { return num(r.exist.soh) + num(r.exist.som); }), camas = regs.length ? num(regs[regs.length - 1].camas.soh) + num(regs[regs.length - 1].camas.som) : 0;
    var obs = totTri(T) || totMov(T, 'observados');
    return { periodo: per, dias: dias, nDias: dias.length, regs: regs, T: T, emFalta: emFalta, diasPeriodo: dias.filter(function (x) { return x <= fimEf; }).length + emFalta.length, bancos: bancos,
      obs: obs, internados: totInt(T, 'internados'), obitos: totInt(T, 'obitos'), verificacoes: totInt(T, 'verificacoes'), camas: camas,
      existMedia: exist.length ? exist.reduce(function (a, b) { return a + b; }, 0) / exist.length : 0 };
  }
  function barra(rot, v, max, cor, extra) { return '<div class="bu-barra"><span>' + esc(rot) + '</span><div><i style="width:' + (max ? Math.max(v ? 1 : 0, Math.round(v / max * 100)) : 0) + '%;background:' + cor + '"></i></div><b>' + n0(v) + '</b>' + (extra != null ? '<em>' + extra + '</em>' : '') + '</div>'; }
  function kpi(v, rot, cor, sub) { return '<div class="bu-kpi" style="--cor:' + cor + '"><b>' + v + '</b><span>' + esc(rot) + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
  function graficoDias(R) {
    if (R.nDias < 2) return '';
    if (window.ZeloPBI) return '<section class="bu-sec"><h3><i>~</i>Doentes observados por dia</h3>' + window.ZeloPBI.marca({ type: 'bar', data: { labels: R.regs.map(function (r) { return fmtD(r.data).slice(0, 5); }), datasets: [{ label: 'Doentes observados', data: R.regs.map(function (r) { return totTri(r) || totMov(r, 'observados'); }) }] } }, 220) + '</section>';
    var max = Math.max.apply(null, R.regs.map(function (r) { return totTri(r) || totMov(r, 'observados'); }).concat([1]));
    return '<section class="bu-sec"><h3><i>~</i>Doentes observados por dia</h3><div class="bu-colunas">' + R.regs.map(function (r) { var v = totTri(r) || totMov(r, 'observados'); return '<div title="' + fmtD(r.data) + ': ' + v + '"><b>' + v + '</b><i style="height:' + Math.round(v / max * 120) + 'px"></i><span>' + r.data.slice(8) + '</span></div>'; }).join('') + '</div></section>';
  }
  // Gráfico Power BI: barras empilhadas por unidade de origem × especialidade.
  var COR_ESP = { medicina: '#0B5CAD', cirurgia: '#D97706', ortotrauma: '#0E9F9A', maxilo: '#7C3AED', orl: '#DB2777', neurocirurgia: '#475569', oftalmologia: '#16A34A', sem: '#94A3B8' };
  function graficoTr(R) {
    var M = matrizTr(R.T.transfRec); if (!M.linhas.length || !window.ZeloPBI) return '';
    var top = M.linhas.slice(0, 8), resto = M.linhas.slice(8);
    if (resto.length) { var o = { nome: 'Outras (' + resto.length + ')', e: {}, n: 0 }; resto.forEach(function (x) { Object.keys(x.e).forEach(function (es) { o.e[es] = (o.e[es] || 0) + x.e[es]; }); o.n += x.n; }); top.push(o); }
    var cfg = { type: 'bar', data: { labels: top.map(function (x) { return x.nome; }), datasets: M.esp.map(function (es) { return { label: espNome(es), data: top.map(function (x) { return x.e[es] || 0; }), backgroundColor: COR_ESP[es] || '#64748B', stack: 's' }; }) },
      options: { indexAxis: 'y', scales: { x: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }, y: { stacked: true } }, plugins: { legend: { display: true, position: 'bottom' } } } };
    return '<section class="bu-sec"><h3><i>~</i>Transferências recebidas por unidade e especialidade<small>' + n0(M.total) + ' recebidas · clínica ' + pct(trGrupo(R.T.transfRec, true), M.total) + ' · cirúrgica ' + pct(trGrupo(R.T.transfRec, false), M.total) + '</small></h3>' + window.ZeloPBI.marca(cfg, Math.max(220, top.length * 34 + 80)) + '</section>';
  }
  function relDiag(o, tit, max, cor, n, rot) {
    var l = lista(o).slice(0, max), todos = lista(o), tt = somaO(o);
    if (!l.length) return '<section class="bu-sec"><h3><i>' + n + '</i>' + tit + '</h3><p class="bu-vazio">Sem registos.</p></section>';
    var mx = l[0].n, M = todos.reduce(function (a, x) { return a + sexoD(x, 'm'); }, 0), F = todos.reduce(function (a, x) { return a + sexoD(x, 'f'); }, 0), sem = tt - M - F;
    var fx = FX.map(function (f, i) { return todos.reduce(function (a, x) { return a + faixaD(x, i); }, 0); }), mxF = Math.max.apply(null, fx.concat([1]));
    var tab = '<div class="bu-wrap"><table class="bu-tab bu-grade bu-diag"><thead><tr><th rowspan="2">N.º</th><th rowspan="2">CID</th><th rowspan="2" class="bu-dnome">Diagnóstico</th>' + FX.map(function (f) { return '<th colspan="2" class="bu-fx">' + f + '</th>'; }).join('') + '<th rowspan="2">M</th><th rowspan="2">F</th><th rowspan="2">' + rot + '</th><th rowspan="2">%</th></tr><tr class="bu-sx">' + FX.map(function () { return '<th>M</th><th>F</th>'; }).join('') + '</tr></thead><tbody>' +
      todos.map(function (x, i) { return '<tr><td class="n">' + (i + 1) + '</td><td><b>' + esc(x.cid || '—') + '</b></td><td class="bu-dnome">' + esc(x.nome) + '</td>' + GCOL.map(function (c) { return '<td class="v">' + (num(x.g[c]) || '') + '</td>'; }).join('') + '<td class="v">' + n0(sexoD(x, 'm')) + '</td><td class="v">' + n0(sexoD(x, 'f')) + '</td><td class="t">' + n0(x.n) + '</td><td class="v">' + pct(x.n, tt) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    return '<section class="bu-sec"><h3><i>' + n + '</i>' + tit + '<small>' + n0(tt) + ' ' + rot.toLowerCase() + ' no período</small></h3>' +
      '<div class="bu-tres"><div><h4>Mais frequentes</h4>' + l.slice(0, 10).map(function (x, i) { return barra((i + 1) + '. ' + x.nome + (x.cid ? ' (' + x.cid + ')' : ''), x.n, mx, cor, pct(x.n, tt)); }).join('') + '</div>' +
      '<div><h4>Por género</h4>' + barra('Masculino', M, Math.max(M, F, sem, 1), '#2563EB', pct(M, tt)) + barra('Feminino', F, Math.max(M, F, sem, 1), '#DB2777', pct(F, tt)) + (sem > 0 ? barra('Sem género/idade', sem, Math.max(M, F, sem, 1), '#94A3B8', pct(sem, tt)) : '') +
      '<h4 style="margin-top:14px">Por faixa etária</h4>' + FX.map(function (f, i) { return barra(f + ' anos', fx[i], mxF, cor, pct(fx[i], tt)); }).join('') + '</div></div>' + tab + '</section>';
  }

  // ═════════════ Estudo estatístico ═════════════
  // Calculado uma vez (tabelas + destaques) e desenhado no ecrã e no PDF.
  var DSEM = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  function est(vals) {
    var n = vals.length; if (!n) return { n: 0, soma: 0, media: 0, mediana: 0, dp: 0, min: 0, max: 0 };
    var soma = vals.reduce(function (a, b) { return a + b; }, 0), media = soma / n, o = vals.slice().sort(function (a, b) { return a - b; });
    var mediana = n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2;
    var dp = Math.sqrt(vals.reduce(function (a, v) { return a + (v - media) * (v - media); }, 0) / n);
    return { n: n, soma: soma, media: media, mediana: mediana, dp: dp, min: o[0], max: o[n - 1] };
  }
  function diaDe(R, f, qual) { var best = null; R.regs.forEach(function (r) { var v = f(r); if (best == null || (qual === 'max' ? v > best.v : v < best.v)) best = { d: r.data, v: v }; }); return best; }
  // variação da média por dia em relação ao período anterior; sobe = mau para óbitos
  function variacao(a, b, mauSobe) {
    if (b == null) return { t: '—', c: '' };
    if (!b) return { t: a ? 'novo' : '0%', c: a ? (mauSobe ? 'mau' : 'bom') : '' };
    var v = (a - b) / b * 100, t = (v > 0 ? '▲ +' : v < 0 ? '▼ ' : '') + n1(v) + '%';
    return { t: t, c: Math.abs(v) < 0.05 ? '' : (v > 0) === !!mauSobe ? 'mau' : 'bom' };
  }
  // Matriz unidade × especialidade (as unidades com mais transferências primeiro).
  function matrizTr(o) {
    var porEsp = {}, linhas = [], total = 0;
    Object.keys(o || {}).forEach(function (k) {
      var x = o[k]; if (!x || typeof x !== 'object') return;
      var e = {}; linhasTr(o).forEach(function (l) { if (l.k === k) { var es = l.esp || 'sem'; e[es] = (e[es] || 0) + l.n; } });
      var n = Object.keys(e).reduce(function (a, es) { return a + e[es]; }, 0); if (!n) return;
      Object.keys(e).forEach(function (es) { porEsp[es] = (porEsp[es] || 0) + e[es]; });
      linhas.push({ nome: x.nome || k, e: e, n: n }); total += n;
    });
    var esp = ESP_IDADE.map(function (x) { return x[0]; }).filter(function (es) { return porEsp[es]; });
    Object.keys(porEsp).forEach(function (es) { if (esp.indexOf(es) < 0 && es !== 'sem') esp.push(es); });
    if (porEsp.sem) esp.push('sem');
    linhas.sort(function (a, b) { return b.n - a.n || String(a.nome).localeCompare(String(b.nome), 'pt'); });
    return { esp: esp, porEsp: porEsp, linhas: linhas, total: total };
  }
  function obsDia(r) { return totTri(r) || totMov(r, 'observados'); }
  function obitosSexo(r, sx) { return lista(r.diagObitos).reduce(function (a, x) { return a + sexoD(x, sx); }, 0); }
  function estudo(R) {
    var T = R.T, per = R.periodo, nd = R.nDias || 1;
    var ant = periodo(per.tipo, addDias(per.inicio, -1)), R0 = agregar(ant), temAnt = R0.nDias > 0, nd0 = R0.nDias || 1;
    var mAnt = function (f) { return temAnt ? R0.regs.reduce(function (a, r) { return a + f(r); }, 0) / nd0 : null; };
    var out = { antLabel: ant.label, temAnt: temAnt, tabelas: [], destaques: [], barras: {} };
    var D = function (t) { out.destaques.push(t); };
    // 1. médias diárias
    var IND = [
      ['Atendimentos (doentes observados)', obsDia, null, false],
      ['Internamentos', function (r) { return totInt(r, 'internados'); }, 'taxa de internamento', false],
      ['Óbitos', function (r) { return totInt(r, 'obitos'); }, 'mortalidade', true],
      ['Verificações (de óbito)', function (r) { return totInt(r, 'verificacoes'); }, '% dos observados', false],
      ['Transferências recebidas', function (r) { return somaO(r.transfRec); }, '% dos observados', false],
      ['Transferências efectuadas', function (r) { return somaO(r.transfEf); }, 'taxa de transferência', false],
      ['Sinistralidade', function (r) { return somaO(r.sinis); }, '% dos observados', true],
      ['Pequena cirurgia', function (r) { return num(r.pequenaCirurgia); }, '% dos observados', false],
      ['Existência no banco', function (r) { return num(r.exist.soh) + num(r.exist.som); }, null, false]];
    var obsT = R.obs;
    out.tabelas.push({ id: 'medias', tit: 'Médias diárias e variação', sub: R.nDias + ' dia(s) preenchidos · comparação com ' + ant.label.replace(/^[^—]+— /, '') + (temAnt ? ' (' + R0.nDias + ' dia(s))' : ' (sem registos)'),
      cab: ['Indicador', 'Total', 'Média/dia', 'Mediana', 'Mínimo', 'Máximo', 'Desvio-padrão', 'Taxa', 'Média/dia anterior', 'Variação'],
      linhas: IND.map(function (ind) {
        var vals = R.regs.map(ind[1]), e = est(vals), mn = diaDe(R, ind[1], 'min'), mx = diaDe(R, ind[1], 'max'), a = mAnt(ind[1]), vr = variacao(e.media, a, ind[3]);
        var eExist = /Existência/.test(ind[0]);
        return [ind[0], eExist ? '—' : n0(e.soma), n1(e.media), n1(e.mediana), mn ? n0(mn.v) + ' (' + fmtD(mn.d).slice(0, 5) + ')' : '—', mx ? n0(mx.v) + ' (' + fmtD(mx.d).slice(0, 5) + ')' : '—', n1(e.dp),
          ind[2] && !eExist && ind[0].indexOf('Atendimentos') < 0 ? pct(e.soma, obsT) : '—', a == null ? '—' : n1(a), { t: vr.t, c: vr.c }];
      }), nota: 'Taxas calculadas sobre o total de doentes observados. Desvio-padrão: quanto os dias variam em relação à média.' });
    var eObs = est(R.regs.map(obsDia)), aObs = mAnt(obsDia);
    D('Atendimento médio de <b>' + n1(eObs.media) + ' doentes por dia</b> (mediana ' + n1(eObs.mediana) + ', entre ' + n0(eObs.min) + ' e ' + n0(eObs.max) + ')' + (aObs != null ? ' — ' + variacao(eObs.media, aObs).t + ' face ao período anterior (' + n1(aObs) + '/dia).' : '.'));
    // 2. por especialidade
    var linE = ESP_TRI.map(function (e) {
      var k = e[0], o = totTriEsp(T, k), noInt = ESP_INT.map(function (x) { return x[0]; }).indexOf(k) < 0;
      var it = noInt ? null : num(T.intern.internados[k]), ob = noInt ? null : num(T.intern.obitos[k]), vf = noInt ? null : num(T.intern.verificacoes[k]);
      var ob0 = noInt || !temAnt ? null : num(R0.T.intern.obitos[k]) / nd0;
      return { nome: e[1], o: o, it: it, ob: ob, vf: vf, ob0: ob0 };
    });
    var gO = obsT, gI = R.internados, gB = R.obitos, gV = R.verificacoes;
    out.tabelas.push({ id: 'esp', tit: 'Internamentos, óbitos e verificações por especialidade', sub: 'médias por dia e taxas sobre os observados de cada especialidade',
      cab: ['Especialidade', 'Observados', 'Média/dia', 'Internados', 'Taxa int.', 'Óbitos', 'Óbitos/dia', 'Mortalidade', '% dos óbitos', 'Var. óbitos/dia', 'Verificações', 'Verif./dia'],
      linhas: linE.map(function (x) {
        var nn = function (v) { return v == null ? '—' : n0(v); }, md = function (v) { return v == null ? '—' : n1(v / nd); };
        var vr = x.ob == null ? { t: '—', c: '' } : variacao(x.ob / nd, x.ob0, true);
        return [x.nome, n0(x.o), n1(x.o / nd), nn(x.it), x.it == null ? '—' : pct(x.it, x.o), nn(x.ob), md(x.ob), x.ob == null ? '—' : pct(x.ob, x.o), x.ob == null ? '—' : pct(x.ob, gB), vr, nn(x.vf), md(x.vf)];
      }).concat([[{ t: 'Geral', b: 1 }, n0(gO), n1(gO / nd), n0(gI), pct(gI, gO), n0(gB), n1(gB / nd), pct(gB, gO), gB ? '100%' : '—', variacao(gB / nd, temAnt ? R0.obitos / nd0 : null, true), n0(gV), n1(gV / nd)]]),
      nota: 'Oftalmologia não tem internamentos, óbitos nem verificações no modelo do relatório diário.' });
    var comOb = linE.filter(function (x) { return x.ob; }).sort(function (a, b) { return b.ob - a.ob; });
    if (comOb.length) {
      D('Especialidade com <b>mais óbitos: ' + comOb[0].nome + '</b> (' + n0(comOb[0].ob) + ', ' + pct(comOb[0].ob, gB) + ' dos óbitos; ' + n1(comOb[0].ob / nd) + ' por dia).');
      var tx = comOb.filter(function (x) { return x.o; }).sort(function (a, b) { return b.ob / b.o - a.ob / a.o; });
      if (tx.length) D('Maior <b>taxa de mortalidade: ' + tx[0].nome + '</b> (' + pct(tx[0].ob, tx[0].o) + ' dos observados da especialidade). Mortalidade geral: <b>' + pct(gB, gO) + '</b>.');
    }
    out.barras.mortEsp = linE.filter(function (x) { return x.ob != null; }).map(function (x) { return [x.nome, x.ob, pct(x.ob, x.o)]; });
    // 3. homem ou mulher — quem morre mais
    var oM = 0, oF = 0, oS = 0, dM = 0, dF = 0, dI = 0, dSem = 0, diasOb = [];
    R.regs.forEach(function (r) {
      var t = totInt(r, 'obitos') || totMov(r, 'falecidos'), m = obitosSexo(r, 'm'), f = obitosSexo(r, 'f'), sg = Math.max(0, t - m - f);
      oM += m; oF += f; oS += sg;
      if (!t && !m && !f) { dSem++; return; }
      if (m > f) dM++; else if (f > m) dF++; else dI++;
      diasOb.push([fmtD(r.data), DSEM[new Date(r.data + 'T00:00:00').getDay()], m, f, sg, Math.max(t, m + f), m > f ? 'Homens' : f > m ? 'Mulheres' : 'Igual']);
    });
    out.tabelas.push({ id: 'sexo', tit: 'Óbitos no banco: homem ou mulher', sub: 'a partir dos diagnósticos dos óbitos (género) e do total de óbitos do dia',
      cab: ['', 'Homens', 'Mulheres', 'Sem género indicado', 'Total'],
      linhas: [['Óbitos no período', n0(oM), n0(oF), n0(oS), n0(oM + oF + oS)], ['Média por dia', n1(oM / nd), n1(oF / nd), n1(oS / nd), n1((oM + oF + oS) / nd)], ['% dos óbitos', pct(oM, oM + oF + oS), pct(oF, oM + oF + oS), pct(oS, oM + oF + oS), (oM + oF + oS) ? '100%' : '—'],
        ['Dias em que morreram mais', n0(dM), n0(dF), '—', 'Igual: ' + n0(dI) + ' · sem óbitos: ' + n0(dSem)]] });
    if (diasOb.length) out.tabelas.push({ id: 'sexoDias', tit: 'Óbitos por dia e por género', cab: ['Data', 'Dia da semana', 'Homens', 'Mulheres', 'Sem género', 'Total', 'Morreram mais'], linhas: diasOb, rolar: true });
    if (oM + oF) D('Morrem mais <b>' + (oM > oF ? 'homens' : oF > oM ? 'mulheres' : 'homens e mulheres por igual') + '</b> no banco: ' + n0(oM) + ' homens e ' + n0(oF) + ' mulheres (' + n1(oM / nd) + ' e ' + n1(oF / nd) + ' por dia). Morreram mais homens em ' + dM + ' dia(s) e mais mulheres em ' + dF + '.');
    // 4. diagnósticos que mais matam
    var lo = lista(T.diagObitos), obsD = {}; lista(T.diag).forEach(function (x) { obsD[chaveNome(x.nome)] = x.n; });
    var tob = somaO(T.diagObitos);
    out.tabelas.push({ id: 'mata', tit: 'Diagnósticos que mais matam', sub: n0(tob) + ' óbitos com diagnóstico no período',
      cab: ['N.º', 'CID', 'Diagnóstico', 'Óbitos', '% dos óbitos', 'Média/dia', 'Homens', 'Mulheres', 'Faixa mais atingida', 'Casos observados', 'Letalidade'],
      linhas: lo.length ? lo.map(function (x, i) {
        var fx = FX.map(function (f, j) { return faixaD(x, j); }), mi = fx.indexOf(Math.max.apply(null, fx)), oc = obsD[chaveNome(x.nome)];
        return [i + 1, x.cid || '—', { t: x.nome, b: 1 }, n0(x.n), pct(x.n, tob), n1(x.n / nd), n0(sexoD(x, 'm')), n0(sexoD(x, 'f')), fx[mi] ? FX[mi] + ' anos (' + fx[mi] + ')' : '—', oc ? n0(oc) : '—', oc ? pct(x.n, oc) : '—'];
      }) : [['', '', 'Sem óbitos com diagnóstico', '', '', '', '', '', '', '', '']],
      nota: 'Letalidade = óbitos pelo diagnóstico ÷ doentes observados com o mesmo diagnóstico (quando o diagnóstico aparece nos dois quadros).' });
    if (lo.length) D('O diagnóstico que <b>mais mata</b> é <b>' + esc(lo[0].nome) + (lo[0].cid ? ' (' + lo[0].cid + ')' : '') + '</b>: ' + n0(lo[0].n) + ' óbito(s), ' + pct(lo[0].n, tob) + ' dos óbitos com diagnóstico.');
    // 5. diagnósticos por género e idade
    var ld = lista(T.diag), topSx = function (sx) { return ld.map(function (x) { return { x: x, v: sexoD(x, sx) }; }).filter(function (y) { return y.v; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 5); };
    var hM = topSx('m'), hF = topSx('f'), lin5 = [];
    for (var i = 0; i < Math.max(hM.length, hF.length, 1); i++) lin5.push([i + 1, hM[i] ? hM[i].x.nome + (hM[i].x.cid ? ' (' + hM[i].x.cid + ')' : '') : '—', hM[i] ? n0(hM[i].v) : '', hF[i] ? hF[i].x.nome + (hF[i].x.cid ? ' (' + hF[i].x.cid + ')' : '') : '—', hF[i] ? n0(hF[i].v) : '']);
    out.tabelas.push({ id: 'sx', tit: 'Diagnósticos que mais aparecem por género', sub: 'doentes observados', cab: ['N.º', 'Homens — diagnóstico', 'Casos', 'Mulheres — diagnóstico', 'Casos'], linhas: lin5 });
    out.tabelas.push({ id: 'fx', tit: 'Diagnósticos que mais aparecem por faixa etária', sub: 'doentes observados · os três mais frequentes em cada faixa',
      cab: ['Faixa etária', 'Casos', 'Homens', 'Mulheres', '1.º diagnóstico', '2.º diagnóstico', '3.º diagnóstico'],
      linhas: FX.map(function (f, j) {
        var t3 = ld.map(function (x) { return { x: x, v: faixaD(x, j) }; }).filter(function (y) { return y.v; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 3);
        var c = function (k) { return t3[k] ? t3[k].x.nome + ' (' + t3[k].v + ')' : '—'; };
        return [f + ' anos', n0(ld.reduce(function (a, x) { return a + faixaD(x, j); }, 0)), n0(ld.reduce(function (a, x) { return a + num(x.g['m' + j]); }, 0)), n0(ld.reduce(function (a, x) { return a + num(x.g['f' + j]); }, 0)), c(0), c(1), c(2)];
      }) });
    if (hM.length || hF.length) D('Mais frequente nos homens: <b>' + (hM[0] ? esc(hM[0].x.nome) : '—') + '</b>; nas mulheres: <b>' + (hF[0] ? esc(hF[0].x.nome) : '—') + '</b>.');
    // 6. sinistralidade
    var ts = somaO(T.sinis);
    var ls = SINIS.map(function (sx) { return { nome: sx[1], v: num(T.sinis[sx[0]]), a: temAnt ? num(R0.T.sinis[sx[0]]) / nd0 : null }; }).sort(function (a, b) { return b.v - a.v; });
    out.tabelas.push({ id: 'sinis', tit: 'Sinistralidade mais atendida', sub: n0(ts) + ' casos · ' + pct(ts, obsT) + ' dos observados',
      cab: ['N.º', 'Sinistralidade', 'Casos', '% da sinistralidade', 'Média/dia', 'Média/dia anterior', 'Variação'],
      linhas: ls.map(function (x, i) { return [i + 1, x.nome, n0(x.v), pct(x.v, ts), n1(x.v / nd), x.a == null ? '—' : n1(x.a), variacao(x.v / nd, x.a, true)]; }) });
    if (ts) D('Sinistralidade mais atendida: <b>' + ls[0].nome + '</b> (' + n0(ls[0].v) + ', ' + pct(ls[0].v, ts) + ').');
    // 7. transferências
    var trf = function (o, o0, tit, id, rot) {
      var l = lista(o).filter(function (x) { return x.n; }), tt = somaO(o), l0 = {}; if (temAnt) lista(o0).forEach(function (x) { l0[x.k] = x.n / nd0; });
      out.tabelas.push({ id: id, tit: tit, sub: n0(tt) + ' no período · ' + n1(tt / nd) + ' por dia · ' + pct(tt, obsT) + ' dos observados',
        cab: ['N.º', rot, 'Transferências', '%', 'Média/dia', 'Média/dia anterior', 'Variação'],
        linhas: l.length ? l.map(function (x, i) { var a = temAnt ? (l0[x.k] || 0) : null; return [i + 1, x.nome, n0(x.n), pct(x.n, tt), n1(x.n / nd), a == null ? '—' : n1(a), variacao(x.n / nd, a, false)]; }) : [['', 'Sem transferências', '', '', '', '', '']] });
      return l;
    };
    var lr = trf(T.transfRec, R0.T.transfRec, 'Hospitais que mais transferem para o banco (recebidas)', 'trec', 'Hospital / unidade de origem');
    var le = trf(T.transfEsp, R0.T.transfEsp, 'Transferências por especialidade', 'tesp', 'Especialidade');
    var lf = trf(T.transfEf, R0.T.transfEf, 'Transferências efectuadas (para onde o banco transfere)', 'tef', 'Hospital / unidade de destino');
    if (lr.length) D('Hospital que <b>mais transfere</b> para o banco: <b>' + esc(lr[0].nome) + '</b> (' + n0(lr[0].n) + ', ' + pct(lr[0].n, somaO(T.transfRec)) + ').' + (le.length ? ' Especialidade com mais transferências: <b>' + esc(le[0].nome) + '</b>.' : ''));
    if (lf.length) D('O banco transfere mais para <b>' + esc(lf[0].nome) + '</b> (' + n0(lf[0].n) + ').');
    // 7b. transferências por unidade × especialidade (clínica / cirúrgica)
    [['transfRec', 'trmat', 'Transferências recebidas por unidade e especialidade', 'Unidade de origem', 'recebidas'], ['transfEf', 'tfmat', 'Transferências efectuadas por unidade e especialidade', 'Unidade de destino', 'efectuadas']].forEach(function (cfg) {
      var M = matrizTr(T[cfg[0]]); if (!M.linhas.length) return;
      var tt = M.total, cl = trGrupo(T[cfg[0]], true), ci = trGrupo(T[cfg[0]], false);
      out.tabelas.push({ id: cfg[1], tit: cfg[2], rolar: true, sub: n0(tt) + ' ' + cfg[4] + ' · clínica ' + n0(cl) + ' (' + pct(cl, tt) + ') · cirúrgica ' + n0(ci) + ' (' + pct(ci, tt) + ')',
        cab: [cfg[3]].concat(M.esp.map(espNome), ['Total', '%']),
        linhas: M.linhas.map(function (x) { return [x.nome].concat(M.esp.map(function (e) { return x.e[e] ? n0(x.e[e]) : '—'; }), [n0(x.n), pct(x.n, tt)]); }).concat([['Total'].concat(M.esp.map(function (e) { return n0(M.porEsp[e]); }), [n0(tt), '100%'])]) });
      if (cfg[0] === 'transfRec') {
        var M0 = matrizTr(R0.T.transfRec);
        out.tabelas.push({ id: 'trtop', tit: 'Unidade que mais transfere por especialidade', sub: 'recebidas no período · comparado com o período anterior (média por dia)',
          cab: ['Especialidade', 'Grupo', 'Recebidas', 'Unidade que mais transfere', 'N.º', '% da especialidade', 'Média/dia', 'Média/dia anterior', 'Variação'],
          linhas: M.esp.map(function (e) {
            var top = M.linhas.slice().sort(function (a, b) { return (b.e[e] || 0) - (a.e[e] || 0); })[0], v = M.porEsp[e], a0 = temAnt ? num(M0.porEsp[e]) / nd0 : null;
            return [espNome(e), e === 'sem' ? '—' : eClinica(e) ? 'clínica' : 'cirúrgica', n0(v), top && top.e[e] ? top.nome : '—', top && top.e[e] ? n0(top.e[e]) : '—', top && top.e[e] ? pct(top.e[e], v) : '—', n1(v / nd), a0 == null ? '—' : n1(a0), variacao(v / nd, a0, false)];
          }) });
        if (tt) D('Transferências recebidas: <b>clínica ' + pct(cl, tt) + '</b> e <b>cirúrgica ' + pct(ci, tt) + '</b>' + (M.esp.length ? '; especialidade com mais transferências recebidas: <b>' + esc(espNome(M.esp.slice().sort(function (a, b) { return M.porEsp[b] - M.porEsp[a]; })[0])) + '</b>.' : '.'));
      }
    });
    // 8. variações dentro do período
    if (R.nDias > 1) {
      var sem = DSEM.map(function () { return { n: 0, o: 0, i: 0, b: 0 }; });
      R.regs.forEach(function (r) { var w = sem[new Date(r.data + 'T00:00:00').getDay()]; w.n++; w.o += obsDia(r); w.i += totInt(r, 'internados'); w.b += totInt(r, 'obitos'); });
      var ordem = [1, 2, 3, 4, 5, 6, 0];
      out.tabelas.push({ id: 'semana', tit: 'Variação por dia da semana', sub: 'médias dos dias preenchidos',
        cab: ['Dia da semana', 'Dias', 'Atendimentos/dia', 'Internamentos/dia', 'Óbitos/dia'],
        linhas: ordem.map(function (d) { var w = sem[d]; return [DSEM[d], n0(w.n), w.n ? n1(w.o / w.n) : '—', w.n ? n1(w.i / w.n) : '—', w.n ? n1(w.b / w.n) : '—']; }) });
      var cs = ordem.filter(function (d) { return sem[d].n; }).sort(function (a, b) { return sem[b].o / sem[b].n - sem[a].o / sem[a].n; });
      var meio = Math.floor(R.regs.length / 2), m1 = est(R.regs.slice(0, meio).map(obsDia)).media, m2 = est(R.regs.slice(meio).map(obsDia)).media;
      var mx = diaDe(R, obsDia, 'max'), mn = diaDe(R, obsDia, 'min');
      D('Dia com mais atendimentos: <b>' + fmtD(mx.d) + '</b> (' + n0(mx.v) + '); com menos: <b>' + fmtD(mn.d) + '</b> (' + n0(mn.v) + '). ' + (cs.length ? 'Em média, ' + DSEM[cs[0]].toLowerCase() + ' é o dia mais movimentado.' : ''));
      D('Tendência no período: ' + n1(m1) + ' atendimentos/dia na 1.ª metade e ' + n1(m2) + ' na 2.ª (' + variacao(m2, m1).t + ').');
    }
    return out;
  }
  function celHTML(c) { if (c && typeof c === 'object') return c.b ? '<b>' + esc(c.t) + '</b>' : '<span class="bu-var ' + (c.c || '') + '">' + esc(c.t) + '</span>'; return esc(c); }
  function celPDF(c) { return c && typeof c === 'object' ? String(c.t).replace(/[▲▼] ?/g, '') : c; }
  function estudoHTML(R) {
    var E = estudo(R), tab = function (id) { var t = E.tabelas.filter(function (x) { return x.id === id; })[0]; if (!t) return ''; return '<section class="bu-sec"><h3><i>Σ</i>' + esc(t.tit) + (t.sub ? '<small>' + esc(t.sub) + '</small>' : '') + '</h3><div class="bu-wrap' + (t.rolar ? ' bu-rolar' : '') + '"><table class="bu-tab bu-est"><thead><tr>' + t.cab.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + t.linhas.map(function (l) { return '<tr>' + l.map(function (c) { return '<td>' + celHTML(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' + (t.nota ? '<p class="bu-nota">' + esc(t.nota) + '</p>' : '') + '</section>'; };
    var mb = E.barras.mortEsp, mxb = Math.max.apply(null, mb.map(function (x) { return x[1]; }).concat([1]));
    return '<div class="bu-estudo"><h2 class="bu-r-tit">Estudo estatístico <small>' + esc(R.periodo.label) + (E.temAnt ? ' · comparado com ' + esc(E.antLabel.replace(/^[^—]+— /, '')) : '') + '</small></h2>' +
      '<section class="bu-sec bu-dest"><h3><i>!</i>Principais conclusões</h3><ul>' + E.destaques.map(function (d) { return '<li>' + d + '</li>'; }).join('') + '</ul></section>' +
      tab('medias') + tab('esp') +
      '<div class="bu-duas"><section class="bu-sec"><h3><i>Σ</i>Óbitos por especialidade</h3>' + mb.map(function (x) { return barra(x[0], x[1], mxb, '#DC2626', x[2]); }).join('') + '<p class="bu-nota">% = mortalidade na especialidade.</p></section>' + tab('sexo') + '</div>' +
      tab('sexoDias') + tab('mata') + tab('sx') + tab('fx') + tab('sinis') + tab('trec') + tab('tesp') + tab('tef') + graficoTr(R) + tab('trmat') + tab('trtop') + tab('tfmat') + tab('semana') + '</div>';
  }
  function estudoPDF(doc, R) {
    var E = estudo(R);
    var y = secPDF(doc, 'E', 'ESTUDO ESTATÍSTICO — ' + R.periodo.label.toUpperCase(), 14);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(20);
    E.destaques.forEach(function (d) { var t = doc.splitTextToSize('• ' + d.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/[▲▼] ?/g, ''), 272); doc.text(t, 12, y + 3); y += t.length * 4; });
    E.tabelas.forEach(function (t) {
      if (y > 175) { doc.addPage(); y = 10; }
      y = secPDF(doc, 'E', t.tit.toUpperCase(), y + 8);
      y = tabPDF(doc, y, t.cab, t.linhas.map(function (l) { return l.map(celPDF); }), { fs: 7.2, cols: { 0: { halign: 'left', fontStyle: 'bold' } } });
      if (t.nota) { doc.setFont('helvetica', 'italic'); doc.setFontSize(7); doc.text(t.nota, 10, y + 4); doc.setFont('helvetica', 'normal'); y += 3; }
    });
  }
  var ultimoR = null;
  // Relatório pedido: garante uma vez que este computador tem todos os dias (nenhum fica de fora).
  var completoPedido = false;
  function garantirCompleto() {
    if (completoPedido || !(window.zeloLerHistorico && window.zeloLerHistorico.completo)) return;
    completoPedido = true;
    acessoConfirmado().then(function (ok) {
      if (!ok) return;
      puxarTodos(function () { return window.zeloLerHistorico.completo(FB); }).then(function (n) {
        var out = $('bu-relatorio'); if (n && out && out.innerHTML.trim()) desenharRelatorio();
      });
    });
  }
  function desenharRelatorio() {
    var out = $('bu-relatorio'); if (!out) return;
    garantirCompleto();
    var per = periodo($('bu-r-tipo').value, $('bu-r-ref').value || hojeISO()), R = agregar(per); ultimoR = R;
    if (!R.nDias) { out.innerHTML = '<p class="bu-vazio">Sem registos em ' + esc(per.label.replace(/^[^—]+— /, '')) + '.</p>'; return; }
    var T = R.T, h = '<h2 class="bu-r-tit">' + esc(per.label) + ' <small>' + R.nDias + ' de ' + R.diasPeriodo + ' dia(s) preenchidos</small></h2>';
    if (R.emFalta.length) h += '<section class="bu-sec aviso"><h3>' + R.emFalta.length + ' dia(s) sem registo <small>clique para preencher</small></h3><p>' + R.emFalta.slice(0, 40).map(function (d) { return '<button type="button" class="bu-chip-d" data-abrir="' + d + '">' + fmtD(d) + '</button>'; }).join(' ') + '</p></section>';
    h += '<div class="bu-kpis">' + kpi(n0(R.obs), 'Doentes observados', '#0B5CAD', 'média ' + n1(R.obs / R.nDias) + '/dia') + kpi(n0(R.internados), 'Internados', '#7C3AED', 'taxa de internamento ' + pct(R.internados, R.obs)) +
      kpi(n0(R.obitos), 'Óbitos', '#DC2626', 'mortalidade ' + pct(R.obitos, R.obs)) + kpi(n0(somaO(T.transfRec)), 'Transferências recebidas', '#0E9F9A') + kpi(n0(somaO(T.transfEf)), 'Transferências efectuadas', '#D97706') +
      kpi(n0(somaO(T.sinis)), 'Sinistralidade', '#EA580C') + kpi(n0(T.pequenaCirurgia), 'Pequena cirurgia', '#475569') + kpi(n1(R.existMedia), 'Existência média no banco', '#2563EB', R.camas ? R.camas + ' camas' : '') + '</div>';
    h += graficoDias(R);
    h += estudoHTML(R);
    // Triagem
    var maxC = Math.max.apply(null, CORES.map(function (c) { return totTriCor(T, c[0]); }).concat([1]));
    var maxE = Math.max.apply(null, ESP_TRI.map(function (e) { return totTriEsp(T, e[0]); }).concat([1]));
    h += '<div class="bu-duas"><section class="bu-sec"><h3><i>1</i>Observados por triagem de Manchester</h3>' + CORES.map(function (c) { var v = totTriCor(T, c[0]); return barra(c[1], v, maxC, c[2], pct(v, totTri(T))); }).join('') + '</section>' +
      '<section class="bu-sec"><h3><i>1</i>Observados por especialidade</h3>' + ESP_TRI.map(function (e) { var v = totTriEsp(T, e[0]); return barra(e[1], v, maxE, '#0B5CAD', pct(v, totTri(T))); }).join('') + '</section></div>';
    // Internamentos por especialidade
    h += '<section class="bu-sec"><h3><i>2</i>Internamentos, óbitos e verificações por especialidade</h3><div class="bu-wrap"><table class="bu-tab bu-grade"><thead><tr><th></th>' + ESP_INT.map(function (e) { return '<th>' + e[1] + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody>' +
      LIN_INT.map(function (l) { return '<tr><th>' + l[1] + '</th>' + ESP_INT.map(function (e) { return '<td class="v">' + n0(T.intern[l[0]][e[0]]) + '</td>'; }).join('') + '<td class="t">' + n0(totInt(T, l[0])) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    // Idade e movimento
    h += '<div class="bu-duas"><section class="bu-sec"><h3><i>4</i>Por especialidade e faixa etária</h3><table class="bu-tab bu-grade"><thead><tr><th>Especialidade</th><th>&lt; 15</th><th>15+</th><th>Total</th></tr></thead><tbody>' + ESP_IDADE.map(function (e) { return '<tr><th>' + e[1] + '</th><td class="v">' + n0(T.idade[e[0]].menor) + '</td><td class="v">' + n0(T.idade[e[0]].maior) + '</td><td class="t">' + n0(num(T.idade[e[0]].menor) + num(T.idade[e[0]].maior)) + '</td></tr>'; }).join('') + '</tbody></table></section>' +
      '<section class="bu-sec"><h3><i>4</i>Movimento do banco</h3><table class="bu-tab bu-grade"><thead><tr><th>Movimento</th><th>Médica</th><th>Cirúrgica</th><th>Total</th></tr></thead><tbody>' + MOV.map(function (m) { return '<tr><th>' + m[1] + '</th><td class="v">' + n0(T.mov[m[0]].medica) + '</td><td class="v">' + n0(T.mov[m[0]].cirurgica) + '</td><td class="t">' + n0(totMov(T, m[0])) + '</td></tr>'; }).join('') + '</tbody></table></section></div>';
    // Sinistralidade
    var sl = SINIS.map(function (s) { return [s[1], num(T.sinis[s[0]])]; }).filter(function (x) { return x[1]; }).sort(function (a, b) { return b[1] - a[1]; }), maxS = sl.length ? sl[0][1] : 1;
    h += '<div class="bu-duas"><section class="bu-sec"><h3><i>5</i>Sinistralidade</h3>' + (sl.length ? sl.map(function (x) { return barra(x[0], x[1], maxS, '#EA580C', pct(x[1], somaO(T.sinis))); }).join('') : '<p class="bu-vazio">Sem registos.</p>') + '</section>';
    // Médicos de banco
    var maxB = R.bancos.length ? R.bancos[0].n : 1;
    h += '<section class="bu-sec"><h3><i>★</i>Bancos feitos por médico</h3>' + (R.bancos.length ? R.bancos.map(function (b) { return barra(b.nome + ' · ' + b.esp, b.n, maxB, '#0E9F9A', b.n === 1 ? '1 banco' : b.n + ' bancos'); }).join('') : '<p class="bu-vazio">Ainda sem equipas registadas neste período.</p>') + '</section></div>';
    // Transferências
    var tl = function (o, cor, tit, n) { var l = lista(o).filter(function (x) { return x.n; }), mx = l.length ? l[0].n : 1; return '<section class="bu-sec"><h3><i>' + n + '</i>' + tit + '</h3>' + (l.length ? l.map(function (x) { return barra(x.nome, x.n, mx, cor); }).join('') : '<p class="bu-vazio">Sem registos.</p>') + '</section>'; };
    h += '<div class="bu-duas">' + tl(T.transfRec, '#0E9F9A', 'Transferências recebidas por unidade', 6) + '<div>' + tl(T.transfEf, '#D97706', 'Transferências efectuadas por unidade', 6) + tl(T.transfEsp, '#7C3AED', 'Transferências por especialidade', 6) + '</div></div>';
    // Diagnósticos
    h += '<section class="bu-sec"><h3><i>' + svg(IC.busca) + '</i>Pesquisar uma doença no período <small>casos, frequência, género e idade — observados e óbitos</small></h3><div id="bu-diag-pesq"></div></section>';
    h += relDiag(T.diag, '20 principais diagnósticos dos observados', 20, '#0B5CAD', 7, 'Casos') + relDiag(T.diagObitos, '10 principais diagnósticos dos óbitos', 10, '#DC2626', 8, 'Óbitos');
    out.innerHTML = h;
    if (window.ZeloDiagPesquisa) window.ZeloDiagPesquisa.montar($('bu-diag-pesq'), function () {
      var it = [];
      R.regs.forEach(function (r) {
        [['diag', 'Observados'], ['diagObitos', 'Óbitos']].forEach(function (cg) {
          Object.keys(r[cg[0]] || {}).forEach(function (k) {
            var x = r[cg[0]][k]; if (!x || !x.nome) return;
            var base = { nome: nomeDiag(x.nome), cid: x.cid || '', data: r.data, grupo: cg[1] }, comG = 0;
            if (temG(x.g)) GCOL.forEach(function (c) { var v = num(x.g[c]); if (v) { comG += v; it.push(Object.assign({ n: v, sexo: c.charAt(0) === 'm' ? 'M' : 'F', faixa: FX[+c.slice(1)] + ' anos' }, base)); } });
            var resto = totD(x) - comG; if (resto > 0) it.push(Object.assign({ n: resto, sexo: null, faixa: null }, base));
          });
        });
      });
      return { itens: it, faixas: FX.map(function (f) { return f + ' anos'; }), periodo: per.label.replace(/^[^—]+— /, ''), dias: R.nDias, grupos: ['Observados', 'Óbitos'] };
    });
  }

  // ═════════════ PDF ═════════════
  function comPDF(fn) {
    var t = window.ZeloPdfTardio, ok = function () { return window.jspdf && window.jspdf.jsPDF && typeof window.jspdf.jsPDF.API.autoTable === 'function'; };
    if (ok()) return fn();
    toast('A preparar o PDF…');
    var falhou = function () { toast('O gerador de PDF não carregou. Verifique a ligação e tente de novo.', 'erro'); };
    (t && t.carregar ? t.carregar() : Promise.resolve(false)).then(function () { if (ok()) fn(); else falhou(); }, falhou);
  }
  function novoDoc(titulo, sub) {
    var J = window.jspdf.jsPDF, doc = new J({ orientation: 'landscape', unit: 'mm', format: 'a4' }), W = 297;
    doc.__cab = function () {
      doc.setDrawColor(40); doc.setLineWidth(0.3); doc.roundedRect(10, 8, W - 20, 17, 3, 3);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(30); doc.text('REPÚBLICA DE ANGOLA · MINISTÉRIO DA SAÚDE', 14, 13);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text('HOSPITAL DO PRENDA', 14, 18.5); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.text('Serviço de Estatística', 14, 22.5);
      doc.line(78, 11, 78, 22);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(titulo, 180, 15.5, { align: 'center' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(sub, 180, 21, { align: 'center' });
    };
    doc.__rod = function (i, n) { doc.setDrawColor(150); doc.line(10, 200, W - 10, 200); doc.setFontSize(7); doc.setTextColor(60); doc.text('Hospital do Prenda · Serviço de Estatística', 10, 204); doc.text(titulo, W / 2, 204, { align: 'center' }); doc.text('Página ' + i + ' de ' + n, W - 10, 204, { align: 'right' }); };
    return doc;
  }
  function secPDF(doc, n, t, y) { doc.setDrawColor(40); doc.circle(13.5, y - 1.3, 2.6); doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(20); doc.text(String(n), 13.5, y - 0.3, { align: 'center' }); doc.setFontSize(10); doc.text(t, 19, y); doc.setDrawColor(120); doc.line(19, y + 1.6, 287, y + 1.6); return y + 4; }
  function tabPDF(doc, y, cab, linhas, o) {
    o = o || {};
    doc.autoTable({ startY: y, head: [cab], body: linhas, foot: o.foot ? [o.foot] : undefined, theme: 'grid', margin: { left: o.x || 10, right: o.direita || 10 }, tableWidth: o.w || 'auto',
      styles: { fontSize: o.fs || 8, cellPadding: 1.4, lineColor: [60, 60, 60], lineWidth: 0.2, textColor: 20, halign: 'center', valign: 'middle' },
      headStyles: { fillColor: [240, 240, 240], textColor: 20, fontStyle: 'bold' }, footStyles: { fillColor: [240, 240, 240], textColor: 20, fontStyle: 'bold' },
      columnStyles: o.cols || { 0: { halign: 'left', fontStyle: 'bold' } } });
    return doc.lastAutoTable.finalY;
  }
  function pdfDiagGF(doc, y, l, rot, pctTot) {
    var head = [[{ content: 'N.º', rowSpan: 2 }, { content: 'CID', rowSpan: 2 }, { content: 'Diagnóstico', rowSpan: 2 }].concat(FX.map(function (f) { return { content: f + ' anos', colSpan: 2 }; })).concat([{ content: 'M', rowSpan: 2 }, { content: 'F', rowSpan: 2 }, { content: rot, rowSpan: 2 }]).concat(pctTot ? [{ content: '%', rowSpan: 2 }] : []), [].concat.apply([], FX.map(function () { return ['M', 'F']; }))];
    var body = l.length ? l.map(function (x, i) { return [i + 1, x.cid || '', x.nome].concat(GCOL.map(function (c) { return num(x.g[c]) || ''; })).concat([n0(sexoD(x, 'm')), n0(sexoD(x, 'f')), n0(x.n)]).concat(pctTot ? [pct(x.n, pctTot)] : []); }) : [['', '', 'Sem registos'].concat(GCOL.map(function () { return ''; })).concat(['', '', '']).concat(pctTot ? [''] : [])];
    doc.autoTable({ startY: y, head: head, body: body, theme: 'grid', margin: { left: 10, right: 10 },
      styles: { fontSize: 7.5, cellPadding: 1.2, lineColor: [60, 60, 60], lineWidth: 0.2, textColor: 20, halign: 'center', valign: 'middle' },
      headStyles: { fillColor: [240, 240, 240], textColor: 20, fontStyle: 'bold' }, columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 16 }, 2: { halign: 'left', cellWidth: 80 } } });
    return doc.lastAutoTable.finalY;
  }
  function v(x) { return x == null || x === 0 ? (x === 0 ? '0' : '') : n0(x); }
  function pdfDia(d) {
    comPDF(function () {
      var rec = lerRegisto(d); if (!rec) { toast('Guarde o dia primeiro.', 'erro'); return; }
      var r = normalizar(rec.snapshot, d), doc = novoDoc('Relatório Diário do Banco de Urgência', 'Banco de Urgência  ·  Ficha de recolha de dados'), y;
      // Página 1
      doc.__cab(); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('Data:  ' + fmtD(d), 12, 33); doc.text('Turno:  24 horas', 90, 33);
      y = secPDF(doc, 1, 'OBSERVADOS POR TRIAGEM DE MANCHESTER (POR ESPECIALIDADE)', 41);
      y = tabPDF(doc, y, [''].concat(ESP_TRI.map(function (e) { return e[1]; })).concat(['Total']), CORES.map(function (c) { return [c[1]].concat(ESP_TRI.map(function (e) { return v(r.triagem[c[0]][e[0]]); })).concat([n0(totTriCor(r, c[0]))]); }),
        { foot: ['Total'].concat(ESP_TRI.map(function (e) { return n0(totTriEsp(r, e[0])); })).concat([n0(totTri(r))]) });
      y = secPDF(doc, 2, 'INTERNAMENTOS, ÓBITOS E VERIFICAÇÕES POR ESPECIALIDADE', y + 8);
      y = tabPDF(doc, y, [''].concat(ESP_INT.map(function (e) { return e[1]; })).concat(['Total']), LIN_INT.map(function (l) { return [l[1]].concat(ESP_INT.map(function (e) { return v(r.intern[l[0]][e[0]]); })).concat([n0(totInt(r, l[0]))]); }));
      y = secPDF(doc, 3, 'CAMAS E EXISTÊNCIA DE PACIENTES NO BANCO', y + 8);
      var y3 = tabPDF(doc, y, ['', 'SOH', 'SOM', 'Total'], [['N.º de camas', v(r.camas.soh), v(r.camas.som), n0(num(r.camas.soh) + num(r.camas.som))], ['EXISTÊNCIA DE PACIENTES NO BANCO', v(r.exist.soh), v(r.exist.som), n0(num(r.exist.soh) + num(r.exist.som))]], { w: 190, fs: 9 });
      tabPDF(doc, y, ['N.º de pacientes na pequena cirurgia'], [[v(r.pequenaCirurgia)]], { x: 210, w: 77, fs: 9, cols: {} });
      doc.addPage();
      // Página 2
      y = secPDF(doc, 4, 'DOENTES ATENDIDOS POR ESPECIALIDADE E FAIXA ETÁRIA · MOVIMENTO DO BANCO DE URGÊNCIA', 14);
      var cols1 = { 0: { halign: 'center' }, 1: { halign: 'left', fontStyle: 'bold' } };
      tabPDF(doc, y, ['N.º', 'Especialidade', 'Menor de 15 anos', '15 anos e mais', 'Total'], ESP_IDADE.map(function (e, i) { return [i + 1, e[1], v(r.idade[e[0]].menor), v(r.idade[e[0]].maior), n0(num(r.idade[e[0]].menor) + num(r.idade[e[0]].maior))]; }),
        { w: 135, cols: cols1, foot: ['', 'Total geral', n0(totIdade(r, 'menor')), n0(totIdade(r, 'maior')), n0(totIdade(r, 'menor') + totIdade(r, 'maior'))] });
      tabPDF(doc, y, ['N.º', 'Movimento', 'Urgência médica (clínica)', 'Urgência cirúrgica', 'Total'], MOV.map(function (m, i) { return [i + 1, m[1], v(r.mov[m[0]].medica), v(r.mov[m[0]].cirurgica), n0(totMov(r, m[0]))]; }), { x: 152, w: 135, cols: cols1 });
      y = secPDF(doc, 5, 'DOENTES ATENDIDOS POR SINISTRALIDADE', 112);
      var meio = Math.ceil(SINIS.length / 2);
      tabPDF(doc, y, ['N.º', 'Sinistralidade', 'Frequência'], SINIS.slice(0, meio).map(function (s, i) { return [i + 1, s[1], v(r.sinis[s[0]])]; }), { w: 135, cols: cols1 });
      tabPDF(doc, y, ['N.º', 'Sinistralidade', 'Frequência'], SINIS.slice(meio).map(function (s, i) { return [meio + i + 1, s[1], v(r.sinis[s[0]])]; }), { x: 152, w: 135, cols: cols1, foot: ['', 'Total', n0(somaO(r.sinis))] });
      doc.addPage();
      // Página 3
      y = secPDF(doc, 6, 'TRANSFERÊNCIAS RECEBIDAS E EFECTUADAS, POR UNIDADE', 14);
      var un = function (o, fixas) { var ls = fixas.map(function (u) { var k = chaveNome(u); return [u, o[k] && o[k].n]; }); Object.keys(o).forEach(function (k) { if (fixas.map(chaveNome).indexOf(k) < 0 && o[k] && o[k].nome) ls.push([o[k].nome, o[k].n]); }); return ls.map(function (x, i) { return [i + 1, x[0], v(x[1])]; }); };
      doc.setFontSize(9); doc.text('Recebidas', 10, y + 3); doc.text('Efectuadas', 152, y + 3);
      tabPDF(doc, y + 5, ['N.º', 'Unidade de origem', 'N.º de casos'], un(r.transfRec, UN_REC), { w: 135, cols: cols1, fs: 7.5, foot: ['', 'Total', n0(somaO(r.transfRec))] });
      var yE = tabPDF(doc, y + 5, ['N.º', 'Unidade de destino', 'N.º de casos'], un(r.transfEf, UN_EF), { x: 152, w: 135, cols: cols1, fs: 7.5, foot: ['', 'Total', n0(somaO(r.transfEf))] });
      doc.text('Transferências por especialidade', 152, yE + 7);
      tabPDF(doc, yE + 9, ['N.º', 'Especialidade', 'N.º de casos'], un(r.transfEsp, ESP_TRANSF), { x: 152, w: 135, cols: cols1, fs: 7.5, foot: ['', 'Total', n0(somaO(r.transfEsp))] });
      doc.addPage();
      // Página 4
      y = secPDF(doc, 7, '20 PRINCIPAIS DIAGNÓSTICOS DOS OBSERVADOS', 14);
      var dg = lista(r.diag), lin = function (l, ini, n) { var o = []; for (var i = ini; i < ini + n; i++) o.push([i + 1, l[i] ? (l[i].cid || '') : '', l[i] ? l[i].nome : '', l[i] ? n0(l[i].n) : '']); return o; };
      cols1 = { 0: { halign: 'center', cellWidth: 9 }, 1: { halign: 'center', cellWidth: 16 }, 2: { halign: 'left', fontStyle: 'bold' } };
      tabPDF(doc, y, ['N.º', 'CID', 'Diagnóstico', 'N.º de casos'], lin(dg, 0, 10), { w: 135, cols: cols1 });
      var y7 = tabPDF(doc, y, ['N.º', 'CID', 'Diagnóstico', 'N.º de casos'], lin(dg, 10, 10), { x: 152, w: 135, cols: cols1 });
      y = secPDF(doc, 8, '10 PRINCIPAIS DIAGNÓSTICOS DOS ÓBITOS', y7 + 8);
      var dob = lista(r.diagObitos);
      tabPDF(doc, y, ['N.º', 'CID', 'Diagnóstico', 'N.º de óbitos'], lin(dob, 0, 5), { w: 135, cols: cols1 });
      var y8 = tabPDF(doc, y, ['N.º', 'CID', 'Diagnóstico', 'N.º de óbitos'], lin(dob, 5, 5), { x: 152, w: 135, cols: cols1 });
      doc.setFont('helvetica', 'normal'); doc.line(98, y8 + 20, 199, y8 + 20); doc.setFontSize(9); doc.text('Responsável pelo preenchimento', 148.5, y8 + 25, { align: 'center' });
      var eqN = Object.keys(r.equipa || {}).filter(function (k) { return r.equipa[k]; }).map(function (id) { var m = medicos()[id]; return m ? m.nome + ' (' + m.esp + ')' : null; }).filter(Boolean);
      if (eqN.length) { doc.setFontSize(8); doc.text(doc.splitTextToSize('Médicos de banco: ' + eqN.join('; '), 270), 10, y8 + 33); }
      if (dg.length || dob.length) { doc.addPage(); var y9 = secPDF(doc, 7, 'DIAGNÓSTICOS DOS OBSERVADOS POR GÉNERO E FAIXA ETÁRIA', 14); y9 = pdfDiagGF(doc, y9, dg, 'Casos'); y9 = secPDF(doc, 8, 'DIAGNÓSTICOS DOS ÓBITOS POR GÉNERO E FAIXA ETÁRIA', y9 + 8); pdfDiagGF(doc, y9, dob, 'Óbitos'); }
      var n = doc.getNumberOfPages(); for (var i = 1; i <= n; i++) { doc.setPage(i); doc.__rod(i, n); }
      doc.save('Banco_Urgencia_Relatorio_Diario_' + d + '.pdf');
    });
  }
  function pdfRelatorio() {
    if (!ultimoR || !ultimoR.nDias) { toast('Sem dados neste período.', 'erro'); return; }
    comPDF(function () {
      var R = ultimoR, T = R.T, doc = novoDoc('Relatório do Banco de Urgência', R.periodo.label + '  ·  ' + R.nDias + ' de ' + R.diasPeriodo + ' dia(s) preenchidos'), y;
      doc.__cab();
      y = secPDF(doc, 'i', 'INDICADORES DO PERÍODO', 34);
      y = tabPDF(doc, y, ['Indicador', 'Total', 'Média por dia', '%'], [['Doentes observados', n0(R.obs), n1(R.obs / R.nDias), '100%'], ['Internados', n0(R.internados), n1(R.internados / R.nDias), pct(R.internados, R.obs)], ['Óbitos', n0(R.obitos), n1(R.obitos / R.nDias), pct(R.obitos, R.obs)], ['Verificações', n0(R.verificacoes), n1(R.verificacoes / R.nDias), pct(R.verificacoes, R.obs)],
        ['Transferências recebidas', n0(somaO(T.transfRec)), n1(somaO(T.transfRec) / R.nDias), ''], ['Transferências efectuadas', n0(somaO(T.transfEf)), n1(somaO(T.transfEf) / R.nDias), ''], ['Sinistralidade', n0(somaO(T.sinis)), n1(somaO(T.sinis) / R.nDias), pct(somaO(T.sinis), R.obs)], ['Pequena cirurgia', n0(T.pequenaCirurgia), n1(num(T.pequenaCirurgia) / R.nDias), ''], ['Existência média no banco', n1(R.existMedia), '', '']], { w: 160 });
      y = secPDF(doc, 1, 'OBSERVADOS POR TRIAGEM DE MANCHESTER (POR ESPECIALIDADE)', y + 8);
      y = tabPDF(doc, y, [''].concat(ESP_TRI.map(function (e) { return e[1]; })).concat(['Total', '%']), CORES.map(function (c) { return [c[1]].concat(ESP_TRI.map(function (e) { return n0(T.triagem[c[0]][e[0]]); })).concat([n0(totTriCor(T, c[0])), pct(totTriCor(T, c[0]), totTri(T))]); }), { foot: ['Total'].concat(ESP_TRI.map(function (e) { return n0(totTriEsp(T, e[0])); })).concat([n0(totTri(T)), '100%']) });
      doc.addPage();
      y = secPDF(doc, 2, 'INTERNAMENTOS, ÓBITOS E VERIFICAÇÕES POR ESPECIALIDADE', 14);
      y = tabPDF(doc, y, [''].concat(ESP_INT.map(function (e) { return e[1]; })).concat(['Total']), LIN_INT.map(function (l) { return [l[1]].concat(ESP_INT.map(function (e) { return n0(T.intern[l[0]][e[0]]); })).concat([n0(totInt(T, l[0]))]); }));
      y = secPDF(doc, 4, 'FAIXA ETÁRIA E MOVIMENTO', y + 8);
      tabPDF(doc, y, ['Especialidade', '< 15', '15+', 'Total'], ESP_IDADE.map(function (e) { return [e[1], n0(T.idade[e[0]].menor), n0(T.idade[e[0]].maior), n0(num(T.idade[e[0]].menor) + num(T.idade[e[0]].maior))]; }), { w: 135 });
      y = tabPDF(doc, y, ['Movimento', 'Médica', 'Cirúrgica', 'Total'], MOV.map(function (m) { return [m[1], n0(T.mov[m[0]].medica), n0(T.mov[m[0]].cirurgica), n0(totMov(T, m[0]))]; }), { x: 152, w: 135 });
      doc.addPage();
      y = secPDF(doc, 'B', 'BANCOS FEITOS POR MÉDICO', 14);
      var yB = tabPDF(doc, y, ['Médico', 'Especialidade', 'Bancos'], R.bancos.length ? R.bancos.map(function (b) { return [b.nome, b.esp, b.n]; }) : [['Sem equipas registadas', '', '']], { w: 135 });
      tabPDF(doc, y, ['Sinistralidade', 'Frequência', '%'], SINIS.map(function (s) { return [s[1], n0(T.sinis[s[0]]), pct(num(T.sinis[s[0]]), somaO(T.sinis))]; }), { x: 152, w: 135, fs: 7.5 });
      doc.addPage();
      y = secPDF(doc, 6, 'TRANSFERÊNCIAS', 14);
      var lt = function (o) { var l = lista(o).filter(function (x) { return x.n; }); return l.length ? l.map(function (x) { return [x.nome, n0(x.n)]; }) : [['Sem registos', '']]; };
      tabPDF(doc, y, ['Recebidas — unidade de origem', 'Casos'], lt(T.transfRec), { w: 135, fs: 7.5, foot: ['Total', n0(somaO(T.transfRec))] });
      var yT = tabPDF(doc, y, ['Efectuadas — unidade de destino', 'Casos'], lt(T.transfEf), { x: 152, w: 135, fs: 7.5, foot: ['Total', n0(somaO(T.transfEf))] });
      tabPDF(doc, yT + 4, ['Por especialidade', 'Casos'], lt(T.transfEsp), { x: 152, w: 135, fs: 7.5, foot: ['Total', n0(somaO(T.transfEsp))] });
      doc.addPage();
      estudoPDF(doc, R);
      doc.addPage();
      y = secPDF(doc, 7, '20 PRINCIPAIS DIAGNÓSTICOS DOS OBSERVADOS — POR GÉNERO E FAIXA ETÁRIA', 14);
      y = pdfDiagGF(doc, y, lista(T.diag).slice(0, 20), 'Casos', somaO(T.diag));
      doc.addPage();
      y = secPDF(doc, 8, '10 PRINCIPAIS DIAGNÓSTICOS DOS ÓBITOS — POR GÉNERO E FAIXA ETÁRIA', 14);
      pdfDiagGF(doc, y, lista(T.diagObitos).slice(0, 10), 'Óbitos', somaO(T.diagObitos));
      var n = doc.getNumberOfPages(); for (var i = 1; i <= n; i++) { doc.setPage(i); doc.__rod(i, n); }
      doc.save('Banco_Urgencia_Relatorio_' + R.periodo.tipo + '_' + R.periodo.inicio + '.pdf');
    });
  }

  // ═════════════ Início ═════════════
  // ═════════════ Início: painel (estilo Power BI) ═════════════
  var painelPer = '30d', graficos = [];
  function comChart(fn) {
    if (window.Chart) return fn();
    var s = document.querySelector('script[data-bu-chart]');
    if (!s) { s = document.createElement('script'); s.src = 'chart.umd.min.js'; s.dataset.buChart = '1'; document.head.appendChild(s); }
    s.addEventListener('load', fn); s.addEventListener('error', function () { toast('Os gráficos não carregaram. Verifique a ligação.', 'erro'); });
  }
  function perPainel(tipo) {
    var hoje = hojeISO(), m;
    if (tipo === '7d') return { tipo: '7d', inicio: addDias(hoje, -6), fim: hoje, label: 'Últimos 7 dias' };
    if (tipo === '30d') return { tipo: '30d', inicio: addDias(hoje, -29), fim: hoje, label: 'Últimos 30 dias' };
    m = periodo(tipo, hoje); return m;
  }
  function perAnterior(per) {
    if (per.tipo === '7d' || per.tipo === '30d') { var n = per.tipo === '7d' ? 7 : 30; return { tipo: per.tipo, inicio: addDias(per.inicio, -n), fim: addDias(per.inicio, -1), label: '' }; }
    return periodo(per.tipo, addDias(per.inicio, -1));
  }
  function cor(v) { try { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#4A5A70'; } catch (e) { return '#4A5A70'; } }
  function desenharInicio() {
    var el = $('bu-inicio'); if (!el) return;
    var hoje = hojeISO(), temHoje = !!lerRegisto(hoje);
    var per = perPainel(painelPer), R = agregar(per), R0 = agregar(perAnterior(per)), T = R.T;
    var nd = R.nDias || 1, nd0 = R0.nDias || 0;
    var PER = [['7d', '7 dias'], ['30d', '30 dias'], ['mes', 'Este mês'], ['trimestre', 'Trimestre'], ['ano', 'Este ano']];
    var html = '<div class="pb-topo"><div><h2>Painel do Banco de Urgência</h2><span>' + esc(per.label.replace(/^[^—]+— /, '')) + ' · ' + R.nDias + ' dia(s) com registo' + (nd0 ? ' · comparado com o período anterior' : '') + '</span></div>' +
      '<div class="pb-slicer" role="tablist" aria-label="Período do painel">' + PER.map(function (x) { return '<button type="button" data-painel="' + x[0] + '" class="' + (x[0] === painelPer ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="bu-btn" data-abrir="' + hoje + '">' + (temHoje ? 'Abrir o registo de hoje' : 'Preencher o registo de hoje') + '</button></div>';
    if (!R.nDias) {
      el.innerHTML = html + '<section class="bu-sec pb-vazio"><b>Ainda sem registos neste período.</b><span>Escolha outro período acima ou preencha o registo de hoje.</span></section>' + notaAntiga();
      return;
    }
    // séries diárias (ou mensais, no ano/trimestre)
    var porMes = per.tipo === 'ano' || per.tipo === 'trimestre';
    var grupos = {}, ordem = [];
    R.regs.forEach(function (r) { var k = porMes ? r.data.slice(0, 7) : r.data; if (!grupos[k]) { grupos[k] = []; ordem.push(k); } grupos[k].push(r); });
    var rot = ordem.map(function (k) { return porMes ? MESES[+k.slice(5) - 1].slice(0, 3) : k.slice(8) + '/' + k.slice(5, 7); });
    var serie = function (f) { return ordem.map(function (k) { return grupos[k].reduce(function (a, r) { return a + f(r); }, 0); }); };
    var fObs = function (r) { return totTri(r) || totMov(r, 'observados'); };
    var KP = [
      ['Atendimentos', fObs, '#118DFF', false], ['Internamentos', function (r) { return totInt(r, 'internados'); }, '#12239E', false],
      ['Óbitos', function (r) { return totInt(r, 'obitos') || totMov(r, 'falecidos'); }, '#DC2626', true], ['Transf. recebidas', function (r) { return somaO(r.transfRec); }, '#197278', false],
      ['Transf. efectuadas', function (r) { return somaO(r.transfEf); }, '#D97706', false], ['Sinistralidade', function (r) { return somaO(r.sinis); }, '#EA580C', true]];
    html += '<div class="pb-kpis">' + KP.map(function (k, i) {
      var tot = R.regs.reduce(function (a, r) { return a + k[1](r); }, 0), med = tot / nd;
      var ant = nd0 ? R0.regs.reduce(function (a, r) { return a + k[1](r); }, 0) / nd0 : null, vr = variacao(med, ant, k[3]);
      var taxa = i === 0 ? n1(med) + ' por dia' : pct(tot, R.obs) + ' dos atendimentos';
      return '<div class="pb-kpi" style="--k:' + k[2] + '"><span>' + k[0] + '</span><b>' + n0(tot) + '</b><small>' + taxa + '</small><em class="bu-var ' + vr.c + '">' + (ant == null ? 'sem período anterior' : vr.t + ' vs anterior') + '</em><canvas id="pb-sp' + i + '" height="36"></canvas></div>';
    }).join('') + '</div>';
    var tile = function (id, tit, sub, cls, alt) { return '<section class="pb-tile ' + (cls || '') + '"><header><h3>' + tit + '</h3>' + (sub ? '<small>' + sub + '</small>' : '') + '</header><div class="pb-cv" style="height:' + (alt || 240) + 'px"><canvas id="' + id + '"></canvas></div></section>'; };
    var nDiag = lista(T.diag).length, nOb = lista(T.diagObitos).length;
    html += '<div class="pb-grid">' +
      tile('pb-linha', 'Atendimentos, internamentos e óbitos', porMes ? 'por mês' : 'por dia', 'c8', 260) + tile('pb-tri', 'Observados por triagem de Manchester', n0(totTri(T)) + ' doentes', 'c4', 260) +
      tile('pb-esp', 'Observados por especialidade', '', 'c4') + tile('pb-mort', 'Óbitos e mortalidade por especialidade', 'mortalidade geral ' + pct(R.obitos, R.obs), 'c4') + tile('pb-mov', 'Movimento: urgência médica × cirúrgica', '', 'c4') +
      (nDiag ? tile('pb-diag', 'Diagnósticos mais frequentes', 'top 10 · observados', 'c6', 300) + tile('pb-pir', 'Pirâmide etária dos diagnósticos', 'homens × mulheres por faixa etária', 'c6', 300) : '') +
      tile('pb-sin', 'Sinistralidade', n0(somaO(T.sinis)) + ' casos', 'c4') + tile('pb-hosp', 'Hospitais que mais transferem', 'transferências recebidas', 'c4') + tile('pb-med', 'Bancos por médico', '', 'c4') +
      (nOb ? tile('pb-dob', 'Diagnósticos que mais matam', 'óbitos por diagnóstico · homens e mulheres', 'c12', 220) : '') + '</div>' + notaAntiga();
    el.innerHTML = html;
    comChart(function () { if (vistaAtual === 'inicio') graficosPainel(R, KP, rot, serie, ordem, grupos); });
  }
  function notaAntiga() { return ''; }
  function graficosPainel(R, KP, rot, serie) {
    graficos.forEach(function (g) { try { g.destroy(); } catch (e) {} }); graficos = [];
    var C = window.Chart, T = R.T, tinta = cor('--ink2'), linha = cor('--line');
    C.defaults.font.family = "'Segoe UI', Inter, Roboto, Arial, sans-serif"; C.defaults.font.size = 11.5; C.defaults.color = tinta;
    // cores com significado (triagem, género): fora do estilo automático dos gráficos do ZELO
    var centro = { id: 'buCentro', afterDraw: function (ch) {
      if (ch.config.type !== 'doughnut') return; var m = ch.getDatasetMeta(0); if (!m || !m.data.length) return;
      var t = ch.data.datasets[0].data.reduce(function (a, v) { return a + (+v || 0); }, 0); if (ch.$semDados) t = 0;
      var x = m.data[0].x, y = m.data[0].y, c = ch.ctx; c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = cor('--ink') || '#0F1B2D'; c.font = '800 24px "Plus Jakarta Sans", Inter, sans-serif'; c.fillText(t.toLocaleString('pt-PT'), x, y - 7);
      c.fillStyle = cor('--ink3') || '#7A889C'; c.font = '600 11px Inter, sans-serif'; c.fillText('Total', x, y + 13); c.restore();
    } };
    var valores = { id: 'buValores', afterDatasetsDraw: function (ch) {
      if (ch.config.type !== 'bar' || ch.data.datasets.length !== 1) return; var c = ch.ctx, h = ch.options.indexAxis === 'y';
      c.save(); c.fillStyle = cor('--ink') || '#0F1B2D'; c.font = '700 11px Inter, sans-serif';
      ch.getDatasetMeta(0).data.forEach(function (el, i) { var v = ch.data.datasets[0].data[i]; if (!v) return; if (h) { c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(v, el.x + 5, el.y); } else { c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(v, el.x, el.y - 3); } });
      c.restore();
    } };
    var novo = function (id, cfg) { var c = $(id); if (!c) return; cfg.zeloSemEstilo = true; cfg.plugins = [centro, valores]; var g = new C(c, cfg); if (id === 'pb-sin' && cfg.data.labels[0] === 'Sem casos') g.$semDados = true; graficos.push(g); };
    var eixos = function (horiz, extra) { var g = { grid: { color: linha }, border: { display: false }, ticks: { precision: 0 } }, n = { grid: { display: false }, border: { display: false } }; return Object.assign(horiz ? { x: g, y: n } : { x: n, y: g }, extra || {}); };
    var base = { responsive: true, maintainAspectRatio: false, animation: { duration: 500 }, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#fff', titleColor: '#252423', bodyColor: '#605E5C', borderColor: '#C8C6C4', borderWidth: 1, padding: 10, cornerRadius: 2 } } };
    var opts = function (o) { return Object.assign({ layout: { padding: { right: 28, top: 14 } } }, base, o, { plugins: Object.assign({}, base.plugins, o && o.plugins) }); };
    // mini-gráficos dos indicadores
    KP.forEach(function (k, i) { novo('pb-sp' + i, { type: 'line', data: { labels: rot, datasets: [{ data: serie(k[1]), borderColor: k[2], backgroundColor: k[2] + '22', fill: true, tension: 0, pointRadius: 0, borderWidth: 2 }] }, options: opts({ scales: { x: { display: false }, y: { display: false, beginAtZero: true } }, plugins: { tooltip: { enabled: false } }, animation: false }) }); });
    // linha temporal
    novo('pb-linha', { type: 'line', data: { labels: rot, datasets: [
      { label: 'Atendimentos', data: serie(KP[0][1]), borderColor: '#118DFF', backgroundColor: 'rgba(17,141,255,.18)', fill: true, tension: 0, pointRadius: 3, borderWidth: 2.5 },
      { label: 'Internamentos', data: serie(KP[1][1]), borderColor: '#12239E', tension: 0, pointRadius: 2, borderWidth: 2 },
      { label: 'Óbitos', data: serie(KP[2][1]), borderColor: '#DC2626', tension: 0, pointRadius: 2, borderWidth: 2 }] },
      options: opts({ interaction: { mode: 'index', intersect: false }, scales: eixos(false, { y: { beginAtZero: true, grid: { color: linha }, border: { display: false }, ticks: { precision: 0 } } }), plugins: { legend: { display: true, position: 'top', align: 'start', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } } }) });
    // triagem
    novo('pb-tri', { type: 'doughnut', data: { labels: CORES.map(function (c) { return c[1]; }), datasets: [{ data: CORES.map(function (c) { return totTriCor(T, c[0]); }), backgroundColor: CORES.map(function (c) { return c[2]; }), borderColor: cor('--sur') || '#fff', borderWidth: 2 }] },
      options: opts({ cutout: '62%', plugins: { legend: { display: true, position: 'right', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } } }) });
    // especialidades
    novo('pb-esp', { type: 'bar', data: { labels: ESP_TRI.map(function (e) { return e[1]; }), datasets: [{ data: ESP_TRI.map(function (e) { return totTriEsp(T, e[0]); }), backgroundColor: '#118DFF', borderRadius: 0, maxBarThickness: 22 }] }, options: opts({ indexAxis: 'y', scales: eixos(true) }) });
    novo('pb-mort', { type: 'bar', data: { labels: ESP_INT.map(function (e) { return e[1]; }), datasets: [
      { label: 'Óbitos', data: ESP_INT.map(function (e) { return num(T.intern.obitos[e[0]]); }), backgroundColor: '#DC2626', borderRadius: 0, maxBarThickness: 26, yAxisID: 'y' },
      { type: 'line', label: 'Mortalidade (%)', data: ESP_INT.map(function (e) { var o = totTriEsp(T, e[0]); return o ? Math.round(num(T.intern.obitos[e[0]]) / o * 1000) / 10 : 0; }), borderColor: '#0F1B2D', pointBackgroundColor: '#0F1B2D', pointRadius: 3, borderWidth: 1.5, yAxisID: 'y2' }] },
      options: opts({ scales: { x: { grid: { display: false }, border: { display: false }, ticks: { autoSkip: false, maxRotation: 40 } }, y: { beginAtZero: true, grid: { color: linha }, border: { display: false }, ticks: { precision: 0 } }, y2: { position: 'right', beginAtZero: true, grid: { display: false }, border: { display: false }, ticks: { callback: function (v) { return v + '%'; } } } }, plugins: { legend: { display: true, position: 'top', align: 'start', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } } }) });
    novo('pb-mov', { type: 'bar', data: { labels: MOV.map(function (m) { return m[1].replace('Transferidos para ', 'Transf. ').replace('Vindos de outros hospitais', 'Vindos de outros hosp.'); }), datasets: [
      { label: 'Médica', data: MOV.map(function (m) { return num(T.mov[m[0]].medica); }), backgroundColor: '#118DFF', borderRadius: 0, maxBarThickness: 18 },
      { label: 'Cirúrgica', data: MOV.map(function (m) { return num(T.mov[m[0]].cirurgica); }), backgroundColor: '#197278', borderRadius: 0, maxBarThickness: 18 }] },
      options: opts({ indexAxis: 'y', scales: { x: { stacked: true, grid: { color: linha }, border: { display: false }, ticks: { precision: 0 } }, y: { stacked: true, grid: { display: false }, border: { display: false } } }, plugins: { legend: { display: true, position: 'top', align: 'start', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } } }) });
    // diagnósticos
    var ld = lista(T.diag).slice(0, 10);
    novo('pb-diag', { type: 'bar', data: { labels: ld.map(function (x) { return (x.cid ? x.cid + ' · ' : '') + (x.nome.length > 34 ? x.nome.slice(0, 33) + '…' : x.nome); }), datasets: [
      { label: 'Homens', data: ld.map(function (x) { return sexoD(x, 'm'); }), backgroundColor: '#118DFF', borderRadius: 0, maxBarThickness: 20 },
      { label: 'Mulheres', data: ld.map(function (x) { return sexoD(x, 'f'); }), backgroundColor: '#E044A7', borderRadius: 0, maxBarThickness: 20 },
      { label: 'Sem género', data: ld.map(function (x) { return Math.max(0, x.n - sexoD(x, 'm') - sexoD(x, 'f')); }), backgroundColor: '#94A3B8', borderRadius: 0, maxBarThickness: 20 }] },
      options: opts({ indexAxis: 'y', scales: { x: { stacked: true, grid: { color: linha }, border: { display: false }, ticks: { precision: 0 } }, y: { stacked: true, grid: { display: false }, border: { display: false } } }, plugins: { legend: { display: true, position: 'top', align: 'start', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } } }) });
    var todos = lista(T.diag);
    var fxM = FX.map(function (f, i) { return -todos.reduce(function (a, x) { return a + num(x.g['m' + i]); }, 0); }), fxF = FX.map(function (f, i) { return todos.reduce(function (a, x) { return a + num(x.g['f' + i]); }, 0); });
    novo('pb-pir', { type: 'bar', data: { labels: FX.slice().map(function (f) { return f + ' anos'; }), datasets: [
      { label: 'Homens', data: fxM, backgroundColor: '#118DFF', borderRadius: 0, maxBarThickness: 30 }, { label: 'Mulheres', data: fxF, backgroundColor: '#E044A7', borderRadius: 0, maxBarThickness: 30 }] },
      options: opts({ indexAxis: 'y', scales: { x: { stacked: true, grid: { color: linha }, border: { display: false }, ticks: { precision: 0, callback: function (v) { return Math.abs(v); } } }, y: { stacked: true, reverse: true, grid: { display: false }, border: { display: false } } },
        plugins: { legend: { display: true, position: 'top', align: 'start', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + Math.abs(c.raw); } } } } }) });
    // sinistralidade
    var ls = SINIS.map(function (x) { return [x[1], num(T.sinis[x[0]])]; }).filter(function (x) { return x[1]; }).sort(function (a, b) { return b[1] - a[1]; });
    var PAL = ['#EA580C', '#F59E0B', '#118DFF', '#197278', '#12239E', '#E044A7', '#64748B'];
    var top6 = ls.slice(0, 6), outros = ls.slice(6).reduce(function (a, x) { return a + x[1]; }, 0); if (outros) top6.push(['Outros', outros]);
    novo('pb-sin', { type: 'doughnut', data: { labels: top6.length ? top6.map(function (x) { return x[0]; }) : ['Sem casos'], datasets: [{ data: top6.length ? top6.map(function (x) { return x[1]; }) : [1], backgroundColor: top6.length ? PAL : ['#E2E8F0'], borderColor: cor('--sur') || '#fff', borderWidth: 2 }] },
      options: opts({ cutout: '58%', plugins: { legend: { display: true, position: 'right', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } }, tooltip: { enabled: !!top6.length } } }) });
    var lh = lista(T.transfRec).filter(function (x) { return x.n; }).slice(0, 8);
    novo('pb-hosp', { type: 'bar', data: { labels: lh.map(function (x) { return x.nome.length > 26 ? x.nome.slice(0, 25) + '…' : x.nome; }), datasets: [{ data: lh.map(function (x) { return x.n; }), backgroundColor: '#197278', borderRadius: 0, maxBarThickness: 20 }] }, options: opts({ indexAxis: 'y', scales: eixos(true) }) });
    var lb = R.bancos.slice(0, 10);
    novo('pb-med', { type: 'bar', data: { labels: lb.map(function (b) { return b.nome; }), datasets: [{ data: lb.map(function (b) { return b.n; }), backgroundColor: '#118DFF', borderRadius: 0, maxBarThickness: 20 }] }, options: opts({ indexAxis: 'y', scales: eixos(true), plugins: { tooltip: { callbacks: { afterLabel: function (c) { return lb[c.dataIndex].esp; } } } } }) });
    var lo = lista(T.diagObitos).slice(0, 10);
    novo('pb-dob', { type: 'bar', data: { labels: lo.map(function (x) { return (x.cid ? x.cid + ' · ' : '') + x.nome; }), datasets: [
      { label: 'Homens', data: lo.map(function (x) { return sexoD(x, 'm'); }), backgroundColor: '#118DFF', borderRadius: 0, maxBarThickness: 26 },
      { label: 'Mulheres', data: lo.map(function (x) { return sexoD(x, 'f'); }), backgroundColor: '#E044A7', borderRadius: 0, maxBarThickness: 26 },
      { label: 'Sem género', data: lo.map(function (x) { return Math.max(0, x.n - sexoD(x, 'm') - sexoD(x, 'f')); }), backgroundColor: '#94A3B8', borderRadius: 0, maxBarThickness: 26 }] },
      options: opts({ scales: { x: { stacked: true, grid: { display: false }, border: { display: false } }, y: { stacked: true, beginAtZero: true, grid: { color: linha }, border: { display: false }, ticks: { precision: 0 } } }, plugins: { legend: { display: true, position: 'top', align: 'start', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true } } } }) });
  }

  // ═════════════ Navegação e arranque ═════════════
  var vistaAtual = 'inicio';
  function irPara(v) {
    vistaAtual = v;
    document.querySelectorAll('[data-vista]').forEach(function (b) { b.classList.toggle('on', b.dataset.vista === v); });
    document.querySelectorAll('.bu-vista').forEach(function (s) { s.hidden = s.id !== 'vista-' + v; });
    document.body.classList.toggle('bu-registo', v === 'registo');
    if (v === 'inicio') desenharInicio(); if (v === 'historico') desenharHistorico(); if (v === 'relatorio') desenharRelatorio(); if (v === 'medicos') desenharMedicos();
    try { sessionStorage.setItem('bu_vista', v); } catch (e) {}
    window.scrollTo(0, 0);
  }
  function aposGravar() { if (vistaAtual === 'historico') desenharHistorico(); if (vistaAtual === 'inicio') desenharInicio(); if (vistaAtual === 'relatorio') desenharRelatorio(); if (vistaAtual === 'medicos') desenharMedicos(); }
  function bloqueado() { return !!window.__zeloAcessoBloqueado; }
  function acessoConfirmado() {
    return new Promise(function (res) { var t0 = Date.now(); (function v() { if (bloqueado()) return res(false); var vis = getComputedStyle(document.documentElement).visibility === 'visible'; if (vis && Date.now() - t0 > 300) return res(true); if (Date.now() - t0 > 30000) return res(!bloqueado()); setTimeout(v, 150); })(); });
  }
  function arrancar() {
    try { var pg = localStorage.getItem('bu_painel'); if (/^(7d|30d|mes|trimestre|ano)$/.test(pg || '')) painelPer = pg; } catch (x) {}
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vista]'); if (b) { e.preventDefault(); irPara(b.dataset.vista); return; }
      var pp = e.target.closest('[data-painel]'); if (pp) { painelPer = pp.dataset.painel; try { localStorage.setItem('bu_painel', painelPer); } catch (x) {} desenharInicio(); return; }
      var vai = e.target.closest('[data-vai]'); if (vai) { irPara(vai.dataset.vai); return; }
      var ab = e.target.closest('[data-abrir]'); if (ab) { abrirDia(ab.dataset.abrir); irPara('registo'); return; }
      var pd = e.target.closest('[data-pdf]'); if (pd) { pdfDia(pd.dataset.pdf); return; }
      var is = e.target.closest('[data-ir-sec]'); if (is) { var sid = is.dataset.irSec, s = $('sec-' + sid); if (s) { if (dobradas[sid]) { var bd = s.querySelector('[data-dobrar]'); if (bd) bd.click(); } var rs = document.querySelector('.bu-resumo'); window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - (rs ? rs.offsetHeight + 12 : 90), behavior: 'smooth' }); } return; }
      var ma = e.target.closest('[data-med-ativo]'); if (ma) { var m = medicos(), id = ma.dataset.medAtivo; if (m[id]) { m[id].ativo = m[id].ativo === false; m[id].ts = Date.now(); gravarMedicos(m); enviarMedico(id); desenharMedicos(); if (cur) desenharRegisto(); } return; }
      if (e.target.closest('#bu-med-add')) { addMedico(); return; }
      var ha = e.target.closest('[data-hosp-add]'); if (ha) { addHospitalVista(ha.dataset.hospAdd); return; }
      var hr = e.target.closest('[data-hosp-rem]'); if (hr) { var hm = hospitais(), hid = hr.dataset.hospRem; if (hm[hid]) { hm[hid].apagado = true; hm[hid].ts = Date.now(); gravarHospitais(hm); enviarHospital(hid); desenharMedicos(); if (cur) desenharRegisto(); } return; }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'bu-med-nome') { e.preventDefault(); addMedico(); } if (e.key === 'Enter' && e.target.dataset && e.target.dataset.hospNome) { e.preventDefault(); addHospitalVista(e.target.dataset.hospNome); } });
    ligarEventos();
    $('bu-data').max = hojeISO();
    $('bu-data').addEventListener('change', function () { if (this.value) abrirDia(this.value); });
    $('bu-ant').addEventListener('click', function () { abrirDia(addDias(dataAtual, -1)); });
    $('bu-seg').addEventListener('click', function () { abrirDia(addDias(dataAtual, 1)); });
    $('bu-guardar').addEventListener('click', function () { gravar(false); });
    $('bu-pdf-dia').addEventListener('click', function () { if (sujo || !lerRegisto(dataAtual)) gravar(true); pdfDia(dataAtual); });
    document.querySelectorAll('[data-per]').forEach(function (b) { b.addEventListener('click', function () { $('bu-r-tipo').value = b.dataset.per; document.querySelectorAll('[data-per]').forEach(function (x) { x.classList.toggle('on', x === b); }); desenharRelatorio(); }); });
    $('bu-r-ref').addEventListener('change', desenharRelatorio);
    $('bu-r-pdf').addEventListener('click', function () { desenharRelatorio(); pdfRelatorio(); });
    $('bu-r-ref').value = hojeISO();
    window.addEventListener('beforeunload', function () { if (sujo) gravar(true); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && sujo) gravar(true); });
    var dia = null, vista = null; try { dia = sessionStorage.getItem('bu_dia'); vista = sessionStorage.getItem('bu_vista'); } catch (e) {}
    abrirDia(dia && dia <= hojeISO() ? dia : hojeISO());
    irPara(vista || 'inicio');
    acessoConfirmado().then(function (ok) { if (ok) puxarTodos(); });
  }
  store.pronto.then(function () { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar(); });
  window.ZeloBU = { abrirDia: abrirDia, gravar: gravar, agregar: agregar, periodo: periodo, pdfDia: pdfDia, medicos: listaMedicos, estado: function () { return { dataAtual: dataAtual, cur: cur, sujo: sujo }; } };
})();
