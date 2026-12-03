// ── ZELO — Controlo de Pacientes: janela «Novo Paciente» melhorada ──
// Partilhado pelas páginas de Controlo de Pacientes (proposta aprovada).
// • Três blocos — Identificação, Internamento e Clínico — com os passos no topo.
// • Data de nascimento OPCIONAL: se for preenchida, a idade é calculada sozinha
//   (à data de entrada); se não, escreve-se a idade diretamente, como antes.
// • Género e Proveniência em botões (um clique). As listas originais continuam
//   na página (escondidas) e são elas que guardam o valor: as funções da
//   página e dos outros módulos funcionam como antes.
// • Campos obrigatórios em falta assinalados no próprio campo.
// • Rascunho guardado neste computador enquanto se escreve: se a página fechar
//   ou a rede falhar, ao abrir de novo a janela o que foi escrito volta.
//   É apagado quando a entrada é registada (ou em «Descartar»).
// • Botão «Registar entrada».
// Não muda nenhum campo existente nem apaga dados: só move os campos da janela
// para os blocos e acrescenta p.dataNascimento (texto AAAA-MM-DD) ao registo
// novo quando a data é preenchida.
(function () {
  'use strict';
  if (window.__zeloCpNovo) return; window.__zeloCpNovo = true;
  function $(id) { return document.getElementById(id); }
  function pacientes() { try { return (typeof data !== 'undefined' && data && Array.isArray(data.patients)) ? data.patients : []; } catch (e) { return []; } }
  function aviso(msg, tipo) { try { if (typeof showFeedback === 'function') showFeedback(msg, tipo || 'error'); } catch (e) {} }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function disparar(el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }

  var css = document.createElement('style');
  css.textContent =
    '.cpv-passos{display:flex;gap:6px;padding:10px 22px;background:#F2F5F9;border-bottom:1px solid #E3E6EA}' +
    '.cpv-passos button{flex:1;display:flex;align-items:center;gap:8px;border:0;background:none;padding:4px 0;font:700 13px Inter,Arial,sans-serif;color:#64748B;cursor:pointer;text-align:left}' +
    '.cpv-passos em{font-style:normal;width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;border:2px solid #CBD5E1;font-size:11px;color:#64748B;flex:none}' +
    '.cpv-passos .ok em{background:#15803D;border-color:#15803D;color:#fff}.cpv-passos .at{color:#0B5CAD}.cpv-passos .at em{background:#0B5CAD;border-color:#0B5CAD;color:#fff}' +
    '.cpv-bl{border:1px solid #E3E6EA;border-radius:14px;padding:14px 16px 6px;margin:0 0 14px;background:#fff}' +
    '.cpv-bl>h3{display:flex;align-items:center;gap:8px;margin:0 0 12px;font:800 15px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#0F1B2D}' +
    '.cpv-bl>h3 em{font-style:normal;width:22px;height:22px;border-radius:50%;background:#0B5CAD;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:12px}' +
    '.cpv-g{display:grid;gap:0 12px;align-items:start}.cpv-g>.field{min-width:0}' +
    '.cpv-g2{grid-template-columns:2fr 1fr}.cpv-g4{grid-template-columns:1.1fr .8fr 1.5fr 1.2fr}.cpv-gi{grid-template-columns:1fr 1.4fr}' +
    '.cpv-bl .form-row{margin-bottom:0}' +
    '.cpv-oculto{display:none!important}' +
    '.cpv-chips{display:flex;flex-wrap:wrap;gap:6px}.cpv-chips small{width:100%;font:700 11px Inter,Arial,sans-serif;color:#64748B;margin-top:4px}' +
    '.cpv-chips button{border:1px solid #CBD5E1;background:#fff;color:#0F1B2D;border-radius:999px;padding:8px 13px;font:700 13px Inter,Arial,sans-serif;cursor:pointer}' +
    '.cpv-chips.cpv-gen button{flex:1;border-radius:10px;padding:10px 8px}' +
    '.cpv-chips button:hover{border-color:#0B5CAD;color:#0B5CAD}.cpv-chips button.on{background:#0B5CAD;border-color:#0B5CAD;color:#fff}' +
    '.cpv-dica{font-size:12px;color:#64748B;margin-top:4px;line-height:1.35}' +
    '.cpv-opc{text-transform:none;font-weight:500;color:#94A3B8;letter-spacing:0}' +
    'input.cpv-auto{background:#F2F7FD!important;color:#0B5CAD!important;font-weight:700}' +
    '.field.cpv-erro input,.field.cpv-erro select,.field.cpv-erro .cpv-chips button{border-color:#DC2626!important}.field.cpv-erro input{background:#FEF2F2}' +
    '.cpv-msg{color:#B91C1C;font:700 12px Inter,Arial,sans-serif;margin-top:4px}' +
    '.cpv-rasc{margin-right:auto;font:700 12px Inter,Arial,sans-serif;color:#15803D;display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
    '.cpv-rasc button{border:0;background:none;color:#B91C1C;font:700 12px Inter,Arial,sans-serif;text-decoration:underline;cursor:pointer;padding:0}' +
    '@media(max-width:700px){#novoModal .modal-footer{flex-wrap:wrap}.cpv-rasc{width:100%;margin:0 0 4px}.cpv-rasc:empty{display:none}.cpv-g2,.cpv-g4,.cpv-gi{grid-template-columns:1fr}.cpv-passos{padding:8px 12px}.cpv-passos button{font-size:12px}.cpv-bl{padding:12px 12px 4px}}' +
    'html[data-zelo-theme="dark"] .cpv-passos{background:#16213A;border-color:#22304A}html[data-zelo-theme="dark"] .cpv-bl{background:#111A2B;border-color:#22304A}' +
    'html[data-zelo-theme="dark"] .cpv-bl>h3{color:#E6ECF5}html[data-zelo-theme="dark"] .cpv-chips button{background:#16213A;border-color:#2A3A55;color:#E6ECF5}' +
    'html[data-zelo-theme="dark"] .cpv-chips button.on{background:#5B9BE0;border-color:#5B9BE0;color:#0B1220}html[data-zelo-theme="dark"] input.cpv-auto{background:#16263C!important;color:#93C5FD!important}' +
    'html[data-zelo-theme="dark"] .field.cpv-erro input{background:#2A1620}html[data-zelo-theme="dark"] .cpv-passos .at{color:#93C5FD}';
  (document.head || document.documentElement).appendChild(css);

  var OBRIG = [
    ['fNome', 'Falta o nome.', 1], ['fNUP', 'Falta o NUP.', 1], ['fIdade', 'Falta a idade (ou a data de nascimento).', 1], ['fGenero', 'Escolha o género.', 1],
    ['fDataEntrada', 'Falta a data e hora de entrada.', 2], ['fDiagnostico', 'Falta o diagnóstico de entrada.', 3]
  ];
  var CAMPOS = ['fNome', 'fNUP', 'fDataNasc', 'fIdade', 'fGenero', 'fCama', 'fDataEntrada', 'fProveniencia', 'fDiagnostico', 'fCid'];
  function campo(id) { var e = $(id); return e && e.closest('.field'); }

  // ── Botões (género / proveniência) ligados à lista original ──
  function chips(sel, classe) {
    var box = document.createElement('div'); box.className = 'cpv-chips ' + (classe || '');
    function desenhar() {
      var h = '';
      [].slice.call(sel.children).forEach(function (c) {
        if (c.tagName === 'OPTGROUP') {
          h += '<small>' + c.label + '</small>';
          [].slice.call(c.children).forEach(function (o) { if (o.tagName === 'OPTION' && o.value) h += '<button type="button" data-v="' + o.value.replace(/"/g, '&quot;') + '">' + o.textContent + '</button>'; });
        } else if (c.tagName === 'OPTION' && c.value) h += '<button type="button" data-v="' + c.value.replace(/"/g, '&quot;') + '">' + c.textContent + '</button>';
      });
      box.innerHTML = h; sincronizar();
    }
    function sincronizar() { [].forEach.call(box.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.v === sel.value); }); }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b) return;
      // Género é obrigatório (fica sempre um); a proveniência pode ficar vazia (clicar de novo tira).
      sel.value = (b.dataset.v === sel.value && !sel.required) ? '' : b.dataset.v;
      disparar(sel); sincronizar();
    });
    sel.addEventListener('change', sincronizar);
    sel.classList.add('cpv-oculto'); sel.parentNode.insertBefore(box, sel.nextSibling);
    desenhar();
    return { sincronizar: sincronizar };
  }

  // ── Data de nascimento → idade ──
  function anos(dn, ref) {
    var a = dn.split('-').map(Number), r = ref.split('-').map(Number);
    var n = r[0] - a[0]; if (r[1] < a[1] || (r[1] === a[1] && r[2] < a[2])) n--; return n;
  }
  function calcIdade() {
    var dn = $('fDataNasc'), id = $('fIdade'), dica = $('cpv-idade-dica'); if (!dn || !id) return;
    var v = dn.value, ref = String(($('fDataEntrada') || {}).value || '').slice(0, 10) || hojeISO();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      if (id.readOnly && id.classList.contains('cpv-auto')) { id.readOnly = false; id.classList.remove('cpv-auto'); }
      if (dica) dica.textContent = 'Escreva a idade, ou preencha a data de nascimento e é calculada sozinha.';
      return;
    }
    var n = anos(v, ref);
    if (n < 0 || n > 130) { if (dica) dica.textContent = 'A data de nascimento não está certa (depois da entrada ou demasiado antiga).'; return; }
    if (String(id.value) !== String(n)) { id.value = n; disparar(id); }
    id.readOnly = true; id.classList.add('cpv-auto');
    if (dica) dica.textContent = 'Calculada pela data de nascimento. Para escrever à mão, apague a data.';
  }

  // ── Montagem (uma vez) e arrumação dos campos (a cada abertura) ──
  var g = null, p = null, bl = {}, montado = false;
  function montar() {
    var m = $('novoModal'), corpo = m && m.querySelector('.modal-body');
    if (!corpo || !$('fNome') || !$('fIdade') || !$('fGenero') || !$('fDiagnostico')) return false;
    if (montado) return true; montado = true;
    // Passos
    var passos = document.createElement('div'); passos.className = 'cpv-passos'; passos.id = 'cpv-passos';
    passos.innerHTML = '<button type="button" data-b="1"><em>1</em>Identificação</button><button type="button" data-b="2"><em>2</em>Internamento</button><button type="button" data-b="3"><em>3</em>Clínico</button>';
    corpo.parentNode.insertBefore(passos, corpo);
    passos.addEventListener('click', function (e) { var b = e.target.closest('button[data-b]'); if (b && bl[b.dataset.b]) try { bl[b.dataset.b].scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (x) {} });
    // Blocos
    var wrap = document.createElement('div'); wrap.id = 'cpv-wrap';
    wrap.innerHTML =
      '<section class="cpv-bl" data-b="1"><h3><em>1</em>Identificação</h3><div class="cpv-g cpv-g2" data-z="1a"></div><div class="cpv-g cpv-g4" data-z="1b"></div></section>' +
      '<section class="cpv-bl" data-b="2"><h3><em>2</em>Internamento</h3><div class="cpv-g cpv-gi" data-z="2a"></div><div data-z="2b"></div></section>' +
      '<section class="cpv-bl" data-b="3"><h3><em>3</em>Clínico</h3><div data-z="3a"></div></section>';
    [1, 2, 3].forEach(function (i) { bl[i] = wrap.querySelector('[data-b="' + i + '"]'); });
    var ref = $('cpn-procura') || corpo.querySelector('.cpu-modal-tag');
    corpo.insertBefore(wrap, ref ? ref.nextSibling : corpo.firstChild);
    // Data de nascimento (opcional)
    var fi = campo('fIdade');
    var dnF = document.createElement('div'); dnF.className = 'field';
    dnF.innerHTML = '<label for="fDataNasc">Data de nascimento <span class="cpv-opc">(opcional)</span></label><input type="date" id="fDataNasc" autocomplete="off">';
    var dn = dnF.querySelector('input'); dn.max = hojeISO();
    dn.addEventListener('input', calcIdade); dn.addEventListener('change', calcIdade);
    var de = $('fDataEntrada'); if (de) { de.addEventListener('change', calcIdade); de.addEventListener('input', calcIdade); }
    var dica = document.createElement('div'); dica.className = 'cpv-dica'; dica.id = 'cpv-idade-dica'; fi.appendChild(dica);
    fi.parentNode.insertBefore(dnF, fi);
    var lbl = fi.querySelector('label'); if (lbl && !/anos/i.test(lbl.textContent)) lbl.firstChild.textContent = 'Idade (anos) ';
    // Botões
    try { var sg = $('fGenero'); sg.required = true; g = chips(sg, 'cpv-gen'); } catch (e) { $('fGenero').classList.remove('cpv-oculto'); }
    try { var sp = $('fProveniencia'); if (sp) p = chips(sp, 'cpv-prov'); } catch (e) { $('fProveniencia').classList.remove('cpv-oculto'); }
    // Erros no próprio campo: desaparecem ao corrigir
    corpo.addEventListener('input', limparErro, true); corpo.addEventListener('change', limparErro, true);
    // Rascunho + passos
    corpo.addEventListener('input', function () { agendarRascunho(); passosEstado(); });
    corpo.addEventListener('change', function () { agendarRascunho(); passosEstado(); });
    // Rodapé
    var pe = m.querySelector('.modal-footer');
    if (pe) {
      var r = document.createElement('div'); r.className = 'cpv-rasc'; r.id = 'cpv-rasc'; pe.insertBefore(r, pe.firstChild);
      var bt = pe.querySelector('.btn-primary');
      if (bt) [].forEach.call(bt.childNodes, function (n) { if (n.nodeType === 3 && /Criar/.test(n.textContent)) n.textContent = ' Registar entrada '; });
    }
    calcIdade();
    return true;
  }
  function mover(el, zona) { if (el && zona && el.parentNode !== zona) zona.appendChild(el); }
  function arrumar() {
    if (!montar()) return;
    var corpo = $('novoModal').querySelector('.modal-body'), wrap = $('cpv-wrap');
    var z = function (k) { return wrap.querySelector('[data-z="' + k + '"]'); };
    mover(campo('fNome'), z('1a')); mover(campo('fNUP'), z('1a'));
    mover($('fDataNasc').closest('.field'), z('1b')); mover(campo('fIdade'), z('1b')); mover(campo('fGenero'), z('1b')); mover(campo('fCama'), z('1b'));
    mover(campo('fDataEntrada'), z('2a')); mover(campo('fProveniencia'), z('2a')); mover($('cpf-novo'), z('2b'));
    // Clínico: a linha do diagnóstico (com o CID) e TUDO o que vem a seguir na janela
    // (mais diagnósticos, alergias e o que outros módulos acrescentarem) — nada fica escondido.
    var dl = campo('fDiagnostico'), linha = dl && dl.parentNode;
    if (linha && linha.parentNode === corpo) mover(linha, z('3a'));
    else if (dl && !z('3a').contains(dl)) mover(dl, z('3a'));
    var resto = [].slice.call(corpo.children).filter(function (c) {
      return c !== wrap && c.id !== 'cpn-procura' && !c.classList.contains('cpu-modal-tag') && !(c.classList.contains('form-row') && !c.children.length);
    });
    resto.forEach(function (c) { if (c.compareDocumentPosition(wrap) & Node.DOCUMENT_POSITION_PRECEDING) mover(c, z('3a')); });
    // Linhas originais que ficaram vazias (os campos passaram para os blocos)
    [].forEach.call(corpo.querySelectorAll(':scope > .form-row'), function (r) { if (!r.children.length) r.classList.add('cpv-oculto'); else r.classList.remove('cpv-oculto'); });
    if (g) g.sincronizar(); if (p) p.sincronizar();
    calcIdade(); passosEstado();
  }

  // ── Passos ──
  function cheio(id) { var e = $(id); return !!(e && String(e.value || '').trim()); }
  function passosEstado() {
    var b = document.querySelectorAll('#cpv-passos button'); if (!b.length) return;
    var ok = { 1: true, 2: true, 3: true };
    OBRIG.forEach(function (o) { if (!cheio(o[0])) ok[o[2]] = false; });
    var atual = ok[1] ? (ok[2] ? (ok[3] ? 0 : 3) : 2) : 1;
    [].forEach.call(b, function (x) { var i = +x.dataset.b; x.classList.toggle('ok', ok[i] && i !== atual); x.classList.toggle('at', i === atual); x.querySelector('em').textContent = ok[i] && i !== atual ? '✓' : i; });
  }

  // ── Erros no campo ──
  function limparErro(e) {
    var f = e.target && e.target.closest && e.target.closest('.field'); if (!f || !f.classList.contains('cpv-erro')) return;
    f.classList.remove('cpv-erro'); var m = f.querySelector('.cpv-msg'); if (m) m.remove();
  }
  function marcar(id, msg) {
    var f = campo(id); if (!f) return;
    f.classList.add('cpv-erro'); var m = f.querySelector('.cpv-msg');
    if (!m) { m = document.createElement('div'); m.className = 'cpv-msg'; f.appendChild(m); }
    m.textContent = msg;
  }
  function validar() {
    [].forEach.call(document.querySelectorAll('#novoModal .cpv-msg'), function (m) { m.remove(); });
    [].forEach.call(document.querySelectorAll('#novoModal .cpv-erro'), function (f) { f.classList.remove('cpv-erro'); });
    var falta = [];
    OBRIG.forEach(function (o) { if (!cheio(o[0])) { marcar(o[0], o[1]); falta.push(o[0]); } });
    var id = $('fIdade'), n = id && String(id.value).trim() !== '' ? Number(id.value) : null;
    if (n != null && (isNaN(n) || n < 0 || n > 130)) { marcar('fIdade', 'A idade tem de ser um número de 0 a 130.'); falta.push('fIdade'); }
    var dn = $('fDataNasc'), ent = String(($('fDataEntrada') || {}).value || '').slice(0, 10);
    if (dn && dn.value && ((ent && dn.value > ent) || dn.value > hojeISO())) { marcar('fDataNasc', 'A data de nascimento não pode ser depois da entrada.'); falta.push('fDataNasc'); }
    if (falta.length) { var f = $(falta[0]); try { (campo(falta[0]) || f).scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
    return falta.length;
  }

  // ── Rascunho neste computador ──
  function chaveR() {
    var u = ''; try { if (/uci/.test(location.pathname)) u = localStorage.getItem('zeloCpUciUnidade') || ''; } catch (e) {}
    return 'zelo_cp_rascunho:' + (location.pathname.split('/').pop() || 'cp') + (u ? ':' + u : '');
  }
  function hora(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function rodape(html) { var r = $('cpv-rasc'); if (r) r.innerHTML = html || ''; }
  var tR = null, aRestaurar = false;
  function agendarRascunho() { if (aRestaurar) return; clearTimeout(tR); tR = setTimeout(guardarRascunho, 500); }
  function guardarRascunho() {
    var m = $('novoModal'); if (!m || !m.classList.contains('active')) return;
    var v = {}, algo = false;
    CAMPOS.forEach(function (id) { var e = $(id); if (e) { v[id] = e.value; if (id !== 'fDataEntrada' && String(e.value || '').trim()) algo = true; } });
    try {
      if (!algo) { localStorage.removeItem(chaveR()); rodape(''); return; }
      var t = Date.now(); localStorage.setItem(chaveR(), JSON.stringify({ t: t, v: v }));
      rodape('Rascunho guardado neste computador · ' + hora(t));
    } catch (e) {}
  }
  function apagarRascunho() { clearTimeout(tR); try { localStorage.removeItem(chaveR()); } catch (e) {} rodape(''); }
  function restaurarRascunho() {
    if (cheio('fNome') || cheio('fNUP')) return;
    var r = null; try { r = JSON.parse(localStorage.getItem(chaveR()) || 'null'); } catch (e) {}
    if (!r || !r.v) { rodape(''); return; }
    if (Date.now() - (r.t || 0) > 12 * 3600 * 1000) { apagarRascunho(); return; }
    aRestaurar = true;
    CAMPOS.forEach(function (id) { var e = $(id); if (e && r.v[id] != null && r.v[id] !== '') { e.value = r.v[id]; disparar(e); } });
    aRestaurar = false;
    rodape('Rascunho recuperado (escrito às ' + hora(r.t) + ') <button type="button" id="cpv-descartar">Descartar</button>');
    var b = $('cpv-descartar');
    if (b) b.addEventListener('click', function () {
      CAMPOS.forEach(function (id) { var e = $(id); if (e && id !== 'fDataEntrada') { e.value = ''; disparar(e); } });
      try { if (typeof todayISO === 'function') { $('fDataEntrada').value = todayISO(); disparar($('fDataEntrada')); } } catch (e) {}
      apagarRascunho(); arrumar();
    });
  }

  // ── Ligações às funções da página ──
  function copiar(de, para) { Object.keys(de).forEach(function (k) { if (!(k in para)) para[k] = de[k]; }); }
  function ligarAdd() {
    var f = window.addPaciente; if (typeof f !== 'function') return false; if (f.__cpv) return true;
    var w = function () {
      var m = $('novoModal'), aberta = m && m.classList.contains('active');
      if (aberta && validar()) { aviso('Preencha os campos assinalados a vermelho.', 'error'); passosEstado(); return; }
      var dn = aberta ? String(($('fDataNasc') || {}).value || '') : '', antes = pacientes().length;
      var r = f.apply(this, arguments);
      try {
        var l = pacientes();
        if (l.length > antes) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(dn)) { l.slice(antes).forEach(function (q) { if (!q.dataNascimento) q.dataNascimento = dn; }); if (typeof saveData === 'function') saveData(); }
          apagarRascunho();
          var d = $('fDataNasc'); if (d) d.value = '';
          calcIdade(); if (g) g.sincronizar(); if (p) p.sincronizar(); passosEstado();
        }
      } catch (e) {}
      return r;
    };
    copiar(f, w); w.__cpv = true; window.addPaciente = w; return true;
  }
  function ligarAbrir() {
    var f = window.openModal; if (typeof f !== 'function') return false; if (f.__cpv) return true;
    var w = function (id) {
      var r = f.apply(this, arguments);
      if (id === 'novoModal') { try { arrumar(); restaurarRascunho(); arrumar(); } catch (e) {} setTimeout(function () { try { arrumar(); } catch (e) {} }, 400); }
      return r;
    };
    copiar(f, w); w.__cpv = true; window.openModal = w; return true;
  }
  // Enquanto a janela está aberta, os botões acompanham as listas (outros módulos
  // preenchem-nas, p.ex. o regresso de um doente pelo processo clínico).
  setInterval(function () {
    var m = $('novoModal'); if (!m || !m.classList.contains('active')) return;
    if (g) g.sincronizar(); if (p) p.sincronizar();
  }, 500);

  // Os outros módulos também envolvem addPaciente/openModal: verifica-se durante
  // algum tempo que este fica por fora (valida antes de tudo e abre depois de tudo).
  var n = 0, iv = setInterval(function () {
    n++; try { montar(); ligarAdd(); ligarAbrir(); } catch (e) {}
    if (n > 120) clearInterval(iv);
  }, 250);
})();
