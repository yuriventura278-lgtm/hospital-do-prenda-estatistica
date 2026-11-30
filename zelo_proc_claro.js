// ── ZELO — Procedimentos de Enfermagem: design «Claro Clínico» ──
// Proposta aprovada: título grande, data com ‹ › e dia da semana, Exportar PDF,
// 4 indicadores (turno dia, turno noite, total do dia, procedimentos com
// registo), pesquisa de procedimento, tabela Dia | Noite | Total com caixas
// neutras e total em azul, barra fixa com «Guardar registo»; no telemóvel,
// um cartão por procedimento.
// Só aspeto e arrumação: as caixas, os IDs e as funções da página não mudam,
// e todas as linhas continuam à vista (a pesquisa só filtra enquanto se escreve).
(function () {
  'use strict';
  if (window.__zeloProcClaro) return;
  window.__zeloProcClaro = true;
  var L = 'html:not([data-zelo-theme="dark"])';
  var IC = {
    sol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    lua: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    soma: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 4H6l6 8-6 8h12"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    busca: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>'
  };
  var css = [
    // ── menu lateral: letra normal, item ativo em pílula ──
    'body.zpc #sidebar .nav-item .ni-label,body.zpc .nav-item .ni-label{text-transform:none !important;font-family:Inter,"Segoe UI",Arial,sans-serif !important;font-size:13.5px !important;font-weight:500 !important;letter-spacing:0 !important;line-height:1.3 !important}',
    '.sb-sec{font:700 10.5px Inter,Arial,sans-serif !important;letter-spacing:.12em !important}',
    '.nav-item{border-radius:10px !important;margin:2px 10px !important;padding:9px 12px !important;border-left:0 !important}',
    L + ' .nav-item.active{background:#E8F1FB !important;color:#0B4F94 !important;box-shadow:inset 3px 0 0 #0B5CAD !important}',
    L + ' .nav-item.active .ni-label{font-weight:700 !important;color:#0B4F94 !important}',
    // ── título e linha da data ──
    '.zpc-tit{font:800 28px/1.2 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.01em;margin:0 0 10px}',
    L + ' .zpc-tit{color:#0F1B2D}',
    '.zp-data{display:flex !important;align-items:center;gap:8px !important;background:none !important;border:0 !important;box-shadow:none !important;padding:0 !important;margin:0 0 18px !important}',
    '.zp-data .zp-rot{display:none !important}',
    '.zpc-nav{width:38px;height:38px;border-radius:10px;border:1px solid #D5DDE7;background:#fff;color:#4A5A70;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;font:600 18px Inter,sans-serif;flex:none}',
    '.zpc-nav:hover{border-color:#0B5CAD;color:#0B5CAD}',
    '.zp-data .zdp-btn{height:38px !important;border-radius:10px !important;border:1px solid #D5DDE7 !important;background:#fff !important;font:600 14px Inter,sans-serif !important;color:#0F1B2D !important;padding:0 14px !important}',
    '.zp-data .date-disp{font:500 15px Inter,sans-serif !important;color:#4A5A70 !important;margin-left:4px}',
    '.zpc-pdf{margin-left:auto;display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px;border-radius:10px;border:1px solid #D5DDE7;background:#fff;color:#0F1B2D;font:600 14px Inter,sans-serif;cursor:pointer}',
    '.zpc-pdf svg{width:17px;height:17px}.zpc-pdf:hover{border-color:#0B5CAD;color:#0B5CAD}',
    // ── cabeçalho da secção: o nome passa a título; o resto fica ──
    '.spec-hdr{border:0 !important;margin:0 0 6px !important;padding:0 !important;min-height:0}',
    '.spec-hdr .spec-hdr-icon,.spec-hdr > div:not(.spec-totals){display:none !important}',
    '.zpc-solo .spec-hdr h2{display:none}',
    // página Geral (vários serviços): o nome do serviço aberto fica à vista
    'body.zpc:not(.zpc-solo) .spec-hdr > div:not(.spec-totals){display:block !important}',
    'body.zpc:not(.zpc-solo) .spec-hdr p{display:none !important}',
    'body.zpc:not(.zpc-solo) .spec-hdr h2{font:700 19px "Plus Jakarta Sans",Inter,sans-serif !important;margin:0 0 6px !important}',
    // ── indicadores ──
    '.zpc-kpis{display:grid !important;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:0 0 18px !important}',
    '.zpc-kpis .tot-box,.zpc-kpi{display:flex !important;align-items:center;gap:14px;text-align:left !important;background:#fff !important;border:1px solid #E6EBF1 !important;border-radius:14px !important;padding:16px 18px !important;box-shadow:0 1px 2px rgba(15,27,45,.04)}',
    '.zpc-kpis .tot-box{flex-direction:row-reverse;justify-content:flex-end}',
    '.zpc-kpis .tot-box .tot-lbl{display:flex;flex-direction:column;font:500 13px Inter,sans-serif !important;color:#4A5A70 !important;text-transform:none !important;letter-spacing:0 !important}',
    '.zpc-kpis .tot-box .tot-lbl .svc-icon{display:none}',
    '.zpc-kpis .tot-val,.zpc-kpi b{font:800 28px/1.1 "Plus Jakarta Sans",Inter,sans-serif !important;color:#0F1B2D !important}',
    '.zpc-kpis .tot-box{display:grid !important;grid-template-columns:44px 1fr;grid-template-rows:auto auto;column-gap:14px}',
    '.zpc-kpis .tot-box::before,.zpc-kpi i{content:"";grid-row:1 / span 2;width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-style:normal}',
    '.zpc-kpis .tot-box .tot-val{grid-column:2;grid-row:1;justify-self:start;text-align:left !important}.zpc-kpis .tot-box .tot-lbl{grid-column:2;grid-row:2;justify-self:start;text-align:left !important;align-items:flex-start}',
    '.zpc-kpi b,.zpc-kpi span{justify-self:start;text-align:left}',
    '.zpc-kpis .tot-box.day::before{background:#FEF3E2 url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23D97706\' stroke-width=\'2\' stroke-linecap=\'round\'%3E%3Ccircle cx=\'12\' cy=\'12\' r=\'4\'/%3E%3Cpath d=\'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4\'/%3E%3C/svg%3E") center/22px no-repeat}',
    '.zpc-kpis .tot-box.night::before{background:#EEEAFE url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%234F46E5\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z\'/%3E%3C/svg%3E") center/22px no-repeat}',
    '.zpc-kpis .tot-box.grand::before{background:#E8F1FB url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%230B5CAD\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M18 4H6l6 8-6 8h12\'/%3E%3C/svg%3E") center/22px no-repeat}',
    '.zpc-kpi{display:grid !important;grid-template-columns:44px 1fr;column-gap:14px}',
    '.zpc-kpi i{background:#E7F6EC;color:#15803D}.zpc-kpi i svg{width:22px;height:22px}',
    '.zpc-kpi span{grid-column:2;font:500 13px Inter,sans-serif;color:#4A5A70}',
    // ── barra de pesquisa e seleção ──
    '.sel-toolbar{background:#fff !important;border:1px solid #E6EBF1 !important;border-bottom:0 !important;border-radius:14px 14px 0 0 !important;padding:12px 14px !important;margin:0 !important;display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
    '.zpc-busca{flex:1 1 260px;position:relative;display:flex}',
    '.zpc-busca svg{position:absolute;left:12px;top:11px;width:18px;height:18px;color:#7A889C}',
    '.zpc-busca input{width:100%;height:40px;border:1px solid #D5DDE7;border-radius:10px;padding:0 12px 0 38px;font:500 14px Inter,sans-serif;background:#fff;color:#0F1B2D}',
    '.zpc-busca input:focus{outline:none;border-color:#0B5CAD;box-shadow:0 0 0 3px #E8F1FB}',
    '.sel-toolbar .btn-sel{height:36px !important;border-radius:10px !important;font:600 13px Inter,sans-serif !important;text-transform:none !important;letter-spacing:0 !important}',
    '.zpc-nada{padding:18px;text-align:center;color:#7A889C;font:500 13.5px Inter,sans-serif}',
    // ── tabela ──
    '.sel-toolbar + .card{border-radius:0 0 14px 14px !important;border:1px solid #E6EBF1 !important;border-top:0 !important;padding:0 !important;overflow:hidden;box-shadow:0 1px 2px rgba(15,27,45,.04) !important}',
    '.proc-table-head,.proc-row{grid-template-columns:1fr 150px 150px 120px !important}',
    '.sel-mode .proc-table-head,.sel-mode .proc-row{grid-template-columns:34px 1fr 150px 150px 120px !important}',
    '.proc-table-head{background:#F7F9FB !important;border-top:1px solid #E6EBF1;border-bottom:1px solid #E6EBF1 !important;padding:12px 4px !important}',
    '.proc-table-head span{font:700 11.5px Inter,sans-serif !important;letter-spacing:.06em !important;text-transform:uppercase !important;justify-content:center}',
    '.proc-table-head .ph-name{padding-left:16px;color:#7A889C !important}',
    '.proc-table-head .ph-dia{color:#C2410C !important}.proc-table-head .ph-noite{color:#4F46E5 !important}.proc-table-head .ph-total{color:#4A5A70 !important}',
    '.proc-row{min-height:56px;border-bottom:1px solid #EEF2F6 !important;padding:0 4px}',
    L + ' .proc-row:nth-child(even){background:#FBFCFE !important}',
    '.proc-name{font:400 15px Inter,"Segoe UI",sans-serif !important;color:#0F1B2D !important;padding:8px 8px 8px 16px !important}',
    '.proc-name .proc-num{color:#7A889C;margin-right:6px}',
    // caixas neutras (sem cores de turno)
    '.proc-cell input[type=number]{max-width:96px !important;height:40px !important;border:1px solid #D5DDE7 !important;border-radius:10px !important;background:#fff !important;font:700 16px Inter,sans-serif !important;color:#0F1B2D !important;text-align:center;box-shadow:none !important}',
    '.proc-cell input[type=number]:focus{outline:none !important;border-color:#0B5CAD !important;box-shadow:0 0 0 3px #E8F1FB !important}',
    // bloqueado depois de Guardar: cinzento, sem cursor de escrita (clicar em Editar para alterar)
    '.proc-cell input[type=number][readonly],.proc-cell input.locked-field{background:#F1F4F8 !important;color:#4A5A70 !important;border-color:#E3E8EF !important;cursor:not-allowed !important;opacity:1 !important}',
    'html[data-zelo-theme="dark"] .proc-cell input[type=number][readonly]{background:#1A2436 !important;color:#B4C0D0 !important}',
    '.proc-total-val{min-width:58px;height:34px;padding:0 10px;border-radius:9px;background:#E8F1FB;color:#0B4F94 !important;font:800 16px Inter,sans-serif !important;display:inline-flex;align-items:center;justify-content:center}',
    '.proc-total-val.zpc-zero{background:#F3F5F8;color:#9AA6B6 !important}',
    // totais do fim da tabela e notas
    '.total-bar{border-top:1px solid #E6EBF1;background:#F7F9FB !important;padding:12px 16px !important;gap:10px}',
    '.total-bar .t-box{border-radius:10px !important;border:1px solid #E6EBF1 !important;background:#fff !important}',
    '.notes-area{border-radius:14px !important;border:1px solid #E6EBF1 !important}',
    '.notes-area textarea{border-radius:10px !important;border:1px solid #D5DDE7 !important;font:400 14px Inter,sans-serif !important}',
    // ── barra fixa de guardar ──
    '.save-bar{min-height:64px;background:rgba(255,255,255,.96) !important;backdrop-filter:blur(8px);border-top:1px solid #E6EBF1 !important;box-shadow:0 -10px 30px -22px rgba(15,27,45,.35)}',
    '.save-bar .btn-save{height:44px !important;padding:0 22px !important;border-radius:12px !important;background:#0B5CAD !important;color:#fff !important;border:0 !important;font:700 14.5px Inter,sans-serif !important;text-transform:none !important;letter-spacing:0 !important;box-shadow:0 8px 18px -10px rgba(11,92,173,.75) !important}',
    '.save-bar .btn-save:hover{background:#0B4F94 !important}',
    '.save-bar .save-status{font:500 13px Inter,sans-serif !important;color:#4A5A70 !important}',
    'html[data-zelo-theme="dark"] .save-bar{background:rgba(17,26,43,.96) !important}',
    // ── telemóvel: um cartão por procedimento ──
    '@media(max-width:768px){',
    '.zpc-tit{font-size:22px}.zpc-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.zpc-kpis .tot-val,.zpc-kpi b{font-size:22px !important}',
    '.spec-totals.zpc-kpis{display:grid !important}',
    '.zpc-pdf{display:none}',
    '.proc-table-head{display:none !important}',
    '.proc-row,.sel-mode .proc-row{grid-template-columns:1fr 1fr !important;grid-template-areas:"nome total" "dia noite" !important;column-gap:10px;row-gap:8px;padding:12px 14px !important}',
    '.zpc-kpis .tot-box,.zpc-kpi{grid-template-columns:36px 1fr !important;padding:12px !important;column-gap:10px !important}.zpc-kpis .tot-box::before,.zpc-kpi i{width:36px !important;height:36px !important;background-size:18px !important}',
    '.proc-row .proc-chk-cell{display:none}',
    '.proc-name{grid-area:nome;padding:0 !important;font-size:15px !important}',
    '.proc-row .proc-cell:nth-of-type(3){grid-area:dia}.proc-row .proc-cell:nth-of-type(4){grid-area:noite}.proc-row .proc-cell:nth-of-type(5){grid-area:total;align-items:flex-end}',
    '.proc-row .proc-cell{padding:0 !important;flex-direction:row !important;gap:8px}',
    '.proc-row .proc-cell:nth-of-type(3)::before,.proc-row .proc-cell:nth-of-type(4)::before{content:"";width:18px;height:18px;flex:none;background:center/18px no-repeat}',
    '.proc-row .proc-cell:nth-of-type(3)::before{background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23C2410C\' stroke-width=\'2\' stroke-linecap=\'round\'%3E%3Ccircle cx=\'12\' cy=\'12\' r=\'4\'/%3E%3Cpath d=\'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4\'/%3E%3C/svg%3E")}',
    '.proc-row .proc-cell:nth-of-type(4)::before{background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%234F46E5\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z\'/%3E%3C/svg%3E")}',
    '.proc-row .proc-cell input[type=number]{max-width:none !important;flex:1;height:42px !important}',
    '.proc-total-val{background:none !important;border:0 !important;height:auto;padding:0;min-width:0;font-size:15px !important;justify-self:end}',
    '.proc-row .proc-cell:nth-of-type(5){justify-self:end}',
    '.proc-total-val.zpc-zero{background:none}',
    '}',
    '@media(max-width:1100px) and (min-width:769px){.proc-table-head,.proc-row{grid-template-columns:1fr 110px 110px 90px !important}.zpc-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}'
  ].join('\n');

  function addDia(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function mudarDia(n) {
    var i = document.getElementById('regDate'); if (!i || !i.value) return;
    i.value = addDia(i.value, n);
    ['input', 'change'].forEach(function (t) { i.dispatchEvent(new Event(t, { bubbles: true })); });
  }
  function contar(sec) {
    var rows = sec.querySelectorAll('.proc-row'), com = 0;
    Array.prototype.forEach.call(rows, function (r) {
      var t = r.querySelector('.proc-total-val'), v = t ? parseFloat(String(t.textContent).replace(/\s/g, '').replace(',', '.')) || 0 : 0;
      if (t) t.classList.toggle('zpc-zero', !v);
      if (v) com++;
    });
    var k = sec.querySelector('.zpc-kpi b'); if (k) k.textContent = com + ' de ' + rows.length;
  }
  function prepararSeccao(sec) {
    if (sec.__zpc) return; var hdr = sec.querySelector('.spec-hdr'), tb = sec.querySelector('.sel-toolbar'), tot = sec.querySelector('.spec-totals');
    if (!tb && hdr) { var cd = sec.querySelector('.card'); if (cd) { tb = document.createElement('div'); tb.className = 'sel-toolbar zpc-so-busca'; cd.parentNode.insertBefore(tb, cd); } }
    if (!hdr || !tb || !tot) return; sec.__zpc = true;
    // indicadores: os mesmos 3 totais (mesmos IDs, a página continua a atualizá-los) + procedimentos com registo
    tot.classList.add('zpc-kpis');
    var k = document.createElement('div'); k.className = 'zpc-kpi'; k.innerHTML = '<i>' + IC.ok + '</i><b>0</b><span>Procedimentos com registo</span>';
    tot.appendChild(k);
    Array.prototype.forEach.call(tot.querySelectorAll('.tot-lbl'), function (l) { l.innerHTML = l.innerHTML.replace(/Turno Dia/i, 'Turno dia').replace(/Turno Noite/i, 'Turno noite').replace(/∑?\s*Total\b.*$/i, 'Total do dia'); });
    hdr.parentNode.insertBefore(tot, tb);
    // pesquisa de procedimento (filtra só enquanto se escreve)
    var b = document.createElement('label'); b.className = 'zpc-busca'; b.innerHTML = IC.busca + '<input type="search" placeholder="Procurar procedimento…" autocomplete="off" aria-label="Procurar procedimento">';
    tb.insertBefore(b, tb.firstChild);
    var nada = document.createElement('div'); nada.className = 'zpc-nada'; nada.hidden = true; nada.textContent = 'Nenhum procedimento com esse nome.';
    var grid = sec.querySelector('[id^="grid-unified-"]'); if (grid) grid.parentNode.insertBefore(nada, grid.nextSibling);
    var inp = b.querySelector('input');
    inp.addEventListener('input', function () {
      var q = inp.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), vis = 0;
      Array.prototype.forEach.call(sec.querySelectorAll('.proc-row'), function (r) {
        var n = (r.querySelector('.proc-name') || r).textContent.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        var ok = !q || n.indexOf(q) >= 0; r.style.display = ok ? '' : 'none'; if (ok) vis++;
      });
      nada.hidden = !(q && !vis);
    });
    // o cadeado e o botão de editar (quando existem) ficam na barra da pesquisa
    ['.spec-lock-badge', '.btn-edit-spec'].forEach(function (q) { var e = hdr.querySelector(q); if (e) tb.appendChild(e); });
    contar(sec);
    sec.addEventListener('input', function () { setTimeout(function () { contar(sec); }, 30); });
    if (window.MutationObserver && grid) new MutationObserver(function () { contar(sec); }).observe(grid, { subtree: true, childList: true, characterData: true });
  }
  function aplicar() {
    var main = document.querySelector('.main-content'), secs = document.getElementById('spec-sections');
    if (!main || !secs) return false;
    if (!document.getElementById('zpc-estilos')) { var st = document.createElement('style'); st.id = 'zpc-estilos'; st.textContent = css; document.head.appendChild(st); }
    document.body.classList.add('zpc');
    var lista = secs.querySelectorAll(':scope > .section');
    if (lista.length === 1) document.body.classList.add('zpc-solo');
    // título: o nome do serviço (página Geral: «Procedimentos de Enfermagem — Geral»)
    var dt = main.querySelector('.zp-data');
    if (!dt) return false;
    if (!document.querySelector('.zpc-tit')) {
      var h2 = secs.querySelector('.spec-hdr h2'), t = document.createElement('h1'); t.className = 'zpc-tit';
      var pag = document.querySelector('.zc-pag b');
      t.textContent = lista.length === 1 && h2 ? h2.textContent.trim() : (pag ? pag.textContent.trim() : 'Procedimentos de Enfermagem');
      main.insertBefore(t, dt);
      // ‹ data ›   dia da semana   ·   Exportar PDF
      var hd = dt.querySelector('.hdr-date');
      var ant = document.createElement('button'); ant.type = 'button'; ant.className = 'zpc-nav'; ant.setAttribute('aria-label', 'Dia anterior'); ant.textContent = '‹'; ant.onclick = function () { mudarDia(-1); };
      var seg = document.createElement('button'); seg.type = 'button'; seg.className = 'zpc-nav'; seg.setAttribute('aria-label', 'Dia seguinte'); seg.textContent = '›'; seg.onclick = function () { mudarDia(1); };
      if (hd) { dt.insertBefore(ant, hd); hd.parentNode.insertBefore(seg, hd.nextSibling); }
      if (typeof window.exportPDF === 'function') { var p = document.createElement('button'); p.type = 'button'; p.className = 'zpc-pdf'; p.innerHTML = IC.pdf + 'Exportar PDF'; p.onclick = function () { window.exportPDF(); }; dt.appendChild(p); }
    }
    Array.prototype.forEach.call(lista, prepararSeccao);
    var bs = document.querySelector('.save-bar .btn-save'); if (bs && !bs.__zpc) { bs.__zpc = true; var tx = Array.prototype.filter.call(bs.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); })[0]; if (tx) tx.textContent = ' Guardar registo'; }
    return true;
  }
  // espera pela arrumação de zelo_proc_layout.js (data no topo) antes de aplicar
  var n = 0; (function tentar() { if (aplicar() || ++n > 60) return; setTimeout(tentar, 150); })();
})();
