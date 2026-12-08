// ── ZELO — Secretaria Geral com o design do Controlo de Pacientes ──
// Só muda o aspeto: faixa azul com data/hora e indicadores, secções numeradas,
// campos e botões como nas janelas do Controlo de Pacientes, e pesquisa + filtros
// por tipo na lista «Documentos do Dia». Não grava nem apaga nada: os indicadores
// só LEEM os registos (getDocs/getConfig) e os filtros só escondem cartões no ecrã
// enquanto o utilizador os escolhe («Todos» por omissão).
(function () {
  if (window.__zeloSecLayout) return;
  window.__zeloSecLayout = true;

  var css = [
    ':root{--sgx-a:#0B5CAD;--sgx-a2:#094A8C;--sgx-tint:#E8F1FB;--sgx-ring:#CFE0F3;--sgx-sf:#fff;--sgx-br:#E3E8F0;--sgx-tx:#0F1B2D;--sgx-mut:#64748B;--sgx-campo:#F8FAFC}',
    'html.dark,html[data-zelo-theme="dark"]{--sgx-tint:#14304F;--sgx-ring:#24496F;--sgx-sf:#111A2B;--sgx-br:#24324A;--sgx-tx:#E5ECF5;--sgx-mut:#9AA8BC;--sgx-campo:#0F1828}',
    // Faixa azul (como a do Controlo de Pacientes)
    '.sgx-faixa{display:flex;align-items:center;gap:18px;flex-wrap:wrap;background:linear-gradient(120deg,#0B5CAD 0%,#1673C7 55%,#0E9F9A 135%);color:#fff;border-radius:16px;padding:18px 22px;margin-bottom:16px;box-shadow:0 6px 18px rgba(11,92,173,.18)}',
    '.sgx-esq{flex:1 1 260px;min-width:0}',
    '.sgx-eyebrow{font:700 .66rem Inter,Arial,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#CFE3F8}',
    '.sgx-tit{font:800 1.2rem "Plus Jakarta Sans",Inter,Arial,sans-serif;margin:3px 0 2px;line-height:1.25}',
    '.sgx-hora{font:600 .95rem "JetBrains Mono",ui-monospace,Consolas,monospace;color:#fff;opacity:.95}',
    '.sgx-kpis{display:flex;flex-wrap:wrap}',
    '.sgx-k{padding:2px 16px;border-left:1px solid rgba(255,255,255,.22);text-align:center;min-width:86px}',
    '.sgx-k b{display:block;font:700 1.45rem "JetBrains Mono",ui-monospace,Consolas,monospace;line-height:1.15}',
    '.sgx-k small{display:block;font:700 .58rem Inter,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#DCEAF8;margin-top:3px}',
    '.sgx-k.c7 b{color:#FDBA74}.sgx-k.c6 b{color:#FECACA}.sgx-k.c1 b{color:#fff}.sgx-k.c2 b{color:#A5F3FC}.sgx-k.c3 b{color:#FCD34D}.sgx-k.c4 b{color:#6EE7B7}.sgx-k.c5 b{color:#fff}',
    // O título antigo e o «Próximo nº» passam para a faixa (continuam na página, escondidos)
    '.sgx-on .section > .page-header,.sgx-on .section > .sg-topo,.sgx-on .section > .num-preview{display:none !important}',
    // Secções numeradas
    '.sgx-on .section .card{background:var(--sgx-sf) !important;border:1px solid var(--sgx-br) !important;border-radius:14px !important;padding:0 !important;box-shadow:0 1px 2px rgba(15,23,42,.04) !important;overflow:hidden}',
    '.sgx-on .section .card > .card-title{margin:0 !important;padding:13px 16px !important;border-bottom:1px dashed var(--sgx-br);font:800 .9rem Inter,"Segoe UI",Arial,sans-serif !important;text-transform:none !important;letter-spacing:0 !important;color:var(--sgx-tx) !important;display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.sgx-on .section .card > .card-title .ct-right{font:600 .72rem Inter,Arial,sans-serif;color:var(--sgx-mut)}',
    '.sgx-on .section .card > :not(.card-title){margin-left:16px;margin-right:16px}',
    '.sgx-on .section .card > :not(.card-title):last-child{margin-bottom:16px}',
    '.sgx-on .section .card > .card-title + *{margin-top:14px}',
    '.sgx-n{width:26px;height:26px;border-radius:8px;background:var(--sgx-a);color:#fff;display:inline-flex;align-items:center;justify-content:center;font:700 .78rem Inter,Arial,sans-serif;flex-shrink:0}',
    // Campos como nas janelas do Controlo de Pacientes
    '.sgx-on .field-group{gap:7px !important}',
    '.sgx-on .field-group > label.urg-toggle{font:700 .92rem Inter,"Segoe UI",Arial,sans-serif !important;text-transform:none !important;letter-spacing:0 !important;color:#B91C1C !important}',
    'html.dark .sgx-on .field-group > label.urg-toggle{color:#FCA5A5 !important}',
    '.sgx-on .field-group > label{font:700 .68rem Inter,"Segoe UI",Arial,sans-serif !important;text-transform:uppercase;letter-spacing:.08em;color:var(--sgx-mut) !important}',
    '.sgx-on .field-group input:not([type=file]):not([type=checkbox]):not([type=radio]),.sgx-on .field-group select{height:46px;box-sizing:border-box;border:1.5px solid #D5DEEA !important;border-radius:11px !important;background:var(--sgx-campo) !important;padding:0 14px !important;font:500 .93rem Inter,"Segoe UI",Arial,sans-serif !important;color:var(--sgx-tx) !important}',
    '.sgx-on .field-group textarea{border:1.5px solid #D5DEEA !important;border-radius:11px !important;background:var(--sgx-campo) !important;padding:12px 14px !important;font:500 .93rem Inter,Arial,sans-serif !important}',
    '.sgx-on .field-group input[type=file]{border:1.5px dashed #C5D3E4 !important;border-radius:11px !important;background:var(--sgx-campo) !important;padding:10px 12px !important}',
    '.sgx-on .field-group input:focus,.sgx-on .field-group select:focus,.sgx-on .field-group textarea:focus{outline:none;border-color:var(--sgx-a) !important;background:var(--sgx-sf) !important;box-shadow:0 0 0 4px rgba(11,92,173,.14) !important}',
    'html.dark .sgx-on .field-group input,html.dark .sgx-on .field-group select,html[data-zelo-theme="dark"] .sgx-on .field-group input,html[data-zelo-theme="dark"] .sgx-on .field-group select{border-color:#2A3A52 !important}',
    // Botões
    '.sgx-on .section .btn{border-radius:10px !important;text-transform:none !important;letter-spacing:0 !important;font-weight:700 !important}',
    '.sgx-on .section .btn-primary{background:var(--sgx-a) !important;background-image:none !important;border:1px solid var(--sgx-a) !important;color:#fff !important;box-shadow:0 3px 10px rgba(11,92,173,.22) !important;height:44px;padding:0 20px !important}',
    '.sgx-on .section .btn-primary:hover{background:var(--sgx-a2) !important}',
    '.sgx-on .section .btn-outline{background:var(--sgx-sf) !important;color:var(--sgx-a) !important;border:1px solid var(--sgx-ring) !important}',
    '.sgx-on .section > .card .card-title + .form-grid ~ div > .btn-outline{height:44px;padding:0 20px !important}',
    '.sgx-on .section .btn-outline:hover{background:var(--sgx-tint) !important}',
    // Pesquisa e filtros por tipo (como «No Serviço» do Controlo de Pacientes)
    '.sgx-barra{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px}',
    '.sgx-busca{flex:1 1 220px;display:flex;align-items:center;gap:9px;border:1.5px solid #D5DEEA;border-radius:12px;background:var(--sgx-sf);padding:0 12px;height:42px}',
    '.sgx-busca svg{width:17px;height:17px;color:var(--sgx-mut);flex-shrink:0}',
    '.sgx-busca input{border:0 !important;outline:none;background:transparent !important;height:40px;flex:1;min-width:0;font:500 .88rem Inter,Arial,sans-serif;color:var(--sgx-tx);padding:0 !important;box-shadow:none !important}',
    '.sgx-chips{display:flex;gap:6px;flex-wrap:wrap}',
    '.sgx-chip{border:1px solid var(--sgx-br);background:var(--sgx-sf);color:var(--sgx-tx);border-radius:999px;padding:6px 11px;font:700 .74rem Inter,Arial,sans-serif;cursor:pointer;white-space:nowrap}',
    '.sgx-chip i{font-style:normal;font-family:"JetBrains Mono",ui-monospace,monospace;margin-left:5px;opacity:.75}',
    '.sgx-chip.on{background:#0F766E;border-color:#0F766E;color:#fff}',
    '.sgx-chip-urg{border-color:#FECACA;color:#B91C1C}.sgx-chip-urg.on{background:#DC2626;border-color:#DC2626;color:#fff}',
    '.sgx-escondido{display:none !important}',
    '.sgx-vazio{padding:14px 2px;color:var(--sgx-mut);font-size:.85rem}',
    // Telemóvel: o menu lateral abre por cima com o botão «Menu do serviço» (como no Controlo de Pacientes)
    '.sgx-abrir{display:none}',
    '@media(max-width:900px){',
    '  .sgx-on .layout{display:block}',
    '  .sgx-on .sidebar{position:fixed !important;left:calc(-1 * var(--sidebar-w, 236px) - 12px);top:0 !important;height:100vh !important;transition:left .22s;z-index:2147483000;overflow-y:auto}',
    '  .sgx-on .sidebar.sgx-aberto{left:0;box-shadow:8px 0 24px rgba(0,0,0,.18)}',
    '  .sgx-fundo{position:fixed;inset:0;background:rgba(8,14,32,.35);z-index:2147482999;display:none}.sgx-fundo.sgx-aberto{display:block}',
    '  .sgx-abrir{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--sgx-ring);background:var(--sgx-sf);color:var(--sgx-a);border-radius:10px;padding:9px 14px;font:700 .82rem Inter,Arial,sans-serif;margin-bottom:12px;cursor:pointer}',
    '  .sgx-abrir svg{width:16px;height:16px}',
    '  .sgx-on .main{padding:14px 14px 30px !important}',
    '  .sgx-abrir{margin-top:6px}',
    '  .sgx-on .form-grid{grid-template-columns:1fr !important}.sgx-on .form-grid .span2{grid-column:auto !important}',
    '}',
    // Lembrete: urgentes parados há mais de 24 h e prazos ultrapassados
    '.sgx-lembrete{border:1.5px solid #FCA5A5;background:#FEF2F2;color:#7F1D1D;border-radius:14px;padding:12px 16px;margin-bottom:16px;display:flex;gap:12px;align-items:flex-start}',
    '.sgx-lembrete.prazo{border-color:#FDBA74;background:#FFF7ED;color:#7C2D12}',
    '.sgx-lembrete svg{width:22px;height:22px;flex-shrink:0;color:#DC2626;margin-top:1px}.sgx-lembrete.prazo svg{color:#EA580C}',
    '.sgx-lembrete b.t{display:block;font:800 .9rem Inter,Arial,sans-serif;margin-bottom:4px}',
    '.sgx-lembrete ul{margin:0;padding-left:18px;font-size:.84rem;line-height:1.55}',
    '.sgx-lembrete .sgx-l-acoes{margin-left:auto;display:flex;gap:6px;flex-shrink:0}',
    '.sgx-lembrete button{border-radius:9px;padding:7px 12px;font:700 .78rem Inter,Arial,sans-serif;cursor:pointer;border:1px solid #DC2626;background:#DC2626;color:#fff;white-space:nowrap}',
    '.sgx-lembrete.prazo button{border-color:#EA580C;background:#EA580C}',
    '.sgx-lembrete button.sgx-l-fechar{background:transparent;color:inherit;border-color:currentColor;opacity:.7}',
    'html.dark .sgx-lembrete{background:rgba(220,38,38,.1);border-color:rgba(220,38,38,.45);color:#FECACA}',
    'html.dark .sgx-lembrete.prazo{background:rgba(234,88,12,.1);border-color:rgba(234,88,12,.45);color:#FED7AA}',
    '@media(max-width:700px){.sgx-lembrete{flex-wrap:wrap}.sgx-lembrete .sgx-l-acoes{margin-left:0;width:100%}}',
    '@media(max-width:700px){.sgx-faixa{padding:16px}.sgx-kpis{width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:10px 0}.sgx-k{border-left:0;padding:0 4px}.sgx-k b{font-size:1.2rem}}'
  ].join('\n');

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  // Indicadores: só leitura dos registos que a página já guarda.
  function indicadores() {
    var docs = []; try { docs = typeof window.getDocs === 'function' ? window.getDocs() : []; } catch (e) {}
    var h = hojeISO(), m = h.slice(0, 7), prox = '—';
    try { var c = window.getConfig(); prox = window.fmtNum(c.numAtual, c.ano); } catch (e) {}
    return {
      hoje: docs.filter(function (d) { return d.data === h; }).length,
      mes: docs.filter(function (d) { return String(d.data || '').slice(0, 7) === m; }).length,
      pend: docs.filter(function (d) { return !d.despacho; }).length,
      urg: docs.filter(function (d) { return d.urgente && !d.despacho; }).length,
      venc: docs.filter(function (d) { return d.prazo && !d.despacho && d.prazo < h; }).length,
      desp: docs.filter(function (d) { return d.despacho; }).length,
      prox: prox
    };
  }
  var faixas = [];
  function atualizarFaixas() {
    var k = indicadores(), agora = new Date();
    var dt = String(agora.getDate()).padStart(2, '0') + '/' + String(agora.getMonth() + 1).padStart(2, '0') + '/' + agora.getFullYear() + ' — ' + agora.toTimeString().slice(0, 8);
    faixas.forEach(function (f) {
      f.querySelector('.sgx-hora').textContent = dt;
      f.querySelector('[data-k=hoje]').textContent = k.hoje;
      f.querySelector('[data-k=mes]').textContent = k.mes;
      f.querySelector('[data-k=pend]').textContent = k.pend;
      f.querySelector('[data-k=urg]').textContent = k.urg;
      f.querySelector('[data-k=venc]').textContent = k.venc;
      f.querySelector('[data-k=desp]').textContent = k.desp;
      f.querySelector('[data-k=prox]').textContent = k.prox;
    });
  }

  // Lembrete (só leitura): urgentes por despachar há mais de 24 h desde a entrada
  // (data + hora do registo) e documentos com o prazo de resposta ultrapassado.
  // «Fechar» esconde o aviso até à próxima vez que a página abrir — os documentos não mudam.
  var fechados = {};
  function horasParado(d) {
    var t = new Date(String(d.data || '') + 'T' + (/^\d\d:\d\d$/.test(d.hora || '') ? d.hora : '00:00') + ':00').getTime();
    return isNaN(t) ? 0 : (Date.now() - t) / 36e5;
  }
  function quanto(hh) { return hh >= 48 ? Math.floor(hh / 24) + ' dia(s)' : Math.floor(hh) + ' h'; }
  function lembretes() {
    var docs = []; try { docs = window.getDocs(); } catch (e) { return; }
    var h = hojeISO(), fmt = function (d) { try { return window.fmtNum(d.numProcesso, d.ano); } catch (e) { return '—'; } };
    var urg = docs.filter(function (d) { return d.urgente && !d.despacho && horasParado(d) >= 24; }).sort(function (a, b) { return horasParado(b) - horasParado(a); });
    var venc = docs.filter(function (d) { return d.prazo && !d.despacho && d.prazo < h; }).sort(function (a, b) { return a.prazo < b.prazo ? -1 : 1; });
    var ic = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';
    var lista = function (l, txt) { return '<ul>' + l.slice(0, 5).map(function (d) { return '<li><b>' + esc(fmt(d)) + '</b> — ' + esc(d.instituicao || '') + ' · ' + txt(d) + '</li>'; }).join('') + (l.length > 5 ? '<li>… e mais ' + (l.length - 5) + '</li>' : '') + '</ul>'; };
    var html = '';
    if (urg.length && !fechados.urg) html += '<div class="sgx-lembrete" data-l="urg">' + ic + '<div><b class="t">' + urg.length + ' documento(s) urgente(s) por despachar há mais de 24 horas</b>' +
      lista(urg, function (d) { return 'parado há ' + quanto(horasParado(d)); }) + '</div><div class="sgx-l-acoes"><button type="button" data-ir="1">Ir para o Despacho</button><button type="button" class="sgx-l-fechar" data-fechar="urg" title="Esconder este aviso até voltar a abrir a página">Fechar</button></div></div>';
    if (venc.length && !fechados.venc) html += '<div class="sgx-lembrete prazo" data-l="venc">' + ic + '<div><b class="t">' + venc.length + ' documento(s) com o prazo de resposta ultrapassado</b>' +
      lista(venc, function (d) { var n = Math.round((new Date(h + 'T12:00:00') - new Date(d.prazo + 'T12:00:00')) / 864e5); return 'prazo ' + d.prazo.split('-').reverse().join('/') + ' (há ' + n + ' dia(s))'; }) +
      '</div><div class="sgx-l-acoes"><button type="button" data-ir="1">Ir para o Despacho</button><button type="button" class="sgx-l-fechar" data-fechar="venc" title="Esconder este aviso até voltar a abrir a página">Fechar</button></div></div>';
    faixas.forEach(function (f) {
      var cx = f.nextElementSibling && f.nextElementSibling.classList.contains('sgx-lembretes') ? f.nextElementSibling : null;
      if (!cx) { cx = el('div', 'sgx-lembretes'); f.parentNode.insertBefore(cx, f.nextSibling); }
      if (cx.__h !== html) { cx.innerHTML = html; cx.__h = html; }
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.sgx-lembrete button'); if (!b) return;
    if (b.dataset.fechar) { fechados[b.dataset.fechar] = true; lembretes(); return; }
    if (b.dataset.ir && typeof window.showSection === 'function') {
      var nav = document.querySelector('.nav-item[data-section="sec-despacho"]');
      if (nav) nav.click(); else window.showSection('sec-despacho');
      var fl = document.getElementById('desp-filter-data'); if (fl && fl.value && typeof window.showAllPending === 'function') window.showAllPending();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  // Pesquisa + filtros por tipo numa lista de cartões de documentos.
  function ligarFiltros(card, listaId) {
    var lista = document.getElementById(listaId);
    if (!lista || card.querySelector('.sgx-barra')) return;
    var barra = el('div', 'sgx-barra',
      '<label class="sgx-busca"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>' +
      '<input type="search" placeholder="Procurar por nº de processo, instituição, assunto…" aria-label="Procurar documentos"></label><div class="sgx-chips"></div>');
    lista.parentNode.insertBefore(barra, lista);
    var vazio = el('div', 'sgx-vazio sgx-escondido', 'Nenhum documento corresponde à pesquisa.');
    lista.parentNode.insertBefore(vazio, lista.nextSibling);
    var inp = barra.querySelector('input'), chips = barra.querySelector('.sgx-chips'), tipo = '';
    function tipoDo(c) { var b = c.querySelector('.doc-type,.doc-tipo,.badge'); return b ? b.textContent.trim() : ''; }
    function cartoes() { return Array.prototype.filter.call(lista.children, function (c) { return !c.classList.contains('no-data'); }); }
    function aplicar() {
      var q = inp.value.trim().toLowerCase(), vis = 0, cs = cartoes();
      cs.forEach(function (c) {
        var ok = (!q || c.textContent.toLowerCase().indexOf(q) > -1) && (!tipo || (tipo === '\u0001urg' ? c.classList.contains('doc-urgente') : c.textContent.indexOf(tipo) > -1));
        c.classList.toggle('sgx-escondido', !ok); if (ok) vis++;
      });
      vazio.classList.toggle('sgx-escondido', !(cs.length && !vis));
    }
    function desenharChips() {
      var cont = {}, tot = 0, urg = 0, docs = []; try { docs = window.getDocs(); } catch (e) {}
      var nav = document.getElementById('input-data-nav'), d = nav ? nav.value : '';
      docs.filter(function (x) { return listaId !== 'today-list' || x.data === d; }).forEach(function (x) { cont[x.tipoDoc] = (cont[x.tipoDoc] || 0) + 1; tot++; if (x.urgente) urg++; });
      if (tipo === '\u0001urg' ? !urg : (tipo && !cont[tipo])) tipo = '';
      chips.innerHTML = '<button type="button" class="sgx-chip' + (tipo ? '' : ' on') + '" data-t="">Todos<i>' + tot + '</i></button>' +
        (urg ? '<button type="button" class="sgx-chip sgx-chip-urg' + (tipo === '\u0001urg' ? ' on' : '') + '" data-t="\u0001urg">Urgentes<i>' + urg + '</i></button>' : '') +
        Object.keys(cont).sort().map(function (t) { return '<button type="button" class="sgx-chip' + (tipo === t ? ' on' : '') + '" data-t="' + esc(t) + '">' + esc(t) + '<i>' + cont[t] + '</i></button>'; }).join('');
      aplicar();
    }
    chips.addEventListener('click', function (e) { var b = e.target.closest('.sgx-chip'); if (!b) return; tipo = b.dataset.t; desenharChips(); });
    inp.addEventListener('input', aplicar);
    new MutationObserver(function () { desenharChips(); atualizarFaixas(); lembretes(); }).observe(lista, { childList: true });
    desenharChips();
  }

  // Tema: o botão «Tema» do cabeçalho marca data-zelo-theme, mas os estilos escuros desta
  // página usam a classe «dark» — manter os dois iguais (antes o escuro ficava a meio).
  function sincronizarTema() {
    var r = document.documentElement, esc = r.getAttribute('data-zelo-theme') === 'dark';
    if (r.classList.contains('dark') !== esc) r.classList.toggle('dark', esc);
  }
  sincronizarTema();
  if (window.MutationObserver) new MutationObserver(sincronizarTema).observe(document.documentElement, { attributes: true, attributeFilter: ['data-zelo-theme'] });

  function montar() {
    if (document.getElementById('sgx-estilos')) return;
    var st = el('style'); st.id = 'sgx-estilos'; st.textContent = css; document.head.appendChild(st);
    document.body.classList.add('sgx-on');
    Array.prototype.forEach.call(document.querySelectorAll('section.section'), function (sec) {
      var t = sec.querySelector('.page-title'), s = sec.querySelector('.page-sub');
      var f = el('div', 'sgx-faixa',
        '<div class="sgx-esq"><div class="sgx-eyebrow">Secretaria Geral</div><div class="sgx-tit"></div><div class="sgx-hora"></div></div>' +
        '<div class="sgx-kpis">' +
          '<div class="sgx-k c1"><b data-k="hoje">0</b><small>Recebidos hoje</small></div>' +
          '<div class="sgx-k c2"><b data-k="mes">0</b><small>Este mês</small></div>' +
          '<div class="sgx-k c3"><b data-k="pend">0</b><small>Por despachar</small></div>' +
          '<div class="sgx-k c6" title="Urgentes ainda por despachar"><b data-k="urg">0</b><small>Urgentes</small></div>' +
          '<div class="sgx-k c7" title="Por despachar com o prazo de resposta ultrapassado"><b data-k="venc">0</b><small>Prazo vencido</small></div>' +
          '<div class="sgx-k c4"><b data-k="desp">0</b><small>Despachados</small></div>' +
          '<div class="sgx-k c5"><b data-k="prox">—</b><small>Próximo nº</small></div>' +
        '</div>');
      f.querySelector('.sgx-tit').textContent = t ? t.textContent.trim() : '';
      if (s) f.querySelector('.sgx-tit').title = s.textContent.trim();
      sec.insertBefore(f, sec.firstChild);
      faixas.push(f);
      // Secções numeradas
      var n = 0;
      Array.prototype.forEach.call(sec.querySelectorAll('.card > .card-title'), function (ct) {
        if (ct.closest('.sgx-faixa') || ct.querySelector('.sgx-n')) return;
        ct.insertAdjacentHTML('afterbegin', '<span class="sgx-n">' + (++n) + '</span>');
      });
    });
    // Telemóvel: botão «Menu do serviço»
    var side = document.querySelector('.sidebar'), main = document.querySelector('.main');
    if (side && main) {
      var fundo = el('div', 'sgx-fundo'); document.body.appendChild(fundo);
      var abrir = el('button', 'sgx-abrir', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg>Menu do serviço');
      abrir.type = 'button';
      main.insertBefore(abrir, main.firstChild);
      var fechar = function () { side.classList.remove('sgx-aberto'); fundo.classList.remove('sgx-aberto'); };
      abrir.addEventListener('click', function () { side.classList.add('sgx-aberto'); fundo.classList.add('sgx-aberto'); });
      fundo.addEventListener('click', fechar);
      side.addEventListener('click', function (e) { if (e.target.closest('.nav-item')) fechar(); });
    }
    var hoje = document.getElementById('today-list');
    if (hoje) ligarFiltros(hoje.closest('.card'), 'today-list');
    // Despachar ou receber noutra secção também atualiza a faixa e o lembrete.
    ['desp-list', 'area-docs-list', 'rh-docs-list', 'pesq-results'].forEach(function (id) {
      var l = document.getElementById(id); if (l && window.MutationObserver) new MutationObserver(function () { atualizarFaixas(); lembretes(); }).observe(l, { childList: true });
    });
    atualizarFaixas(); lembretes();
    setInterval(atualizarFaixas, 1000);
    setInterval(lembretes, 30000);
    // Os acentos e a arrumação antigos correm depois: voltar a copiar o título.
    setTimeout(function () { faixas.forEach(function (f) { var t = f.parentNode.querySelector('.page-title'); if (t) f.querySelector('.sgx-tit').textContent = t.textContent.trim(); }); }, 1700);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
  else montar();
})();
