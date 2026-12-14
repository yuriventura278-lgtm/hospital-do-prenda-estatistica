// ── ZELO — Pequena Cirurgia: «Em observação» em vez de «Internados» ──
// Só na página controlo_pacientes_pequena_cirurgia.html. Troca apenas o TEXTO
// mostrado (ecrã e PDF): os dados gravados não mudam (o estado continua
// status:'internado', igual aos outros serviços, para os módulos comuns
// funcionarem). O destino «Internamento» (transferência) não é alterado.
(function () {
  if (window.__zeloCpObservacao) return;
  window.__zeloCpObservacao = true;

  var REGRAS = [
    [/\bDias Internados?\b/g, 'Dias em Observação'],
    [/\bDias internados?\b/g, 'Dias em observação'],
    [/\bficam no internamento\b/g, 'ficam em observação'],
    // Indicadores do estudo (só expressões seguras; o resto fica como está).
    [/\bTaxa de reinternamento\b/g, 'Taxa de reentrada'],
    [/\bReinternamentos\b/g, 'Reentradas'],
    [/\breinternamentos\b/g, 'reentradas'],
    [/\bde internamentos\b/g, 'de observações'],
    [/\bde internamento\b/g, 'de observação'],
    [/\bDE INTERNAMENTO\b/g, 'DE OBSERVAÇÃO'],
    [/\(internamentos\)/g, '(observações)'],
    [/\bdo internamento\b/g, 'da observação'],
    [/\btodos os internamentos\b/g, 'todas as observações'],
    [/^(\s*)Internamento(\s*)$/, '$1Observação$2'],
    [/\bINTERNAD[OA]S?\b/g, 'EM OBSERVAÇÃO'],
    [/\bInternad[oa]s?\b/g, 'Em observação'],
    [/\binternad[oa]s?\b/g, 'em observação']
  ];
  function trocar(s) {
    if (typeof s !== 'string' || !/nternad|NTERNAD|nternament|NTERNAMENT/.test(s)) return s;
    REGRAS.forEach(function (r) { s = s.replace(r[0], r[1]); });
    return s;
  }
  window.zeloCpObsTexto = trocar;

  // ── Ecrã ──
  var IGNORAR = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
  function tratarNo(n) {
    if (n.nodeType === 3) {
      var p = n.parentNode;
      if (p && IGNORAR[p.nodeName]) return;
      var v = n.nodeValue, t = trocar(v);
      if (t !== v) n.nodeValue = t;
      return;
    }
    if (n.nodeType !== 1 || IGNORAR[n.nodeName]) return;
    if (n.hasAttribute && n.hasAttribute('title')) { var ti = n.getAttribute('title'), tt = trocar(ti); if (tt !== ti) n.setAttribute('title', tt); }
    if (n.hasAttribute && n.hasAttribute('placeholder')) { var ph = n.getAttribute('placeholder'), pt = trocar(ph); if (pt !== ph) n.setAttribute('placeholder', pt); }
    var w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT, null), x;
    while ((x = w.nextNode())) tratarNo(x);
    var els = n.querySelectorAll ? n.querySelectorAll('[title],[placeholder]') : [];
    for (var i = 0; i < els.length; i++) {
      ['title', 'placeholder'].forEach(function (a) { var e = els[i], v = e.getAttribute(a); if (v) { var t = trocar(v); if (t !== v) e.setAttribute(a, t); } });
    }
  }
  function iniciar() {
    tratarNo(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.type === 'characterData') tratarNo(m.target);
        else if (m.type === 'attributes') tratarNo(m.target);
        else for (var i = 0; i < m.addedNodes.length; i++) tratarNo(m.addedNodes[i]);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder'] });
  }
  if (document.body) iniciar(); else document.addEventListener('DOMContentLoaded', iniciar);

  // ── PDF: o texto escrito no documento (títulos, tabelas e notas) ──
  function embrulharDoc(d) {
    if (!d || d.__zeloObs || typeof d.text !== 'function') return d;
    var orig = d.text;
    d.text = function (txt) {
      var a = Array.prototype.slice.call(arguments);
      a[0] = Array.isArray(txt) ? txt.map(trocar) : trocar(txt);
      return orig.apply(this, a);
    };
    d.__zeloObs = true;
    return d;
  }
  function ligarPDF() {
    var Z = window.ZeloPDF;
    if (!Z || Z.__zeloObs || typeof Z.novo !== 'function') return !!(Z && Z.__zeloObs);
    var novo = Z.novo;
    Z.novo = function () { return embrulharDoc(novo.apply(this, arguments)); };
    // ZeloPDF.criar() cria o documento por dentro (sem passar por Z.novo).
    if (typeof Z.criar === 'function') { var criar = Z.criar; Z.criar = function () { var p = criar.apply(this, arguments); if (p && p.d) embrulharDoc(p.d); return p; }; }
    Z.__zeloObs = true;
    return true;
  }

  // ── Gráficos Power BI (ecrã e imagens do PDF): rótulos e títulos ──
  function cfgTrocar(o, nivel) {
    if (nivel > 8 || !o || typeof o !== 'object') return o;
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (typeof v === 'string') { var t = trocar(v); if (t !== v) o[k] = t; }
      else if (v && typeof v === 'object' && !(v instanceof Node)) cfgTrocar(v, nivel + 1);
    });
    return o;
  }
  function ligarPBI() {
    var P = window.ZeloPBI;
    if (!P || P.__zeloObs) return !!(P && P.__zeloObs);
    if (typeof P.marca === 'function') { var marca = P.marca; P.marca = function (cfg) { var a = Array.prototype.slice.call(arguments); a[0] = cfgTrocar(cfg, 0); return marca.apply(this, a); }; }
    if (typeof P.imagens === 'function') { var imagens = P.imagens; P.imagens = function (cfgs) { var a = Array.prototype.slice.call(arguments); if (Array.isArray(cfgs)) cfgs.forEach(function (c) { cfgTrocar(c, 0); }); return imagens.apply(this, a); }; }
    P.__zeloObs = true;
    return true;
  }
  function ligarTudo() { var a = ligarPDF(), b = ligarPBI(); return a && b; }
  if (!ligarTudo()) { var t = 0, iv = setInterval(function () { if (ligarTudo() || ++t > 240) clearInterval(iv); }, 500); }
})();
