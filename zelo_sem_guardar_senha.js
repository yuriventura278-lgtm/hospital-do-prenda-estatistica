// ── ZELO — O navegador não guarda nem preenche palavras-passe ──
// Em computadores partilhados, o gestor de palavras-passe do navegador
// («Gerir palavras-passe» do Edge/Chrome) guardava as palavras-passe de quem
// entrava, e qualquer pessoa no mesmo computador as podia ver. Este módulo
// faz com que o navegador não reconheça os campos de palavra-passe do ZELO:
// • o campo passa a ser de texto com os caracteres escondidos (●●●), por isso
//   o navegador não oferece «Guardar palavra-passe» nem a preenche sozinho;
// • o código das páginas continua igual: campo.type continua a responder
//   'password' (ou 'text' quando se carrega no olho para a mostrar).
// Navegadores sem suporte para esconder caracteres num campo de texto ficam
// como estavam (campo de palavra-passe normal) — nunca se mostra a palavra-passe.
// As palavras-passe JÁ guardadas no navegador têm de ser apagadas nas
// definições do próprio navegador (não é possível a partir de uma página).
(function () {
  'use strict';
  if (window.__zeloSemGuardarSenha) return; window.__zeloSemGuardarSenha = true;
  var suporta = false;
  try { suporta = !!(window.CSS && CSS.supports && CSS.supports('-webkit-text-security', 'disc')); } catch (e) {}
  if (!suporta) return;
  var st = document.createElement('style');
  st.textContent = 'input.zsg-oculta{-webkit-text-security:disc!important}';
  (document.head || document.documentElement).appendChild(st);
  var desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'type');
  function proteger(inp) {
    if (!inp || inp.__zsg || inp.tagName !== 'INPUT' || (inp.getAttribute('type') || '').toLowerCase() !== 'password') return;
    inp.__zsg = true;
    var oculta = true;
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off'); inp.setAttribute('spellcheck', 'false');
    inp.setAttribute('data-lpignore', 'true'); inp.setAttribute('data-1p-ignore', 'true');
    if (/^pass(word)?$/i.test(inp.getAttribute('name') || '')) inp.setAttribute('name', 'zsg-' + Math.random().toString(36).slice(2, 8));
    desc.set.call(inp, 'text'); inp.classList.add('zsg-oculta');
    try {
      Object.defineProperty(inp, 'type', {
        configurable: true,
        get: function () { return oculta ? 'password' : 'text'; },
        set: function (v) { oculta = String(v).toLowerCase() === 'password'; inp.classList.toggle('zsg-oculta', oculta); }
      });
    } catch (e) {}
  }
  function varrer(raiz) { try { [].forEach.call((raiz || document).querySelectorAll('input[type="password" i]'), proteger); } catch (e) {} }
  varrer(document);
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === 'attributes') proteger(m.target);
      else [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) { proteger(n); varrer(n); } });
    });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['type'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { varrer(document); });
})();
