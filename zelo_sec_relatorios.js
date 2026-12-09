/* ZELO · Secretaria Geral — Controlo de Relatórios Médicos.
 *
 * Regista cada pedido de relatório médico e todo o seu ciclo (fluxograma da
 * Secretaria Geral), cada passo com data e hora:
 *   1 Paciente solicita → Secretaria: recepção, conferência e registo
 *   2 Encaminhamento ao serviço clínico (entregue ao médico)
 *   3/4 Médico elabora, revê, assina e carimba → devolve à Secretaria
 *   5 Direcção Clínica: revisão final, conformidade e assinatura
 *     NÃO conforme → devolução ao médico para correcção → nova submissão
 *   6 Conforme → devolução à Secretaria, registo da aprovação
 *   7 Contacto telefónico com o paciente
 *   8 Entrega (identidade confirmada, comprovativo assinado, data)
 *   9 Arquivo e encerramento
 *
 * Dados: localStorage 'sec_relatorios_medicos' = { pedidos: {id: pedido}, cfg }
 * e no servidor registos_sistemas_locais/secretaria_relatorios/dados, juntos
 * pedido a pedido, campo a campo (zelo_sync_objeto.js). Nada é apagado: um
 * passo registado por engano fica no histórico, riscado («anulado»).
 */
