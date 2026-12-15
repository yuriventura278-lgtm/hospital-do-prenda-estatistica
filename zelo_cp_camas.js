// ── ZELO — Controlo de Pacientes: «Leitos disponíveis» no topo ──
// • Quadro no topo: leitos disponíveis = nº de camas − doentes que ocupam cama
//   no serviço (os do serviço, menos os que estão noutro serviço, mais os de
//   outros serviços internados aqui — a mesma conta do pedido de cama).
// • Botão «Nº de camas» (enfermeiro chefe, chefe de serviço e administrador):
//   indica as camas do serviço. Fica só no Controlo de Pacientes, em
//   registos_sistemas_locais/cp_camas/<serviço> (com quem alterou e quando) e
//   um histórico em cp_camas_hist. O Movimento não é alterado.
// • Sem nº indicado, usa as camas que o Controlo já usava (as do Movimento ou
//   as predefinidas), como até agora.
// Não muda nem apaga nenhum dado de doentes.
(function () {
  'use strict';
  if (window.__zeloCpCamasUI) return; window.__zeloCpCamasUI = true;
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pacientes() { try { return (typeof data !== 'undefined' && data && Array.isArray(data.patients)) ? data.patients : []; } catch (e) { return []; } }
  function slug() { try { return String(FB_PACIENTES_PATH).split('/').pop(); } catch (e) { return ''; } }
  var L = function () { return window.zeloCpLeitos || null; };
  var PODE = ['admin', 'chefe_servico', 'enfermeiro_chefe'];
  var FUNCOES = { admin: 'Administrador', chefe_servico: 'Chefe de Serviço', enfermeiro_chefe: 'Enfermeiro(a) Chefe', enfermeiro: 'Enfermeiro(a)', secretario: 'Secretário(a)', medico: 'Médico(a)' };
  function papel() { try { return sessionStorage.getItem('zeloRole') || ''; } catch (e) { return ''; } }
  function quem() { var n = ''; try { n = sessionStorage.getItem('zeloNome') || sessionStorage.getItem('zeloEmail') || ''; } catch (e) {} return { nome: n || 'Utilizador', funcao: FUNCOES[papel()] || papel() }; }
  function podeAlterar() { return PODE.indexOf(papel()) >= 0; }
  function fmtEm(t) { var d = t ? new Date(t) : null; if (!d || isNaN(d)) return ''; var p = function (n) { return String(n).padStart(2, '0'); }; return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' às ' + p(d.getHours()) + ':' + p(d.getMinutes()); }

  var info = null;          // { camas, por, funcao, em } guardado no Controlo
  var camasProprio = null;  // nº de camas quando a página não tem o módulo dos pedidos de cama
  var LK = function () { return 'zelo_cp_camas_' + slug(); };
  try { var c0 = JSON.parse(localStorage.getItem(LK()) || 'null'); if (c0 && Number(c0.camas) > 0) info = c0; } catch (e) {}

  function capacidade() {
    var l = L(), c = l ? l.camas() : null;
    if (info && Number(info.camas) > 0 && (info.pendente || c == null)) return Number(info.camas);
    if (c != null) return c;
    return camasProprio;
  }
  function ocupados() {
    var l = L(); if (l) { try { return l.ocupacao(); } catch (e) {} }
    return pacientes().filter(function (p) { return p.status === 'internado'; }).length;
  }

  function ler() {
    if (typeof window.__fbGet !== 'function') return Promise.resolve();
    return window.__fbGet('registos_sistemas_locais/cp_camas/' + slug()).catch(function () { return undefined; }).then(function (v) {
      if (v === undefined) return; // sem rede: fica o que está guardado no computador
      if (v && Number(v.camas) > 0) {
        // Uma alteração feita sem rede e ainda não enviada ganha à cópia do servidor se for mais recente
        if (!(info && info.pendente && String(info.em) > String(v.em || ''))) { info = v; try { localStorage.setItem(LK(), JSON.stringify(v)); } catch (e) {} }
      }
      var l = L(); if (l) return l.ler();
    }).then(desenhar, desenhar);
  }

  var css = document.createElement('style');
  css.textContent =
    '.cpk{display:flex;align-items:center;gap:13px;background:#fff;border-radius:14px;padding:9px 13px;box-shadow:0 6px 18px rgba(2,30,70,.18);min-width:0;max-width:100%;color:#0F1B2D}' +
    '.cpk .n{font:800 30px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#047857;line-height:1;min-width:24px;text-align:center}' +
    '.cpk.cheio .n{color:#B91C1C}.cpk.semcap .n{color:#94A3B8}' +
    '.cpk .r{flex:1;min-width:0}.cpk .t{font:700 11px Inter,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#0F1B2D;white-space:nowrap}' +
    '.cpk .s{font:500 12px Inter,Arial,sans-serif;color:#475569;margin-top:3px}' +
    '.cpk i{display:block;height:7px;border-radius:9px;background:#E2E8F0;overflow:hidden;margin-top:6px;min-width:120px}.cpk i b{display:block;height:100%;background:#0B5CAD}.cpk.cheio i b{background:#DC2626}' +
    '.cpk button{border:1px solid #CBD5E1;background:#fff;border-radius:8px;padding:6px 10px;font:600 12px Inter,Arial,sans-serif;color:#0B5CAD;display:inline-flex;gap:5px;align-items:center;cursor:pointer;white-space:nowrap}' +
    '.cpk button:hover{border-color:#0B5CAD}' +
    '.cpk-ov{position:fixed;inset:0;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;z-index:100000;padding:16px}' +
    '.cpk-c{width:440px;max-width:100%;background:#fff;border-radius:16px;box-shadow:0 30px 80px rgba(0,0,0,.3);font-family:Inter,Arial,sans-serif;overflow:hidden;color:#0F1B2D}' +
    '.cpk-h{display:flex;gap:12px;align-items:center;padding:16px 20px;border-bottom:1px solid #E2E8F0}.cpk-h .ic{width:38px;height:38px;border-radius:10px;background:#EFF6FF;color:#0B5CAD;display:flex;align-items:center;justify-content:center;flex:none}' +
    '.cpk-h b{font:800 18px "Plus Jakarta Sans",Inter,Arial,sans-serif;display:block}.cpk-h small{font-size:12.5px;color:#64748B}' +
    '.cpk-h .x{margin-left:auto;width:32px;height:32px;border:1px solid #E2E8F0;border-radius:8px;background:#fff;color:#475569;cursor:pointer;font-size:16px}' +
    '.cpk-b{padding:18px 20px}.cpk-b label{font:700 11px Inter,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#475569;display:block;margin-bottom:6px}' +
    '.cpk-in{display:flex;align-items:center;gap:8px}.cpk-in button{width:46px;height:48px;border:1px solid #CBD5E1;border-radius:10px;background:#fff;font:700 20px Inter,Arial,sans-serif;color:#0B5CAD;cursor:pointer;flex:none}' +
    '.cpk-in input{flex:1;min-width:0;height:48px;border:2px solid #0B5CAD;border-radius:10px;text-align:center;font:800 22px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#0F1B2D;box-shadow:0 0 0 3px rgba(11,92,173,.12);background:#fff}' +
    '.cpk-res{margin-top:14px;background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:10px 12px;font-size:13px;color:#14532D;line-height:1.5}.cpk-res.cheio{background:#FEF2F2;border-color:#FECACA;color:#7F1D1D}' +
    '.cpk-q{margin-top:10px;font-size:12px;color:#64748B;line-height:1.45}.cpk-err{margin-top:8px;font-size:12.5px;color:#B91C1C;font-weight:600}' +
    '.cpk-f{display:flex;justify-content:flex-end;gap:10px;padding:14px 20px;border-top:1px solid #E2E8F0;background:#F8FAFC}' +
    '.cpk-f button{height:42px;padding:0 18px;border-radius:10px;font:600 14px Inter,Arial,sans-serif;cursor:pointer}.cpk-f .a{border:1px solid #CBD5E1;color:#0B5CAD;background:#fff}.cpk-f .p{border:0;background:#0B5CAD;color:#fff}' +
    '@media(max-width:700px){.cpk{width:100%}.cpk i{min-width:0}}' +
    'html[data-zelo-theme="dark"] .cpk,html[data-zelo-theme="dark"] .cpk-c{background:#111A2B;color:#E6ECF5}html[data-zelo-theme="dark"] .cpk .t{color:#E6ECF5}html[data-zelo-theme="dark"] .cpk .s,html[data-zelo-theme="dark"] .cpk-q{color:#CBD5E1}' +
    'html[data-zelo-theme="dark"] .cpk .n{color:#4ADE80}html[data-zelo-theme="dark"] .cpk.cheio .n{color:#F87171}html[data-zelo-theme="dark"] .cpk i{background:#22304A}' +
    'html[data-zelo-theme="dark"] .cpk button,html[data-zelo-theme="dark"] .cpk-in button,html[data-zelo-theme="dark"] .cpk-f .a,html[data-zelo-theme="dark"] .cpk-h .x{background:#16213A;border-color:#2A3A55;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] .cpk-in input{background:#0E1626;color:#E6ECF5}html[data-zelo-theme="dark"] .cpk-h,html[data-zelo-theme="dark"] .cpk-f{border-color:#22304A}html[data-zelo-theme="dark"] .cpk-f{background:#0E1626}' +
    'html[data-zelo-theme="dark"] .cpk-res{background:#12341F;border-color:#1F5132;color:#BBF7D0}html[data-zelo-theme="dark"] .cpk-res.cheio{background:#3A1414;border-color:#7F1D1D;color:#FECACA}';
  (document.head || document.documentElement).appendChild(css);

  var LAPIS = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>';
  var CAMA = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/></svg>';

  function desenhar() {
    var nums = $('cpg-nums'); if (!nums) return;
    var box = $('cpk-box');
    if (!box) {
      box = document.createElement('div'); box.id = 'cpk-box'; box.className = 'cpk';
      nums.parentNode.insertBefore(box, nums);
      box.addEventListener('click', function (e) { if (e.target.closest('[data-cpk]')) abrir(); });
    }
    var cap = capacidade(), oc = ocupados(), pode = podeAlterar();
    var livres = cap != null ? cap - oc : null;
    var h;
    if (cap == null) h = '<div class="n">—</div><div class="r"><div class="t">Leitos disponíveis</div><div class="s">' + oc + ' ocupados · nº de camas por indicar</div></div>';
    else {
      var pc = Math.min(100, Math.round(100 * oc / Math.max(1, cap)));
      h = '<div class="n">' + Math.max(0, livres) + '</div><div class="r"><div class="t">' + (livres > 0 ? 'Leito' + (livres === 1 ? '' : 's') + ' disponíve' + (livres === 1 ? 'l' : 'is') : 'Sem leitos disponíveis') + '</div>' +
        '<div class="s">' + oc + ' ocupado' + (oc === 1 ? '' : 's') + ' de ' + cap + ' cama' + (cap === 1 ? '' : 's') + (livres < 0 ? ' · ' + (-livres) + ' em cama extra' : '') + '</div><i><b style="width:' + pc + '%"></b></i></div>';
    }
    if (pode) h += '<button type="button" data-cpk title="Indicar o nº de camas do serviço">' + LAPIS + 'Nº de camas</button>';
    if (box.__h !== h) { box.__h = h; box.innerHTML = h; }
    box.classList.toggle('cheio', livres != null && livres <= 0);
    box.classList.toggle('semcap', cap == null);
  }

  function abrir() {
    if (!podeAlterar() || $('cpk-ov')) return;
    var cap = capacidade(), oc = ocupados();
    var ov = document.createElement('div'); ov.className = 'cpk-ov'; ov.id = 'cpk-ov';
    var nomeServ = String(document.title || '').split(/\s+[—–-]\s+/).pop();
    var ult = info && info.por ? 'Alterado por último por ' + esc(info.por) + (info.funcao ? ' (' + esc(info.funcao) + ')' : '') + (info.em ? ' em ' + esc(fmtEm(info.em)) : '') + '.' : (cap != null ? 'Até agora o Controlo usava ' + cap + ' camas (do Movimento do serviço ou predefinidas).' : '');
    ov.innerHTML = '<div class="cpk-c" role="dialog" aria-label="Nº de camas do serviço"><div class="cpk-h"><span class="ic">' + CAMA + '</span><div><b>Nº de camas do serviço</b><small>' + esc(nomeServ) + '</small></div><button type="button" class="x" data-x aria-label="Fechar">✕</button></div>' +
      '<div class="cpk-b"><label for="cpk-n">Camas (leitos) do serviço</label><div class="cpk-in"><button type="button" data-d="-1" aria-label="Menos uma">−</button><input type="number" id="cpk-n" min="1" max="999" inputmode="numeric" value="' + (cap != null ? cap : '') + '"><button type="button" data-d="1" aria-label="Mais uma">+</button></div>' +
      '<div class="cpk-res" id="cpk-res"></div><div class="cpk-err" id="cpk-err"></div>' +
      '<div class="cpk-q">' + ult + ' Conta só no Controlo de Pacientes: o Movimento do serviço não é alterado.</div></div>' +
      '<div class="cpk-f"><button type="button" class="a" data-x>Cancelar</button><button type="button" class="p" id="cpk-ok">Guardar</button></div></div>';
    document.body.appendChild(ov);
    var inp = $('cpk-n');
    function res() {
      var n = parseInt(inp.value, 10), r = $('cpk-res');
      if (!(n > 0)) { r.className = 'cpk-res'; r.textContent = 'Indique o nº de camas (1 ou mais).'; return; }
      var l = n - oc; r.className = 'cpk-res' + (l <= 0 ? ' cheio' : '');
      r.innerHTML = 'Com <b>' + n + ' cama' + (n === 1 ? '' : 's') + '</b> e <b>' + oc + ' doente' + (oc === 1 ? '' : 's') + '</b> no serviço ' + (l > 0 ? 'ficam <b>' + l + ' leito' + (l === 1 ? '' : 's') + ' disponíve' + (l === 1 ? 'l' : 'is') + '</b> para novas entradas.' : 'não fica nenhum leito disponível' + (l < 0 ? ' (' + (-l) + ' em cama extra)' : '') + '.');
    }
    function fechar() { ov.remove(); document.removeEventListener('keydown', tecla); }
    function tecla(e) { if (e.key === 'Escape') fechar(); else if (e.key === 'Enter' && document.activeElement === inp) { e.preventDefault(); guardar(); } }
    function guardar() {
      var n = parseInt(inp.value, 10), err = $('cpk-err');
      if (!(n > 0 && n <= 999)) { err.textContent = 'Indique um número de camas entre 1 e 999.'; inp.focus(); return; }
      var q = quem(), reg = { camas: n, por: q.nome, funcao: q.funcao, em: new Date().toISOString() };
      var enviado = false;
      try { if (typeof window.zeloQueueWrite === 'function') { window.zeloQueueWrite('registos_sistemas_locais/cp_camas/' + slug(), reg); window.zeloQueueWrite('registos_sistemas_locais/cp_camas_hist/' + slug() + '/' + Date.now(), Object.assign({ antes: capacidade() }, reg)); enviado = true; } } catch (e) {}
      info = Object.assign({}, reg, enviado ? {} : { pendente: true });
      try { localStorage.setItem(LK(), JSON.stringify(Object.assign({}, reg, { pendente: true }))); } catch (e) {}
      var l = L(); if (l) l.definir(n); else camasProprio = n;
      fechar(); desenhar();
      if (typeof showFeedback === 'function') showFeedback('Nº de camas guardado: ' + n, 'success');
      // Confirma no servidor depois (a cópia local deixa de ser «pendente»)
      setTimeout(function () { ler().then(function () { if (info && !info.pendente) try { localStorage.setItem(LK(), JSON.stringify(info)); } catch (e) {} }); }, 1500);
    }
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-x]')) { fechar(); return; }
      var d = e.target.closest('[data-d]');
      if (d) { var n = parseInt(inp.value, 10) || 0; inp.value = Math.max(1, Math.min(999, n + Number(d.dataset.d))); res(); return; }
      if (e.target.closest('#cpk-ok')) guardar();
    });
    inp.addEventListener('input', res);
    document.addEventListener('keydown', tecla);
    res(); setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) {} }, 30);
  }

  // Atualiza com os doentes (entradas, saídas, outros computadores); lê o nº de
  // camas uma vez ao abrir e quando a janela volta a ficar visível.
  setInterval(function () { try { desenhar(); } catch (e) {} }, 2000);
  var n = 0, iv = setInterval(function () {
    n++; try { desenhar(); } catch (e) {}
    if (($('cpk-box') && window.__fbReady && typeof window.__fbGet === 'function') || n > 120) { clearInterval(iv); ler(); }
  }, 250);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') ler(); });
})();
