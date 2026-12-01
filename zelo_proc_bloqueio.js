// ── ZELO — Procedimentos de Enfermagem: bloqueio depois de «Guardar» em todos os computadores ──
// Regra: clicar em Guardar bloqueia o serviço nesse dia; «Editar» desbloqueia
// só até ao próximo Guardar ou até se sair do dia. Ao voltar ao dia (ou noutro
// computador, ou depois de limpar o navegador) continua bloqueado até se
// clicar em Editar.
// Antes, o «bloqueado» ficava só no computador onde se clicou em Guardar.
// Agora fica também no servidor: registos_enf_concluidos/<AAAA-MM-DD>/<serviço>
// (o mesmo nó serve a página do serviço e a página Geral).
// Nunca apaga nada: nem dados, nem bloqueios — só acrescenta.
(function () {
  'use strict';
  if (window.__zeloProcBloqueio) return;
  window.__zeloProcBloqueio = true;
  var BASE = 'registos_enf_concluidos/';
  var DIA = /^\d{4}-\d{2}-\d{2}$/;

  function pronto() {
    return typeof saveAll === 'function' && typeof _resetBloqueiosParaDia === 'function' && typeof _conclKey === 'function' &&
      typeof _calcularConcluidos === 'function' && typeof _aplicarBloqueiosTodos === 'function' && typeof _storageGet === 'function' && typeof storageKey === 'function';
  }
  function diaAberto() { try { return currentLoadedDate; } catch (e) { return null; } }
  function lerLocal(d) { try { var l = JSON.parse(localStorage.getItem(_conclKey(d)) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function gravarLocal(d, l) { try { localStorage.setItem(_conclKey(d), JSON.stringify(l)); } catch (e) {} }
  function quem() { try { return sessionStorage.getItem('zeloNome') || null; } catch (e) { return null; } }
  function enviarUm(d, sp) {
    if (!DIA.test(d || '') || typeof window.zeloQueueWrite !== 'function') return;
    try { var r = window.zeloQueueWrite(BASE + d + '/' + sp, { ts: Date.now(), por: quem() }); if (r && r.catch) r.catch(function () {}); } catch (e) {}
  }
  function dadosDoDia(d) { try { var raw = _storageGet(storageKey(d)); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function reaplicar(d) {
    if (d !== diaAberto()) return;
    try { _calcularConcluidos(dadosDoDia(d)); _aplicarBloqueiosTodos(); } catch (e) {}
  }
  function fbPronto() { return window.__fbReady && typeof window.__fbGet === 'function'; }
  function esperarFb(fn) { var t0 = Date.now(); (function v() { if (fbPronto()) return fn(); if (Date.now() - t0 > 30000) return; setTimeout(v, 300); })(); }

  // Junta os bloqueios do servidor aos deste computador (e envia os que só existem aqui).
  var ultimoPuxar = {};
  function puxar(d) {
    if (!DIA.test(d || '')) return;
    if (ultimoPuxar[d] && Date.now() - ultimoPuxar[d] < 3000) return; // o mesmo dia acabou de ser pedido
    ultimoPuxar[d] = Date.now();
    esperarFb(function () {
      window.__fbGet(BASE + d).then(function (rem) {
        rem = rem && typeof rem === 'object' ? rem : {};
        var l = lerLocal(d), novo = false;
        Object.keys(rem).forEach(function (sp) { if (rem[sp] && l.indexOf(sp) < 0) { l.push(sp); novo = true; } });
        lerLocal(d).forEach(function (sp) { if (!rem[sp]) enviarUm(d, sp); });
        if (novo) { gravarLocal(d, l); reaplicar(d); }
      }).catch(function () {});
    });
  }

  function ligar() {
    // Guardar: além de bloquear aqui, regista o bloqueio no servidor.
    var origSave = saveAll;
    window.saveAll = function () {
      var r = origSave.apply(this, arguments), d = diaAberto();
      lerLocal(d).forEach(function (sp) { enviarUm(d, sp); });
      return r;
    };
    try { saveAll = window.saveAll; } catch (e) {}
    // Abrir um dia: depois do bloqueio local, junta o do servidor.
    var origReset = _resetBloqueiosParaDia;
    window._resetBloqueiosParaDia = function (data) {
      var r = origReset.apply(this, arguments);
      puxar(diaAberto());
      return r;
    };
    try { _resetBloqueiosParaDia = window._resetBloqueiosParaDia; } catch (e) {}
    // Dados que chegam doutro computador com o dia aberto: aplica o bloqueio
    // de quem já guardou (respeita o «Editar» desta sessão).
    if (typeof _popularProcedimentos === 'function') {
      var origPop = _popularProcedimentos;
      window._popularProcedimentos = function (data, remoto) {
        var r = origPop.apply(this, arguments);
        if (remoto) reaplicar(diaAberto());
        return r;
      };
      try { _popularProcedimentos = window._popularProcedimentos; } catch (e) {}
    }
    puxar(diaAberto());
  }
  var n = 0; (function tentar() { if (pronto()) return ligar(); if (++n > 100) return; setTimeout(tentar, 100); })();
})();
