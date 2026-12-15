// ── ZELO — Controlo de Pacientes: janela «Registar saída» em faixas ──
// Mesmo modelo da janela «Registar entrada» (zelo_cp_novo.js, proposta A):
// • Doente escolhido num cartão (nome, NUP, idade, cama, entrada, dias, diagnóstico)
//   com «Processo» e «Trocar doente»; sem doente, os internados aparecem em botões
//   (a pesquisa por nome/NUP continua a funcionar como antes).
// • Data e hora de saída com «Agora» e os dias de internamento.
// • Tipo de saída em três cartões (Alta, Transferência, Óbito); o tipo de alta,
//   o tipo de transferência e o serviço de destino em botões.
// • Rodapé com o resumo e o que falta; Ctrl+Enter regista.
// As listas e campos originais da página continuam lá (escondidos) e são eles
// que guardam os valores: addSaida() e os outros módulos funcionam como antes.
// Não muda nem apaga nenhum dado.
(function () {
  'use strict';
  if (window.__zeloCpSaida) return; window.__zeloCpSaida = true;
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function pacientes() { try { return (typeof data !== 'undefined' && data && Array.isArray(data.patients)) ? data.patients : []; } catch (e) { return []; } }
  function porN(n) { n = parseInt(n, 10); return pacientes().filter(function (p) { return p.n === n; })[0] || null; }
  function disparar(el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
  function iniciais(nome) { var w = String(nome || '').split(/\s+/).filter(Boolean); return w.length ? (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase() : '+'; }
  function fmt(t) { var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(t || ''); return m ? m[3] + '/' + m[2] + (m[4] ? ' · ' + m[4] + ':' + m[5] : '') : '—'; }
  function dias(a, b) {
    var da = new Date(String(a || '').slice(0, 10) + 'T00:00:00'), db = new Date(String(b || '').slice(0, 10) + 'T00:00:00');
    if (isNaN(da) || isNaN(db)) return null; return Math.max(0, Math.round((db - da) / 86400000));
  }
  function agoraLocal() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  var SVG = {
    alta: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
    transf: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    obito: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v18M7 8h10"/></svg>',
    sair: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/></svg>',
    proc: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3h7v7M10 14 21 3M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>'
  };
  var TIPOS = [
    { v: 'Alta Vivo', t: 'Alta', s: 'vivo', i: 'alta', c: 'a' },
    { v: 'Transferência', t: 'Transferência', s: 'outro serviço ou hospital', i: 'transf', c: 't' },
    { v: 'Óbito', t: 'Óbito', s: '<48h / >48h automático', i: 'obito', c: 'o' }
  ];

  var css = document.createElement('style');
  css.textContent =
    '#saidaModal.cps3 .modal-card{max-width:min(1080px,calc(100% - 32px))!important;width:min(1080px,calc(100% - 32px))!important}' +
    '#saidaModal.cps3 .modal-header{background:#fff!important;color:#0F1B2D!important;border-bottom:1px solid #E3E8EF!important}' +
    '#saidaModal.cps3 .modal-header .icon{display:none}#saidaModal.cps3 .modal-title{display:flex;align-items:center;gap:14px}' +
    '.cps-ic{width:40px;height:40px;border-radius:11px;background:#FEF3E8;color:#C2410C;display:flex;align-items:center;justify-content:center;flex:none}' +
    '#saidaModal.cps3 .modal-header h2{color:#0F1B2D;font:800 20px "Plus Jakarta Sans",Inter,Arial,sans-serif!important;margin:0}' +
    '.cps-sub{display:block;font:500 13px Inter,Arial,sans-serif;color:#64748B;margin-top:2px;border:0!important;background:none!important;padding:0!important}' +
    '.cps-serv{margin-left:auto;margin-right:12px;background:#0B5CAD;color:#fff!important;border-radius:999px;padding:7px 14px;font:700 13px Inter,Arial,sans-serif;white-space:nowrap}' +
    '#saidaModal.cps3 .modal-close{background:#fff!important;color:#475569!important;border:1px solid #E3E8EF!important}' +
    '#saidaModal.cps3 .modal-body>.form-row,#cps-pac{padding:14px 0 10px;border-bottom:1px dashed #E2E8F0;margin:0!important}' +
    '#saidaModal.cps3 .modal-body>.form-row.cps-junto{border-bottom:0;padding-bottom:0}' +
    '#saidaModal.cps3 #saidaInfoDiv,.cps-oculto{display:none!important}' +
    '#cps-pac>label{display:block;font:600 11px Inter,Arial,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#475569;margin-bottom:7px}' +
    '.cps-card{display:flex;align-items:center;gap:14px;border:1.5px solid #0B5CAD;background:#F1F7FE;border-radius:14px;padding:12px 14px}' +
    '.cps-av{width:46px;height:46px;border-radius:50%;background:#0B5CAD;color:#fff;font:800 16px "Plus Jakarta Sans",Inter,Arial,sans-serif;display:flex;align-items:center;justify-content:center;flex:none}' +
    '.cps-card b.n{display:block;font:800 15.5px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#0F1B2D;word-break:break-word}' +
    '.cps-d{color:#475569;font:500 12.5px Inter,Arial,sans-serif;margin-top:3px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}' +
    '.cps-pill{font:700 11.5px Inter,Arial,sans-serif;padding:3px 9px;border-radius:999px;background:#fff;border:1px solid #CFE1F6;color:#0B5CAD}' +
    '.cps-cid{font:600 12px ui-monospace,monospace;background:#E8F1FB;color:#0B5CAD;padding:2px 7px;border-radius:6px}' +
    '.cps-ac{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}' +
    '.cps-b{height:34px;padding:0 12px;border-radius:9px;border:1.5px solid #CBD5E1;background:#fff;font:600 12.5px Inter,Arial,sans-serif;color:#334155;display:inline-flex;align-items:center;gap:6px;cursor:pointer;white-space:nowrap}' +
    '.cps-b:hover{border-color:#0B5CAD;color:#0B5CAD}' +
    '.cps-lista{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.cps-lista:empty{display:none}' +
    '.cps-lista button{border:1.5px solid #E2E8F0;background:#fff;border-radius:999px;padding:7px 13px;font:600 13px Inter,Arial,sans-serif;color:#0F1B2D;cursor:pointer;display:inline-flex;gap:6px;align-items:center;max-width:100%}' +
    '.cps-lista button small{font-weight:500;color:#64748B}.cps-lista button:hover{border-color:#0B5CAD;color:#0B5CAD}' +
    '.cps-lista .mais{background:#F1F5F9;border-color:transparent;color:#0B5CAD}' +
    '.cps-vazio{margin-top:10px;font:500 13px Inter,Arial,sans-serif;color:#64748B}' +
    '.cps-dwrap{position:relative}.cps-agora{position:absolute;right:42px;top:50%;transform:translateY(-50%);border:1px solid #CBD5E1;background:#fff;color:#334155;border-radius:999px;padding:4px 11px;font:600 12px Inter,Arial,sans-serif;cursor:pointer}' +
    '.cps-agora:hover{border-color:#0B5CAD;color:#0B5CAD}' +
    '.cps-dias{font:500 12.5px Inter,Arial,sans-serif;color:#475569;margin-top:6px}.cps-dias b{font:800 15px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#0F1B2D}' +
    '.cps-tipos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}' +
    '.cps-tp{border:1.5px solid #E2E8F0;border-radius:12px;padding:11px 14px;display:flex;align-items:center;gap:11px;font:700 14px Inter,Arial,sans-serif;background:#fff;color:#0F1B2D;cursor:pointer;text-align:left;min-width:0}' +
    '.cps-tp small{display:block;font:500 12px Inter,Arial,sans-serif;color:#64748B;margin-top:1px}' +
    '.cps-tp i{width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;flex:none}' +
    '.cps-tp.a i{background:#DCFCE7;color:#15803D}.cps-tp.t i{background:#E8F1FB;color:#0B5CAD}.cps-tp.o i{background:#F1F5F9;color:#475569}' +
    '.cps-tp:hover{border-color:#0B5CAD}.cps-tp.on{border-color:#0B5CAD;background:#F1F7FE;color:#0B5CAD}.cps-tp.on i{background:#0B5CAD;color:#fff}' +
    '.cps-chips{display:flex;flex-wrap:wrap;gap:8px}' +
    '.cps-chips button{height:38px;padding:0 14px;border:1.5px solid #E2E8F0;border-radius:999px;background:#fff;font:600 13px Inter,Arial,sans-serif;color:#334155;cursor:pointer}' +
    '.cps-chips button:hover{border-color:#0B5CAD;color:#0B5CAD}.cps-chips button.on{border-color:#0B5CAD;background:#E8F1FB;color:#0B5CAD}' +
    '#saidaModal.cps3 #subtipoRow,#saidaModal.cps3 #transfDestinoRow{background:#F8FAFC;border-radius:12px;padding:12px 14px!important;margin:10px 0 0!important;border-bottom:0}' +
    '#saidaModal.cps3 .modal-footer{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#F8FAFC}' +
    '.cps-fs{display:flex;align-items:center;gap:12px;margin-right:auto;min-width:0;flex:1 1 300px}' +
    '.cps-fs .cps-av{width:42px;height:42px;font-size:15px}' +
    '.cps-fs b{display:block;font:800 14.5px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#0F1B2D;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.cps-fd{font:500 12.5px Inter,Arial,sans-serif;color:#475569;margin-top:2px;display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center}' +
    '.cps-falta{background:#FEF3C7;color:#92400E;border-radius:999px;padding:2px 9px;font-weight:700;font-size:11.5px}.cps-pronto{background:#DCFCE7;color:#166534;border-radius:999px;padding:2px 9px;font-weight:700;font-size:11.5px}' +
    '@media(max-width:900px){.cps-serv{display:none}}' +
    '@media(max-width:700px){.cps-tipos{grid-template-columns:minmax(0,1fr)}.cps-card{flex-wrap:wrap}.cps-ac{margin-left:0;width:100%;justify-content:flex-start}.cps-fs{flex-basis:100%}#saidaModal.cps3 .modal-header h2{font-size:18px!important}}' +
    'html[data-zelo-theme="dark"] #saidaModal.cps3 .modal-header{background:#111A2B!important;color:#E6ECF5!important;border-color:#22304A!important}html[data-zelo-theme="dark"] #saidaModal.cps3 .modal-header h2{color:#E6ECF5}' +
    'html[data-zelo-theme="dark"] #saidaModal.cps3 .modal-close{background:#16213A!important;color:#CBD5E1!important;border-color:#2A3A55!important}html[data-zelo-theme="dark"] .cps-ic{background:#2A1C10;color:#FDBA74}' +
    'html[data-zelo-theme="dark"] #saidaModal.cps3 .modal-body>.form-row,html[data-zelo-theme="dark"] #cps-pac{border-color:#22304A}' +
    'html[data-zelo-theme="dark"] .cps-card{background:#13223A;border-color:#5B9BE0}html[data-zelo-theme="dark"] .cps-card b.n,html[data-zelo-theme="dark"] .cps-fs b,html[data-zelo-theme="dark"] .cps-dias b{color:#E6ECF5}' +
    'html[data-zelo-theme="dark"] .cps-d,html[data-zelo-theme="dark"] .cps-fd,html[data-zelo-theme="dark"] .cps-dias{color:#CBD5E1}html[data-zelo-theme="dark"] .cps-pill{background:#111A2B;border-color:#2A4A72;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] .cps-b,html[data-zelo-theme="dark"] .cps-lista button,html[data-zelo-theme="dark"] .cps-tp,html[data-zelo-theme="dark"] .cps-chips button,html[data-zelo-theme="dark"] .cps-agora{background:#16213A;border-color:#2A3A55;color:#E6ECF5}' +
    'html[data-zelo-theme="dark"] .cps-tp.on,html[data-zelo-theme="dark"] .cps-chips button.on{background:#13284A;border-color:#5B9BE0;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] #saidaModal.cps3 #subtipoRow,html[data-zelo-theme="dark"] #saidaModal.cps3 #transfDestinoRow,html[data-zelo-theme="dark"] #saidaModal.cps3 .modal-footer{background:#0E1626}' +
    'html[data-zelo-theme="dark"] .cps-falta{background:#3A2A10;color:#FCD34D}html[data-zelo-theme="dark"] .cps-pronto{background:#12341F;color:#86EFAC}';
  (document.head || document.documentElement).appendChild(css);

  function linhaDe(el) { return el && el.closest('.form-row'); }

  // Botões ligados a uma lista original (o valor fica sempre na lista)
  function chipsDe(sel, box, rotulo) {
    if (!sel || !box) return;
    var ops = [].slice.call(sel.options).filter(function (o) { return o.value; });
    var sig = ops.map(function (o) { return o.value + '=' + o.text; }).join('|');
    if (box.__sig !== sig) {
      box.__sig = sig;
      box.innerHTML = ops.map(function (o) { return '<button type="button" data-v="' + esc(o.value) + '">' + esc(rotulo ? rotulo(o.text) : o.text) + '</button>'; }).join('');
    }
    [].forEach.call(box.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.v === sel.value); });
  }
  function ligarChips(sel, box) {
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b) return;
      sel.value = b.dataset.v; disparar(sel); atualizar();
    });
  }

  var montado = false, trocar = false, todos = false, LIM = 14;
  function montar() {
    var m = $('saidaModal'), corpo = m && m.querySelector('.modal-body');
    var sp = $('fSaidaPaciente'), sd = $('fSaidaData'), st = $('fTipoSaida'), ss = $('fSubtipo');
    if (!corpo || !sp || !sd || !st || !ss) return false;
    if (montado) return true; montado = true;
    m.classList.add('cps3');
    // Cabeçalho
    try {
      var h2 = m.querySelector('.modal-header h2'), tit = m.querySelector('.modal-title');
      if (h2 && !$('cps-sub')) {
        [].forEach.call(h2.childNodes, function (n) { if (n.nodeType === 3 && /Registar Saída/.test(n.textContent)) n.textContent = n.textContent.replace('Registar Saída', 'Registar saída'); });
        var ic = document.createElement('span'); ic.className = 'cps-ic'; ic.innerHTML = SVG.sair; if (tit) tit.insertBefore(ic, tit.firstChild);
        var sub = document.createElement('small'); sub.className = 'cps-sub'; sub.id = 'cps-sub'; h2.appendChild(sub);
        var serv = String(document.title || '').split(/\s+[—–-]\s+/).pop();
        var hd = m.querySelector('.modal-header'), x = hd && hd.querySelector('.modal-close');
        if (hd && serv && !/controlo/i.test(serv)) { var sv = document.createElement('span'); sv.className = 'cps-serv'; sv.textContent = serv; hd.insertBefore(sv, x); }
      }
    } catch (e) {}
    // Doente: cartão + internados em botões (antes da pesquisa)
    var pac = document.createElement('div'); pac.id = 'cps-pac';
    pac.innerHTML = '<label>Doente internado <span class="required">*</span></label><div id="cps-card"></div><div class="cps-lista" id="cps-lista"></div><div class="cps-vazio" id="cps-vazio" hidden>Nenhum internado encontrado.</div>';
    var pesq = $('searchSaidaPaciente'), rPesq = linhaDe(pesq), rSel = linhaDe(sp);
    corpo.insertBefore(pac, rPesq || rSel || corpo.firstChild);
    if (rPesq) { rPesq.classList.add('cps-junto'); corpo.insertBefore(rPesq, pac); }
    if (rSel) rSel.classList.add('cps-oculto');
    pac.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.n) { sp.value = b.dataset.n; disparar(sp); trocar = false; atualizar(); try { st.focus(); } catch (x) {} return; }
      if (b.id === 'cps-mais') { todos = true; atualizar(); return; }
      if (b.id === 'cps-trocar') { trocar = true; atualizar(); try { pesq && pesq.focus(); } catch (x) {} return; }
      if (b.id === 'cps-proc') { var l = document.querySelector('#saidaInfo [data-proc]'); if (l) l.click(); return; }
    });
    // Data de saída: «Agora» e dias de internamento
    if (!$('cps-agora')) {
      var dw = document.createElement('div'); dw.className = 'cps-dwrap'; sd.parentNode.insertBefore(dw, sd); dw.appendChild(sd);
      var ag = document.createElement('button'); ag.type = 'button'; ag.className = 'cps-agora'; ag.id = 'cps-agora'; ag.textContent = 'Agora'; ag.title = 'Data e hora de agora';
      ag.addEventListener('click', function () { sd.value = agoraLocal(); disparar(sd); try { if (typeof updateObitoClassificacao === 'function') updateObitoClassificacao(); } catch (e) {} atualizar(); });
      dw.appendChild(ag);
      var di = document.createElement('div'); di.className = 'cps-dias'; di.id = 'cps-dias'; dw.parentNode.appendChild(di);
    }
    // Tipo de saída em cartões
    var tp = document.createElement('div'); tp.className = 'cps-tipos'; tp.id = 'cps-tipos';
    tp.innerHTML = TIPOS.filter(function (t) { return [].some.call(st.options, function (o) { return o.value === t.v; }); }).map(function (t) {
      return '<button type="button" class="cps-tp ' + t.c + '" data-v="' + esc(t.v) + '"><i>' + SVG[t.i] + '</i><span>' + esc(t.t) + '<small>' + esc(t.s) + '</small></span></button>';
    }).join('');
    st.classList.add('cps-oculto'); st.parentNode.insertBefore(tp, st.nextSibling);
    tp.addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (!b) return; st.value = b.dataset.v; disparar(st); atualizar(); });
    // Tipo de alta / transferência em botões
    var sc = document.createElement('div'); sc.className = 'cps-chips'; sc.id = 'cps-sub-chips';
    ss.classList.add('cps-oculto'); ss.parentNode.insertBefore(sc, ss.nextSibling); ligarChips(ss, sc);
    // Rodapé: resumo
    var pe = m.querySelector('.modal-footer');
    if (pe && !$('cps-fs')) {
      var fs = document.createElement('div'); fs.className = 'cps-fs'; fs.id = 'cps-fs';
      fs.innerHTML = '<div class="cps-av" id="cps-fav">+</div><div style="min-width:0"><b id="cps-fn">Escolha o doente</b><div class="cps-fd" id="cps-fd"></div></div>';
      pe.insertBefore(fs, pe.firstChild);
      var bt = pe.querySelector('.btn-primary');
      if (bt) [].forEach.call(bt.childNodes, function (n) { if (n.nodeType === 3 && /^\s*Registar\s*$/.test(n.textContent)) n.textContent = ' Registar saída '; });
    }
    // Teclado: Ctrl+Enter regista
    m.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); var b = m.querySelector('.modal-footer .btn-primary'); if (b) b.click(); }
    });
    return true;
  }

  // Serviço de destino (a linha é criada pela página quando se escolhe «entre serviços»)
  function destino() {
    var ts = $('fTransfServico'); if (!ts) return;
    var box = $('cps-dest');
    if (!box) { box = document.createElement('div'); box.className = 'cps-chips'; box.id = 'cps-dest'; ts.classList.add('cps-oculto'); ts.parentNode.insertBefore(box, ts.nextSibling); ligarChips(ts, box); }
    chipsDe(ts, box);
  }

  function rotuloSub(t) {
    t = String(t);
    if (/^Transferência entre serviços$/i.test(t)) return 'Entre serviços';
    if (/^Transferência para outro hospital$/i.test(t)) return 'Outro hospital';
    if (/^Alta Médica$/i.test(t)) return 'Alta médica';
    t = t.replace(/^Alta /, '').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function atualizar() {
    if (!montar()) return;
    var sp = $('fSaidaPaciente'), st = $('fTipoSaida'), ss = $('fSubtipo'), sd = $('fSaidaData');
    var p = porN(sp.value), pesq = $('searchSaidaPaciente'), rPesq = linhaDe(pesq);
    var internos = pacientes().filter(function (q) { return q.status === 'internado'; }).length;
    var sub = $('cps-sub'); if (sub) { try { sub.textContent = new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + internos + ' internado' + (internos === 1 ? '' : 's') + ' no serviço'; } catch (e) {} }
    // Doente
    // A pesquisa da página escolhe sozinha quando só há um resultado: enquanto se
    // escreve, a pesquisa fica à vista.
    var mostraLista = !p || trocar || (pesq && document.activeElement === pesq);
    if (rPesq) rPesq.classList.toggle('cps-oculto', !mostraLista);
    var card = $('cps-card');
    if (p) {
      var dd = dias(p.dataEntrada, sd.value || agoraLocal());
      // Nada fica oculto: os outros diagnósticos, a proveniência e quem registou
      // (que a caixa antiga mostrava) aparecem também no cartão.
      var outros = [];
      try { var oa = typeof p.outrosDiagnosticos === 'string' ? JSON.parse(p.outrosDiagnosticos || '[]') : (p.outrosDiagnosticos || []); outros = (Array.isArray(oa) ? oa : []).map(function (x) { return x && typeof x === 'object' ? { nome: x.nome || '', cid: x.cid || '' } : { nome: String(x || ''), cid: '' }; }).filter(function (x) { return String(x.nome).trim(); }); } catch (e) { outros = p.outrosDiagnosticos ? [{ nome: String(p.outrosDiagnosticos), cid: '' }] : []; }
      var extra = [p.proveniencia ? 'Proveniência: ' + p.proveniencia : '', p.registadoPor ? 'Registado por: ' + p.registadoPor + (p.registadoFuncao ? ' (' + p.registadoFuncao + ')' : '') : ''].filter(Boolean);
      var sig = [p.n, p.nome, p.nup, p.idade, p.genero, p.cama, p.dataEntrada, p.diagnostico, p.cid, JSON.stringify(outros), extra.join('|'), dd, !!document.querySelector('#saidaInfo [data-proc]')].join('|');
      if (card.__sig !== sig) {
        card.__sig = sig;
        card.innerHTML = '<div class="cps-card"><div class="cps-av">' + esc(iniciais(p.nome)) + '</div><div style="min-width:0"><b class="n">' + esc(p.nome) + '</b>' +
          '<div class="cps-d"><span>' + esc([p.nup ? 'NUP ' + p.nup : 'Sem NUP', p.genero, p.idade !== '' && p.idade != null ? p.idade + ' anos' : '', p.cama].filter(Boolean).join(' · ')) + '</span>' +
          '<span class="cps-pill">entrou ' + esc(fmt(p.dataEntrada)) + '</span>' + (dd != null ? '<span class="cps-pill">' + dd + ' dia' + (dd === 1 ? '' : 's') + ' internado</span>' : '') + '</div>' +
          '<div class="cps-d" style="margin-top:4px">' + (outros.length ? 'Diagnósticos de entrada: ' : 'Diagnóstico de entrada: ') + '<b style="color:inherit;font-weight:700">' + esc(p.diagnostico || '—') + '</b>' + (p.cid ? ' <span class="cps-cid">' + esc(p.cid) + '</span>' : '') +
            outros.map(function (o) { return '; <b style="color:inherit;font-weight:700">' + esc(o.nome) + '</b>' + (o.cid ? ' <span class="cps-cid">' + esc(o.cid) + '</span>' : ''); }).join('') + '</div>' +
          (extra.length ? '<div class="cps-d" style="margin-top:3px">' + esc(extra.join(' · ')) + '</div>' : '') + '</div>' +
          '<div class="cps-ac">' + (document.querySelector('#saidaInfo [data-proc]') ? '<button type="button" class="cps-b" id="cps-proc">' + SVG.proc + 'Processo</button>' : '') +
          '<button type="button" class="cps-b" id="cps-trocar">Trocar doente</button></div></div>';
      }
    } else if (card.__sig !== '') { card.__sig = ''; card.innerHTML = ''; }
    // Internados em botões (os que a pesquisa da página deixa na lista)
    var lista = $('cps-lista'), vazio = $('cps-vazio');
    if (mostraLista) {
      var ops = [].slice.call(sp.options).filter(function (o) { return o.value && String(o.value) !== String(p ? p.n : ''); });
      var vis = todos ? ops : ops.slice(0, LIM);
      var sigL = vis.map(function (o) { return o.value; }).join(',') + '|' + ops.length + '|' + todos;
      if (lista.__sig !== sigL) {
        lista.__sig = sigL;
        lista.innerHTML = vis.map(function (o) { var q = porN(o.value); return q ? '<button type="button" data-n="' + q.n + '">' + esc(q.nome) + (q.cama ? ' <small>· ' + esc(q.cama) + '</small>' : q.nup ? ' <small>· ' + esc(q.nup) + '</small>' : '') + '</button>' : ''; }).join('') +
          (ops.length > vis.length ? '<button type="button" class="mais" id="cps-mais">Mostrar todos (' + ops.length + ')</button>' : '');
      }
      vazio.hidden = ops.length > 0 || !!p;
    } else { if (lista.__sig !== 'x') { lista.__sig = 'x'; lista.innerHTML = ''; } vazio.hidden = true; }
    // Dias de internamento
    var di = $('cps-dias'); if (di) { var n = p ? dias(p.dataEntrada, sd.value) : null; di.innerHTML = p && sd.value && n != null ? '<b>' + n + '</b> dia' + (n === 1 ? '' : 's') + ' de internamento' : ''; }
    // Tipo, subtipo, destino
    [].forEach.call(document.querySelectorAll('#cps-tipos button'), function (b) { b.classList.toggle('on', b.dataset.v === st.value); });
    var rs = $('subtipoRow'); if (rs) rs.classList.toggle('cps-oculto', !st.value || st.value === 'Óbito');
    chipsDe(ss, $('cps-sub-chips'), rotuloSub);
    destino();
    // Rodapé
    var fn = $('cps-fn'); if (!fn) return;
    $('cps-fav').textContent = p ? iniciais(p.nome) : '+';
    fn.textContent = p ? p.nome : 'Escolha o doente';
    var falta = [];
    if (!p) falta.push('o doente');
    if (!sd.value) falta.push('a data de saída');
    if (!st.value) falta.push('o tipo de saída');
    else if (st.value !== 'Óbito' && !ss.value) falta.push(st.value === 'Transferência' ? 'para onde' : 'o tipo de alta');
    else if (st.value === 'Transferência' && ss.value === 'entre' && !(($('fTransfServico') || {}).value)) falta.push('o serviço de destino');
    var desc = '';
    if (st.value === 'Óbito') { var oc = ($('obitoClassificacaoInfo') || {}).textContent || ''; var mm = /Óbito\s*[<>]\s*48\s*h/i.exec(oc); desc = mm ? mm[0].replace(/\s+/g, ' ') : 'Óbito'; }
    else if (st.value === 'Transferência') { var ts = ($('fTransfServico') || {}).value; desc = ss.value === 'entre' ? (ts ? 'Transferência para ' + ts : 'Transferência entre serviços') : ss.value === 'hospital' ? 'Transferência para outro hospital' : 'Transferência'; }
    else if (st.value) desc = ss.value || 'Alta';
    var nd = p && sd.value ? dias(p.dataEntrada, sd.value) : null;
    var det = [desc, nd != null ? nd + ' dia' + (nd === 1 ? '' : 's') : ''].filter(Boolean).map(esc).join(' · ');
    $('cps-fd').innerHTML = (det ? '<span>' + det + '</span>' : '') + (falta.length ? '<span class="cps-falta">falta ' + esc(falta.length > 2 ? falta.slice(0, 2).join(', ') + '…' : falta.join(' e ')) + '</span>' : '<span class="cps-pronto">pronto a registar</span>');
  }

  // Ao abrir a janela: começa sem «Trocar doente» e com a lista curta
  function ligarAbrir() {
    var f = window.openModal; if (typeof f !== 'function') return false; if (f.__cps) return true;
    var w = function (id) {
      if (id === 'saidaModal') { trocar = false; todos = false; }
      var r = f.apply(this, arguments);
      if (id === 'saidaModal') { try { atualizar(); } catch (e) {} setTimeout(function () { try { atualizar(); } catch (e) {} }, 150); }
      return r;
    };
    Object.keys(f).forEach(function (k) { if (!(k in w)) w[k] = f[k]; });
    w.__cps = true; window.openModal = w; return true;
  }
  // Enquanto está aberta, acompanha as listas (a página e outros módulos mudam-nas)
  setInterval(function () { var m = $('saidaModal'); if (m && m.classList.contains('active')) { try { atualizar(); } catch (e) {} } }, 400);
  var n = 0, iv = setInterval(function () { n++; try { montar(); ligarAbrir(); } catch (e) {} if (n > 120) clearInterval(iv); }, 250);
})();
