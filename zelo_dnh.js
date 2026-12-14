// ── ZELO — DNH: Boletim Hospitalar das 24 horas do Nível Terciário ──
// (Direcção Nacional dos Hospitais — Consultas Externas, Banco de Urgência,
// Bloco Operatório e UCI). Mesma organização da Consulta Externa:
//   • Registo diário com todas as secções do boletim, totais automáticos,
//     existência anterior trazida do dia anterior e verificações.
//   • Guarda neste computador (IndexedDB, zelo_armazem.js) e sincroniza com
//     os outros computadores (Firebase, campo a campo — nada se perde).
//   • Importa os números do dia da Consulta Externa do ZELO.
//   • Histórico, relatórios por dia/semana/mês/trimestre/semestre/ano,
//     PDF igual ao boletim oficial, PDF do relatório e PowerPoint.
// Servidor: registos_sistemas_locais/dnh_boletim/<AAAA-MM-DD> = { savedAt, snapshot, camposTs, criadoPor }
(function () {
  'use strict';
  var FB = 'registos_sistemas_locais/dnh_boletim';
  var SERVICO = 'Serviço de Admissão e Arquivo Médico Estatístico';
  var store = ZeloArmazem.criar('dnh', function (k) { return /^dnh_/.test(k); });
  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDias(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtD(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
  function num(v) { var n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; }
  function n0(v) { return Number(v || 0).toLocaleString('pt-PT'); }
  function n1(v) { return (Math.round((v || 0) * 10) / 10).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function pct(a, b) { return b ? n1(a / b * 100) + '%' : '0,0%'; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function quem() { try { return { nome: sessionStorage.getItem('zeloNome') || null, email: sessionStorage.getItem('zeloEmail') || null }; } catch (e) { return { nome: null, email: null }; } }
  function toast(m, tipo) {
    var t = $('dnh-toast'); if (!t) return;
    t.textContent = m; t.className = 'dnh-toast on ' + (tipo || ''); clearTimeout(t._h); t._h = setTimeout(function () { t.className = 'dnh-toast'; }, 3200);
  }
  function chaveNome(n) { return String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'x'; }

  // ── Estrutura do boletim (a mesma do modelo da DNH) ──
  var SEC = {
    urg: { titulo: 'Total de Doentes Observados nas Urgências', campos: [['existAnt', 'Existência Anterior'], ['observados', 'Total Observados'], ['transfRec', 'Transferências Recebidas'], ['obitos', 'Óbitos nas 24h'], ['transfEfec', 'Transferências Efectuadas'], ['internamentos', 'Internamentos'], ['existAct', 'Existência Actual']] },
    triagem: { titulo: 'Total Observados Distribuídos por Triagem de Manchester', total: 'Total Triados', campos: [['emergente', 'Emergente'], ['muitoUrgente', 'Muito Urgente'], ['urgente', 'Urgente'], ['poucoUrgente', 'Pouco Urgente'], ['naoUrgente', 'Não Urgente']] },
    lab: { titulo: 'Laboratório de Urgência', total: 'Total de Exames nas 24h', campos: [['bioquimica', 'Bioquímica'], ['hematologia', 'Hematologia'], ['serologia', 'Serologia'], ['imunologia', 'Imunologia'], ['parasitologia', 'Parasitologia']] },
    img: { titulo: 'Imagiologia na Urgência', total: 'Total de Exames nas 24h', campos: [['tac', 'TAC'], ['rmn', 'RMN'], ['rx', 'RX'], ['ecog', 'ECOG.']] },
    uci: { titulo: 'UCI — Unidades de Cuidados Intensivos', campos: [['existAnt', 'Existência Anterior'], ['admitidos', 'Admitidos'], ['transfInterna', 'Transferência Interna'], ['obitosMenos48', 'Óbitos < 48h'], ['obitosMais48', 'Óbitos > 48h'], ['transfExterna', 'Transferência Externa'], ['camas', 'Nº de Camas'], ['aguardam', 'Doentes que aguardam vaga']] },
    cir: { titulo: 'Grandes Cirurgias Realizadas', campos: [['urgentes', 'Urgentes'], ['electivas', 'Electivas'], ['salas', 'Nº de Salas Operatórias (funcional)']] },
    hemo: { titulo: 'Hemotransfusões', campos: [['solicitado', 'Solicitado'], ['realizado', 'Realizado']] },
    doacoes: { titulo: 'Doações Sanguíneas', campos: [['realizadas', 'Realizadas'], ['rejeitadas', 'Rejeitadas']] },
    dadores: { titulo: 'Dadores', campos: [['familiares', 'Familiares'], ['voluntarios', 'Voluntários']] },
    // Consultas realizadas por área: a soma é o total «Consultas Realizadas».
    ceReal: { titulo: 'Consultas Realizadas por Área', total: 'Consultas Realizadas', campos: [['fisioterapia', 'Fisioterapia'], ['nefrologia', 'Nefrologia'], ['psicologia', 'Psicologia'], ['hospitalDia', 'Hospital de Dia'], ['consultaExterna', 'Consulta Externa']] },
    ce: { titulo: 'Consultas Externas', campos: [['agendadas', 'Consultas Agendadas'], ['realizadas', 'Consultas Realizadas'], ['canceladas', 'Consultas Canceladas'], ['ausentes', 'Nº de Doentes Ausentes'], ['medicos', 'Nº de Médicos Agendados'], ['consultorios', 'Nº de Consultórios']] }
  };
  var TRIAGEM_COR = { emergente: '#FF0000', muitoUrgente: '#ED7D31', urgente: '#FFFF00', poucoUrgente: '#92D050', naoUrgente: '#5B9BD5' };
  var PATOLOGIAS_SUGESTOES = ['Malária', 'Malária grave', 'Hipertensão arterial', 'Acidente vascular cerebral', 'Gastrite', 'Politraumatismo', 'Tuberculose pulmonar', 'Pneumonia', 'Diabetes mellitus', 'Insuficiência cardíaca', 'Insuficiência renal crónica', 'Gastroenterite aguda', 'Anemia', 'Anemia falciforme', 'Infecção do trato urinário', 'Traumatismo cranioencefálico', 'Fractura', 'Queimadura', 'Intoxicação', 'Crise asmática', 'Abdómen agudo', 'Apendicite aguda', 'Febre tifóide', 'Desidratação', 'Convulsões', 'Hemorragia digestiva alta', 'Celulite', 'Meningite', 'Sépsis', 'Infecção por VIH', 'Cetoacidose diabética', 'Eclâmpsia', 'Crise hipertensiva', 'Desnutrição aguda grave'];

  var PADRAO = { camas: 16, salas: 4, consultorios: 12 };
  function vazio(data) {
    var r = { data: data, unidade: 'Hospital do Prenda', responsavel: '', contacto1: '', contacto2: '', patologias: {}, ocorrencias: '' };
    Object.keys(SEC).forEach(function (s) { r[s] = {}; SEC[s].campos.forEach(function (c) { r[s][c[0]] = null; }); });
    return r;
  }
  // Total de consultas realizadas = soma das áreas (boletins antigos, sem áreas, mantêm o número escrito).
  function temAreas(r) { return !!(r && r.ceReal && SEC.ceReal.campos.some(function (c) { return r.ceReal[c[0]] != null; })); }
  function acertarRealizadas(r) { if (temAreas(r)) r.ce.realizadas = soma(r.ceReal, SEC.ceReal.campos); }
  function soma(o, campos) { return campos.reduce(function (a, c) { return a + num(o && o[c[0]]); }, 0); }
  function uciExistAct(u) { return Math.max(0, num(u.existAnt) + num(u.admitidos) - num(u.obitosMenos48) - num(u.obitosMais48) - num(u.transfInterna) - num(u.transfExterna)); }
  function uciVagas(u) { return num(u.camas) - uciExistAct(u); }
  // Diagnósticos sempre na forma normal (zelo_diag.js): maiúsculas, abreviaturas por extenso, erros corrigidos.
  function nomeDiag(t) { return window.ZeloDiag ? window.ZeloDiag.normalizar(t, PATOLOGIAS_SUGESTOES) : String(t || '').trim(); }
  // Junta a mesma patologia escrita de formas diferentes ("malaria", "MALÁRIA", "Paludismo").
  function unificarPatologias(obj) {
    var out = {};
    Object.keys(obj || {}).forEach(function (k) {
      var x = obj[k]; if (!x || !x.nome) return;
      var nome = nomeDiag(x.nome) || x.nome, kk = chaveNome(nome);
      if (out[kk]) out[kk].n = num(out[kk].n) + num(x.n); else out[kk] = { nome: nome, n: num(x.n) };
    });
    return out;
  }
  function listaPatologias(r) {
    var p = r.patologias || {};
    return Object.keys(p).map(function (k) { return p[k]; }).filter(function (x) { return x && x.nome; })
      .sort(function (a, b) { return num(b.n) - num(a.n) || String(a.nome).localeCompare(String(b.nome), 'pt'); });
  }

  // ── Armazenamento local ──
  function kDia(d) { return 'dnh_' + d; }
  function lerRegisto(d) { try { var r = JSON.parse(store.getItem(kDia(d)) || 'null'); return r && r.snapshot ? r : null; } catch (e) { return null; } }
  function gravarLocal(d, rec) { store.setItem(kDia(d), JSON.stringify(rec)); }
  function datasGuardadas() { return store.keys().filter(function (k) { return /^dnh_\d{4}-\d{2}-\d{2}$/.test(k); }).map(function (k) { return k.slice(4); }).filter(function (d) { return !!lerRegisto(d); }).sort(); }
  function anteriorA(d) { var l = datasGuardadas().filter(function (x) { return x < d; }); return l.length ? lerRegisto(l[l.length - 1]) : null; }

  // Junção campo a campo (zelo_sync.js): cada valor fica com a versão alterada mais recentemente.
  // bruto = true: guarda as patologias tal como estão gravadas (o servidor e a base das alterações);
  // sem «bruto», a mesma patologia escrita de formas diferentes fica numa só linha (o ecrã).
  function normalizar(snap, d, bruto) {
    var r = vazio(d);
    Object.keys(snap || {}).forEach(function (k) {
      if (SEC[k] && snap[k] && typeof snap[k] === 'object') Object.assign(r[k], snap[k]);
      else if (k === 'patologias') r.patologias = (bruto ? function (x) { return x; } : unificarPatologias)((snap.patologias && typeof snap.patologias === 'object' && !Array.isArray(snap.patologias)) ? snap.patologias : {});
      else r[k] = snap[k];
    });
    r.data = d; return r;
  }
  function juntar(local, remoto) {
    if (!local) return remoto; if (!remoto || !remoto.snapshot) return local;
    var J = window.zeloJuntarCampos; if (!J || !J.juntar) return (Number(remoto.savedAt) || 0) > (Number(local.savedAt) || 0) ? remoto : local;
    var r = J.juntar(local, remoto), d = (local.snapshot && local.snapshot.data) || remoto.snapshot.data;
    r.snapshot = normalizar(r.snapshot, d, true);
    return r;
  }
  // As alterações feitas aqui (desde «base») ficam por cima de «rec»: as horas
  // dessas alterações são «agora»; os outros campos mantêm a hora que tinham.
  function porCima(rec, d) {
    var J = window.zeloJuntarCampos, agora = Date.now();
    var snap = clone(cur); snap.data = d;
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

  // ── Estado do ecrã ──
  var cur = null, base = null, baseTs = {}, dataAtual = null, sujo = false, tAuto = null, ultimoEnvio = {}, cancelarEscuta = null;

  function abrirDia(d) {
    // O boletim é das 24 horas de cada dia: não se preenchem dias que ainda não chegaram.
    if (d > hojeISO()) { toast('Ainda não é possível preencher o boletim de ' + fmtD(d) + '.', 'erro'); var di = $('dnh-data'); if (di && dataAtual) di.value = dataAtual; return; }
    if (sujo && dataAtual) gravar(true);
    dataAtual = d; try { sessionStorage.setItem('dnh_dia', d); } catch (e) {}
    var rec = lerRegisto(d), ant = anteriorA(d);
    if (rec) { cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d, true); baseTs = tsDoRegisto(rec); }
    else {
      cur = vazio(d); base = clone(cur); baseTs = {};
      // Valores padrão do hospital (editáveis no dia): UCI 16 camas, Bloco 4 salas, Consulta Externa 12 consultórios.
      cur.uci.camas = PADRAO.camas; cur.cir.salas = PADRAO.salas; cur.ce.consultorios = PADRAO.consultorios;
      if (ant) {
        var a = ant.snapshot;
        ['unidade', 'responsavel', 'contacto1', 'contacto2'].forEach(function (k) { if (a[k]) cur[k] = a[k]; });
        cur.urg.existAnt = a.urg && a.urg.existAct != null ? num(a.urg.existAct) : null;
        cur.uci.existAnt = a.uci ? uciExistAct(a.uci) : null;
      }
    }
    sujo = false;
    desenharRegisto();
    mostrarAutor(rec);
    escutarDia(d);
  }

  function mostrarAutor(rec) {
    var el = $('dnh-autor'); if (!el) return;
    if (rec && rec.criadoPor && rec.criadoPor.nome) {
      var h = new Date(typeof rec.savedAt === 'number' ? rec.savedAt : Date.parse(rec.savedAt) || Date.now());
      el.innerHTML = 'Última gravação: <b>' + esc(rec.criadoPor.nome) + '</b> às ' + pad(h.getHours()) + ':' + pad(h.getMinutes());
    } else el.textContent = rec ? 'Guardado neste computador' : 'Dia ainda não guardado';
  }
  function estado(txt, tipo) { var el = $('dnh-estado'); if (el) { el.textContent = txt; el.dataset.tipo = tipo || ''; } }

  // ── Formulário ──
  function inputNum(sec, campo, rotulo, extra) {
    var v = cur[sec][campo];
    return '<label class="dnh-campo' + (extra && extra.cls ? ' ' + extra.cls : '') + '"' + (extra && extra.cor ? ' style="--cor:' + extra.cor + '"' : '') + '><span>' + esc(rotulo) + '</span>' +
      '<input type="number" min="0" inputmode="numeric" data-sec="' + sec + '" data-campo="' + campo + '" value="' + (v == null ? '' : esc(v)) + '" placeholder="—"' + (extra && extra.titulo ? ' title="' + esc(extra.titulo) + '"' : '') + '></label>';
  }
  // ícones SVG das secções (sem emojis)
  function svg(d) { return '<svg class="dnh-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var IC = {
    id: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 16.5a4 4 0 0 1 7 0M15 10h3M15 13.5h3"/>',
    urg: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
    triagem: '<path d="M4 6h16M4 12h11M4 18h6"/>',
    lab: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
    img: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 7v10M8.5 9.5c1.5 1 5.5 1 7 0M8.5 12.5c1.5 1 5.5 1 7 0M8.5 15.5c1.5 1 5.5 1 7 0"/>',
    uci: '<path d="M3 18V8M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
    pat: '<path d="M9 3h6v4h4v6h-4v4H9v-4H5V7h4z"/>',
    cir: '<path d="M14.5 3.5l6 6L9 15l-3-3z"/><path d="M7.5 13.5L3 18l3 3 4.5-4.5"/>',
    hemo: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
    ce: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 2v4M16 2v4M4 10h16M8 14h3M8 17h6"/>',
    oco: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    dobrar: '<path d="M6 9l6 6 6-6"/>', aviso: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>'
  };
  var dobradas = {};
  function campoTotal(rotulo, valor, id) { return '<div class="dnh-campo total"><span>' + esc(rotulo) + '</span><output id="' + id + '">' + n0(valor) + '</output></div>'; }
  function cartao(id, titulo, corpo, nota) {
    return '<section class="dnh-sec dnh-fsec' + (dobradas[id] ? ' dobrada' : '') + '" id="sec-' + id + '"><header class="dnh-sh"><i>' + svg(IC[id] || IC.urg) + '</i><div class="dnh-sht"><h3>' + esc(titulo) + '</h3></div><span class="dnh-res" id="res-' + id + '"></span>' +
      '<button type="button" class="dnh-dob" data-dobrar="' + id + '" title="' + (dobradas[id] ? 'Abrir' : 'Recolher') + '" aria-expanded="' + (dobradas[id] ? 'false' : 'true') + '">' + svg(IC.dobrar) + '</button></header>' +
      '<div class="dnh-corpo">' + (nota ? '<p class="dnh-nota">' + nota + '</p>' : '') + corpo + '<div class="dnh-aviso" id="av-' + id + '" hidden></div></div></section>';
  }
  // Secções: nome curto (barra de progresso), resumo no cabeçalho e «preenchida»
  var SECS = [['id', 'Identificação'], ['urg', 'Urgências'], ['triagem', 'Triagem de Manchester'], ['lab', 'Laboratório'], ['img', 'Imagiologia'], ['uci', 'UCI'], ['pat', 'Patologias'], ['cir', 'Grandes cirurgias'], ['hemo', 'Hemotransfusões'], ['ce', 'Consultas Externas'], ['oco', 'Ocorrências']];
  function temAlgum(o, campos, menos) { return campos.some(function (c) { return (!menos || menos.indexOf(c[0]) < 0) && num(o[c[0]]) > 0; }); }
  function preenchidaSec(id) {
    var r = cur;
    switch (id) {
      case 'id': return !!((r.responsavel || '').trim() || (r.contacto1 || '').trim());
      case 'urg': return temAlgum(r.urg, SEC.urg.campos, ['existAnt']);
      case 'triagem': case 'lab': case 'img': return temAlgum(r[id], SEC[id].campos);
      case 'uci': return temAlgum(r.uci, SEC.uci.campos, ['existAnt', 'camas']);
      case 'pat': return listaPatologias(r).length > 0;
      case 'cir': return temAlgum(r.cir, SEC.cir.campos, ['salas']);
      case 'hemo': return temAlgum(r.hemo, SEC.hemo.campos) || temAlgum(r.doacoes, SEC.doacoes.campos) || temAlgum(r.dadores, SEC.dadores.campos);
      case 'ce': return temAlgum(r.ce, SEC.ce.campos, ['consultorios']) || temAlgum(r.ceReal, SEC.ceReal.campos);
      case 'oco': return !!(r.ocorrencias || '').trim();
    }
    return false;
  }
  function resumoSec(id) {
    var r = cur, b = function (v) { return '<b>' + n0(v) + '</b>'; };
    switch (id) {
      case 'id': return esc(r.responsavel || 'sem responsável');
      case 'urg': return 'Observados ' + b(r.urg.observados) + ' · Óbitos ' + b(r.urg.obitos) + ' · Existência ' + b(r.urg.existAct);
      case 'triagem': return 'Total triados ' + b(soma(r.triagem, SEC.triagem.campos));
      case 'lab': return 'Total ' + b(soma(r.lab, SEC.lab.campos));
      case 'img': return 'Total ' + b(soma(r.img, SEC.img.campos));
      case 'uci': return 'Existência ' + b(uciExistAct(r.uci)) + ' · Vagas ' + b(uciVagas(r.uci));
      case 'pat': var l = listaPatologias(r); return n0(l.length) + ' patologia(s) · ' + b(l.reduce(function (a, p) { return a + num(p.n); }, 0)) + ' casos';
      case 'cir': return 'Urgentes ' + b(r.cir.urgentes) + ' · Electivas ' + b(r.cir.electivas);
      case 'hemo': return 'Realizadas ' + b(r.hemo.realizado) + ' de ' + b(r.hemo.solicitado);
      case 'ce': return 'Realizadas ' + b(r.ce.realizadas) + ' de ' + b(r.ce.agendadas) + ' agendadas';
      case 'oco': return (r.ocorrencias || '').trim() ? 'escrito' : 'sem ocorrências';
    }
    return '';
  }
  function progresso() {
    if (!cur) return;
    var feitas = 0;
    SECS.forEach(function (x) { var ok = preenchidaSec(x[0]); if (ok) feitas++; var sc = $('sec-' + x[0]); if (sc) sc.classList.toggle('dnh-feita', ok); var rs = $('res-' + x[0]); if (rs) rs.innerHTML = resumoSec(x[0]); });
    var sg = $('dnh-segs'); if (sg) sg.innerHTML = SECS.map(function (x) { return '<button type="button" data-ir-sec="' + x[0] + '" class="' + (preenchidaSec(x[0]) ? 'ok' : '') + '" title="' + x[1] + '"></button>'; }).join('');
    var kp = $('dnh-rkp'), r = cur;
    if (kp) kp.innerHTML = '<div><b>' + n0(r.urg.observados) + '</b><small>Observados</small></div><div><b>' + n0(r.urg.internamentos) + '</b><small>Internamentos</small></div><div class="r"><b>' + n0(r.urg.obitos) + '</b><small>Óbitos 24h</small></div>' +
      '<div><b>' + n0(uciVagas(r.uci)) + '</b><small>Vagas UCI</small></div><div class="v"><b>' + feitas + ' de ' + SECS.length + '</b><small>Secções</small></div>';
  }
  function irSec(id) {
    var sc = $('sec-' + id); if (!sc) return;
    if (dobradas[id]) { var bd = sc.querySelector('[data-dobrar]'); if (bd) bd.click(); }
    var topo = window.matchMedia && window.matchMedia('(max-width:900px)').matches ? document.querySelector('.dnh-lado') : null, bar = document.querySelector('.dnh-barra-dia');
    var off = (topo ? topo.offsetHeight : 0) + (bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0) + 16;
    window.scrollTo({ top: sc.getBoundingClientRect().top + window.scrollY - off, behavior: 'smooth' });
  }
  // patologias mais usadas no mês (que ainda não estão no dia) — um clique escolhe
  function atalhosPat() {
    if (!dataAtual) return '';
    var mes = dataAtual.slice(0, 7), ja = {}, c = {};
    listaPatologias(cur).forEach(function (p) { ja[chaveNome(p.nome)] = 1; });
    datasGuardadas().filter(function (d) { return d.slice(0, 7) === mes && d !== dataAtual; }).forEach(function (d) {
      listaPatologias(normalizar(lerRegisto(d).snapshot, d)).forEach(function (p) { var k = chaveNome(p.nome); if (ja[k]) return; c[k] = c[k] || { nome: p.nome, n: 0 }; c[k].n += num(p.n) || 1; });
    });
    var l = Object.keys(c).map(function (k) { return c[k]; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 8);
    return l.length ? '<div class="dnh-lab">Mais registadas este mês — um clique escolhe</div><div class="dnh-atalhos">' + l.map(function (x) { return '<button type="button" data-pat-atalho="' + esc(x.nome) + '">+ ' + esc(x.nome) + '</button>'; }).join('') + '</div>' : '';
  }

  function desenharRegisto() {
    var raiz = $('dnh-form'); if (!raiz) return;
    $('dnh-data').value = dataAtual;
    var h = '';
    h += cartao('id', 'Identificação', '<div class="dnh-grid g4">' +
      '<label class="dnh-campo txt"><span>Unidade Sanitária</span><input type="text" data-top="unidade" value="' + esc(cur.unidade) + '"></label>' +
      '<label class="dnh-campo txt"><span>O Responsável</span><input type="text" data-top="responsavel" value="' + esc(cur.responsavel) + '" placeholder="Nome do responsável"></label>' +
      '<label class="dnh-campo txt"><span>Contacto 1</span><input type="tel" data-top="contacto1" value="' + esc(cur.contacto1) + '" placeholder="9xx xxx xxx"></label>' +
      '<label class="dnh-campo txt"><span>Contacto 2</span><input type="tel" data-top="contacto2" value="' + esc(cur.contacto2) + '" placeholder="9xx xxx xxx"></label></div>');
    h += cartao('urg', SEC.urg.titulo, '<div class="dnh-grid g7">' + SEC.urg.campos.map(function (c) { return inputNum('urg', c[0], c[1], c[0] === 'existAnt' ? { titulo: 'Trazida da Existência Actual do dia anterior — pode corrigir' } : null); }).join('') + '</div>');
    h += cartao('triagem', SEC.triagem.titulo, '<div class="dnh-grid g6">' + SEC.triagem.campos.map(function (c) { return inputNum('triagem', c[0], c[1], { cls: 'tri', cor: TRIAGEM_COR[c[0]] }); }).join('') + campoTotal(SEC.triagem.total, soma(cur.triagem, SEC.triagem.campos), 'tot-triagem') + '</div>');
    h += '<div class="dnh-duas">' +
      cartao('lab', SEC.lab.titulo, '<div class="dnh-grid g3">' + SEC.lab.campos.map(function (c) { return inputNum('lab', c[0], c[1]); }).join('') + campoTotal(SEC.lab.total, soma(cur.lab, SEC.lab.campos), 'tot-lab') + '</div>') +
      cartao('img', SEC.img.titulo, '<div class="dnh-grid g3">' + SEC.img.campos.map(function (c) { return inputNum('img', c[0], c[1]); }).join('') + campoTotal(SEC.img.total, soma(cur.img, SEC.img.campos), 'tot-img') + '</div>') + '</div>';
    h += cartao('uci', SEC.uci.titulo, '<div class="dnh-grid g5">' + SEC.uci.campos.map(function (c) { return inputNum('uci', c[0], c[1], c[0] === 'existAnt' ? { titulo: 'Trazida da Existência Actual do dia anterior — pode corrigir' } : null); }).join('') +
      campoTotal('Existência Actual', uciExistAct(cur.uci), 'tot-uci-ex') + campoTotal('Nº de Vagas', uciVagas(cur.uci), 'tot-uci-vagas') + '</div>',
      'Existência Actual = Existência Anterior + Admitidos − Óbitos − Transferências (interna e externa) · Vagas = Camas − Existência Actual');
    var pats = listaPatologias(cur);
    h += cartao('pat', 'Patologias mais frequentes nas urgências', '<div id="dnh-pat-lista">' + desenharPatologias(pats) + '</div>' + '<div id="dnh-pat-atalhos">' + atalhosPat() + '</div>' +
      '<div class="dnh-pat-add"><input type="text" id="dnh-pat-nome" data-cid-busca="nome" data-zcb-lista="dnh-pat-sug" data-diag autocomplete="off" placeholder="Patologia — nome, abreviatura ou código CID-10 (ex.: Malária, HTA, B54)"><input type="number" min="1" inputmode="numeric" id="dnh-pat-n" placeholder="N.º de casos"><button type="button" class="dnh-btn" id="dnh-pat-btn">Adicionar</button></div>' +
      '<datalist id="dnh-pat-sug">' + PATOLOGIAS_SUGESTOES.map(function (p) { return '<option value="' + esc(p) + '">'; }).join('') + '</datalist>',
      'Pelo menos as 6 mais frequentes (Obs. do modelo da DNH). Pesquisa em todos os diagnósticos da CID-10; abreviaturas e erros de escrita ficam por extenso e corrigidos ao adicionar.');
    h += '<div class="dnh-duas">' +
      cartao('cir', SEC.cir.titulo + ' e Salas', '<div class="dnh-grid g3">' + SEC.cir.campos.map(function (c) { return inputNum('cir', c[0], c[1]); }).join('') + '</div>') +
      cartao('hemo', 'Hemotransfusões, Doações e Dadores', '<div class="dnh-grid g3">' + inputNum('hemo', 'solicitado', 'Hemotransf. Solicitado') + inputNum('hemo', 'realizado', 'Hemotransf. Realizado') + inputNum('doacoes', 'realizadas', 'Doações Realizadas') + inputNum('doacoes', 'rejeitadas', 'Doações Rejeitadas') + inputNum('dadores', 'familiares', 'Dadores Familiares') + inputNum('dadores', 'voluntarios', 'Dadores Voluntários') + '</div>') + '</div>';
    h += cartao('ce', SEC.ce.titulo, '<h4 class="dnh-sub4">Consultas realizadas</h4><div class="dnh-grid g6">' + SEC.ceReal.campos.map(function (c) { return inputNum('ceReal', c[0], c[1]); }).join('') + campoTotal('Consultas Realizadas', num(cur.ce.realizadas), 'tot-ce-real') + '</div>' +
      '<p class="dnh-nota" style="margin:6px 0 12px">Fisioterapia + Nefrologia + Psicologia + Hospital de Dia + Consulta Externa = Consultas Realizadas (automático).</p>' +
      '<div class="dnh-grid g5">' + SEC.ce.campos.filter(function (c) { return c[0] !== 'realizadas'; }).map(function (c) { return inputNum('ce', c[0], c[1]); }).join('') + '</div>');
    h += cartao('oco', 'Principais Ocorrências / Constrangimentos', '<textarea data-top="ocorrencias" rows="3" placeholder="Ex.: A Consulta Externa não teve consultas nas últimas 24 horas.">' + esc(cur.ocorrencias) + '</textarea>');
    raiz.innerHTML = h;
    ligarEventos();
    verificar();
  }
  function desenharPatologias(pats) {
    if (!pats.length) return '<p class="dnh-vazio">Ainda sem patologias registadas.</p>';
    var tot = pats.reduce(function (a, p) { return a + num(p.n); }, 0);
    return '<table class="dnh-tab"><thead><tr><th>#</th><th>Patologia</th><th class="n">Número</th><th class="n">%</th><th></th></tr></thead><tbody>' +
      pats.map(function (p, i) {
        var k = chaveNome(p.nome);
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(p.nome) + '</td><td class="n"><input type="number" min="0" inputmode="numeric" data-pat="' + esc(k) + '" value="' + num(p.n) + '"></td><td class="n">' + pct(num(p.n), tot) + '</td><td><button type="button" class="dnh-x" data-pat-rem="' + esc(k) + '" aria-label="Retirar ' + esc(p.nome) + '">×</button></td></tr>';
      }).join('') + '</tbody><tfoot><tr><td></td><td>Total</td><td class="n">' + n0(tot) + '</td><td class="n">100%</td><td></td></tr></tfoot></table>';
  }

  // Actualiza os valores no ecrã sem refazer o formulário (não tira o cursor do campo).
  function preencherValores() {
    var raiz = $('dnh-form'); if (!raiz || !raiz.firstChild) return desenharRegisto();
    var ativo = document.activeElement;
    raiz.querySelectorAll('input[data-sec]').forEach(function (el) { var v = cur[el.dataset.sec][el.dataset.campo]; var t = v == null ? '' : String(v); if (el !== ativo && el.value !== t) el.value = t; });
    raiz.querySelectorAll('[data-top]').forEach(function (el) { var t = cur[el.dataset.top] == null ? '' : String(cur[el.dataset.top]); if (el !== ativo && el.value !== t) el.value = t; });
    var lp = $('dnh-pat-lista');
    if (lp && !(ativo && lp.contains(ativo))) lp.innerHTML = desenharPatologias(listaPatologias(cur));
    atualizarTotais();
  }
  function ligarEventos() {
    var raiz = $('dnh-form');
    raiz.oninput = function (e) {
      var el = e.target;
      if (el.dataset.sec) { cur[el.dataset.sec][el.dataset.campo] = el.value === '' ? null : num(el.value); if (el.dataset.sec === 'ceReal') acertarRealizadas(cur); atualizarTotais(); }
      else if (el.dataset.top) { cur[el.dataset.top] = el.value; progresso(); }
      else if (el.dataset.pat) { var p = cur.patologias[el.dataset.pat]; if (p) p.n = num(el.value); }
      else return;
      mudou();
    };
    raiz.onchange = function (e) { if (e.target.dataset.pat) { atualizarPatologias(); } };
    raiz.onclick = function (e) {
      var db = e.target.closest('[data-dobrar]'); if (db) { var id = db.dataset.dobrar, sc = $('sec-' + id); dobradas[id] = !dobradas[id]; if (sc) sc.classList.toggle('dobrada', !!dobradas[id]); db.title = dobradas[id] ? 'Abrir' : 'Recolher'; db.setAttribute('aria-expanded', dobradas[id] ? 'false' : 'true'); return; }
      var sh = e.target.closest('.dnh-sh'); if (sh && !e.target.closest('button,input,a,textarea')) { var b2 = sh.querySelector('[data-dobrar]'); if (b2 && dobradas[b2.dataset.dobrar]) b2.click(); return; }
      var irb = e.target.closest('[data-ir-sec]'); if (irb) { irSec(irb.dataset.irSec); return; }
      var at = e.target.closest('[data-pat-atalho]'); if (at) { $('dnh-pat-nome').value = at.dataset.patAtalho; $('dnh-pat-n').focus(); return; }
      var r = e.target.closest('[data-pat-rem]');
      if (r) { delete cur.patologias[r.dataset.patRem]; atualizarPatologias(); mudou(); return; }
      if (e.target.id === 'dnh-pat-btn') adicionarPatologia();
    };
    // como numa folha de cálculo: Enter = seguinte; setas movem entre campos
    raiz.onkeydown = function (e) {
      var t = e.target; if (!t.dataset || !t.dataset.sec || e.altKey || e.ctrlKey || e.metaKey) return;
      var todos = Array.prototype.filter.call(raiz.querySelectorAll('input[data-sec]'), function (x) { return x.offsetParent !== null; }), i = todos.indexOf(t), alvo = null;
      if (e.key === 'Enter' || e.key === 'ArrowRight') alvo = todos[i + (e.shiftKey && e.key === 'Enter' ? -1 : 1)];
      else if (e.key === 'ArrowLeft') alvo = todos[i - 1];
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        var a = t.getBoundingClientRect(), cx = a.left + a.width / 2, desce = e.key === 'ArrowDown', melhor = null, md = 1e9;
        todos.forEach(function (x) { if (x === t) return; var b = x.getBoundingClientRect(), dy = desce ? b.top - a.bottom : a.top - b.bottom; if (dy < -2) return; var d = dy * 3 + Math.abs(b.left + b.width / 2 - cx); if (d < md) { md = d; melhor = x; } });
        alvo = melhor;
      } else return;
      e.preventDefault();
      if (alvo) { alvo.focus(); try { alvo.select(); } catch (x) {} }
    };
    var pn = $('dnh-pat-nome'), pq = $('dnh-pat-n');
    [pn, pq].forEach(function (x) { x.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); if (x === pn) pq.focus(); else adicionarPatologia(); } }); });
  }
  function adicionarPatologia() {
    var nome = $('dnh-pat-nome').value.trim(), n = num($('dnh-pat-n').value);
    if (!nome) { toast('Escreva o nome da patologia.', 'erro'); $('dnh-pat-nome').focus(); return; }
    nome = nomeDiag(nome);
    var k = chaveNome(nome);
    if (cur.patologias[k]) cur.patologias[k].n = num(cur.patologias[k].n) + (n || 1);
    else cur.patologias[k] = { nome: nome, n: n || 1 };
    $('dnh-pat-nome').value = ''; $('dnh-pat-n').value = '';
    atualizarPatologias(); mudou(); $('dnh-pat-nome').focus();
  }
  function atualizarPatologias() { var el = $('dnh-pat-lista'); if (el) el.innerHTML = desenharPatologias(listaPatologias(cur)); var at = $('dnh-pat-atalhos'); if (at) at.innerHTML = atalhosPat(); verificar(); }
  function atualizarTotais() {
    var s = function (id, v) { var el = $(id); if (el) el.textContent = n0(v); };
    s('tot-triagem', soma(cur.triagem, SEC.triagem.campos)); s('tot-lab', soma(cur.lab, SEC.lab.campos)); s('tot-img', soma(cur.img, SEC.img.campos));
    s('tot-uci-ex', uciExistAct(cur.uci)); s('tot-uci-vagas', uciVagas(cur.uci)); s('tot-ce-real', num(cur.ce.realizadas));
    verificar();
  }
  function verificar() {
    var avisos = [], lug = [], r = cur;
    var A = function (sec, txt, html, ir, irTxt) { avisos.push(txt); lug.push({ sec: sec, h: html, ir: ir, irTxt: irTxt }); };
    var tri = soma(r.triagem, SEC.triagem.campos), obs = num(r.urg.observados);
    if ((tri || obs) && tri !== obs) A('triagem', 'Total triados (' + tri + ') diferente do Total Observados (' + obs + ').', 'Total triados <b>' + tri + '</b> ≠ Total Observados <b>' + obs + '</b>', 'urg', 'ir para as urgências');
    if (uciVagas(r.uci) < 0) A('uci', 'UCI com mais doentes (' + uciExistAct(r.uci) + ') do que camas (' + num(r.uci.camas) + ').', 'UCI com mais doentes <b>' + uciExistAct(r.uci) + '</b> do que camas <b>' + num(r.uci.camas) + '</b>');
    if (num(r.hemo.realizado) > num(r.hemo.solicitado)) A('hemo', 'Hemotransfusões realizadas (' + num(r.hemo.realizado) + ') maiores do que as solicitadas (' + num(r.hemo.solicitado) + ').', 'Hemotransfusões realizadas <b>' + num(r.hemo.realizado) + '</b> maiores do que as solicitadas <b>' + num(r.hemo.solicitado) + '</b>');
    if (num(r.ce.realizadas) > num(r.ce.agendadas) && num(r.ce.agendadas)) A('ce', 'Consultas realizadas (' + num(r.ce.realizadas) + ') maiores do que as agendadas (' + num(r.ce.agendadas) + ').', 'Consultas realizadas <b>' + num(r.ce.realizadas) + '</b> maiores do que as agendadas <b>' + num(r.ce.agendadas) + '</b>');
    var nPat = listaPatologias(r).length;
    if (obs && nPat < 6) A('pat', 'Faltam patologias: registe pelo menos as 6 mais frequentes (tem ' + nPat + ').', 'Faltam patologias: registe pelo menos as 6 mais frequentes (tem <b>' + nPat + '</b>)');
    if (num(r.urg.obitos) > obs + num(r.urg.existAnt) + num(r.urg.transfRec)) A('urg', 'Óbitos nas urgências maiores do que os doentes observados.', 'Óbitos nas urgências maiores do que os doentes observados');
    SECS.forEach(function (x) {
      var el = $('av-' + x[0]); if (!el) return;
      var meus = lug.filter(function (a) { return a.sec === x[0]; });
      el.hidden = !meus.length;
      el.innerHTML = meus.map(function (a) { return '<div>' + svg(IC.aviso) + '<span>' + a.h + (a.ir ? ' — <button type="button" class="dnh-ir" data-ir-sec="' + a.ir + '">' + a.irTxt + '</button>' : '') + '</span></div>'; }).join('');
    });
    var an = $('dnh-avisos-n'); if (an) { an.textContent = avisos.length ? avisos.length + ' aviso(s)' : 'Tudo coerente'; an.dataset.ok = avisos.length ? '0' : '1'; }
    var el = $('dnh-avisos'); if (el) { el.dataset.ok = avisos.length ? '0' : '1'; el.textContent = avisos.join(' '); }
    progresso();
    return avisos;
  }

  function mudou() { sujo = true; estado('Alterações por guardar…', 'pend'); clearTimeout(tAuto); tAuto = setTimeout(function () { gravar(true); }, 1200); }

  // ── Gravar e sincronizar ──
  function gravar(silencioso) {
    clearTimeout(tAuto);
    if (!dataAtual || !cur || bloqueado()) return;
    var d = dataAtual, rec = porCima(lerRegisto(d), d);
    rec.criadoPor = quem();
    gravarLocal(d, rec);
    var mudouOutro = JSON.stringify(normalizar(clone(rec.snapshot), d)) !== JSON.stringify(normalizar(clone(cur), d));
    cur = normalizar(clone(rec.snapshot), d); base = normalizar(clone(rec.snapshot), d, true); baseTs = tsDoRegisto(rec); sujo = false;
    if (mudouOutro) preencherValores();
    estado('Guardado às ' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()), 'ok');
    mostrarAutor(rec);
    if (!silencioso) toast('✓ Boletim de ' + fmtD(d) + ' guardado.', 'ok');
    enviar(d, rec);
    if (typeof window.dnhAposGravar === 'function') window.dnhAposGravar();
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
    junto.snapshot = normalizar(junto.snapshot, d, true);
    junto.savedAt = Math.max(Number(local && local.savedAt) || 0, Number(remoto.savedAt) || Date.parse(remoto.savedAt) || 0);
    if (!junto.criadoPor) junto.criadoPor = remoto.criadoPor || (local && local.criadoPor) || null;
    if (local && JSON.stringify(junto.snapshot) === JSON.stringify(normalizar(local.snapshot, d, true))) return false;
    gravarLocal(d, junto);
    if (d === dataAtual) {
      // O que se está a escrever neste momento fica por cima do que chegou.
      var novo = sujo ? porCima(junto, d) : junto;
      cur = normalizar(clone(novo.snapshot), d);
      base = normalizar(clone(junto.snapshot), d, true); baseTs = tsDoRegisto(junto);
      preencherValores(); mostrarAutor(junto);
    }
    // Este computador tinha campos que o servidor ainda não tinha: envia a versão junta.
    if (!deEnvio && local && JSON.stringify(junto.snapshot) !== JSON.stringify(normalizar(remoto.snapshot, d, true))) enviar(d, junto);
    return true;
  }
  function escutarDia(d) {
    if (cancelarEscuta) { try { cancelarEscuta(); } catch (e) {} cancelarEscuta = null; }
    Promise.all([esperarFb(), acessoConfirmado()]).then(function (r) {
      var ok = r[0] && r[1];
      if (!ok || typeof window.__fbListen !== 'function' || d !== dataAtual) return;
      // Só uma escuta de cada vez (duas aberturas seguidas não podem deixar duas activas).
      if (cancelarEscuta) { try { cancelarEscuta(); } catch (e) {} cancelarEscuta = null; }
      cancelarEscuta = window.__fbListen(FB + '/' + d, function (remoto) {
        if (!remoto || d !== dataAtual) return;
        if (Number(remoto.savedAt) === ultimoEnvio[d]) return;
        aplicarRemoto(d, remoto);
      });
    });
  }
  // Ao abrir: todos os dias gravados noutros computadores juntam-se aos daqui.
  function puxarTodos(lerForcado) {
    return esperarFb().then(function (ok) {
      if (!ok) return 0;
      var ler = lerForcado ? lerForcado() : typeof window.zeloLerHistorico === 'function' ? window.zeloLerHistorico(FB) : window.__fbGet(FB);
      return Promise.resolve(ler).then(function (todos) {
        if (lerForcado && !todos) return 0;
        var n = 0;
        Object.keys(todos || {}).forEach(function (d) { if (/^\d{4}-\d{2}-\d{2}$/.test(d) && aplicarRemoto(d, todos[d])) n++; });
        // Dias só deste computador (ex.: gravados sem internet) seguem para o servidor.
        // (Só a partir do dia lido: dias mais antigos não vieram na leitura parcial — não quer dizer que faltem no servidor.)
        var desde = (window.zeloLerHistorico && window.zeloLerHistorico.desde && window.zeloLerHistorico.desde[FB]) || '';
        datasGuardadas().forEach(function (d) { if (d >= desde && (!todos || !todos[d])) { var r = lerRegisto(d); if (r) enviar(d, r); } });
        if (n && typeof window.dnhAposGravar === 'function') window.dnhAposGravar();
        return n;
      });
    }).catch(function () { return 0; });
  }

  // ═════════════════════════════════════════════════════════════
  //  Histórico
  // ═════════════════════════════════════════════════════════════
  function desenharFalta() {
    var fe = $('dnh-hist-falta'); if (!fe) return;
    var hoje = hojeISO(), desde = hoje.slice(0, 8) + '01'; if (addDias(hoje, -6) < desde) desde = addDias(hoje, -6);
    var falta = []; for (var dd = desde; dd <= hoje; dd = addDias(dd, 1)) if (!lerRegisto(dd)) falta.push(dd);
    var nDiasMes = 0; for (var dm = hoje.slice(0, 8) + '01'; dm <= hoje; dm = addDias(dm, 1)) nDiasMes++;
    var feitosMes = datasGuardadas().filter(function (d) { return d.slice(0, 7) === hoje.slice(0, 7) && d <= hoje; }).length;
    fe.innerHTML = '<p class="dnh-nota" style="margin:0 0 12px">Este mês: <b>' + feitosMes + ' de ' + nDiasMes + '</b> boletins diários preenchidos.</p>' +
      (falta.length ? '<section class="dnh-sec aviso"><h3>Dias sem boletim <small>' + falta.length + ' — clique para preencher</small></h3><p>' + falta.map(function (d) { return '<button type="button" class="dnh-chip" data-abrir="' + d + '">' + fmtD(d) + '</button>'; }).join(' ') + '</p></section>' : '');
  }
  function desenharHistorico() {
    desenharFalta();
    var el = $('dnh-hist'); if (!el) return;
    var ds = datasGuardadas().slice().reverse();
    if (!ds.length) { el.innerHTML = '<p class="dnh-vazio">Ainda não há boletins guardados.</p>'; return; }
    el.innerHTML = '<div class="dnh-tab-wrap"><table class="dnh-tab"><thead><tr><th>Data</th><th class="n">Observados</th><th class="n">Internam.</th><th class="n">Óbitos urg.</th><th class="n">UCI (ocup.)</th><th class="n">Exames lab.</th><th class="n">Exames imag.</th><th class="n">Cirurgias</th><th class="n">Consultas</th><th>Por</th><th></th></tr></thead><tbody>' +
      ds.map(function (d) {
        var r = lerRegisto(d), s = r.snapshot;
        return '<tr><td><b>' + fmtD(d) + '</b></td><td class="n">' + n0(s.urg.observados) + '</td><td class="n">' + n0(s.urg.internamentos) + '</td><td class="n">' + n0(s.urg.obitos) + '</td><td class="n">' + n0(uciExistAct(s.uci)) + '/' + n0(s.uci.camas) + '</td><td class="n">' + n0(soma(s.lab, SEC.lab.campos)) + '</td><td class="n">' + n0(soma(s.img, SEC.img.campos)) + '</td><td class="n">' + n0(num(s.cir.urgentes) + num(s.cir.electivas)) + '</td><td class="n">' + n0(s.ce.realizadas) + '</td><td>' + esc((r.criadoPor && r.criadoPor.nome) || '—') + '</td>' +
          '<td class="acoes"><button type="button" class="dnh-btn sm sec" data-abrir="' + d + '">Abrir</button><button type="button" class="dnh-btn sm" data-pdf="' + d + '">PDF</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  // ═════════════════════════════════════════════════════════════
  //  Relatório por período
  // ═════════════════════════════════════════════════════════════
  function periodo(tipo, ref) {
    ref = ref || hojeISO(); var y = +ref.slice(0, 4), m = +ref.slice(5, 7), ini, fim, label;
    var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    function ult(yy, mm) { return new Date(yy, mm, 0).getDate(); }
    if (tipo === 'dia') { ini = fim = ref; label = 'Diário — ' + fmtD(ref); }
    else if (tipo === 'semana') { var dd = new Date(ref + 'T00:00:00'), dw = (dd.getDay() + 6) % 7; ini = addDias(ref, -dw); fim = addDias(ini, 6); label = 'Semanal — ' + fmtD(ini) + ' a ' + fmtD(fim); }
    else if (tipo === 'mes') { ini = y + '-' + pad(m) + '-01'; fim = y + '-' + pad(m) + '-' + pad(ult(y, m)); label = 'Mensal — ' + MESES[m - 1] + ' de ' + y; }
    else if (tipo === 'trimestre') { var t = Math.floor((m - 1) / 3); ini = y + '-' + pad(t * 3 + 1) + '-01'; fim = y + '-' + pad(t * 3 + 3) + '-' + pad(ult(y, t * 3 + 3)); label = 'Trimestral — ' + (t + 1) + 'º trimestre de ' + y; }
    else if (tipo === 'semestre') { var s = m <= 6 ? 0 : 1; ini = y + '-' + (s ? '07' : '01') + '-01'; fim = y + '-' + (s ? '12-31' : '06-30'); label = 'Semestral — ' + (s + 1) + 'º semestre de ' + y; }
    else { ini = y + '-01-01'; fim = y + '-12-31'; label = 'Anual — ' + y; tipo = 'ano'; }
    return { tipo: tipo, inicio: ini, fim: fim, label: label };
  }
  function agregar(per) {
    var dias = datasGuardadas().filter(function (d) { return d >= per.inicio && d <= per.fim; });
    var regs = dias.map(function (d) { return lerRegisto(d).snapshot; });
    var T = {}; Object.keys(SEC).forEach(function (s) { T[s] = {}; SEC[s].campos.forEach(function (c) { T[s][c[0]] = regs.reduce(function (a, r) { return a + num(r[s] && r[s][c[0]]); }, 0); }); });
    var pat = {};
    regs.forEach(function (r) { listaPatologias(r).forEach(function (p) { var k = chaveNome(nomeDiag(p.nome)); pat[k] = pat[k] || { nome: nomeDiag(p.nome) || p.nome, n: 0 }; pat[k].n += num(p.n); }); });
    var patologias = Object.keys(pat).map(function (k) { return pat[k]; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
    var primeiro = regs[0], ultimo = regs[regs.length - 1];
    var ocupacoes = regs.filter(function (r) { return num(r.uci.camas); }).map(function (r) { return uciExistAct(r.uci) / num(r.uci.camas) * 100; });
    var R = {
      periodo: per, dias: dias, nDias: dias.length, regs: regs, T: T, patologias: patologias,
      urgExistIni: primeiro ? num(primeiro.urg.existAnt) : 0, urgExistFim: ultimo ? num(ultimo.urg.existAct) : 0,
      uciExistIni: primeiro ? num(primeiro.uci.existAnt) : 0, uciExistFim: ultimo ? uciExistAct(ultimo.uci) : 0,
      uciCamas: ultimo ? num(ultimo.uci.camas) : 0, uciOcupMedia: ocupacoes.length ? ocupacoes.reduce(function (a, b) { return a + b; }, 0) / ocupacoes.length : 0,
      uciObitos: T.uci.obitosMenos48 + T.uci.obitosMais48, aguardamMax: regs.reduce(function (a, r) { return Math.max(a, num(r.uci.aguardam)); }, 0),
      triados: soma(T.triagem, SEC.triagem.campos), exLab: soma(T.lab, SEC.lab.campos), exImg: soma(T.img, SEC.img.campos),
      cirurgias: T.cir.urgentes + T.cir.electivas, salasMedia: regs.length ? regs.reduce(function (a, r) { return a + num(r.cir.salas); }, 0) / regs.length : 0,
      ocorrencias: regs.filter(function (r) { return r.ocorrencias && r.ocorrencias.trim(); }).map(function (r) { return [r.data, r.ocorrencias.trim()]; })
    };
    R.media = function (v) { return R.nDias ? v / R.nDias : 0; };
    // Preenchimento diário: dias do período (até hoje) e os que ficaram sem boletim.
    var fimEf = per.fim < hojeISO() ? per.fim : hojeISO(), emFalta = [];
    for (var dx = per.inicio; dx <= fimEf; dx = addDias(dx, 1)) if (dias.indexOf(dx) < 0) emFalta.push(dx);
    R.diasPeriodo = per.inicio > fimEf ? 0 : dias.filter(function (x) { return x <= fimEf; }).length + emFalta.length;
    R.emFalta = emFalta;
    R.cobertura = R.nDias + ' de ' + R.diasPeriodo + ' dia(s) preenchidos' + (R.diasPeriodo ? ' (' + pct(R.nDias, R.diasPeriodo) + ')' : '');
    R.ceAreas = soma(T.ceReal, SEC.ceReal.campos);
    R.ind = estatisticas(regs, T);
    R.sub = subPeriodos(R);
    return R;
  }
  // ── Cada indicador: total, % no grupo, média por dia, moda, mínimo e máximo ──
  function fmtV(v, tipo) { var t = Math.round(v) === v ? n0(v) : n1(v); return tipo === 'pct' ? t + '%' : t; }
  function modaDe(vals, tipo) {
    if (!vals.length) return '—';
    var c = {}; vals.forEach(function (v) { var k = String(Math.round(v * 10) / 10); c[k] = (c[k] || 0) + 1; });
    var max = 0; Object.keys(c).forEach(function (k) { if (c[k] > max) max = c[k]; });
    if (vals.length > 1 && max === 1) return 'Sem moda';
    var m = Object.keys(c).filter(function (k) { return c[k] === max; }).map(Number).sort(function (a, b) { return a - b; });
    return m.slice(0, 3).map(function (v) { return fmtV(v, tipo); }).join(' e ') + (m.length > 3 ? '…' : '') + (vals.length > 1 ? ' (' + max + '×)' : '');
  }
  function campoF(sec, c) { return function (r) { return r[sec] && r[sec][c] != null ? num(r[sec][c]) : null; }; }
  function taxa(a, b) { return function (r) { var d = b(r); return d ? a(r) / d * 100 : null; }; }
  // tipo: 'soma' (soma-se ao longo dos dias) · 'stock' (existências, camas, salas: não se somam) · 'pct' (taxa)
  function definicaoIndicadores() {
    function linhas(sec) { return SEC[sec].campos.map(function (c) { return { rot: c[1], f: campoF(sec, c[0]), tipo: 'soma' }; }); }
    var obs = campoF('urg', 'observados'), obitos = campoF('urg', 'obitos');
    var uciEx = function (r) { return uciExistAct(r.uci); }, camas = campoF('uci', 'camas');
    var uciOb = function (r) { return num(r.uci.obitosMenos48) + num(r.uci.obitosMais48); };
    return [
      { g: 'Urgências', l: [{ rot: 'Existência anterior', f: campoF('urg', 'existAnt'), tipo: 'stock' }, { rot: 'Total observados', f: obs, tipo: 'soma' }, { rot: 'Transferências recebidas', f: campoF('urg', 'transfRec'), tipo: 'soma' }, { rot: 'Óbitos nas 24h', f: obitos, tipo: 'soma' }, { rot: 'Transferências efectuadas', f: campoF('urg', 'transfEfec'), tipo: 'soma' }, { rot: 'Internamentos', f: campoF('urg', 'internamentos'), tipo: 'soma' }, { rot: 'Existência actual', f: campoF('urg', 'existAct'), tipo: 'stock' },
        { rot: 'Mortalidade nas urgências', f: taxa(function (r) { return num(r.urg.obitos); }, obs), tipo: 'pct', glob: function (T) { return T.urg.observados ? T.urg.obitos / T.urg.observados * 100 : null; } },
        { rot: 'Taxa de internamento', f: taxa(function (r) { return num(r.urg.internamentos); }, obs), tipo: 'pct', glob: function (T) { return T.urg.observados ? T.urg.internamentos / T.urg.observados * 100 : null; } }] },
      { g: 'Triagem de Manchester', parte: true, l: linhas('triagem').concat([{ rot: 'Total triados', f: function (r) { return soma(r.triagem, SEC.triagem.campos); }, tipo: 'soma', total: true }]) },
      { g: 'Laboratório de urgência', parte: true, l: linhas('lab').concat([{ rot: 'Total de exames', f: function (r) { return soma(r.lab, SEC.lab.campos); }, tipo: 'soma', total: true }]) },
      { g: 'Imagiologia na urgência', parte: true, l: linhas('img').concat([{ rot: 'Total de exames', f: function (r) { return soma(r.img, SEC.img.campos); }, tipo: 'soma', total: true }]) },
      { g: 'UCI', l: [{ rot: 'Existência anterior', f: campoF('uci', 'existAnt'), tipo: 'stock' }, { rot: 'Admitidos', f: campoF('uci', 'admitidos'), tipo: 'soma' }, { rot: 'Transferência interna', f: campoF('uci', 'transfInterna'), tipo: 'soma' }, { rot: 'Óbitos < 48h', f: campoF('uci', 'obitosMenos48'), tipo: 'soma' }, { rot: 'Óbitos > 48h', f: campoF('uci', 'obitosMais48'), tipo: 'soma' }, { rot: 'Total de óbitos', f: uciOb, tipo: 'soma' }, { rot: 'Transferência externa', f: campoF('uci', 'transfExterna'), tipo: 'soma' },
        { rot: 'Existência actual', f: uciEx, tipo: 'stock' }, { rot: 'Nº de camas', f: camas, tipo: 'stock' }, { rot: 'Nº de vagas', f: function (r) { return uciVagas(r.uci); }, tipo: 'stock' }, { rot: 'Doentes que aguardam vaga', f: campoF('uci', 'aguardam'), tipo: 'stock' }, { rot: 'Taxa de ocupação', f: taxa(uciEx, camas), tipo: 'pct' }] },
      { g: 'Bloco operatório', l: [{ rot: 'Grandes cirurgias urgentes', f: campoF('cir', 'urgentes'), tipo: 'soma' }, { rot: 'Grandes cirurgias electivas', f: campoF('cir', 'electivas'), tipo: 'soma' }, { rot: 'Total de grandes cirurgias', f: function (r) { return num(r.cir.urgentes) + num(r.cir.electivas); }, tipo: 'soma' }, { rot: 'Salas operatórias funcionais', f: campoF('cir', 'salas'), tipo: 'stock' }] },
      { g: 'Hemotransfusões, doações e dadores', l: [{ rot: 'Hemotransfusões solicitadas', f: campoF('hemo', 'solicitado'), tipo: 'soma' }, { rot: 'Hemotransfusões realizadas', f: campoF('hemo', 'realizado'), tipo: 'soma' },
        { rot: 'Taxa de realização das hemotransfusões', f: taxa(campoF('hemo', 'realizado'), campoF('hemo', 'solicitado')), tipo: 'pct', glob: function (T) { return T.hemo.solicitado ? T.hemo.realizado / T.hemo.solicitado * 100 : null; } },
        { rot: 'Doações realizadas', f: campoF('doacoes', 'realizadas'), tipo: 'soma' }, { rot: 'Doações rejeitadas', f: campoF('doacoes', 'rejeitadas'), tipo: 'soma' }, { rot: 'Dadores familiares', f: campoF('dadores', 'familiares'), tipo: 'soma' }, { rot: 'Dadores voluntários', f: campoF('dadores', 'voluntarios'), tipo: 'soma' }] },
      { g: 'Consultas realizadas por área', parte: true, l: linhas('ceReal').concat([{ rot: 'Total (soma das áreas)', f: function (r) { return temAreas(r) ? soma(r.ceReal, SEC.ceReal.campos) : null; }, tipo: 'soma', total: true }]) },
      { g: 'Consultas externas', l: [{ rot: 'Consultas agendadas', f: campoF('ce', 'agendadas'), tipo: 'soma' }, { rot: 'Consultas realizadas', f: campoF('ce', 'realizadas'), tipo: 'soma' }, { rot: 'Consultas canceladas', f: campoF('ce', 'canceladas'), tipo: 'soma' }, { rot: 'Doentes ausentes', f: campoF('ce', 'ausentes'), tipo: 'soma' }, { rot: 'Médicos agendados', f: campoF('ce', 'medicos'), tipo: 'stock' }, { rot: 'Consultórios', f: campoF('ce', 'consultorios'), tipo: 'stock' },
        { rot: 'Taxa de realização das consultas', f: taxa(campoF('ce', 'realizadas'), campoF('ce', 'agendadas')), tipo: 'pct', glob: function (T) { return T.ce.agendadas ? T.ce.realizadas / T.ce.agendadas * 100 : null; } }] }
    ];
  }
  function estatisticas(regs, T) {
    return definicaoIndicadores().map(function (g) {
      var linhas = g.l.map(function (x) {
        // Nos indicadores que se somam, um campo vazio no boletim conta como 0.
        var vals = regs.map(function (r) { var v = x.f(r); return (v == null || isNaN(v)) && x.tipo === 'soma' ? 0 : v; }).filter(function (v) { return v != null && !isNaN(v); });
        var tot = vals.reduce(function (a, b) { return a + b; }, 0);
        var o = { rot: x.rot, tipo: x.tipo, total: x.total, n: vals.length,
          soma: tot, media: vals.length ? tot / vals.length : null, moda: modaDe(vals, x.tipo),
          min: vals.length ? Math.min.apply(null, vals) : null, max: vals.length ? Math.max.apply(null, vals) : null };
        o.totalTxt = x.tipo === 'soma' ? n0(tot) : x.tipo === 'pct' ? (x.glob && T ? (x.glob(T) == null ? '—' : n1(x.glob(T)) + '%') : '—') : '—';
        o.mediaTxt = o.media == null ? '—' : n1(o.media) + (x.tipo === 'pct' ? '%' : '');
        o.minTxt = o.min == null ? '—' : fmtV(Math.round(o.min * 10) / 10, x.tipo); o.maxTxt = o.max == null ? '—' : fmtV(Math.round(o.max * 10) / 10, x.tipo);
        return o;
      });
      if (g.parte) { var tg = linhas[linhas.length - 1].soma; linhas.forEach(function (l) { l.pctTxt = l.total ? '100%' : pct(l.soma, tg); }); }
      return { g: g.g, linhas: linhas };
    });
  }
  // Subperíodos (mês a mês no ano/semestre/trimestre, semana a semana no mês) com total, média e moda.
  var CHAVE_SUB = [['Observados', function (r) { return num(r.urg.observados); }], ['Internam.', function (r) { return num(r.urg.internamentos); }], ['Óbitos urg.', function (r) { return num(r.urg.obitos); }], ['Triados', function (r) { return soma(r.triagem, SEC.triagem.campos); }], ['Exames lab.', function (r) { return soma(r.lab, SEC.lab.campos); }], ['Exames imag.', function (r) { return soma(r.img, SEC.img.campos); }], ['Cirurgias', function (r) { return num(r.cir.urgentes) + num(r.cir.electivas); }], ['Admit. UCI', function (r) { return num(r.uci.admitidos); }], ['Consultas', function (r) { return num(r.ce.realizadas); }]];
  function subPeriodos(R) {
    var t = R.periodo.tipo, partes = [], MES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    if (t === 'ano' || t === 'semestre' || t === 'trimestre') {
      var m0 = +R.periodo.inicio.slice(5, 7), m1 = +R.periodo.fim.slice(5, 7), y = R.periodo.inicio.slice(0, 4);
      for (var m = m0; m <= m1; m++) partes.push({ rot: MES[m - 1] + ' ' + y, de: y + '-' + pad(m) + '-01', ate: y + '-' + pad(m) + '-31' });
    } else if (t === 'mes') {
      var d = R.periodo.inicio, k = 1;
      while (d <= R.periodo.fim) {
        var dw = (new Date(d + 'T00:00:00').getDay() + 6) % 7, fimS = addDias(d, 6 - dw); if (fimS > R.periodo.fim) fimS = R.periodo.fim;
        partes.push({ rot: 'Semana ' + k++ + ' (' + d.slice(8) + ' a ' + fimS.slice(8) + ')', de: d, ate: fimS }); d = addDias(fimS, 1);
      }
    } else return null;
    var unidade = t === 'mes' ? 'semana' : 'mês';
    partes.forEach(function (p) { var rr = R.regs.filter(function (r) { return r.data >= p.de && r.data <= p.ate; }); p.nDias = rr.length; p.vals = CHAVE_SUB.map(function (c) { return rr.reduce(function (a, r) { return a + c[1](r); }, 0); }); });
    var com = partes.filter(function (p) { return p.nDias; });
    var totais = CHAVE_SUB.map(function (c, i) { return partes.reduce(function (a, p) { return a + p.vals[i]; }, 0); });
    return { unidade: unidade, partes: partes, nCom: com.length,
      total: totais.map(n0), media: totais.map(function (v) { return com.length ? n1(v / com.length) : '—'; }),
      moda: CHAVE_SUB.map(function (c, i) { return modaDe(com.map(function (p) { return p.vals[i]; })); }) };
  }
  function barra(rot, v, max, cor, extra) { return '<div class="dnh-barra"><span>' + esc(rot) + '</span><div><i style="width:' + (max ? Math.max(1, Math.round(v / max * 100)) : 0) + '%;background:' + (cor || 'var(--azul)') + '"></i></div><b>' + n0(v) + '</b>' + (extra ? '<em>' + extra + '</em>' : '') + '</div>'; }
  function kpi(v, rot, cor) { return '<div class="dnh-kpi" style="--cor:' + (cor || 'var(--azul)') + '"><b>' + v + '</b><span>' + esc(rot) + '</span></div>'; }
  var ultimoRelatorio = null;
  // Relatório pedido: garante uma vez que este computador tem todos os dias (nenhum fica de fora).
  var completoPedido = false;
  function garantirCompleto() {
    if (completoPedido || !(window.zeloLerHistorico && window.zeloLerHistorico.completo)) return;
    completoPedido = true;
    acessoConfirmado().then(function (ok) {
      if (!ok) return;
      puxarTodos(function () { return window.zeloLerHistorico.completo(FB); }).then(function (n) {
        var out = $('dnh-relatorio'); if (n && out && out.innerHTML.trim()) desenharRelatorio();
      });
    });
  }
  function desenharRelatorio() {
    garantirCompleto();
    var tipo = $('dnh-r-tipo').value, ref = $('dnh-r-ref').value || hojeISO();
    var R = agregar(periodo(tipo, ref)); ultimoRelatorio = R;
    var out = $('dnh-relatorio'), T = R.T;
    if (!R.nDias) { out.innerHTML = '<p class="dnh-vazio">Sem boletins guardados em ' + esc(R.periodo.label.replace(/^[^—]+— /, '')) + (R.diasPeriodo ? ' (' + R.diasPeriodo + ' dia(s) por preencher)' : '') + '.</p>'; return; }
    var h = '<h2 class="dnh-r-tit">' + esc(R.periodo.label) + ' <small>' + R.cobertura + '</small></h2>';
    if (R.emFalta.length) h += '<section class="dnh-sec aviso"><h3>' + R.emFalta.length + ' dia(s) sem boletim neste período <small>os totais e as médias só contam os dias preenchidos — clique num dia para o preencher</small></h3><p>' +
      R.emFalta.slice(0, 40).map(function (d) { return '<button type="button" class="dnh-chip" data-abrir="' + d + '">' + fmtD(d) + '</button>'; }).join(' ') + (R.emFalta.length > 40 ? ' <span class="dnh-nota">e mais ' + (R.emFalta.length - 40) + '…</span>' : '') + '</p></section>';
    h += '<div class="dnh-kpis">' + kpi(n0(T.urg.observados), 'Doentes observados nas urgências', '#1A56DB') + kpi(n0(T.urg.internamentos), 'Internamentos', '#7C3AED') + kpi(n0(T.urg.obitos), 'Óbitos nas urgências', '#B91C1C') +
      kpi(pct(T.urg.obitos, T.urg.observados), 'Mortalidade nas urgências', '#B91C1C') + kpi(n0(R.exLab + R.exImg), 'Exames (laboratório + imagiologia)', '#0EA5E9') + kpi(n0(R.cirurgias), 'Grandes cirurgias', '#059669') +
      kpi(n1(R.uciOcupMedia) + '%', 'Ocupação média da UCI', '#D97706') + kpi(n0(T.ce.realizadas), 'Consultas externas realizadas', '#0F766E') + '</div>';
    // Indicadores: total, média, moda, mínimo e máximo
    h += '<section class="dnh-sec"><h3>Indicadores <small>total, percentagem, média por dia, moda, mínimo e máximo</small></h3>' +
      '<p class="dnh-nota">Média e moda calculadas sobre os ' + R.nDias + ' dia(s) com boletim. Moda = valor diário que mais se repete (entre parênteses, quantas vezes); «Sem moda» quando nenhum valor se repete. Existências, camas, vagas, salas, médicos e consultórios não se somam (—).</p>' +
      '<div class="dnh-tab-wrap"><table class="dnh-tab dnh-ind"><thead><tr><th>Indicador</th><th class="n">Total</th><th class="n">%</th><th class="n">Média/dia</th><th class="n">Moda</th><th class="n">Mínimo</th><th class="n">Máximo</th></tr></thead><tbody>' +
      R.ind.map(function (g) {
        return '<tr class="grupo"><td colspan="7">' + esc(g.g) + '</td></tr>' + g.linhas.map(function (l) {
          return '<tr' + (l.total ? ' class="tot"' : '') + '><td>' + esc(l.rot) + '</td><td class="n"><b>' + l.totalTxt + '</b></td><td class="n">' + (l.pctTxt || '') + '</td><td class="n">' + l.mediaTxt + '</td><td class="n">' + esc(l.moda) + '</td><td class="n">' + l.minTxt + '</td><td class="n">' + l.maxTxt + '</td></tr>';
        }).join('');
      }).join('') + '</tbody></table></div></section>';
    if (R.sub) {
      var S = R.sub, ttl = S.unidade === 'mês' ? 'Mês a mês' : 'Semana a semana';
      h += '<section class="dnh-sec"><h3>' + ttl + ' <small>total, média por ' + S.unidade + ' e moda (' + S.nCom + ' ' + (S.unidade === 'mês' ? 'mês(es)' : 'semana(s)') + ' com boletim)</small></h3><div class="dnh-tab-wrap"><table class="dnh-tab dnh-ind"><thead><tr><th>' + (S.unidade === 'mês' ? 'Mês' : 'Semana') + '</th><th class="n">Dias</th>' + CHAVE_SUB.map(function (c) { return '<th class="n">' + esc(c[0]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        S.partes.map(function (p) { return '<tr' + (p.nDias ? '' : ' class="sem"') + '><td>' + esc(p.rot) + '</td><td class="n">' + p.nDias + '</td>' + p.vals.map(function (v) { return '<td class="n">' + (p.nDias ? n0(v) : '—') + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody><tfoot><tr><td>Total</td><td class="n">' + R.nDias + '</td>' + S.total.map(function (v) { return '<td class="n">' + v + '</td>'; }).join('') + '</tr>' +
        '<tr><td>Média por ' + S.unidade + '</td><td></td>' + S.media.map(function (v) { return '<td class="n">' + v + '</td>'; }).join('') + '</tr>' +
        '<tr><td>Moda</td><td></td>' + S.moda.map(function (v) { return '<td class="n">' + esc(v) + '</td>'; }).join('') + '</tr></tfoot></table></div></section>';
    }
    // Urgências
    h += '<section class="dnh-sec"><h3>Urgências</h3><div class="dnh-tab-wrap"><table class="dnh-tab"><thead><tr><th>Existência inicial</th><th>Observados</th><th>Transf. recebidas</th><th>Óbitos</th><th>Transf. efectuadas</th><th>Internamentos</th><th>Existência final</th></tr></thead><tbody><tr><td>' +
      [R.urgExistIni, T.urg.observados, T.urg.transfRec, T.urg.obitos, T.urg.transfEfec, T.urg.internamentos, R.urgExistFim].map(n0).join('</td><td>') + '</td></tr><tr class="media"><td>Média/dia</td><td>' +
      [T.urg.observados, T.urg.transfRec, T.urg.obitos, T.urg.transfEfec, T.urg.internamentos].map(function (v) { return n1(R.media(v)); }).join('</td><td>') + '</td><td></td></tr></tbody></table></div></section>';
    // Triagem
    var maxT = Math.max.apply(null, SEC.triagem.campos.map(function (c) { return T.triagem[c[0]]; }).concat([1]));
    h += '<div class="dnh-duas"><section class="dnh-sec"><h3>Triagem de Manchester <small>' + n0(R.triados) + ' triados</small></h3>' + SEC.triagem.campos.map(function (c) { return barra(c[1], T.triagem[c[0]], maxT, TRIAGEM_COR[c[0]], pct(T.triagem[c[0]], R.triados)); }).join('') + '</section>';
    var maxP = R.patologias.length ? R.patologias[0].n : 1, totP = R.patologias.reduce(function (a, p) { return a + p.n; }, 0);
    h += '<section class="dnh-sec"><h3>Patologias mais frequentes <small>' + n0(totP) + ' casos</small></h3>' + (R.patologias.length ? R.patologias.map(function (p) { return barra(p.nome, p.n, maxP, '#7C3AED', pct(p.n, totP)); }).join('') : '<p class="dnh-vazio">Sem patologias registadas.</p>') + '</section></div>';
    // Lab + imag
    var maxL = Math.max.apply(null, SEC.lab.campos.map(function (c) { return T.lab[c[0]]; }).concat([1])), maxI = Math.max.apply(null, SEC.img.campos.map(function (c) { return T.img[c[0]]; }).concat([1]));
    h += '<div class="dnh-duas"><section class="dnh-sec"><h3>Laboratório de urgência <small>' + n0(R.exLab) + ' exames · ' + n1(R.media(R.exLab)) + '/dia</small></h3>' + SEC.lab.campos.map(function (c) { return barra(c[1], T.lab[c[0]], maxL, '#0EA5E9', pct(T.lab[c[0]], R.exLab)); }).join('') + '</section>' +
      '<section class="dnh-sec"><h3>Imagiologia na urgência <small>' + n0(R.exImg) + ' exames · ' + n1(R.media(R.exImg)) + '/dia</small></h3>' + SEC.img.campos.map(function (c) { return barra(c[1], T.img[c[0]], maxI, '#0369A1', pct(T.img[c[0]], R.exImg)); }).join('') + '</section></div>';
    // UCI
    h += '<section class="dnh-sec"><h3>UCI — Unidades de Cuidados Intensivos</h3><div class="dnh-tab-wrap"><table class="dnh-tab"><thead><tr><th>Existência inicial</th><th>Admitidos</th><th>Transf. interna</th><th>Óbitos &lt;48h</th><th>Óbitos &gt;48h</th><th>Transf. externa</th><th>Existência final</th><th>Camas</th><th>Ocupação média</th><th>Máx. a aguardar vaga</th></tr></thead><tbody><tr><td>' +
      [n0(R.uciExistIni), n0(T.uci.admitidos), n0(T.uci.transfInterna), n0(T.uci.obitosMenos48), n0(T.uci.obitosMais48), n0(T.uci.transfExterna), n0(R.uciExistFim), n0(R.uciCamas), n1(R.uciOcupMedia) + '%', n0(R.aguardamMax)].join('</td><td>') + '</td></tr></tbody></table></div></section>';
    // Bloco, sangue, CE
    h += '<div class="dnh-duas"><section class="dnh-sec"><h3>Bloco operatório e sangue</h3><div class="dnh-tab-wrap"><table class="dnh-tab"><tbody>' +
      [['Grandes cirurgias urgentes', T.cir.urgentes], ['Grandes cirurgias electivas', T.cir.electivas], ['Salas operatórias funcionais (média)', n1(R.salasMedia)], ['Hemotransfusões solicitadas', T.hemo.solicitado], ['Hemotransfusões realizadas', T.hemo.realizado + ' (' + pct(T.hemo.realizado, T.hemo.solicitado) + ')'], ['Doações realizadas', T.doacoes.realizadas], ['Doações rejeitadas', T.doacoes.rejeitadas], ['Dadores familiares', T.dadores.familiares], ['Dadores voluntários', T.dadores.voluntarios]]
        .map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td class="n"><b>' + (typeof x[1] === 'number' ? n0(x[1]) : esc(x[1])) + '</b></td></tr>'; }).join('') + '</tbody></table></div></section>' +
      '<section class="dnh-sec"><h3>Consultas externas</h3><div class="dnh-tab-wrap"><table class="dnh-tab"><tbody>' +
      [['Agendadas', T.ce.agendadas], ['Realizadas', T.ce.realizadas + ' (' + pct(T.ce.realizadas, T.ce.agendadas) + ' das agendadas)']].concat(SEC.ceReal.campos.map(function (c) { return ['  ↳ ' + c[1], T.ceReal[c[0]] + ' (' + pct(T.ceReal[c[0]], R.ceAreas) + ')']; })).concat([ ['Canceladas', T.ce.canceladas], ['Doentes ausentes', T.ce.ausentes], ['Médicos agendados (média/dia)', n1(R.media(T.ce.medicos))], ['Consultórios (média/dia)', n1(R.media(T.ce.consultorios))]])
        .map(function (x) { return '<tr><td>' + esc(x[0]) + '</td><td class="n"><b>' + (typeof x[1] === 'number' ? n0(x[1]) : esc(x[1])) + '</b></td></tr>'; }).join('') + '</tbody></table></div></section></div>';
    // Dia a dia
    if (R.nDias > 1) {
      h += '<section class="dnh-sec"><h3>Dia a dia</h3><div class="dnh-tab-wrap"><table class="dnh-tab"><thead><tr><th>Data</th><th class="n">Observados</th><th class="n">Triados</th><th class="n">Internam.</th><th class="n">Óbitos urg.</th><th class="n">UCI</th><th class="n">Lab.</th><th class="n">Imag.</th><th class="n">Cirurgias</th><th class="n">Consultas</th></tr></thead><tbody>' +
        R.regs.map(function (r) { return '<tr><td>' + fmtD(r.data) + '</td><td class="n">' + [r.urg.observados, soma(r.triagem, SEC.triagem.campos), r.urg.internamentos, r.urg.obitos].map(n0).join('</td><td class="n">') + '</td><td class="n">' + n0(uciExistAct(r.uci)) + '/' + n0(r.uci.camas) + '</td><td class="n">' + [soma(r.lab, SEC.lab.campos), soma(r.img, SEC.img.campos), num(r.cir.urgentes) + num(r.cir.electivas), r.ce.realizadas].map(n0).join('</td><td class="n">') + '</td></tr>'; }).join('') +
        '</tbody></table></div></section>';
    }
    if (R.ocorrencias.length) h += '<section class="dnh-sec"><h3>Ocorrências / constrangimentos</h3><ul class="dnh-oco">' + R.ocorrencias.map(function (o) { return '<li><b>' + fmtD(o[0]) + '</b> — ' + esc(o[1]) + '</li>'; }).join('') + '</ul></section>';
    h += '<p class="dnh-rodape-txt">' + SERVICO + ' · Hospital do Prenda</p>';
    out.innerHTML = h;
    // Pesquisa de uma doença (o boletim regista só o n.º de casos — sem género nem idade).
    var pq = document.createElement('section'); pq.className = 'dnh-sec'; pq.innerHTML = '<h3>Pesquisar uma doença no período <small>casos e frequência das patologias do boletim</small></h3><div id="dnh-diag-pesq"></div>';
    var antes = Array.prototype.filter.call(out.querySelectorAll('.dnh-sec h3'), function (x) { return /Patologias mais frequentes/.test(x.textContent); })[0];
    var alvoSec = antes ? antes.closest('.dnh-duas') || antes.closest('.dnh-sec') : null;
    if (alvoSec && alvoSec.parentNode) alvoSec.parentNode.insertBefore(pq, alvoSec); else out.appendChild(pq);
    if (window.ZeloDiagPesquisa) window.ZeloDiagPesquisa.montar(document.getElementById('dnh-diag-pesq'), function () {
      var it = [];
      R.regs.forEach(function (r) { listaPatologias(r).forEach(function (p) { it.push({ nome: nomeDiag(p.nome), n: num(p.n), sexo: null, faixa: null, data: r.data }); }); });
      return { itens: it, faixas: [], periodo: R.periodo.label.replace(/^[^—]+— /, ''), dias: R.nDias, notaSemGF: 'O modelo do boletim (DNH) regista só o n.º de casos de cada patologia.' };
    });
  }

  // ═════════════════════════════════════════════════════════════
  //  PDF do boletim diário — igual ao modelo oficial da DNH (A4 horizontal)
  // ═════════════════════════════════════════════════════════════
  function comPDF(fn) {
    var t = window.ZeloPdfTardio;
    var pronto = window.jspdf && window.jspdf.jsPDF;
    if (pronto) return fn();
    toast('A preparar o PDF…');
    var falhou = function () { toast('O gerador de PDF não carregou. Verifique a ligação e tente de novo.', 'erro'); };
    (t && t.carregar ? t.carregar() : Promise.resolve(false)).then(function (ok) { if (ok || (window.jspdf && window.jspdf.jsPDF)) fn(); else falhou(); }, falhou);
  }
  function pdfBoletim(d) {
    comPDF(function () {
      var rec = lerRegisto(d); if (!rec) { toast('Guarde o boletim primeiro.', 'erro'); return; }
      var s = rec.snapshot, J = window.jspdf.jsPDF, doc = new J({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      var W = 297, M = 12, CINZA = '#D9D9D9', AZUL = '#DCE6F1', y;
      doc.setFont('helvetica', 'normal');
      function txt(t, x, yy, o) { doc.text(String(t == null ? '' : t), x, yy, o || {}); }
      function cel(x, yy, w, h, t, o) {
        o = o || {};
        if (o.fill) { doc.setFillColor(o.fill); doc.rect(x, yy, w, h, 'F'); }
        doc.setDrawColor(0); doc.setLineWidth(0.25); doc.rect(x, yy, w, h);
        doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.fs || 8); doc.setTextColor(o.cor || '#000000');
        var linhas = doc.splitTextToSize(String(t == null ? '' : t), w - 2);
        var ty = yy + h / 2 - (linhas.length - 1) * (o.fs || 8) * 0.18 + (o.fs || 8) * 0.12;
        linhas.forEach(function (l, i) { doc.text(l, o.left ? x + 1.5 : x + w / 2, ty + i * (o.fs || 8) * 0.38, { align: o.left ? 'left' : 'center' }); });
      }
      function tabelaSec(x, yy, titulo, cabs, vals, larg, extra) {
        var tw = larg.reduce(function (a, b) { return a + b; }, 0);
        cel(x, yy, tw, 5.5, titulo, { fill: AZUL, bold: true, fs: 8.5 });
        var cx = x; cabs.forEach(function (c, i) { cel(cx, yy + 5.5, larg[i], 9, c.t || c, { fill: (c.fill) || CINZA, fs: 7.8, cor: c.cor }); cx += larg[i]; });
        cx = x; vals.forEach(function (v, i) { cel(cx, yy + 14.5, larg[i], 5, n0(v), { fill: CINZA, fs: 8 }); cx += larg[i]; });
        return yy + 19.5;
      }
      // Cabeçalho
      doc.setFontSize(8); doc.setTextColor('#000000');
      txt('República de Angola', W / 2, 14, { align: 'center' }); txt('Ministério da Saúde', W / 2, 18, { align: 'center' }); txt('Direcção Nacional dos Hospitais', W / 2, 22, { align: 'center' });
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); txt('Boletim Hospitalar das 24 horas do Nível Terciário', W / 2, 28, { align: 'center' });
      doc.setFontSize(8.5); txt('(Consultas Externas / Banco de Urgência / Bloco Operatório & UCI)', W / 2, 32.5, { align: 'center' });
      doc.setFillColor(CINZA); doc.rect(M, 38, 125, 4.6, 'F'); doc.rect(W - M - 40, 38, 40, 4.6, 'F');
      doc.setFontSize(8); txt('UNIDADE SANITÁRIA: ' + (s.unidade || ''), M + 1, 41.3); txt('DATA: ' + fmtD(d), W - M - 39, 41.3);
      doc.setFillColor(CINZA); doc.rect(M, 46, 125, 4.6, 'F'); txt('O RESPONSÁVEL: ' + (s.responsavel || ''), M + 1, 49.3);
      doc.setLineWidth(0.3); doc.line(M, 50.6, M + 125, 50.6);
      txt('CONTACTOS:', M + 1, 54); doc.setFont('helvetica', 'bold'); txt((s.contacto1 || '') + (s.contacto2 ? '   / ' + s.contacto2 : ''), M + 45, 54);
      doc.line(M, 55.2, M + 125, 55.2);
      y = 60;
      var L7 = [30, 31, 34, 31, 34, 28, 23];
      y = tabelaSec(M, y, SEC.urg.titulo, SEC.urg.campos.map(function (c) { return c[1]; }), SEC.urg.campos.map(function (c) { return s.urg[c[0]]; }), L7) + 7;
      y = tabelaSec(M, y, 'Total observados distribuídos por Triagem de Manchester', SEC.triagem.campos.map(function (c) { return { t: c[1], fill: TRIAGEM_COR[c[0]], cor: c[0] === 'emergente' ? '#FFFFFF' : '#000000' }; }).concat([{ t: 'Total Triados', fill: AZUL }]),
        SEC.triagem.campos.map(function (c) { return s.triagem[c[0]]; }).concat([soma(s.triagem, SEC.triagem.campos)]), [30, 31, 34, 31, 34, 28]) + 7;
      y = tabelaSec(M, y, SEC.lab.titulo, SEC.lab.campos.map(function (c) { return c[1]; }).concat([SEC.lab.total]), SEC.lab.campos.map(function (c) { return s.lab[c[0]]; }).concat([soma(s.lab, SEC.lab.campos)]), [30, 31, 34, 31, 34, 28]) + 7;
      tabelaSec(M, y, 'Imagiologia na Urgência', SEC.img.campos.map(function (c) { return c[1]; }).concat([SEC.img.total]), SEC.img.campos.map(function (c) { return s.img[c[0]]; }).concat([soma(s.img, SEC.img.campos)]), [30, 31, 34, 31, 34]);
      // Página 2
      doc.addPage();
      y = 16;
      var Lu = [27, 25, 30, 26, 26, 30, 27, 24, 24, 34];
      var xs = [M]; Lu.forEach(function (w, i) { xs.push(xs[i] + w); });
      var tw = Lu.reduce(function (a, b) { return a + b; }, 0);
      cel(M, y, tw, 5.5, 'UCI - Unidades de Cuidados Intensivos', { fill: AZUL, bold: true, fs: 8.5 });
      cel(xs[0], y + 5.5, Lu[0], 12, 'Existência Anterior', { fill: CINZA, fs: 7.8 }); cel(xs[1], y + 5.5, Lu[1], 12, 'Admitidos', { fill: CINZA, fs: 7.8 }); cel(xs[2], y + 5.5, Lu[2], 12, 'Transferência Interna', { fill: CINZA, fs: 7.8 });
      cel(xs[3], y + 5.5, Lu[3] + Lu[4], 6, 'Óbitos', { fill: CINZA, fs: 7.8 }); cel(xs[3], y + 11.5, Lu[3], 6, 'Menos de 48h', { fill: CINZA, fs: 7.8 }); cel(xs[4], y + 11.5, Lu[4], 6, 'Mais de 48h', { fill: CINZA, fs: 7.8 });
      cel(xs[5], y + 5.5, Lu[5], 12, 'Transferência Externa', { fill: CINZA, fs: 7.8 }); cel(xs[6], y + 5.5, Lu[6], 12, 'Existência Actual', { fill: CINZA, fs: 7.8 });
      cel(xs[7], y + 5.5, Lu[7] + Lu[8], 6, 'Capacidade', { fill: CINZA, fs: 7.8 }); cel(xs[7], y + 11.5, Lu[7], 6, 'Nº de Camas', { fill: CINZA, fs: 7.8 }); cel(xs[8], y + 11.5, Lu[8], 6, 'Nº de Vagas', { fill: CINZA, fs: 7.8 });
      cel(xs[9], y + 5.5, Lu[9], 12, 'Doentes que aguardam vaga na UCI', { fill: CINZA, fs: 7.4 });
      [s.uci.existAnt, s.uci.admitidos, s.uci.transfInterna, s.uci.obitosMenos48, s.uci.obitosMais48, s.uci.transfExterna, uciExistAct(s.uci), s.uci.camas, uciVagas(s.uci), s.uci.aguardam].forEach(function (v, i) { cel(xs[i], y + 17.5, Lu[i], 5, n0(v), { fill: CINZA }); });
      y += 30;
      var pats = listaPatologias(s); while (pats.length < 6) pats.push({ nome: '', n: '' });
      cel(M, y, 197, 5, 'Patologias mais frequentes nas urgências*', { fill: AZUL, bold: true }); cel(M + 197, y, 23, 5, 'Número', { fill: AZUL, bold: true });
      pats.forEach(function (p, i) { cel(M, y + 5 + i * 4.6, 197, 4.6, p.nome, { fill: CINZA, left: true }); cel(M + 197, y + 5 + i * 4.6, 23, 4.6, p.n === '' ? '' : n0(p.n), { fill: CINZA }); });
      y += 5 + pats.length * 4.6 + 3.2;
      doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(6.5); doc.setTextColor('#1F3864'); txt('Obs: Pelo menos as 6 mais frequentes*', M, y); doc.setTextColor('#000000');
      y += 6;
      var Lc = [30, 31, 34, 31, 34, 31, 28, 23, 23];
      var xc = [M]; Lc.forEach(function (w, i) { xc.push(xc[i] + w); });
      cel(xc[0], y, Lc[0] + Lc[1], 9, 'Grandes Cirurgias Realizadas', { fill: AZUL, bold: true }); cel(xc[2], y, Lc[2], 9, 'Nº Total de Salas Operatórias', { fill: AZUL, bold: true, fs: 7.6 });
      cel(xc[3], y, Lc[3] + Lc[4], 9, 'Hemotransfusões', { fill: AZUL, bold: true }); cel(xc[5], y, Lc[5] + Lc[6], 9, 'Doações Sanguíneas', { fill: AZUL, bold: true }); cel(xc[7], y, Lc[7] + Lc[8], 9, 'Dadores', { fill: AZUL, bold: true });
      ['Urgentes', 'Electivas', '(Funcional)', 'Solicitado', 'Realizado', 'Realizadas', 'Rejeitadas', 'Familiares', 'Voluntários'].forEach(function (t, i) { cel(xc[i], y + 9, Lc[i], 6, t, { fill: CINZA, fs: 7.8 }); });
      [s.cir.urgentes, s.cir.electivas, s.cir.salas, s.hemo.solicitado, s.hemo.realizado, s.doacoes.realizadas, s.doacoes.rejeitadas, s.dadores.familiares, s.dadores.voluntarios].forEach(function (v, i) { cel(xc[i], y + 15, Lc[i], 5, n0(v), { fill: CINZA }); });
      y += 27;
      y = tabelaSec(M, y, 'Consultas Externas', SEC.ce.campos.map(function (c) { return c[1]; }), SEC.ce.campos.map(function (c) { return s.ce[c[0]]; }), [30, 31, 34, 31, 34, 28]) + 3;
      if (temAreas(s)) y = tabelaSec(M, y, 'Consultas Realizadas por Área', SEC.ceReal.campos.map(function (c) { return c[1]; }).concat(['Consultas Realizadas']), SEC.ceReal.campos.map(function (c) { return s.ceReal[c[0]]; }).concat([s.ce.realizadas]), [30, 31, 34, 31, 34, 28]) + 3;
      cel(M, y, 188, 6, 'Principais Ocorrências / Constrangimentos', { fill: AZUL, bold: true });
      var oc = doc.splitTextToSize(s.ocorrencias || '—', 184), hO = Math.max(9, oc.length * 3.6 + 4);
      doc.setFillColor('#BFBFBF'); doc.rect(M, y + 6, 188, hO, 'F'); doc.rect(M, y + 6, 188, hO);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); oc.forEach(function (l, i) { txt(l, M + 94, y + 11 + i * 3.6, { align: 'center' }); });
      y += 6 + hO + 4;
      doc.rect(M, y, W - 2 * M, 10);
      doc.setFontSize(7.4); doc.setTextColor('#C00000'); txt('E-mail: ', M + 1, y + 4); doc.setTextColor('#C00000'); txt('dnh@minsa.gov.ao', M + 10, y + 4); doc.setTextColor('#1F3864'); txt('- "Direcção Nacional dos Hospitais";', M + 34, y + 4);
      doc.setTextColor('#1F3864'); txt('Telefone: +244 922 127 546 - "Camalândua Afonso" ; Telefone: +244 928 237 427 - "João Marcelino Nunes" & Telefone: +244 932 992 750 - "Carla Baú"', M + 1, y + 8.2);
      doc.setTextColor('#64748B'); doc.setFontSize(6.5);
      var pg = doc.getNumberOfPages();
      for (var i = 1; i <= pg; i++) { doc.setPage(i); doc.text('Gerado pelo ZELO · ' + SERVICO + ' · Hospital do Prenda · ' + new Date().toLocaleString('pt-PT') + ' · pág. ' + i + '/' + pg, W / 2, 205, { align: 'center' }); }
      doc.save('Boletim_DNH_24h_' + d + '.pdf');
      toast('✓ PDF do boletim gerado.', 'ok');
    });
  }

  // ═════════════════════════════════════════════════════════════
  //  PDF do relatório por período (desenho ZELO)
  // ═════════════════════════════════════════════════════════════
  function pdfRelatorio() {
    if (!ultimoRelatorio || !ultimoRelatorio.nDias) { toast('Gere um relatório com dados primeiro.', 'erro'); return; }
    comPDF(function () {
      var R = ultimoRelatorio, T = R.T, pdf = ZeloPDF.criar(), d = pdf.d, M = pdf.M, CW = pdf.CW;
      var y = pdf.cab('DNH — Boletim Hospitalar 24h · Relatório', R.periodo.label + ' · ' + R.cobertura);
      if (R.emFalta.length) y = pdf.txt(y, 'Dias sem boletim (' + R.emFalta.length + ')', R.emFalta.map(function (x) { return x.slice(8) + '/' + x.slice(5, 7); }).join(', ') + '. Os totais e as médias só contam os dias preenchidos.');
      y = pdf.kv(y, [['Observados (urgências)', n0(T.urg.observados)], ['Internamentos', n0(T.urg.internamentos)], ['Óbitos (urgências)', n0(T.urg.obitos) + ' · ' + pct(T.urg.obitos, T.urg.observados)]]);
      y = pdf.kv(y, [['Exames laboratório', n0(R.exLab)], ['Exames imagiologia', n0(R.exImg)], ['Grandes cirurgias', n0(R.cirurgias)]]);
      y = pdf.kv(y, [['Ocupação média UCI', n1(R.uciOcupMedia) + '%'], ['Óbitos UCI', n0(R.uciObitos)], ['Consultas externas realizadas', n0(T.ce.realizadas)]]);
      var ns = 0, sx = function () { return (++ns) + '. '; };
      y = pdf.secT(y, sx() + 'Indicadores — total, média por dia, moda, mínimo e máximo');
      y = pdf.txt(y, ' ', 'Média e moda sobre os ' + R.nDias + ' dia(s) com boletim. Moda = valor diário que mais se repete (vezes entre parênteses). Existências, camas, vagas, salas, médicos e consultórios não se somam (-).');
      R.ind.forEach(function (g) {
        y = pdf.tabela(y, [g.g, 'Total', '%', 'Média/dia', 'Moda', 'Mín.', 'Máx.'], [CW - 116, 22, 16, 20, 32, 13, 13],
          g.linhas.map(function (l) { return [l.rot, l.totalTxt, l.pctTxt || '', l.mediaTxt, l.moda, l.minTxt, l.maxTxt]; }));
      });
      if (R.sub) {
        var S = R.sub;
        y = pdf.secT(y, sx() + (S.unidade === 'mês' ? 'Mês a mês' : 'Semana a semana') + ' — total, média por ' + S.unidade + ' e moda');
        var lw = (CW - 34) / CHAVE_SUB.length;
        var CURTO = ['Obs.', 'Int.', 'Óbit.', 'Tri.', 'Lab.', 'Img.', 'Cir.', 'UCI', 'C.E.'];
        y = pdf.tabela(y, [S.unidade === 'mês' ? 'Mês' : 'Semana'].concat(CURTO), [34].concat(CHAVE_SUB.map(function () { return lw; })),
          S.partes.map(function (p, i) { return [(S.unidade === 'mês' ? p.rot : 'S' + (i + 1) + ' ' + p.de.slice(8) + '-' + p.ate.slice(8)) + ' (' + p.nDias + 'd)'].concat(p.vals.map(function (v) { return p.nDias ? n0(v) : '-'; })); })
            .concat([['TOTAL'].concat(S.total), ['MÉDIA/' + S.unidade.toUpperCase()].concat(S.media), ['MODA'].concat(S.moda)]));
        y = pdf.txt(y, ' ', 'Obs. = observados nas urgências · Int. = internamentos · Óbit. = óbitos nas urgências · Tri. = triados · Lab. / Img. = exames de laboratório / imagiologia · Cir. = grandes cirurgias · UCI = admitidos na UCI · C.E. = consultas externas realizadas.');
      }
      y = pdf.secT(y, sx() + 'Urgências');
      y = pdf.tabela(y, ['Exist. inicial', 'Observados', 'Transf. rec.', 'Óbitos', 'Transf. efect.', 'Internam.', 'Exist. final'], [26, 26, 26, 24, 28, 26, CW - 156],
        [[R.urgExistIni, T.urg.observados, T.urg.transfRec, T.urg.obitos, T.urg.transfEfec, T.urg.internamentos, R.urgExistFim].map(n0),
         ['Média/dia', n1(R.media(T.urg.observados)), n1(R.media(T.urg.transfRec)), n1(R.media(T.urg.obitos)), n1(R.media(T.urg.transfEfec)), n1(R.media(T.urg.internamentos)), '']]);
      y = pdf.secT(y, sx() + 'Triagem de Manchester');
      y = pdf.tabela(y, ['Categoria', 'Doentes', '% dos triados'], [CW - 60, 30, 30], SEC.triagem.campos.map(function (c) { return [c[1], n0(T.triagem[c[0]]), pct(T.triagem[c[0]], R.triados)]; }).concat([['TOTAL TRIADOS', n0(R.triados), '100%']]));
      y = pdf.secT(y, sx() + 'Patologias mais frequentes');
      var totP = R.patologias.reduce(function (a, p) { return a + p.n; }, 0);
      y = R.patologias.length ? pdf.tabela(y, ['Nº', 'Patologia', 'Casos', '%'], [10, CW - 70, 30, 30], R.patologias.map(function (p, i) { return [String(i + 1), p.nome, n0(p.n), pct(p.n, totP)]; })) : pdf.txt(y, ' ', 'Sem patologias registadas.');
      y = pdf.secT(y, sx() + 'Laboratório e Imagiologia na urgência');
      y = pdf.tabela(y, ['Exame', 'Total', '% ', 'Média/dia'], [CW - 90, 30, 30, 30], SEC.lab.campos.map(function (c) { return ['Lab. · ' + c[1], n0(T.lab[c[0]]), pct(T.lab[c[0]], R.exLab), n1(R.media(T.lab[c[0]]))]; }).concat([['TOTAL LABORATÓRIO', n0(R.exLab), '100%', n1(R.media(R.exLab))]])
        .concat(SEC.img.campos.map(function (c) { return ['Imag. · ' + c[1], n0(T.img[c[0]]), pct(T.img[c[0]], R.exImg), n1(R.media(T.img[c[0]]))]; })).concat([['TOTAL IMAGIOLOGIA', n0(R.exImg), '100%', n1(R.media(R.exImg))]]));
      y = pdf.secT(y, sx() + 'UCI');
      y = pdf.tabela(y, ['Indicador', 'Valor'], [CW - 40, 40], [['Existência inicial', n0(R.uciExistIni)], ['Admitidos', n0(T.uci.admitidos)], ['Transferência interna', n0(T.uci.transfInterna)], ['Óbitos < 48h', n0(T.uci.obitosMenos48)], ['Óbitos > 48h', n0(T.uci.obitosMais48)], ['Transferência externa', n0(T.uci.transfExterna)], ['Existência final', n0(R.uciExistFim)], ['Nº de camas', n0(R.uciCamas)], ['Ocupação média', n1(R.uciOcupMedia) + '%'], ['Máximo de doentes a aguardar vaga', n0(R.aguardamMax)]]);
      y = pdf.secT(y, sx() + 'Bloco operatório, sangue e consultas externas');
      y = pdf.tabela(y, ['Indicador', 'Valor'], [CW - 50, 50], [['Grandes cirurgias urgentes', n0(T.cir.urgentes)], ['Grandes cirurgias electivas', n0(T.cir.electivas)], ['Salas operatórias funcionais (média)', n1(R.salasMedia)], ['Hemotransfusões solicitadas / realizadas', n0(T.hemo.solicitado) + ' / ' + n0(T.hemo.realizado)], ['Doações realizadas / rejeitadas', n0(T.doacoes.realizadas) + ' / ' + n0(T.doacoes.rejeitadas)], ['Dadores familiares / voluntários', n0(T.dadores.familiares) + ' / ' + n0(T.dadores.voluntarios)],
        ['Consultas agendadas / realizadas', n0(T.ce.agendadas) + ' / ' + n0(T.ce.realizadas) + ' (' + pct(T.ce.realizadas, T.ce.agendadas) + ')']].concat(SEC.ceReal.campos.map(function (c) { return ['   Realizadas - ' + c[1], n0(T.ceReal[c[0]]) + ' (' + pct(T.ceReal[c[0]], R.ceAreas) + ')']; })).concat([ ['Consultas canceladas', n0(T.ce.canceladas)], ['Doentes ausentes', n0(T.ce.ausentes)]]));
      if (R.nDias > 1) {
        y = pdf.secT(y, sx() + 'Dia a dia');
        y = pdf.tabela(y, ['Data', 'Observ.', 'Internam.', 'Óbitos', 'UCI', 'Lab.', 'Imag.', 'Cirurg.', 'Consult.'], [24, 20, 20, 18, 20, 20, 20, 20, CW - 162],
          R.regs.map(function (r) { return [fmtD(r.data), n0(r.urg.observados), n0(r.urg.internamentos), n0(r.urg.obitos), n0(uciExistAct(r.uci)) + '/' + n0(r.uci.camas), n0(soma(r.lab, SEC.lab.campos)), n0(soma(r.img, SEC.img.campos)), n0(num(r.cir.urgentes) + num(r.cir.electivas)), n0(r.ce.realizadas)]; }));
      }
      if (R.ocorrencias.length) { y = pdf.secT(y, sx() + 'Ocorrências / constrangimentos'); y = pdf.tabela(y, ['Data', 'Ocorrência'], [24, CW - 24], R.ocorrencias.map(function (o) { return [fmtD(o[0]), o[1]]; })); }
      pdf.rodape();
      d.save('Relatorio_DNH_' + R.periodo.tipo + '_' + R.periodo.inicio + '_a_' + R.periodo.fim + '.pdf');
      toast('✓ PDF do relatório gerado.', 'ok');
    });
  }

  // ═════════════════════════════════════════════════════════════
  //  PowerPoint do relatório (visual ZELO, gráficos nativos)
  // ═════════════════════════════════════════════════════════════
  function pptxRelatorio() {
    if (!ultimoRelatorio || !ultimoRelatorio.nDias) { toast('Gere um relatório com dados primeiro.', 'erro'); return; }
    var carregar = window.PptxGenJS ? Promise.resolve() : new Promise(function (ok, falha) { var s = document.createElement('script'); s.src = 'lib/pptxgen-3.12.0.bundle.js'; s.onload = ok; s.onerror = falha; document.head.appendChild(s); });
    toast('A preparar o PowerPoint…');
    carregar.then(function () {
      var R = ultimoRelatorio, T = R.T, p = new window.PptxGenJS(); p.layout = 'LAYOUT_WIDE'; p.author = SERVICO; p.title = 'DNH — ' + R.periodo.label;
      var C = { nv: '0B1730', bl: '1A56DB', cy: '0EA5E9', cyl: '22D3EE', gr: '059669', am: 'D97706', pu: '7C3AED', rd: 'B91C1C', tx: '0F172A', tx3: '64748B', br: 'E2E8F0', card: 'F8FAFD' };
      var W = 13.333, H = 7.5, FONTE = 'Segoe UI', n = 0;
      // Tabela dos indicadores repartida por diapositivos (cabeçalhos de grupo incluídos).
      var linhasInd = []; R.ind.forEach(function (g) { linhasInd.push({ g: g.g }); g.linhas.forEach(function (l) { linhasInd.push(l); }); });
      var paginasInd = [], POR = 16; for (var pi = 0; pi < linhasInd.length; pi += POR) paginasInd.push(linhasInd.slice(pi, pi + POR));
      var total = 8 + paginasInd.length + (R.sub ? 1 : 0);
      var lg = (window.ZeloPDF && ZeloPDF.LOGO) || null;
      function rodape(s) { n++; if (lg) s.addImage({ data: lg, x: 0.55, y: H - 0.5, w: 0.26, h: 0.26 }); s.addText(SERVICO + ' · Hospital do Prenda', { x: 0.9, y: H - 0.52, w: 9, h: 0.3, fontFace: FONTE, fontSize: 10, bold: true, color: C.tx3 }); s.addText(n + ' / ' + total, { x: W - 1.6, y: H - 0.52, w: 1.05, h: 0.3, fontFace: 'Consolas', fontSize: 10, color: C.tx3, align: 'right' }); }
      function cab(s, eb, t) { s.background = { color: 'FFFFFF' }; s.addShape(p.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.12, fill: { color: C.bl }, line: { color: C.bl } }); s.addText(eb.toUpperCase(), { x: 0.6, y: 0.32, w: 10, h: 0.32, fontFace: 'Consolas', fontSize: 12, bold: true, color: C.bl, charSpacing: 3 }); s.addText(t, { x: 0.6, y: 0.62, w: 12, h: 0.7, fontFace: FONTE, fontSize: 28, bold: true, color: C.tx }); s.addText(R.periodo.label + ' · ' + R.cobertura, { x: 0.6, y: 1.36, w: 12, h: 0.36, fontFace: FONTE, fontSize: 13, color: '334155' }); }
      function cartoes(s, y, itens) { var gap = 0.16, w = (W - 1.2 - gap * (itens.length - 1)) / itens.length; itens.forEach(function (it, i) { var x = 0.6 + i * (w + gap); s.addShape(p.ShapeType.roundRect, { x: x, y: y, w: w, h: 1, fill: { color: C.card }, line: { color: C.br }, rectRadius: 0.1 }); s.addShape(p.ShapeType.rect, { x: x, y: y + 0.07, w: 0.07, h: 0.86, fill: { color: it[2] }, line: { color: it[2] } }); s.addText(String(it[0]), { x: x + 0.18, y: y + 0.05, w: w - 0.25, h: 0.55, fontFace: FONTE, fontSize: 22, bold: true, color: C.tx, valign: 'bottom', fit: 'shrink' }); s.addText(it[1], { x: x + 0.18, y: y + 0.6, w: w - 0.25, h: 0.36, fontFace: FONTE, fontSize: 10.5, color: C.tx3, fit: 'shrink' }); }); }
      function bar(s, x, y, w, h, nomes, vals, cor, horiz) { s.addChart(p.ChartType.bar, [{ name: 'Total', labels: nomes, values: vals }], { x: x, y: y, w: w, h: h, barDir: horiz ? 'bar' : 'col', chartColors: Array.isArray(cor) ? cor : [cor], catAxisLabelFontSize: 10, valAxisLabelFontSize: 9, showValue: true, dataLabelFontSize: 10, catAxisOrientation: horiz ? 'maxMin' : 'minMax', valGridLine: { color: C.br, size: 0.5 } }); }
      // 1 capa
      var s = p.addSlide(); s.background = { color: C.nv };
      if (lg) { s.addShape(p.ShapeType.roundRect, { x: W / 2 - 0.6, y: 0.9, w: 1.2, h: 1.2, fill: { color: 'FFFFFF' }, line: { color: 'FFFFFF' }, rectRadius: 0.22 }); s.addImage({ data: lg, x: W / 2 - 0.5, y: 1, w: 1, h: 1 }); }
      s.addText('ZELO · DIRECÇÃO NACIONAL DOS HOSPITAIS', { x: 0, y: 2.3, w: W, h: 0.4, align: 'center', fontFace: 'Consolas', fontSize: 14, bold: true, color: '9FB3D9', charSpacing: 5 });
      s.addText('Boletim Hospitalar das 24 horas', { x: 0.5, y: 2.8, w: W - 1, h: 1, align: 'center', fontFace: FONTE, fontSize: 42, bold: true, color: 'FFFFFF' });
      s.addText(R.periodo.label, { x: 0.5, y: 3.85, w: W - 1, h: 0.5, align: 'center', fontFace: FONTE, fontSize: 18, color: 'C7D2E8' });
      s.addText('Consultas Externas · Banco de Urgência · Bloco Operatório · UCI', { x: 0.5, y: 4.45, w: W - 1, h: 0.4, align: 'center', fontFace: FONTE, fontSize: 14, color: '9FB3D9' });
      n++;
      // 2 visão geral
      s = p.addSlide(); cab(s, 'Visão geral', 'O período em números');
      cartoes(s, 2.0, [[n0(T.urg.observados), 'Observados nas urgências', C.bl], [n0(T.urg.internamentos), 'Internamentos', C.pu], [n0(T.urg.obitos), 'Óbitos nas urgências', C.rd], [pct(T.urg.obitos, T.urg.observados), 'Mortalidade nas urgências', C.rd]]);
      cartoes(s, 3.2, [[n0(R.exLab + R.exImg), 'Exames lab. + imagiologia', C.cy], [n0(R.cirurgias), 'Grandes cirurgias', C.gr], [n1(R.uciOcupMedia) + '%', 'Ocupação média da UCI', C.am], [n0(T.ce.realizadas), 'Consultas externas realizadas', '0F766E']]);
      if (R.nDias > 1) bar(s, 0.5, 4.35, 12.3, 2.45, R.regs.map(function (r) { return fmtD(r.data).slice(0, 5); }), R.regs.map(function (r) { return num(r.urg.observados); }), C.bl);
      rodape(s);
      // Indicadores: total, média, moda, mínimo, máximo
      paginasInd.forEach(function (pag, ip) {
        s = p.addSlide(); cab(s, 'Indicadores' + (paginasInd.length > 1 ? ' · ' + (ip + 1) + '/' + paginasInd.length : ''), 'Total, média por dia e moda de cada indicador');
        var cabT = ['Indicador', 'Total', '%', 'Média/dia', 'Moda', 'Mínimo', 'Máximo'].map(function (t, i) { return { text: t, options: { bold: true, color: 'FFFFFF', fill: { color: C.bl }, align: i ? 'right' : 'left' } }; });
        var rows = [cabT].concat(pag.map(function (l) {
          if (l.g) return [{ text: l.g, options: { colspan: 7, bold: true, color: C.bl, fill: { color: 'E8EFFC' } } }];
          var o = { align: 'right', bold: !!l.total };
          return [{ text: l.rot, options: { bold: !!l.total } }, { text: l.totalTxt, options: { align: 'right', bold: true } }, { text: l.pctTxt || '', options: o }, { text: l.mediaTxt, options: o }, { text: l.moda, options: o }, { text: l.minTxt, options: o }, { text: l.maxTxt, options: o }];
        }));
        s.addTable(rows, { x: 0.6, y: 1.85, w: 12.1, colW: [4.3, 1.3, 1.0, 1.4, 2.1, 1.0, 1.0], fontFace: FONTE, fontSize: 11, color: C.tx, border: { type: 'solid', pt: 0.5, color: C.br }, rowH: 0.27 });
        if (ip === paginasInd.length - 1) s.addText('Média e moda sobre os ' + R.nDias + ' dia(s) com boletim · Moda = valor diário mais repetido (vezes) · Existências, camas e salas não se somam (—)', { x: 0.6, y: H - 0.85, w: 12.1, h: 0.3, fontFace: FONTE, fontSize: 9.5, italic: true, color: C.tx3 });
        rodape(s);
      });
      if (R.sub) {
        var S = R.sub;
        s = p.addSlide(); cab(s, S.unidade === 'mês' ? 'Mês a mês' : 'Semana a semana', 'Total, média por ' + S.unidade + ' e moda');
        var hd = [S.unidade === 'mês' ? 'Mês' : 'Semana', 'Dias'].concat(CHAVE_SUB.map(function (c) { return c[0]; })).map(function (t, i) { return { text: t, options: { bold: true, color: 'FFFFFF', fill: { color: C.bl }, align: i ? 'right' : 'left' } }; });
        var corpo = S.partes.map(function (pp) { return [pp.rot, String(pp.nDias)].concat(pp.vals.map(function (v) { return pp.nDias ? n0(v) : '—'; })).map(function (t, i) { return { text: t, options: { align: i ? 'right' : 'left', color: pp.nDias ? C.tx : C.tx3 } }; }); });
        var rodT = [['Total', String(R.nDias)].concat(S.total), ['Média por ' + S.unidade, ''].concat(S.media), ['Moda', ''].concat(S.moda)].map(function (r) { return r.map(function (t, i) { return { text: t, options: { bold: true, align: i ? 'right' : 'left', fill: { color: 'F1F5F9' } } }; }); });
        var nl = S.partes.length + 4, fs = nl > 14 ? 9.5 : 11;
        s.addTable([hd].concat(corpo, rodT), { x: 0.6, y: 1.85, w: 12.1, colW: [2.2, 0.7].concat(CHAVE_SUB.map(function () { return 9.2 / CHAVE_SUB.length; })), fontFace: FONTE, fontSize: fs, color: C.tx, border: { type: 'solid', pt: 0.5, color: C.br }, rowH: Math.min(0.3, 4.9 / nl) });
        rodape(s);
      }
      // 3 urgências e triagem
      s = p.addSlide(); cab(s, 'Banco de urgência', 'Doentes e Triagem de Manchester');
      bar(s, 0.5, 1.95, 6.2, 4.85, ['Observados', 'Transf. recebidas', 'Óbitos', 'Transf. efectuadas', 'Internamentos'], [T.urg.observados, T.urg.transfRec, T.urg.obitos, T.urg.transfEfec, T.urg.internamentos], C.bl);
      s.addChart(p.ChartType.doughnut, [{ name: 'Triagem', labels: SEC.triagem.campos.map(function (c) { return c[1]; }), values: SEC.triagem.campos.map(function (c) { return T.triagem[c[0]]; }) }], { x: 7, y: 1.95, w: 5.8, h: 4.85, holeSize: 50, chartColors: ['FF0000', 'ED7D31', 'FFC000', '92D050', '5B9BD5'], showPercent: true, showLegend: true, legendPos: 'b', legendFontSize: 11, dataLabelColor: '000000', dataLabelFontSize: 11 });
      rodape(s);
      // 4 patologias
      s = p.addSlide(); cab(s, 'Patologias', 'Patologias mais frequentes nas urgências');
      var top = R.patologias.slice(0, 12);
      if (top.length) bar(s, 0.5, 1.95, 12.3, 4.85, top.map(function (x) { return x.nome; }), top.map(function (x) { return x.n; }), C.pu, true); else s.addText('Sem patologias registadas.', { x: 0.6, y: 2.2, w: 8, h: 0.4, fontFace: FONTE, fontSize: 14, color: C.tx3 });
      rodape(s);
      // 5 exames
      s = p.addSlide(); cab(s, 'Meios de diagnóstico', 'Laboratório e Imagiologia na urgência');
      bar(s, 0.5, 1.95, 6.2, 4.85, SEC.lab.campos.map(function (c) { return c[1]; }), SEC.lab.campos.map(function (c) { return T.lab[c[0]]; }), C.cy);
      bar(s, 6.9, 1.95, 5.9, 4.85, SEC.img.campos.map(function (c) { return c[1]; }), SEC.img.campos.map(function (c) { return T.img[c[0]]; }), '0369A1');
      rodape(s);
      // 6 UCI
      s = p.addSlide(); cab(s, 'UCI', 'Unidades de Cuidados Intensivos');
      cartoes(s, 2.0, [[n0(R.uciExistIni) + ' → ' + n0(R.uciExistFim), 'Existência inicial → final', C.bl], [n0(T.uci.admitidos), 'Admitidos', C.gr], [n0(R.uciObitos), 'Óbitos (<48h ' + n0(T.uci.obitosMenos48) + ' · >48h ' + n0(T.uci.obitosMais48) + ')', C.rd], [n1(R.uciOcupMedia) + '%', 'Ocupação média (' + n0(R.uciCamas) + ' camas)', C.am]]);
      if (R.nDias > 1) s.addChart(p.ChartType.line, [{ name: 'Doentes na UCI', labels: R.regs.map(function (r) { return fmtD(r.data).slice(0, 5); }), values: R.regs.map(function (r) { return uciExistAct(r.uci); }) }, { name: 'Camas', labels: R.regs.map(function (r) { return fmtD(r.data).slice(0, 5); }), values: R.regs.map(function (r) { return num(r.uci.camas); }) }], { x: 0.5, y: 3.2, w: 12.3, h: 3.6, chartColors: [C.am, C.tx3], showLegend: true, legendPos: 'b', lineSize: 2, catAxisLabelFontSize: 9, valAxisLabelFontSize: 9 });
      rodape(s);
      // 7 bloco, sangue, CE
      s = p.addSlide(); cab(s, 'Bloco, sangue e consultas', 'Bloco operatório, sangue e consultas externas');
      cartoes(s, 2.0, [[n0(T.cir.urgentes), 'Cirurgias urgentes', C.rd], [n0(T.cir.electivas), 'Cirurgias electivas', C.gr], [n0(T.hemo.realizado) + ' / ' + n0(T.hemo.solicitado), 'Hemotransfusões realiz./solic.', C.pu], [n0(T.doacoes.realizadas), 'Doações realizadas', C.cy]]);
      cartoes(s, 3.2, [[n0(T.ce.agendadas), 'Consultas agendadas', C.bl], [n0(T.ce.realizadas), 'Consultas realizadas (' + pct(T.ce.realizadas, T.ce.agendadas) + ')', C.gr], [n0(T.ce.ausentes), 'Doentes ausentes', C.am], [n0(T.dadores.familiares + T.dadores.voluntarios), 'Dadores (fam. ' + n0(T.dadores.familiares) + ' · vol. ' + n0(T.dadores.voluntarios) + ')', C.rd]]);
      s.addText('Consultas realizadas por área (total ' + n0(R.ceAreas) + ')', { x: 0.6, y: 4.3, w: 12, h: 0.35, fontFace: FONTE, fontSize: 13, bold: true, color: C.tx });
      bar(s, 0.5, 4.6, 12.3, 2.25, SEC.ceReal.campos.map(function (c) { return c[1]; }), SEC.ceReal.campos.map(function (c) { return T.ceReal[c[0]]; }), '0F766E');
      rodape(s);
      // 8 fecho
      s = p.addSlide(); s.background = { color: C.nv }; n++;
      s.addText('Obrigado', { x: 0.5, y: 2.5, w: W - 1, h: 0.9, align: 'center', fontFace: FONTE, fontSize: 44, bold: true, color: 'FFFFFF' });
      s.addText(SERVICO, { x: 0.5, y: 3.5, w: W - 1, h: 0.7, align: 'center', fontFace: FONTE, fontSize: 26, bold: true, color: C.cyl });
      s.addText('Hospital do Prenda · Gerado pelo ZELO em ' + new Date().toLocaleString('pt-PT'), { x: 0.5, y: 4.3, w: W - 1, h: 0.5, align: 'center', fontFace: FONTE, fontSize: 14, color: 'C7D2E8' });
      return p.writeFile({ fileName: 'DNH_' + R.periodo.tipo + '_' + R.periodo.inicio + '_a_' + R.periodo.fim + '.pptx' });
    }).then(function () { toast('✓ PowerPoint gerado.', 'ok'); }, function () { toast('Não foi possível gerar o PowerPoint.', 'erro'); });
  }

  // ═════════════════════════════════════════════════════════════
  //  Início (painel)
  // ═════════════════════════════════════════════════════════════
  // Painel com separadores de período, indicadores comparados com o período
  // anterior, gráficos Power BI de cada secção do boletim e estudo estatístico.
  var PAINEL = [['7d', '7 dias'], ['30d', '30 dias'], ['mes', 'Este mês'], ['trimestre', 'Trimestre'], ['ano', 'Este ano']];
  var painelPer = 'mes';
  try { painelPer = sessionStorage.getItem('dnh_painel') || 'mes'; } catch (e) {}
  function perPainel(t, ref) {
    ref = ref || hojeISO();
    if (t === '7d' || t === '30d') { var n = t === '7d' ? 7 : 30, ini = addDias(ref, -(n - 1)); return { tipo: t, inicio: ini, fim: ref, label: 'Últimos ' + n + ' dias — ' + fmtD(ini) + ' a ' + fmtD(ref) }; }
    return periodo(t, ref);
  }
  function perAnteriorPainel(per) {
    if (per.tipo === '7d' || per.tipo === '30d') { var n = per.tipo === '7d' ? 7 : 30; return perPainel(per.tipo, addDias(per.inicio, -1)); }
    return periodo(per.tipo, addDias(per.inicio, -1));
  }
  function estV(vals) {
    var n = vals.length; if (!n) return null;
    var soma = vals.reduce(function (a, b) { return a + b; }, 0), media = soma / n, o = vals.slice().sort(function (a, b) { return a - b; });
    var c = {}, mx = 0, moda = o[0]; vals.forEach(function (v) { var k = Math.round(v * 10) / 10; c[k] = (c[k] || 0) + 1; if (c[k] > mx || (c[k] === mx && k < moda)) { mx = c[k]; moda = k; } });
    return { n: n, soma: soma, media: media, min: o[0], max: o[n - 1], moda: moda, dp: Math.sqrt(vals.reduce(function (a, v) { return a + (v - media) * (v - media); }, 0) / n) };
  }
  function regsDe(per) { return datasGuardadas().filter(function (d) { return d >= per.inicio && d <= per.fim; }).map(function (d) { return normalizar(lerRegisto(d).snapshot, d); }); }
  function somaR(regs, f) { return regs.reduce(function (a, r) { return a + (f(r) || 0); }, 0); }
  function ocupUCI(r) { return num(r.uci.camas) ? uciExistAct(r.uci) / num(r.uci.camas) * 100 : null; }
  function mediaDef(regs, f) { var v = regs.map(f).filter(function (x) { return x != null && !isNaN(x); }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; }
  // variação: em % (ou em pontos percentuais quando o indicador já é uma taxa)
  function varTxt(a, b, mauSobe, pp) {
    if (b == null || a == null) return '<em class="dnh-var">sem período anterior</em>';
    var d = pp ? a - b : (b ? (a - b) / b * 100 : (a ? null : 0));
    if (d == null) return '<em class="dnh-var">novo face ao anterior</em>';
    var cls = Math.abs(d) < 0.05 ? '' : ((d > 0) === !!mauSobe ? 'mau' : 'bom');
    var seta = d > 0 ? '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1l4 7H1z"/></svg>' : d < 0 ? '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 9L1 2h8z"/></svg>' : '';
    return '<em class="dnh-var ' + cls + '">' + seta + (d > 0 ? '+' : '') + n1(d) + (pp ? ' p.p.' : '%') + ' vs anterior</em>';
  }
  function kpiP(rot, val, sub, vt, cor) { return '<div class="dnh-pk" style="--cor:' + cor + '"><span>' + esc(rot) + '</span><b>' + val + '</b><small>' + sub + '</small>' + vt + '</div>'; }
  function cartaoG(tit, sub, corpo, cls) { return '<section class="dnh-sec dnh-g' + (cls ? ' ' + cls : '') + '"><h3>' + esc(tit) + (sub ? ' <small>' + sub + '</small>' : '') + '</h3>' + corpo + '</section>'; }
  // agrupa os dias em dia / semana / mês conforme o tamanho do período
  function grupos(per, regs) {
    var nd = Math.round((new Date(per.fim) - new Date(per.inicio)) / 864e5) + 1, modo = nd > 62 ? 'mes' : nd > 31 ? 'semana' : 'dia', g = {}, ordem = [];
    regs.forEach(function (r) {
      var k, rot;
      if (modo === 'mes') { k = r.data.slice(0, 7); rot = MESES_C[+r.data.slice(5, 7) - 1]; }
      else if (modo === 'semana') { var dw = (new Date(r.data + 'T00:00:00').getDay() + 6) % 7; k = addDias(r.data, -dw); rot = k.slice(8) + '/' + k.slice(5, 7); }
      else { k = r.data; rot = r.data.slice(8) + '/' + r.data.slice(5, 7); }
      if (!g[k]) { g[k] = { rot: rot, regs: [] }; ordem.push(k); } g[k].regs.push(r);
    });
    return { modo: modo, l: ordem.map(function (k) { return g[k]; }) };
  }
  var MESES_C = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  function pbi(cfg, h) { return window.ZeloPBI ? window.ZeloPBI.marca(cfg, h) : '<p class="dnh-vazio">Gráfico indisponível neste computador.</p>'; }
  function ds(label, data, cor, extra) { return Object.assign({ label: label, data: data, backgroundColor: cor, borderColor: cor, zeloManterCores: true }, extra || {}); }
  function rosca(rotulos, vals, cores) { return { type: 'doughnut', data: { labels: rotulos, datasets: [{ data: vals, backgroundColor: cores, zeloManterCores: true }] }, options: { cutout: '58%', plugins: { legend: { display: true, position: 'right' } } } }; }
  function desenharInicio() {
    var el = $('dnh-inicio'); if (!el) return;
    var hoje = hojeISO(), temHoje = !!lerRegisto(hoje), per = perPainel(painelPer, hoje), ant = perAnteriorPainel(per);
    var regs = regsDe(per), regs0 = regsDe(ant), nd = regs.length, nd0 = regs0.length;
    var antRot = ant.label.replace(/^[^—]+— /, '');
    var h = '<div class="dnh-hero dnh-hero2"><div><b>Painel do DNH — Boletim Hospitalar das 24 horas</b><span>' + esc(per.label.replace(/^[^—]+— /, '')) + ' · ' + nd + ' boletim(ns)' + (nd0 ? ' · comparado com ' + esc(antRot) : '') + '</span>' +
      '<button type="button" class="dnh-btn claro" data-ir="registo">' + (temHoje ? 'Abrir o boletim de hoje' : 'Preencher o boletim de hoje') + '</button></div>' +
      '<div class="dnh-pers" role="tablist" aria-label="Período do painel">' + PAINEL.map(function (p) { return '<button type="button" role="tab" data-painel="' + p[0] + '" aria-selected="' + (p[0] === painelPer) + '" class="' + (p[0] === painelPer ? 'on' : '') + '">' + p[1] + '</button>'; }).join('') + '</div></div>';
    if (!nd) { el.innerHTML = h + '<p class="dnh-vazio">Sem boletins neste período. Escolha outro separador ou consulte o Histórico (todos os dias guardados continuam lá).</p>'; return; }
    var F = {
      obs: function (r) { return num(r.urg.observados); }, int: function (r) { return num(r.urg.internamentos); }, ob: function (r) { return num(r.urg.obitos); },
      trR: function (r) { return num(r.urg.transfRec); }, trE: function (r) { return num(r.urg.transfEfec); },
      lab: function (r) { return soma(r.lab, SEC.lab.campos); }, img: function (r) { return soma(r.img, SEC.img.campos); },
      cir: function (r) { return num(r.cir.urgentes) + num(r.cir.electivas); }, uciOb: function (r) { return num(r.uci.obitosMenos48) + num(r.uci.obitosMais48); },
      ceR: function (r) { return temAreas(r) ? soma(r.ceReal, SEC.ceReal.campos) : num(r.ce.realizadas); }, ceA: function (r) { return num(r.ce.agendadas); }, hR: function (r) { return num(r.hemo.realizado); }, hS: function (r) { return num(r.hemo.solicitado); },
      tri: function (r) { return soma(r.triagem, SEC.triagem.campos); }
    };
    var S = {}, S0 = {}; Object.keys(F).forEach(function (k) { S[k] = somaR(regs, F[k]); S0[k] = nd0 ? somaR(regs0, F[k]) : null; });
    var md = function (v, n) { return v == null || !n ? null : v / n; };
    var oc = mediaDef(regs, ocupUCI), oc0 = nd0 ? mediaDef(regs0, ocupUCI) : null, camasM = mediaDef(regs, function (r) { return num(r.uci.camas) || null; });
    var tx = function (a, b) { return b ? a / b * 100 : null; };
    h += '<div class="dnh-pks">' +
      kpiP('Observados nas urgências', n0(S.obs), n1(S.obs / nd) + ' por dia', varTxt(md(S.obs, nd), md(S0.obs, nd0), false), '#0B5CAD') +
      kpiP('Internamentos', n0(S.int), pct(S.int, S.obs) + ' dos observados', varTxt(md(S.int, nd), md(S0.int, nd0), false), '#1E3A8A') +
      kpiP('Óbitos nas urgências', n0(S.ob), 'taxa ' + pct(S.ob, S.obs) + ' · ' + n1(S.ob / nd) + ' por dia', varTxt(md(S.ob, nd), md(S0.ob, nd0), true), '#DC2626') +
      kpiP('Ocupação da UCI', oc == null ? '—' : n1(oc) + '%', camasM ? n1(camasM) + ' camas (média)' : 'sem camas registadas', oc == null ? '' : varTxt(oc, oc0, true, true), '#D97706') +
      kpiP('Óbitos na UCI', n0(S.uciOb), '&lt; 48 h: ' + n0(somaR(regs, function (r) { return num(r.uci.obitosMenos48); })) + ' · &gt; 48 h: ' + n0(somaR(regs, function (r) { return num(r.uci.obitosMais48); })), varTxt(md(S.uciOb, nd), md(S0.uciOb, nd0), true), '#7C3AED') +
      kpiP('Exames (lab. + imagiologia)', n0(S.lab + S.img), n1((S.lab + S.img) / nd) + ' por dia', varTxt(md(S.lab + S.img, nd), nd0 ? md(S0.lab + S0.img, nd0) : null, false), '#0E9F9A') +
      kpiP('Grandes cirurgias', n0(S.cir), 'urgentes ' + n0(somaR(regs, function (r) { return num(r.cir.urgentes); })) + ' · electivas ' + n0(somaR(regs, function (r) { return num(r.cir.electivas); })), varTxt(md(S.cir, nd), md(S0.cir, nd0), false), '#16A34A') +
      kpiP('Consultas realizadas', n0(S.ceR), S.ceA ? pct(S.ceR, S.ceA) + ' das agendadas' : 'sem agendadas registadas', S.ceA && S0.ceA ? varTxt(tx(S.ceR, S.ceA), tx(S0.ceR, S0.ceA), false, true) : varTxt(md(S.ceR, nd), md(S0.ceR, nd0), false), '#CA8A04') + '</div>';
    // Gráficos
    var G = grupos(per, regs), lab = G.l.map(function (g) { return g.rot; }), sg = function (f) { return G.l.map(function (g) { return somaR(g.regs, f); }); };
    var porG = { dia: 'por dia', semana: 'por semana', mes: 'por mês' }[G.modo];
    h += '<div class="dnh-gl dnh-gl21">' +
      cartaoG('Urgências ' + porG, 'observados, internamentos e óbitos', pbi({ type: 'line', data: { labels: lab, datasets: [ds('Observados', sg(F.obs), '#118DFF', { fill: true, backgroundColor: 'rgba(17,141,255,.15)', tension: .3 }), ds('Internamentos', sg(F.int), '#12239E', { tension: .3 }), ds('Óbitos', sg(F.ob), '#E66C37', { tension: .3 })] }, options: { plugins: { legend: { display: true } } } }, 280)) +
      cartaoG('Triagem de Manchester', n0(S.tri) + ' triados', pbi(rosca(SEC.triagem.campos.map(function (c) { return c[1]; }), SEC.triagem.campos.map(function (c) { return somaR(regs, function (r) { return num(r.triagem[c[0]]); }); }), SEC.triagem.campos.map(function (c) { return TRIAGEM_COR[c[0]]; })), 280)) + '</div>';
    var ocG = G.l.map(function (g) { var v = mediaDef(g.regs, ocupUCI); return v == null ? null : Math.round(v * 10) / 10; });
    var imgT = SEC.img.campos.map(function (c) { return somaR(regs, function (r) { return num(r.img[c[0]]); }); });
    h += '<div class="dnh-gl dnh-gl3">' +
      cartaoG('Ocupação da UCI', '% ' + porG + ' · existência ÷ camas', pbi({ type: 'bar', data: { labels: lab, datasets: [ds('Ocupação (%)', ocG, '#118DFF')] }, options: { scales: { y: { beginAtZero: true, suggestedMax: 100 } } } }, 250)) +
      cartaoG('Laboratório de urgência', n0(S.lab) + ' exames por área', pbi({ type: 'bar', data: { labels: SEC.lab.campos.map(function (c) { return c[1]; }), datasets: [ds('Exames', SEC.lab.campos.map(function (c) { return somaR(regs, function (r) { return num(r.lab[c[0]]); }); }), '#118DFF')] } }, 250)) +
      cartaoG('Imagiologia na urgência', n0(S.img) + ' exames · TAC · RMN · RX · ECOG', pbi(rosca(SEC.img.campos.map(function (c) { return c[1]; }), imgT, ['#12239E', '#744EC2', '#118DFF', '#E66C37']), 250)) + '</div>';
    var sm = function (sec, c) { return somaR(regs, function (r) { return num(r[sec][c]); }); };
    h += '<div class="dnh-gl dnh-gl3">' +
      cartaoG('Grandes cirurgias', 'urgentes × electivas ' + porG, pbi({ type: 'bar', data: { labels: lab, datasets: [ds('Urgentes', sg(function (r) { return num(r.cir.urgentes); }), '#118DFF', { stack: 'c' }), ds('Electivas', sg(function (r) { return num(r.cir.electivas); }), '#12239E', { stack: 'c' })] }, options: { scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } }, plugins: { legend: { display: true } } } }, 250)) +
      cartaoG('Sangue', 'hemotransfusões, doações e dadores', pbi({ type: 'bar', data: { labels: ['Hemotransfusões', 'Doações', 'Dadores'], datasets: [ds('Solicitadas / realizadas / familiares', [sm('hemo', 'solicitado'), sm('doacoes', 'realizadas'), sm('dadores', 'familiares')], '#118DFF'), ds('Realizadas / rejeitadas / voluntários', [sm('hemo', 'realizado'), sm('doacoes', 'rejeitadas'), sm('dadores', 'voluntarios')], '#12239E')] }, options: { plugins: { legend: { display: true } } } }, 250)) +
      cartaoG('Consultas externas', 'agendadas → realizadas', pbi({ type: 'bar', data: { labels: ['Agendadas', 'Realizadas', 'Canceladas', 'Ausentes'], datasets: [ds('Consultas', [sm('ce', 'agendadas'), S.ceR, sm('ce', 'canceladas'), sm('ce', 'ausentes')], '#118DFF')] } }, 250)) + '</div>';
    var pat = {}; regs.forEach(function (r) { listaPatologias(r).forEach(function (p) { var k = chaveNome(nomeDiag(p.nome)); pat[k] = pat[k] || { nome: nomeDiag(p.nome), n: 0 }; pat[k].n += num(p.n); }); });
    var pl = Object.keys(pat).map(function (k) { return pat[k]; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
    var areas = SEC.ceReal.campos.map(function (c) { return sm('ceReal', c[0]); }), totA = areas.reduce(function (a, b) { return a + b; }, 0);
    h += '<div class="dnh-gl dnh-gl11">' +
      cartaoG('Patologias mais frequentes', pl.length ? 'top ' + Math.min(8, pl.length) + ' de ' + pl.length + ' do período' : '', pl.length ? pbi({ type: 'bar', data: { labels: pl.slice(0, 8).map(function (x) { return x.nome; }), datasets: [ds('Casos', pl.slice(0, 8).map(function (x) { return x.n; }), '#118DFF')] }, options: { indexAxis: 'y' } }, 280) : '<p class="dnh-vazio">Sem patologias registadas no período.</p>') +
      cartaoG('Consultas realizadas por área', n0(totA) + ' no total', totA ? pbi(rosca(SEC.ceReal.campos.map(function (c) { return c[1]; }), areas, ['#118DFF', '#12239E', '#E66C37', '#6B007B', '#E044A7']), 280) : '<p class="dnh-vazio">Sem consultas por área registadas no período.</p>') + '</div>';
    // Estudo estatístico do período
    var linhas = [
      ['Doentes observados nas urgências', F.obs, false], ['Internamentos', F.int, false], ['Óbitos nas urgências', F.ob, true],
      ['Transferências recebidas', F.trR, false], ['Transferências efectuadas', F.trE, false], ['Ocupação da UCI (%)', ocupUCI, true, true],
      ['Óbitos na UCI', F.uciOb, true], ['Exames de laboratório', F.lab, false], ['Exames de imagiologia', F.img, false], ['Grandes cirurgias', F.cir, false],
      ['Hemotransfusões realizadas', F.hR, false], ['Consultas realizadas', F.ceR, false]];
    var fv = function (v, taxa) { return v == null ? '—' : taxa ? n1(v) + '%' : (Math.round(v) === v ? n0(v) : n1(v)); };
    h += '<h2 class="dnh-sub dnh-est-t">Estudo estatístico do período</h2><section class="dnh-sec"><div class="dnh-tab-wrap"><table class="dnh-tab dnh-est"><thead><tr><th>Indicador</th><th class="n">Total</th><th class="n">Média/dia</th><th class="n">Mínimo</th><th class="n">Máximo</th><th class="n">Moda</th><th class="n">Desvio-padrão</th><th class="n">Vs anterior</th></tr></thead><tbody>' +
      linhas.map(function (l) {
        var taxa = !!l[3], vals = regs.map(l[1]).filter(function (v) { return v != null && !isNaN(v); }), e = estV(vals);
        var v0 = regs0.map(l[1]).filter(function (v) { return v != null && !isNaN(v); }), e0 = estV(v0);
        return '<tr><td>' + esc(l[0]) + '</td><td class="n"><b>' + (taxa ? '—' : n0(e ? e.soma : 0)) + '</b></td><td class="n">' + fv(e && e.media, taxa) + '</td><td class="n">' + fv(e && e.min, taxa) + '</td><td class="n">' + fv(e && e.max, taxa) + '</td><td class="n">' + fv(e && e.moda, taxa) + '</td><td class="n">' + (e ? n1(e.dp) : '—') + '</td><td class="n">' + (e && e0 ? varTxt(e.media, e0.media, l[2], taxa).replace(' vs anterior', '') : '—') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="dnh-nota">Inclui todos os boletins guardados do período (' + nd + '). Média, mínimo, máximo, moda e desvio-padrão por dia com boletim. Taxas: ocupação da UCI = existência ÷ camas. Comparação: média por dia face a ' + (nd0 ? esc(antRot) + ' (' + nd0 + ' boletins)' : 'período anterior sem boletins') + '. Os dias sem boletim estão no Histórico.</p></section>';
    el.innerHTML = h;
  }

  // ═════════════════════════════════════════════════════════════
  //  Navegação e arranque
  // ═════════════════════════════════════════════════════════════
  function irPara(v) {
    document.querySelectorAll('.dnh-nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.vista === v); });
    document.querySelectorAll('.dnh-vista').forEach(function (s) { s.hidden = s.id !== 'vista-' + v; });
    if (v === 'inicio') desenharInicio();
    if (v === 'historico') desenharHistorico();
    if (v === 'relatorio') desenharRelatorio();
    try { sessionStorage.setItem('dnh_vista', v); } catch (e) {}
    window.scrollTo(0, 0);
  }
  window.dnhAposGravar = function () { var v = document.querySelector('.dnh-nav button.on'); v = v && v.dataset.vista; if (v === 'historico') desenharHistorico(); if (v === 'inicio') desenharInicio(); if (v === 'relatorio' && ultimoRelatorio) desenharRelatorio(); };

  // Serviço de Estatística — só administradores: quem foi bloqueado pelo
  // controlo de acesso não descarrega os boletins nem grava nada.
  function bloqueado() { return !!window.__zeloAcessoBloqueado; }
  function acessoConfirmado() {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function v() {
        if (bloqueado()) return res(false);
        var vis = getComputedStyle(document.documentElement).visibility === 'visible';
        if (vis && Date.now() - t0 > 300) return res(true);
        if (Date.now() - t0 > 30000) return res(!bloqueado());
        setTimeout(v, 150);
      })();
    });
  }
  function arrancar() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vista]'); if (b && b.closest('.dnh-nav')) { irPara(b.dataset.vista); return; }
      var ir = e.target.closest('[data-ir]'); if (ir) { if (ir.dataset.ir === 'registo') abrirDia(hojeISO()); irPara(ir.dataset.ir); return; }
      var ab = e.target.closest('[data-abrir]'); if (ab) { abrirDia(ab.dataset.abrir); irPara('registo'); return; }
      var pd = e.target.closest('[data-pdf]'); if (pd) { pdfBoletim(pd.dataset.pdf); return; }
      var pn = e.target.closest('[data-painel]'); if (pn) { painelPer = pn.dataset.painel; try { sessionStorage.setItem('dnh_painel', painelPer); } catch (x) {} desenharInicio(); return; }
    });
    $('dnh-data').max = hojeISO();
    $('dnh-data').addEventListener('change', function () { if (this.value) abrirDia(this.value); });
    $('dnh-ant').addEventListener('click', function () { abrirDia(addDias(dataAtual, -1)); });
    $('dnh-seg').addEventListener('click', function () { abrirDia(addDias(dataAtual, 1)); });
    $('dnh-guardar').addEventListener('click', function () { gravar(false); });
    $('dnh-pdf-dia').addEventListener('click', function () { if (sujo || !lerRegisto(dataAtual)) gravar(true); pdfBoletim(dataAtual); });
    $('dnh-r-gerar').addEventListener('click', desenharRelatorio);
    $('dnh-r-tipo').addEventListener('change', desenharRelatorio);
    $('dnh-r-ref').addEventListener('change', desenharRelatorio);
    $('dnh-r-pdf').addEventListener('click', function () { desenharRelatorio(); pdfRelatorio(); });
    $('dnh-r-pptx').addEventListener('click', function () { desenharRelatorio(); pptxRelatorio(); });
    $('dnh-r-ref').value = hojeISO();
    window.addEventListener('beforeunload', function () { if (sujo) gravar(true); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && sujo) gravar(true); });
    var dia = null; try { dia = sessionStorage.getItem('dnh_dia'); } catch (e) {}
    abrirDia(dia || hojeISO());
    var vista = null; try { vista = sessionStorage.getItem('dnh_vista'); } catch (e) {}
    // Preenchido todos os dias: se o boletim de hoje ainda não existe, abre directamente nele.
    if (!vista && !lerRegisto(hojeISO())) { abrirDia(hojeISO()); vista = 'registo'; toast('O boletim de hoje (' + fmtD(hojeISO()) + ') ainda não foi preenchido.'); }
    irPara(vista || 'inicio');
    acessoConfirmado().then(function (ok) { if (ok) puxarTodos(); });
  }
  store.pronto.then(function () { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar(); });

  window.ZeloDNH = { irSec: irSec, abrirDia: abrirDia, gravar: gravar, pdfBoletim: pdfBoletim, agregar: agregar, periodo: periodo, estado: function () { return { dataAtual: dataAtual, cur: cur, sujo: sujo }; } };
})();
