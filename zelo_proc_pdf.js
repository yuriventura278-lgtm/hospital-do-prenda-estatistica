// ── ZELO — PDFs dos Procedimentos de Enfermagem: design «Claro Clínico» ──
// Só o desenho muda; a organização (secções, tabelas, ordem, números) fica igual.
//   • cabeçalho branco: logótipo, título escuro, «Hospital do Prenda · …» e
//     uma linha azul por baixo (em vez da faixa azul-escura);
//   • caixas de totais: cartões brancos com contorno, faixa e número na cor
//     de cada caixa (dia, noite, total… mantêm a sua cor);
//   • barras de secção: azul-claro com o título em azul;
//   • tabelas: cabeçalho azul, linhas alternadas suaves, zeros em cinzento,
//     linhas TOTAL em azul-claro;
//   • rodapé leve com «Página X de Y».
// Aplica-se só nas páginas de procedimentos (carregado só nelas) e só quando
// pedido (ZELO_PROC_PDF_ESTILO); por omissão vale o modelo do BU.
(function () {
  'use strict';
  if (window.__zeloProcPdf) return;
  window.__zeloProcPdf = true;
  var AZUL = '#0B5CAD', AZUL2 = '#0B4F94', TINT = '#E8F1FB', TINTA = '#0F1B2D', CINZA = '#4A5A70', CINZA2 = '#7A889C', LINHA = '#E3E8EF', ALT = '#F6F8FB', ZERO = '#A3AEBD';
  var SERVICO = 'Serviço de Admissão e Arquivo Médico Estatístico';

  function hex(c) { if (Array.isArray(c)) return '#' + c.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join(''); return String(c || '#000000'); }
  function rgb(h) { h = hex(h).replace('#', ''); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function luz(h) { var c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }

  // Estilo: 'A' = Claro Clínico (cabeçalho branco); 'B' = Institucional minimalista (faixa azul).
  function estB() { return window.ZELO_PROC_PDF_ESTILO === 'B'; }
  function mistura(c, f) { var a = rgb(c); return hex(a.map(function (v) { return v + (255 - v) * f; })); }
  var CAB_B = '#EEF2F7';
  function pronto() { return window.ZeloPDF && typeof window.ZeloPDF.padronizar === 'function'; }
  function ligar() {
    var Z = window.ZeloPDF, limpar = Z.limpar || function (t) { return String(t == null ? '' : t); };
    function dims(d) { var W = d.internal.pageSize.getWidth(), H = d.internal.pageSize.getHeight(); return { W: W, H: H, M: 13 }; }
    function autorAtual() { try { var n = sessionStorage.getItem('zeloNome'); return n ? 'Documento exportado por: ' + n : ''; } catch (e) { return ''; } }

    // ── cabeçalho branco ──
    function cabecalho(d, titulo, sub) {
      var g = dims(d), W = g.W, M = g.M, x = M + 20, larg = W - M - x - 44;
      var tit = limpar(titulo), tam = 15;
      d.setFont('helvetica', 'bold'); d.setFontSize(tam);
      while (tam > 11 && d.getTextWidth(tit) > larg) { tam -= 0.5; d.setFontSize(tam); }
      var linhasTit = d.splitTextToSize(tit, larg);
      d.setFont('helvetica', 'normal'); d.setFontSize(9.5);
      var linhasSub = d.splitTextToSize('Hospital do Prenda' + (sub ? ' · ' + limpar(sub) : ''), larg);
      var altTit = linhasTit.length * tam * 0.42, altSub = linhasSub.length * 4.1;
      var H = Math.max(26, 7 + altTit + 2 + altSub + 5);
      var B = estB();
      d.setFillColor(B ? AZUL : '#FFFFFF'); d.rect(0, 0, W, H, 'F');
      if (B) { d.setFillColor('#FFFFFF'); d.roundedRect(M, (H - 17) / 2, 17, 17, 2.5, 2.5, 'F'); }
      try { d.addImage(Z.LOGO, 'JPEG', M + (B ? 1 : 0), (H - 15) / 2, 15, 15); } catch (e) {}
      var y = (H - (altTit + 2 + altSub)) / 2 + tam * 0.34;
      d.setTextColor(B ? '#FFFFFF' : TINTA); d.setFont('helvetica', 'bold'); d.setFontSize(tam);
      linhasTit.forEach(function (l) { d.text(l, x, y); y += tam * 0.42; });
      y += 2 - tam * 0.42 + 4.1;
      d.setTextColor(B ? '#D6E6F7' : CINZA); d.setFont('helvetica', 'normal'); d.setFontSize(9.5);
      linhasSub.forEach(function (l) { d.text(l, x, y); y += 4.1; });
      d.setFont('helvetica', 'bold'); d.setFontSize(7.5); d.setTextColor(B ? '#D6E6F7' : CINZA2);
      d.text('PROCEDIMENTOS DE ENFERMAGEM', W - M, H / 2 - 1.5, { align: 'right' });
      d.setFontSize(10); d.setTextColor(B ? '#FFFFFF' : AZUL); d.text('ZELO', W - M, H / 2 + 3.5, { align: 'right', charSpace: 1.4 });
      if (d.setCharSpace) d.setCharSpace(0);
      if (!B) { d.setFillColor(AZUL); d.rect(M, H, W - 2 * M, 0.9, 'F'); }
      d.setTextColor(TINTA); d.setFont('helvetica', 'normal');
      return H + (B ? 0 : 0.9) + 7;
    }
    function cabecalhoCompacto(d, titulo, sub) {
      var g = dims(d), W = g.W, M = g.M;
      var B = estB();
      d.setFillColor(B ? AZUL : '#FFFFFF'); d.rect(0, 0, W, 15, 'F');
      if (B) { d.setFillColor('#FFFFFF'); d.roundedRect(M, 2, 11, 11, 1.5, 1.5, 'F'); }
      try { d.addImage(Z.LOGO, 'JPEG', M + (B ? 0.5 : 0), 2.5, 10, 10); } catch (e) {}
      d.setTextColor(B ? '#FFFFFF' : TINTA); d.setFont('helvetica', 'bold'); d.setFontSize(11);
      d.text('HOSPITAL DO PRENDA · ' + limpar(titulo), M + 13, 7);
      d.setFont('helvetica', 'normal'); d.setFontSize(8.5); d.setTextColor(B ? '#D6E6F7' : CINZA);
      d.text(SERVICO + (sub ? ' · ' + limpar(sub) : ''), M + 13, 12);
      if (!B) { d.setFillColor(AZUL); d.rect(M, 15, W - 2 * M, 0.7, 'F'); }
      d.setTextColor(TINTA);
      return 19;
    }
    function rodape(d, autorTxt) {
      if (autorTxt === undefined) autorTxt = autorAtual();
      var n = d.getNumberOfPages(), quando = new Date().toLocaleString('pt-PT');
      for (var i = 1; i <= n; i++) {
        d.setPage(i);
        var g = dims(d), W = g.W, H = g.H, M = g.M;
        d.setFillColor(LINHA); d.rect(M, H - 14, W - 2 * M, 0.4, 'F');
        d.setFont('helvetica', 'bold'); d.setFontSize(8.5); d.setTextColor(CINZA);
        d.text(SERVICO, M, H - 9);
        d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(CINZA2);
        d.text('Hospital do Prenda · Gerado em ' + quando + (autorTxt ? ' · ' + limpar(autorTxt).replace(/^Documento exportado por:\s*/, 'por ') : ''), M, H - 5);
        d.setFont('helvetica', 'bold'); d.setFontSize(8.5); d.setTextColor(AZUL);
        d.text('Página ' + i + ' de ' + n, W - M, H - 9, { align: 'right' });
      }
      d.setTextColor(TINTA);
    }
    function rodapeCompacto(d, autorTxt) {
      if (autorTxt === undefined) autorTxt = autorAtual();
      var n = d.getNumberOfPages();
      for (var i = 1; i <= n; i++) {
        d.setPage(i);
        var g = dims(d), W = g.W, H = g.H, M = g.M;
        d.setFillColor(LINHA); d.rect(M, H - 7, W - 2 * M, 0.3, 'F');
        d.setFont('helvetica', 'normal'); d.setFontSize(7); d.setTextColor(CINZA2);
        d.text(SERVICO + ' · Hospital do Prenda · Gerado em ' + new Date().toLocaleString('pt-PT') + (autorTxt ? ' · ' + limpar(autorTxt) : ''), M, H - 3);
        d.setFont('helvetica', 'bold'); d.setTextColor(AZUL);
        d.text('Página ' + i + ' de ' + n, W - M, H - 3, { align: 'right' });
      }
    }

    // ── documento: barras, caixas e tabelas ──
    var origPadronizar = Z.padronizar;
    function padronizar(d) {
      d = origPadronizar(d);
      if (!d || d.__zeloProcPdf) return d;
      d.__zeloProcPdf = true;
      var zonas = [];                       // zonas (caixas/barras) onde o texto branco passa a escuro
      function zonaDe(x, y) { for (var i = zonas.length - 1; i >= 0; i--) { var z = zonas[i]; if (z.p === d.internal.getCurrentPageInfo().pageNumber && x >= z.x - 0.5 && x <= z.x + z.w + 0.5 && y >= z.y - 0.5 && y <= z.y + z.h + 1) return z; } return null; }
      // caixas de totais: fundo escuro → cartão branco com contorno e faixa na cor da caixa
      var rr = d.roundedRect;
      d.roundedRect = function (x, y, w, h, rx, ry, estilo) {
        var cor = hex(d.getFillColor());
        if (estilo === 'F' && luz(cor) < 0.55 && h >= 10 && h <= 24 && w > 20) {
          if (estB()) { d.setFillColor(mistura(cor, 0.9)); rr.call(d, x, y, w, h, 2, 2, 'F'); }
          else {
            d.setFillColor('#FFFFFF'); d.setDrawColor(LINHA); d.setLineWidth(0.3);
            rr.call(d, x, y, w, h, 1.8, 1.8, 'FD');
            d.setFillColor(cor); d.rect(x, y + 1.2, 1.4, h - 2.4, 'F');
          }
          zonas.push({ x: x, y: y, w: w, h: h, cor: cor, tipo: 'caixa', p: d.internal.getCurrentPageInfo().pageNumber });
          d.setFillColor(cor);
          return d;
        }
        return rr.apply(d, arguments);
      };
      // texto claro dentro das zonas → cores escuras (o número fica na cor da caixa)
      var tx = d.text;
      d.text = function (t, x, y) {
        var z = typeof x === 'number' ? zonaDe(x, y) : null;
        if (z) {
          var c = hex(d.getTextColor());
          if (luz(c) > 0.62) {
            var tam = d.getFontSize(), grande = tam >= 12, novoTam = z.tipo === 'caixa' && !grande && tam < 8.5 ? 8.5 : tam;
            d.setTextColor(z.tipo === 'barra' ? AZUL2 : grande ? (luz(z.cor) < 0.2 ? AZUL2 : z.cor) : CINZA);
            if (novoTam !== tam) d.setFontSize(novoTam);
            var r = tx.apply(d, arguments); d.setTextColor(c); if (novoTam !== tam) d.setFontSize(tam); return r;
          }
        }
        return tx.apply(d, arguments);
      };
      d.__zeloZona = function (z) { z.p = d.internal.getCurrentPageInfo().pageNumber; zonas.push(z); };
      // tabelas: cabeçalho azul, zeros em cinzento, TOTAL em azul-claro
      var at = d.autoTable;
      d.autoTable = function (opts) {
        opts = opts || {};
        var o = {}; Object.keys(opts).forEach(function (k) { o[k] = opts[k]; });
        var dpc = opts.didParseCell;
        o.didParseCell = function (data) {
          if (typeof dpc === 'function') dpc.call(this, data);
          var s = data.cell.styles;
          var B = estB();
          if (B) s.lineWidth = data.section === 'head' ? { top: 0, right: 0, bottom: 0.6, left: 0 } : { top: 0, right: 0, bottom: 0.25, left: 0 };
          if (data.section === 'head') { s.fillColor = B ? CAB_B : AZUL; s.textColor = B ? TINTA : '#FFFFFF'; s.lineColor = B ? AZUL : AZUL; }
          else if (data.section === 'body') {
            s.lineColor = LINHA;
            if (B) s.fillColor = '#FFFFFF';
            else if (data.row.index % 2 === 1 && (!s.fillColor || luz(hex(s.fillColor)) > 0.9)) s.fillColor = ALT;
            var txt = [].concat(data.cell.text || []).join('').trim();
            if (txt === '0' && data.column.index > 0) s.textColor = ZERO;
          }
          else if (data.section === 'foot') { s.fillColor = TINT; s.textColor = AZUL2; s.fontStyle = 'bold'; }
        };
        var dpc2 = o.didParseCell;
        // as linhas TOTAL (pintadas depois pelo modelo geral) ficam em azul-claro
        o.willDrawCell = function (data) {
          if (typeof opts.willDrawCell === 'function') opts.willDrawCell.call(this, data);
          var raw = data.row && data.row.raw, c0 = raw && (Array.isArray(raw) ? raw[0] : raw[Object.keys(raw)[0]]);
          if (c0 && typeof c0 === 'object' && c0.content != null) c0 = c0.content;
          if (data.section === 'body' && /^\s*TOTAL/i.test(String(c0 == null ? '' : c0))) {
            var tf = estB() ? CAB_B : TINT; d.setFillColor(tf); data.cell.styles.fillColor = tf; data.cell.styles.textColor = estB() ? TINTA : AZUL2;
          }
        };
        o.didParseCell = dpc2;
        o.styles = Object.assign({}, opts.styles || {}, { lineColor: LINHA, lineWidth: estB() ? { top: 0, right: 0, bottom: 0.25, left: 0 } : 0.2 });
        return at.call(d, o);
      };
      return d;
    }
    // barra de secção: azul-claro com faixa azul; o título (escrito a branco pela página) fica azul
    function barra(d, x, y, w, h) {
      if (estB()) {   // só o título em azul com um traço fino por baixo
        d.setFillColor(AZUL); d.rect(x, y + h - 0.4, w, 0.5, 'F');
        if (d.__zeloZona) d.__zeloZona({ x: x, y: y, w: w, h: h, cor: AZUL, tipo: 'barra' });
        d.setFillColor('#FFFFFF'); return;
      }
      d.setFillColor(TINT);
      var rr = Object.getPrototypeOf(d).roundedRect || d.roundedRect;
      rr.call(d, x, y, w, h, 1.6, 1.6, 'F');
      d.setFillColor(AZUL); d.rect(x, y, 1.4, h, 'F');
      if (d.__zeloZona) d.__zeloZona({ x: x, y: y, w: w, h: h, cor: AZUL, tipo: 'barra' });
      d.setFillColor(TINT);
    }
    Z.cabecalho = cabecalho; Z.cabecalhoCompacto = cabecalhoCompacto; Z.rodape = rodape; Z.rodapeCompacto = rodapeCompacto;
    Z.padronizar = padronizar; Z.barra = barra;
  }
  // Decisão do hospital: todos os PDF seguem o modelo do Banco de Urgência
  // (zelo_pdf.js). Este desenho próprio só se usa se for pedido de propósito
  // (window.ZELO_PROC_PDF_ESTILO = 'A' ou 'B'); o código fica guardado.
  var n = 0; (function tentar() { if (window.ZELO_PROC_PDF_ESTILO !== 'A' && window.ZELO_PROC_PDF_ESTILO !== 'B') return; if (pronto()) return ligar(); if (++n > 100) return; setTimeout(tentar, 100); })();
})();
