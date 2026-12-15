// Banco de Urgência 24 h — PDF da ficha preenchida, igual à ficha em papel do
// Serviço de Estatística (cabeçalho em caixa, secções numeradas, tabelas a
// preto e branco com o mesmo número de linhas e rodapé «Página x de y»).
// Uso: await window.urgGerarPDF(servico, registo) → descarrega o PDF.
(function () {
  // ── Como cada ficha em papel agrupa as secções do formulário ──
  // p: título da secção numerada (por omissão: o título da secção, em maiúsculas)
  // sub: subtítulo dentro da secção anterior · lado: fica ao lado da secção seguinte
  // linhas: n.º de linhas da tabela no papel · forma: 'horiz' (caixa com valores lado a lado)
  // cols: cabeçalhos [rótulo, valor] das tabelas de contadores · total: rótulo da linha de total
  // cab: vai para a linha do cabeçalho (Data …) em vez de ser secção
  const CIR = {
    equipa: { p: 'Equipe médica em serviço' }, triagem: { forma: 'triagem' },
    diagnosticos: { sub: 'Principais diagnósticos', linhas: 10, partir: 2 },
    internados: { p: 'Pacientes a internar', linhas: 10 }, ficam_bu: { sub: 'Pacientes que ficam no banco de urgência', linhas: 10 },
    transf_efetuadas: { p: 'Transferências efectuadas', linhas: 6 }, transf_recebidas: { p: 'Transferências recebidas', linhas: 6 },
    bloco: { p: 'Bloco operatório', forma: 'horiz' }, cir_maiores_desc: { sub: 'Descrição das cirurgias maiores', linhas: 6 },
    obitos_banco: { p: 'Óbitos', sub: 'Óbitos no banco de urgência', linhas: 4 }, obitos_internamento: { sub: 'Óbitos no internamento', linhas: 4 },
    verificacoes: { p: 'Verificação', linhas: 4 },
    sinistros: { p: 'Dados de sinistralidade', cols: ['Tipo de sinistro', 'Total'], total: 'Total geral' },
    actos: { p: 'Actos, procedimentos e processos clínicos', lado: true, cols: ['Acto / procedimento', 'Total'] },
    processos: { cols: ['Processo clínico', 'Total'] },
    equipa_entra: { p: 'Equipe que entra (turno seguinte)' },
  };
  const RES_TURNO = 'Resumo do turno · uso do Serviço de Estatística';
  const PAPEL = {
    ortopedia: { secoes: CIR, resumo: RES_TURNO }, cirurgia_geral: { secoes: CIR, resumo: RES_TURNO }, maxilo_facial: { secoes: CIR, resumo: RES_TURNO },
    medicina_interna: { resumo: RES_TURNO, secoes: Object.assign({}, CIR, {
      so_homem: { p: 'Pacientes que ficam em observação', sub: 'SO Homem', linhas: 10 }, so_mulher: { sub: 'SO Mulher', linhas: 10 },
      internados: { p: 'Internamento de Medicina', linhas: 10 }, transf_efetuadas: { p: 'Transferências efectuadas', linhas: 8 },
      transf_recebidas: { p: 'Transferências recebidas', linhas: 8 }, hospital_dia: { p: 'Asseguramento no Hospital de Dia', linhas: 4, total: 'Total geral' } }) },
    neurocirurgia: { resumo: RES_TURNO, secoes: Object.assign({}, CIR, {
      observados: { p: 'Pacientes observados', forma: 'horiz', totalHoriz: 'Total geral (n.º)' }, diagnosticos: { p: 'Principais diagnósticos', linhas: 10, partir: 2 },
      internados: { p: 'Internamento no serviço', linhas: 10 }, transf_recebidas: { p: 'Transferências recebidas', linhas: 6 }, transf_efetuadas: { p: 'Transferências efectuadas', linhas: 6 },
      obitos_internamento: { sub: 'Óbitos no serviço', linhas: 4 }, verificacoes: { p: 'Verificações', linhas: 4 }, equipa_entra: { p: 'Médicos que entram (turno seguinte)' } }) },
    oftalmologia: { resumo: RES_TURNO, secoes: {
      equipa: { p: 'Equipe médica em serviço' }, observados: { p: 'Pacientes observados', forma: 'horiz', totalHoriz: 'Total geral (n.º)' },
      diagnosticos: { p: 'Principais diagnósticos', linhas: 10, partir: 2 }, transf_recebidas: { p: 'Transferências recebidas', linhas: 5 },
      transf_efetuadas: { p: 'Transferências efectuadas', linhas: 5 }, equipa_entra: { p: 'Médicos que entram (turno seguinte)' } } },
    nefrologia: { obs: true, secoes: {
      equipa: { p: 'Equipe médica' }, dialise: { p: 'Tratamentos dialíticos', forma: 'horiz', totalHoriz: 'Total geral de sessões' },
      entrados: { p: 'Internamento · doentes entrados', linhas: 16 },
      movimento: { p: 'Movimento e ocupação do serviço', forma: 'horiz', antes: [['entrados', 'Entrados (total)']] } } },
    uci: { secoes: {
      equipa: { p: 'Equipe médica', colunas: 2 }, movimento: { p: 'Movimento da unidade', cols: ['Indicador', 'N.º de doentes'] },
      transf_destino: { linhas: 4 }, avaliacoes: { p: 'Avaliações realizadas', cols: ['Local da avaliação', 'N.º de avaliações'], total: 'Total de avaliações' },
      camas: { porGrupo: ['UCI principal · camas 1 a 8', 'UCI intermédia · camas 9 a 16'] }, ocorrencias: { p: 'Ocorrências' },
      equipa_entra: { p: 'Equipe que entra (turno seguinte)', colunas: 2 } } },
    bloco_operatorio: { paisagem: true, cab: [['Equipe n.º', 'equipe_n']], secoes: {
      equipa: { p: 'Equipe médica', sub: 'Equipe em serviço', lado: true, sem: ['equipe_n'], colunas: 3 }, equipa_entra: { sub: 'Equipe que entra (turno seguinte)', colunas: 3 },
      casos: { p: 'Registo de casos operados', linhas: 20, totalLista: true } } },
    imagiologia: { secoes: {
      pessoal: { p: 'Pessoal de serviço', colunas: 2 }, exames: { p: 'Exames realizados por serviço', totalLinha: 'Total de exames' },
      outros: { p: 'Outros exames', lado: true, forma: 'horiz' }, outros_txt: {}, equipa_entra: { p: 'Equipa que entra (turno seguinte)', colunas: 3 } } },
    laboratorio: { secoes: {
      lab_hem: { p: 'Exames realizados por área', sub: 'Hematologia', totalLinha: 'Total', totalNome: 'Subtotal · hematologia' },
      lab_bio: { sub: 'Bioquímica', totalLinha: 'Total', totalNome: 'Subtotal · bioquímica' }, lab_par: { sub: 'Parasitologia', totalLinha: 'Total', totalNome: 'Subtotal · parasitologia' },
      lab_ser: { sub: 'Serologia', totalLinha: 'Total', totalNome: 'Subtotal · serologia' }, lab_imu: { sub: 'Imunologia', totalLinha: 'Total', totalNome: 'Subtotal · imunologia' },
      lab_out: { p: 'Total geral e outros exames', linhas: 4, totalGeral: ['TOTAL GERAL DE EXAMES', 'ex_bu', 'ex_int', 'ex_total'] },
      lab_pos: { p: 'Exames positivos', totalLinha: 'Total', totalNome: 'Total de positivos' }, equipa: { p: 'Técnicos em serviço', colunas: 3 } } },
    hemoterapia: { secoes: {
      doacoes: { p: 'Doações e transfusões', sub: 'Doações', lado: true }, transfusoes: { sub: 'Transfusões' },
      transf_servicos: { p: 'Transfusões por serviços', totalLinha: 'Total', primeira: 'Grupo' },
      materiais: { p: 'Materiais gastos e testes rápidos existentes', sub: 'Materiais gastos', lado: true, cols: ['Material', 'Quantidade'] },
      testes_exist: { sub: 'Testes rápidos existentes', cols: ['Teste', 'Existentes'] },
      doacoes_servicos: { p: 'Doações por serviços', totalLinha: 'Total', primeira: 'Grupo' },
      existencia: { p: 'Existência no banco de sangue e testes rápidos realizados', sub: 'Existência no banco de sangue', lado: true, cols: ['Grupo', 'Bolsas'] },
      testes_real: { sub: 'Testes rápidos realizados', primeira: 'Teste' },
      ocorrencias: { p: 'Ocorrências e técnicos de serviço', lado: true }, tecnicos: { linhas: 12 } } },
    esterilizacao: { cab: [['Movimentação', 'movimentacao']], secoes: {
      movimentacao: { cab: true }, equipa: { p: 'Equipas', sub: 'Equipa que trabalhou no turno', lado: true, colunas: 1 }, equipa_entra: { sub: 'Equipa que entra', colunas: 1 },
      maquinas: { p: 'Máquinas disponíveis na esterilização e lavandaria', cols: ['Máquina', 'Quant.'] },
      compressas: { p: 'Compressas: produção e distribuição pelos serviços', forma: 'horiz' },
      comp_servicos: { cols: ['Serviço', 'Compressas'] },
      caixas: { p: 'Material esterilizado', partir: true, primeira: 'Caixa', antesHorizX: [['cx_total', 'Total de caixas cirúrgicas'], ['cx_urg', 'Bloco operatório · urgência'], ['cx_ele', 'Bloco operatório · electiva'], ['kits_total', 'Kits de pinças especializadas'], ['uci_total', 'UCI (intermédios e intensivos)']] },
      kits: { sub: 'Caixas / kits de pinças especializadas', forma: 'horiz' }, uci: { sub: 'UCI (cuidados intermédios e intensivos)', forma: 'horiz' },
      lavandaria: { p: 'Lavandaria', forma: 'horiz' }, intercorrencias: { p: 'Intercorrências e assinatura' } } },
    consulta_externa: { paisagem: true, cab: [['Consultas agendadas no dia', '#agendadas']], secoes: {
      agendadas: { cab: true }, especialidades: { p: 'Movimento por especialidade', primeira: 'Especialidade', numerar: true, subtotal: true },
      resumo_geral: { p: 'Resumo geral do dia e médicos nos consultórios', lado: true, cols: ['Resumo geral do dia', 'Total'], antes: [['total', 'Consulta externa (total)']], total: 'TOTAL GERAL', totalCod: 'total_geral' },
      consultorios: { colunas: 2, tabela: ['Consultório', 'Médico'] },
      sabado: { p: 'Fim de semana · sábado e domingo', lado: true, linhas: 3 }, domingo: { linhas: 3 } } },
    fisioterapia: { obs: true, cab: [['Fisioterapeuta responsável', 'responsavel']], secoes: {
      responsavel: { cab: true }, internos: { p: 'Doentes atendidos · internos', cols: ['Serviço de origem', 'N.º de doentes'], total: 'Total de internos' },
      externos: { p: 'Doentes atendidos · externos', cols: ['Tipo de atendimento', 'N.º de doentes'], total: 'Total de externos' },
      profissionais: { p: 'Resumo do dia', forma: 'horiz', antes: [['total_internos', 'Total de internos'], ['total_externos', 'Total de externos'], ['total_geral', 'Total geral de doentes atendidos']] } } },
    psicologia: { obs: true, cab: [['Psicólogo responsável', 'responsavel'], ['Psicólogos em gabinete', 'gabinete']], secoes: {
      responsavel: { cab: true }, internos: { p: 'Doentes internos atendidos', cols: ['Serviço de origem', 'N.º de doentes'], total: 'Total de internos' },
      externos: { p: 'Doentes externos atendidos · por patologia', linhas: 25, partir: 2, totalLista: 'Total de externos' },
      resumo_dia: { p: 'Resumo do dia', forma: 'horiz', antes: [['total_internos', 'Total de internos'], ['total_externos', 'Total de externos'], ['total_geral', 'Total geral de doentes atendidos']] } } },
    supervisao: { rotuloData: 'Dia', secoes: {
      supervisores: { p: 'Supervisores em serviço', colunas: 2 },
      atendidos: { p: 'Pacientes atendidos', cols: ['Serviço / área', 'N.º'] }, triagem: { sub: 'Observados por triagem de Manchester', forma: 'horiz', totalHoriz: 'Total' },
      transf_recebidas: { p: 'Transferências recebidas', linhas: 16, totalTopo: ['Total de pacientes recebidos', 'transf_recebidas'] },
      existencia: { p: 'Existência de pacientes nos serviços', totalTopo: ['Total de pacientes internados', 'exi_total'], totalNome: 'TOTAL' },
      transf_efetuadas: { p: 'Transferências efectuadas', linhas: 10, totalTopo: ['Total de pacientes transferidos', 'transf_efetuadas'] },
      obitos: { p: 'Óbitos · certificados e verificações', totalNome: 'Total', partir: true, primeira: 'Serviço' },
      graves: { p: 'Pacientes graves nos serviços', linhas: 11 },
      obs_turno: { p: 'Intercorrências, altas a pedido, dificuldades e problemas', colunas: 2 },
      material: { p: 'Controlo de material dos serviços', numerar: true }, passagem: { p: 'Passagem de turno', colunas: 2 } } },
  };

  // Número e título de cada secção na ficha em papel: { secId: { n, titulo } }
  window.urgTemObservacoes = (sv) => !!(PAPEL[sv.id] || {}).obs;
  window.urgSecoesPapel = function (sv) {
    const cfg = PAPEL[sv.id] || {}, SEC = cfg.secoes || {}, out = {};
    let n = 0, atual = '';
    sv.secoes.forEach((sec) => {
      const P = SEC[sec.id] || {};
      if (P.cab) { out[sec.id] = { n: 0, titulo: 'Cabeçalho da ficha' }; return; }
      if (P.porGrupo) { n++; out[sec.id] = { n: n + '–' + (n + P.porGrupo.length - 1), titulo: P.porGrupo.join(' / ') }; n += P.porGrupo.length - 1; return; }
      const titulo = P.p || (!P.sub && (!cfg.secoes || !SEC[sec.id]) ? sec.titulo : null);
      if (titulo) { n++; atual = titulo; }
      out[sec.id] = { n, titulo: atual, sub: P.sub || null };
    });
    return out;
  };
  const T = (t) => String(t == null ? '' : t).replace(/[–—]/g, '-').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/β/g, 'Beta').replace(/[^\x00-\xFF]/g, '');
  const MAI = (t) => T(t).toUpperCase();
  const fmtData = (s) => (s ? s.split('-').reverse().join('/') : '');
  const GEN = { m: 'M', f: 'F' };
  const CURTO = { Urgente: 'Urg.', Electivo: 'Elect.', 'Transf. sala': 'Sala', 'Transf. UCI': 'UCI', Falecido: 'Falec.' };

  window.urgGerarPDF = async function (sv, reg) {
    const { jsPDF } = window.jspdf;
    const cfg = PAPEL[sv.id] || {};
    const SEC = cfg.secoes || {};
    const paisagem = !!cfg.paisagem;
    const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: paisagem ? 'landscape' : 'portrait' });
    const W = paisagem ? 297 : 210, H = paisagem ? 210 : 297, M = 12, CW = W - 2 * M, FUNDO = H - 16;
    const k = reg.contagens || {}, tx = Object.assign({}, reg.textos || {}), LS = reg.listas || {};
    // Equipe médica em lista → caixas do papel (especialista, internos, estagiários)
    const equipaPapel = (rows, sec) => {
      const pre = sec && sec.id === 'equipa_entra' ? '__e' : '__';
      const comEst = !sec || !sec.lista || sec.lista.colunas[0][3].some((o) => o[0] === 'est');
      const por = { esp: [], int: [], est: [] };
      (rows || []).forEach((r) => { if (por[r.funcao]) por[r.funcao].push(r.nome || ''); });
      const textos = [];
      const nEsp = Math.max(1, por.esp.length), nInt = Math.max(3, por.int.length), nEst = comEst ? Math.max(3, por.est.length) : por.est.length;
      for (let i = 0; i < nEsp; i++) { const c = pre + 'esp' + i; tx[c] = por.esp[i] || ''; textos.push([c, nEsp > 1 ? 'Médico especialista ' + (i + 1) : 'Médico especialista']); }
      for (let i = 0; i < nInt; i++) { const c = pre + 'int' + i; tx[c] = por.int[i] || ''; textos.push([c, 'Médico interno ' + (i + 1)]); }
      for (let i = 0; i < nEst; i++) { const c = pre + 'est' + i; tx[c] = por.est[i] || ''; textos.push([c, 'Médico estagiário ' + (i + 1)]); }
      return { id: sec ? sec.id : 'equipa', titulo: sec ? sec.titulo : 'Equipe médica em serviço', textos };
    };
    const v = (c) => (k[c] === undefined ? '' : k[c]);
    const vn = (c) => Number(k[c]) || 0;
    let y = 0, n = 0;
    d.setLineJoin('round');
    const novaPag = () => { d.addPage(); y = 14; };
    const espaco = (h) => { if (y + h > FUNDO) novaPag(); };

    // ── Cabeçalho (caixa arredondada, como no papel) ──
    d.setDrawColor(0); d.setLineWidth(0.3); d.roundedRect(M, 9, CW, 15, 2.2, 2.2, 'S');
    d.setTextColor(0); d.setFont('helvetica', 'bold');
    d.setFontSize(4.8); d.text('REPÚBLICA DE ANGOLA · MINISTÉRIO DA SAÚDE', M + 4, 13.2);
    d.setFontSize(9.2); d.text('HOSPITAL DO PRENDA', M + 4, 17.6);
    d.setFontSize(4.8); d.text('Serviço de Estatística', M + 4, 21.2);
    d.setLineWidth(0.25); d.line(M + 50, 11.5, M + 50, 21.5);
    const cx = M + 50 + (CW - 50) / 2;
    d.setFontSize(11.5); d.text(T(sv.ficha || sv.nome), cx, 15.6, { align: 'center' });
    d.setFontSize(6.6); d.text(T(sv.fichaSub || `${sv.nome}${sv.diario ? '' : ' · 24 horas'} · Ficha de recolha de dados`), cx, 20.4, { align: 'center' });

    // ── Linha de dados (Data, Turno e campos do cabeçalho) ──
    y = 33;
    const campoLinha = (x, rot, val, larg) => {
      d.setFont('helvetica', 'bold'); d.setFontSize(9); d.text(T(rot) + ':', x, y);
      const xv = x + d.getTextWidth(T(rot) + ':') + 2;
      d.setLineWidth(0.2); d.line(xv, y + 1, xv + larg, y + 1);
      d.setFont('helvetica', 'normal'); d.setFontSize(9); d.text(T(val), xv + 1, y - 0.3, { maxWidth: larg - 1 });
      return xv + larg + 8;
    };
    let x = M + 2;
    x = campoLinha(x, cfg.rotuloData || 'Data', fmtData(reg.data), 40);
    if (!sv.diario) { d.setFont('helvetica', 'bold'); d.text('Turno:  24 horas', x, y); x += 38; }
    const cabs = cfg.cab || [];
    cabs.forEach(([rot, cod], i) => {
      const val = cod[0] === '#' ? v(cod.slice(1)) : (tx[cod] || '');
      if (x + d.getTextWidth(rot) + 50 > W - M) { y += 7; x = M + 2; }
      x = campoLinha(x, rot, val, i === cabs.length - 1 ? Math.max(40, W - M - x - d.getTextWidth(T(rot) + ':') - 4) : 50);
    });
    y += 6;
    d.setFont('helvetica', 'normal'); d.setFontSize(7.5); d.setTextColor(60);
    const cat = reg.categoria && (window.URG_CATEGORIAS.find((c) => c[0] === reg.categoria) || [])[1];
    if (reg.preenchidoPor && reg.preenchidoPor !== 'Não indicado') d.text(T(`Preenchido por: ${reg.preenchidoPor}${cat ? ' (' + cat + ')' : ''}`), M + 2, y);
    d.setTextColor(0); y += 5;

    // ── Peças de desenho ──
    const titulo = (t) => {
      espaco(34);
      n++; y += 2;
      d.setLineWidth(0.3); d.circle(M + 3.2, y, 2.6, 'S');
      d.setFont('helvetica', 'bold'); d.setFontSize(6.5); d.text(String(n), M + 3.2, y + 0.9, { align: 'center' });
      d.setFontSize(10.5); d.text(MAI(t), M + 8.5, y + 1.4);
      d.setLineWidth(0.25); d.line(M + 8.5, y + 3.2, W - M, y + 3.2);
      y += 7.5;
    };
    const subtitulo = (t, x0, larg) => {
      espaco(22);
      d.setFont('helvetica', 'bold'); d.setFontSize(9); d.text(T(t), (x0 || M) + 1, y + 2.5, { maxWidth: larg || CW });
      y += 5;
    };
    const estilo = { font: 'helvetica', fontSize: 8.5, textColor: 0, lineColor: [0, 0, 0], lineWidth: 0.18, cellPadding: 1.3, valign: 'middle', minCellHeight: 5.6 };
    const cabEst = { fillColor: [232, 232, 232], textColor: 0, fontStyle: 'bold', halign: 'center', fontSize: 8 };
    // tabela com contorno arredondado; devolve a altura final
    const tabela = (o, x0, larg) => {
      const y0 = y;
      d.autoTable(Object.assign({ startY: y0, margin: { left: x0 || M, right: W - (x0 || M) - (larg || CW), bottom: 18, top: 14 }, theme: 'grid', styles: estilo, headStyles: cabEst,
        tableWidth: larg || CW, rowPageBreak: 'avoid' }, o));
      const fy = d.lastAutoTable.finalY;
      if (d.lastAutoTable.startPageNumber === d.getNumberOfPages() || d.lastAutoTable.pageCount === 1) {
        d.setLineWidth(0.35); d.roundedRect(x0 || M, y0, larg || CW, fy - y0, 1.6, 1.6, 'S');
      }
      return fy;
    };
    // lado a lado: corre as duas funções na mesma altura
    const ladoALado = (f1, f2) => {
      const y0 = y, pag0 = d.getNumberOfPages(), meio = (CW - 6) / 2;
      espaco(30);
      const ys = y;
      const y1 = f1(M, meio); const p1 = d.getNumberOfPages();
      d.setPage(pag0 === p1 ? p1 : pag0); y = ys;
      if (p1 !== pag0) { d.setPage(p1); y = 14; }
      const y2 = f2(M + meio + 6, meio);
      y = Math.max(y1, y2, y0);
    };

    // caixa de textos (equipa, supervisores): células com rótulo pequeno em cima
    const caixaTextos = (sec, P, x0, larg) => {
      x0 = x0 || M; larg = larg || CW;
      const itens = sec.textos.filter(([c]) => !(P.sem || []).includes(c));
      const longos = itens.filter((t) => t[2]), curtos = itens.filter((t) => !t[2]);
      let col = P.colunas || (curtos.length === 7 || curtos.length === 4 && /especialista/.test(curtos[0][0]) && curtos.length % 3 === 1 ? 3 : curtos.length >= 8 ? 3 : 2);
      if (col > curtos.length) col = Math.max(1, curtos.length);
      const linhas = []; let i = 0;
      if (curtos.length % col === 1 && col > 1 && /especialista|chefe|clinico|^__esp/.test(curtos[0][0])) { linhas.push([curtos[0]]); i = 1; }
      for (; i < curtos.length; i += col) linhas.push(curtos.slice(i, i + col));
      if (P.tabela && curtos.length) {
        const pares = []; const metade = Math.ceil(curtos.length / 2);
        for (let j = 0; j < metade; j++) { const a = curtos[j], b = curtos[j + metade]; pares.push([T(a[1].replace(/\D+/g, '') || a[1]), T(tx[a[0]] || ''), b ? T(b[1].replace(/\D+/g, '') || b[1]) : '', b ? T(tx[b[0]] || '') : '']); }
        y = tabela({ head: [[P.tabela[0], P.tabela[1], P.tabela[0], P.tabela[1]]], body: pares, columnStyles: { 0: { halign: 'center', cellWidth: 22 }, 2: { halign: 'center', cellWidth: 22 } } }, x0, larg) + 4;
      } else if (linhas.length) {
        const h = 10.5; espaco(linhas.length * h + 2);
        const y0 = y;
        linhas.forEach((ln, li) => {
          const cw = larg / ln.length;
          ln.forEach(([c, rot], ci) => {
            const cx0 = x0 + ci * cw, cy0 = y0 + li * h;
            if (ci) { d.setLineWidth(0.18); d.line(cx0, cy0, cx0, cy0 + h); }
            d.setFont('helvetica', 'bold'); d.setFontSize(5.8); d.text(MAI(rot), cx0 + 1.4, cy0 + 2.9, { maxWidth: cw - 2 });
            d.setFont('helvetica', 'normal'); d.setFontSize(9); d.text(T(tx[c] || ''), cx0 + 2, cy0 + 8, { maxWidth: cw - 3 });
          });
          if (li) { d.setLineWidth(0.18); d.line(x0, y0 + li * h, x0 + larg, y0 + li * h); }
        });
        d.setLineWidth(0.35); d.roundedRect(x0, y0, larg, linhas.length * h, 1.6, 1.6, 'S');
        y = y0 + linhas.length * h + 4;
      }
      const nc = P.colunas === 2 && longos.length > 1 && larg > 120 ? 2 : 1, lw = nc === 2 ? (larg - 6) / 2 : larg;
      for (let j = 0; j < longos.length; j += nc) {
        const par = longos.slice(j, j + nc).map(([c, rot]) => [rot, d.splitTextToSize(T(tx[c] || ''), lw - 4)]);
        const h = Math.max(26, 9 + Math.max(...par.map((p) => p[1].length)) * 4.2); espaco(h + 2);
        par.forEach(([rot, linhasTxt], q) => {
          const xx = x0 + q * (lw + 6);
          d.setLineWidth(0.35); d.roundedRect(xx, y, lw, h, 1.6, 1.6, 'S');
          d.setFont('helvetica', 'bold'); d.setFontSize(6.2); d.text(MAI(rot), xx + 1.6, y + 3.4);
          d.setFont('helvetica', 'normal'); d.setFontSize(9); d.text(linhasTxt, xx + 2, y + 8.5);
        });
        y += h + 4;
      }
      return y;
    };
    // caixa horizontal: rótulos em cima, valores em baixo
    const caixaHoriz = (pares, x0, larg) => {
      x0 = x0 || M; larg = larg || CW;
      const porLinha = Math.min(pares.length, larg > 150 ? 7 : 4);
      for (let i = 0; i < pares.length; i += porLinha) {
        const fatia = pares.slice(i, i + porLinha);
        y = tabela({ head: [fatia.map((p) => T(p[0]))], body: [fatia.map((p) => ({ content: String(p[1]), styles: { halign: 'center', fontSize: 10, minCellHeight: 8 } }))],
          headStyles: Object.assign({}, cabEst, { fontSize: 7.5, valign: 'middle' }) }, x0, larg) + 3;
      }
      return (y += 1);
    };
    // contadores como tabela N.º | rótulo | total (em duas colunas se forem muitos)
    const tabelaContadores = (sec, P, x0, larg) => {
      x0 = x0 || M; larg = larg || CW;
      const itens = []; sec.grupos.forEach((g) => g.campos.forEach(([c, r]) => itens.push([g.rotulo && g.rotulo !== 'Por serviço / área' ? g.rotulo + ' · ' + r : r, c])));
      (P.antes || []).slice().reverse().forEach(([c, r]) => itens.unshift([r, c]));
      const cols = P.cols || ['Indicador', 'Total'];
      const st = window.urgSubtotal(sec, (c) => vn(c));
      const tot = P.totalCod ? v(P.totalCod) : st;
      const linhasDe = (arr, desde) => arr.map(([r, c], i) => [desde + i + 1, T(r), { content: String(v(c)), styles: { halign: 'center' } }]);
      const comTotal = (corpo) => (tot !== null && tot !== '' && (P.total || sec.total !== false) ? corpo.concat([[{ content: T(P.total || 'Total'), colSpan: 2, styles: { fontStyle: 'bold' } }, { content: String(tot), styles: { halign: 'center', fontStyle: 'bold' } }]]) : corpo);
      const cfgT = { head: [['N.º', T(cols[0]), T(cols[1])]], columnStyles: { 0: { cellWidth: 9, halign: 'center' }, 2: { cellWidth: 22 } } };
      if (itens.length > 7 && larg > 120) {
        const meio = Math.ceil(itens.length / 2), w2 = (larg - 6) / 2, ys = y;
        espaco(Math.min(meio, 14) * 6 + 10);
        const y1 = tabela(Object.assign({}, cfgT, { body: linhasDe(itens.slice(0, meio), 0) }), x0, w2);
        y = ys; const y2 = tabela(Object.assign({}, cfgT, { body: comTotal(linhasDe(itens.slice(meio), meio)) }), x0 + w2 + 6, w2);
        return (y = Math.max(y1, y2) + 4);
      }
      return (y = tabela(Object.assign({}, cfgT, { body: comTotal(linhasDe(itens, 0)) }), x0, larg) + 4);
    };
    // listas (doentes, transferências…): linhas fixas como no papel
    const valorLista = (col, r) => {
      const [c, , tipo, ops] = col; const x = r[c];
      if (tipo === 'genero') return GEN[x] || '';
      if (ops) { const o = ops.find((p) => p[0] === x); return T(o ? o[1] : x || ''); }
      return T(x === undefined ? '' : x);
    };
    const tabelaLista = (sec, P, x0, larg) => {
      x0 = x0 || M; larg = larg || CW;
      const rows = LS[sec.id] || [], cols = sec.lista.colunas;
      const nLin = Math.max(rows.length, P.linhas || 5);
      // escolhas (Carácter, Técnica…) viram colunas com X, como no papel
      const head1 = [{ content: 'N.º', rowSpan: 1 }], head2 = [], colDefs = [];
      const temEscolhas = cols.some((c) => c[2] === 'escolha');
      cols.forEach((c) => {
        if (c[2] === 'escolha') {
          head1.push({ content: T(c[1]), colSpan: c[3].length }); c[3].forEach((o) => { const r = o[1].replace(/ ·.*$/, ''); head2.push(T(CURTO[r] || r)); colDefs.push({ c, o: o[0] }); });
        } else { head1.push(temEscolhas ? { content: T(c[1]), rowSpan: 2 } : T(c[1])); colDefs.push({ c }); }
      });
      if (temEscolhas) head1[0] = { content: 'N.º', rowSpan: 2 };
      const linha = (r, i) => [i + 1].concat(colDefs.map(({ c, o }) => (o ? { content: r && r[c[0]] === o ? 'X' : '', styles: { halign: 'center', fontStyle: 'bold' } } : r ? valorLista(c, r) : '')));
      let corpo = []; for (let i = 0; i < nLin; i++) corpo.push(linha(rows[i], i));
      const estreitas = {}; colDefs.forEach(({ c, o }, i) => { if (o || ['idade', 'genero', 'numero', 'hora'].includes(c[2]) || c[0] === 'nupe' || c[0] === 'quant') estreitas[i + 1] = { cellWidth: o ? 11 : c[0] === 'nupe' ? 18 : c[2] === 'numero' ? 20 : 13, halign: 'center' }; });
      const cfgT = { head: temEscolhas ? [head1, head2] : [head1], columnStyles: Object.assign({ 0: { cellWidth: P.totalLista ? 12 : 9, halign: 'center', fontStyle: 'bold' } }, estreitas), styles: Object.assign({}, estilo, { minCellHeight: paisagem ? 4.3 : 6.2, cellPadding: paisagem ? 0.6 : 1.3, fontSize: paisagem ? 8 : 8.5 }) };
      if (P.totalLista) {
        const somaCol = colDefs.map(({ c, o }) => (o ? { content: String(rows.filter((r) => r[c[0]] === o).length), styles: { halign: 'center', fontStyle: 'bold' } } : c[2] === 'numero' ? { content: String(rows.reduce((a, r) => a + (Number(r[c[0]]) || 0), 0)), styles: { halign: 'center', fontStyle: 'bold' } } : ''));
        const rot = typeof P.totalLista === 'string' ? T(P.totalLista) : 'Total';
        const span = !colDefs[0].o && colDefs[0].c[2] === 'texto' ? 2 : 1;
        corpo.push([{ content: rot, colSpan: span, styles: { fontStyle: 'bold', fontSize: span > 1 ? 8.5 : 7.5, halign: span > 1 ? 'right' : 'center' } }].concat(somaCol.slice(span - 1)));
      }
      if (P.partir && nLin > 5 && larg > 120) {
        const meio = Math.ceil(nLin / 2), w2 = (larg - 6) / 2, ys = y;
        espaco(meio * 6.4 + 10);
        const fim = P.totalLista ? corpo.pop() : null;
        const y1 = tabela(Object.assign({}, cfgT, { body: corpo.slice(0, meio) }), x0, w2);
        y = ys; const y2 = tabela(Object.assign({}, cfgT, { body: corpo.slice(meio).concat(fim ? [fim] : []) }), x0 + w2 + 6, w2);
        return (y = Math.max(y1, y2) + 4);
      }
      return (y = tabela(Object.assign({}, cfgT, { body: corpo }), x0, larg) + 4);
    };
    // grelhas (exames por serviço, grupos sanguíneos, caixas…)
    const tabelaGrade = (sec, P, x0, larg, soGrupo) => {
      x0 = x0 || M; larg = larg || CW;
      const G = sec.grade;
      let linhasG = G.linhas; if (soGrupo) linhasG = linhasG.filter((l) => l[2] === soGrupo);
      const nums = G.colunas.filter((c) => c[2] === 'n' && c[0] !== 'idade');
      const totLinha = (P.totalLinha || P.subtotal) && nums.length >= 2;
      const grupos = [...new Set(G.colunas.map((c) => (c[1].includes(' · ') ? c[1].split(' · ')[0] : null)))].filter(Boolean);
      const usaGrupoCol = grupos.length > 0;
      const temGrupoLinha = !soGrupo && linhasG.some((l) => l[2] && l[2] !== l[1]) && linhasG.some((l, i) => i && l[2] === linhasG[i - 1][2]);
      const prim = [];
      if (P.numerar) prim.push({ content: 'N.º', rowSpan: usaGrupoCol ? 2 : 1 });
      if (temGrupoLinha) prim.push({ content: '', rowSpan: usaGrupoCol ? 2 : 1 });
      prim.push({ content: T(P.primeira || (soGrupo ? 'Cama' : '')), rowSpan: usaGrupoCol ? 2 : 1 });
      const h1 = prim.slice(), h2 = [];
      let gAnt = null;
      G.colunas.forEach((c) => {
        if (usaGrupoCol && c[1].includes(' · ')) {
          const [g, sub] = c[1].split(' · ');
          if (g !== gAnt) { h1.push({ content: T(g), colSpan: G.colunas.filter((x) => x[1].startsWith(g + ' · ')).length }); gAnt = g; }
          h2.push(T(sub.charAt(0).toUpperCase() + sub.slice(1)));
        } else { h1.push(usaGrupoCol ? { content: T(c[1]), rowSpan: 2 } : T(c[1])); gAnt = null; }
      });
      if (totLinha) h1.push(usaGrupoCol ? { content: T(P.totalLinha || 'Total'), rowSpan: 2 } : T(P.totalLinha || 'Total'));
      const corpo = [];
      linhasG.forEach(([lc, lr, gr], i) => {
        const row = [];
        if (P.numerar) row.push({ content: String(i + 1), styles: { halign: 'center' } });
        if (temGrupoLinha) {
          const iniGrupo = i === 0 || linhasG[i - 1][2] !== gr;
          if (iniGrupo) row.push({ content: T(gr === lr ? '' : gr || ''), rowSpan: linhasG.filter((l) => l[2] === gr).length, styles: { fontStyle: 'bold', valign: 'middle' } });
        }
        row.push({ content: T(soGrupo ? lr.replace(/^Cama /, '') : lr), styles: { fontStyle: 'bold', halign: soGrupo ? 'center' : 'left' } });
        let soma = 0;
        G.colunas.forEach(([cc, , tp]) => { const key = lc + '_' + cc; if (tp === 'n') { soma += vn(key); row.push({ content: String(v(key)), styles: { halign: 'center' } }); } else row.push(T(tx[key] || '')); });
        if (totLinha) row.push({ content: String(soma || ''), styles: { halign: 'center', fontStyle: 'bold' } });
        corpo.push(row);
      });
      // exames acrescentados com «+ Outro exame» (lista guardada com o id da secção)
      if (G.extra && !soGrupo) (LS[sec.id] || []).forEach((r, j) => {
        const row = [];
        if (P.numerar) row.push({ content: String(linhasG.length + j + 1), styles: { halign: 'center' } });
        if (temGrupoLinha) row.push('');
        row.push({ content: T(r.exame || 'Outro exame'), styles: { fontStyle: 'bold' } });
        let soma = 0;
        G.colunas.forEach(([cc, , tp]) => { if (tp === 'n') { soma += Number(r[cc]) || 0; row.push({ content: String(r[cc] || ''), styles: { halign: 'center' } }); } else row.push(''); });
        if (totLinha) row.push({ content: String(soma || ''), styles: { halign: 'center', fontStyle: 'bold' } });
        corpo.push(row);
      });
      if ((P.totalLinha || P.totalNome) && nums.length && !soGrupo) {
        const pre = G.totais ? G.totais + '_' : '';
        const rot = [{ content: T(P.totalNome || P.totalLinha || 'Total'), colSpan: prim.length, styles: { fontStyle: 'bold' } }];
        let soma = 0;
        G.colunas.forEach(([cc, , tp]) => { if (tp === 'n' && cc !== 'idade') { soma += vn(pre + cc); rot.push({ content: String(v(pre + cc)), styles: { halign: 'center', fontStyle: 'bold' } }); } else rot.push(''); });
        if (totLinha) rot.push({ content: String(soma), styles: { halign: 'center', fontStyle: 'bold' } });
        corpo.push(rot);
      }
      const cs = {}; let i0 = 0;
      if (P.numerar) cs[i0++] = { cellWidth: 9, halign: 'center' };
      if (temGrupoLinha) cs[i0++] = { cellWidth: 22 };
      cs[i0] = { cellWidth: soGrupo ? 13 : (G.colunas.length > 6 ? 30 : 52) };
      G.colunas.forEach((c, j) => { if (c[2] === 'n') cs[i0 + 1 + j] = { cellWidth: G.colunas.length > 8 ? 'auto' : c[0] === 'idade' ? 14 : 'auto', halign: 'center' }; });
      const cfgG = { head: usaGrupoCol ? [h1, h2] : [h1], columnStyles: cs, styles: Object.assign({}, estilo, { fontSize: G.colunas.length > 8 ? 7.5 : 8.5 }) };
      if (P.partir && !temGrupoLinha && corpo.length > 8 && larg > 120) {
        const fim = (P.totalLinha || P.totalNome) ? corpo.pop() : null;
        const meio = Math.ceil(corpo.length / 2), w2 = (larg - 6) / 2;
        espaco(Math.min(meio, 18) * 6 + 12);
        const ys = y, pag = d.getNumberOfPages();
        cs[i0] = { cellWidth: w2 * 0.5 };
        const y1 = tabela(Object.assign({}, cfgG, { body: corpo.slice(0, meio) }), x0, w2);
        d.setPage(pag); y = ys;
        const y2 = tabela(Object.assign({}, cfgG, { body: corpo.slice(meio).concat(fim ? [fim] : []) }), x0 + w2 + 6, w2);
        return (y = Math.max(y1, y2) + 4);
      }
      return (y = tabela(Object.assign({}, cfgG, { body: corpo }), x0, larg) + 4);
    };

    // desenha uma secção do formulário (já com título/subtítulo resolvidos)
    const corpoSecao = (sec, P, x0, larg) => {
      if (P.antesHorizX) caixaHoriz(P.antesHorizX.map(([c, r]) => [r, v(c)]), x0, larg);
      if (P.totalTopo) { d.setFont('helvetica', 'bold'); d.setFontSize(9); d.text(T(P.totalTopo[0] + ': ' + v(P.totalTopo[1])), (x0 || M) + 1, y + 1.5); y += 5; }
      if (P.totalGeral) {
        const [rot, a, b, c] = P.totalGeral;
        y = tabela({ head: [['', 'Banco de Urgência', 'Internamento', 'Total']], body: [[{ content: rot, styles: { fontStyle: 'bold' } }, { content: String(v(a)), styles: { halign: 'center' } }, { content: String(v(b)), styles: { halign: 'center' } }, { content: String(v(c)), styles: { halign: 'center', fontStyle: 'bold' } }]] }, x0, larg) + 3;
      }
      if ((sec.id === 'equipa' || sec.id === 'equipa_entra') && sec.lista && sec.lista.colunas[0][0] === 'funcao') {
        let rows = LS[sec.id];
        if (!rows) { const leg = (sec.id === 'equipa' ? window.URG_EQUIPA_LEGADO : window.URG_EQUIPA_ENTRA_LEGADO) || {}; rows = Object.keys(leg).filter((c) => tx[c]).map((c) => ({ funcao: leg[c], nome: tx[c] })); }
        return caixaTextos(equipaPapel(rows, sec), Object.assign({ colunas: 3 }, P), x0, larg);
      }
      if (sec.textos) return caixaTextos(sec, P, x0, larg);
      if (sec.lista) {
        if (sec.lista.colunas.length === 3 && sec.lista.colunas.every((c, i) => i === 0 ? c[2] === 'texto' : c[2] === 'numero') && !P.linhas) { P = Object.assign({ linhas: 4 }, P); }
        if (sec.lista.colunas.some((c) => c[2] === 'numero') && sec.lista.colunas.length === 3 && sec.id === 'lab_out') {
          const rows = LS[sec.id] || []; const nL = Math.max(rows.length, P.linhas || 4); const corpo = [];
          for (let i = 0; i < nL; i++) { const r = rows[i] || {}; const t = (Number(r.bu) || 0) + (Number(r.int) || 0); corpo.push([T(r.exame || ''), { content: String(r.bu ?? ''), styles: { halign: 'center' } }, { content: String(r.int ?? ''), styles: { halign: 'center' } }, { content: rows[i] ? String(t) : '', styles: { halign: 'center' } }]); }
          return (y = tabela({ head: [['Outros exames (especificar)', 'Banco de Urgência', 'Internamento', 'Total']], body: corpo }, x0, larg) + 4);
        }
        return tabelaLista(sec, P, x0, larg);
      }
      if (sec.grade) return tabelaGrade(sec, P, x0, larg);
      if (sec.grupos) {
        const curto = sec.grupos.every((g) => g.campos.length <= 5) && sec.grupos.reduce((a, g) => a + g.campos.length, 0) <= 7;
        if (P.forma === 'triagem') {
          const tot = sec.grupos[0].campos.reduce((a, c) => a + vn(c[0]), 0);
          return caixaHoriz([['Total de observados no banco de urgência', tot]].concat(sec.grupos[0].campos.map(([c, r]) => [r, v(c)])), x0, larg);
        }
        if (P.forma === 'horiz' || (curto && P.forma !== 'tabela' && !P.cols)) {
          const pares = (P.antes || []).map(([c, r]) => [r, v(c)]);
          sec.grupos.forEach((g) => g.campos.forEach(([c, r]) => pares.push([(g.rotulo ? g.rotulo + ' · ' : '') + r, v(c)])));
          if (P.totalHoriz) pares.push([P.totalHoriz, sec.grupos.reduce((a, g) => a + g.campos.reduce((b, c) => b + vn(c[0]), 0), 0)]);
          return caixaHoriz(pares, x0, larg);
        }
        return tabelaContadores(sec, P, x0, larg);
      }
      return y;
    };

    // ── Percorre as secções pela ordem da ficha ──
    // grelhas mostradas como lista no formulário (Consulta Externa) voltam a ser a tabela do papel
    const secs = sv.secoes.filter((sec) => !(SEC[sec.id] || {}).cab).map((sec) => (sec.gradeOrig ? Object.assign({}, sec, { grade: sec.gradeOrig, lista: undefined }) : sec));
    for (let i = 0; i < secs.length; i++) {
      const sec = secs[i], P = Object.assign({}, SEC[sec.id] || {});
      if (!SEC[sec.id] && !cfg.secoes) P.p = sec.titulo;
      if (!SEC[sec.id] && cfg.secoes && !P.sub) P.p = sec.titulo;
      if (P.porGrupo && sec.grade) {
        const gs = [...new Set(sec.grade.linhas.map((l) => l[2]))];
        gs.forEach((g, gi) => { titulo(P.porGrupo[gi] || g); tabelaGrade(sec, Object.assign({ primeira: 'Cama' }, P), M, CW, g); });
        continue;
      }
      // reserva espaço para o título e o início da tabela (não deixa títulos sozinhos no fim da página)
      const nLin = sec.lista ? Math.max((LS[sec.id] || []).length, P.linhas || 5) : sec.grade ? sec.grade.linhas.length + ((sec.grade.extra && LS[sec.id]) || []).length : 4;
      if (P.p) { espaco(Math.min(P.partir ? Math.ceil(nLin / 2) : nLin, 7) * 6.2 + 26); titulo(P.p); }
      if (P.lado && secs[i + 1]) {
        const sec2 = secs[i + 1], P2 = Object.assign({}, SEC[sec2.id] || {});
        const meio = (CW - 6) / 2;
        espaco(40);
        const ys = y, pag = d.getNumberOfPages();
        if (P.sub) subtitulo(P.sub, M, meio);
        const y1 = corpoSecao(sec, P, M, meio); const pag1 = d.getNumberOfPages();
        d.setPage(pag); y = ys;
        if (P2.sub) subtitulo(P2.sub, M + meio + 6, meio);
        const y2 = corpoSecao(sec2, P2, M + meio + 6, meio); const pag2 = d.getNumberOfPages();
        d.setPage(Math.max(pag1, pag2));
        y = pag1 === pag2 ? Math.max(y1, y2) : pag1 > pag2 ? y1 : y2;
        i++;
        continue;
      }
      if (P.sub) subtitulo(P.sub);
      corpoSecao(sec, P);
    }

    // ── Observações (quando a ficha as tem, ou se foram escritas) ──
    if (cfg.obs || reg.observacoes) {
      titulo('Observações');
      const txt = d.splitTextToSize(T(reg.observacoes || ''), CW - 4);
      const h = Math.max(24, 9 + txt.length * 4.2); espaco(h + 2);
      d.setLineWidth(0.35); d.roundedRect(M, y, CW, h, 1.6, 1.6, 'S');
      d.setFont('helvetica', 'bold'); d.setFontSize(6.2); d.text('OCORRÊNCIAS E OBSERVAÇÕES DO DIA', M + 1.6, y + 3.4);
      d.setFont('helvetica', 'normal'); d.setFontSize(9); d.text(txt, M + 2, y + 8.5);
      y += h + 4;
    }
    if (reg.classificacao) {
      const cl = window.URG_CLASSIF.find((c) => c[0] === reg.classificacao);
      espaco(8); d.setFont('helvetica', 'bold'); d.setFontSize(8.5); d.text(T('Como foi o turno: ' + (cl ? cl[1] : '')), M + 1, y + 1); y += 6;
    }
    // ── Resumo do turno (uso do Serviço de Estatística) ──
    if (cfg.resumo && sv.resumo) {
      titulo(cfg.resumo);
      caixaHoriz(sv.resumo.map(([c, r]) => [r, v(c) === '' ? 0 : v(c)]), M, CW);
    }

    // ── Rodapé em todas as páginas ──
    const pags = d.getNumberOfPages();
    for (let p = 1; p <= pags; p++) {
      d.setPage(p); d.setDrawColor(0); d.setLineWidth(0.25); d.line(M, H - 11, W - M, H - 11);
      d.setFont('helvetica', 'bold'); d.setFontSize(6.5); d.setTextColor(0);
      d.text('Hospital do Prenda · Serviço de Estatística', M, H - 7.5);
      d.text(T(sv.ficha || sv.nome), W / 2, H - 7.5, { align: 'center' });
      d.text(`Página ${p} de ${pags}`, W - M, H - 7.5, { align: 'right' });
    }
    // Nome do documento: «Relatório diário de <Serviço> DD-MM-AAAA» (dia a que o registo se refere)
    const dm = String(reg.data || '').split('-'), dataNome = dm.length === 3 ? `${dm[2]}-${dm[1]}-${dm[0]}` : String(reg.data || '');
    const nomeDoc = `Relatório diário de ${sv.nome} ${dataNome}`.replace(/[\\/:*?"<>|]+/g, '-');
    try { d.setProperties({ title: nomeDoc }); } catch (e) { /* propriedades opcionais */ }
    d.save(nomeDoc + '.pdf');
    return d;
  };
})();