(function () {
  'use strict';
  if (window.__zeloSecRelatorios) return;
  window.__zeloSecRelatorios = true;

  var LS_KEY = 'sec_relatorios_medicos', LS_RASC = 'sec_relatorios_medicos_rascunho';
  var LS = window.localStorage;
  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function agoraLocal() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function hojeStr() { return agoraLocal().slice(0, 10); }
  function mesAtual() { return agoraLocal().slice(0, 7); }
  function data(ts) { if (!ts) return null; var d = new Date(String(ts).length === 10 ? ts + 'T00:00' : ts); return isNaN(d) ? null : d; }
  function fmt(ts, curto) { var d = data(ts); if (!d) return '—'; return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + (curto ? '' : '/' + d.getFullYear()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmtD(ts) { var d = data(ts); return d ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() : '—'; }
  function dias(a, b) { var x = data(a), y = data(b); if (!x || !y) return null; return (y - x) / 86400000; }
  // Duração legível: «35 min», «5 h 20 min», «3 d 4 h».
  function fmtDur(v) {
    if (v == null || isNaN(v)) return '—';
    var m = Math.max(0, Math.round(v * 1440)); if (m < 60) return m + ' min';
    var h = Math.floor(m / 60), mm = m % 60; if (h < 24) return h + ' h' + (mm ? ' ' + mm + ' min' : '');
    var d = Math.floor(h / 24), hh = h % 24; return d + ' d' + (hh ? ' ' + hh + ' h' : '');
  }
  function fmtDias(v) { return fmtDur(v); }
  function decorrido(a) { return fmtDur(dias(a, agoraLocal())); }
  // Cor do tempo de espera (pedidos ainda por entregar): mais de 7 dias âmbar, mais de 15 vermelho.
  function corTempo(v) { return v == null ? '' : v > 15 ? '#B91C1C' : v > 7 ? '#B45309' : ''; }
  function quem() { try { return sessionStorage.getItem('zeloNome') || ''; } catch (e) { return ''; } }
  function novoId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function nomeMes(m) { var p = String(m || '').split('-'); return MESES[(+p[1] || 1) - 1] + ' de ' + p[0]; }

  var ICO = {
    ok: '<path d="M20 6 9 17l-5-5"/>',
    volta: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    tel: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    pdf: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15h6M9 18h4"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    voltar: '<path d="M19 12H5M12 19l-7-7 7-7"/>'
  };
  function svg(n) { return '<svg viewBox="0 0 24 24">' + ICO[n] + '</svg>'; }

  /* ── Passos do ciclo ── */
  var PASSOS = {
    recebido: { rot: 'Solicitação recebida na Secretaria', desc: 'Recepção, conferência e registo' },
    enc_medico: { rot: 'Encaminhado ao serviço clínico — entregue ao médico', desc: '' },
    dev_medico: { rot: 'Médico devolveu à Secretaria', desc: 'Relatório elaborado, revisto, assinado e carimbado · registo de recepção' },
    enc_direcao: { rot: 'Entrou na Direcção Clínica para revisão e assinatura', desc: 'Encaminhamento registado pela Secretaria' },
    nao_conforme: { rot: 'NÃO CONFORME — devolvido para correcção', desc: 'Direcção Clínica' },
    aprovado: { rot: 'CONFORME — aprovado e assinado pela Direcção Clínica', desc: 'Devolvido à Secretaria · registo da aprovação' },
    contacto: { rot: 'Contacto telefónico com o paciente', desc: '' },
    entregue: { rot: 'Relatório entregue', desc: '' },
    arquivado: { rot: 'Arquivado e encerrado', desc: '' }
  };
  var ESTADOS = {
    recebido: { rot: 'Recebido — na Secretaria', c: 1, etapa: 'secretaria' },
    enc_medico: { rot: 'Com o médico', c: 2, etapa: 'medico' },
    dev_medico: { rot: 'Elaborado — na Secretaria', c: 1, etapa: 'secretaria' },
    enc_direcao: { rot: 'Na Direcção Clínica', c: 3, etapa: 'direcao' },
    nao_conforme: { rot: 'Devolvido p/ correcção', c: 4, etapa: 'correcao' },
    aprovado: { rot: 'Aprovado — contactar paciente', c: 5, etapa: 'contactar' },
    contacto: { rot: 'Paciente contactado', c: 8, etapa: 'contactar' },
    entregue: { rot: 'Entregue', c: 6, etapa: 'entregue' },
    arquivado: { rot: 'Arquivado', c: 7, etapa: 'arquivado' }
  };
  var ETAPAS = { secretaria: 'Na Secretaria', medico: 'Com o médico', direcao: 'Na Direcção Clínica', correcao: 'Em correcção', contactar: 'Aprovados — por entregar', entregue: 'Entregues', arquivado: 'Arquivados' };
  var SEGUINTE = {
    recebido: ['enc_medico'], enc_medico: ['dev_medico'], dev_medico: ['enc_direcao'],
    enc_direcao: ['aprovado', 'nao_conforme'], nao_conforme: ['enc_medico'],
    aprovado: ['contacto', 'entregue'], contacto: ['contacto', 'entregue'], entregue: ['arquivado'], arquivado: []
  };
  // Fluxograma (9 passos): passos concluídos e passo actual para cada estado.
  var FLUXO = ['Solicitação · Secretaria', 'Serviço clínico', 'Médico elabora', 'Devolução à Secretaria', 'Direcção Clínica', 'Aprovação registada', 'Contacto telefónico', 'Entrega ao paciente', 'Arquivo e encerramento'];
  var FLUXO_POS = { recebido: [1, 2], enc_medico: [2, 3], dev_medico: [4, 5], enc_direcao: [4, 5], nao_conforme: [2, 3], aprovado: [6, 7], contacto: [7, 8], entregue: [8, 9], arquivado: [9, 0] };

  var TIPOS = ['Pessoal', 'Ofício do trabalho', 'Junta médica', 'Outro'];
  var SERVICOS = ['Banco de Urgência', 'Cirurgia Geral', 'Consulta Externa', 'Estomatologia', 'Fisioterapia', 'Ginecologia e Obstetrícia', 'Hemodiálise', 'Imagiologia', 'Maxilo-Facial', 'Medicina', 'Nefrologia', 'Neurocirurgia', 'Oftalmologia', 'Ortopedia', 'Otorrinolaringologia', 'Pediatria', 'Pequena Cirurgia', 'Psicologia Clínica', 'UCI'];
  var ESPECIALIDADES = ['Anestesiologia', 'Cardiologia', 'Cirurgia Geral', 'Cirurgia Maxilo-Facial', 'Estomatologia', 'Ginecologia e Obstetrícia', 'Imagiologia', 'Medicina Física e Reabilitação', 'Medicina Intensiva', 'Medicina Interna', 'Nefrologia', 'Neurocirurgia', 'Neurologia', 'Oftalmologia', 'Ortopedia e Traumatologia', 'Otorrinolaringologia', 'Pediatria', 'Psicologia Clínica', 'Psiquiatria'];
  var CAT_ANEXO = ['BI', 'Exames', 'Ofício', 'Cartão de consulta', 'Outro documento'];
  // Etapa em que o pedido fica depois de cada passo (para medir o tempo de cada etapa).
  var ETAPA_DE = {
    recebido: 'Recepção e registo na Secretaria', enc_medico: 'Com o médico (elaboração / correcção)', dev_medico: 'Na Secretaria, a aguardar envio à Direcção',
    enc_direcao: 'Na Direcção Clínica (revisão e assinatura)', nao_conforme: 'Devolvido, a aguardar entrega ao médico', aprovado: 'Aprovado, a aguardar contacto',
    contacto: 'Contactado, a aguardar o paciente', entregue: 'Entregue, a aguardar arquivo'
  };
  var ORDEM_ETAPAS = ['recebido', 'enc_medico', 'dev_medico', 'enc_direcao', 'nao_conforme', 'aprovado', 'contacto', 'entregue'];
  var CONFERIDOS = ['BI do paciente', 'Requerimento / pedido escrito', 'Ofício da entidade', 'Autorização / procuração do representante', 'Cartão do processo'];

  /* ── Dados ── */
  var st = { pedidos: {}, cfg: {} };
  function ler() {
    try { var o = JSON.parse(LS.getItem(LS_KEY) || 'null'); if (o && typeof o === 'object') { st.pedidos = o.pedidos && typeof o.pedidos === 'object' ? o.pedidos : {}; st.cfg = o.cfg && typeof o.cfg === 'object' ? o.cfg : {}; } } catch (e) { console.warn('[ZELO] Relatórios médicos: leitura', e); }
  }
  var sync = null;
  function gravar() {
    LS.setItem(LS_KEY, JSON.stringify(st));
    if (sync && !sync.aplicando()) { try { sync.guardou(); } catch (e) { console.warn(e); } }
  }
  function lista() { return Object.keys(st.pedidos).map(function (k) { return st.pedidos[k]; }).filter(function (p) { return p && p.id; }); }
  function eventos(p, comAnulados) {
    var ev = p && p.eventos && typeof p.eventos === 'object' ? p.eventos : {};
    return Object.keys(ev).map(function (k) { var e = ev[k]; if (e && typeof e === 'object') e.id = e.id || k; return e; })
      .filter(function (e) { return e && e.tipo && (comAnulados || !e.anulado); })
      .sort(function (a, b) { return String(a.ts || '').localeCompare(String(b.ts || '')) || String(a.reg || '').localeCompare(String(b.reg || '')); });
  }
  function ultimo(p) { var l = eventos(p); return l[l.length - 1] || null; }
  function estado(p) { var u = ultimo(p); return u ? u.tipo : 'recebido'; }
  function ev(p, tipo, qual) { var l = eventos(p).filter(function (e) { return e.tipo === tipo; }); return qual === 'primeiro' ? l[0] : l[l.length - 1]; }
  function numTxt(p) { return 'RM-' + (p.ano || '') + '/' + ('00' + (p.num || 0)).slice(-3); }
  function solicitadoEm(p) { var r = ev(p, 'recebido', 'primeiro'); return (r && r.ts) || p.criadoEm || ''; }
  function medicoResp(p) { var e = ev(p, 'enc_medico'); return (e && e.medico) || p.medico || ''; }
  function servicoResp(p) { return p.servico || ''; }
  function tipoTxt(p) { return p.tipo === 'Outro' ? 'Outro: ' + (p.tipoOutro || '—') : (p.tipo || '—'); }
  function assinaturaTxt(p) {
    var e = ev(p, 'entregue'); if (!e) return '—';
    var q = e.a === 'Representante autorizado' ? 'Representante: ' + (e.repNome || '—') : 'Próprio paciente';
    return (e.assinado ? 'Assinado · ' : 'Sem assinatura · ') + q;
  }
  function correccoes(p) { return eventos(p).filter(function (e) { return e.tipo === 'nao_conforme'; }).length; }
  // Tempo de cada etapa: do passo que a inicia ao passo seguinte (a etapa actual conta até agora).
  function tempos(p) {
    var l = eventos(p), out = [], agora = agoraLocal();
    l.forEach(function (e, i) {
      if (e.tipo === 'arquivado') return;
      var prox = l[i + 1], ate = prox ? prox.ts : agora;
      out.push({ tipo: e.tipo, etapa: ETAPA_DE[e.tipo] || e.tipo, de: e.ts, ate: ate, actual: !prox, d: dias(e.ts, ate) });
    });
    return out;
  }
  function etapaActual(p) { var t = tempos(p), u = t[t.length - 1]; return u && u.actual ? u : null; }
  function tempoTotal(p) { var e = ev(p, 'entregue', 'primeiro'); return { d: dias(solicitadoEm(p), e ? e.ts : agoraLocal()), entregue: !!e }; }
  function anexos(p) {
    var a = p && p.anexos && typeof p.anexos === 'object' ? p.anexos : {};
    return Object.keys(a).map(function (k) { var x = a[k]; if (x && typeof x === 'object') x.id = x.id || k; return x; }).filter(function (x) { return x && x.nome; })
      .sort(function (x, y) { return String(x.ts || '').localeCompare(String(y.ts || '')); });
  }
  function proximoNum(ano) {
    return lista().reduce(function (m, p) { return String(p.ano) === String(ano) && +p.num > m ? +p.num : m; }, 0) + 1;
  }

  /* ── Sincronização ── */
  function ligarSync() {
    if (typeof window.ZeloSyncObjeto === 'undefined') return;
    sync = window.ZeloSyncObjeto.criar({
      caminho: 'registos_sistemas_locais/secretaria_relatorios/dados',
      chaveLocal: 'secretaria_relatorios',
      maxApagar: 1,
      obter: function () { return JSON.parse(JSON.stringify(st)); },
      grupo: function (k) { return k.split('|').slice(0, 2).join('|'); },
      // Dois computadores a registar ao mesmo tempo podem dar o mesmo nº de
      // entrada: o pedido registado depois passa ao nº livre seguinte (todos
      // os computadores chegam ao mesmo resultado).
      ajustar: function (obj) {
        var ps = Object.keys(obj.pedidos || {}).map(function (k) { return obj.pedidos[k]; }).filter(function (p) { return p && p.id; })
          .sort(function (a, b) { return String(a.criadoEm || '').localeCompare(String(b.criadoEm || '')) || String(a.id).localeCompare(String(b.id)); });
        var usados = {}, maior = {};
        ps.forEach(function (p) { var a = p.ano, n = +p.num || 0; if (!maior[a] || n > maior[a]) maior[a] = n; });
        ps.forEach(function (p) {
          var k = p.ano + '/' + p.num;
          if (!p.num || usados[k]) { maior[p.ano] = (maior[p.ano] || 0) + 1; p.num = maior[p.ano]; k = p.ano + '/' + p.num; }
          usados[k] = true;
        });
        return obj;
      },
      aplicar: function (obj) {
        st.pedidos = (obj && obj.pedidos) || {}; st.cfg = (obj && obj.cfg) || {};
        LS.setItem(LS_KEY, JSON.stringify(st));
        try { redesenhar(); } catch (e) { console.warn(e); }
      }
    });
    sync.iniciar();
  }

  /* ── Navegação ── */
  var vista = 'painel', etapaFiltro = '', fichaId = null, editarId = null;
  var mesPainel = mesAtual();
  var filtro = { per: '', q: '', tipo: '' };
  function mostrar(v, opc) {
    opc = opc || {};
    vista = v;
    if (v === 'registo') etapaFiltro = opc.etapa != null ? opc.etapa : etapaFiltro;
    if (v === 'ficha') fichaId = opc.id || fichaId;
    if (v === 'novo') editarId = opc.editar || null;
    Array.prototype.forEach.call(document.querySelectorAll('.rm-vista'), function (s) { s.classList.toggle('on', s.id === 'rm-v-' + v); });
    Array.prototype.forEach.call(document.querySelectorAll('#rm-side .rm-ni[data-vista]'), function (b) {
      var on = b.dataset.vista === v && (v !== 'registo' || (b.dataset.etapa || '') === etapaFiltro);
      b.classList.toggle('on', on);
    });
    redesenhar();
    try { window.scrollTo(0, 0); } catch (e) {}
  }
  function redesenhar() {
    contadores();
    if (vista === 'painel') painel();
    else if (vista === 'registo') registo();
    else if (vista === 'ficha') ficha();
    else if (vista === 'arquivo') arquivo();
    else if (vista === 'novo' && !$('rm-form')) formulario();
  }
  function contadores() {
    var c = { secretaria: 0, medico: 0, direcao: 0, correcao: 0, contactar: 0, entregue: 0, arquivado: 0 }, l = lista();
    l.forEach(function (p) { var e = ESTADOS[estado(p)]; if (e) c[e.etapa]++; });
    Object.keys(c).forEach(function (k) { var el = $('rm-n-' + k); if (el) el.textContent = c[k] || ''; });
    var t = $('rm-n-todos'); if (t) t.textContent = l.length || '';
    var na = $('rm-n-arquivo'); if (na) na.textContent = l.reduce(function (n, p) { return n + anexos(p).length; }, 0) || '';
  }
  function toast(m, err) {
    var t = $('rm-toast'); if (!t) return;
    t.textContent = m; t.className = 'rm-toast on' + (err ? ' err' : '');
    clearTimeout(t.__t); t.__t = setTimeout(function () { t.className = 'rm-toast'; }, 3200);
  }
  function badge(p) { var e = ESTADOS[estado(p)] || ESTADOS.recebido; var r = e.rot; if (estado(p) === 'enc_medico' && correccoes(p)) r = 'Com o médico (correcção)'; return '<span class="rm-e rm-e' + e.c + '">' + esc(r) + '</span>'; }

  /* ── Indicadores ── */
  function noMes(ts, m) { return !!ts && String(ts).slice(0, 7) === m; }
  function media(a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
  function calcular(m) {
    var l = lista(), fim = m + '-31T23:59';
    var R = { solicitados: [], elaborados: 0, aprovados: 0, entregues: [], correccoesEv: 0, correccoesPed: 0, pendentes: 0,
      tEntrega: [], tMedico: [], tDirecao: [], porDia: {}, porTipo: {}, porServico: {}, porMedico: {}, porEstado: {}, porEtapa: {} };
    l.forEach(function (p) {
      var evs = eventos(p), sol = solicitadoEm(p);
      if (noMes(sol, m)) {
        R.solicitados.push(p);
        var d = +String(sol).slice(8, 10); R.porDia[d] = R.porDia[d] || { e: 0, s: 0 }; R.porDia[d].e++;
        var t = p.tipo === 'Outro' ? 'Outro (especificado)' : (p.tipo || 'Sem tipo'); R.porTipo[t] = (R.porTipo[t] || 0) + 1;
        var s = servicoResp(p) || 'Sem serviço'; R.porServico[s] = (R.porServico[s] || 0) + 1;
        var es = (ESTADOS[estado(p)] || ESTADOS.recebido).rot; R.porEstado[es] = (R.porEstado[es] || 0) + 1;
      }
      var med = medicoResp(p) || 'Sem médico';
      var pm = function () { return (R.porMedico[med] = R.porMedico[med] || { pedidos: 0, elaborados: 0, corr: 0, t: [] }); };
      if (noMes(sol, m)) pm().pedidos++;
      var elab = false, aprov = false, corrMes = false, entMes = null;
      var encM = null, encD = null;
      evs.forEach(function (e) {
        if (e.tipo === 'enc_medico') encM = e.ts;
        if (e.tipo === 'dev_medico') { if (noMes(e.ts, m)) elab = true; if (encM) { var x = dias(encM, e.ts); if (x != null && noMes(e.ts, m)) { R.tMedico.push(x); pm().t.push(x); } } encM = null; }
        if (e.tipo === 'enc_direcao') encD = e.ts;
        if ((e.tipo === 'aprovado' || e.tipo === 'nao_conforme') && encD) { var y = dias(encD, e.ts); if (y != null && noMes(e.ts, m)) R.tDirecao.push(y); encD = null; }
        if (e.tipo === 'aprovado' && noMes(e.ts, m)) aprov = true;
        if (e.tipo === 'nao_conforme' && noMes(e.ts, m)) { R.correccoesEv++; corrMes = true; pm().corr++; }
        if (e.tipo === 'entregue' && noMes(e.ts, m)) entMes = e;
      });
      tempos(p).forEach(function (t) { if (!t.actual && noMes(t.ate, m) && t.d != null) (R.porEtapa[t.tipo] = R.porEtapa[t.tipo] || []).push(t.d); });
      if (elab) { R.elaborados++; pm().elaborados++; }
      if (aprov) R.aprovados++;
      if (corrMes) R.correccoesPed++;
      if (entMes) {
        R.entregues.push(p); var dd = +String(entMes.ts).slice(8, 10); R.porDia[dd] = R.porDia[dd] || { e: 0, s: 0 }; R.porDia[dd].s++;
        var te = dias(sol, entMes.ts); if (te != null) R.tEntrega.push(te);
      }
      // Pendente no fim do mês: pedido feito até ao fim do mês, ainda sem entrega nessa data.
      if (sol && String(sol) <= fim) {
        var ent = ev(p, 'entregue', 'primeiro');
        if (!ent || String(ent.ts) > fim) R.pendentes++;
      }
    });
    Object.keys(R.porMedico).forEach(function (k) { if (!R.porMedico[k].pedidos && !R.porMedico[k].elaborados && !R.porMedico[k].corr) delete R.porMedico[k]; });
    return R;
  }
  function ordenar(o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); }); }
  function mesAnterior(m) { var p = m.split('-'), a = +p[0], n = +p[1] - 1; if (!n) { n = 12; a--; } return a + '-' + pad(n); }
  function mesSeguinte(m) { var p = m.split('-'), a = +p[0], n = +p[1] + 1; if (n > 12) { n = 1; a++; } return a + '-' + pad(n); }

  function painel() {
    var sec = $('rm-v-painel'); if (!sec) return;
    var l = lista(), hoje = hojeStr(), ano = new Date().getFullYear();
    var entHoje = l.filter(function (p) { return String(solicitadoEm(p)).slice(0, 10) === hoje; }).length;
    var saiHoje = l.filter(function (p) { var e = ev(p, 'entregue'); return e && String(e.ts).slice(0, 10) === hoje; }).length;
    var emCurso = l.filter(function (p) { var s = estado(p); return s !== 'entregue' && s !== 'arquivado'; }).length;
    var emCorr = l.filter(function (p) { return estado(p) === 'nao_conforme'; }).length;
    var prontos = l.filter(function (p) { var s = estado(p); return s === 'aprovado' || s === 'contacto'; }).length;
    var m = mesPainel, R = calcular(m), Ra = calcular(mesAnterior(m));
    var nS = R.solicitados.length, dif = nS - Ra.solicitados.length;
    var analisados = R.aprovados + R.correccoesPed;
    var h = '<div class="rm-hero"><small>SECRETARIA GERAL · RELATÓRIOS MÉDICOS</small><h1>Controlo de Relatórios — ciclo completo</h1><div class="rm-rel" id="rm-relogio">' + fmt(agoraLocal()) + '</div>' +
      '<div class="rm-kp"><div><b>' + entHoje + '</b><span>ENTRARAM HOJE</span></div><div><b>' + saiHoje + '</b><span>ENTREGUES HOJE</span></div><div><b>' + emCurso + '</b><span>EM CURSO</span></div>' +
      '<div><b' + (emCorr ? ' style="color:#FCA5A5"' : '') + '>' + emCorr + '</b><span>EM CORRECÇÃO</span></div><div><b' + (prontos ? ' style="color:#86EFAC"' : '') + '>' + prontos + '</b><span>PRONTOS P/ ENTREGA</span></div>' +
      '<div><b>RM-' + ano + '/' + ('00' + proximoNum(ano)).slice(-3) + '</b><span>PRÓXIMO Nº</span></div></div></div>';
    h += '<div class="rm-card"><div class="rm-ch"><b>Indicadores do mês — ' + nomeMes(m) + '</b><div class="rm-mes"><button type="button" id="rm-mes-ant" title="Mês anterior">‹</button><input type="month" id="rm-mes" value="' + m + '"><button type="button" id="rm-mes-seg" title="Mês seguinte">›</button>' +
      '<button type="button" class="rm-btn rm-bs" id="rm-pdf-mes" style="width:auto;height:auto;font-size:13px">' + svg('pdf') + 'Relatório mensal (PDF)</button></div></div>' +
      '<div class="rm-g4">' +
      '<div><small>Total solicitados</small><b>' + nS + '</b><i>' + (dif === 0 ? 'igual ao mês anterior' : (dif > 0 ? '+' : '') + dif + ' vs mês anterior') + '</i></div>' +
      '<div><small>Elaborados (médico)</small><b>' + R.elaborados + '</b><i>devolvidos pelo médico no mês</i></div>' +
      '<div><small>Aprovados (Direcção)</small><b>' + R.aprovados + '</b><i>conformes no mês</i></div>' +
      '<div><small>Pendentes</small><b>' + R.pendentes + '</b><i>sem entrega no fim do mês</i></div>' +
      '<div><small>Entregues</small><b>' + R.entregues.length + '</b><i>ao paciente / representante</i></div>' +
      '<div><small>Devolvidos p/ correcção</small><b' + (R.correccoesPed ? ' style="color:#B91C1C"' : '') + '>' + R.correccoesPed + '</b><i>' + (analisados ? Math.round(100 * R.correccoesPed / analisados) + '% dos analisados' : 'nenhum analisado') + (R.correccoesEv > R.correccoesPed ? ' · ' + R.correccoesEv + ' devoluções' : '') + '</i></div>' +
      '<div><small>Tempo médio solicitação → entrega</small><b>' + fmtDias(media(R.tEntrega)) + '</b><i>' + (R.tEntrega.length ? 'mín. ' + fmtDias(Math.min.apply(null, R.tEntrega)) + ' · máx. ' + fmtDias(Math.max.apply(null, R.tEntrega)) : 'sem entregas no mês') + '</i></div>' +
      '<div><small>Tempo médio com o médico</small><b>' + fmtDias(media(R.tMedico)) + '</b><i>Direcção Clínica: ' + fmtDias(media(R.tDirecao)) + '</i></div>' +
      '</div></div>';
    // gráficos
    var nd = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), lab = [], de = [], ds = [];
    for (var i = 1; i <= nd; i++) { lab.push(String(i)); de.push((R.porDia[i] || {}).e || 0); ds.push((R.porDia[i] || {}).s || 0); }
    var PBI = window.ZeloPBI;
    function grafBarras(o, rot) {
      var p = ordenar(o); if (!p.length) return '<div class="rm-vazio">Sem pedidos em ' + nomeMes(m) + '.</div>';
      if (!PBI) return '<div class="rm-pad">' + p.map(function (x) { return '<div class="rm-bar"><span style="flex:1">' + esc(x[0]) + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>';
      return '<div class="rm-pad">' + PBI.marca({ type: 'bar', data: { labels: p.map(function (x) { return x[0]; }), datasets: [{ label: rot, data: p.map(function (x) { return x[1]; }) }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } }, y: { ticks: { autoSkip: false } } } } }, Math.max(150, 34 * p.length + 50)) + '</div>';
    }
    h += '<div class="rm-g2"><div class="rm-card"><div class="rm-ch"><b>Entradas e saídas por dia</b><span>entradas (solicitações) · saídas (entregas)</span></div>' +
      (nS || R.entregues.length ? (PBI ? '<div class="rm-pad">' + PBI.marca({ type: 'bar', data: { labels: lab, datasets: [{ label: 'Entradas', data: de }, { label: 'Entregas', data: ds }] }, options: { plugins: { legend: { display: true } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } }, 250) + '</div>' : '') : '<div class="rm-vazio">Sem movimento em ' + nomeMes(m) + '.</div>') +
      '</div><div class="rm-card"><div class="rm-ch"><b>Por tipo de pedido</b><span>' + nomeMes(m) + '</span></div>' + grafBarras(R.porTipo, 'Pedidos') + '</div></div>';
    h += '<div class="rm-g2b"><div class="rm-card"><div class="rm-ch"><b>Por serviço de origem</b><span>' + nomeMes(m) + '</span></div>' + grafBarras(R.porServico, 'Pedidos') + '</div>' +
      '<div class="rm-card"><div class="rm-ch"><b>Situação actual dos pedidos do mês</b><span>estado de hoje</span></div>' + grafBarras(R.porEstado, 'Pedidos') + '</div></div>';
    var etp = ORDEM_ETAPAS.filter(function (k) { return R.porEtapa[k] && R.porEtapa[k].length; });
    var emCursoL = l.filter(function (p) { var s2 = estado(p); return s2 !== 'entregue' && s2 !== 'arquivado'; })
      .sort(function (a, b) { return String(solicitadoEm(a)).localeCompare(String(solicitadoEm(b))); });
    h += '<div class="rm-g2b"><div class="rm-card"><div class="rm-ch"><b>Tempo médio por etapa</b><span>etapas concluídas em ' + nomeMes(m) + '</span></div>' +
      (etp.length ? (PBI ? '<div class="rm-pad">' + PBI.marca({ type: 'bar', data: { labels: etp.map(function (k) { return ETAPA_DE[k]; }), datasets: [{ label: 'Horas (média)', data: etp.map(function (k) { return Math.round(media(R.porEtapa[k]) * 240) / 10; }) }] },
        options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return fmtDur(c.raw / 24); } } } }, scales: { x: { beginAtZero: true, title: { display: true, text: 'horas' } }, y: { ticks: { autoSkip: false } } } } }, Math.max(160, 36 * etp.length + 60)) + '</div>' : '') +
        '<div class="rm-tab"><table id="rm-tab-etapas"><thead><tr><th>Etapa</th><th>Tempo médio</th><th>Mais rápido</th><th>Mais demorado</th><th>Medições</th></tr></thead><tbody>' +
        etp.map(function (k) { var a = R.porEtapa[k]; return '<tr style="cursor:default"><td>' + esc(ETAPA_DE[k]) + '</td><td><b>' + fmtDur(media(a)) + '</b></td><td>' + fmtDur(Math.min.apply(null, a)) + '</td><td>' + fmtDur(Math.max.apply(null, a)) + '</td><td>' + a.length + '</td></tr>'; }).join('') +
        '<tr style="cursor:default"><td><b>Solicitação → entrega (total)</b></td><td><b>' + fmtDur(media(R.tEntrega)) + '</b></td><td>' + (R.tEntrega.length ? fmtDur(Math.min.apply(null, R.tEntrega)) : '—') + '</td><td>' + (R.tEntrega.length ? fmtDur(Math.max.apply(null, R.tEntrega)) : '—') + '</td><td>' + R.tEntrega.length + '</td></tr></tbody></table></div>'
        : '<div class="rm-vazio">Nenhuma etapa concluída em ' + nomeMes(m) + '.</div>') + '</div>' +
      '<div class="rm-card"><div class="rm-ch"><b>Em curso — tempo desde a solicitação</b><span>' + emCursoL.length + ' por entregar · mais antigos primeiro</span></div>' +
      (emCursoL.length ? '<div class="rm-tab"><table id="rm-tab-curso"><thead><tr><th>Nº</th><th>Paciente</th><th>Solicitado há</th><th>Etapa actual</th><th>Na etapa há</th></tr></thead><tbody>' +
        emCursoL.map(function (p) { var tt = tempoTotal(p).d, ea = etapaActual(p); return '<tr data-id="' + esc(p.id) + '"><td class="rm-mono">' + esc(numTxt(p)) + '</td><td>' + esc(p.nome) + '</td><td class="rm-mono" style="color:' + corTempo(tt) + ';font-weight:700">' + fmtDur(tt) + '</td><td>' + badge(p) + '</td><td class="rm-mono">' + (ea ? fmtDur(ea.d) : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="rm-vazio">Nenhum pedido por entregar.</div>') + '</div></div>';
    var meds = Object.keys(R.porMedico).sort(function (a, b) { return a.localeCompare(b); });
    h += '<div class="rm-card"><div class="rm-ch"><b>Por médico responsável</b><span>' + nomeMes(m) + '</span></div>' + (meds.length ? '<div class="rm-tab"><table><thead><tr><th>Médico</th><th>Pedidos recebidos</th><th>Elaborados</th><th>Devoluções p/ correcção</th><th>Tempo médio de elaboração</th></tr></thead><tbody>' +
      meds.map(function (k) { var x = R.porMedico[k]; return '<tr style="cursor:default"><td>' + esc(k) + '</td><td>' + x.pedidos + '</td><td>' + x.elaborados + '</td><td>' + x.corr + '</td><td>' + fmtDias(media(x.t)) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="rm-vazio">Sem pedidos em ' + nomeMes(m) + '.</div>') + '</div>';
    sec.innerHTML = h;
    $('rm-mes').onchange = function () { if (this.value) { mesPainel = this.value; painel(); } };
    $('rm-mes-ant').onclick = function () { mesPainel = mesAnterior(mesPainel); painel(); };
    $('rm-mes-seg').onclick = function () { mesPainel = mesSeguinte(mesPainel); painel(); };
    $('rm-pdf-mes').onclick = function () { pdfMensal(mesPainel); };
    Array.prototype.forEach.call(sec.querySelectorAll('#rm-tab-curso tr[data-id]'), function (tr) { tr.onclick = function () { mostrar('ficha', { id: tr.dataset.id }); }; });
  }

  /* ── Registo de controlo ── */
  function linhasRegisto(l) {
    return l.map(function (p) {
      var dir = ev(p, 'enc_direcao'), apr = ev(p, 'aprovado'), con = ev(p, 'contacto'), ent = ev(p, 'entregue');
      return { p: p, c: [numTxt(p), fmt(solicitadoEm(p)), p.nome || '—', p.processo || '—', servicoResp(p) || '—', tipoTxt(p), medicoResp(p) || '—',
        dir ? fmt(dir.ts) : '—', apr ? fmt(apr.ts) : '—', (ESTADOS[estado(p)] || ESTADOS.recebido).rot, con ? fmt(con.ts) : '—', ent ? fmt(ent.ts) : '—', assinaturaTxt(p),
        fmtDur(tempoTotal(p).d) + (tempoTotal(p).entregue ? ' (até à entrega)' : ''), (function () { var ea = etapaActual(p); return ea && estado(p) !== 'entregue' ? fmtDur(ea.d) : '—'; })(), String(anexos(p).length)] };
    });
  }
  var COLS = ['Nº de entrada', 'Data da solicitação', 'Nome', 'Nº do processo clínico', 'Serviço de origem', 'Tipo de relatório', 'Médico responsável', 'Encaminhamento à Dir. Clínica', 'Data de aprovação', 'Estado', 'Contacto telefónico', 'Data de entrega', 'Assinatura de confirmação', 'Tempo desde a solicitação', 'Na etapa actual há', 'Anexos'];
  function filtrados() {
    var q = norm(filtro.q);
    return lista().filter(function (p) {
      if (etapaFiltro && (ESTADOS[estado(p)] || {}).etapa !== etapaFiltro) return false;
      if (filtro.per && String(solicitadoEm(p)).slice(0, 7) !== filtro.per) return false;
      if (filtro.tipo && p.tipo !== filtro.tipo) return false;
      if (q) {
        var alvo = norm([numTxt(p), p.nome, p.processo, p.bi, p.telefones, medicoResp(p), p.servico, p.especialidade].join(' '));
        if (alvo.indexOf(q) < 0 && alvo.replace(/\s/g, '').indexOf(q.replace(/\s/g, '')) < 0) return false;
      }
      return true;
    }).sort(function (a, b) { return String(solicitadoEm(b)).localeCompare(String(solicitadoEm(a))) || (b.num || 0) - (a.num || 0); });
  }
  function registo() {
    var sec = $('rm-v-registo'); if (!sec) return;
    var foco = document.activeElement && document.activeElement.id, pos = foco === 'rm-q' ? document.activeElement.selectionStart : null;
    var l = filtrados(), tit = etapaFiltro ? ETAPAS[etapaFiltro] : 'Registo de controlo — todas as solicitações';
    var h = '<div class="rm-card" style="margin-top:0"><div class="rm-ch"><b>' + esc(tit) + '</b><span>' + l.length + ' pedido' + (l.length === 1 ? '' : 's') + ' · nenhum registo é apagado · clique numa linha para abrir a ficha</span></div>' +
      '<div class="rm-filtros"><input id="rm-q" type="search" placeholder="Pesquisar nome, nº, processo, BI, telefone, médico" value="' + esc(filtro.q) + '" style="flex:1;min-width:220px">' +
      '<select id="rm-ftipo"><option value="">Todos os tipos</option>' + TIPOS.map(function (t) { return '<option' + (filtro.tipo === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
      '<label style="font-size:12px;color:var(--rm-tx3);display:flex;align-items:center;gap:6px">Mês da solicitação <input id="rm-fper" type="month" value="' + esc(filtro.per) + '"></label>' +
      (filtro.per ? '<button type="button" class="rm-btn rm-bs" id="rm-fper-x">Todos os meses</button>' : '') +
      '<button type="button" class="rm-btn rm-bs" id="rm-pdf-reg">' + svg('pdf') + 'Registo (PDF)</button></div>';
    if (!l.length) h += '<div class="rm-vazio">' + (lista().length ? 'Nenhum pedido com estes filtros.' : 'Ainda não há solicitações registadas. Use «Nova solicitação».') + '</div>';
    else {
      h += '<div class="rm-tab"><table><thead><tr>' + COLS.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>';
      linhasRegisto(l).forEach(function (r) {
        h += '<tr data-id="' + esc(r.p.id) + '">' + r.c.map(function (v, i) {
          if (i === 9) return '<td>' + badge(r.p) + '</td>';
          var mono = i === 0 || i === 1 || i === 3 || i === 7 || i === 8 || i === 10 || i === 11 || i === 13 || i === 14;
          var cor = i === 13 && !tempoTotal(r.p).entregue ? corTempo(tempoTotal(r.p).d) : '';
          return '<td' + (mono ? ' class="rm-mono"' : '') + (cor ? ' style="color:' + cor + ';font-weight:700"' : '') + '>' + esc(v) + '</td>';
        }).join('') + '</tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div>';
    sec.innerHTML = h;
    var q = $('rm-q');
    q.oninput = function () { filtro.q = this.value; registo(); };
    if (foco === 'rm-q') { q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) {} }
    $('rm-ftipo').onchange = function () { filtro.tipo = this.value; registo(); };
    $('rm-fper').onchange = function () { filtro.per = this.value; registo(); };
    if ($('rm-fper-x')) $('rm-fper-x').onclick = function () { filtro.per = ''; registo(); };
    $('rm-pdf-reg').onclick = function () { pdfRegisto(); };
    Array.prototype.forEach.call(sec.querySelectorAll('tbody tr[data-id]'), function (tr) { tr.onclick = function () { mostrar('ficha', { id: tr.dataset.id }); }; });
  }

  /* ── Formulário (nova solicitação / editar) ── */
  function opcoes(base, extra) {
    var s = {}; base.concat(extra || []).forEach(function (x) { x = String(x || '').trim(); if (x) s[x] = true; });
    return Object.keys(s).sort(function (a, b) { return a.localeCompare(b); }).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
  }
  function formulario() {
    var sec = $('rm-v-novo'); if (!sec) return;
    var p = editarId ? st.pedidos[editarId] : null, ano = new Date().getFullYear();
    var r = p || null;
    if (!r) { try { r = JSON.parse(LS.getItem(LS_RASC) || 'null'); } catch (e) { r = null; } }
    r = r || {};
    var tels = String(r.telefones || '').split(';').map(function (x) { return x.trim(); }).filter(Boolean); if (!tels.length) tels = [''];
    var conf = String(r.conferidos || '').split(';').map(function (x) { return x.trim(); }).filter(Boolean);
    var l = lista();
    var h = '<form class="rm-card" id="rm-form" style="margin-top:0" autocomplete="off" novalidate>' +
      '<div class="rm-ch"><b>' + (p ? 'Editar dados da solicitação ' + esc(numTxt(p)) : '1. Paciente solicita — Recepção, conferência e registo') + '</b><span class="rm-mono">' +
      (p ? 'registada em ' + fmt(solicitadoEm(p)) : 'Nº de entrada: RM-' + ano + '/' + ('00' + proximoNum(ano)).slice(-3) + ' · entrada ' + fmt(agoraLocal()) + ' (automático)') + '</span></div>' +
      '<div class="rm-sect">Dados do paciente</div><div class="rm-fg">' +
      '<div class="rm-f rm-s2"><label>Nome do paciente <em>*</em></label><input id="rm-f-nome" data-req="1" value="' + esc(r.nome) + '"></div>' +
      '<div class="rm-f"><label>Idade <em>*</em></label><div style="display:flex;gap:6px"><input id="rm-f-idade" data-req="1" type="number" min="0" max="130" value="' + esc(r.idade) + '"><select id="rm-f-idadeU" style="width:96px">' + ['anos', 'meses', 'dias'].map(function (u) { return '<option' + ((r.idadeU || 'anos') === u ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="rm-f"><label>Género <em>*</em></label><div class="rm-chips" id="rm-f-genero" data-val="' + esc(r.genero || '') + '"><button type="button" class="rm-chip' + (r.genero === 'M' ? ' on' : '') + '" data-v="M">Masculino</button><button type="button" class="rm-chip' + (r.genero === 'F' ? ' on' : '') + '" data-v="F">Feminino</button></div></div>' +
      '<div class="rm-f"><label>Nº do BI</label><input id="rm-f-bi" value="' + esc(r.bi) + '"></div>' +
      '<div class="rm-f"><label>Nº do processo clínico</label><input id="rm-f-processo" value="' + esc(r.processo) + '"></div>' +
      '<div class="rm-f rm-s2"><label>Nome dos pais</label><input id="rm-f-pais" placeholder="Pai e mãe" value="' + esc(r.pais) + '"></div>' +
      '<div class="rm-f rm-s2"><label>Morada</label><input id="rm-f-morada" value="' + esc(r.morada) + '"></div>' +
      '<div class="rm-f"><label>Igreja</label><input id="rm-f-igreja" value="' + esc(r.igreja) + '"></div>' +
      '<div class="rm-f"><label>Números de telefone <em>*</em></label><div id="rm-f-tels">' + tels.map(telHTML).join('') + '</div><button type="button" class="rm-add" id="rm-f-tel-add">+ Acrescentar outro número</button></div>' +
      '</div><div class="rm-sect">Relatório pedido</div><div class="rm-fg">' +
      '<div class="rm-f"><label>Especialidade <em>*</em></label><input id="rm-f-especialidade" data-req="1" list="rm-l-esp" value="' + esc(r.especialidade) + '"></div>' +
      '<div class="rm-f"><label>Serviço <em>*</em></label><input id="rm-f-servico" data-req="1" list="rm-l-serv" value="' + esc(r.servico) + '"></div>' +
      '<div class="rm-f rm-s2"><label>Doutor (médico responsável) <em>*</em></label><input id="rm-f-medico" data-req="1" list="rm-l-med" value="' + esc(r.medico) + '"></div>' +
      '<div class="rm-f rm-s4"><label>Tipo de pedido <em>*</em></label><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><div class="rm-chips" id="rm-f-tipo" data-val="' + esc(r.tipo || '') + '">' +
      TIPOS.map(function (t) { return '<button type="button" class="rm-chip' + (r.tipo === t ? ' on' : '') + '" data-v="' + t + '">' + (t === 'Outro' ? 'Outro tipo' : t) + '</button>'; }).join('') + '</div>' +
      '<input id="rm-f-tipoOutro" placeholder="Especificar o outro tipo" value="' + esc(r.tipoOutro) + '" style="max-width:340px;' + (r.tipo === 'Outro' ? '' : 'display:none') + '"></div></div>' +
      '<div class="rm-f rm-s4"><label>Documentos conferidos na recepção</label><div class="rm-chips" id="rm-f-conf">' + CONFERIDOS.map(function (c) { return '<button type="button" class="rm-chip' + (conf.indexOf(c) >= 0 ? ' on' : '') + '" data-v="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div></div>' +
      '<div class="rm-f rm-s4"><label>Observações</label><textarea id="rm-f-obs" placeholder="Opcional">' + esc(r.obs) + '</textarea></div>' +
      (p ? '' : '</div><div class="rm-sect">Documentos anexos (arquivo digital)</div><div class="rm-fg"><div class="rm-f rm-s4">' + blocoAnexar('form') + '</div>') +
      '</div><div class="rm-acoes"><small>Fica guardado neste computador e sincronizado com o servidor. Nada é apagado.</small><span class="rm-msg" id="rm-f-msg"></span><div style="display:flex;gap:8px">' +
      '<button type="button" class="rm-btn rm-bs" id="rm-f-cancelar">' + (p ? 'Cancelar' : 'Limpar') + '</button><button type="submit" class="rm-btn rm-bp" id="rm-f-gravar">' + (p ? 'Guardar alterações' : 'Registar solicitação') + '</button></div></div>' +
      '<datalist id="rm-l-esp">' + opcoes(ESPECIALIDADES, l.map(function (x) { return x.especialidade; })) + '</datalist>' +
      '<datalist id="rm-l-serv">' + opcoes(SERVICOS, l.map(function (x) { return x.servico; })) + '</datalist>' +
      '<datalist id="rm-l-med">' + opcoes([], l.map(function (x) { return medicoResp(x); }).concat(l.map(function (x) { return x.medico; }))) + '</datalist>' +
      '</form>';
    sec.innerHTML = h;
    var f = $('rm-form');
    function chipsUnico(id, depois) {
      var g = $(id);
      g.onclick = function (e) { var b = e.target.closest('.rm-chip'); if (!b) return; g.dataset.val = b.dataset.v; Array.prototype.forEach.call(g.children, function (c) { c.classList.toggle('on', c === b); }); g.classList.remove('erro'); if (depois) depois(b.dataset.v); rascunho(); };
    }
    chipsUnico('rm-f-genero');
    chipsUnico('rm-f-tipo', function (v) { $('rm-f-tipoOutro').style.display = v === 'Outro' ? '' : 'none'; if (v === 'Outro') $('rm-f-tipoOutro').focus(); });
    $('rm-f-conf').onclick = function (e) { var b = e.target.closest('.rm-chip'); if (b) { b.classList.toggle('on'); rascunho(); } };
    $('rm-f-tel-add').onclick = function () { var d = document.createElement('div'); d.innerHTML = telHTML(''); var n = d.firstChild; $('rm-f-tels').appendChild(n); n.querySelector('input').focus(); };
    $('rm-f-tels').onclick = function (e) { var b = e.target.closest('button[data-tira]'); if (!b) return; var linhas = $('rm-f-tels').children; if (linhas.length > 1) b.parentNode.parentNode.removeChild(b.parentNode); else b.parentNode.querySelector('input').value = ''; rascunho(); };
    f.oninput = function (e) { if (e.target && e.target.classList) e.target.classList.remove('erro'); rascunho(); };
    $('rm-f-cancelar').onclick = function () {
      if (p) { mostrar('ficha', { id: p.id }); return; }
      if (!confirm('Limpar o formulário? (Nenhuma solicitação registada é apagada.)')) return;
      try { LS.removeItem(LS_RASC); } catch (e) {}
      pend.form = [];
      formulario();
    };
    f.onsubmit = function (e) { e.preventDefault(); gravarForm(p); };
    if (!p) ligarAnexar('form', null);
  }
  function telHTML(v) { return '<div class="rm-tel"><input class="rm-in" type="tel" inputmode="tel" placeholder="9XX XXX XXX" value="' + esc(v) + '"><button type="button" data-tira="1" title="Retirar este número">×</button></div>'; }
  function lerForm() {
    function v(id) { var el = $(id); return el ? String(el.value || '').trim() : ''; }
    var tels = Array.prototype.map.call(document.querySelectorAll('#rm-f-tels input'), function (i) { return i.value.trim(); }).filter(Boolean);
    var conf = Array.prototype.filter.call(document.querySelectorAll('#rm-f-conf .rm-chip'), function (c) { return c.classList.contains('on'); }).map(function (c) { return c.dataset.v; });
    var tipo = ($('rm-f-tipo') || {}).dataset ? $('rm-f-tipo').dataset.val : '';
    return { nome: v('rm-f-nome').replace(/\s+/g, ' '), idade: v('rm-f-idade'), idadeU: v('rm-f-idadeU') || 'anos', genero: $('rm-f-genero') ? $('rm-f-genero').dataset.val : '',
      bi: v('rm-f-bi'), processo: v('rm-f-processo'), pais: v('rm-f-pais'), morada: v('rm-f-morada'), igreja: v('rm-f-igreja'), telefones: tels.join('; '),
      especialidade: v('rm-f-especialidade'), servico: v('rm-f-servico'), medico: v('rm-f-medico'), tipo: tipo, tipoOutro: tipo === 'Outro' ? v('rm-f-tipoOutro') : '',
      conferidos: conf.join('; '), obs: v('rm-f-obs') };
  }
  function rascunho() { if (editarId) return; try { LS.setItem(LS_RASC, JSON.stringify(lerForm())); } catch (e) {} }
  function gravarForm(p) {
    var r = lerForm(), falta = [];
    function marca(id, nome) { var el = $(id); if (el) el.classList.add('erro'); falta.push(nome); }
    if (!r.nome) marca('rm-f-nome', 'nome');
    if (r.idade === '' || +r.idade < 0 || +r.idade > 130) marca('rm-f-idade', 'idade');
    if (!r.genero) marca('rm-f-genero', 'género');
    if (!r.telefones) { var t = document.querySelector('#rm-f-tels input'); if (t) t.classList.add('erro'); falta.push('telefone'); }
    if (!r.especialidade) marca('rm-f-especialidade', 'especialidade');
    if (!r.servico) marca('rm-f-servico', 'serviço');
    if (!r.medico) marca('rm-f-medico', 'médico');
    if (!r.tipo) marca('rm-f-tipo', 'tipo de pedido');
    if (r.tipo === 'Outro' && !r.tipoOutro) marca('rm-f-tipoOutro', 'especificação do tipo');
    if (falta.length) { $('rm-f-msg').textContent = 'Falta: ' + falta.join(', ') + '.'; toast('Preencha os campos obrigatórios', true); return; }
    $('rm-f-msg').textContent = '';
    if (p) {
      Object.keys(r).forEach(function (k) { p[k] = r[k]; });
      p.alteradoEm = new Date().toISOString(); p.alteradoPor = quem();
      gravar(); toast('Dados actualizados'); mostrar('ficha', { id: p.id }); return;
    }
    var ano = new Date().getFullYear(), id = novoId('p'), ts = agoraLocal(), eid = novoId('e');
    var novo = { id: id, ano: ano, num: proximoNum(ano), criadoEm: ts, criadoPor: quem(), eventos: {} };
    Object.keys(r).forEach(function (k) { novo[k] = r[k]; });
    novo.eventos[eid] = { tipo: 'recebido', ts: ts, reg: new Date().toISOString(), por: quem(), nota: r.conferidos ? 'Conferido: ' + r.conferidos : '' };
    st.pedidos[id] = novo;
    guardarPendentes(novo, 'form');
    gravar();
    try { LS.removeItem(LS_RASC); } catch (e) {}
    toast('Solicitação ' + numTxt(novo) + ' registada');
    mostrar('ficha', { id: id });
  }

  /* ── Ficha do pedido ── */
  function textoEvento(e) {
    var d = PASSOS[e.tipo] || { rot: e.tipo, desc: '' }, t = d.rot, s = [];
    if (e.tipo === 'enc_medico') { t = (e.correccao ? 'Devolvido ao médico para correcção' : 'Encaminhado ao serviço clínico') + (e.servico ? ' — ' + e.servico : ''); s.push('Entregue a ' + (e.medico || '—') + ' · data de entrada no serviço'); }
    else if (e.tipo === 'contacto') { t = 'Contacto telefónico' + (e.resultado ? ' — ' + e.resultado : ''); if (e.telefone) s.push('Número: ' + e.telefone); }
    else if (e.tipo === 'entregue') {
      t = 'Relatório entregue ' + (e.a === 'Representante autorizado' ? 'ao representante autorizado' : 'ao próprio paciente');
      if (e.a === 'Representante autorizado') s.push((e.repNome || '—') + (e.repRelacao ? ' (' + e.repRelacao + ')' : '') + (e.repBI ? ' · BI ' + e.repBI : ''));
      s.push((e.identidade ? 'Identidade confirmada' : 'Identidade NÃO confirmada') + ' · ' + (e.assinado ? 'comprovativo assinado' : 'comprovativo NÃO assinado'));
    }
    else if (e.tipo === 'aprovado' && e.assinante) s.push('Assinado por ' + e.assinante);
    else if (e.tipo === 'arquivado' && e.local) s.push('Arquivo: ' + e.local);
    else if (d.desc) s.push(d.desc);
    if (e.tipo === 'nao_conforme' && e.motivo) s.unshift('«' + e.motivo + '»');
    if (e.nota) s.push(e.nota);
    return { t: t, s: s.join(' · ') };
  }
  function ficha() {
    var sec = $('rm-v-ficha'), p = st.pedidos[fichaId];
    if (!sec) return;
    if (!p) { sec.innerHTML = '<div class="rm-card" style="margin-top:0"><div class="rm-vazio">Pedido não encontrado neste computador (ainda a sincronizar?).</div></div>'; return; }
    var s = estado(p), pos = FLUXO_POS[s] || [1, 2];
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">' +
      '<button type="button" class="rm-btn rm-bs" id="rm-fi-voltar">' + svg('voltar') + 'Registo de controlo</button>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="rm-btn rm-bs" id="rm-fi-editar">' + svg('edit') + 'Editar dados</button><button type="button" class="rm-btn rm-bs" id="rm-fi-pdf">' + svg('pdf') + 'Ficha e comprovativo (PDF)</button></div></div>';
    h += '<div class="rm-card" style="margin-top:0"><div class="rm-ch"><b>' + esc(numTxt(p)) + ' — ' + esc(p.nome) + '</b>' + badge(p) + '</div><div class="rm-flow">';
    FLUXO.forEach(function (n, i) {
      var k = i + 1, cls = k <= pos[0] ? '' : 'nx';
      if (k === pos[1]) cls = 'cur' + (s === 'nao_conforme' ? ' w' : '');
      if (i) h += '<div class="rm-ln' + (k <= pos[0] ? '' : ' g') + '"></div>';
      h += '<div class="rm-fs ' + cls + '"><i>' + k + '</i>' + esc(n) + '</div>';
    });
    h += '</div></div>';
    var idadeTxt = p.idade !== '' && p.idade != null ? p.idade + ' ' + (p.idadeU || 'anos') : '—';
    h += '<div class="rm-g2" style="grid-template-columns:1fr 1.25fr"><div class="rm-card"><div class="rm-ch"><b>Dados da solicitação</b><span>registado por ' + esc(p.criadoPor || '—') + '</span></div><div class="rm-kv">' +
      kv('Paciente', p.nome + ' · ' + idadeTxt + ' · ' + (p.genero === 'M' ? 'Masculino' : p.genero === 'F' ? 'Feminino' : '—')) +
      kv('Nº processo / BI', (p.processo || '—') + ' · ' + (p.bi || '—')) + kv('Telefones', p.telefones) + kv('Morada', p.morada) + kv('Igreja', p.igreja) + kv('Nome dos pais', p.pais) +
      kv('Especialidade / Serviço', (p.especialidade || '—') + ' · ' + (p.servico || '—')) + kv('Médico responsável', medicoResp(p)) + kv('Tipo de pedido', tipoTxt(p)) +
      kv('Documentos conferidos', p.conferidos) + kv('Observações', p.obs) +
      kv('Data da solicitação', fmt(solicitadoEm(p))) + (s === 'entregue' || s === 'arquivado' ? kv('Tempo até à entrega', fmtDias(dias(solicitadoEm(p), (ev(p, 'entregue') || {}).ts))) : '<span>Solicitado há</span><b class="rm-mono" style="color:' + corTempo(tempoTotal(p).d) + '">' + esc(decorrido(solicitadoEm(p))) + '</b>') +
      (correccoes(p) ? kv('Devoluções p/ correcção', String(correccoes(p))) : '') +
      (p.alteradoEm ? kv('Dados alterados', fmt(p.alteradoEm.slice(0, 16)) + ' · ' + (p.alteradoPor || '—')) : '') +
      '</div>' + proximoPasso(p) + '</div>';
    h += '<div class="rm-card"><div class="rm-ch"><b>Ciclo completo — cada passo com data e hora</b><span>o histórico nunca é apagado</span></div><div class="rm-tl">';
    var todos = eventos(p, true), ativos = eventos(p), ult = ativos[ativos.length - 1];
    var durDe = {}; tempos(p).forEach(function (t, i) { var prox = ativos[i + 1]; if (prox) durDe[prox.id] = t.d; });
    todos.forEach(function (e) {
      var tx = textoEvento(e), cor = e.tipo === 'nao_conforme' ? 'w' : (e.tipo === 'aprovado' || e.tipo === 'entregue') ? 'g' : '', ic = e.tipo === 'nao_conforme' ? 'volta' : e.tipo === 'contacto' ? 'tel' : 'ok';
      if (e.anulado) { cor = 'x'; ic = 'x'; }
      h += '<div class="rm-st' + (e.anulado ? ' anul' : '') + '"><div class="rm-dot ' + cor + '">' + svg(ic) + '</div><div><span class="rm-t"' + (e.tipo === 'nao_conforme' && !e.anulado ? ' style="color:#B91C1C"' : '') + '>' + fmt(e.ts) + (durDe[e.id] != null && !e.anulado ? ' · +' + fmtDur(durDe[e.id]) + ' desde o passo anterior' : '') + '</span>' +
        '<h4' + (e.tipo === 'nao_conforme' && !e.anulado ? ' style="color:#B91C1C"' : '') + '>' + esc(tx.t) + '</h4><p>' + esc(tx.s) + (tx.s ? ' · ' : '') + 'registado por ' + esc(e.por || '—') + '</p>' +
        (e.anulado ? '<p style="text-decoration:none;opacity:1;color:#B91C1C">Anulado por ' + esc(e.anuladoPor || '—') + ' em ' + fmt(String(e.anuladoEm || '').slice(0, 16)) + (e.anuladoMotivo ? ' — ' + esc(e.anuladoMotivo) : '') + '</p>' : '') +
        (!e.anulado && e === ult && e.tipo !== 'recebido' ? '<button type="button" class="rm-lk" data-anular="' + esc(e.id) + '">Registado por engano? Anular este passo</button>' : '') +
        '</div></div>';
    });
    (SEGUINTE[s] || []).slice(0, 1).forEach(function (t) {
      h += '<div class="rm-st fut"><div class="rm-dot p"></div><div><h4>A seguir: ' + esc(rotAcao(t, p)) + '</h4><p>' + (s === 'enc_direcao' ? 'Direcção Clínica: CONFORME → aprovado; NÃO conforme → devolução ao médico para correcção e nova submissão' : '') + '</p></div></div>';
    });
    h += '</div></div></div>';
    // Tempo de cada etapa
    var tp = tempos(p), soma = {};
    tp.forEach(function (t) { soma[t.tipo] = (soma[t.tipo] || 0) + (t.d || 0); });
    var tt = tempoTotal(p);
    h += '<div class="rm-g2b"><div class="rm-card"><div class="rm-ch"><b>Tempo de cada etapa</b><span>' + (tt.entregue ? 'entregue ' + fmtDur(tt.d) + ' depois da solicitação' : 'solicitado há ' + fmtDur(tt.d)) + '</span></div>' +
      '<div class="rm-tab"><table id="rm-tab-tempos"><thead><tr><th>Etapa</th><th>Início</th><th>Fim</th><th>Duração</th></tr></thead><tbody>' +
      tp.map(function (t) { return '<tr style="cursor:default"><td>' + esc(t.etapa) + (t.actual ? ' <span class="rm-e rm-e1">em curso</span>' : '') + '</td><td class="rm-mono">' + fmt(t.de, true) + '</td><td class="rm-mono">' + (t.actual ? 'agora' : fmt(t.ate, true)) + '</td><td class="rm-mono" style="font-weight:700' + (t.actual ? ';color:' + corTempo(t.d) : '') + '">' + fmtDur(t.d) + '</td></tr>'; }).join('') +
      '</tbody></table></div><div class="rm-pad" style="font-size:12.5px;color:var(--rm-tx2)">' +
      ORDEM_ETAPAS.filter(function (k) { return soma[k] != null; }).map(function (k) { return '<div class="rm-bar"><span style="flex:1">' + esc(ETAPA_DE[k]) + '</span><b class="rm-mono">' + fmtDur(soma[k]) + '</b></div>'; }).join('') +
      '<div class="rm-bar" style="border-top:1px solid var(--rm-ln2);padding-top:7px"><span style="flex:1"><b>' + (tt.entregue ? 'Total: solicitação → entrega' : 'Total desde a solicitação') + '</b></span><b class="rm-mono">' + fmtDur(tt.d) + '</b></div></div></div>' +
      '<div class="rm-card"><div class="rm-ch"><b>Documentos anexos (' + anexos(p).length + ')</b><span>arquivo digital</span></div><div class="rm-pad">' + listaAnexosHTML(anexos(p), p, false) +
      '<div style="margin-top:12px">' + blocoAnexar('ficha') + '</div></div></div></div>';
    sec.innerHTML = h;
    ligarAnexar('ficha', p);
    ligarListaAnexos(sec);
    $('rm-fi-voltar').onclick = function () { mostrar('registo'); };
    $('rm-fi-editar').onclick = function () { mostrar('novo', { editar: p.id }); formulario(); };
    $('rm-fi-pdf').onclick = function () { pdfFicha(p); };
    Array.prototype.forEach.call(sec.querySelectorAll('[data-anular]'), function (b) { b.onclick = function () { anular(p, b.dataset.anular); }; });
    ligarProximo(p);
  }
  function kv(r, v) { return '<span>' + esc(r) + '</span><b>' + esc(v == null || v === '' ? '—' : v) + '</b>'; }
  function rotAcao(t, p) {
    return { enc_medico: estado(p) === 'nao_conforme' ? 'Entregar ao médico para correcção' : 'Encaminhar ao serviço clínico / entregar ao médico', dev_medico: 'Médico devolveu o relatório à Secretaria',
      enc_direcao: (correccoes(p) ? 'Nova submissão' : 'Encaminhar') + ' à Direcção Clínica', aprovado: 'CONFORME — aprovado pela Direcção Clínica', nao_conforme: 'NÃO conforme — devolvido para correcção',
      contacto: 'Registar contacto telefónico', entregue: 'Registar entrega ao paciente', arquivado: 'Arquivar e encerrar' }[t] || t;
  }
  function proximoPasso(p) {
    var s = estado(p), acs = SEGUINTE[s] || [];
    if (!acs.length) return '<div class="rm-prox"><div class="q">Processo encerrado e arquivado.</div></div>';
    var h = '<div class="rm-prox" id="rm-prox"><div class="q">Próximo passo</div>';
    if (acs.length > 1) h += '<div class="rm-chips" id="rm-ac" style="margin-bottom:12px">' + acs.map(function (a, i) { return '<button type="button" class="rm-chip' + (i ? '' : ' on') + '" data-v="' + a + '">' + esc(rotAcao(a, p)) + '</button>'; }).join('') + '</div>';
    h += '<div id="rm-ac-campos"></div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="rm-btn rm-bp" id="rm-ac-ok"></button><span class="rm-msg" id="rm-ac-msg"></span></div></div>';
    return h;
  }
  function ligarProximo(p) {
    var box = $('rm-prox'); if (!box) return;
    var acs = SEGUINTE[estado(p)] || [], atual = acs[0];
    function campos() {
      var a = atual, h = '<div class="rm-fg" style="grid-template-columns:1fr 1fr">';
      h += '<div class="rm-f"><label>Data e hora <em>*</em></label><input type="datetime-local" id="rm-ac-ts" value="' + agoraLocal() + '" max="' + agoraLocal() + '"></div>';
      if (a === 'enc_medico') {
        var ant = ev(p, 'enc_medico');
        h += '<div class="rm-f"><label>Serviço <em>*</em></label><input id="rm-ac-servico" list="rm-l-serv2" value="' + esc((ant && ant.servico) || p.servico) + '"></div>' +
          '<div class="rm-f rm-s2"><label>Médico que recebe <em>*</em></label><input id="rm-ac-medico" list="rm-l-med2" value="' + esc(medicoResp(p)) + '"></div>' +
          '<datalist id="rm-l-serv2">' + opcoes(SERVICOS, lista().map(function (x) { return x.servico; })) + '</datalist><datalist id="rm-l-med2">' + opcoes([], lista().map(function (x) { return medicoResp(x); })) + '</datalist>';
      } else if (a === 'nao_conforme') {
        h += '<div class="rm-f rm-s2"><label>Motivo da devolução (Direcção Clínica) <em>*</em></label><input id="rm-ac-motivo" placeholder="O que deve ser corrigido"></div>';
      } else if (a === 'aprovado') {
        h += '<div class="rm-f"><label>Revisto e assinado por</label><input id="rm-ac-assinante" placeholder="Director(a) Clínico(a)"></div>';
      } else if (a === 'contacto') {
        var tels = String(p.telefones || '').split(';').map(function (x) { return x.trim(); }).filter(Boolean);
        h += '<div class="rm-f"><label>Número usado</label><select id="rm-ac-tel">' + tels.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '<option value="">Outro</option></select></div>' +
          '<div class="rm-f rm-s2"><label>Resultado <em>*</em></label><div class="rm-chips" id="rm-ac-res" data-val="Atendeu — informado">' +
          ['Atendeu — informado', 'Não atendeu', 'Mensagem deixada', 'Número errado / desligado'].map(function (x, i) { return '<button type="button" class="rm-chip' + (i ? '' : ' on') + '" data-v="' + x + '">' + x + '</button>'; }).join('') + '</div></div>';
      } else if (a === 'entregue') {
        h += '<div class="rm-f rm-s2"><label>Entregue a <em>*</em></label><div class="rm-chips" id="rm-ac-a" data-val="Próprio paciente"><button type="button" class="rm-chip on" data-v="Próprio paciente">Próprio paciente</button><button type="button" class="rm-chip" data-v="Representante autorizado">Representante autorizado</button></div></div>' +
          '<div class="rm-f rep" style="display:none"><label>Nome do representante <em>*</em></label><input id="rm-ac-repNome"></div>' +
          '<div class="rm-f rep" style="display:none"><label>Relação com o paciente</label><input id="rm-ac-repRelacao" placeholder="Ex.: mãe, cônjuge"></div>' +
          '<div class="rm-f rep" style="display:none"><label>Nº do BI do representante <em>*</em></label><input id="rm-ac-repBI"></div>' +
          '<div class="rm-f rep" style="display:none"><label>Documento de autorização</label><input id="rm-ac-repDoc" placeholder="Ex.: procuração, declaração"></div>' +
          '<div class="rm-f rm-s2"><label style="display:flex;gap:8px;align-items:center;font-size:13px"><input type="checkbox" id="rm-ac-ident" style="width:18px;min-height:18px"> Identidade confirmada (documento apresentado) <em>*</em></label>' +
          '<label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-top:6px"><input type="checkbox" id="rm-ac-assin" style="width:18px;min-height:18px"> Comprovativo de entrega assinado <em>*</em></label></div>';
      } else if (a === 'arquivado') {
        h += '<div class="rm-f"><label>Local / nº de arquivo</label><input id="rm-ac-local"></div>';
      }
      h += '<div class="rm-f rm-s2"><label>Observação</label><input id="rm-ac-nota" placeholder="Opcional"></div></div>';
      $('rm-ac-campos').innerHTML = h;
      $('rm-ac-ok').textContent = 'Registar: ' + rotAcao(a, p);
      $('rm-ac-ok').className = 'rm-btn ' + (a === 'nao_conforme' ? 'rm-bw' : a === 'aprovado' || a === 'entregue' ? 'rm-bg' : 'rm-bp');
      $('rm-ac-msg').textContent = '';
      ['rm-ac-res', 'rm-ac-a'].forEach(function (id) {
        var g = $(id); if (!g) return;
        g.onclick = function (e) { var b = e.target.closest('.rm-chip'); if (!b) return; g.dataset.val = b.dataset.v; Array.prototype.forEach.call(g.children, function (c) { c.classList.toggle('on', c === b); });
          if (id === 'rm-ac-a') Array.prototype.forEach.call(box.querySelectorAll('.rep'), function (r) { r.style.display = b.dataset.v === 'Representante autorizado' ? '' : 'none'; }); };
      });
    }
    var ac = $('rm-ac');
    if (ac) ac.onclick = function (e) { var b = e.target.closest('.rm-chip'); if (!b) return; atual = b.dataset.v; Array.prototype.forEach.call(ac.children, function (c) { c.classList.toggle('on', c === b); }); campos(); };
    campos();
    $('rm-ac-ok').onclick = function () { registarPasso(p, atual); };
  }
  function registarPasso(p, tipo) {
    function v(id) { var el = $(id); return el ? String(el.value || '').trim() : ''; }
    var msg = $('rm-ac-msg'), ts = v('rm-ac-ts'), u = ultimo(p);
    if (!ts) { msg.textContent = 'Indique a data e a hora.'; return; }
    if (ts > agoraLocal()) { msg.textContent = 'A data e hora não pode ser no futuro.'; return; }
    if (u && ts < String(u.ts)) { msg.textContent = 'A data e hora não pode ser anterior ao passo anterior (' + fmt(u.ts) + ').'; return; }
    var e = { tipo: tipo, ts: ts, reg: new Date().toISOString(), por: quem() };
    var nota = v('rm-ac-nota'); if (nota) e.nota = nota;
    if (tipo === 'enc_medico') {
      e.servico = v('rm-ac-servico'); e.medico = v('rm-ac-medico');
      if (!e.servico || !e.medico) { msg.textContent = 'Indique o serviço e o médico.'; return; }
      if (estado(p) === 'nao_conforme') e.correccao = true;
    } else if (tipo === 'nao_conforme') {
      e.motivo = v('rm-ac-motivo'); if (!e.motivo) { msg.textContent = 'Indique o motivo da devolução.'; return; }
    } else if (tipo === 'aprovado') {
      var a = v('rm-ac-assinante'); if (a) e.assinante = a;
    } else if (tipo === 'contacto') {
      e.telefone = v('rm-ac-tel'); e.resultado = ($('rm-ac-res') || {}).dataset ? $('rm-ac-res').dataset.val : '';
    } else if (tipo === 'entregue') {
      e.a = $('rm-ac-a').dataset.val; e.identidade = !!($('rm-ac-ident') || {}).checked; e.assinado = !!($('rm-ac-assin') || {}).checked;
      if (e.a === 'Representante autorizado') {
        e.repNome = v('rm-ac-repNome'); e.repRelacao = v('rm-ac-repRelacao'); e.repBI = v('rm-ac-repBI'); e.repDoc = v('rm-ac-repDoc');
        if (!e.repNome || !e.repBI) { msg.textContent = 'Indique o nome e o nº do BI do representante.'; return; }
      }
      if (!e.identidade || !e.assinado) { msg.textContent = 'Confirme a identidade e a assinatura do comprovativo.'; return; }
    } else if (tipo === 'arquivado') {
      var l = v('rm-ac-local'); if (l) e.local = l;
    }
    Object.keys(e).forEach(function (k) { if (e[k] === '' || e[k] == null) delete e[k]; });
    p.eventos = p.eventos && typeof p.eventos === 'object' ? p.eventos : {};
    p.eventos[novoId('e')] = e;
    gravar();
    toast('Registado: ' + rotAcao(tipo, p).replace(/^Registar /, ''));
    ficha();
  }
  function anular(p, eid) {
    var e = p.eventos && p.eventos[eid]; if (!e) return;
    var m = prompt('Anular o passo «' + textoEvento(e).t + '» de ' + fmt(e.ts) + '?\nFica no histórico, riscado. Indique o motivo:');
    if (m == null) return;
    e.anulado = true; e.anuladoPor = quem(); e.anuladoEm = new Date().toISOString(); if (m.trim()) e.anuladoMotivo = m.trim();
    gravar(); toast('Passo anulado (continua no histórico)'); ficha();
  }

  /* ── PDF ── */
  function comPDF(fn) {
    var P = window.ZeloPdfTardio;
    var ok = function () { try { fn(); } catch (e) { console.warn(e); toast('Não foi possível gerar o PDF', true); } };
    if (window.jspdf && window.jspdf.jsPDF && (!P || P.pronto())) return ok();
    toast('A preparar o PDF…');
    if (P && P.carregar) P.carregar().then(function (r) { if (r === false || !(window.jspdf && window.jspdf.jsPDF)) toast('Sem ligação para gerar o PDF. Tente de novo.', true); else ok(); });
    else toast('Sem ligação para gerar o PDF. Tente de novo.', true);
  }
  var CONF_TXT = 'Documento confidencial: todos os documentos devem ser tratados com confidencialidade, garantindo a protecção dos dados pessoais e clínicos dos pacientes.';
  function nota(d, y) { var Z = window.ZeloPDF; y = Z.quebra(d, y, 12); d.setFont('helvetica', 'italic'); d.setFontSize(8.5); d.setTextColor(120); d.text(d.splitTextToSize(CONF_TXT, d.internal.pageSize.getWidth() - 28), 14, y); d.setTextColor(0); d.setFont('helvetica', 'normal'); return y + 10; }
  function tabelaRegisto(d, y, l) {
    var Z = window.ZeloPDF;
    var body = linhasRegisto(l).map(function (r) { return r.c; });
    if (!body.length) { d.setFontSize(10); d.text('Sem pedidos.', 14, y + 4); return y + 10; }
    return Z.autoTable(d, { startY: y, head: [COLS], body: body, styles: { fontSize: 6.2, cellPadding: 1.2, overflow: 'linebreak' }, headStyles: { fontSize: 6 } });
  }
  function pdfRegisto() {
    comPDF(function () {
      var Z = window.ZeloPDF, d = Z.novo({ orientation: 'landscape' }), l = filtrados();
      var sub = 'Secretaria Geral · ' + (etapaFiltro ? ETAPAS[etapaFiltro] : 'todas as etapas') + (filtro.per ? ' · solicitações de ' + nomeMes(filtro.per) : ' · todos os meses') + ' · ' + l.length + ' pedido(s)';
      var y = Z.cabecalho(d, 'Controlo de Relatórios Médicos — Registo de Controlo', sub);
      y = tabelaRegisto(d, y, l);
      nota(d, y); Z.rodape(d);
      d.save('Relatorios_Medicos_Registo_' + (filtro.per || 'todos') + '.pdf');
    });
  }
  function pdfMensal(m) {
    comPDF(function () {
      var Z = window.ZeloPDF, d = Z.novo({ orientation: 'landscape' }), R = calcular(m);
      var y = Z.cabecalho(d, 'Controlo de Relatórios Médicos — Relatório Mensal', 'Secretaria Geral · ' + nomeMes(m));
      var an = R.aprovados + R.correccoesPed;
      y = Z.secao(d, y, '1. Indicadores do mês');
      y = Z.indicadores(d, y, [['Total solicitados', String(R.solicitados.length)], ['Elaborados', String(R.elaborados)], ['Aprovados', String(R.aprovados)], ['Pendentes', String(R.pendentes)]]);
      y = Z.indicadores(d, y, [['Entregues', String(R.entregues.length)], ['Devolvidos p/ correcção', R.correccoesPed + (an ? ' (' + Math.round(100 * R.correccoesPed / an) + '%)' : '')], ['Tempo médio solicitação - entrega', fmtDias(media(R.tEntrega))], ['Tempo médio com o médico', fmtDias(media(R.tMedico))]]);
      function tab(tit, cab, linhas) { y = Z.secao(d, y, tit); if (!linhas.length) { d.setFontSize(10); d.text('Sem registos.', 14, y + 2); y += 8; return; } y = Z.autoTable(d, { startY: y, head: [cab], body: linhas }); }
      var nS = R.solicitados.length || 1;
      tab('2. Por tipo de pedido', ['Tipo de pedido', 'Pedidos', '%'], ordenar(R.porTipo).map(function (x) { return [x[0], x[1], Math.round(100 * x[1] / nS) + '%']; }));
      tab('3. Por serviço de origem', ['Serviço', 'Pedidos', '%'], ordenar(R.porServico).map(function (x) { return [x[0], x[1], Math.round(100 * x[1] / nS) + '%']; }));
      tab('4. Por médico responsável', ['Médico', 'Pedidos recebidos', 'Elaborados', 'Devoluções p/ correcção', 'Tempo médio de elaboração'],
        Object.keys(R.porMedico).sort(function (a, b) { return a.localeCompare(b); }).map(function (k) { var x = R.porMedico[k]; return [k, x.pedidos, x.elaborados, x.corr, fmtDias(media(x.t))]; }));
      tab('5. Tempo médio por etapa', ['Etapa', 'Tempo médio', 'Mais rápido', 'Mais demorado', 'Medições'], ORDEM_ETAPAS.filter(function (k) { return R.porEtapa[k] && R.porEtapa[k].length; }).map(function (k) { var a = R.porEtapa[k]; return [ETAPA_DE[k], fmtDur(media(a)), fmtDur(Math.min.apply(null, a)), fmtDur(Math.max.apply(null, a)), a.length]; })
        .concat(R.tEntrega.length ? [['Solicitação - entrega ao paciente (total)', fmtDur(media(R.tEntrega)), fmtDur(Math.min.apply(null, R.tEntrega)), fmtDur(Math.max.apply(null, R.tEntrega)), R.tEntrega.length]] : []));
      var nd = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), dl = [];
      for (var i = 1; i <= nd; i++) if (R.porDia[i]) dl.push([pad(i) + '/' + m.slice(5, 7), R.porDia[i].e, R.porDia[i].s]);
      tab('6. Entradas e saídas por dia', ['Dia', 'Entradas (solicitações)', 'Saídas (entregas)'], dl);
      y = Z.secao(d, y, '7. Registo de controlo — solicitações de ' + nomeMes(m));
      y = tabelaRegisto(d, y, R.solicitados.slice().sort(function (a, b) { return (a.num || 0) - (b.num || 0); }));
      nota(d, y); Z.rodape(d);
      d.save('Relatorios_Medicos_' + m + '.pdf');
    });
  }
  function pdfFicha(p) {
    comPDF(function () {
      var Z = window.ZeloPDF, d = Z.novo(), F = Z.fluxo(d, Z.cabecalho(d, 'Relatório Médico — Ficha do Pedido ' + numTxt(p), 'Secretaria Geral · ' + (ESTADOS[estado(p)] || {}).rot));
      F.h1('Dados da solicitação');
      F.par('Nº de entrada', numTxt(p)); F.par('Data da solicitação', fmt(solicitadoEm(p)));
      F.par('Paciente', p.nome); F.par('Idade / Género', (p.idade !== '' && p.idade != null ? p.idade + ' ' + (p.idadeU || 'anos') : '—') + ' · ' + (p.genero === 'M' ? 'Masculino' : p.genero === 'F' ? 'Feminino' : '—'));
      F.par('Nº do BI', p.bi); F.par('Nº do processo clínico', p.processo); F.par('Telefones', p.telefones); F.par('Morada', p.morada); F.par('Igreja', p.igreja); F.par('Nome dos pais', p.pais);
      F.par('Especialidade', p.especialidade); F.par('Serviço', p.servico); F.par('Médico responsável', medicoResp(p)); F.par('Tipo de pedido', tipoTxt(p)); F.par('Documentos conferidos', p.conferidos);
      if (p.obs) F.par('Observações', p.obs);
      F.h1('Ciclo do pedido');
      F.tabela('', ['Data e hora', 'Passo', 'Detalhe', 'Registado por'], eventos(p, true).map(function (e) { var t = textoEvento(e); return [fmt(e.ts), t.t + (e.anulado ? ' (ANULADO)' : ''), t.s, e.por || '—']; }));
      F.tabela('Tempo de cada etapa', ['Etapa', 'Início', 'Fim', 'Duração'], tempos(p).map(function (t) { return [t.etapa, fmt(t.de), t.actual ? 'em curso' : fmt(t.ate), fmtDur(t.d)]; }));
      F.par(tempoTotal(p).entregue ? 'Tempo total (solicitação - entrega)' : 'Solicitado há', fmtDur(tempoTotal(p).d));
      F.tabela('Documentos anexos', ['Tipo', 'Ficheiro', 'Tamanho', 'Anexado em', 'Por'], anexos(p).map(function (a) { return [catTxt(a), a.nome, tamTxt(a.tam), fmt(a.ts), a.por || '—']; }));
      var ent = ev(p, 'entregue');
      F.h1('Comprovativo de entrega');
      F.linha('Declaro que recebi o relatório médico referente ao pedido ' + numTxt(p) + ', de ' + (p.nome || '—') + '.');
      if (ent) { F.par('Entregue a', ent.a === 'Representante autorizado' ? 'Representante autorizado: ' + (ent.repNome || '—') + (ent.repBI ? ' · BI ' + ent.repBI : '') : 'Próprio paciente'); F.par('Data de entrega', fmt(ent.ts)); }
      else { F.par('Entregue a', '______________________________  BI nº ________________'); F.par('Data de entrega', '____/____/________   ____:____'); }
      F.espaco(14);
      var y = Z.quebra(d, F.y, 20), W = d.internal.pageSize.getWidth();
      d.setDrawColor(80); d.line(18, y, 92, y); d.line(W - 92, y, W - 18, y);
      d.setFontSize(9); d.text('Assinatura do paciente / representante', 55, y + 5, { align: 'center' }); d.text('Secretaria Geral', W - 55, y + 5, { align: 'center' });
      nota(d, y + 16); Z.rodape(d);
      d.save('Relatorio_Medico_' + numTxt(p).replace(/[^\w-]/g, '_') + '.pdf');
    });
  }

  /* ── Anexos e arquivo digital ──
   * Metadados (tipo, nome, tamanho, data, quem) ficam no pedido e sincronizam
   * com o resto. O conteúdo de cada ficheiro fica neste computador (IndexedDB)
   * e no servidor num nó próprio (registos_sistemas_locais/
   * secretaria_relatorios_anexos/<id>), só descarregado quando alguém o abre —
   * abrir a página nunca descarrega ficheiros. Os anexos nunca são apagados. */
  var PATH_ANX = 'registos_sistemas_locais/secretaria_relatorios_anexos/';
  var MAX_BYTES = 6 * 1024 * 1024;
  var ACEITA = '.pdf,.doc,.docx,image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.heic,.heif';
  var memAnx = {}, pend = { form: [], ficha: [] }, idb = null;
  function base() {
    if (!idb && window.ZeloDB) { try { idb = new window.ZeloDB('zelo_sec_relatorios', 1, [{ name: 'anexos', keyPath: 'id' }]); } catch (e) { idb = null; } }
    return idb;
  }
  function idbPut(rec) { var b = base(); return b ? b.put('anexos', rec).catch(function () {}) : Promise.resolve(); }
  function idbGet(id) { var b = base(); return b ? b.get('anexos', id).catch(function () { return null; }) : Promise.resolve(null); }
  function catTxt(a) { return a.cat === 'Outro documento' && a.desc ? 'Outro: ' + a.desc : (a.cat || '—'); }
  function tamTxt(n) { n = +n || 0; return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function ehImagem(m) { return /^image\//.test(m || ''); }
  function lerDataURL(file) { return new Promise(function (ok, falha) { var r = new FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = function () { falha(r.error); }; r.readAsDataURL(file); }); }
  function bytesDe(dataURL) { var i = dataURL.indexOf(','); return Math.floor((dataURL.length - i - 1) * 3 / 4); }
  // Fotografias grandes (telemóvel/digitalizador) são reduzidas: menos espaço e menos internet.
  function reduzir(file) {
    return new Promise(function (ok) {
      if (!ehImagem(file.type) || /heic|heif|gif|svg/i.test(file.type)) return ok(null);
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var M = 1800, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, M / Math.max(w, h));
          var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          var d = c.toDataURL('image/jpeg', 0.82); URL.revokeObjectURL(url);
          ok(bytesDe(d) < file.size ? d : null);
        } catch (e) { URL.revokeObjectURL(url); ok(null); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); ok(null); };
      img.src = url;
    });
  }
  function processar(file, cat, desc) {
    var nome = file.name || 'documento', okTipo = /\.(pdf|docx?|jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(nome) || ehImagem(file.type) || /pdf|word/.test(file.type);
    if (!okTipo) return Promise.reject(new Error('«' + nome + '»: só PDF, imagem ou Word.'));
    return reduzir(file).then(function (red) {
      if (red) return { cat: cat, desc: desc, nome: nome.replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg', tam: bytesDe(red), dados: red };
      if (file.size > MAX_BYTES) throw new Error('«' + nome + '» tem ' + tamTxt(file.size) + ' (máximo ' + tamTxt(MAX_BYTES) + ').');
      return lerDataURL(file).then(function (d) { return { cat: cat, desc: desc, nome: nome, mime: file.type || 'application/octet-stream', tam: file.size, dados: d }; });
    });
  }
  function enviar(pid, aid) {
    var p = st.pedidos[pid], a = p && p.anexos && p.anexos[aid];
    if (!a || a.enviado || typeof window.__fbSet !== 'function') return Promise.resolve(false);
    if (a.__aEnviar) return a.__aEnviar;
    var pr = (memAnx[aid] ? Promise.resolve({ dados: memAnx[aid] }) : idbGet(aid)).then(function (rec) {
      if (!rec || !rec.dados) return false;
      return window.__fbSet(PATH_ANX + aid, { id: aid, pedidoId: pid, nome: a.nome, mime: a.mime, cat: a.cat, ts: a.ts, dados: rec.dados }).then(function () {
        var q = st.pedidos[pid] && st.pedidos[pid].anexos && st.pedidos[pid].anexos[aid];
        if (q) { q.enviado = true; delete q.__aEnviar; gravar(); if (vista === 'ficha' || vista === 'arquivo') redesenhar(); }
        return true;
      });
    }).catch(function () { delete a.__aEnviar; return false; });
    Object.defineProperty(a, '__aEnviar', { value: pr, enumerable: false, configurable: true, writable: true });
    return pr;
  }
  function reenviarPendentes() {
    lista().forEach(function (p) { anexos(p).forEach(function (a) { if (!a.enviado) enviar(p.id, a.id); }); });
  }
  function guardarAnexo(p, it) {
    var id = novoId('a');
    p.anexos = p.anexos && typeof p.anexos === 'object' ? p.anexos : {};
    p.anexos[id] = { id: id, cat: it.cat, nome: it.nome, mime: it.mime, tam: it.tam, ts: agoraLocal(), por: quem(), enviado: false };
    if (it.desc) p.anexos[id].desc = it.desc;
    memAnx[id] = it.dados;
    idbPut({ id: id, pedidoId: p.id, nome: it.nome, mime: it.mime, dados: it.dados });
    return id;
  }
  function guardarPendentes(p, ctx) {
    var ids = (pend[ctx] || []).map(function (it) { return guardarAnexo(p, it); });
    pend[ctx] = [];
    setTimeout(function () { ids.forEach(function (id) { enviar(p.id, id); }); }, 50);
  }
  function obterConteudo(pid, aid) {
    if (memAnx[aid]) return Promise.resolve(memAnx[aid]);
    return idbGet(aid).then(function (rec) {
      if (rec && rec.dados) return rec.dados;
      if (typeof window.__fbGet !== 'function') return null;
      return window.__fbGet(PATH_ANX + aid).then(function (r) {
        if (r && r.dados) { idbPut({ id: aid, pedidoId: pid, nome: r.nome, mime: r.mime, dados: r.dados }); return r.dados; }
        return null;
      });
    }).catch(function () { return null; });
  }
  function blocoAnexar(ctx) {
    return '<div class="rm-anx" data-ctx="' + ctx + '"><div class="rm-chips">' + CAT_ANEXO.map(function (c) {
      return '<button type="button" class="rm-chip rm-anx-cat" data-cat="' + esc(c) + '"><svg viewBox="0 0 24 24" style="width:15px;height:15px;stroke:currentColor;fill:none;stroke-width:2"><path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>' + esc(c) + '</button>';
    }).join('') + '</div><input type="file" class="rm-anx-file" multiple accept="' + ACEITA + '" style="display:none">' +
      '<div class="rm-anx-pend"></div><small style="display:block;margin-top:6px;font-size:11.5px;color:var(--rm-tx3)">Escolha o tipo e depois o ficheiro (PDF, imagem ou Word, até ' + tamTxt(MAX_BYTES) + '). Fotografias são reduzidas automaticamente. ' + (ctx === 'form' ? 'Os anexos ficam guardados ao registar a solicitação.' : 'Fica logo guardado no arquivo digital.') + '</small></div>';
  }
  function pendHTML(ctx) {
    return (pend[ctx] || []).map(function (it, i) {
      return '<div class="rm-anx-it"><span class="rm-e rm-e1">' + esc(catTxt(it)) + '</span><b>' + esc(it.nome) + '</b><span class="rm-mono">' + tamTxt(it.tam) + '</span><button type="button" class="rm-lk" data-tirar="' + i + '">retirar</button></div>';
    }).join('');
  }
  function ligarAnexar(ctx, p) {
    var box = document.querySelector('.rm-anx[data-ctx="' + ctx + '"]'); if (!box) return;
    var inp = box.querySelector('.rm-anx-file'), lst = box.querySelector('.rm-anx-pend'), cat = null, desc = '';
    function mostrarPend() { if (ctx === 'form') lst.innerHTML = pendHTML('form'); }
    mostrarPend();
    box.onclick = function (e) {
      var b = e.target.closest('.rm-anx-cat');
      if (b) {
        cat = b.dataset.cat; desc = '';
        if (cat === 'Outro documento') { var d = prompt('Que documento é? (ex.: declaração da empresa, receita)'); if (d === null) return; desc = String(d || '').trim(); }
        inp.value = ''; inp.click(); return;
      }
      var t = e.target.closest('[data-tirar]');
      if (t) { pend.form.splice(+t.dataset.tirar, 1); mostrarPend(); }
    };
    inp.onchange = function () {
      var fs = Array.prototype.slice.call(inp.files || []); if (!fs.length || !cat) return;
      var c = cat, d = desc;
      Promise.all(fs.map(function (f) { return processar(f, c, d).catch(function (er) { toast(er.message, true); return null; }); })).then(function (its) {
        its = its.filter(Boolean); if (!its.length) return;
        if (ctx === 'form') { pend.form = pend.form.concat(its); mostrarPend(); toast(its.length + ' documento(s) pronto(s) a anexar'); return; }
        var q = st.pedidos[p.id]; if (!q) return;
        pend.ficha = its; guardarPendentes(q, 'ficha'); gravar();
        toast(its.length + ' documento(s) anexado(s) ao arquivo digital'); ficha();
      });
    };
  }
  function iconeAnx(m) { return ehImagem(m) ? '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>' : '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>'; }
  function listaAnexosHTML(l, p, comPaciente) {
    if (!l.length) return '<div class="rm-vazio" style="padding:14px">Sem documentos anexos.</div>';
    return l.map(function (a) {
      var pid = comPaciente ? a.__pid : p.id, q = st.pedidos[pid] || {};
      return '<div class="rm-anx-it"><svg viewBox="0 0 24 24" class="rm-anx-ic">' + iconeAnx(a.mime) + '</svg>' +
        '<div style="flex:1;min-width:0"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="rm-e rm-e1">' + esc(catTxt(a)) + '</span><b class="rm-anx-nome">' + esc(a.nome) + '</b></div>' +
        '<div style="font-size:11.5px;color:var(--rm-tx3);margin-top:2px">' + (comPaciente ? '<button type="button" class="rm-lk" data-ficha="' + esc(pid) + '">' + esc(numTxt(q)) + ' — ' + esc(q.nome || '') + '</button> · ' : '') +
        fmt(a.ts) + ' · ' + tamTxt(a.tam) + ' · ' + esc(a.por || '—') + (a.enviado ? '' : ' · <span style="color:#B45309">a enviar para o servidor…</span>') + '</div></div>' +
        '<div style="display:flex;gap:6px"><button type="button" class="rm-btn rm-bs rm-anx-b" data-ver="' + esc(pid + '|' + a.id) + '">Ver</button><button type="button" class="rm-btn rm-bs rm-anx-b" data-baixar="' + esc(pid + '|' + a.id) + '">Descarregar</button></div></div>';
    }).join('');
  }
  function metaAnx(pid, aid) { var p = st.pedidos[pid]; return p && p.anexos && p.anexos[aid]; }
  function blobDe(dataURL) { return fetch(dataURL).then(function (r) { return r.blob(); }); }
  function ligarListaAnexos(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-ver],[data-baixar]'), function (b) {
      b.onclick = function () {
        var k = (b.dataset.ver || b.dataset.baixar).split('|'), a = metaAnx(k[0], k[1]); if (!a) return;
        b.disabled = true;
        obterConteudo(k[0], k[1]).then(function (d) {
          b.disabled = false;
          if (!d) { toast(a.enviado ? 'Sem ligação ao servidor. Tente de novo.' : 'O ficheiro ainda está a ser enviado do computador onde foi anexado.', true); return; }
          if (b.dataset.baixar) return baixarAnx(a, d);
          verAnx(a, d);
        });
      };
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-ficha]'), function (b) { b.onclick = function () { mostrar('ficha', { id: b.dataset.ficha }); }; });
  }
  function baixarAnx(a, d) {
    blobDe(d).then(function (bl) { var u = URL.createObjectURL(bl), x = document.createElement('a'); x.href = u; x.download = a.nome; document.body.appendChild(x); x.click(); document.body.removeChild(x); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); });
  }
  function verAnx(a, d) {
    var ov = document.createElement('div'); ov.className = 'rm-ver'; ov.id = 'rm-ver';
    var corpo = ehImagem(a.mime) ? '<img src="' + d + '" alt="">' : /pdf/.test(a.mime || '') ? '<iframe title="Documento"></iframe>' : '<div class="rm-vazio" style="color:#E2E8F0">Pré-visualização indisponível para este tipo de ficheiro. Use «Descarregar».</div>';
    ov.innerHTML = '<div class="rm-ver-top"><div style="min-width:0"><small>' + esc(catTxt(a)) + '</small><b>' + esc(a.nome) + '</b></div><div style="display:flex;gap:8px"><button type="button" class="rm-btn rm-bs" data-x="b">Descarregar</button><button type="button" class="rm-btn rm-bp" data-x="f">Fechar</button></div></div><div class="rm-ver-corpo">' + corpo + '</div>';
    document.body.appendChild(ov);
    var url = null, fr = ov.querySelector('iframe');
    if (fr) blobDe(d).then(function (bl) { url = URL.createObjectURL(bl); fr.src = url; });
    function fechar() { if (url) URL.revokeObjectURL(url); if (ov.parentNode) ov.parentNode.removeChild(ov); document.removeEventListener('keydown', tecla); }
    function tecla(e) { if (e.key === 'Escape') fechar(); }
    document.addEventListener('keydown', tecla);
    ov.onclick = function (e) { var x = e.target.closest('[data-x]'); if (x && x.dataset.x === 'f') fechar(); else if (x) baixarAnx(a, d); else if (e.target === ov) fechar(); };
  }

  // Arquivo digital: todos os documentos de todos os pedidos, por ano, mês e dia, com pesquisa.
  var fa = { ano: '', mes: '', dia: '', cat: '', q: '', limite: 200 };
  function todosAnexos() {
    var out = [];
    lista().forEach(function (p) { anexos(p).forEach(function (a) { var x = Object.create(a); x.__pid = p.id; out.push(x); }); });
    return out.sort(function (a, b) { return String(b.ts || '').localeCompare(String(a.ts || '')); });
  }
  var DIAS_SEM = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  function arquivo() {
    var sec = $('rm-v-arquivo'); if (!sec) return;
    var foco = document.activeElement && document.activeElement.id, pos = foco === 'rm-aq-q' ? document.activeElement.selectionStart : null;
    var tudo = todosAnexos(), anos = {}, meses = {};
    tudo.forEach(function (a) { var y = String(a.ts).slice(0, 4), m = String(a.ts).slice(0, 7); anos[y] = (anos[y] || 0) + 1; meses[m] = (meses[m] || 0) + 1; });
    var q = norm(fa.q);
    var l = tudo.filter(function (a) {
      var t = String(a.ts || '');
      if (fa.ano && t.slice(0, 4) !== fa.ano) return false;
      if (fa.mes && t.slice(5, 7) !== fa.mes) return false;
      if (fa.dia && t.slice(0, 10) !== fa.dia) return false;
      if (fa.cat && a.cat !== fa.cat) return false;
      if (q) { var p = st.pedidos[a.__pid] || {}; var alvo = norm([a.nome, catTxt(a), numTxt(p), p.nome, p.processo, p.bi, p.telefones, a.por].join(' ')); if (alvo.indexOf(q) < 0) return false; }
      return true;
    });
    var h = '<div class="rm-card" style="margin-top:0"><div class="rm-ch"><b>Arquivo digital — documentos anexos</b><span>' + l.length + ' de ' + tudo.length + ' documento(s) · nenhum documento é apagado</span></div>';
    // navegação por ano e mês
    h += '<div class="rm-pad" style="border-bottom:1px solid var(--rm-ln2)"><div class="rm-chips" id="rm-aq-anos"><button type="button" class="rm-chip' + (!fa.ano ? ' on' : '') + '" data-ano="">Todos os anos (' + tudo.length + ')</button>' +
      Object.keys(anos).sort().reverse().map(function (y) { return '<button type="button" class="rm-chip' + (fa.ano === y ? ' on' : '') + '" data-ano="' + y + '">' + y + ' (' + anos[y] + ')</button>'; }).join('') + '</div>' +
      (fa.ano ? '<div class="rm-chips" id="rm-aq-meses" style="margin-top:8px"><button type="button" class="rm-chip' + (!fa.mes ? ' on' : '') + '" data-mes="">Todos os meses</button>' +
        Object.keys(meses).filter(function (m) { return m.slice(0, 4) === fa.ano; }).sort().map(function (m) { var mm = m.slice(5, 7); return '<button type="button" class="rm-chip' + (fa.mes === mm ? ' on' : '') + '" data-mes="' + mm + '">' + MESES[+mm - 1] + ' (' + meses[m] + ')</button>'; }).join('') + '</div>' : '') + '</div>';
    h += '<div class="rm-filtros"><input id="rm-aq-q" type="search" placeholder="Pesquisar paciente, nº, processo, BI, telefone, ficheiro" value="' + esc(fa.q) + '" style="flex:1;min-width:220px">' +
      '<select id="rm-aq-cat"><option value="">Todos os tipos de documento</option>' + CAT_ANEXO.map(function (c) { return '<option' + (fa.cat === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' +
      '<label style="font-size:12px;color:var(--rm-tx3);display:flex;align-items:center;gap:6px">Dia <input id="rm-aq-dia" type="date" value="' + esc(fa.dia) + '"></label>' +
      (fa.dia || fa.ano || fa.cat || fa.q ? '<button type="button" class="rm-btn rm-bs" id="rm-aq-limpar">Limpar filtros</button>' : '') +
      '<button type="button" class="rm-btn rm-bs" id="rm-aq-pdf">' + svg('pdf') + 'Lista (PDF)</button></div>';
    if (!l.length) h += '<div class="rm-vazio">' + (tudo.length ? 'Nenhum documento com estes filtros.' : 'Ainda não há documentos anexos. Anexe-os ao registar a solicitação ou na ficha do pedido.') + '</div>';
    else {
      var dia = null, n = 0;
      h += '<div class="rm-pad">';
      l.slice(0, fa.limite).forEach(function (a) {
        var dd = String(a.ts).slice(0, 10);
        if (dd !== dia) {
          if (dia) h += '</div>';
          dia = dd; var dt = data(dd), cnt = l.filter(function (x) { return String(x.ts).slice(0, 10) === dd; }).length;
          h += '<div class="rm-aq-dia"><div class="rm-aq-dt">' + (dt ? DIAS_SEM[dt.getDay()].charAt(0).toUpperCase() + DIAS_SEM[dt.getDay()].slice(1) + ', ' + dt.getDate() + ' de ' + MESES[dt.getMonth()] + ' de ' + dt.getFullYear() : dd) + ' <span>' + cnt + ' documento' + (cnt === 1 ? '' : 's') + '</span></div>';
        }
        h += listaAnexosHTML([a], null, true); n++;
      });
      h += '</div>' + (l.length > fa.limite ? '<div style="text-align:center;margin-top:10px"><button type="button" class="rm-btn rm-bs" id="rm-aq-mais">Mostrar mais (' + (l.length - fa.limite) + ')</button></div>' : '') + '</div>';
    }
    h += '</div>';
    sec.innerHTML = h;
    var qi = $('rm-aq-q');
    qi.oninput = function () { fa.q = this.value; fa.limite = 200; arquivo(); };
    if (foco === 'rm-aq-q') { qi.focus(); try { qi.setSelectionRange(pos, pos); } catch (e) {} }
    $('rm-aq-cat').onchange = function () { fa.cat = this.value; arquivo(); };
    $('rm-aq-dia').onchange = function () { fa.dia = this.value; arquivo(); };
    if ($('rm-aq-limpar')) $('rm-aq-limpar').onclick = function () { fa = { ano: '', mes: '', dia: '', cat: '', q: '', limite: 200 }; arquivo(); };
    if ($('rm-aq-mais')) $('rm-aq-mais').onclick = function () { fa.limite += 200; arquivo(); };
    $('rm-aq-anos').onclick = function (e) { var b = e.target.closest('[data-ano]'); if (b) { fa.ano = b.dataset.ano; fa.mes = ''; arquivo(); } };
    if ($('rm-aq-meses')) $('rm-aq-meses').onclick = function (e) { var b = e.target.closest('[data-mes]'); if (b) { fa.mes = b.dataset.mes; arquivo(); } };
    $('rm-aq-pdf').onclick = function () {
      comPDF(function () {
        var Z = window.ZeloPDF, d = Z.novo({ orientation: 'landscape' });
        var sub = 'Secretaria Geral · ' + (fa.dia ? fmtD(fa.dia) : fa.ano ? (fa.mes ? MESES[+fa.mes - 1] + ' de ' : '') + fa.ano : 'todos os documentos') + ' · ' + l.length + ' documento(s)';
        var y = Z.cabecalho(d, 'Controlo de Relatórios Médicos — Arquivo Digital', sub);
        y = Z.autoTable(d, { startY: y, head: [['Data', 'Tipo', 'Ficheiro', 'Nº de entrada', 'Paciente', 'Tamanho', 'Anexado por']],
          body: l.map(function (a) { var p = st.pedidos[a.__pid] || {}; return [fmt(a.ts), catTxt(a), a.nome, numTxt(p), p.nome || '—', tamTxt(a.tam), a.por || '—']; }) });
        nota(d, y); Z.rodape(d);
        d.save('Relatorios_Medicos_Arquivo_Digital.pdf');
      });
    };
    ligarListaAnexos(sec);
  }

  /* ── Acesso ── */
  // Quem só tem algumas direcções da Secretaria Geral (Permissões) só entra
  // aqui com a Direcção Geral ou a Direcção Clínica (dados clínicos).
  function temAcesso(role, perms) {
    if (role === 'admin') return true;
    var s = perms && perms._secretaria;
    if (!s || typeof s !== 'object' || s.tudo === true || s.restrito !== true) return true;
    var a = s.areas || {};
    return a.dg === true || a.clinica === true;
  }
  var arrancou = false;
  function arrancar(gate) {
    if (arrancou) return;
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', function () { arrancar(gate); }); return; }
    arrancou = true;
    var prof = $('rm-prof'); if (prof) prof.textContent = quem() || '—';
    if (!temAcesso(gate.role, gate.permissoes)) {
      var side = $('rm-side'); if (side) side.style.display = 'none';
      $('rm-main').innerHTML = '<div class="rm-sem"><svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg><h2>Sem acesso aos relatórios médicos</h2><p>Esta página tem dados clínicos e só abre com a Direcção Geral ou a Direcção Clínica da Secretaria Geral. Peça ao administrador para lhe dar acesso nas Permissões.</p></div>';
      return;
    }
    ler();
    Array.prototype.forEach.call(document.querySelectorAll('#rm-side .rm-ni[data-vista]'), function (b) {
      b.onclick = function () { var v = b.dataset.vista; if (v === 'novo') { mostrar('novo', {}); formulario(); } else mostrar(v, { etapa: b.dataset.etapa || '' }); };
    });
    mostrar('painel');
    ligarSync();
    setTimeout(reenviarPendentes, 4000);
    setInterval(reenviarPendentes, 60000);
    window.addEventListener('online', function () { setTimeout(reenviarPendentes, 1500); });
    setInterval(function () { var r = $('rm-relogio'); if (r) r.textContent = fmt(agoraLocal()); }, 30000);
  }
  function lerGate() {
    var p = {}; try { p = JSON.parse(sessionStorage.getItem('zeloPermissoes') || '{}') || {}; } catch (e) {}
    var r = ''; try { r = sessionStorage.getItem('zeloRole') || ''; } catch (e) {}
    return { role: r, permissoes: p };
  }
  window.addEventListener('zelo-gate-ready', function (ev) { var g = (ev && ev.detail) || {}; if (!g.role && !g.permissoes) g = lerGate(); setTimeout(function () { arrancar(g); }, 0); });
  if (window.__zeloGatePronto) arrancar(lerGate());

  // Para testes e para o assistente.
  window.ZeloSecRelatorios = { lista: lista, estado: estado, calcular: calcular, numTxt: numTxt, mostrar: mostrar };
})();
