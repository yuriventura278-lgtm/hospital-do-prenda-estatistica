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
  var oKeyFn = P.key, oLenDesc = Object.getOwnPropertyDescriptor(P, 'length');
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
  var dbP = null, idbIndisponivel = false;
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
    dbP.then(function (d) { idbIndisponivel = !d; });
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
  // Apagar não destrói a cópia: fica guardada como «apagada» (nunca volta sozinha,
  // mas pode ser recuperada com ZeloLsSeguro.copia(chave)).
  function tirarEspelho(k) {
    delete pendentes[k];
    idbOp('readwrite', function (st) { var r = st.get(k); r.onsuccess = function () { if (r.result) st.put({ v: r.result.v, em: r.result.em, apagadoEm: Date.now() }, k); }; });
  }

  // Liberta espaço: tira do localStorage as cópias dispensáveis (já guardadas na
  // IndexedDB), das maiores para as menores, até caberem 'precisa' caracteres.
  function libertar(chaveAtual, precisa) {
    var cand = [];
    var nReal = oLenDesc && oLenDesc.get ? oLenDesc.get.call(LS) : 0;
    for (var i = 0; i < nReal; i++) {
      var k = oKeyFn.call(LS, i); if (!k || k === chaveAtual) continue;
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
    // Sem IndexedDB (ex.: modo privado) não há onde guardar: o erro segue para a
    // página, como antes — nunca se finge que gravou.
    if (idbIndisponivel) { var err = new Error('Sem espaço para gravar «' + k + '» neste navegador.'); err.name = 'QuotaExceededError'; throw err; }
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

  // ── Vista completa: o que está só na IndexedDB também aparece ──
  // Object.keys(localStorage), localStorage.length, localStorage.key(i) e
  // localStorage[chave] passam a incluir os registos que estão só na IndexedDB,
  // para nenhuma página deixar de os ver (históricos, relatórios, cópias).
  function chavesVisiveis() {
    var l = [], vistas = {};
    for (var i = 0; i < oLength(); i++) { var k = oKey(i); if (k != null && !vistas[k]) { vistas[k] = 1; l.push(k); } }
    Object.keys(fora).forEach(function (k) { if (!vistas[k]) { vistas[k] = 1; l.push(k); } });
    return l;
  }
  function oKey(i) { return oKeyFn.call(LS, i); }
  function oLength() { return oLenDesc && oLenDesc.get ? oLenDesc.get.call(LS) : LS.length; }
  P.key = function (i) { if (!eLS(this)) return oKeyFn.apply(this, arguments); var l = chavesVisiveis(); return i >= 0 && i < l.length ? l[i] : null; };
  if (oLenDesc && oLenDesc.get && oLenDesc.configurable) {
    Object.defineProperty(P, 'length', { configurable: true, enumerable: oLenDesc.enumerable, get: function () { return eLS(this) ? chavesVisiveis().length : oLenDesc.get.call(this); } });
  }
  var oClear = P.clear;
  P.clear = function () { var r = oClear.apply(this, arguments); if (eLS(this)) { memoria = {}; fora = {}; try { oRem.call(LS, K_FORA); } catch (e) {} } return r; };
  try {
    var vista = new Proxy(LS, {
      get: function (alvo, prop) {
        if (typeof prop === 'symbol') { var vs = Reflect.get(alvo, prop); return typeof vs === 'function' ? vs.bind(alvo) : vs; }
        if (prop === 'length') return chavesVisiveis().length;
        if (prop in P) { var f = P[prop]; return typeof f === 'function' ? f.bind(alvo) : Reflect.get(alvo, prop); }
        var v = P.getItem.call(alvo, prop);
        return v === null ? undefined : v;
      },
      set: function (alvo, prop, valor) { if (typeof prop === 'symbol' || prop in P) return Reflect.set(alvo, prop, valor); P.setItem.call(alvo, prop, valor); return true; },
      deleteProperty: function (alvo, prop) { P.removeItem.call(alvo, prop); return true; },
      has: function (alvo, prop) { return (prop in alvo) || (typeof prop === 'string' && !!fora[prop]); },
      ownKeys: function () { return chavesVisiveis(); },
      getOwnPropertyDescriptor: function (alvo, prop) {
        if (typeof prop !== 'string') return undefined;
        // Listar chaves não é «ler o valor»: não conta como pedido antes do tempo.
        var v = oGet.call(alvo, prop);
        if (v === null && Object.prototype.hasOwnProperty.call(memoria, prop)) v = memoria[prop];
        if (v === null && !fora[prop]) return undefined;
        return { value: v === null ? '' : v, writable: true, enumerable: true, configurable: true };
      }
    });
    var desc = Object.getOwnPropertyDescriptor(window, 'localStorage');
    if (!desc || desc.configurable) Object.defineProperty(window, 'localStorage', { configurable: true, enumerable: true, get: function () { return vista; } });
  } catch (e) { console.warn('ZELO: vista completa do localStorage indisponível neste navegador.', e); }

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
            var podeRecarregar = true;
            try {
              var paraSessao = {}; pediu.forEach(function (k) { if (fora[k]) paraSessao[k] = res[k]; });
              if (Object.keys(paraSessao).length) sessionStorage.setItem(K_SESS, JSON.stringify(paraSessao));
              sessionStorage.setItem(K_RECARREGOU, location.pathname);
            } catch (e) { podeRecarregar = false; try { sessionStorage.removeItem(K_SESS); } catch (x) {} }
            if (podeRecarregar) { location.reload(); return; }
            avisarRecarregar();
          }
        }
        try { sessionStorage.removeItem(K_RECARREGOU); } catch (e) {}
      });
  }

  // ── Cópia inicial: os registos que já estavam no localStorage antes desta
  // camada existir também passam a ter cópia na IndexedDB (uma vez por
  // computador, e de novo a cada 7 dias — sem atrasar a abertura da página).
  var K_COPIA = 'zelo_lsseg_copia_inicial';
  function copiaInicial() {
    var ultima = 0; try { ultima = Number(oGet.call(LS, K_COPIA)) || 0; } catch (e) {}
    if (Date.now() - ultima < 7 * 86400000) return;
    var nR = oLenDesc && oLenDesc.get ? oLenDesc.get.call(LS) : 0, lote = {}, n = 0;
    for (var i = 0; i < nR; i++) { var k = oKeyFn.call(LS, i); if (!k || k === K_FORA || k === K_COPIA) continue; var v = oGet.call(LS, k); if (v != null && v.length >= MIN_ESPELHO) { lote[k] = v; n++; } }
    if (!n) { try { oSet.call(LS, K_COPIA, String(Date.now())); } catch (e) {} return; }
    idbOp('readwrite', function (st) {
      Object.keys(lote).forEach(function (k) {
        var r = st.get(k);
        r.onsuccess = function () { var a = r.result; if (!a || a.v !== lote[k] || a.apagadoEm) st.put({ v: lote[k], em: Date.now() }, k); };
      });
    }).then(function () { if (!idbIndisponivel) { try { oSet.call(LS, K_COPIA, String(Date.now())); } catch (e) {} } });
  }
  setTimeout(function () { try { (window.requestIdleCallback || function (f) { f(); })(copiaInicial); } catch (e) {} }, 4000);

  // Aviso discreto (os dados estão guardados; só o ecrã precisa de ser atualizado).
  function avisarRecarregar() {
    function mostrar() {
      if (!document.body || document.getElementById('zelo-lsseg-aviso')) return;
      var b = document.createElement('div'); b.id = 'zelo-lsseg-aviso';
      b.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483000;background:#0B1730;color:#fff;border-radius:12px;padding:10px 14px;font:600 13px Inter,Segoe UI,Arial,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.3);max-width:92vw';
      b.innerHTML = '<span>Alguns registos guardados neste computador acabaram de carregar.</span><button type="button" style="background:#22D3EE;color:#0B1730;border:0;border-radius:8px;padding:6px 12px;font-weight:800;cursor:pointer">Recarregar</button>';
      b.querySelector('button').onclick = function () { location.reload(); };
      document.body.appendChild(b);
    }
    if (document.body) mostrar(); else document.addEventListener('DOMContentLoaded', mostrar);
  }

  // ── Versão nova da página ──
  // Com rede lenta o sistema abre a cópia guardada (rápido); quando a versão
  // nova chega, aparece este aviso — sem interromper quem está a trabalhar.
  try {
    if (navigator.serviceWorker && !/(^|\/)(index\.html)?$/.test(location.pathname)) {
      navigator.serviceWorker.addEventListener('message', function (ev) {
        if (!ev.data || ev.data.tipo !== 'zelo-versao-nova') return;
        try { if (ev.data.url && new URL(ev.data.url).pathname !== location.pathname) return; } catch (e) {}
        var mostrar = function () {
          if (!document.body || document.getElementById('zelo-versao-aviso')) return;
          var b = document.createElement('div'); b.id = 'zelo-versao-aviso';
          b.style.cssText = 'position:fixed;right:max(16px,env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147482000;background:#0B1730;color:#fff;border-radius:12px;padding:10px 12px;font:600 13px Inter,Segoe UI,Arial,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.3);max-width:92vw';
          b.innerHTML = '<span>Há uma versão nova desta página.</span><button type="button" style="background:#22D3EE;color:#0B1730;border:0;border-radius:8px;padding:6px 12px;font-weight:800;cursor:pointer">Atualizar</button><button type="button" aria-label="Fechar" style="background:transparent;color:#C7D2E8;border:0;font-size:16px;cursor:pointer">×</button>';
          var bs = b.querySelectorAll('button');
          bs[0].onclick = function () { location.reload(); };
          bs[1].onclick = function () { b.remove(); };
          document.body.appendChild(b);
        };
        if (document.body) mostrar(); else document.addEventListener('DOMContentLoaded', mostrar);
      });
    }
  } catch (e) {}

  window.ZeloLsSeguro = {
    // Diagnóstico: o que está só na IndexedDB e quanto ocupa o localStorage.
    estado: function () { var t = 0, nR = oLenDesc && oLenDesc.get ? oLenDesc.get.call(LS) : 0; for (var i = 0; i < nR; i++) { var k = oKeyFn.call(LS, i); t += k.length + (oGet.call(LS, k) || '').length; } return { usadoKB: Math.round(t * 2 / 1024), soNaIndexedDB: Object.keys(fora) }; },
    // Lê a cópia guardada na IndexedDB de uma chave (Promise).
    copia: function (k) { return idbOp('readonly', function (st) { return st.get(k); }).then(function (r) { return r ? r.v : null; }); }
  };
})();
