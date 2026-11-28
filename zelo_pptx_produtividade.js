// ── ZELO — PowerPoint da Produtividade por Médico (Consulta Externa) ──
// Gera um .pptx (16:9) com o mesmo visual da apresentação «Informações do
// ZELO»: capa escura, índice clicável (cada especialidade abre o seu
// diapositivo e todos têm «← Índice» para voltar), gráficos nativos do
// PowerPoint (editáveis — clicar num gráfico mostra os números), e fecho com
// o Serviço de Admissão e Arquivo Médico Estatístico.
// A biblioteca (PptxGenJS, MIT) está guardada em lib/ — funciona sem internet.
//
// Uso: ZeloPptxProdutividade.gerar(relatorio, { tipoPeriodo: 'Mensal' })
//   relatorio = lastReportData da Consulta Externa (com produtividadeMedicos).
(function () {
  if (window.ZeloPptxProdutividade) return;

  var LIB = 'lib/pptxgen-3.12.0.bundle.js';
  var SERVICO = 'Serviço de Admissão e Arquivo Médico Estatístico';
  var HOSPITAL = 'Hospital do Prenda';
  // Paleta da apresentação do ZELO
  var C = { nv: '0B1730', nv2: '12254A', nv3: '0A3A66', bl: '1A56DB', cy: '0EA5E9', cyl: '22D3EE', gr: '059669', rd: 'DC2626',
    am: 'D97706', pu: '7C3AED', tx: '0F172A', tx2: '334155', tx3: '64748B', br: 'E2E8F0', card: 'F8FAFD', branco: 'FFFFFF', claro: 'C7D2E8' };
  var GRAF = ['1A56DB', '0EA5E9', '059669', 'D97706', '7C3AED', 'DC2626', '0891B2', '65A30D', 'DB2777', '475569', '22D3EE', 'CA8A04'];
  var COR_GRUPO = { dcnt: 'B91C1C', cronico: '7C3AED', agudo: '0369A1', outro: '475569' };
  var FONTE = 'Segoe UI';
  var W = 13.333, H = 7.5;

  function carregar() {
    if (window.PptxGenJS) return Promise.resolve(window.PptxGenJS);
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = LIB;
      s.onload = function () { window.PptxGenJS ? res(window.PptxGenJS) : rej(new Error('PptxGenJS não carregou')); };
      s.onerror = function () { rej(new Error('Não foi possível carregar ' + LIB)); };
      document.head.appendChild(s);
    });
  }
  function n1(v) { return (Math.round((v || 0) * 10) / 10).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function pct(v) { return n1(v) + '%'; }
  function moda(m) { return m && m.valores && m.valores.length ? m.valores.join(' e ') : '—'; }
  function curto(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function logo() { try { return (window.ZeloPDF && ZeloPDF.LOGO) || null; } catch (e) { return null; } }

  function gerar(r, opts) {
    opts = opts || {};
    var grupos = (r && r.produtividadeMedicos) || [];
    if (!grupos.length) return Promise.reject(new Error('Sem médicos registados neste período.'));
    return carregar().then(function (PptxGenJS) {
      var pptx = new PptxGenJS();
      pptx.layout = 'LAYOUT_WIDE';
      pptx.author = SERVICO; pptx.company = HOSPITAL; pptx.title = 'Produtividade por Médico — ' + r.periodo.label;
      var periodoTxt = r.periodo.label + (r.especialidadeFiltro ? ' · ' + r.especialidadeFiltro : ' · Todas as especialidades');

      // ── Plano dos diapositivos (para o índice saber para onde ligar) ──
      var plano = [{ t: 'capa' }, { t: 'indice' }, { t: 'resumo' }];
      var POR_TABELA = 9;
      grupos.forEach(function (g, gi) {
        g._slide = plano.length + 1;
        var partes = Math.max(1, Math.ceil(g.medicos.length / POR_TABELA));
        for (var p = 0; p < partes; p++) plano.push({ t: 'esp', g: g, gi: gi, parte: p, partes: partes });
        var totalDiag = (g.classificacao || []).reduce(function (a, x) { return a + x.total; }, 0);
        if (totalDiag) plano.push({ t: 'espdiag', g: g, gi: gi, total: totalDiag });
        g.medicos.forEach(function (m, mi) { plano.push({ t: 'med', g: g, m: m, mi: mi }); });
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
      function voltarIndice(s, escuro) {
        s.addText('← Índice', { x: W - 1.75, y: 0.3, w: 1.25, h: 0.36, fontFace: FONTE, fontSize: 11, bold: true, align: 'center', valign: 'middle',
          color: escuro ? C.cyl : C.bl, fill: { color: escuro ? '1B2C52' : 'EFF6FF' }, line: { color: escuro ? '2A4374' : 'BFDBFE', width: 1 },
          rectRadius: 0.08, shape: pptx.ShapeType.roundRect, hyperlink: { slide: 2, tooltip: 'Voltar ao índice' } });
      }
      function cabecalho(s, eyebrow, titulo, sub) {
        s.background = { color: C.branco };
        s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.12, fill: { color: C.bl }, line: { color: C.bl } });
        s.addShape(pptx.ShapeType.rect, { x: W * 0.62, y: 0, w: W * 0.38, h: 0.12, fill: { color: C.cyl }, line: { color: C.cyl } });
        s.addText(eyebrow.toUpperCase(), { x: 0.6, y: 0.32, w: 10, h: 0.32, fontFace: 'Consolas', fontSize: 12, bold: true, color: C.bl, charSpacing: 3 });
        s.addText(titulo, { x: 0.6, y: 0.62, w: 10.8, h: 0.7, fontFace: FONTE, fontSize: 28, bold: true, color: C.tx });
        s.addShape(pptx.ShapeType.roundRect, { x: 0.62, y: 1.36, w: 0.8, h: 0.07, fill: { color: C.cy }, line: { color: C.cy }, rectRadius: 0.03 });
        if (sub) s.addText(sub, { x: 0.6, y: 1.46, w: 12, h: 0.36, fontFace: FONTE, fontSize: 13, color: C.tx2 });
      }
      function cartao(s, x, y, w, h, valor, rotulo, cor) {
        s.addShape(pptx.ShapeType.roundRect, { x: x, y: y, w: w, h: h, fill: { color: C.card }, line: { color: C.br, width: 1 }, rectRadius: 0.12 });
        s.addShape(pptx.ShapeType.rect, { x: x, y: y + 0.08, w: 0.07, h: h - 0.16, fill: { color: cor || C.bl }, line: { color: cor || C.bl } });
        s.addText(String(valor), { x: x + 0.2, y: y + 0.08, w: w - 0.3, h: h * 0.55, fontFace: FONTE, fontSize: h > 1 ? 26 : 20, bold: true, color: C.tx, valign: 'bottom' });
        s.addText(rotulo, { x: x + 0.2, y: y + h * 0.6, w: w - 0.3, h: h * 0.36, fontFace: FONTE, fontSize: 11, color: C.tx3, valign: 'top' });
      }
      function linhaCartoes(s, y, itens, h) {
        var gap = 0.18, w = (W - 1.2 - gap * (itens.length - 1)) / itens.length;
        itens.forEach(function (it, i) { cartao(s, 0.6 + i * (w + gap), y, w, h || 1.0, it[0], it[1], it[2]); });
      }
      function tabela(s, linhas, y, colW, opts2) {
        var cab = linhas[0].map(function (c) { return { text: c, options: { bold: true, color: C.branco, fill: { color: C.nv }, fontSize: (opts2 && opts2.cabFonte) || 11 } }; });
        var corpo = linhas.slice(1).map(function (l, i) {
          return l.map(function (c) {
            var o = typeof c === 'object' && c !== null && c.text !== undefined ? c : { text: String(c) };
            o.options = Object.assign({ fontSize: 11, color: C.tx2, fill: { color: i % 2 ? C.card : C.branco } }, o.options || {});
            return o;
          });
        });
        s.addTable([cab].concat(corpo), Object.assign({ x: 0.6, y: y, w: W - 1.2, colW: colW, fontFace: FONTE, border: { type: 'solid', color: C.br, pt: 0.75 }, rowH: 0.34, valign: 'middle' }, opts2 || {}));
      }

      plano.forEach(function (pl, idx) {
        var n = idx + 1, s = pptx.addSlide();

        if (pl.t === 'capa' || pl.t === 'fim') {
          s.background = { color: C.nv };
          s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: H, fill: { type: 'solid', color: C.nv2, transparency: 40 }, line: { color: C.nv2, transparency: 100 } });
          s.addShape(pptx.ShapeType.ellipse, { x: -1.2, y: -1.4, w: 5, h: 5, fill: { color: C.cyl, transparency: 88 }, line: { color: C.cyl, transparency: 100 } });
          s.addShape(pptx.ShapeType.ellipse, { x: W - 3.6, y: -1.8, w: 5.6, h: 5.6, fill: { color: C.bl, transparency: 75 }, line: { color: C.bl, transparency: 100 } });
          var lg = logo();
          if (lg) { s.addShape(pptx.ShapeType.roundRect, { x: W / 2 - 0.65, y: 0.85, w: 1.3, h: 1.3, fill: { color: C.branco }, line: { color: C.branco }, rectRadius: 0.25 }); s.addImage({ data: lg, x: W / 2 - 0.55, y: 0.95, w: 1.1, h: 1.1 }); }
          if (pl.t === 'capa') {
            s.addText('ZELO · CONSULTA EXTERNA', { x: 0, y: 2.35, w: W, h: 0.4, align: 'center', fontFace: 'Consolas', fontSize: 14, bold: true, color: '9FB3D9', charSpacing: 6 });
            s.addText('Produtividade por Médico', { x: 0.5, y: 2.8, w: W - 1, h: 1.1, align: 'center', fontFace: FONTE, fontSize: 50, bold: true, color: C.branco });
            s.addText(periodoTxt, { x: 0.5, y: 3.95, w: W - 1, h: 0.5, align: 'center', fontFace: FONTE, fontSize: 18, color: C.claro });
            s.addText('Consultas, média, moda e percentagens por médico · atendimentos por género e faixa etária · diagnósticos classificados', { x: 1.5, y: 4.55, w: W - 3, h: 0.7, align: 'center', fontFace: FONTE, fontSize: 14, color: '9FB3D9' });
            s.addText(HOSPITAL + ' · ' + SERVICO, { x: W / 2 - 4.2, y: 5.55, w: 8.4, h: 0.5, align: 'center', valign: 'middle', fontFace: FONTE, fontSize: 13, bold: true, color: 'E2E8F0',
              shape: pptx.ShapeType.roundRect, rectRadius: 0.25, fill: { color: C.branco, transparency: 92 }, line: { color: C.branco, transparency: 70, width: 1 } });
          } else {
            s.addText('Obrigado', { x: 0.5, y: 2.45, w: W - 1, h: 0.9, align: 'center', fontFace: FONTE, fontSize: 44, bold: true, color: C.branco });
            s.addText(SERVICO, { x: 0.5, y: 3.45, w: W - 1, h: 0.7, align: 'center', fontFace: FONTE, fontSize: 26, bold: true, color: C.cyl });
            s.addText(HOSPITAL, { x: 0.5, y: 4.15, w: W - 1, h: 0.5, align: 'center', fontFace: FONTE, fontSize: 18, color: C.claro });
            s.addText('Relatório gerado pelo ZELO em ' + new Date().toLocaleString('pt-PT') + (opts.autor ? ' · ' + opts.autor : ''), { x: 0.5, y: 5.2, w: W - 1, h: 0.4, align: 'center', fontFace: FONTE, fontSize: 12, color: '8CA0C6' });
            voltarIndice(s, true);
          }
          rodape(s, n, true);
          return;
        }

        if (pl.t === 'indice') {
          cabecalho(s, 'Índice', 'Especialidades', 'Clique numa especialidade para abrir o seu relatório. Em cada diapositivo, «← Índice» volta aqui.');
          var itens = [{ nome: 'Resumo geral', sub: 'Todas as especialidades', slide: 3, cor: C.nv }].concat(grupos.map(function (g, i) {
            return { nome: g.especialidade, sub: g.medicos.length + ' médico(s) · ' + g.realizadas + ' consultas', slide: g._slide, cor: GRAF[i % GRAF.length] };
          }));
          var cols = itens.length > 8 ? 3 : 2, linhasN = Math.ceil(itens.length / cols);
          var cw = (W - 1.2 - 0.25 * (cols - 1)) / cols, ch = Math.min(0.95, (H - 2.5 - 0.15 * (linhasN - 1)) / linhasN);
          itens.forEach(function (it, i) {
            var c = i % cols, l = Math.floor(i / cols), x = 0.6 + c * (cw + 0.25), y = 2.05 + l * (ch + 0.15);
            s.addShape(pptx.ShapeType.roundRect, { x: x, y: y, w: cw, h: ch, fill: { color: C.card }, line: { color: C.br, width: 1 }, rectRadius: 0.12 });
            s.addShape(pptx.ShapeType.rect, { x: x, y: y + 0.08, w: 0.08, h: ch - 0.16, fill: { color: it.cor }, line: { color: it.cor } });
            s.addText([{ text: it.nome, options: { fontSize: ch > 0.7 ? 17 : 14, bold: true, color: C.tx, breakLine: true } }, { text: it.sub + '   →', options: { fontSize: 11, color: C.tx3 } }],
              { x: x + 0.25, y: y, w: cw - 0.35, h: ch, fontFace: FONTE, valign: 'middle', hyperlink: { slide: it.slide, tooltip: 'Abrir ' + it.nome } });
          });
          rodape(s, n);
          return;
        }

        if (pl.t === 'resumo') {
          var totMed = grupos.reduce(function (a, g) { return a + g.medicos.length; }, 0);
          var totRe = grupos.reduce(function (a, g) { return a + g.realizadas; }, 0);
          var totDo = grupos.reduce(function (a, g) { return a + g.totalDoentes; }, 0);
          cabecalho(s, 'Resumo geral', 'Visão de conjunto', periodoTxt);
          linhaCartoes(s, 1.95, [[grupos.length, 'Especialidades', C.bl], [totMed, 'Médicos (por especialidade)', C.pu], [totRe, 'Consultas realizadas', C.gr], [totDo, 'Doentes atendidos', C.cy], [n1(totMed ? totRe / totMed : 0), 'Média de consultas por médico', C.am]]);
          var lab = grupos.map(function (g) { return curto(g.especialidade, 22); }), val = grupos.map(function (g) { return g.realizadas; });
          s.addText('Consultas realizadas por especialidade', { x: 0.6, y: 3.1, w: 7.2, h: 0.35, fontFace: FONTE, fontSize: 14, bold: true, color: C.tx });
          s.addChart(pptx.ChartType.bar, [{ name: 'Consultas realizadas', labels: lab, values: val }], { x: 0.5, y: 3.4, w: 7.4, h: 3.5, barDir: 'bar', chartColors: [C.bl],
            catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, showValue: true, dataLabelFontSize: 10, dataLabelColor: C.tx2, catAxisOrientation: 'maxMin', valGridLine: { color: C.br, size: 0.5 } });
          s.addText('Parte de cada especialidade', { x: 8.2, y: 3.1, w: 4.6, h: 0.35, fontFace: FONTE, fontSize: 14, bold: true, color: C.tx });
          s.addChart(pptx.ChartType.doughnut, [{ name: '%', labels: lab, values: val }], { x: 8.1, y: 3.4, w: 4.7, h: 3.5, holeSize: 55, chartColors: GRAF,
            showPercent: true, showLegend: true, legendPos: 'b', legendFontSize: 10, dataLabelColor: C.branco, dataLabelFontSize: 10 });
          rodape(s, n);
          return;
        }

        var g = pl.g;
        if (pl.t === 'esp') {
          var ini = pl.parte * POR_TABELA, meds = g.medicos.slice(ini, ini + POR_TABELA);
          cabecalho(s, 'Produtividade por médicos', g.especialidade + (pl.partes > 1 ? ' (' + (pl.parte + 1) + '/' + pl.partes + ')' : ''), 'Médicos por ordem alfabética · ' + periodoTxt);
          voltarIndice(s);
          if (pl.parte === 0) {
            linhaCartoes(s, 1.95, [[g.medicos.length, 'Médico(s)', C.bl], [g.realizadas, 'Consultas realizadas', C.gr], [g.totalDoentes, 'Doentes atendidos', C.cy],
              [n1(g.mediaPorMedico), 'Média por médico', C.pu], [moda(g.modaPorMedico), 'Moda (consultas por médico)', C.am], [pct(g.pctTotal), 'Do total de consultas', C.tx3]], 0.95);
          }
          var yT = pl.parte === 0 ? 3.1 : 2.0;
          tabela(s, [['Nº', 'Médico', 'Dias', 'Realiz.', '% Esp.', 'Média', 'Moda', 'Doent.', 'DCNT']].concat(meds.map(function (m, i) {
            return [String(ini + i + 1), { text: m.nome, options: { bold: true, color: C.tx, hyperlink: { slide: plano.indexOf(plano.filter(function (p) { return p.t === 'med' && p.m === m; })[0]) + 1, tooltip: 'Abrir ' + m.nome } } },
              String(m.dias), String(m.realizadas), pct(m.pctEspecialidade), n1(m.mediaDia), moda(m.modaDia), String(m.totalDoentes), pct(m.pctDcnt)];
          })), yT, null, { w: 7.7, colW: [0.42, 2.2, 0.6, 0.78, 0.8, 0.72, 0.72, 0.7, 0.76], cabFonte: 10 });
          s.addText('Consultas realizadas por médico', { x: 8.5, y: yT - 0.05, w: 4.8, h: 0.32, fontFace: FONTE, fontSize: 13, bold: true, color: C.tx });
          s.addChart(pptx.ChartType.bar, [{ name: 'Realizadas', labels: meds.map(function (m) { return curto(m.nome, 20); }), values: meds.map(function (m) { return m.realizadas; }) }],
            { x: 8.45, y: yT + 0.25, w: 4.45, h: H - yT - 0.95, barDir: 'bar', chartColors: [C.cy], catAxisOrientation: 'maxMin', catAxisLabelFontSize: 10, valAxisLabelFontSize: 9,
              showValue: true, dataLabelFontSize: 10, valGridLine: { color: C.br, size: 0.5 } });
          s.addText('Média = consultas por dia de trabalho · Moda = nº de consultas por dia que mais se repetiu · Clique no nome de um médico para ver o seu diapositivo.', { x: 0.6, y: H - 0.85, w: 7.7, h: 0.28, fontFace: FONTE, fontSize: 10, italic: true, color: C.tx3 });
          rodape(s, n);
          return;
        }

        if (pl.t === 'espdiag') {
          cabecalho(s, 'Classificação dos diagnósticos', g.especialidade, pl.total + ' diagnósticos registados · ' + periodoTxt);
          voltarIndice(s);
          var cl = g.classificacao;
          s.addText('Por grupo', { x: 0.6, y: 1.95, w: 4.6, h: 0.32, fontFace: FONTE, fontSize: 13, bold: true, color: C.tx });
          s.addChart(pptx.ChartType.doughnut, [{ name: 'Grupos', labels: cl.map(function (x) { return x.nome; }), values: cl.map(function (x) { return x.total; }) }],
            { x: 0.45, y: 2.25, w: 4.8, h: 4.4, holeSize: 52, chartColors: cl.map(function (x) { return COR_GRUPO[x.grupo] || C.tx3; }), showPercent: true, showLegend: true, legendPos: 'b', legendFontSize: 10, dataLabelColor: C.branco, dataLabelFontSize: 11 });
          var cats = []; cl.forEach(function (x) { x.categorias.forEach(function (c) { cats.push({ nome: c.nome, total: c.total, pct: c.pct, cor: COR_GRUPO[x.grupo] }); }); });
          cats.sort(function (a, b) { return b.total - a.total; });
          var linhas = [['Categoria', 'Nº', '%']].concat(cats.slice(0, 11).map(function (c) {
            return [{ text: c.nome, options: { bold: true, color: c.cor } }, String(c.total), pct(c.pct)];
          }));
          s.addText('Por categoria (da mais frequente à menos frequente)', { x: 5.6, y: 1.95, w: 7.2, h: 0.32, fontFace: FONTE, fontSize: 13, bold: true, color: C.tx });
          tabela(s, linhas, 2.3, null, { x: 5.6, w: 7.15, colW: [4.95, 1.0, 1.2] });
          rodape(s, n);
          return;
        }

        if (pl.t === 'med') {
          var m = pl.m;
          cabecalho(s, g.especialidade + ' · médico ' + (pl.mi + 1) + ' de ' + g.medicos.length, (pl.mi + 1) + '- ' + m.nome, m.dias + ' dia(s) de consulta · ' + m.agendadas + ' agendadas · ' + m.ausentes + ' ausentes · cumprimento ' + pct(m.pct));
          voltarIndice(s);
          s.addText('← ' + g.especialidade, { x: W - 4.1, y: 0.3, w: 2.25, h: 0.36, fontFace: FONTE, fontSize: 11, bold: true, align: 'center', valign: 'middle', color: C.bl,
            fill: { color: 'EFF6FF' }, line: { color: 'BFDBFE', width: 1 }, shape: pptx.ShapeType.roundRect, rectRadius: 0.08, hyperlink: { slide: g._slide, tooltip: 'Voltar à especialidade' } });
          linhaCartoes(s, 1.95, [[m.realizadas, 'Consultas realizadas', C.gr], [pct(m.pctEspecialidade), 'Da especialidade', C.bl], [n1(m.mediaDia), 'Média de consultas por dia', C.pu],
            [moda(m.modaDia), 'Moda de consultas por dia', C.am], [m.totalDoentes, 'Doentes · ' + pct(m.pctMasculino) + ' M / ' + pct(m.pctFeminino) + ' F', C.cy]], 0.95);
          var fx = m.faixas.filter(function (x) { return x.total > 0; }); if (!fx.length) fx = m.faixas;
          s.addText('Atendimentos por género e faixa etária', { x: 0.6, y: 3.05, w: 6, h: 0.32, fontFace: FONTE, fontSize: 13, bold: true, color: C.tx });
          s.addChart(pptx.ChartType.bar, [
            { name: 'Masculino', labels: fx.map(function (x) { return x.faixa; }), values: fx.map(function (x) { return x.masculino; }) },
            { name: 'Feminino', labels: fx.map(function (x) { return x.faixa; }), values: fx.map(function (x) { return x.feminino; }) }
          ], { x: 0.5, y: 3.35, w: 6.1, h: 3.4, barDir: 'col', barGrouping: 'clustered', chartColors: [C.bl, 'DB2777'], showLegend: true, legendPos: 'b', legendFontSize: 10,
            catAxisLabelFontSize: 10, valAxisLabelFontSize: 9, showValue: true, dataLabelFontSize: 9, valGridLine: { color: C.br, size: 0.5 } });
          s.addText('Diagnósticos classificados', { x: 6.9, y: 3.05, w: 6, h: 0.32, fontFace: FONTE, fontSize: 13, bold: true, color: C.tx });
          var lin = [['Grupo / diagnóstico', 'Nº', '%']], cnt = 0, MAXL = 9;
          (m.classificacao || []).forEach(function (gr) {
            if (cnt >= MAXL) return;
            lin.push([{ text: gr.nome, options: { bold: true, color: COR_GRUPO[gr.grupo] || C.tx } }, { text: String(gr.total), options: { bold: true } }, { text: pct(gr.pct), options: { bold: true } }]); cnt++;
            var ds = []; gr.categorias.forEach(function (c) { ds = ds.concat(c.diagnosticos); });
            ds.sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3).forEach(function (d) {
              if (cnt >= MAXL) return;
              lin.push(['   ' + curto(d[0], 38), String(d[1]), pct(m.totalDiagnosticos ? d[1] / m.totalDiagnosticos * 100 : 0)]); cnt++;
            });
          });
          if (lin.length === 1) lin.push(['Sem diagnósticos registados', '—', '—']);
          tabela(s, lin, 3.4, null, { x: 6.9, w: 5.95, colW: [4.1, 0.85, 1.0], rowH: 0.3, fontSize: 10 });
          if (m.partilhados) s.addText(m.partilhados + ' consultório(s) partilhado(s) com outro médico (os doentes contam para cada um).', { x: 0.6, y: H - 0.82, w: 8, h: 0.26, fontFace: FONTE, fontSize: 9.5, italic: true, color: C.tx3 });
          rodape(s, n);
        }
      });

      var nome = 'Produtividade_Medicos_' + r.periodo.tipo + '_' + r.periodo.inicio + '_a_' + r.periodo.fim + (r.especialidadeFiltro ? '_' + r.especialidadeFiltro.replace(/\s+/g, '_') : '') + '.pptx';
      return pptx.writeFile({ fileName: nome }).then(function () { return nome; });
    });
  }

  window.ZeloPptxProdutividade = { gerar: gerar };
})();
