// ── ZELO — Modelo geral de documento PDF ──
// Um único tipo de PDF para todo o sistema (a pedido), com base no modelo da
// Consulta Externa e o cabeçalho melhorado:
//   • cabeçalho compacto em degradé azul com o logótipo, o título e
//     "Hospital do Prenda · período" (o serviço fica no rodapé);
//   • secções numeradas, caixas de indicadores, tabelas com cabeçalho
//     repetido em cada página e linhas "TOTAL" em destaque;
//   • rodapé com o serviço, data, quem exportou e "Pág. X/Y";
//   • letra 12 (as tabelas só descem até 10 se uma palavra não couber).
// Duas formas de usar:
//   1) ZeloPDF.criar() → {d, cab, secT, kv, tabela, txt, quebra, rodape, …}
//      (mesma forma que CE.criarPDF, usada pela Consulta Externa);
//   2) funções soltas com o documento como 1.º argumento, para páginas que
//      usam jsPDF-AutoTable: ZeloPDF.cabecalho(d, …), ZeloPDF.autoTable(d, {…}),
//      ZeloPDF.rodape(d, …).
(function(){
  // Logótipo do Hospital do Prenda (os PDFs levam o logótipo do hospital).
  var LOGO = "data:image/jpeg;base64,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";
  var NAVY='#1F2F45', NAVY3='#2B415E', CYAN='#22D3EE', AZUL='#3E5C87', CINZA='#475569',
      LINHA='#CBD5E1', PRETO='#0F172A', FUNDO='#F1F5F9', TOTAL_BG='#E0F2FE';
  var SERVICO = 'Serviço de Admissão e Arquivo Médico Estatístico';
  // Modelo do PDF do Movimento do Banco de Urgência (a pedido: todo o sistema
  // com este modelo): moldura no cabeçalho, secções com o número num círculo,
  // tabelas em grelha preta e branca, caixas de indicadores com contorno e
  // rodapé «Hospital do Prenda · Serviço de Estatística · Página X de Y».
  var BU_TXT = [20, 20, 20], BU_LINHA = [60, 60, 60], BU_CAB = [240, 240, 240], BU_TOT = [232, 232, 232];
  var FIM_Y = 276;          // limite do conteúdo (antes do rodapé), em A4 retrato
  var TOPO_CONTINUACAO = 16; // início do conteúdo nas páginas seguintes

  function dims(d){
    var ps = d.internal.pageSize;
    var W = ps.getWidth ? ps.getWidth() : ps.width, H = ps.getHeight ? ps.getHeight() : ps.height;
    return { W: W, H: H, M: 14, CW: W - 28, FIM: H - 21 };
  }
  // O tipo de letra do PDF não tem "≥"/"≤" (saíam estragados).
  function limpar(t){ return String(t == null ? '' : t).replace(/≥\s*/g, '>= ').replace(/≤\s*/g, '<= ').replace(/[\u2010-\u2013]/g, '-').replace(/[+-]?\s*∞\s*%?/g, 'n/d'); }
  function autorAtual(){
    try{ var n = sessionStorage.getItem('zeloNome') || sessionStorage.getItem('zeloEmail'); return n ? 'Documento exportado por: ' + n : ''; }
    catch(e){ return ''; }
  }

  // Caixa "A gerar o PDF…" (zelo_espera.js) enquanto o documento é gerado —
  // só quando foi pedido por um clique (as cópias automáticas não a mostram).
  // Fecha com o visto verde ao gravar/partilhar; se nada acontecer durante
  // 5 s (ex.: erro na página), fecha sozinha.
  function acompanhar(d){
    try{
      if (!d || d.__zeAcomp || !window.ZeloEspera || !window.ZeloEspera.gestoRecente()) return;
      d.__zeAcomp = true;
      var ctrl = window.ZeloEspera.processar({ titulo: 'A gerar o PDF…', detalhe: 'A preparar o documento…', rotulo: 'A PROCESSAR' });
      var ultimo = Date.now(), nSec = 0;
      d.__zeMexeu = function(txt){
        ultimo = Date.now();
        if (txt){ nSec++; ctrl.progresso(Math.min(90, 12 + nSec * 12), 'Secção ' + nSec + ' · ' + limpar(txt).replace(/^\d+\.\s*/, '')); }
      };
      var save = d.save;
      d.save = function(){ var r = save.apply(d, arguments); ctrl.concluir('PDF pronto', 'O ficheiro foi transferido.'); return r; };
      var out = d.output;
      d.output = function(tipo){ var r = out.apply(d, arguments); if (tipo && /blob|arraybuffer|datauri|dataurl/i.test(String(tipo))) ctrl.concluir('PDF pronto', ''); return r; };
      var add = d.addPage;
      d.addPage = function(){ ultimo = Date.now(); return add.apply(d, arguments); };
      var iv = setInterval(function(){
        if (!ctrl.aberto()){ clearInterval(iv); return; }
        if (Date.now() - ultimo > 5000){ clearInterval(iv); ctrl.fechar(); }
      }, 1000);
    }catch(e){}
  }
  // Cabeçalho (opção B): faixa azul compacta com o logótipo, o título e, por
  // baixo, "Hospital do Prenda · <período/detalhe>". O serviço, a data e
  // quem exportou ficam no rodapé. A faixa cresce se o detalhe precisar de
  // mais linhas — nada é cortado.
  function cabecalho(d, titulo, sub){
    acompanhar(d);
    var g = dims(d), W = g.W, M = g.M, x0 = M, w = W - 2 * M;
    d.__zTitulo = limpar(titulo);
    var esqW = 64, xT = x0 + esqW + 4, larg = w - esqW - 8, cx = xT + larg / 2;
    d.setFont('helvetica', 'bold');
    var tituloTxt = limpar(titulo), tam = 14; d.setFontSize(tam);
    while (tam > 10 && d.getTextWidth(tituloTxt) > larg){ tam -= 0.5; d.setFontSize(tam); }
    var linhasTit = d.splitTextToSize(tituloTxt, larg);
    d.setFont('helvetica', 'normal'); d.setFontSize(8.5);
    var linhasSub = sub ? d.splitTextToSize(limpar(sub), larg) : [];
    var H = Math.max(19, 6 + linhasTit.length * tam * 0.42 + linhasSub.length * 3.8 + 3);
    var y0 = 8;
    d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.35); d.roundedRect(x0, y0, w, H, 3, 3);
    var ym = y0 + H / 2;
    d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]);
    d.setFont('helvetica', 'normal'); d.setFontSize(6.5); d.text('REPÚBLICA DE ANGOLA · MINISTÉRIO DA SAÚDE', x0 + 4, ym - 4.2);
    d.setFont('helvetica', 'bold'); d.setFontSize(11); d.text('HOSPITAL DO PRENDA', x0 + 4, ym + 1.3);
    d.setFont('helvetica', 'normal'); d.setFontSize(6.5); d.text('Serviço de Estatística', x0 + 4, ym + 5.2);
    d.setLineWidth(0.3); d.line(x0 + esqW, y0 + 3, x0 + esqW, y0 + H - 3);
    var y = y0 + (H - (linhasTit.length * tam * 0.42 + linhasSub.length * 3.8)) / 2 + tam * 0.34;
    d.setFont('helvetica', 'bold'); d.setFontSize(tam);
    linhasTit.forEach(function(l){ d.text(l, cx, y, { align: 'center' }); y += tam * 0.42; });
    d.setFont('helvetica', 'normal'); d.setFontSize(8.5); y += 0.6;
    linhasSub.forEach(function(l){ d.text(l, cx, y, { align: 'center' }); y += 3.8; });
    d.setTextColor(PRETO); d.setFont('helvetica', 'normal'); d.setCharSpace && d.setCharSpace(0);
    return y0 + H + 8;
  }
  function rodape(d, autorTxt){
    if (autorTxt === undefined) autorTxt = autorAtual();
    var n = d.getNumberOfPages(), tit = d.__zTitulo || '';
    for (var i = 1; i <= n; i++){
      d.setPage(i);
      var g = dims(d), W = g.W, H = g.H, M = g.M;
      d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.25); d.line(M, H - 12, W - M, H - 12);
      d.setFont('helvetica', 'bold'); d.setFontSize(7); d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]);
      d.text('Hospital do Prenda · Serviço de Estatística', M, H - 8.2);
      if (tit) d.text(d.splitTextToSize(tit, (W - 2 * M) / 2.4)[0], W / 2, H - 8.2, { align: 'center' });
      d.text('Página ' + i + ' de ' + n, W - M, H - 8.2, { align: 'right' });
      d.setFont('helvetica', 'normal'); d.setFontSize(6.5); d.setTextColor(90);
      d.text(SERVICO + ' · gerado em ' + new Date().toLocaleString('pt-PT'), M, H - 4.6);
      if (autorTxt) d.text(limpar(autorTxt), W - M, H - 4.6, { align: 'right' });
    }
    d.setTextColor(PRETO);
  }
  // Rodapé baixo para folhas de posição fixa (acompanha o cabeçalho compacto).
  function rodapeCompacto(d, autorTxt){
    if (autorTxt === undefined) autorTxt = autorAtual();
    var n = d.getNumberOfPages();
    for (var i = 1; i <= n; i++){
      d.setPage(i);
      var g = dims(d), W = g.W, H = g.H, M = g.M;
      d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.2); d.line(M, H - 6.5, W - M, H - 6.5);
      d.setFont('helvetica', 'normal'); d.setFontSize(6.5); d.setTextColor(60);
      d.text('Hospital do Prenda · Serviço de Estatística · gerado em ' + new Date().toLocaleString('pt-PT') + (autorTxt ? ' · ' + limpar(autorTxt) : ''), M, H - 3);
      d.setFont('helvetica', 'bold'); d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]);
      d.text('Página ' + i + ' de ' + n, W - M, H - 3, { align: 'right' });
    }
    d.setTextColor(PRETO);
  }
  function quebra(d, y, alt){ var g = dims(d); if (y + (alt || 10) > g.FIM){ d.addPage(); return TOPO_CONTINUACAO; } return y; }
  function secao(d, y, txt){
    if (d.__zeMexeu) d.__zeMexeu(txt);
    var g = dims(d);
    y = quebra(d, y, 36); // o título nunca fica sozinho no fundo da página (fica com o início do conteúdo)
    var t = limpar(txt), m = t.match(/^\s*([0-9]+(?:\.[0-9]+)?|[A-Z])[.)]?\s+(.+)$/), num = m ? m[1] : '', tit = (m ? m[2] : t).toUpperCase();
    var cy = y + 4.2, xt = g.M;
    d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.3);
    if (num){ var r = num.length > 2 ? 3.4 : 2.8; d.circle(g.M + r, cy, r); d.setFont('helvetica', 'bold'); d.setFontSize(num.length > 2 ? 6 : 7.5); d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]); d.text(num, g.M + r, cy + 1, { align: 'center' }); xt = g.M + 2 * r + 3; }
    d.setFont('helvetica', 'bold'); d.setFontSize(10.5); d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]);
    var linhas = d.splitTextToSize(tit, g.W - g.M - xt); d.text(linhas, xt, cy + 1.5);
    var fim = cy + 3.4 + (linhas.length - 1) * 4.4;
    d.setLineWidth(0.25); d.line(xt, fim, g.M + g.CW, fim);
    d.setTextColor(PRETO); d.setFont('helvetica', 'normal');
    return fim + 4.5;
  }
  function indicadores(d, y, pares){
    var g = dims(d), col = g.CW / pares.length;
    d.setFontSize(9); d.setFont('helvetica', 'bold');
    var rot = pares.map(function(p){ return d.splitTextToSize(limpar(p[0]).toUpperCase(), col - 6); });
    var linhasRot = Math.max.apply(null, rot.map(function(r){ return r.length; }));
    var alt = 15 + (linhasRot - 1) * 3.8;
    y = quebra(d, y, alt + 3);
    pares.forEach(function(p, i){
      d.setFillColor('#FFFFFF'); d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.3);
      d.roundedRect(g.M + col * i + (i ? 1.2 : 0), y, col - (i < pares.length - 1 ? 1.2 : 0), alt, 2.4, 2.4, 'FD');
      d.setTextColor(70); d.setFontSize(8); d.setFont('helvetica', 'bold');
      d.text(rot[i], g.M + col * i + 3.5, y + 5.2);
      d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]); d.setFontSize(14);
      d.text(limpar(p[1]), g.M + col * i + 3.5, y + alt - 3);
    });
    d.setTextColor(PRETO); d.setFont('helvetica', 'normal');
    return y + alt + 3;
  }
  function cabTabela(d, y, cols, larg){
    var g = dims(d), x = g.M;
    d.setFontSize(11.5); d.setFont('helvetica', 'bold');
    var partes = cols.map(function(c, i){ return d.splitTextToSize(limpar(c), larg[i] - 3.4); });
    var h = Math.max.apply(null, partes.map(function(p){ return p.length; })) * 4.6 + 4;
    d.setFillColor(BU_CAB[0], BU_CAB[1], BU_CAB[2]); d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.25); d.rect(g.M, y, g.CW, h, 'FD');
    d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]);
    partes.forEach(function(p, i){ d.text(p, x + 2.2, y + 5.8); x += larg[i]; });
    return y + h;
  }
  // Ajusta as larguras (soma = largura útil) para nenhuma palavra ser cortada.
  function larguras(d, cols, larg, linhas, tam){
    var g = dims(d), soma = larg.reduce(function(a, b){ return a + b; }, 0);
    larg = larg.map(function(w){ return w * g.CW / (soma || 1); });
    d.setFontSize(tam);
    var precisa = larg.map(function(w, i){
      var maior = 0;
      d.setFont('helvetica', 'bold'); d.setFontSize(Math.min(tam, 11.5));
      limpar(cols[i]).split(/\s+/).forEach(function(p){ maior = Math.max(maior, d.getTextWidth(p)); });
      d.setFont('helvetica', 'normal'); d.setFontSize(tam);
      linhas.forEach(function(ln){ limpar(ln[i]).split(/\s+/).forEach(function(p){ maior = Math.max(maior, d.getTextWidth(p)); }); });
      return maior + 4.6;
    });
    var falta = 0;
    larg.forEach(function(w, i){ if (w < precisa[i]){ falta += precisa[i] - w; larg[i] = precisa[i]; } });
    if (falta > 0){
      var folgas = larg.map(function(w, i){ return Math.max(0, w - precisa[i]); });
      var tf = folgas.reduce(function(a, b){ return a + b; }, 0);
      if (tf > 0){ var tirar = Math.min(falta, tf); larg = larg.map(function(w, i){ return w - tirar * folgas[i] / tf; }); }
    }
    return larg;
  }
  function tabela(d, y, cols, larg, linhas){
    if (!linhas || !linhas.length) return y;
    var tam = 11.5;
    function cabeTudo(t){
      d.setFontSize(t);
      var l = larguras(d, cols, larg, linhas, t);
      return l.reduce(function(a, b){ return a + b; }, 0) <= dims(d).CW + 0.5;
    }
    while (tam > 10 && !cabeTudo(tam)) tam -= 0.5;
    var L = larguras(d, cols, larg, linhas, tam), lh = tam * 0.42, g = dims(d);
    y = quebra(d, y, 20); y = cabTabela(d, y, cols, L);
    linhas.forEach(function(ln, ri){
      d.setFont('helvetica', 'normal'); d.setFontSize(tam);
      var partes = ln.map(function(cel, i){ return d.splitTextToSize(limpar(cel), L[i] - 4.4); });
      var h = Math.max.apply(null, partes.map(function(p){ return p.length; })) * lh + 3.2;
      if (y + h > g.FIM){ d.addPage(); y = TOPO_CONTINUACAO; y = cabTabela(d, y, cols, L); d.setFont('helvetica', 'normal'); d.setFontSize(tam); }
      var total = /^TOTAL/i.test(String(ln[0]));
      if (total){ d.setFillColor(BU_TOT[0], BU_TOT[1], BU_TOT[2]); d.rect(g.M, y, g.CW, h, 'F'); d.setFont('helvetica', 'bold'); }
      d.setTextColor(PRETO);
      var x = g.M; partes.forEach(function(p, i){ d.text(p, x + 2.2, y + lh + 1); x += L[i]; });
      d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.2); d.rect(g.M, y, g.CW, h);
      var xl = g.M; L.slice(0, -1).forEach(function(w){ xl += w; d.line(xl, y, xl, y + h); });
      y += h;
    });
    d.setFont('helvetica', 'normal');
    return y + 5;
  }
  function texto(d, y, rotulo, valor){
    if (!valor) return y;
    var g = dims(d);
    y = quebra(d, y, 16);
    if (String(rotulo || '').trim()){
      d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]); d.setFontSize(10); d.setFont('helvetica', 'bold');
      d.text(limpar(rotulo).toUpperCase(), g.M, y); y += 5.5;
    }
    d.setTextColor(PRETO); d.setFontSize(12); d.setFont('helvetica', 'normal');
    var ls = d.splitTextToSize(limpar(valor), g.CW);
    ls.forEach(function(l){ y = quebra(d, y, 6); d.text(l, g.M, y); y += 5.2; });
    return y + 4;
  }
  // Opções do modelo para jsPDF-AutoTable (juntar às opções da própria tabela).
  function opcoesAutoTable(d, extra){
    var g = dims(d);
    var base = {
      theme: 'grid',
      margin: { left: g.M, right: g.M, top: TOPO_CONTINUACAO, bottom: 21 },
      styles: { font: 'helvetica', fontSize: 11.5, cellPadding: 2, textColor: BU_TXT, lineColor: BU_LINHA, lineWidth: 0.2, overflow: 'linebreak', valign: 'middle' },
      headStyles: { fillColor: BU_CAB, textColor: BU_TXT, fontStyle: 'bold', fontSize: 11.5, halign: 'left' },
      footStyles: { fillColor: BU_TOT, textColor: BU_TXT, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [255, 255, 255] },
      didParseCell: function(data){
        if (typeof data.cell.text === 'object' && data.cell.text.map) data.cell.text = data.cell.text.map(limpar);
        if (data.section === 'body' && /^TOTAL/i.test(String((data.row.raw && (data.row.raw[0] && data.row.raw[0].content != null ? data.row.raw[0].content : data.row.raw[0])) || ''))){
          data.cell.styles.fillColor = BU_TOT; data.cell.styles.fontStyle = 'bold';
        }
      }
    };
    extra = extra || {};
    var out = {};
    Object.keys(base).forEach(function(k){ out[k] = base[k]; });
    Object.keys(extra).forEach(function(k){
      if (['styles', 'headStyles', 'footStyles', 'alternateRowStyles', 'margin', 'bodyStyles', 'columnStyles'].indexOf(k) !== -1 && typeof extra[k] === 'object' && out[k]){
        var m = {}; Object.keys(out[k]).forEach(function(a){ m[a] = out[k][a]; }); Object.keys(extra[k]).forEach(function(a){ m[a] = extra[k][a]; }); out[k] = m;
      } else if (k === 'didParseCell' && typeof extra[k] === 'function'){
        var f1 = base.didParseCell, f2 = extra[k]; out[k] = function(data){ f1(data); f2(data); };
      } else out[k] = extra[k];
    });
    return out;
  }
  function autoTable(d, opts){
    padronizar(d);
    var o = opcoesAutoTable(d, opts);
    // Cabeçalho da tabela nunca fica sozinho no fundo da página.
    if (o.startY != null && o.startY + 22 > dims(d).FIM){ d.addPage(); o.startY = TOPO_CONTINUACAO; }
    if (typeof d.autoTable === 'function') d.autoTable(o);
    else if (window.jspdf && typeof window.jspdf.autoTable === 'function') window.jspdf.autoTable(d, o);
    return (d.lastAutoTable && d.lastAutoTable.finalY != null) ? d.lastAutoTable.finalY + 5 : (o.startY || 50);
  }
  // Cabeçalho baixo (15 mm) para folhas de posição fixa (ex.: tabelas de
  // supervisão numa só página horizontal) — mesmo aspeto, menos altura.
  function cabecalhoCompacto(d, titulo, sub){
    acompanhar(d);
    var g = dims(d), W = g.W, M = g.M;
    d.__zTitulo = limpar(titulo);
    d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.3); d.roundedRect(M, 3, W - 2 * M, 12, 2.2, 2.2);
    d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]);
    d.setFont('helvetica', 'bold'); d.setFontSize(8.5); d.text('HOSPITAL DO PRENDA', M + 3, 8);
    d.setFont('helvetica', 'normal'); d.setFontSize(6); d.text('Serviço de Estatística', M + 3, 12);
    d.line(M + 42, 5, M + 42, 13);
    d.setFont('helvetica', 'bold'); d.setFontSize(10.5); d.text(limpar(titulo), (M + 44 + W - M) / 2, 8.2, { align: 'center' });
    if (sub){ d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.text(limpar(sub), (M + 44 + W - M) / 2, 12.3, { align: 'center' }); }
    d.setTextColor(PRETO);
    return 19;
  }
  // Faixa de título de secção do modelo (substitui barras coloridas antigas).
  function barra(d, x, y, w, h){
    // Modelo do Banco de Urgência: faixa cinzento-clara com contorno; o
    // título (escrito a branco pelas páginas) passa a escuro.
    caixasBU(d);
    d.setFillColor(BU_CAB[0], BU_CAB[1], BU_CAB[2]); d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.3);
    var rr = Object.getPrototypeOf(d).roundedRect || d.roundedRect;
    rr.call(d, x, y, w, h, 1.4, 1.4, 'FD');
    if (d.__zeloZonaBU) d.__zeloZonaBU({ x: x, y: y, w: w, h: h });
    d.setFillColor(BU_CAB[0], BU_CAB[1], BU_CAB[2]);
  }
  // Aplica o estilo do modelo a TODAS as tabelas (jsPDF-AutoTable) deste
  // documento, mantendo as larguras/alinhamentos/cores de significado de
  // cada página; as linhas "TOTAL…" ficam sempre em destaque.
  function padronizar(d){
    if (!d || d.__zeloPadronizado) return d;
    d.__zeloPadronizado = true;
    acompanhar(d);
    var original = d.autoTable;
    if (typeof original !== 'function') return d;
    d.autoTable = function(opts){
      if (d.__zeMexeu) d.__zeMexeu();
      opts = opts || {};
      var o = {}; Object.keys(opts).forEach(function(k){ o[k] = opts[k]; });
      function juntar(a, b){ var m = {}; Object.keys(a || {}).forEach(function(k){ m[k] = a[k]; }); Object.keys(b || {}).forEach(function(k){ m[k] = b[k]; }); return m; }
      var tamPedido = (opts.styles && opts.styles.fontSize) || 10;
      // Tabelas normais sobem para 10–12; folhas muito densas (letra < 7,
      // pensadas para caber numa página) só sobem meio ponto.
      var denso = tamPedido < 7;
      // tamanhoExato: a tabela precisa daquele tamanho para caber numa só folha.
      var tam = opts.tamanhoExato ? tamPedido : denso ? tamPedido + 0.5 : Math.max(tamPedido, 11.5);
      o.styles = juntar(opts.styles, { font: 'helvetica', fontSize: tam, textColor: BU_TXT, lineColor: BU_LINHA, lineWidth: 0.2 });
      if (!opts.styles || opts.styles.cellPadding == null) o.styles.cellPadding = 2;
      o.headStyles = juntar(opts.headStyles, { fillColor: BU_CAB, textColor: BU_TXT, fontStyle: 'bold', fontSize: tam });
      o.alternateRowStyles = juntar(opts.alternateRowStyles, { fillColor: [255, 255, 255] });
      o.footStyles = juntar(opts.footStyles, { fillColor: BU_TOT, textColor: BU_TXT, fontStyle: 'bold' });
      if (!opts.theme) o.theme = 'grid';
      // Uma linha nunca fica partida entre duas páginas.
      if (o.rowPageBreak == null) o.rowPageBreak = 'avoid';
      var mg = opts.margin || {};
      o.margin = juntar({ top: TOPO_CONTINUACAO, bottom: 21 }, typeof mg === 'number' ? { left: mg, right: mg } : mg);
      if (!denso && o.margin.bottom < 21) o.margin.bottom = 21;
      if (denso && o.margin.bottom < 9) o.margin.bottom = 9;
      // Nenhuma coluna fica mais estreita do que a sua palavra mais comprida
      // (título ou dados) — assim nunca se parte uma palavra a meio. Se as
      // colunas não couberem na largura da página, a letra da tabela reduz
      // (até 8); se mesmo assim não couberem, não se impõem mínimos, para a
      // tabela nunca sair da página (nada fica escondido).
      try{
        var linhasCab = (opts.head || []), linhasCorpo = (opts.body || []);
        var nCols = 0;
        linhasCab.concat(linhasCorpo).forEach(function(l){ if (Array.isArray(l)) nCols = Math.max(nCols, l.length); });
        var cst = {}; Object.keys(opts.columnStyles || {}).forEach(function(k){ cst[k] = juntar(opts.columnStyles[k], {}); });
        function txtCel(c){ return String(c && typeof c === 'object' && c.content != null ? c.content : (c == null ? '' : c)); }
        var padH = (typeof o.styles.cellPadding === 'number' ? o.styles.cellPadding * 2 : 4) + 0.6;
        var gDims = dims(d);
        var disponivel = gDims.W - (o.margin.left != null ? o.margin.left : 14) - (o.margin.right != null ? o.margin.right : 14);
        function larguraMin(ci, t, tc){
          var maior = 0;
          d.setFont('helvetica', 'bold'); d.setFontSize(tc || t);
          linhasCab.forEach(function(l){ if (Array.isArray(l) && l[ci] != null) limpar(txtCel(l[ci])).split(/\s+/).forEach(function(pw){ maior = Math.max(maior, d.getTextWidth(pw)); }); });
          d.setFont('helvetica', 'normal'); d.setFontSize(t);
          linhasCorpo.forEach(function(l){ if (Array.isArray(l) && l[ci] != null) limpar(txtCel(l[ci])).split(/\s+/).forEach(function(pw){ maior = Math.max(maior, d.getTextWidth(pw)); }); });
          return maior > 0 ? maior + padH : 0;
        }
        function somaMin(t, tc){
          var soma = 0;
          for (var ci = 0; ci < nCols; ci++){
            if (cst[ci] && typeof cst[ci].cellWidth === 'number') soma += cst[ci].cellWidth;
            else soma += larguraMin(ci, t, tc);
          }
          return soma;
        }
        // Não cabe nem com a letra no mínimo → divide por colunas (em vez de
        // partir palavras a meio).
        if (!denso && nCols && !opts.horizontalPageBreak && opts.horizontalPageBreak !== false && somaMin(8, 6) > disponivel){
          o.horizontalPageBreak = true;
          if (o.horizontalPageBreakRepeat == null) o.horizontalPageBreakRepeat = 0;
        }
        if (!denso && nCols && o.horizontalPageBreak){
          // Tabela muito larga dividida por colunas em várias páginas: cada
          // coluna mantém a largura da sua palavra mais comprida.
          o.headStyles.fontSize = tam;
          for (var hj = 0; hj < nCols; hj++){
            if (cst[hj] && typeof cst[hj].cellWidth === 'number') continue;
            var mh = larguraMin(hj, tam, tam);
            if (mh > 0){ cst[hj] = juntar(cst[hj], {}); cst[hj].cellWidth = Math.max(mh, hj === 0 ? 34 : 22); }
          }
          // O AutoTable decide quantas colunas cabem por página pela largura do
          // texto sem quebras — por isso os títulos vão já partidos em linhas.
          d.setFont('helvetica', 'bold'); d.setFontSize(tam);
          o.head = linhasCab.map(function(l){
            if (!Array.isArray(l)) return l;
            return l.map(function(c, ci){
              var w = cst[ci] && cst[ci].cellWidth; if (!w || (c && c.colSpan > 1)) return c;
              // quebra só entre palavras (nunca a meio de uma palavra)
              var ls = [], cur = '';
              limpar(txtCel(c)).split(/\s+/).forEach(function(pw){
                if (!pw) return;
                var tent = cur ? cur + ' ' + pw : pw;
                if (!cur || d.getTextWidth(tent) <= w - padH) cur = tent; else { ls.push(cur); cur = pw; }
              });
              if (cur) ls.push(cur);
              var t = ls.join('\n');
              if (c && typeof c === 'object'){ var n2 = juntar(c, {}); n2.content = t; return n2; }
              return t;
            });
          });
          o.columnStyles = cst;
        } else if (!denso && nCols){
          var t2 = tam;
          while (t2 > 8 && somaMin(t2) > disponivel) t2 -= 0.5;
          // só os títulos das colunas podem descer mais (até 6)
          var tc2 = t2;
          while (tc2 > 6 && somaMin(t2, tc2) > disponivel) tc2 -= 0.5;
          if (t2 !== tam){ tam = t2; o.styles.fontSize = tam; }
          o.headStyles.fontSize = tc2;
          if (somaMin(tam, tc2) <= disponivel){
            for (var ci = 0; ci < nCols; ci++){
              if (cst[ci] && typeof cst[ci].cellWidth === 'number') continue;
              var mn = larguraMin(ci, tam, tc2);
              if (mn > 0){ cst[ci] = juntar(cst[ci], {}); cst[ci].minCellWidth = Math.max(cst[ci].minCellWidth || 0, mn); }
            }
          }
          o.columnStyles = cst;
        }
      }catch(e){}
      var dpc = opts.didParseCell;
      o.didParseCell = function(data){
        if (typeof dpc === 'function') dpc.call(this, data);
        if (typeof data.cell.text === 'object' && data.cell.text.map) data.cell.text = data.cell.text.map(limpar);
        var cs = opts.columnStyles && (opts.columnStyles[data.column.index] || opts.columnStyles[data.column.dataKey]);
        var largura = cs && typeof cs.cellWidth === 'number' ? cs.cellWidth : null;
        if (largura){
          var cp = data.cell.styles.cellPadding, pad;
          if (typeof cp === 'number') pad = cp * 2;
          else if (cp && typeof cp === 'object') pad = (cp.left != null ? cp.left : (cp.horizontal || 0)) + (cp.right != null ? cp.right : (cp.horizontal || 0));
          else pad = 4;
          pad += 0.6;
          var fs = data.cell.styles.fontSize || tam;
          d.setFont('helvetica', data.cell.styles.fontStyle === 'bold' || data.section === 'head' ? 'bold' : 'normal');
          var palavras = [].concat(data.cell.text || []).join(' ').split(/\s+/);
          d.setFontSize(fs);
          while (fs > 7 && palavras.some(function(pw){ return d.getTextWidth(pw) > largura - pad; })){ fs -= 0.5; d.setFontSize(fs); }
          data.cell.styles.fontSize = fs;
        }
        // Modelo do BU: células pintadas com cores (secções, subtotais,
        // positivos…) passam a cinzento; o texto fica escuro. O valor e o
        // negrito mantêm-se — só a cor muda.
        if (data.section === 'body' || data.section === 'foot'){
          var st = data.cell.styles, fc = corRGB(st.fillColor);
          if (fc && !neutra(fc)){
            var forte = luzRGB(fc) < 0.62;
            st.fillColor = forte ? BU_CAB : (st.fontStyle === 'bold' ? BU_TOT : [255, 255, 255]);
            if (forte) st.fontStyle = 'bold';
          }
          var tcor = corRGB(st.textColor);
          if (tcor && (!neutra(tcor) || luzRGB(tcor) > 0.7)) st.textColor = BU_TXT;
        }
        var raw = data.row && data.row.raw, c0 = raw && (Array.isArray(raw) ? raw[0] : raw[Object.keys(raw)[0]]);
        if (c0 && typeof c0 === 'object' && c0.content != null) c0 = c0.content;
        if (data.section === 'body' && /^\s*TOTAL/i.test(String(c0 == null ? '' : c0))){
          data.cell.styles.fillColor = BU_TOT; data.cell.styles.fontStyle = 'bold'; data.cell.styles.textColor = BU_TXT;
        }
      };
      if (o.startY != null && o.startY + 22 > dims(d).FIM){ d.addPage(); o.startY = TOPO_CONTINUACAO; }
      var res = original.call(d, o);
      // Depois de cada tabela com números: um gráfico colorido (estilo Power BI).
      if (opts.zeloGrafico !== false && !d.__zeloSemGraficos){
        try {
          var yG = graficoDaTabela(d, (d.lastAutoTable && d.lastAutoTable.finalY) || o.startY || 30, opts.head || [], opts.body || [], o.margin);
          if (yG && d.lastAutoTable) d.lastAutoTable.finalY = yG;
        } catch (eG){ if (window.console) console.warn('ZELO gráfico da tabela', eG); }
      }
      return res;
    };
    caixasBU(d);
    return d;
  }
  // ── Gráfico automático depois de cada tabela (vetorial, cores Power BI) ──
  // Lê os mesmos números da tabela: 1.ª coluna de texto = rótulos; colunas
  // numéricas = séries. O tipo de gráfico muda de tabela para tabela.
  // Fica de fora: tabelas sem números, listas de doentes (1.ª coluna é um
  // número), grelhas muito largas (mais de 8 colunas de números), tabelas
  // com menos de 2 linhas com valores e tabelas só com zeros.
  var PBI = [[17, 141, 255], [230, 108, 55], [26, 171, 64], [224, 68, 167], [116, 78, 194], [217, 179, 0], [18, 35, 158], [214, 69, 80], [25, 114, 120], [107, 0, 123], [15, 163, 177], [242, 140, 40]];
  function txtC(c){ return limpar(String(c && typeof c === 'object' && c.content != null ? c.content : (c == null ? '' : c))).replace(/\s+/g, ' ').trim(); }
  function numC(t){
    t = String(t || '').trim(); if (!t) return null;
    var pc = /%$/.test(t); t = t.replace(/%$/, '').trim();
    if (!/^-?\d{1,3}(?:[ . ]\d{3})*(?:,\d+)?$|^-?\d+(?:[.,]\d+)?$/.test(t)) return null;
    if (/,/.test(t)) t = t.replace(/[ . ]/g, '').replace(',', '.'); else if (/^\d{1,3}([ . ]\d{3})+$/.test(t)) t = t.replace(/[ . ]/g, '');
    var n = parseFloat(t); return isNaN(n) ? null : { v: n, pc: pc };
  }
  function graficoDaTabela(d, y, head, body, margem){
    if (!Array.isArray(body) || body.length < 2) return null;
    var cab = (head && head.length) ? head[head.length - 1] : null;
    var linhas = body.filter(Array.isArray).map(function(l){ return l.map(txtC); });
    var nC = 0; linhas.forEach(function(l){ nC = Math.max(nC, l.length); });
    if (nC < 2 || nC > 12) return null;
    var nomes = []; for (var c = 0; c < nC; c++) nomes.push(cab && cab[c] != null ? txtC(cab[c]) : '');
    if (nomes.some(function(n){ return /^(campo|informa[cç][aã]o|como se calcula)$/i.test(n); })) return null;
    // linhas de dados: fora TOTAL / Subtotal / títulos de secção
    var dados = linhas.filter(function(l){ return l[0] && !/^(total|subtotal|soma)\b/i.test(l[0]) && l.slice(1).some(function(x){ return x !== ''; }); });
    if (dados.length < 2) return null;
    var tipoCol = [];
    for (c = 0; c < nC; c++){
      var vals = dados.map(function(l){ return l[c] || ''; }).filter(Boolean), nums = vals.map(numC).filter(Boolean);
      tipoCol.push(vals.length && nums.length / vals.length >= 0.8 ? (nums.every(function(x){ return x.pc; }) ? 'pc' : nums.some(function(x){ return x.pc; }) ? 'misto' : 'n') : 't');
    }
    if (tipoCol[0] !== 't') return null;
    var series = [];
    // coluna que é só numeração (1, 2, 3…) não é um valor
    var numeracao = function(c){ var v = dados.map(function(l){ var x = numC(l[c]); return x ? x.v : null; }); return v.every(function(x, i){ return x === i + 1; }); };
    for (c = 1; c < nC; c++) if ((tipoCol[c] === 'n' || tipoCol[c] === 'pc') && !/^(#|idade|cid|ano|c[oó]digo)$/i.test(nomes[c]) && !numeracao(c)) series.push(c);
    // médias e taxas não se misturam com contagens no mesmo gráfico
    var contag = series.filter(function(c){ return !/m[eé]dia|taxa|%|\/dia|por dia/i.test(nomes[c]); });
    if (contag.length) series = contag;
    if (!series.length || series.length > 8) return null;
    var contagens = series.filter(function(c){ return tipoCol[c] === 'n'; });
    if (contagens.length) series = contagens;                       // contagens antes das percentagens
    if (series.length > 1){ var semTot = series.filter(function(c){ return !/total/i.test(nomes[c]); }); if (semTot.length) series = semTot; }
    series = series.slice(0, 4);
    var itens = dados.map(function(l){ return { rot: l[0], v: series.map(function(c){ var x = numC(l[c]); return x ? x.v : 0; }) }; })
      .filter(function(it){ return it.v.some(function(v){ return v !== 0; }); });
    if (itens.length < 2) return null;
    var soma = function(it){ return it.v.reduce(function(a, b){ return a + b; }, 0); };
    if (itens.length > 15){ var top15 = itens.slice().sort(function(a, b){ return soma(b) - soma(a); }).slice(0, 15); itens = itens.filter(function(it){ return top15.indexOf(it) !== -1; }); }
    var n = (d.__zGrafN = (d.__zGrafN || 0) + 1), tipo;
    var neg = itens.some(function(it){ return it.v.some(function(v){ return v < 0; }); });
    if (series.length === 1){
      var t3 = ['barras', 'horizontal', 'rosca'][(n - 1) % 3];
      if (t3 === 'rosca' && (itens.length > 8 || neg || tipoCol[series[0]] === 'pc')) t3 = 'horizontal';
      if (t3 === 'barras' && itens.length > 12) t3 = 'horizontal';
      tipo = t3;
    } else tipo = (neg || n % 2 || series.some(function(c){ return /antes|anterior|previsto|meta/i.test(nomes[c]); })) ? 'agrupadas' : 'empilhadas'; // comparação de períodos: lado a lado
    if (tipo === 'agrupadas' && itens.length * series.length > 36) tipo = 'empilhadas';
    var g = dims(d), mg = margem || {}, x0 = mg.left != null ? mg.left : g.M, W = g.W - x0 - (mg.right != null ? mg.right : g.M);
    var alt = tipo === 'horizontal' || (tipo === 'empilhadas' && itens.length > 10) ? Math.min(95, itens.length * 6.2 + 20) : tipo === 'rosca' ? 52 : 62;
    y += 3;
    if (y + alt > g.FIM){ d.addPage(); y = TOPO_CONTINUACAO; }
    var titulo = series.length === 1 ? (nomes[series[0]] || 'Valores') + ' por ' + (nomes[0] || 'item').toLowerCase() : series.map(function(c){ return nomes[c]; }).join(' · ') + ' por ' + (nomes[0] || 'item').toLowerCase();
    d.setDrawColor(210, 210, 210); d.setLineWidth(0.2); (Object.getPrototypeOf(d).roundedRect || d.roundedRect).call(d, x0, y, W, alt, 1.5, 1.5, 'S');
    d.setFont('helvetica', 'bold'); d.setFontSize(8); d.setTextColor(40, 40, 40);
    d.text(d.splitTextToSize('Gráfico — ' + titulo, W - 6)[0], x0 + 3, y + 5);
    var cor = function(i){ return PBI[i % PBI.length]; };
    var fmt = function(v){ var r = Math.round(v * 10) / 10; return (Math.abs(r - Math.round(r)) < 1e-9 ? String(Math.round(r)) : String(r).replace('.', ',')) + (tipoCol[series[0]] === 'pc' ? '%' : ''); };
    var corta = function(t, w, tam){ d.setFontSize(tam); t = String(t); if (d.getTextWidth(t) <= w) return t; while (t.length > 1 && d.getTextWidth(t + '…') > w) t = t.slice(0, -1); return t + '…'; };
    // legenda (várias séries)
    var topo = y + 8;
    if (series.length > 1 || tipo === 'rosca'){
      var lx = x0 + 3; d.setFont('helvetica', 'normal'); d.setFontSize(7);
      var leg = tipo === 'rosca' ? [] : series.map(function(c, i){ return [nomes[c], cor(i)]; });
      leg.forEach(function(l){ d.setFillColor(l[1][0], l[1][1], l[1][2]); d.rect(lx, topo - 2.2, 2.6, 2.6, 'F'); d.setTextColor(60, 60, 60); d.text(l[0], lx + 3.6, topo); lx += d.getTextWidth(l[0]) + 9; });
      if (leg.length) topo += 3;
    }
    d.setFont('helvetica', 'normal');
    if (tipo === 'rosca'){
      var tot = itens.reduce(function(a, it){ return a + it.v[0]; }, 0) || 1, cx = x0 + 32, cy = y + alt / 2 + 3, R = Math.min(20, alt / 2 - 6), r = R * 0.58, ang = -Math.PI / 2;
      itens.forEach(function(it, i){
        var a2 = ang + it.v[0] / tot * Math.PI * 2, pts = [], k, passos = Math.max(2, Math.ceil((a2 - ang) / 0.08));
        for (k = 0; k <= passos; k++){ var a = ang + (a2 - ang) * k / passos; pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }
        for (k = passos; k >= 0; k--){ var b = ang + (a2 - ang) * k / passos; pts.push([cx + r * Math.cos(b), cy + r * Math.sin(b)]); }
        var segs = []; for (k = 1; k < pts.length; k++) segs.push([pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]]);
        var cc = cor(i); d.setFillColor(cc[0], cc[1], cc[2]); d.setDrawColor(255, 255, 255); d.setLineWidth(0.3);
        d.lines(segs, pts[0][0], pts[0][1], [1, 1], 'FD', true);
        ang = a2;
      });
      d.setFont('helvetica', 'bold'); d.setFontSize(11); d.setTextColor(20, 20, 20); d.text(fmt(tot), cx, cy + 1.5, { align: 'center' });
      d.setFont('helvetica', 'normal'); d.setFontSize(6.5); d.setTextColor(110, 110, 110); d.text('Total', cx, cy + 5, { align: 'center' });
      var ly = y + 12, lxx = x0 + 64;
      itens.forEach(function(it, i){
        var cc = cor(i); d.setFillColor(cc[0], cc[1], cc[2]); d.rect(lxx, ly - 2.4, 3, 3, 'F');
        d.setTextColor(40, 40, 40); d.setFontSize(7.5);
        d.text(corta(it.rot, W - 64 - 40, 7.5), lxx + 4.5, ly);
        d.setFont('helvetica', 'bold'); d.text(fmt(it.v[0]) + '  (' + (it.v[0] / tot * 100).toFixed(1).replace('.', ',') + '%)', x0 + W - 4, ly, { align: 'right' }); d.setFont('helvetica', 'normal');
        ly += 5;
      });
    } else if (tipo === 'horizontal' || (tipo === 'empilhadas' && itens.length > 10)){
      var larRot = Math.min(60, W * 0.32), bx = x0 + 3 + larRot + 2, bw = W - larRot - 20, linha = (alt - (topo - y) - 4) / itens.length;
      var maxH = Math.max.apply(null, itens.map(function(it){ return tipo === 'empilhadas' ? soma(it) : it.v[0]; }).concat([1]));
      itens.forEach(function(it, i){
        var yy = topo + i * linha + 1, h = Math.max(1.6, linha * 0.62);
        d.setTextColor(60, 60, 60); d.text(corta(it.rot, larRot, 7), x0 + 3, yy + h * 0.75);
        var xx = bx;
        (tipo === 'empilhadas' ? it.v : [it.v[0]]).forEach(function(v, s){
          var w = Math.max(0, v) / maxH * bw, cc = tipo === 'empilhadas' ? cor(s) : cor(i);
          if (w > 0){ d.setFillColor(cc[0], cc[1], cc[2]); d.rect(xx, yy, w, h, 'F'); }
          xx += w;
        });
        d.setFontSize(7); d.setTextColor(30, 30, 30); d.text(fmt(tipo === 'empilhadas' ? soma(it) : it.v[0]), xx + 1.5, yy + h * 0.75);
      });
    } else {
      var esq = x0 + 12, base = y + alt - 13, area = base - topo - 4, larg = W - 16, maxV = Math.max.apply(null, itens.map(function(it){ return tipo === 'empilhadas' ? soma(it) : Math.max.apply(null, it.v); }).concat([1]));
      d.setDrawColor(225, 225, 225); d.setLineWidth(0.15); d.setFontSize(6); d.setTextColor(130, 130, 130);
      [0, 0.5, 1].forEach(function(f){ var yy = base - area * f; d.line(esq, yy, esq + larg, yy); d.text(fmt(maxV * f).replace('%', ''), esq - 1.5, yy + 1, { align: 'right' }); });
      var slot = larg / itens.length, ns = tipo === 'agrupadas' ? series.length : 1, bwid = Math.min(14, slot * 0.7) / ns;
      itens.forEach(function(it, i){
        var cxs = esq + slot * i + slot / 2, xx = cxs - bwid * ns / 2, acum = 0;
        it.v.forEach(function(v, s){
          var h = Math.max(0, v) / maxV * area, cc = series.length === 1 ? cor(i) : cor(s);
          if (h > 0){ d.setFillColor(cc[0], cc[1], cc[2]); d.rect(tipo === 'agrupadas' ? xx + s * bwid : xx, base - (tipo === 'empilhadas' ? acum : 0) - h, bwid - (tipo === 'agrupadas' ? 0.3 : 0), h, 'F'); }
          if (tipo === 'agrupadas' && v){ d.setFontSize(series.length > 2 ? 5 : 6); d.setTextColor(40, 40, 40); d.text(fmt(v), xx + s * bwid + bwid / 2, base - h - 0.8, { align: 'center' }); }
          acum += h;
        });
        if (tipo !== 'agrupadas'){ d.setFontSize(6.5); d.setTextColor(40, 40, 40); d.text(fmt(tipo === 'empilhadas' ? soma(it) : it.v[0]), cxs, base - acum - 0.8, { align: 'center' }); }
        d.setFontSize(6); d.setTextColor(70, 70, 70);
        var rr2 = d.splitTextToSize(String(it.rot), Math.max(8, slot - 1)).slice(0, 2);
        if (rr2.length === 2 && d.splitTextToSize(String(it.rot), Math.max(8, slot - 1)).length > 2) rr2[1] = corta(rr2[1] + '…', slot - 1, 6);
        d.text(rr2, cxs, base + 3, { align: 'center' });
      });
    }
    d.setTextColor(0, 0, 0); d.setFont('helvetica', 'normal'); d.setDrawColor(0, 0, 0);
    return y + alt + 4;
  }

  // ── Cores → modelo do BU (fora das tabelas) ──
  function corRGB(c){
    if (c == null || c === false) return null;
    if (Array.isArray(c)) return c.length >= 3 ? [+c[0], +c[1], +c[2]] : null;
    if (typeof c === 'number') return [c, c, c];
    var h = String(c).trim();
    if (/^#/.test(h)){ h = h.slice(1); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); var n = parseInt(h, 16); return isNaN(n) ? null : [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    var m = h.match(/^rgba?\(([^)]+)\)/); if (m){ var p = m[1].split(',').map(Number); return [p[0], p[1], p[2]]; }
    return null;
  }
  function luzRGB(c){ return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
  function neutra(c){ return Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) < 14; }
  // Caixas de totais escuras/coloridas (desenhadas pelas páginas) → caixa
  // branca com contorno escuro; o texto claro escrito por cima passa a
  // escuro. Faixas de secção (barra) → cinzento claro com contorno e título
  // escuro. Os gráficos (barras finas) não são tocados.
  function caixasBU(d){
    if (d.__zeloCaixasBU) return; d.__zeloCaixasBU = true;
    var zonas = [], rr = d.roundedRect, tx = d.text;
    function pag(){ try { return d.internal.getCurrentPageInfo().pageNumber; } catch (e) { return 0; } }
    function zonaDe(x, y){ for (var i = zonas.length - 1; i >= 0; i--){ var z = zonas[i]; if (z.p === pag() && x >= z.x - 0.5 && x <= z.x + z.w + 0.5 && y >= z.y - 0.5 && y <= z.y + z.h + 1) return z; } return null; }
    d.__zeloZonaBU = function(z){ z.p = pag(); zonas.push(z); };
    d.roundedRect = function(x, y, w, h, rx, ry, estilo){
      var fc = corRGB(d.getFillColor());
      if (estilo === 'F' && fc && h >= 10 && h <= 24 && w >= 18 && (luzRGB(fc) < 0.75 || !neutra(fc))){
        d.setFillColor(255, 255, 255); d.setDrawColor(BU_LINHA[0], BU_LINHA[1], BU_LINHA[2]); d.setLineWidth(0.3);
        rr.call(d, x, y, w, h, 1.8, 1.8, 'FD');
        zonas.push({ x: x, y: y, w: w, h: h, p: pag() });
        d.setFillColor(fc[0], fc[1], fc[2]);
        return d;
      }
      return rr.apply(d, arguments);
    };
    d.text = function(t, x, y){
      if (typeof x === 'number' && typeof y === 'number' && zonaDe(x, y)){
        var c = corRGB(d.getTextColor());
        if (c && (luzRGB(c) > 0.62 || !neutra(c))){
          d.setTextColor(BU_TXT[0], BU_TXT[1], BU_TXT[2]);
          var r = tx.apply(d, arguments); d.setTextColor(c[0], c[1], c[2]); return r;
        }
      }
      return tx.apply(d, arguments);
    };
  }
  function novo(opts){
    var J = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    var d = new J(Object.assign({ unit: 'mm', format: 'a4' }, opts || {}));
    acompanhar(d);
    return d;
  }
  // Forma "construtor", compatível com CE.criarPDF (Consulta Externa).
  function criar(opts){
    var d = novo(opts), g = dims(d);
    return {
      d: d,
      cab: function(t, s){ return cabecalho(d, t, s); },
      rodape: function(a){ rodape(d, a); },
      quebra: function(y, alt){ return quebra(d, y, alt); },
      secT: function(y, t){ return secao(d, y, t); },
      kv: function(y, p){ return indicadores(d, y, p); },
      tabela: function(y, c, l, ln){ return tabela(d, y, c, l, ln); },
      txt: function(y, r, v){ return texto(d, y, r, v); },
      NAVY: NAVY, NAVY3: NAVY3, CYAN: AZUL, CINZA: CINZA, LINHA: LINHA, PRETO: PRETO, FUNDO: FUNDO,
      M: g.M, W: g.W, CW: g.CW
    };
  }

  // Escrita "em fluxo" para fichas/relatórios de texto (rótulo: valor), com
  // o mesmo aspeto do modelo: secções numeradas, subtítulos, pares em letra
  // 11,5, tabelas AutoTable e imagens — o y é gerido aqui.
  function fluxo(d, y){
    var g = dims(d), n = 0, st = { y: y };
    function q(alt){ st.y = quebra(d, st.y, alt); }
    var f = {
      get y(){ return st.y; }, set y(v){ st.y = v; },
      h1: function(t){ st.y = secao(d, st.y + 1, (++n) + '. ' + t); },
      h2: function(t){
        q(22); d.setFont('helvetica', 'bold'); d.setFontSize(12); d.setTextColor(NAVY3);
        d.text(limpar(t), g.M, st.y + 1); d.setDrawColor(CYAN); d.setLineWidth(0.5);
        d.line(g.M, st.y + 2.6, g.M + Math.min(g.CW, d.getTextWidth(limpar(t))), st.y + 2.6);
        d.setTextColor(PRETO); d.setFont('helvetica', 'normal'); st.y += 8;
      },
      linha: function(t){
        d.setFont('helvetica', 'normal'); d.setFontSize(11.5); d.setTextColor(PRETO);
        d.splitTextToSize(limpar(t), g.CW).forEach(function(l){ q(6); d.text(l, g.M, st.y); st.y += 5.2; });
        st.y += 0.8;
      },
      par: function(rot, val){
        var r = limpar(rot) + ': ', v = limpar(val == null || val === '' ? '—' : val);
        d.setFontSize(11.5); d.setFont('helvetica', 'bold');
        var wr = d.getTextWidth(r) + 1.2;
        if (wr > g.CW * 0.55){ // rótulo muito comprido: valor na linha de baixo
          d.splitTextToSize(r, g.CW).forEach(function(l){ q(6); d.setFont('helvetica', 'bold'); d.setTextColor(NAVY3); d.text(l, g.M, st.y); st.y += 5.2; });
          d.setTextColor(PRETO); f.linha(v); return;
        }
        d.setFont('helvetica', 'normal');
        var ls = d.splitTextToSize(v, g.CW - wr);
        q(6);
        d.setFont('helvetica', 'bold'); d.setTextColor(NAVY3); d.text(r, g.M, st.y);
        d.setFont('helvetica', 'normal'); d.setTextColor(PRETO);
        ls.forEach(function(l, i){ if (i){ q(6); } d.text(l, g.M + wr, st.y); st.y += 5.2; });
        st.y += 0.8;
      },
      tabela: function(titulo, cab, linhas, extra){
        if (titulo) f.h2(titulo);
        if (!linhas || !linhas.length){ f.linha('Sem registos.'); return; }
        if (typeof d.autoTable !== 'function' && !(window.jspdf && typeof window.jspdf.autoTable === 'function')){
          st.y = tabela(d, st.y, cab, cab.map(function(){ return 1; }), linhas); return;
        }
        var o = { startY: st.y, head: [cab], body: linhas };
        if (extra) Object.keys(extra).forEach(function(k){ o[k] = extra[k]; });
        st.y = autoTable(d, o) + 1;
      },
      imagem: function(img, tipo, w, h, x){
        q(h + 4); try{ d.addImage(img, tipo || 'PNG', x == null ? g.M : x, st.y, w, h); }catch(e){}
        st.y += h + 4;
      },
      espaco: function(v){ st.y += v || 3; }
    };
    return f;
  }

  // Converte uma <table> da página em {head, body} para o AutoTable, com o
  // texto completo de cada célula (colspan/rowspan mantidos).
  function deHTML(tabelaEl){
    var head = [], body = [];
    if (!tabelaEl) return { head: head, body: body };
    Array.prototype.forEach.call(tabelaEl.querySelectorAll('tr'), function(tr){
      if (tr.offsetParent === null && tr.style && tr.style.display === 'none') return;
      var cels = Array.prototype.map.call(tr.querySelectorAll('th,td'), function(td){
        var t = (td.getAttribute('title') || (td.innerText != null ? td.innerText : td.textContent)).replace(/\s+/g, ' ').trim();
        var c = { content: t };
        if (td.colSpan > 1) c.colSpan = td.colSpan;
        if (td.rowSpan > 1) c.rowSpan = td.rowSpan;
        return c;
      });
      if (!cels.length) return;
      var ehCab = tr.parentNode && tr.parentNode.tagName === 'THEAD' ||
        (!body.length && Array.prototype.every.call(tr.querySelectorAll('th,td'), function(td){ return td.tagName === 'TH'; }));
      (ehCab ? head : body).push(cels);
    });
    return { head: head, body: body };
  }

  // Tabela com muitas colunas: em vez de apertar (e partir palavras), divide
  // as colunas por páginas seguidas, repetindo a 1.ª coluna em cada uma.
  function opcoesLarga(nCols, limite){
    return nCols > (limite || 10) ? { horizontalPageBreak: true, horizontalPageBreakRepeat: 0 } : {};
  }
  window.ZeloPDF = {
    fluxo: fluxo, deHTML: deHTML, opcoesLarga: opcoesLarga,
    SERVICO: SERVICO, LOGO: LOGO, cores: { NAVY: NAVY, NAVY3: NAVY3, CYAN: CYAN, CINZA: CINZA, LINHA: LINHA, PRETO: PRETO, FUNDO: FUNDO },
    novo: novo, criar: criar, cabecalho: cabecalho, cabecalhoCompacto: cabecalhoCompacto, rodape: rodape, quebra: quebra, secao: secao,
    barra: barra, padronizar: padronizar, rodapeCompacto: rodapeCompacto,
    indicadores: indicadores, tabela: tabela, texto: texto, autoTable: autoTable, opcoesAutoTable: opcoesAutoTable,
    limpar: limpar, TOPO_CONTINUACAO: TOPO_CONTINUACAO,
    // "REGISTO DIÁRIO DE EXAMES" → "Registo Diário de Exames"
    capitalizar: function(t){
      var pequenas = { de:1, da:1, do:1, das:1, dos:1, e:1, a:1, o:1, em:1, por:1, para:1, com:1, vs:1 };
      return String(t == null ? '' : t).toLowerCase().split(/(\s+)/).map(function(w, i){
        if (!w.trim()) return w;
        if (i > 0 && pequenas[w]) return w;
        return w.charAt(0).toUpperCase() + w.slice(1);
      }).join('');
    }
  };
})();
