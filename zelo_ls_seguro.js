// ── ZELO — armazenamento local seguro (IndexedDB por trás do localStorage) ──
// Carregado em PRIMEIRO lugar em todas as páginas.
//
// O localStorage é pequeno (~5 MB) e partilhado por todo o ZELO. Quando
// enchia, gravar dava erro («não foi possível gravar») e os dados podiam
// perder-se. Esta camada resolve isso para todas as páginas, sem mudar a
// forma como cada página lê e grava:
//
//  1. Cópia na IndexedDB: cada registo gravado no localStorage (valores com
//     mais de 200 caracteres) fica também numa base IndexedDB própria
//     («zelo_ls_seguro»), com centenas de MB. Nada depende só do localStorage.
//  2. Nunca falha por falta de espaço: se o localStorage estiver cheio,
//     liberta espaço tirando de lá cópias que já estão guardadas na
//     IndexedDB (rascunhos diários «__dd_*», espelhos da Hemoterapia, da
//     Consulta Externa e do Controlo de Pacientes…) e volta a gravar.
//  3. Se mesmo assim não couber, o valor fica na IndexedDB e em memória, e a
//     página continua a lê-lo normalmente (localStorage.getItem devolve-o).
//     Ao abrir outra vez, esses valores voltam da IndexedDB; se a página os
//     pedir antes de a IndexedDB responder, a página recarrega uma vez com
//     os valores já disponíveis (sem perder nada).
//  4. Apagar (removeItem) apaga também a cópia — não ressuscita dados.
(function () {
  if (window.ZeloLsSeguro) return;
  var LS;
  try { LS = window.localStorage; } catch (e) { return; }
  if (!LS || typeof Storage === 'undefined') return;

  var P = Storage.prototype, oSet = P.setItem, oGet = P.getItem, oRem = P.removeItem;
  var K_FORA = 'zelo_lsseg_fora';        // chaves que estão só na IndexedDB (lista pequena)
  var K_SESS = 'zelo_lsseg_sessao';      // cópia temporária (sessionStorage) para recarregar sem perdas
  var K_RECARREGOU = 'zelo_lsseg_recarregou';
  var MIN_ESPELHO = 200;
  // Famílias de chaves que são cópias de dados guardados também na IndexedDB da própria página.
  var DISPENSAVEIS = [/^__dd_/, /^hemo2_/, /^ce_sessoes_fallback$/, /^ce_registos_fallback$/, /^zelo_ctrl_pac_/, /^ctrlpac_.*_backupsAutomaticos$/, /^imag_\d{4}-/, /^zeloLeituraTotal_/];

  function eLS(s) { try { return s === LS; } catch (e) { return false; } }
  function ehQuota(e) { return e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014); }
  function lerFora() { try { return JSON.parse(oGet.call(LS, K_FORA) || '[]'); } catch (e) { return []; } }
  function gravarFora(l) { try { if (l.length) oSet.call(LS, K_FORA, JSON.stringify(l)); else oRem.call(LS, K_FORA); } catch (e) {} }
  var fora = {}; lerFora().forEach(function (k) { fora[k] = 1; });
  var memoria = {};      // valores que não estão no localStorage (disponíveis a getItem)
  var pronto = false, faltas = {}, suspeitas = {};

  // Ao recarregar depois de uma falta: os valores vieram pelo sessionStorage.
  try {
    var s = sessionStorage.getItem(K_SESS);
    if (s) { var o = JSON.parse(s); Object.keys(o).forEach(function (k) { memoria[k] = o[k]; }); sessionStorage.removeItem(K_SESS); }
  } catch (e) {}

  // ── IndexedDB ──
  var dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise(function (res) {
      if (!window.indexedDB) { res(null); return; }
      var req; try { req = indexedDB.open('zelo_ls_seguro', 1); } catch (e) { res(null); return; }
      req.onupgradeneeded = function () { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
      req.onsuccess = function () { res(req.result); };
      req.onerror = req.onblocked = function () { res(null); };
      setTimeout(function () { res(null); }, 8000);
    });
    return dbP;
  }
  function idbOp(modo, fn) {
    return db().then(function (d) {
      if (!d) return null;
      return new Promise(function (res) {
        try { var t = d.transaction('kv', modo), st = t.objectStore('kv'), r = fn(st); t.oncomplete = function () { res(r && r.result); }; t.onerror = t.onabort = function () { res(null); }; }
        catch (e) { res(null); }
      });
    });
  }
  // Cópias agrupadas (no máximo uma escrita por chave a cada 400 ms).
  var pendentes = {}, tEsp = null;
  function espelhar(k, v) {
    if (v == null || v.length < MIN_ESPELHO || k === K_FORA) return;
    pendentes[k] = v;
    if (!tEsp) tEsp = setTimeout(function () {
      var lote = pendentes; pendentes = {}; tEsp = null;
      idbOp('readwrite', function (st) { Object.keys(lote).forEach(function (kk) { st.put({ v: lote[kk], em: Date.now() }, kk); }); });
    }, 400);
  }
  function tirarEspelho(k) { delete pendentes[k]; idbOp('readwrite', function (st) { st.delete(k); }); }

  // Liberta espaço: tira do localStorage as cópias dispensáveis (já guardadas na
  // IndexedDB), das maiores para as menores, até caberem 'precisa' caracteres.
  function libertar(chaveAtual, precisa) {
    var cand = [];
    for (var i = 0; i < LS.length; i++) {
      var k = LS.key(i); if (!k || k === chaveAtual) continue;
      if (!DISPENSAVEIS.some(function (re) { return re.test(k); })) continue;
      var v = oGet.call(LS, k); if (v == null) continue;
      cand.push([k, v]);
    }
    cand.sort(function (a, b) { return b[1].length - a[1].length; });
    var libertado = 0, lote = {};
    for (var j = 0; j < cand.length && libertado < precisa * 1.2 + 4096; j++) {
      var kk = cand[j][0], vv = cand[j][1];
      memoria[kk] = vv; fora[kk] = 1; lote[kk] = vv;
      try { oRem.call(LS, kk); } catch (e) {}
      libertado += kk.length + vv.length;
    }
    if (Object.keys(lote).length) {
      // Cópia confirmada na IndexedDB (e em memória para esta página).
      idbOp('readwrite', function (st) { Object.keys(lote).forEach(function (x) { st.put({ v: lote[x], em: Date.now() }, x); }); });
      gravarFora(Object.keys(fora));
    }
    return libertado;
  }

  P.setItem = function (k, v) {
    if (!eLS(this)) return oSet.apply(this, arguments);
    k = String(k); v = String(v);
    // A página leu este valor antes de ele chegar da IndexedDB (recebeu «vazio») e
    // agora grava: não pode substituir o valor verdadeiro. Fica só em memória
    // até a página recarregar com o valor certo.
    if (fora[k] && !pronto && faltas[k]) { memoria[k] = v; suspeitas[k] = 1; return; }
    try {
      oSet.call(this, k, v);
      if (fora[k]) { delete fora[k]; delete memoria[k]; gravarFora(Object.keys(fora)); }
      espelhar(k, v);
      return;
    } catch (e) { if (!ehQuota(e)) throw e; }
    libertar(k, k.length + v.length);
    try {
      oSet.call(this, k, v);
      if (fora[k]) { delete fora[k]; delete memoria[k]; gravarFora(Object.keys(fora)); }
      espelhar(k, v);
      return;
    } catch (e2) {}
    // Último recurso: fica na IndexedDB e em memória (a página continua a lê-lo).
    memoria[k] = v; fora[k] = 1; gravarFora(Object.keys(fora));
    idbOp('readwrite', function (st) { st.put({ v: v, em: Date.now() }, k); });
    try { oRem.call(this, k); } catch (e3) {}
    if (!window.__zeloLsAvisou) { window.__zeloLsAvisou = 1; console.warn('ZELO: localStorage cheio — o registo «' + k + '» ficou guardado na IndexedDB.'); }
  };
  P.getItem = function (k) {
    var r = oGet.apply(this, arguments);
    if (r !== null || !eLS(this)) return r;
    k = String(k);
    if (Object.prototype.hasOwnProperty.call(memoria, k)) return memoria[k];
    if (fora[k] && !pronto) faltas[k] = 1;
    return null;
  };
  P.removeItem = function (k) {
    var r = oRem.apply(this, arguments);
    if (eLS(this)) {
      k = String(k);
      if (Object.prototype.hasOwnProperty.call(memoria, k)) delete memoria[k];
      if (fora[k]) { delete fora[k]; gravarFora(Object.keys(fora)); }
      tirarEspelho(k);
    }
    return r;
  };

  // ── Ao abrir: valores que estão só na IndexedDB voltam para a memória ──
  var chavesFora = Object.keys(fora);
  var aCarregar = chavesFora.filter(function (k) { return !Object.prototype.hasOwnProperty.call(memoria, k); });
  if (!aCarregar.length) pronto = true;
  else {
    idbOp('readonly', function (st) { var res = {}; aCarregar.forEach(function (k) { var r = st.get(k); r.onsuccess = function () { if (r.result) res[k] = r.result.v; }; }); return { result: res }; })
      .then(function (res) {
        res = res || {};
        Object.keys(res).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(memoria, k) || suspeitas[k]) memoria[k] = res[k]; });
        // Tenta pô-los de volta no localStorage, se agora houver espaço.
        var voltaram = false;
        Object.keys(res).forEach(function (k) { try { oSet.call(LS, k, res[k]); delete fora[k]; voltaram = true; } catch (e) {} });
        if (voltaram) gravarFora(Object.keys(fora));
        pronto = true;
        // A página pediu algum destes valores antes de chegarem: recarrega uma vez, com eles já disponíveis.
        var pediu = Object.keys(faltas).filter(function (k) { return res[k] != null; });
        if (pediu.length) {
          var jaRecarregou = false; try { jaRecarregou = sessionStorage.getItem(K_RECARREGOU) === location.pathname; } catch (e) {}
          if (!jaRecarregou) {
            try {
              var paraSessao = {}; pediu.forEach(function (k) { if (fora[k]) paraSessao[k] = res[k]; });
              if (Object.keys(paraSessao).length) sessionStorage.setItem(K_SESS, JSON.stringify(paraSessao));
              sessionStorage.setItem(K_RECARREGOU, location.pathname);
            } catch (e) {}
            location.reload();
            return;
          }
        }
        try { sessionStorage.removeItem(K_RECARREGOU); } catch (e) {}
      });
  }

  window.ZeloLsSeguro = {
    // Diagnóstico: o que está só na IndexedDB e quanto ocupa o localStorage.
    estado: function () { var t = 0; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); t += k.length + (oGet.call(LS, k) || '').length; } return { usadoKB: Math.round(t * 2 / 1024), soNaIndexedDB: Object.keys(fora) }; },
    // Lê a cópia guardada na IndexedDB de uma chave (Promise).
    copia: function (k) { return idbOp('readonly', function (st) { return st.get(k); }).then(function (r) { return r ? r.v : null; }); }
  };
})();
