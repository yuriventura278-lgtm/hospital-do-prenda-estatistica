// ── ZELO — Gráficos Power BI em todo o sistema ──
// 1) ZeloPBI.marca(cfg, altura): devolve um <div> que, ao entrar na página,
//    passa a ser um gráfico Chart.js (com o estilo Power BI de zelo_graficos.js).
//    Serve para trocar gráficos SVG/HTML feitos à mão por gráficos Chart.js
//    sem mudar a forma como cada página monta o seu HTML.
// 2) Listas de barras em HTML (relatórios do Banco de Urgência e do DNH,
//    Laboratório, Consulta Externa, Controlo de Pacientes, Dias-cama) são
//    convertidas sozinhas num gráfico de barras horizontais. As linhas
//    originais ficam na página (escondidas) com os mesmos valores — nenhum
//    dado é retirado; o gráfico mostra os mesmos rótulos e números.
(function () {
  'use strict';
  if (window.ZeloPBI) return;
  var pendentes = {}, seq = 0, graficos = [];
  var src = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/zelo_pbi\.js(\?.*)?$/, 'chart.umd.min.js') : 'chart.umd.min.js'; })();

  function comChart(fn) {
    if (window.Chart) return fn();
    var s = document.querySelector('script[data-zelo-pbi-chart]') || document.querySelector('script[src*="chart.umd"],script[src*="chart.js@"]');
    if (!s) { s = document.createElement('script'); s.src = src; s.setAttribute('data-zelo-pbi-chart', '1'); document.head.appendChild(s); }
    // Se o Chart.js da internet (CDN) falhar ou demorar (rede lenta / sem
    // rede), usa a cópia local guardada pela aplicação (funciona offline).
    var t0 = Date.now(), local = false;
    function usarLocal() {
      if (local || window.Chart) return; local = true;
      var l = document.createElement('script'); l.src = src; l.setAttribute('data-zelo-pbi-chart', 'local'); document.head.appendChild(l);
    }
    if (s.src && s.src.indexOf(location.origin) !== 0) s.addEventListener('error', usarLocal);
    (function esperar() { if (window.Chart) return fn(); var t = Date.now() - t0; if (t > 2500) usarLocal(); if (t > 20000) return; setTimeout(esperar, 80); })();
  }
  function num(t) {
    var s = String(t == null ? '' : t).replace(/[\s ]/g, '').replace(/[^\d,.\-]/g, '');
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[,.](?=\d{3}(\D|$))/g, '');
    var n = parseFloat(s); return isNaN(n) ? 0 : n;
  }
  function corDe(el) {
    if (!el) return null;
    var c = el.style && el.style.background || el.style && el.style.backgroundColor || '';
    if (!c || /var\(/.test(c)) { try { c = getComputedStyle(el).backgroundColor; } catch (e) {} }
    if (!c || c === 'transparent' || /rgba\(0, 0, 0, 0\)/.test(c)) return null;
    return c;
  }
  function limpar() { graficos = graficos.filter(function (g) { if (!document.body.contains(g.canvas)) { try { g.destroy(); } catch (e) {} return false; } return true; }); }

  // ── 1) gráficos marcados ──
  function marca(cfg, altura, extraClasse) {
    var id = 'p' + (++seq); pendentes[id] = cfg;
    return '<div class="zelo-pbi ' + (extraClasse || '') + '" data-zelo-pbi="' + id + '" style="position:relative;height:' + (altura || 240) + 'px;width:100%"><canvas></canvas></div>';
  }
  function montarMarcados(raiz) {
    var els = (raiz || document).querySelectorAll('[data-zelo-pbi]');
    if (!els.length) return;
    comChart(function () {
      Array.prototype.forEach.call(els, function (el) {
        var id = el.getAttribute('data-zelo-pbi'), cfg = pendentes[id]; if (!cfg || el.__pbi) return;
        el.__pbi = true; delete pendentes[id];
        cfg.options = cfg.options || {}; if (cfg.options.maintainAspectRatio == null) cfg.options.maintainAspectRatio = false; if (cfg.options.responsive == null) cfg.options.responsive = true;
        try { graficos.push(new window.Chart(el.querySelector('canvas'), cfg)); } catch (e) { console.warn('ZELO: gráfico', e); }
      });
    });
  }

  // ── 2) listas de barras em HTML → barras horizontais ──
  // Cada tipo: linha, rótulo, valor, elemento da cor e texto extra (aparece no detalhe).
  var TIPOS = [
    { linha: '.bu-barra', rot: 'span', val: 'b', cor: 'div > i', extra: 'em' },
    { linha: '.dnh-barra', rot: 'span', val: 'b', cor: 'div > i', extra: 'em' },
    { linha: '.exec-bar-row', rot: '.exec-bar-label', val: '.exec-bar-num', cor: '.exec-bar-fill' },
    { linha: '.dash-pat-row', rot: '.dash-pat-nome', val: '.dash-pat-num', cor: '.dash-pat-bar-fill' },
    { linha: '.ce-rank-linha', rot: '.ce-rank-nome', val: '.ce-rank-num', cor: '.ce-rank-fill' },
    { linha: '.cprel-bar', rot: 'span', val: 'b', duplo: true },
    { linha: '.barras > .ln', rot: 'span', val: 'b', cor: 'em > i' }
  ];
  function grupos() {
    var out = [];
    TIPOS.forEach(function (t) {
      var vistos = [];
      Array.prototype.forEach.call(document.querySelectorAll(t.linha), function (l) {
        if (l.__pbiFonte || vistos.indexOf(l) >= 0 || l.closest('[data-zelo-pbi-sem]')) return;
        var g = [l], n = l.nextElementSibling;
        while (n && n.matches(t.linha) && !n.__pbiFonte) { g.push(n); n = n.nextElementSibling; }
        g.forEach(function (x) { vistos.push(x); });
        out.push({ t: t, linhas: g });
      });
    });
    return out;
  }
  function converter(gr) {
    var t = gr.t, ls = gr.linhas, primeira = ls[0];
    var rot = [], val = [], cores = [], extras = [], M = [], F = [], txt = [];
    ls.forEach(function (l) {
      var r = l.querySelector(t.rot), v = l.querySelector(t.val);
      rot.push((r ? (r.getAttribute('title') || r.textContent) : '').trim());
      if (t.duplo) {
        var is = l.querySelectorAll('i'), m = 0, f = 0;
        Array.prototype.forEach.call(is, function (i) { var ti = i.getAttribute('title') || ''; if (/^Mulheres/.test(ti)) f = num(ti); else if (/^Homens/.test(ti)) m = num(ti); });
        M.push(m); F.push(f); val.push(num(v && v.textContent));
      } else {
        val.push(num(v && v.textContent)); txt.push(v ? v.textContent.trim() : '');
        cores.push(corDe(t.cor && l.querySelector(t.cor)));
        var e = t.extra && l.querySelector(t.extra); extras.push(e ? e.textContent.trim() : '');
      }
    });
    var caixa = document.createElement('div'); caixa.className = 'zelo-pbi zelo-pbi-hb';
    var alt = Math.max(70, ls.length * (ls.length > 12 ? 22 : 28) + 26);
    caixa.style.cssText = 'position:relative;width:100%;height:' + alt + 'px;margin:4px 0 6px';
    caixa.innerHTML = '<canvas></canvas>';
    primeira.parentNode.insertBefore(caixa, primeira);
    ls.forEach(function (l) { l.__pbiFonte = true; l.classList.add('zelo-pbi-fonte'); });
    // a percentagem/nota que aparecia ao lado da barra passa para o rótulo (nada fica escondido)
    var curto = rot.map(function (x, i) { var c = x.length > 40 ? x.slice(0, 39) + '…' : x; var e = extras[i]; return e && /\d/.test(e) ? c + ' (' + e + ')' : c; });
    var cfg;
    if (t.duplo) {
      cfg = { type: 'bar', data: { labels: curto, datasets: [{ label: 'Mulheres', data: F, backgroundColor: '#E044A7', zeloManterCores: true }, { label: 'Homens', data: M, backgroundColor: '#118DFF', zeloManterCores: true }] },
        options: { indexAxis: 'y', scales: { x: { stacked: true }, y: { stacked: true } }, plugins: { legend: { display: true } } } };
    } else {
      // cores com significado ficam (triagem, óbitos a vermelho…); o azul antigo passa ao azul do Power BI
      var AZUIS = /^(rgb\(11, ?92, ?173\)|#0b5cad|rgb\(30, ?79, ?138\)|rgb\(11, ?79, ?148\)|#0b4f94|rgb\(37, ?99, ?235\))$/i;
      var ds = { label: '', data: val };
      if (cores.some(function (c) { return c && !AZUIS.test(c.replace(/\s+/g, ' ')); })) { ds.backgroundColor = cores.map(function (c) { return !c || AZUIS.test(c) ? '#118DFF' : c; }); ds.zeloManterCores = true; }
      cfg = { type: 'bar', data: { labels: curto, datasets: [ds] }, options: { indexAxis: 'y',
        // linhas que abriam algo ao clicar (ex.: serviço nos Dias-cama): o clique na barra faz o mesmo
        onClick: function (ev, els) { if (els && els.length) { var l = ls[els[0].index]; if (l) l.click(); } },
        onHover: function (ev, els) { var c = ev.native && ev.native.target; if (c) c.style.cursor = els && els.length && ls[els[0].index] && (ls[els[0].index].onclick || ls[els[0].index].dataset.s) ? 'pointer' : 'default'; },
        plugins: { legend: { display: false }, tooltip: { callbacks: {
        title: function (it) { return rot[it[0].dataIndex]; }, label: function (c) { return txt[c.dataIndex] || String(c.raw); }, afterLabel: function (c) { return extras[c.dataIndex] || ''; } } } } } };
    }
    cfg.options.maintainAspectRatio = false; cfg.options.responsive = true;
    // todos os rótulos à vista (sem saltar linhas)
    cfg.options.scales = cfg.options.scales || {}; cfg.options.scales.y = Object.assign({}, cfg.options.scales.y, { ticks: { autoSkip: false } });
    comChart(function () { try { graficos.push(new window.Chart(caixa.querySelector('canvas'), cfg)); } catch (e) { console.warn('ZELO: gráfico', e); } });
  }
  var pedido = null;
  function passar() {
    pedido = null; limpar(); montarMarcados(document);
    grupos().forEach(converter);
  }
  function pedir() { if (!pedido) pedido = (window.requestAnimationFrame || setTimeout)(passar); }

  var css = document.createElement('style');
  css.textContent = '.zelo-pbi-fonte{display:none !important}.zelo-pbi canvas{display:block}' +
    '@media print{.zelo-pbi canvas{max-width:100% !important}}';
  (document.head || document.documentElement).appendChild(css);
  // Só volta a percorrer a página quando entra uma lista de barras ou um gráfico
  // marcado, ou quando sai um gráfico (para o libertar). Antes percorria a
  // página inteira a cada alteração — pesado nas páginas grandes ao abrir.
  var SEL = TIPOS.map(function (t) { return t.linha; }).concat(['[data-zelo-pbi]']).join(',');
  function relevante(regs) {
    for (var i = 0; i < regs.length; i++) {
      var a = regs[i].addedNodes, r = regs[i].removedNodes, j, n;
      for (j = 0; j < a.length; j++) { n = a[j]; if (n.nodeType === 1 && (n.matches(SEL) || n.querySelector(SEL))) return true; }
      if (graficos.length) for (j = 0; j < r.length; j++) { n = r[j]; if (n.nodeType === 1 && (n.matches('canvas,.zelo-pbi') || n.querySelector('canvas'))) return true; }
    }
    return false;
  }
  function ligar() { passar(); new MutationObserver(function (regs) { try { if (relevante(regs)) pedir(); } catch (e) { pedir(); } }).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) ligar(); else document.addEventListener('DOMContentLoaded', ligar);

  // linha de referência (ex.: 85% de ocupação, lotação)
  function linhaRef(valor, cor, eixo, rotulo) {
    return { id: 'zeloRef' + (++seq), afterDatasetsDraw: function (ch) {
      var s = ch.scales[eixo || 'y'], a = ch.chartArea, c = ch.ctx; if (!s) return; var p = s.getPixelForValue(valor);
      c.save(); c.strokeStyle = cor || '#E66C37'; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath();
      if ((eixo || 'y') === 'y') { c.moveTo(a.left, p); c.lineTo(a.right, p); } else { c.moveTo(p, a.top); c.lineTo(p, a.bottom); }
      c.stroke(); if (rotulo) { c.setLineDash([]); c.fillStyle = cor || '#E66C37'; c.font = "600 10.5px 'Segoe UI', Inter, sans-serif"; c.textAlign = 'right'; c.fillText(rotulo, (eixo || 'y') === 'y' ? a.right : p - 4, (eixo || 'y') === 'y' ? p - 4 : a.top + 10); }
      c.restore(); } };
  }
  // Desenha gráficos fora do ecrã e devolve imagens JPEG leves (para os PDF).
  // Opcional em cada cfg: __dpr (resolução), __png (PNG sem perdas), __q (qualidade JPEG).
  // cfgs: lista de configurações Chart.js; w/h em px. Nunca falha: se o
  // Chart.js não carregar, devolve null para cada gráfico.
  function imagens(cfgs, w, h) {
    return new Promise(function (ok) {
      var feito = false, t = setTimeout(function () { if (!feito) { feito = true; ok(cfgs.map(function () { return null; })); } }, 8000);
      comChart(function () {
        if (feito) return;
        var caixa = document.createElement('div');
        caixa.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + (w || 900) + 'px;pointer-events:none';
        document.body.appendChild(caixa);
        var out = cfgs.map(function (cfg) {
          if (!cfg) return null;
          try {
            var cv = document.createElement('canvas'); cv.width = (cfg.__w || w || 900); cv.height = (cfg.__h || h || 380);
            cv.style.width = cv.width + 'px'; cv.style.height = cv.height + 'px'; caixa.appendChild(cv);
            cfg.options = cfg.options || {}; cfg.options.animation = false; cfg.options.responsive = false; cfg.options.devicePixelRatio = cfg.__dpr || 1.5;   // __dpr: mais nitidez quando a página pede (ex.: relatório do hospital)
            cfg.plugins = (cfg.plugins || []).concat([{ id: 'zeloFundoBranco', beforeDraw: function (ch) { var c = ch.ctx; c.save(); c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#fff'; c.fillRect(0, 0, ch.width, ch.height); c.restore(); } }]);
            var ch = new window.Chart(cv, cfg); var url = cfg.__png ? ch.toBase64Image('image/png') : ch.toBase64Image('image/jpeg', cfg.__q || 0.88); ch.destroy();
            return { url: url, w: cv.width, h: cv.height };
          } catch (e) { console.warn('ZELO: imagem do gráfico', e); return null; }
        });
        try { document.body.removeChild(caixa); } catch (e) {}
        feito = true; clearTimeout(t); ok(out);
      });
    });
  }
  // Paleta viva do Power BI (para gráficos coloridos).
  var CORES = ['#118DFF', '#E66C37', '#1AAB40', '#E044A7', '#744EC2', '#D9B300', '#12239E', '#D64550', '#197278', '#6B007B', '#0FA3B1', '#F28C28'];
  window.ZeloPBI = { linhaRef: linhaRef, marca: marca, montar: montarMarcados, comChart: comChart, converter: passar, imagens: imagens, CORES: CORES };
})();
