// ── ZELO — Controlo de Pacientes: janela «Editar paciente» em faixas ──
// Mesmo modelo das janelas «Registar entrada» e «Registar saída»:
// • Cabeçalho branco com o nº do processo, os dias, quem registou e o serviço.
// • Faixa 1: Nome, NUP, Idade e Género (Masculino/Feminino em botões);
//   «Corrigir NUP em todos os internamentos» passa a ligação.
// • Faixa 2: Data de entrada e Cama/Sala; Proveniência em botões.
// • Faixa 3: diagnóstico de entrada, outros diagnósticos e (óbito) diagnóstico final.
// • Cada campo alterado fica marcado «alterado» com o valor anterior riscado;
//   o rodapé diz o que está por guardar. Ctrl+Enter guarda.
// Os campos originais continuam lá (as listas ficam escondidas) e é a função
// updatePaciente() da página que grava: não muda nem apaga nenhum dado.
(function () {
  'use strict';
  if (window.__zeloCpEditar) return; window.__zeloCpEditar = true;
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pacientes() { try { return (typeof data !== 'undefined' && data && Array.isArray(data.patients)) ? data.patients : []; } catch (e) { return []; } }
  function nAtual() { try { return typeof editingPacienteN !== 'undefined' ? editingPacienteN : null; } catch (e) { return null; } }
  function porN(n) { n = parseInt(n, 10); return pacientes().filter(function (p) { return p.n === n; })[0] || null; }
  function disparar(el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
  function iniciais(nome) { var w = String(nome || '').split(/\s+/).filter(Boolean); return w.length ? (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase() : '?'; }
  function fmtDH(t) { var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(t || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' às ' + m[4] + ':' + m[5] : '') : ''; }
  function fmtCurto(t) {
    var d = t ? new Date(t) : null; if (!d || isNaN(d)) { var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(t || ''); return m ? m[3] + '/' + m[2] + (m[4] ? ' às ' + m[4] + ':' + m[5] : '') : ''; }
    function p2(n) { return String(n).padStart(2, '0'); } return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + ' às ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  function dias(a, b) {
    var da = new Date(String(a || '').slice(0, 10) + 'T00:00:00'), db = new Date(String(b || '').slice(0, 10) + 'T00:00:00');
    if (isNaN(da) || isNaN(db)) return null; return Math.max(0, Math.round((db - da) / 86400000));
  }
  function hoje() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  var SVG = {
    edit: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
    nup: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    bu: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
    tr: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>'
  };

  // Campos que se acompanham (para marcar «alterado»)
  var CAMPOS = [
    ['eNome', 'nome'], ['eNUP', 'NUP'], ['eIdade', 'idade'], ['eGenero', 'género'], ['eDataEntrada', 'data de entrada'], ['eCama', 'cama'],
    ['eProveniencia', 'proveniência'], ['eDiagnostico', 'diagnóstico'], ['eCid', 'CID'], ['eDiagnosticoFinal', 'diagnóstico final'], ['eCidFinal', 'CID final']
  ];

  var css = document.createElement('style');
  css.textContent =
    '#editModal.cpe3 .modal-card{max-width:min(1060px,calc(100% - 32px))!important;width:min(1060px,calc(100% - 32px))!important}' +
    '#editModal.cpe3 .modal-header{background:#fff!important;color:#0F1B2D!important;border-bottom:1px solid #E3E8EF!important}' +
    '#editModal.cpe3 .modal-header .icon{display:none}#editModal.cpe3 .modal-title{display:flex;align-items:center;gap:14px;min-width:0}' +
    '.cpe-ic{width:40px;height:40px;border-radius:11px;background:#EFF6FF;color:#0B5CAD;display:flex;align-items:center;justify-content:center;flex:none}' +
    '#editModal.cpe3 .modal-header h2{color:#0F1B2D;font:800 20px "Plus Jakarta Sans",Inter,Arial,sans-serif!important;margin:0}' +
    '.cpe-sub{display:block;font:500 13px Inter,Arial,sans-serif;color:#64748B;margin-top:2px;border:0!important;background:none!important;padding:0!important}' +
    '.cpe-serv{margin-left:auto;margin-right:12px;background:#0B5CAD;color:#fff!important;border-radius:999px;padding:7px 14px;font:700 13px Inter,Arial,sans-serif;white-space:nowrap}' +
    '#editModal.cpe3 .modal-close{background:#fff!important;color:#475569!important;border:1px solid #E3E8EF!important}' +
    '.cpe-fx{padding:14px 0;border-bottom:1px dashed #E2E8F0}' +
    '.cpe-fx>.form-row{margin:0!important;padding:0!important;border:0!important}.cpe-fx>.form-row+*{margin-top:12px}' +
    '.cpe-g{display:grid;gap:14px;align-items:start}.cpe-g>.field{margin:0!important;min-width:0}' +
    '.cpe-g1{grid-template-columns:2.2fr 1.1fr .7fr 1.3fr}.cpe-g2{grid-template-columns:1fr 1fr}' +
    '#editModal.cpe3 #cpa-edit{margin-top:14px}' +
    '.cpe-oculto{display:none!important}' +
    '.cpe-lk{display:inline-flex!important;align-items:center;gap:5px;margin-top:8px!important;border:0!important;background:none!important;padding:0!important;color:#0B5CAD!important;font:600 12.5px Inter,Arial,sans-serif!important;cursor:pointer}' +
    '.cpe-lk:hover{text-decoration:underline}' +
    '.cpe-pills{display:flex;flex-wrap:wrap;gap:8px}' +
    '.cpe-pills button{display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 14px;border:1.5px solid #E2E8F0;border-radius:999px;background:#fff;font:600 13.5px Inter,Arial,sans-serif;color:#1E293B;cursor:pointer;max-width:100%;white-space:nowrap}' +
    '.cpe-pills button:hover{border-color:#0B5CAD;color:#0B5CAD}.cpe-pills button.on{border-color:#0B5CAD;background:#EFF6FF;color:#0B5CAD}' +
    '.cpe-gen{flex-wrap:nowrap}.cpe-gen button{flex:1 1 0;justify-content:center;min-width:0;padding:0 10px}' +
    '#editModal.cpe3 .field.cpe-alt input,#editModal.cpe3 .field.cpe-alt select{border-color:#0B5CAD!important;background:#EFF6FF!important;box-shadow:0 0 0 3px rgba(11,92,173,.10)!important}' +
    '#editModal.cpe3 .field.cpe-alt .cpe-pills button.on{box-shadow:0 0 0 3px rgba(11,92,173,.12)}' +
    '.cpe-tag{display:inline-block;margin-left:7px;font:700 10px Inter,Arial,sans-serif;letter-spacing:.02em;text-transform:none;background:#0B5CAD;color:#fff;padding:2px 7px;border-radius:999px;vertical-align:1px}' +
    '.cpe-was{font:500 12px Inter,Arial,sans-serif;color:#64748B;margin-top:5px;word-break:break-word}.cpe-was s{color:#94A3B8}' +
    '#editModal.cpe3 .modal-footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#F8FAFC}' +
    '.cpe-fs{display:flex;align-items:center;gap:12px;min-width:0;flex:1 1 260px;order:-2}' +
    '.cpe-av{width:42px;height:42px;border-radius:50%;background:#0B5CAD;color:#fff;font:800 15px "Plus Jakarta Sans",Inter,Arial,sans-serif;display:flex;align-items:center;justify-content:center;flex:none}' +
    '.cpe-fs b{display:block;font:800 14.5px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#0F1B2D;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.cpe-fd{font:500 12.5px Inter,Arial,sans-serif;color:#475569;margin-top:2px;display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center}' +
    '.cpe-pend{background:#FEF3C7;color:#92400E;border-radius:999px;padding:2px 9px;font-weight:700;font-size:11.5px}.cpe-ok{background:#F1F5F9;color:#475569;border-radius:999px;padding:2px 9px;font-weight:700;font-size:11.5px}' +
    '#editModal.cpe3 #cpp-eliminar{order:-1;background:none!important;border:0!important;box-shadow:none!important;color:#B91C1C!important;padding:0 6px!important;font-weight:600}' +
    '#editModal.cpe3 #cpp-eliminar:hover{text-decoration:underline}' +
    '@media(max-width:900px){.cpe-serv{display:none}.cpe-g1{grid-template-columns:1fr 1fr}}' +
    '@media(max-width:600px){.cpe-g1,.cpe-g2{grid-template-columns:minmax(0,1fr)}.cpe-fs{flex-basis:100%}#editModal.cpe3 .modal-header h2{font-size:18px!important}.cpe-pills button{white-space:normal;height:auto;min-height:38px;padding:6px 12px}}' +
    'html[data-zelo-theme="dark"] #editModal.cpe3 .modal-header{background:#111A2B!important;color:#E6ECF5!important;border-color:#22304A!important}html[data-zelo-theme="dark"] #editModal.cpe3 .modal-header h2{color:#E6ECF5}' +
    'html[data-zelo-theme="dark"] #editModal.cpe3 .modal-close{background:#16213A!important;color:#CBD5E1!important;border-color:#2A3A55!important}html[data-zelo-theme="dark"] .cpe-ic{background:#13284A;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] .cpe-fx{border-color:#22304A}html[data-zelo-theme="dark"] .cpe-sub,html[data-zelo-theme="dark"] .cpe-fd,html[data-zelo-theme="dark"] .cpe-was{color:#CBD5E1}' +
    'html[data-zelo-theme="dark"] .cpe-pills button{background:#16213A;border-color:#2A3A55;color:#E6ECF5}html[data-zelo-theme="dark"] .cpe-pills button.on{background:#13284A;border-color:#5B9BE0;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] #editModal.cpe3 .field.cpe-alt input,html[data-zelo-theme="dark"] #editModal.cpe3 .field.cpe-alt select{background:#13284A!important;border-color:#5B9BE0!important}' +
    'html[data-zelo-theme="dark"] .cpe-lk{color:#93C5FD!important}html[data-zelo-theme="dark"] #editModal.cpe3 .modal-footer{background:#0E1626}html[data-zelo-theme="dark"] .cpe-fs b{color:#E6ECF5}' +
    'html[data-zelo-theme="dark"] .cpe-pend{background:#3A2A10;color:#FCD34D}html[data-zelo-theme="dark"] .cpe-ok{background:#16213A;color:#CBD5E1}html[data-zelo-theme="dark"] #editModal.cpe3 #cpp-eliminar{color:#FCA5A5!important}' +
    'html[data-zelo-theme="dark"] #editModal .cp-dx-bloco{background:#0E1626;border-color:#2A3A55}';
  (document.head || document.documentElement).appendChild(css);

  function campo(id) { var el = $(id); return el ? el.closest('.field') : null; }
  function linha(id) { var el = $(id); return el ? el.closest('.form-row') : null; }

  // Botões ligados a uma lista original (o valor fica sempre na lista)
  function rotuloProv(t) { return String(t).replace(/^Transferência\s*-\s*/, ''); }
  function pillsDe(sel, box, comIcones) {
    var ops = [].slice.call(sel.options).filter(function (o) { return o.value; });
    var sig = ops.map(function (o) { return o.value + '=' + o.text; }).join('|');
    if (box.__sig !== sig) {
      box.__sig = sig;
      box.innerHTML = ops.map(function (o) {
        var ic = !comIcones ? '' : /^Banco de Urg/i.test(o.value) ? SVG.bu : /^Transfer/i.test(o.value) ? SVG.tr : '';
        return '<button type="button" data-v="' + esc(o.value) + '"' + (/^Transferência\s*-/.test(o.value) ? ' title="' + esc(o.value) + '"' : '') + '>' + ic + esc(comIcones ? rotuloProv(o.text) : o.text) + '</button>';
      }).join('');
    }
    [].forEach.call(box.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.v === sel.value); });
  }
  function ligarPills(sel, box, podeVazio) {
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b) return;
      sel.value = (podeVazio && b.dataset.v === sel.value) ? '' : b.dataset.v;
      disparar(sel); atualizar();
    });
    sel.addEventListener('change', function () { atualizar(); });
  }

  var montado = false;
  function montar() {
    var m = $('editModal'), corpo = m && m.querySelector('.modal-body');
    if (!corpo || !$('eNome') || !$('eIdade') || !$('eNUP') || !$('eGenero') || !$('eCama') || !$('eDataEntrada') || !$('eProveniencia') || !$('eDiagnostico')) return false;
    if (montado) return true;
    // Espera pelo «Corrigir NUP» e pelas alergias (outros módulos) para os arrumar já
    if (!m.__cpeT0) m.__cpeT0 = Date.now();
    if ((!$('cpa-edit') || !$('eNUP').parentNode.querySelector('button')) && Date.now() - m.__cpeT0 < 6000) return false;
    montado = true;
    m.classList.add('cpe3');
    // Cabeçalho
    try {
      var h2 = m.querySelector('.modal-header h2'), tit = m.querySelector('.modal-title');
      if (h2 && !$('cpe-sub')) {
        [].forEach.call(h2.childNodes, function (n) { if (n.nodeType === 3 && /Editar Paciente/.test(n.textContent)) n.textContent = n.textContent.replace('Editar Paciente', 'Editar paciente'); });
        var ic = document.createElement('span'); ic.className = 'cpe-ic'; ic.innerHTML = SVG.edit; if (tit) tit.insertBefore(ic, tit.firstChild);
        var sub = document.createElement('small'); sub.className = 'cpe-sub'; sub.id = 'cpe-sub'; h2.appendChild(sub);
        var serv = String(document.title || '').split(/\s+[—–-]\s+/).pop();
        var hd = m.querySelector('.modal-header'), x = hd && hd.querySelector('.modal-close');
        if (hd && serv && !/controlo/i.test(serv)) { var sv = document.createElement('span'); sv.className = 'cpe-serv'; sv.textContent = serv; hd.insertBefore(sv, x); }
      }
    } catch (e) {}

    var fNome = campo('eNome'), fNup = campo('eNUP'), fIdade = campo('eIdade'), fGen = campo('eGenero'), fCama = campo('eCama'), fData = campo('eDataEntrada');
    var rNome = linha('eNome'), rNup = linha('eNUP'), rGen = linha('eGenero'), rData = linha('eDataEntrada'), rProv = linha('eProveniencia'), rDiag = linha('eDiagnostico');
    // Faixa 1: Nome · NUP · Idade · Género
    var f1 = document.createElement('div'); f1.className = 'cpe-fx'; f1.id = 'cpe-f1';
    var g1 = document.createElement('div'); g1.className = 'cpe-g cpe-g1'; f1.appendChild(g1);
    corpo.insertBefore(f1, rNome || corpo.firstChild);
    [fNome, fNup, fIdade, fGen].forEach(function (f) { if (f) g1.appendChild(f); });
    var bNup = fNup && fNup.querySelector('button');
    if (bNup) { bNup.removeAttribute('style'); bNup.className = 'cpe-lk'; bNup.innerHTML = SVG.nup + esc(bNup.textContent.replace(/^Corrigir NUP \((.*)\)$/, 'Corrigir NUP $1')); f1.appendChild(bNup); }
    // Género em botões
    var sg = $('eGenero'), bg = document.createElement('div'); bg.className = 'cpe-pills cpe-gen'; bg.id = 'cpe-gen';
    sg.classList.add('cpe-oculto'); sg.parentNode.insertBefore(bg, sg.nextSibling); ligarPills(sg, bg, false);
    // Faixa 2: Data de entrada · Cama/Sala; Proveniência
    var f2 = document.createElement('div'); f2.className = 'cpe-fx'; f2.id = 'cpe-f2';
    var g2 = document.createElement('div'); g2.className = 'cpe-g cpe-g2'; f2.appendChild(g2);
    corpo.insertBefore(f2, f1.nextSibling);
    [fData, fCama].forEach(function (f) { if (f) g2.appendChild(f); });
    if (rProv) f2.appendChild(rProv);
    var sp = $('eProveniencia'), bp = document.createElement('div'); bp.className = 'cpe-pills'; bp.id = 'cpe-prov';
    sp.classList.add('cpe-oculto'); sp.parentNode.insertBefore(bp, sp.nextSibling); ligarPills(sp, bp, true);
    // Linhas que ficaram vazias saem da vista (não têm campos)
    [rNome, rNup, rGen, rData].forEach(function (r) { if (r && !r.querySelector('input,select,textarea,button')) r.classList.add('cpe-oculto'); });
    // Faixa 3: diagnósticos (entrada, outros e, no óbito, o final)
    if (rDiag) {
      var f3 = document.createElement('div'); f3.className = 'cpe-fx'; f3.id = 'cpe-f3';
      corpo.insertBefore(f3, rDiag);
      var nos = [rDiag], s = rDiag.nextElementSibling;
      while (s && (s.classList.contains('cp-dx-dica') || (s.classList.contains('cp-dx-bloco') && !s.classList.contains('cp-proc-bloco')))) { nos.push(s); s = s.nextElementSibling; }
      var rFin = $('editDiagnosticoFinalRow'); if (rFin) nos.push(rFin);
      nos.forEach(function (n) { f3.appendChild(n); });
    }
    // Rodapé: resumo do que muda
    var pe = m.querySelector('.modal-footer');
    if (pe && !$('cpe-fs')) {
      var fs = document.createElement('div'); fs.className = 'cpe-fs'; fs.id = 'cpe-fs';
      fs.innerHTML = '<div class="cpe-av" id="cpe-fav">?</div><div style="min-width:0"><b id="cpe-fn"></b><div class="cpe-fd" id="cpe-fd"></div></div>';
      pe.insertBefore(fs, pe.firstChild);
      var bt = pe.querySelector('.btn-primary');
      if (bt) [].forEach.call(bt.childNodes, function (n) { if (n.nodeType === 3 && /Atualizar Registo/.test(n.textContent)) n.textContent = ' Guardar alterações '; });
    }
    m.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); var b = m.querySelector('.modal-footer .btn-primary'); if (b) b.click(); }
    });
    m.addEventListener('input', function () { atualizar(); });
    return true;
  }

  // Valores ao abrir (para saber o que foi alterado)
  var antes = null, antesN = null;
  function valor(id) { var el = $(id); if (!el) return null; var v = String(el.value == null ? '' : el.value).trim(); return v; }
  function texto(id, v) {
    var el = $(id); if (!el || v === '' || v == null) return '(vazio)';
    if (el.tagName === 'SELECT') { var o = [].filter.call(el.options, function (x) { return x.value === v; })[0]; return o ? rotuloProv(o.text) : v; }
    if (el.type === 'datetime-local') return fmtDH(v) || v;
    return v;
  }
  function fotografar() {
    antesN = nAtual(); antes = {};
    CAMPOS.forEach(function (c) { antes[c[0]] = valor(c[0]); });
  }

  function atualizar() {
    if (!montar()) return;
    var m = $('editModal'); if (!m.classList.contains('active')) return;
    var p = porN(nAtual());
    pillsDe($('eGenero'), $('cpe-gen'), false);
    pillsDe($('eProveniencia'), $('cpe-prov'), true);
    // Cabeçalho
    var sub = $('cpe-sub');
    if (sub && p) {
      var pc = /pequena/i.test(document.title);
      var partes = ['Processo nº ' + p.n];
      if (p.status === 'internado') { var d = dias(p.dataEntrada, hoje()); if (d != null) partes.push((pc ? 'em observação há ' : (p.genero === 'Feminino' ? 'internada' : 'internado') + ' há ') + d + ' dia' + (d === 1 ? '' : 's')); }
      else if (p.dataSaida) partes.push('saiu a ' + fmtCurto(p.dataSaida).replace(/ às .*/, '') + (p.tipoSaida ? ' (' + (p.tipoSaida === 'Alta Vivo' ? 'alta' : p.tipoSaida.toLowerCase()) + ')' : ''));
      if (p.registadoPor) partes.push('registado por ' + p.registadoPor + (p.registadoEm ? ' em ' + fmtCurto(p.registadoEm) : ''));
      var t = partes.join(' · '); if (sub.textContent !== t) sub.textContent = t;
    }
    // Alterações
    var mud = [];
    if (antes && antesN === nAtual()) {
      CAMPOS.forEach(function (c) {
        var f = campo(c[0]); if (!f) return;
        var vis = !(f.offsetParent === null && !$(c[0]).classList.contains('cpe-oculto'));
        var a = antes[c[0]], v = valor(c[0]), alt = vis && a !== null && v !== a;
        f.classList.toggle('cpe-alt', alt);
        var lb = f.querySelector('label'), tag = f.querySelector('.cpe-tag'), was = f.querySelector('.cpe-was');
        if (alt) {
          mud.push(c[1]);
          if (!tag && lb) { tag = document.createElement('span'); tag.className = 'cpe-tag'; tag.textContent = 'alterado'; lb.appendChild(tag); }
          var h = 'Antes: <s>' + esc(texto(c[0], a)) + '</s>';
          if (!was) { was = document.createElement('div'); was.className = 'cpe-was'; f.appendChild(was); }
          if (was.__h !== h) { was.__h = h; was.innerHTML = h; }
        } else { if (tag) tag.remove(); if (was) was.remove(); }
      });
    }
    // Rodapé
    var nome = valor('eNome') || (p && p.nome) || '';
    var fav = $('cpe-fav'), fn = $('cpe-fn'), fd = $('cpe-fd');
    if (fav) fav.textContent = iniciais(nome);
    if (fn && fn.textContent !== nome) fn.textContent = nome || 'Paciente';
    if (fd) {
      var h2 = mud.length ? '<span>' + mud.length + ' alteraç' + (mud.length === 1 ? 'ão' : 'ões') + ': ' + esc(mud.length > 3 ? mud.slice(0, 3).join(', ') + '…' : mud.join(', ')) + '</span><span class="cpe-pend">por guardar</span>'
        : '<span class="cpe-ok">sem alterações</span>';
      if (fd.__h !== h2) { fd.__h = h2; fd.innerHTML = h2; }
    }
  }

  // Ao abrir a janela: fotografa os valores depois de a página e os outros
  // módulos os preencherem.
  function ligarAbrir() {
    var f = window.openModal; if (typeof f !== 'function') return false; if (f.__cpe) return true;
    var w = function (id) {
      var r = f.apply(this, arguments);
      if (id === 'editModal') {
        antes = null;
        setTimeout(function () { try { montar(); fotografar(); atualizar(); } catch (e) {} }, 60);
      }
      return r;
    };
    Object.keys(f).forEach(function (k) { if (!(k in w)) w[k] = f[k]; });
    w.__cpe = true; window.openModal = w; return true;
  }
  setInterval(function () { var m = $('editModal'); if (m && m.classList.contains('active')) { try { atualizar(); } catch (e) {} } }, 400);
  var n = 0, iv = setInterval(function () { n++; try { montar(); ligarAbrir(); } catch (e) {} if ((montado && window.openModal && window.openModal.__cpe) || n > 120) clearInterval(iv); }, 250);
})();
