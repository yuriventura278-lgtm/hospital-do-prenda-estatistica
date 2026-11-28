// ── ZELO — Armazém local de registos (IndexedDB) com leitura imediata ──
// Algumas páginas guardavam cada dia de registo no localStorage. Esse espaço
// é pequeno (~5 MB) e é partilhado por TODO o ZELO: quando enchia, gravar
// dava erro («não guarda», «os dados não aparecem») e o dia nem chegava ao
// servidor. Este armazém guarda na IndexedDB (centenas de MB) e mantém uma
// cópia em memória, para que a página continue a ler de imediato, sem
// esperas, como fazia com o localStorage.
//
// Nada se perde na mudança: os registos que já estavam no localStorage são
// copiados para a IndexedDB e só depois de confirmada a cópia saem do
// localStorage (o que liberta espaço para as outras páginas). Enquanto a
// cópia não termina, as leituras continuam a encontrar os dados no
// localStorage. Se a IndexedDB não estiver disponível (modo privado, por
// exemplo), continua a usar o localStorage como antes.
//
// Uso:
//   var IMG_LS = ZeloArmazem.criar('imagiologia', function (chave) { return /^imag_/.test(chave); });
//   IMG_LS.getItem(k) / IMG_LS.setItem(k, texto) / IMG_LS.removeItem(k) / IMG_LS.keys()
//   IMG_LS.pronto.then(function () { … tudo carregado … });
(function () {
  if (window.ZeloArmazem) return;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsKeys() { try { return Object.keys(localStorage); } catch (e) { return []; } }

  function criar(nome, eDaPagina) {
    var mem = new Map();      // chave → texto (cópia em memória da IndexedDB)
    var apagados = new Set(); // removidos nesta sessão (não voltam do localStorage)
    var db = null, semIDB = false;

    function abrir() {
      return new Promise(function (resolve) {
        if (!window.indexedDB) { resolve(null); return; }
        var req;
        try { req = indexedDB.open('zelo_armazem_' + nome, 1); } catch (e) { resolve(null); return; }
        req.onupgradeneeded = function () { if (!req.result.objectStoreNames.contains('itens')) req.result.createObjectStore('itens'); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
        setTimeout(function () { resolve(null); }, 8000); // nunca ficar à espera para sempre
      });
    }
    function tx(modo, fn) {
      return new Promise(function (resolve, reject) {
        try {
          var t = db.transaction('itens', modo), s = t.objectStore('itens'), r = fn(s);
          t.oncomplete = function () { resolve(r && r.result); };
          t.onerror = t.onabort = function () { reject(t.error); };
        } catch (e) { reject(e); }
      });
    }

    var pronto = abrir().then(function (d) {
      db = d;
      if (!db) { semIDB = true; return; }
      // 1) o que já está na IndexedDB
      return new Promise(function (resolve) {
        try {
          var t = db.transaction('itens', 'readonly'), s = t.objectStore('itens');
          var rk = s.getAllKeys(), rv = s.getAll();
          t.oncomplete = function () {
            (rk.result || []).forEach(function (k, i) { if (!mem.has(k) && !apagados.has(k)) mem.set(k, rv.result[i]); });
            resolve();
          };
          t.onerror = function () { resolve(); };
        } catch (e) { resolve(); }
      }).then(function () {
        // 2) migrar do localStorage o que ainda lá estiver
        var migrar = lsKeys().filter(function (k) { return eDaPagina(k) && !apagados.has(k); });
        if (!migrar.length) return;
        var vals = {};
        migrar.forEach(function (k) {
          var v = lsGet(k); if (v == null) return;
          // A IndexedDB já tem este registo e é mais recente? fica o da IndexedDB.
          if (mem.has(k) && maisRecente(mem.get(k), v)) return;
          vals[k] = v; mem.set(k, v);
        });
        return tx('readwrite', function (s) { Object.keys(vals).forEach(function (k) { s.put(vals[k], k); }); })
          .then(function () { migrar.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} }); })
          .catch(function (e) { console.warn('ZELO armazém: migração adiada (os dados continuam no localStorage).', e); });
      });
    });

    // Entre duas versões do mesmo registo, a que tem _ts mais recente.
    function maisRecente(a, b) {
      try { return (JSON.parse(a)._ts || 0) >= (JSON.parse(b)._ts || 0); } catch (e) { return true; }
    }

    function gravarIDB(k, v) {
      var fazer = function () {
        if (semIDB || !db) { try { localStorage.setItem(k, v); } catch (e) { console.warn('ZELO armazém: sem IndexedDB e localStorage cheio —', k); } return; }
        tx('readwrite', function (s) { s.put(v, k); }).catch(function (e) {
          console.warn('ZELO armazém: falha na IndexedDB — a tentar o localStorage.', e);
          try { localStorage.setItem(k, v); } catch (x) {}
        });
      };
      if (db || semIDB) fazer(); else pronto.then(fazer);
    }

    return {
      pronto: pronto,
      getItem: function (k) {
        if (mem.has(k)) return mem.get(k);
        if (apagados.has(k)) return null;
        return lsGet(k); // ainda não migrado (ou sem IndexedDB)
      },
      setItem: function (k, v) {
        v = String(v);
        mem.set(k, v); apagados.delete(k);
        gravarIDB(k, v);
      },
      removeItem: function (k) {
        mem.delete(k); apagados.add(k);
        try { localStorage.removeItem(k); } catch (e) {}
        var fazer = function () { if (db) tx('readwrite', function (s) { s.delete(k); }).catch(function () {}); };
        if (db || semIDB) fazer(); else pronto.then(fazer);
      },
      keys: function () {
        var ks = new Set();
        mem.forEach(function (_, k) { ks.add(k); });
        lsKeys().forEach(function (k) { if (eDaPagina(k) && !apagados.has(k)) ks.add(k); });
        return Array.from(ks);
      }
    };
  }

  window.ZeloArmazem = { criar: criar };
})();
