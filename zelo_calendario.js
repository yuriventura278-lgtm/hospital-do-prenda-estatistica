// ── ZELO — Calendário bem visível para os campos de data ──
// O calendário do próprio navegador (Chrome/Edge) aparece em cinzento claro,
// sem contorno, e mistura-se com a página em alguns computadores. Este módulo
// mostra no seu lugar um calendário do ZELO: fundo branco, contorno, números
// grandes, hoje e o dia escolhido em destaque.
// Não muda nada do funcionamento: o campo continua a ser o mesmo <input
// type="date"> (pode-se escrever a data à mão), e ao escolher um dia o valor é
// posto no campo e são disparados os mesmos eventos (input e change) — as
// funções da página (ex.: onchange="mudarDataRegisto(this.value)") correm como antes.
// Respeita min/max do campo. Uso: <script src="zelo_calendario.js"></script>
(function () {
  'use strict';
  if (window.ZeloCalendario) return;
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var SEM = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(a, m, d) { return a + '-' + pad(m + 1) + '-' + pad(d); }
  function hojeISO() { var d = new Date(); return iso(d.getFullYear(), d.getMonth(), d.getDate()); }

  var css = document.createElement('style');
  css.textContent =
    '.zcal{position:fixed;z-index:2147483000;background:#fff;color:#0F1B2D;border:1px solid #C9D3E0;border-radius:14px;box-shadow:0 18px 48px -12px rgba(15,27,45,.45),0 2px 6px rgba(15,27,45,.12);padding:12px;width:330px;font:500 14px Inter,"Segoe UI",Arial,sans-serif;user-select:none}' +
    '.zcal-cab{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px}' +
    '.zcal-cab b{white-space:nowrap;font:800 15px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#0F1B2D;text-align:center;flex:1}' +
    '.zcal-nav{border:1px solid #D5DDE7;background:#F2F5F9;color:#0B5CAD;border-radius:9px;padding:6px 9px;font:700 12px Inter,Arial,sans-serif;cursor:pointer;white-space:nowrap}' +
    '.zcal-nav:hover{background:#E7F0FA;border-color:#0B5CAD}' +
    '.zcal-sem,.zcal-dias{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}' +
    '.zcal-sem span{text-align:center;font:800 11px Inter,Arial,sans-serif;color:#475569;padding:4px 0;text-transform:uppercase;letter-spacing:.03em}' +
    '.zcal-dias button{height:36px;border:0;border-radius:9px;background:#fff;color:#0F1B2D;font:700 14px Inter,Arial,sans-serif;cursor:pointer}' +
    '.zcal-dias button:hover{background:#E7F0FA;color:#0B5CAD}' +
    '.zcal-dias button.hoje{box-shadow:inset 0 0 0 2px #0B5CAD;color:#0B5CAD}' +
    '.zcal-dias button.sel{background:#0B5CAD;color:#fff;box-shadow:none}' +
    '.zcal-dias button:disabled{color:#C0C8D2;cursor:not-allowed;background:#fff}' +
    '.zcal-dias i{height:36px}' +
    '.zcal-pe{display:flex;justify-content:space-between;margin-top:10px;padding-top:10px;border-top:1px solid #E3E6EA}' +
    '.zcal-pe button{border:1px solid #D5DDE7;background:#fff;color:#0F1B2D;border-radius:9px;padding:7px 14px;font:700 13px Inter,Arial,sans-serif;cursor:pointer}' +
    '.zcal-pe button.pri{background:#0B5CAD;border-color:#0B5CAD;color:#fff}' +
    'html[data-zelo-theme="dark"] .zcal{background:#111A2B;color:#E6ECF5;border-color:#2A3A55}' +
    'html[data-zelo-theme="dark"] .zcal-cab b{color:#E6ECF5}html[data-zelo-theme="dark"] .zcal-sem span{color:#94A3B8}' +
    'html[data-zelo-theme="dark"] .zcal-dias button{background:#111A2B;color:#E6ECF5}html[data-zelo-theme="dark"] .zcal-dias button:hover{background:#16263C;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] .zcal-dias button.sel{background:#5B9BE0;color:#0B1220}html[data-zelo-theme="dark"] .zcal-dias button:disabled{color:#3B4A63;background:#111A2B}' +
    'html[data-zelo-theme="dark"] .zcal-nav,html[data-zelo-theme="dark"] .zcal-pe button{background:#16213A;border-color:#2A3A55;color:#E6ECF5}html[data-zelo-theme="dark"] .zcal-pe button.pri{background:#5B9BE0;color:#0B1220}' +
    'html[data-zelo-theme="dark"] .zcal-pe{border-color:#22304A}';
  (document.head || document.documentElement).appendChild(css);

  var aberto = null; // { el, inp, ano, mes }
  function fechar() { if (aberto) { aberto.el.remove(); aberto = null; } }
  function desenhar() {
    var a = aberto; if (!a) return;
    var sel = a.inp.value, hoje = hojeISO(), min = a.inp.min || '', max = a.inp.max || '';
    var primeiro = new Date(a.ano, a.mes, 1), nDias = new Date(a.ano, a.mes + 1, 0).getDate(), vazio = (primeiro.getDay() + 6) % 7;
    var h = '<div class="zcal-cab"><button type="button" class="zcal-nav" data-zcal="ant" aria-label="Mês anterior">Anterior</button><b>' + MESES[a.mes] + ' de ' + a.ano + '</b><button type="button" class="zcal-nav" data-zcal="seg" aria-label="Mês seguinte">Seguinte</button></div>' +
      '<div class="zcal-sem">' + SEM.map(function (s) { return '<span>' + s + '</span>'; }).join('') + '</div><div class="zcal-dias">';
    for (var i = 0; i < vazio; i++) h += '<i></i>';
    for (var d = 1; d <= nDias; d++) {
      var v = iso(a.ano, a.mes, d), fora = (min && v < min) || (max && v > max);
      h += '<button type="button" data-dia="' + v + '"' + (fora ? ' disabled' : '') + ' class="' + (v === sel ? 'sel' : '') + (v === hoje ? ' hoje' : '') + '" aria-label="' + d + ' de ' + MESES[a.mes] + '">' + d + '</button>';
    }
    h += '</div><div class="zcal-pe"><button type="button" data-zcal="fechar">Fechar</button><button type="button" class="pri" data-zcal="hoje"' + ((min && hoje < min) || (max && hoje > max) ? ' disabled' : '') + '>Hoje</button></div>';
    a.el.innerHTML = h;
  }
  function posicionar() {
    if (!aberto) return;
    var r = aberto.inp.getBoundingClientRect(), w = 330, hgt = aberto.el.offsetHeight || 360;
    var x = Math.min(Math.max(8, r.left), window.innerWidth - w - 8), y = r.bottom + 6;
    if (y + hgt > window.innerHeight - 8 && r.top - hgt - 6 > 8) y = r.top - hgt - 6;
    aberto.el.style.left = x + 'px'; aberto.el.style.top = Math.max(8, y) + 'px';
  }
  function escolher(inp, v) {
    inp.value = v;
    inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    fechar(); try { inp.focus(); } catch (e) {}
  }
  function abrir(inp) {
    if (inp.disabled || inp.readOnly) return;
    fechar();
    var base = /^\d{4}-\d{2}-\d{2}$/.test(inp.value) ? inp.value : (inp.max && hojeISO() > inp.max ? inp.max : hojeISO());
    var el = document.createElement('div'); el.className = 'zcal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Escolher data');
    aberto = { el: el, inp: inp, ano: +base.slice(0, 4), mes: +base.slice(5, 7) - 1 };
    document.body.appendChild(el); desenhar(); posicionar();
    el.addEventListener('mousedown', function (e) { e.preventDefault(); });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled || !aberto) return;
      if (b.dataset.dia) return escolher(aberto.inp, b.dataset.dia);
      var k = b.dataset.zcal;
      if (k === 'ant') { aberto.mes--; if (aberto.mes < 0) { aberto.mes = 11; aberto.ano--; } desenhar(); }
      else if (k === 'seg') { aberto.mes++; if (aberto.mes > 11) { aberto.mes = 0; aberto.ano++; } desenhar(); }
      else if (k === 'hoje') escolher(aberto.inp, hojeISO());
      else if (k === 'fechar') fechar();
    });
  }
  function eData(t) { return t && t.tagName === 'INPUT' && t.type === 'date' && !t.hasAttribute('data-zcal-nativo'); }
  // Clique no campo (ou no ícone): abre o calendário do ZELO em vez do do navegador.
  document.addEventListener('click', function (e) {
    if (eData(e.target)) { e.preventDefault(); abrir(e.target); return; }
    if (aberto && !aberto.el.contains(e.target)) fechar();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && aberto) { fechar(); return; }
    // Alt+↓ / F4 (atalhos do calendário do navegador) também abrem o do ZELO
    if (eData(e.target) && ((e.altKey && e.key === 'ArrowDown') || e.key === 'F4')) { e.preventDefault(); abrir(e.target); }
  }, true);
  window.addEventListener('resize', posicionar);
  window.addEventListener('scroll', function () { if (aberto) posicionar(); }, true);
  // Código da página que chama showPicker() num campo de data também abre o do ZELO.
  try {
    var orig = HTMLInputElement.prototype.showPicker;
    if (typeof orig === 'function') HTMLInputElement.prototype.showPicker = function () { if (eData(this)) return abrir(this); return orig.apply(this, arguments); };
  } catch (e) {}
  window.ZeloCalendario = { abrir: abrir, fechar: fechar };
})();
