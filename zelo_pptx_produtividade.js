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

      // ── Plano dos diapositivos: capa, índice, resumo e UM DIAPOSITIVO POR MÉDICO ──
      var POR_INDICE = 6; // especialidades por página de índice
      var nIndice = Math.max(1, Math.ceil(grupos.length / POR_INDICE));
      var plano = [{ t: 'capa' }];
      for (var ii = 0; ii < nIndice; ii++) plano.push({ t: 'indice', parte: ii, partes: nIndice });
      plano.push({ t: 'resumo' });
      grupos.forEach(function (g, gi) {
        g._slide = plano.length + 1;
        g.medicos.forEach(function (m, mi) { m._slide = plano.length + 1; plano.push({ t: 'med', g: g, gi: gi, m: m, mi: mi }); });
      });
      plano.push({ t: 'fim' });
      var TOTAL = plano.length, SLIDE_RESUMO = nIndice + 2;
      function dif(m) { if (m.partilhado) return '—'; var d = Math.round((m.difMedia || 0) * 10) / 10; return (d > 0 ? '+' : d < 0 ? '−' : '') + n1(Math.abs(d)); }
      function posicao(m) { if (m.partilhado) return 'consultório partilhado'; return m.difMedia > 0.05 ? 'acima da média' : m.difMedia < -0.05 ? 'abaixo da média' : 'na média'; }
      var GRUPO_CURTO = { dcnt: 'DCNT', cronico: 'Crónica', agudo: 'Aguda', outro: 'Outro' };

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
          cabecalho(s, 'Índice' + (pl.partes > 1 ? ' ' + (pl.parte + 1) + '/' + pl.partes : ''), 'Médicos por especialidade', 'Clique no nome de um médico para abrir o seu diapositivo. Em cada diapositivo, «← Índice» volta aqui.');
          var gs = grupos.slice(pl.parte * POR_INDICE, (pl.parte + 1) * POR_INDICE);
          var y0 = 2.0, hDisp = H - 0.75 - y0, hLin = Math.min(0.95, hDisp / Math.max(gs.length, 1) - 0.1);
          gs.forEach(function (g, k) {
            var gi = grupos.indexOf(g), cor = GRAF[gi % GRAF.length], y = y0 + k * (hLin + 0.1);
            s.addShape(pptx.ShapeType.roundRect, { x: 0.6, y: y, w: W - 1.2, h: hLin, fill: { color: C.card }, line: { color: C.br, width: 1 }, rectRadius: 0.1 });
            s.addShape(pptx.ShapeType.rect, { x: 0.6, y: y + 0.07, w: 0.08, h: hLin - 0.14, fill: { color: cor }, line: { color: cor } });
            s.addText([{ text: g.especialidade, options: { bold: true, fontSize: 15, color: C.tx, breakLine: true } },
              { text: (g.numMedicos || g.medicos.length) + ' médico(s) · ' + g.realizadas + ' atend. · média ' + n1(g.mediaPorMedico), options: { fontSize: 10.5, color: C.tx3 } }],
              { x: 0.85, y: y, w: 4.2, h: hLin, fontFace: FONTE, valign: 'middle', hyperlink: { slide: g._slide, tooltip: 'Abrir o primeiro médico de ' + g.especialidade } });
            var runs = [];
            g.medicos.forEach(function (m, mi) {
              if (mi) runs.push({ text: '   ·   ', options: { color: 'A0AEC0', fontSize: 12 } });
              runs.push({ text: (mi + 1) + '- ' + m.nome, options: { color: C.bl, bold: true, fontSize: 12, hyperlink: { slide: m._slide, tooltip: 'Abrir ' + m.nome } } });
            });
            s.addText(runs, { x: 5.2, y: y + 0.04, w: W - 5.9, h: hLin - 0.08, fontFace: FONTE, valign: 'middle', fit: 'shrink' });
          });
          rodape(s, n);
          return;
        }

        if (pl.t === 'resumo') {
          var totMed = grupos.reduce(function (a, g) { return a + (g.numMedicos || g.medicos.length); }, 0);
          var totRe = grupos.reduce(function (a, g) { return a + g.realizadas; }, 0);
          var totDo = grupos.reduce(function (a, g) { return a + g.totalDoentes; }, 0);
          cabecalho(s, 'Resumo geral', 'Visão de conjunto', periodoTxt);
          voltarIndice(s);
          linhaCartoes(s, 1.95, [[grupos.length, 'Especialidades', C.bl], [totMed, 'Médicos', C.pu], [totRe, 'Total de atendimentos', C.gr], [n1(totMed ? totRe / totMed : 0), 'Média de atendimento por médico', C.am], [totDo, 'Doentes atendidos', C.cy]]);
          var lab = grupos.map(function (g) { return curto(g.especialidade, 22); });
          s.addText('Total de atendimentos por especialidade', { x: 0.6, y: 3.1, w: 6, h: 0.35, fontFace: FONTE, fontSize: 14, bold: true, color: C.tx });
          s.addChart(pptx.ChartType.bar, [{ name: 'Atendimentos', labels: lab, values: grupos.map(function (g) { return g.realizadas; }) }], { x: 0.5, y: 3.4, w: 6.1, h: 3.45, barDir: 'bar', chartColors: [C.bl],
            catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, showValue: true, dataLabelFontSize: 10, dataLabelColor: C.tx2, catAxisOrientation: 'maxMin', valGridLine: { color: C.br, size: 0.5 } });
          s.addText('Média de atendimento por médico', { x: 6.9, y: 3.1, w: 6, h: 0.35, fontFace: FONTE, fontSize: 14, bold: true, color: C.tx });
          s.addChart(pptx.ChartType.bar, [{ name: 'Média por médico', labels: lab, values: grupos.map(function (g) { return Math.round(g.mediaPorMedico * 10) / 10; }) }], { x: 6.8, y: 3.4, w: 6.1, h: 3.45, barDir: 'bar', chartColors: [C.pu],
            catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, showValue: true, dataLabelFontSize: 10, dataLabelColor: C.tx2, catAxisOrientation: 'maxMin', valGridLine: { color: C.br, size: 0.5 } });
          rodape(s, n);
          return;
        }

        if (pl.t === 'med') {
          var g = pl.g, m = pl.m;
          cabecalho(s, g.especialidade + ' · médico ' + (pl.mi + 1) + ' de ' + g.medicos.length, (pl.mi + 1) + '- ' + m.nome,
            m.dias + ' dia(s) de consulta · ' + m.agendadas + ' agendadas · ' + m.ausentes + ' ausentes · cumprimento ' + pct(m.pct) + (m.partilhados ? ' · ' + m.partilhados + ' consultório(s) partilhado(s)' : ''));
          voltarIndice(s);
          var prev = pl.mi > 0 ? g.medicos[pl.mi - 1] : null, next = pl.mi < g.medicos.length - 1 ? g.medicos[pl.mi + 1] : null;
          [[prev, '‹ Anterior', W - 4.25], [next, 'Seguinte ›', W - 3.0]].forEach(function (b) {
            if (!b[0]) return;
            s.addText(b[1], { x: b[2], y: 0.3, w: 1.15, h: 0.36, fontFace: FONTE, fontSize: 11, bold: true, align: 'center', valign: 'middle', color: C.tx2,
              fill: { color: 'F1F5F9' }, line: { color: C.br, width: 1 }, shape: pptx.ShapeType.roundRect, rectRadius: 0.08, hyperlink: { slide: b[0]._slide, tooltip: b[0].nome } });
          });
          var corDif = m.difMedia > 0.05 ? C.gr : m.difMedia < -0.05 ? C.rd : C.tx3;
          linhaCartoes(s, 1.95, [[m.realizadas, 'Total de atendimentos', C.gr], [pct(m.pctEspecialidade), 'Da especialidade', C.bl], [n1(m.mediaPorMedicoEsp), 'Média de atendimento por médico', C.pu],
            [dif(m), 'Diferença p/ a média (' + posicao(m) + ')', corDif], [m.faixaPredominante, 'Faixa etária predominante (' + pct(m.pctFaixaPredominante) + ')', C.am]], 0.95);
          // Esquerda: género × faixa etária
          var fx = m.faixas.filter(function (x) { return x.total > 0; }); if (!fx.length) fx = m.faixas;
          s.addText('Atendimentos por género e faixa etária', { x: 0.6, y: 3.05, w: 6, h: 0.32, fontFace: FONTE, fontSize: 13, bold: true, color: C.tx });
          s.addChart(pptx.ChartType.bar, [
            { name: 'Masculino (' + m.totalM + ')', labels: fx.map(function (x) { return x.faixa; }), values: fx.map(function (x) { return x.masculino; }) },
            { name: 'Feminino (' + m.totalF + ')', labels: fx.map(function (x) { return x.faixa; }), values: fx.map(function (x) { return x.feminino; }) }
          ], { x: 0.5, y: 3.35, w: 6.0, h: 3.45, barDir: 'col', barGrouping: 'clustered', chartColors: [C.bl, 'DB2777'], showLegend: true, legendPos: 'b', legendFontSize: 10,
            catAxisLabelFontSize: 10, valAxisLabelFontSize: 9, showValue: true, dataLabelFontSize: 9, valGridLine: { color: C.br, size: 0.5 } });
          // Direita: principais diagnósticos com a faixa predominante
          s.addText('Principais diagnósticos e faixa etária predominante', { x: 6.8, y: 3.05, w: 6.1, h: 0.32, fontFace: FONTE, fontSize: 13, bold: true, color: C.tx });
          var estimado = false;
          var lin = [['Nº', 'Diagnóstico', 'Casos', 'Faixa predominante']].concat((m.principais || []).map(function (p, k) {
            if (!p.exato) estimado = true;
            return [String(k + 1), { text: [{ text: curto(p.diagnostico, 30), options: { bold: true, color: C.tx, breakLine: true } }, { text: GRUPO_CURTO[p.grupo] + ' · ' + pct(m.totalDiagnosticos ? p.n / m.totalDiagnosticos * 100 : 0), options: { fontSize: 9, color: COR_GRUPO[p.grupo] || C.tx3 } }] },
              String(p.n), p.faixa === '—' ? '—' : p.faixa + (p.exato ? '' : ' *')];
          }));
          if (lin.length === 1) lin.push(['—', 'Sem diagnósticos registados', '—', '—']);
          tabela(s, lin, 3.4, null, { x: 6.8, w: 6.1, colW: [0.45, 3.35, 0.8, 1.5], rowH: 0.48, cabFonte: 10.5 });
          // Comparação com a média por médico da especialidade
          var yC = 3.4 + 0.34 + 0.48 * Math.max(1, (m.principais || []).length) + 0.12;
          if (yC < 6.2) {
            s.addChart(pptx.ChartType.bar, [{ name: 'Atendimentos', labels: [curto(m.nome, 18), 'Média por médico'], values: [m.realizadas, Math.round(m.mediaPorMedicoEsp * 10) / 10] }],
              { x: 6.7, y: yC, w: 6.2, h: Math.min(1.25, 6.85 - yC), barDir: 'bar', chartColors: [C.gr, C.pu], catAxisLabelFontSize: 9.5, valAxisHidden: true, valGridLine: { style: 'none' },
                showValue: true, dataLabelFontSize: 9.5, catAxisOrientation: 'maxMin' });
          }
          if (estimado) s.addText('* Faixa estimada: o registo guarda as faixas etárias e os diagnósticos de cada consultório em separado.', { x: 6.8, y: H - 0.82, w: 6.1, h: 0.26, fontFace: FONTE, fontSize: 9, italic: true, color: C.tx3 });
          rodape(s, n);
        }
      });

      var nome = 'Produtividade_Medicos_' + r.periodo.tipo + '_' + r.periodo.inicio + '_a_' + r.periodo.fim + (r.especialidadeFiltro ? '_' + r.especialidadeFiltro.replace(/\s+/g, '_') : '') + '.pptx';
      return pptx.writeFile({ fileName: nome }).then(function () { return nome; });
    });
  }

  window.ZeloPptxProdutividade = { gerar: gerar };
})();
