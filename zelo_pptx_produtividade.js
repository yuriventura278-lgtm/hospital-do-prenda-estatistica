// ── ZELO — PowerPoint da Consulta Externa (produtividade por médico) ──
// Gera um .pptx (16:9) com o visual da apresentação «Informações do ZELO» e a
// mesma organização do PDF:
//   capa · índice clicável · visão geral · destaques · diagnósticos ·
//   por especialidade: resumo + um diapositivo por médico (ficha completa:
//   agendadas, realizadas, % da especialidade, ausentes, cumprimento, média de
//   atendimento por médico, género, faixa etária e todos os diagnósticos) · fecho.
// Gráficos nativos do PowerPoint (editáveis). Botões «← Índice», «‹ Anterior»,
// «Seguinte ›» e «← Especialidade» em cada diapositivo.
// A biblioteca (PptxGenJS 3.12.0, MIT) está em lib/ — funciona sem internet.
//
// Uso: ZeloPptxProdutividade.gerar(relatorio, { tipoPeriodo: 'Mensal', autor: '…' })
//   relatorio = lastReportData da Consulta Externa.
(function () {
  if (window.ZeloPptxProdutividade) return;

  var LIB = 'lib/pptxgen-3.12.0.bundle.js';
  var SERVICO = 'Serviço de Admissão e Arquivo Médico Estatístico';
  var HOSPITAL = 'Hospital do Prenda';
  var C = { nv: '0B1730', nv2: '12254A', bl: '1A56DB', cy: '0EA5E9', cyl: '22D3EE', gr: '059669', rd: 'DC2626', am: 'D97706', pu: '7C3AED',
    rosa: 'DB2777', tx: '0F172A', tx2: '334155', tx3: '64748B', br: 'E2E8F0', card: 'F8FAFD', branco: 'FFFFFF', claro: 'C7D2E8', azulClaro: 'EEF4FF' };
  var GRAF = ['1A56DB', '0EA5E9', '059669', 'D97706', '7C3AED', 'DC2626', '0891B2', '65A30D', 'DB2777', '475569', '22D3EE', 'CA8A04'];
  var COR_GRUPO = { dcnt: 'B91C1C', cronico: '7C3AED', agudo: '0369A1', outro: '475569' };
  var GRUPO_CURTO = { dcnt: 'DCNT', cronico: 'Crónica', agudo: 'Aguda', outro: 'Outro' };
  var FONTE = 'Segoe UI';
  var W = 13.333, H = 7.5;
  var DIAG_POR_FICHA = 10, DIAG_POR_CONT = 24, DIAG_POR_LISTA = 24, MED_POR_TABELA = 9;

  function carregar() {
    if (window.PptxGenJS) return Promise.resolve(window.PptxGenJS);
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = LIB;
      s.onload = function () { window.PptxGenJS ? res(window.PptxGenJS) : rej(new Error('PptxGenJS não carregou')); };
      s.onerror = function () { rej(new Error('Não foi possível carregar ' + LIB)); };
      document.head.appendChild(s);
    });
  }
  function n0(v) { return Number(v || 0).toLocaleString('pt-PT'); }
  function n1(v) { return (Math.round((v || 0) * 10) / 10).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function pct(v) { return n1(v) + '%'; }
  function moda(m) { return m && m.valores && m.valores.length ? m.valores.join(' e ') : '—'; }
  function curto(t, n) { t = String(t == null ? '' : t); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function logo() { try { return (window.ZeloPDF && ZeloPDF.LOGO) || null; } catch (e) { return null; } }
  function dif(m) { if (m.partilhado) return '—'; var d = Math.round((m.difMedia || 0) * 10) / 10; return (d > 0 ? '+' : d < 0 ? '−' : '') + n1(Math.abs(d)); }
  function posicao(m) { if (m.partilhado) return 'consultório partilhado'; return m.difMedia > 0.05 ? 'acima da média' : m.difMedia < -0.05 ? 'abaixo da média' : 'na média'; }
  function classif(d) { return (window.CE && CE.classificarDiagnostico) ? CE.classificarDiagnostico(d) : 'outro'; }
  function partes(lista, n) { var out = []; for (var i = 0; i < lista.length; i += n) out.push(lista.slice(i, i + n)); return out.length ? out : [[]]; }

  function gerar(r, opts) {
    opts = opts || {};
    var grupos = (r && r.produtividadeMedicos) || [];
    if (!grupos.length) return Promise.reject(new Error('Sem médicos registados neste período.'));
    return carregar().then(function (PptxGenJS) {
      var pptx = new PptxGenJS();
      pptx.layout = 'LAYOUT_WIDE';
      pptx.author = SERVICO; pptx.company = HOSPITAL; pptx.title = 'Consulta Externa — ' + r.periodo.label;
      var periodoTxt = r.periodo.label + (r.especialidadeFiltro ? ' · ' + r.especialidadeFiltro : ' · Todas as especialidades');

      // ── Dados gerais ──
      var esp = r.produtividade.filter(function (p) { return p.agendadas || p.realizadas || p.ausentes; }).sort(function (a, b) { return b.realizadas - a.realizadas; });
      var nMed = grupos.reduce(function (a, g) { return a + (g.numMedicos || g.medicos.length); }, 0);
      var tot = (r.faixaEtariaTotais && r.faixaEtariaTotais.geral) || 0;
      var totD = r.patologiasGeral.reduce(function (a, p) { return a + p[1]; }, 0);
      var cl = (window.CE && CE.organizarDiagnosticos) ? CE.organizarDiagnosticos(r.patologiasGeral) : [];
      var dcnt = cl.filter(function (g) { return g.grupo === 'dcnt'; })[0];
      var fxMax = (r.faixaEtariaGenero || []).reduce(function (a, x) { return x.total > a.total ? x : a; }, (r.faixaEtariaGenero || [])[0] || { total: 0 });

      // ── Plano (para o índice e os botões saberem para onde ligar) ──
      var plano = [{ t: 'capa' }, { t: 'indice' }, { t: 'geral' }, { t: 'destaques' }];
      var pDiag = partes(r.patologiasGeral, DIAG_POR_LISTA);
      plano.push({ t: 'classif' });
      if (totD) pDiag.forEach(function (lst, i) { plano.push({ t: 'listaDiag', lista: lst, ini: i * DIAG_POR_LISTA, parte: i, partes: pDiag.length }); });
      var SL = {};
      SL.geral = 3;
      SL.diag = plano.findIndex(function (p) { return p.t === 'classif'; }) + 1;
      grupos.forEach(function (g) {
        g._slide = plano.length + 1;
        partes(g.medicos, MED_POR_TABELA).forEach(function (lst, i, arr) { plano.push({ t: 'esp', g: g, lista: lst, ini: i * MED_POR_TABELA, parte: i, partes: arr.length }); });
        g.medicos.forEach(function (m, mi) {
          m._slide = plano.length + 1;
          plano.push({ t: 'med', g: g, m: m, mi: mi });
          var resto = (m.todosDiag || []).slice(DIAG_POR_FICHA);
          partes(resto, DIAG_POR_CONT).forEach(function (lst, i, arr) { if (lst.length) plano.push({ t: 'medCont', g: g, m: m, mi: mi, lista: lst, ini: DIAG_POR_FICHA + i * DIAG_POR_CONT, parte: i, partes: arr.length }); });
        });
      });
      plano.push({ t: 'fim' });
      var TOTAL = plano.length;

      // ── Peças comuns ──
      function rodape(s, n, escuro) {
        var cor = escuro ? '8CA0C6' : C.tx3;
        var lg = logo(); if (lg) s.addImage({ data: lg, x: 0.55, y: H - 0.5, w: 0.26, h: 0.26 });
        s.addText(SERVICO + ' · ' + HOSPITAL, { x: 0.9, y: H - 0.52, w: 8.5, h: 0.3, fontFace: FONTE, fontSize: 10, bold: true, color: cor });
        s.addText(n + ' / ' + TOTAL, { x: W - 1.6, y: H - 0.52, w: 1.05, h: 0.3, fontFace: 'Consolas', fontSize: 10, color: cor, align: 'right' });
      }
      function botao(s, txt, x, w, slide, tip, escuro, destaque) {
        s.addText(txt, { x: x, y: 0.3, w: w, h: 0.36, fontFace: FONTE, fontSize: 11, bold: true, align: 'center', valign: 'middle',
          color: escuro ? C.cyl : destaque ? C.bl : C.tx2, fill: { color: escuro ? '1B2C52' : destaque ? 'EFF6FF' : 'F1F5F9' }, line: { color: escuro ? '2A4374' : destaque ? 'BFDBFE' : C.br, width: 1 },
          shape: pptx.ShapeType.roundRect, rectRadius: 0.08, hyperlink: { slide: slide, tooltip: tip } });
      }
      function voltarIndice(s, escuro) { botao(s, '← Índice', W - 1.75, 1.25, 2, 'Voltar ao índice', escuro, true); }
      function cabecalho(s, eyebrow, titulo, sub) {
        s.background = { color: C.branco };
        s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.12, fill: { color: C.bl }, line: { color: C.bl } });
        s.addShape(pptx.ShapeType.rect, { x: W * 0.62, y: 0, w: W * 0.38, h: 0.12, fill: { color: C.cyl }, line: { color: C.cyl } });
        s.addText(String(eyebrow).toUpperCase(), { x: 0.6, y: 0.32, w: 8.2, h: 0.32, fontFace: 'Consolas', fontSize: 12, bold: true, color: C.bl, charSpacing: 3 });
        s.addText(titulo, { x: 0.6, y: 0.62, w: 10.8, h: 0.7, fontFace: FONTE, fontSize: 28, bold: true, color: C.tx, fit: 'shrink' });
        s.addShape(pptx.ShapeType.roundRect, { x: 0.62, y: 1.36, w: 0.8, h: 0.07, fill: { color: C.cy }, line: { color: C.cy }, rectRadius: 0.03 });
        if (sub) s.addText(sub, { x: 0.6, y: 1.46, w: 12.1, h: 0.36, fontFace: FONTE, fontSize: 13, color: C.tx2 });
      }
      function cartao(s, x, y, w, h, valor, rotulo, cor) {
        s.addShape(pptx.ShapeType.roundRect, { x: x, y: y, w: w, h: h, fill: { color: C.card }, line: { color: C.br, width: 1 }, rectRadius: 0.1 });
        s.addShape(pptx.ShapeType.rect, { x: x, y: y + 0.07, w: 0.07, h: h - 0.14, fill: { color: cor || C.bl }, line: { color: cor || C.bl } });
        s.addText(String(valor), { x: x + 0.18, y: y + 0.04, w: w - 0.26, h: h * 0.56, fontFace: FONTE, fontSize: h > 0.95 ? 24 : 19, bold: true, color: C.tx, valign: 'bottom', fit: 'shrink' });
        s.addText(rotulo, { x: x + 0.18, y: y + h * 0.6, w: w - 0.26, h: h * 0.36, fontFace: FONTE, fontSize: 10.5, color: C.tx3, valign: 'top', fit: 'shrink' });
      }
      function linhaCartoes(s, y, itens, h) {
        var gap = 0.16, w = (W - 1.2 - gap * (itens.length - 1)) / itens.length;
        itens.forEach(function (it, i) { cartao(s, 0.6 + i * (w + gap), y, w, h || 0.95, it[0], it[1], it[2]); });
        return y + (h || 0.95) + 0.15;
      }
      function rotuloSec(s, x, y, w, t) { s.addText(t, { x: x, y: y, w: w, h: 0.32, fontFace: FONTE, fontSize: 13, bold: true, color: C.tx }); }
      function tabela(s, linhas, o) {
        var cab = linhas[0].map(function (c) { return { text: c, options: { bold: true, color: C.branco, fill: { color: C.nv }, fontSize: o.cabFonte || 10.5 } }; });
        var corpo = linhas.slice(1).map(function (l, i) {
          return l.map(function (c) {
            var obj = typeof c === 'object' && c !== null && c.text !== undefined ? c : { text: String(c) };
            obj.options = Object.assign({ fontSize: o.fonte || 10.5, color: C.tx2, fill: { color: i % 2 ? C.card : C.branco } }, obj.options || {});
            return obj;
          });
        });
        s.addTable([cab].concat(corpo), { x: o.x, y: o.y, w: o.w, colW: o.colW, fontFace: FONTE, border: { type: 'solid', color: C.br, pt: 0.75 }, rowH: o.rowH || 0.3, valign: 'middle', margin: 0.04 });
      }
      function celDiag(nome, g) { return { text: [{ text: curto(nome, 46), options: { bold: true, color: C.tx } }], options: {} }; }
      function celGrupo(g) { return { text: GRUPO_CURTO[g] || 'Outro', options: { bold: true, color: COR_GRUPO[g] || C.tx3 } }; }
      function barraGenero(s, x, y, w, m, f) {
        var t = m + f, pM = t ? m / t : 0;
        s.addShape(pptx.ShapeType.roundRect, { x: x, y: y, w: w, h: 0.32, fill: { color: t ? C.bl : C.br }, line: { color: t ? C.bl : C.br }, rectRadius: 0.08 });
        if (t && pM < 1) s.addShape(pptx.ShapeType.roundRect, { x: x + w * pM, y: y, w: w * (1 - pM), h: 0.32, fill: { color: C.rosa }, line: { color: C.rosa }, rectRadius: 0.08 });
        s.addText([{ text: 'Masculino ' + n0(m) + ' (' + pct(t ? m / t * 100 : 0) + ')', options: { color: C.bl, bold: true } }], { x: x, y: y + 0.36, w: w / 2, h: 0.3, fontFace: FONTE, fontSize: 11 });
        s.addText([{ text: 'Feminino ' + n0(f) + ' (' + pct(t ? f / t * 100 : 0) + ')', options: { color: C.rosa, bold: true } }], { x: x + w / 2, y: y + 0.36, w: w / 2, h: 0.3, fontFace: FONTE, fontSize: 11, align: 'right' });
      }
      function graficoFaixas(s, x, y, w, h, faixas, legenda) {
        var fx = faixas.filter(function (q) { return q.total > 0; }); if (!fx.length) fx = faixas;
        s.addChart(pptx.ChartType.bar, [
          { name: 'Masculino', labels: fx.map(function (q) { return q.faixa; }), values: fx.map(function (q) { return q.masculino; }) },
          { name: 'Feminino', labels: fx.map(function (q) { return q.faixa; }), values: fx.map(function (q) { return q.feminino; }) }
        ], { x: x, y: y, w: w, h: h, barDir: 'col', barGrouping: 'clustered', chartColors: [C.bl, C.rosa], showLegend: legenda !== false, legendPos: 'b', legendFontSize: 10,
          catAxisLabelFontSize: 10, valAxisLabelFontSize: 9, showValue: true, dataLabelFontSize: 9, valGridLine: { color: C.br, size: 0.5 } });
      }

      plano.forEach(function (pl, idx) {
        var n = idx + 1, s = pptx.addSlide();

        // ── Capa e fecho ──
        if (pl.t === 'capa' || pl.t === 'fim') {
          s.background = { color: C.nv };
          s.addShape(pptx.ShapeType.ellipse, { x: -1.2, y: -1.4, w: 5, h: 5, fill: { color: C.cyl, transparency: 88 }, line: { color: C.cyl, transparency: 100 } });
          s.addShape(pptx.ShapeType.ellipse, { x: W - 3.6, y: -1.8, w: 5.6, h: 5.6, fill: { color: C.bl, transparency: 75 }, line: { color: C.bl, transparency: 100 } });
          var lg = logo();
          if (lg) { s.addShape(pptx.ShapeType.roundRect, { x: W / 2 - 0.65, y: 0.85, w: 1.3, h: 1.3, fill: { color: C.branco }, line: { color: C.branco }, rectRadius: 0.25 }); s.addImage({ data: lg, x: W / 2 - 0.55, y: 0.95, w: 1.1, h: 1.1 }); }
          if (pl.t === 'capa') {
            s.addText('ZELO · CONSULTA EXTERNA', { x: 0, y: 2.35, w: W, h: 0.4, align: 'center', fontFace: 'Consolas', fontSize: 14, bold: true, color: '9FB3D9', charSpacing: 6 });
            s.addText('Relatório ' + (opts.tipoPeriodo || '') + ' e Produtividade por Médico', { x: 0.5, y: 2.8, w: W - 1, h: 1.1, align: 'center', fontFace: FONTE, fontSize: 40, bold: true, color: C.branco, fit: 'shrink' });
            s.addText(periodoTxt, { x: 0.5, y: 3.95, w: W - 1, h: 0.5, align: 'center', fontFace: FONTE, fontSize: 18, color: C.claro });
            s.addText(n0(r.totalRealizadas) + ' consultas realizadas · ' + n0(r.totalDoentesRegistados) + ' doentes · ' + n0(nMed) + ' médicos · ' + esp.length + ' especialidade(s)', { x: 1, y: 4.55, w: W - 2, h: 0.5, align: 'center', fontFace: FONTE, fontSize: 15, color: '9FB3D9' });
            s.addText(HOSPITAL + ' · ' + SERVICO, { x: W / 2 - 4.2, y: 5.55, w: 8.4, h: 0.5, align: 'center', valign: 'middle', fontFace: FONTE, fontSize: 13, bold: true, color: 'E2E8F0',
              shape: pptx.ShapeType.roundRect, rectRadius: 0.25, fill: { color: C.branco, transparency: 92 }, line: { color: C.branco, transparency: 70, width: 1 } });
          } else {
            s.addText('Obrigado', { x: 0.5, y: 2.45, w: W - 1, h: 0.9, align: 'center', fontFace: FONTE, fontSize: 44, bold: true, color: C.branco });
            s.addText(SERVICO, { x: 0.5, y: 3.45, w: W - 1, h: 0.7, align: 'center', fontFace: FONTE, fontSize: 26, bold: true, color: C.cyl });
            s.addText(HOSPITAL, { x: 0.5, y: 4.15, w: W - 1, h: 0.5, align: 'center', fontFace: FONTE, fontSize: 18, color: C.claro });
            s.addText('Gerado pelo ZELO em ' + new Date().toLocaleString('pt-PT') + (opts.autor ? ' · ' + opts.autor : ''), { x: 0.5, y: 5.2, w: W - 1, h: 0.4, align: 'center', fontFace: FONTE, fontSize: 12, color: '8CA0C6' });
            voltarIndice(s, true);
          }
          rodape(s, n, true);
          return;
        }

        // ── Índice ──
        if (pl.t === 'indice') {
          cabecalho(s, 'Índice', 'Conteúdo', 'Clique para abrir. Em cada diapositivo, «← Índice» volta aqui.');
          var gerais = [['Visão geral', SL.geral], ['Destaques do período', SL.geral + 1], ['Diagnósticos', SL.diag]];
          gerais.forEach(function (it, i) {
            var x = 0.6 + i * 4.1;
            s.addText([{ text: it[0], options: { bold: true, fontSize: 14, color: C.tx } }, { text: '   →', options: { fontSize: 12, color: C.bl } }],
              { x: x, y: 1.95, w: 3.95, h: 0.55, fontFace: FONTE, valign: 'middle', fill: { color: C.azulClaro }, line: { color: 'BFDBFE', width: 1 }, shape: pptx.ShapeType.roundRect, rectRadius: 0.08, margin: 0.12, hyperlink: { slide: it[1], tooltip: 'Abrir ' + it[0] } });
          });
          s.addText('Médicos por especialidade', { x: 0.6, y: 2.68, w: 8, h: 0.32, fontFace: FONTE, fontSize: 12, bold: true, color: C.tx3 });
          var y0 = 3.05, hDisp = H - 0.75 - y0, hLin = Math.max(0.42, Math.min(0.78, hDisp / Math.max(grupos.length, 1) - 0.06));
          grupos.slice(0, Math.floor(hDisp / (hLin + 0.06))).forEach(function (g, k) {
            var cor = GRAF[k % GRAF.length], y = y0 + k * (hLin + 0.06);
            s.addShape(pptx.ShapeType.roundRect, { x: 0.6, y: y, w: W - 1.2, h: hLin, fill: { color: C.card }, line: { color: C.br, width: 1 }, rectRadius: 0.08 });
            s.addShape(pptx.ShapeType.rect, { x: 0.6, y: y + 0.06, w: 0.07, h: hLin - 0.12, fill: { color: cor }, line: { color: cor } });
            s.addText([{ text: g.especialidade, options: { bold: true, fontSize: 13, color: C.tx } }, { text: '  ·  ' + n0(g.realizadas) + ' consultas', options: { fontSize: 10, color: C.tx3 } }],
              { x: 0.8, y: y, w: 4.3, h: hLin, fontFace: FONTE, valign: 'middle', fit: 'shrink', hyperlink: { slide: g._slide, tooltip: 'Abrir ' + g.especialidade } });
            var runs = [];
            g.medicos.forEach(function (m, mi) {
              if (mi) runs.push({ text: '  ·  ', options: { color: 'A0AEC0', fontSize: 11 } });
              runs.push({ text: m.nome, options: { color: C.bl, bold: true, fontSize: 11, hyperlink: { slide: m._slide, tooltip: 'Abrir ' + m.nome } } });
            });
            s.addText(runs, { x: 5.2, y: y + 0.02, w: W - 5.9, h: hLin - 0.04, fontFace: FONTE, valign: 'middle', fit: 'shrink' });
          });
          rodape(s, n);
          return;
        }

        // ── Visão geral ──
        if (pl.t === 'geral') {
          cabecalho(s, 'Visão geral', 'Consulta Externa em números', periodoTxt);
          voltarIndice(s);
          var y = linhaCartoes(s, 1.92, [[n0(r.totalAgendados), 'Consultas agendadas', C.bl], [n0(r.totalRealizadas), 'Consultas realizadas', C.gr], [n0(r.totalCanceladas), 'Ausentes', C.rd], [pct(r.pctCumprimento), 'Cumprimento', C.cy]], 0.82);
          y = linhaCartoes(s, y, [[n0(r.totalDoentesRegistados), 'Doentes atendidos', C.cy], [n0(nMed), 'Médicos', C.pu], [n1(nMed ? r.totalRealizadas / nMed : 0), 'Média de atendimento por médico', C.am], [dcnt ? pct(dcnt.pct) : '0,0%', 'Diagnósticos DCNT', C.rd]], 0.82);
          var yG = y + 0.1, hG = H - 0.7 - yG - 0.3;
          rotuloSec(s, 0.6, yG, 5, 'Consultas por especialidade');
          var top = esp.slice(0, 10);
          if (top.length) s.addChart(pptx.ChartType.bar, [{ name: 'Realizadas', labels: top.map(function (p) { return curto(p.especialidade, 20); }), values: top.map(function (p) { return p.realizadas; }) }],
            { x: 0.5, y: yG + 0.3, w: 5.1, h: hG, barDir: 'bar', chartColors: [C.bl], catAxisOrientation: 'maxMin', catAxisLabelFontSize: 9.5, valAxisLabelFontSize: 8, showValue: true, dataLabelFontSize: 9, valGridLine: { color: C.br, size: 0.5 } });
          rotuloSec(s, 5.8, yG, 3, 'Género');
          s.addChart(pptx.ChartType.doughnut, [{ name: 'Género', labels: ['Masculino', 'Feminino'], values: [r.faixaEtariaTotais.masculino, r.faixaEtariaTotais.feminino] }],
            { x: 5.7, y: yG + 0.3, w: 2.6, h: hG, holeSize: 55, chartColors: [C.bl, C.rosa], showPercent: true, showLegend: true, legendPos: 'b', legendFontSize: 10, dataLabelColor: C.branco, dataLabelFontSize: 10 });
          rotuloSec(s, 8.5, yG, 4.4, 'Faixa etária');
          graficoFaixas(s, 8.4, yG + 0.3, 4.5, hG, r.faixaEtariaGenero, true);
          if (r.produtividade.length > esp.length) s.addText((r.produtividade.length - esp.length) + ' especialidade(s) sem consultas neste período.', { x: 0.6, y: H - 0.8, w: 6, h: 0.25, fontFace: FONTE, fontSize: 9, italic: true, color: C.tx3 });
          rodape(s, n);
          return;
        }

        // ── Destaques ──
        if (pl.t === 'destaques') {
          cabecalho(s, 'Destaques', 'O essencial do período', periodoTxt);
          voltarIndice(s);
          var d0 = esp[0], dg = r.patologiasGeral[0], linhas = [];
          if (d0) linhas.push(['Especialidade com mais consultas', d0.especialidade + ' — ' + n0(d0.realizadas) + ' (' + pct(r.totalRealizadas ? d0.realizadas / r.totalRealizadas * 100 : 0) + ')', C.bl]);
          linhas.push(['Cumprimento das consultas agendadas', pct(r.pctCumprimento) + ' — ' + n0(r.totalRealizadas) + ' de ' + n0(r.totalAgendados) + ' (' + n0(r.totalCanceladas) + ' ausentes)', C.cy]);
          if (fxMax && fxMax.total) linhas.push(['Faixa etária com mais doentes', fxMax.faixa + ' — ' + pct(tot ? fxMax.total / tot * 100 : 0) + ' dos doentes', C.am]);
          if (dg) linhas.push(['Diagnóstico mais frequente', dg[0] + ' — ' + n0(dg[1]) + ' casos (' + pct(totD ? dg[1] / totD * 100 : 0) + ')', COR_GRUPO[classif(dg[0])]]);
          if (dcnt) linhas.push(['Doenças crónicas não transmissíveis', pct(dcnt.pct) + ' dos diagnósticos', COR_GRUPO.dcnt]);
          linhas.push(['Média de atendimento por médico', n1(nMed ? r.totalRealizadas / nMed : 0) + ' consultas (' + n0(nMed) + ' médicos)', C.pu]);
          var hL = Math.min(0.78, (H - 2.75) / linhas.length - 0.1);
          linhas.forEach(function (l, i) {
            var y = 2.0 + i * (hL + 0.1);
            s.addShape(pptx.ShapeType.roundRect, { x: 0.6, y: y, w: W - 1.2, h: hL, fill: { color: C.card }, line: { color: C.br, width: 1 }, rectRadius: 0.08 });
            s.addShape(pptx.ShapeType.rect, { x: 0.6, y: y + 0.07, w: 0.08, h: hL - 0.14, fill: { color: l[2] }, line: { color: l[2] } });
            s.addText(l[0], { x: 0.85, y: y, w: 4.6, h: hL, fontFace: FONTE, fontSize: 13, color: C.tx3, valign: 'middle' });
            s.addText(l[1], { x: 5.4, y: y, w: W - 6.2, h: hL, fontFace: FONTE, fontSize: 17, bold: true, color: C.tx, valign: 'middle', fit: 'shrink' });
          });
          rodape(s, n);
          return;
        }

        // ── Diagnósticos: classificação ──
        if (pl.t === 'classif') {
          cabecalho(s, 'Diagnósticos', 'Classificação dos diagnósticos', n0(totD) + ' diagnósticos registados · ' + periodoTxt);
          voltarIndice(s);
          if (!totD) { s.addText('Sem diagnósticos registados neste período.', { x: 0.6, y: 2.2, w: 10, h: 0.4, fontFace: FONTE, fontSize: 14, color: C.tx3 }); rodape(s, n); return; }
          rotuloSec(s, 0.6, 1.95, 4.6, 'Por grupo');
          s.addChart(pptx.ChartType.doughnut, [{ name: 'Grupos', labels: cl.map(function (x) { return x.nome; }), values: cl.map(function (x) { return x.total; }) }],
            { x: 0.45, y: 2.25, w: 4.8, h: 4.45, holeSize: 52, chartColors: cl.map(function (x) { return COR_GRUPO[x.grupo] || C.tx3; }), showPercent: true, showLegend: true, legendPos: 'b', legendFontSize: 10, dataLabelColor: C.branco, dataLabelFontSize: 11 });
          var lin = [['Grupo / categoria', 'Nº', '%']];
          cl.forEach(function (g) {
            lin.push([{ text: g.nome, options: { bold: true, color: COR_GRUPO[g.grupo] } }, { text: n0(g.total), options: { bold: true } }, { text: pct(g.pct), options: { bold: true } }]);
            g.categorias.forEach(function (c) { lin.push(['    ' + c.nome, n0(c.total), pct(c.pct)]); });
          });
          lin = lin.slice(0, 15);
          rotuloSec(s, 5.6, 1.95, 7, 'Por grupo e categoria');
          tabela(s, lin, { x: 5.6, y: 2.3, w: 7.15, colW: [5.05, 0.95, 1.15], rowH: 0.29, fonte: 10 });
          s.addText('A lista completa dos diagnósticos está no diapositivo seguinte.', { x: 5.6, y: H - 0.85, w: 7.1, h: 0.26, fontFace: FONTE, fontSize: 9.5, italic: true, color: C.tx3, hyperlink: { slide: n + 1, tooltip: 'Ver todos os diagnósticos' } });
          rodape(s, n);
          return;
        }

        // ── Diagnósticos: lista completa (2 colunas) ──
        if (pl.t === 'listaDiag') {
          cabecalho(s, 'Diagnósticos' + (pl.partes > 1 ? ' · ' + (pl.parte + 1) + '/' + pl.partes : ''), 'Todos os diagnósticos', 'Do mais frequente ao menos frequente · ' + n0(totD) + ' diagnósticos');
          voltarIndice(s);
          var meio = Math.ceil(pl.lista.length / 2);
          [pl.lista.slice(0, meio), pl.lista.slice(meio)].forEach(function (col, ci) {
            if (!col.length) return;
            var lin2 = [['Nº', 'Diagnóstico', 'Grupo', 'Casos', '%']].concat(col.map(function (p, k) {
              var g = classif(p[0]);
              return [String(pl.ini + (ci ? meio : 0) + k + 1), { text: curto(p[0], 34), options: { bold: true, color: C.tx } }, celGrupo(g), n0(p[1]), pct(totD ? p[1] / totD * 100 : 0)];
            }));
            tabela(s, lin2, { x: 0.6 + ci * 6.15, y: 1.95, w: 5.95, colW: [0.45, 3.0, 0.95, 0.7, 0.85], rowH: 0.36, fonte: 10, cabFonte: 10 });
          });
          rodape(s, n);
          return;
        }

        var g = pl.g;
        // ── Resumo da especialidade ──
        if (pl.t === 'esp') {
          cabecalho(s, 'Especialidade' + (pl.partes > 1 ? ' · ' + (pl.parte + 1) + '/' + pl.partes : ''), g.especialidade, (g.numMedicos || g.medicos.length) + ' médico(s) · ' + pct(g.pctTotal) + ' das consultas · médicos de A a Z');
          voltarIndice(s);
          var ag = g.medicos.reduce(function (a, m) { return a + m.agendadas; }, 0);
          var y1 = linhaCartoes(s, 1.92, [[n0(ag), 'Consultas agendadas', C.bl], [n0(g.realizadas), 'Consultas realizadas', C.gr], [n1(g.mediaPorMedico), 'Média por médico', C.pu], [moda(g.modaPorMedico), 'Moda por médico', C.am], [n0(g.totalDoentes), 'Doentes atendidos', C.cy]], 0.86);
          var lin3 = [['Nº', 'Médico', 'Agend.', 'Realiz.', '% esp.', 'Dif. média', 'Masc.', 'Fem.', 'Faixa predom.']].concat(pl.lista.map(function (m, k) {
            return [String(pl.ini + k + 1), { text: curto(m.nome, 26), options: { bold: true, color: C.bl, hyperlink: { slide: m._slide, tooltip: 'Abrir ' + m.nome } } }, n0(m.agendadas), { text: n0(m.realizadas), options: { bold: true, color: C.tx } },
              pct(m.pctEspecialidade), { text: dif(m), options: { bold: true, color: m.partilhado ? C.tx3 : m.difMedia > 0.05 ? C.gr : m.difMedia < -0.05 ? C.rd : C.tx2 } }, n0(m.totalM), n0(m.totalF), m.faixaPredominante];
          }));
          tabela(s, lin3, { x: 0.6, y: y1 + 0.1, w: 8.3, colW: [0.42, 2.35, 0.72, 0.72, 0.8, 0.9, 0.62, 0.62, 1.15], rowH: 0.33, fonte: 10, cabFonte: 9.5 });
          rotuloSec(s, 9.15, y1 + 0.05, 3.8, 'Consultas realizadas');
          s.addChart(pptx.ChartType.bar, [{ name: 'Realizadas', labels: pl.lista.map(function (m) { return curto(m.nome, 16); }), values: pl.lista.map(function (m) { return m.realizadas; }) }],
            { x: 9.05, y: y1 + 0.35, w: 3.85, h: H - y1 - 1.15, barDir: 'bar', chartColors: [C.cy], catAxisOrientation: 'maxMin', catAxisLabelFontSize: 9, valAxisLabelFontSize: 8, showValue: true, dataLabelFontSize: 9, valGridLine: { color: C.br, size: 0.5 } });
          s.addText('Média por médico = consultas realizadas da especialidade ÷ nº de médicos · clique num nome para abrir a ficha.', { x: 0.6, y: H - 0.85, w: 8.3, h: 0.26, fontFace: FONTE, fontSize: 9.5, italic: true, color: C.tx3 });
          rodape(s, n);
          return;
        }

        // ── Ficha do médico ──
        if (pl.t === 'med' || pl.t === 'medCont') {
          var m = pl.m, cont = pl.t === 'medCont';
          cabecalho(s, g.especialidade + ' · médico ' + (pl.mi + 1) + ' de ' + g.medicos.length + (cont ? ' · diagnósticos (continuação)' : ''), (pl.mi + 1) + '. ' + m.nome,
            m.dias + ' dia(s) de consulta · ' + posicao(m) + (m.partilhado ? '' : ' (' + dif(m) + ' em relação à média de ' + n1(m.mediaPorMedicoEsp) + ')'));
          voltarIndice(s);
          botao(s, '← ' + curto(g.especialidade, 16), W - 4.1, 2.25, g._slide, 'Voltar à especialidade', false, true);
          if (!cont) {
            var prev = pl.mi > 0 ? g.medicos[pl.mi - 1] : null, next = pl.mi < g.medicos.length - 1 ? g.medicos[pl.mi + 1] : null;
            if (prev) botao(s, '‹ Anterior', W - 6.55, 1.15, prev._slide, prev.nome);
            if (next) botao(s, 'Seguinte ›', W - 5.3, 1.1, next._slide, next.nome);
          }
          if (cont) {
            var meio2 = Math.ceil(pl.lista.length / 2);
            [pl.lista.slice(0, meio2), pl.lista.slice(meio2)].forEach(function (col, ci) {
              if (!col.length) return;
              var l4 = [['Nº', 'Diagnóstico', 'Grupo', 'Casos', 'Faixa']].concat(col.map(function (p, k) {
                return [String(pl.ini + (ci ? meio2 : 0) + k + 1), { text: curto(p.diagnostico, 32), options: { bold: true, color: C.tx } }, celGrupo(p.grupo), n0(p.n), p.faixa === '—' ? '—' : p.faixa.replace(' anos', '') + (p.exato ? '' : ' *')];
              }));
              tabela(s, l4, { x: 0.6 + ci * 6.15, y: 1.95, w: 5.95, colW: [0.45, 2.85, 0.9, 0.7, 1.05], rowH: 0.36, fonte: 10, cabFonte: 10 });
            });
            rodape(s, n);
            return;
          }
          var y2 = linhaCartoes(s, 1.92, [[n0(m.agendadas), 'Agendadas', C.bl], [n0(m.realizadas), 'Realizadas', C.gr], [pct(m.pctEspecialidade), 'Da especialidade', C.gr], [n0(m.ausentes), 'Ausentes', C.rd],
            [pct(m.pct), 'Cumprimento', C.cy], [n1(m.mediaPorMedicoEsp), 'Média por médico', C.pu]], 0.86);
          // esquerda: género + faixa etária
          rotuloSec(s, 0.6, y2 + 0.02, 6, 'Distribuição por género');
          barraGenero(s, 0.6, y2 + 0.38, 6.0, m.totalM, m.totalF);
          rotuloSec(s, 0.6, y2 + 1.15, 6, 'Distribuição por faixa etária' + (m.faixaPredominante !== '—' ? ' · predomina ' + m.faixaPredominante + ' (' + pct(m.pctFaixaPredominante) + ')' : ''));
          var hObs = m.obsEquipa ? 0.55 : 0;
          graficoFaixas(s, 0.5, y2 + 1.45, 6.2, H - (y2 + 1.45) - 0.7 - hObs, m.faixas, true);
          // Observação: o valor deste médico inclui trabalho em equipa (a sua parte das consultas).
          if (hObs) s.addText('Obs.: ' + m.obsEquipa, { x: 0.6, y: H - 0.7 - hObs, w: 6.1, h: hObs - 0.05, fontFace: FONTE, fontSize: 9, italic: true, color: '92400E', fill: { color: 'FFFBEB' }, line: { color: 'FDE68A', width: 0.75 }, valign: 'middle', margin: 4, fit: 'shrink' });
          // direita: diagnósticos
          var todos = m.todosDiag || [];
          rotuloSec(s, 7.0, y2 + 0.02, 5.9, 'Diagnósticos (' + n0(m.totalDiagnosticos) + ')' + (todos.length > DIAG_POR_FICHA ? ' · 10 mais frequentes' : ''));
          var l5 = [['Diagnóstico', 'Grupo', 'Casos', '%', 'Faixa']].concat(todos.slice(0, DIAG_POR_FICHA).map(function (p) {
            return [{ text: curto(p.diagnostico, 28), options: { bold: true, color: C.tx } }, celGrupo(p.grupo), n0(p.n), pct(m.totalDiagnosticos ? p.n / m.totalDiagnosticos * 100 : 0), p.faixa === '—' ? '—' : p.faixa.replace(' anos', '') + (p.exato ? '' : ' *')];
          }));
          if (l5.length === 1) l5.push(['Sem diagnósticos registados', '—', '—', '—', '—']);
          tabela(s, l5, { x: 7.0, y: y2 + 0.38, w: 5.9, colW: [2.45, 0.85, 0.7, 0.85, 1.05], rowH: 0.28, fonte: 9.5, cabFonte: 9.5 });
          var notas = [];
          if (todos.length > DIAG_POR_FICHA) notas.push('Mais ' + (todos.length - DIAG_POR_FICHA) + ' diagnóstico(s) no diapositivo seguinte.');
          if (todos.some(function (p) { return !p.exato; })) notas.push('* Faixa estimada (o registo guarda faixas e diagnósticos de cada consultório em separado).');
          if (notas.length) s.addText(notas.join('  '), { x: 7.0, y: H - 0.88, w: 5.9, h: 0.3, fontFace: FONTE, fontSize: 9, italic: true, color: C.tx3, fit: 'shrink' });
          rodape(s, n);
        }
      });

      var nome = 'Consulta_Externa_Produtividade_' + r.periodo.tipo + '_' + r.periodo.inicio + '_a_' + r.periodo.fim + (r.especialidadeFiltro ? '_' + r.especialidadeFiltro.replace(/\s+/g, '_') : '') + '.pptx';
      return pptx.writeFile({ fileName: nome }).then(function () { return nome; });
    });
  }

  window.ZeloPptxProdutividade = { gerar: gerar };
})();
