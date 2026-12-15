// Banco de Urgência — recolha de dados das 24 horas (formulário público).
// Um modelo por serviço, igual às fichas de recolha de dados do Serviço de
// Estatística (documentos em papel de cada serviço). As listas de doentes
// têm Nome e NUPE, como no papel; só o administrador lê os registos.
//
// Cada secção tem UM destes conteúdos:
//   grupos: [{ rotulo?, soma?, campos: [[código, rótulo], ...] }]   → contadores − / +
//   textos: [[código, rótulo, dica?], ...]                          → campos de texto (ex.: equipa)
//   lista:  { item, colunas, conta?, somar?, contarEscolha?, max? }   → linhas "Adicionar"
//   grade:  { linhas: [[código, rótulo, grupo?]], colunas: [[código, rótulo, 'n'|'t']] }
// Códigos: só letras minúsculas, números e "_" (únicos dentro de cada serviço).
// Listas: conta → guarda o n.º de linhas na contagem indicada; somar → soma uma
// coluna numérica; contarEscolha → conta valores de uma escolha.
(function () {
  // ── Colunas das listas ──
  const C = {
    nome: ['nome', 'Nome', 'texto'],
    nupe: ['nupe', 'NUPE', 'texto'],
    idade: ['idade', 'Idade', 'idade'],
    genero: ['genero', 'Género', 'genero'],
    diag: ['diag', 'Diagnóstico (CID-10)', 'texto'],
    diagOp: ['diag', 'Diagnóstico operatório (CID-10)', 'texto'],
    unidade: ['unidade', 'Unidade', 'texto'],
    causa: ['causa', 'Causa do óbito (CID-10)', 'texto'],
    hora: ['hora', 'Hora', 'hora'],
    desc: ['desc', 'Descrição da cirurgia', 'texto'],
    casos: ['casos', 'Casos', 'numero'],
  };
  const DOENTE = [C.nome, C.nupe, C.idade, C.genero, C.diag];
  const TRANSF = [C.nome, C.idade, C.genero, C.diag, C.unidade];
  const OBITO = [C.nome, C.idade, C.genero, C.causa, C.hora];
  const VERIF = [C.nome, C.idade, C.genero, C.diag, C.hora];

  // ── Blocos comuns ──
  // Equipe médica em serviço: lista «Adicionar médico» com a categoria de cada um
  // (as fichas antigas tinham caixas fixas med_especialista, med_interno_N, med_estagiario_N)
  const CAT_MEDICO = [['esp', 'Especialista'], ['int', 'Interno de especialidade'], ['est', 'Estagiário']];
  const equipa = () => ({
    id: 'equipa', titulo: 'Equipe médica em serviço', nota: 'Adicione cada médico do turno e escolha a categoria.',
    lista: { item: 'médico', max: 15, colunas: [['funcao', 'Categoria', 'escolha', CAT_MEDICO], ['nome', 'Nome do médico', 'texto']],
      contarEscolha: { funcao: { esp: 'med_especialistas', int: 'med_internos', est: 'med_estagiarios' } } },
  });
  window.URG_EQUIPA_LEGADO = { med_especialista: 'esp', med_interno_1: 'int', med_interno_2: 'int', med_interno_3: 'int', med_estagiario_1: 'est', med_estagiario_2: 'est', med_estagiario_3: 'est' };
  // Equipe que entra: também com o botão «Adicionar médico» e a categoria de cada um
  // (as fichas antigas tinham caixas fixas entra_especialista, entra_interno_N, entra_estagiario_N)
  const equipaEntra = (titulo, semEstagiarios) => ({
    id: 'equipa_entra', titulo: titulo || 'Equipe que entra (turno seguinte)',
    lista: { item: 'médico', max: 15, colunas: [['funcao', 'Categoria', 'escolha', semEstagiarios ? CAT_MEDICO.slice(0, 2) : CAT_MEDICO], ['nome', 'Nome do médico', 'texto']] },
  });
  window.URG_EQUIPA_ENTRA_LEGADO = { entra_especialista: 'esp', entra_interno_1: 'int', entra_interno_2: 'int', entra_interno_3: 'int', entra_estagiario_1: 'est', entra_estagiario_2: 'est', entra_estagiario_3: 'est' };
  const lista = (id, titulo, item, colunas, conta, nota, max) => ({ id, titulo, nota, lista: { item, colunas, conta, max: max || 40 } });
  const TRIAGEM_CAMPOS = [['tri_vermelho', 'Vermelho'], ['tri_laranja', 'Laranja'], ['tri_amarelo', 'Amarelo'], ['tri_verde', 'Verde'], ['tri_azul', 'Azul']];
  const TRIAGEM = TRIAGEM_CAMPOS.map((c) => c[0]);
  const triagem = (titulo) => ({ id: 'triagem', titulo: titulo || 'Total de observados no banco de urgência', nota: 'Por cor da triagem de Manchester.', triagem: true, grupos: [{ campos: TRIAGEM_CAMPOS }] });
  const observadosMF = { id: 'observados', titulo: 'Pacientes observados', grupos: [{ soma: true, campos: [['obs_m', 'Masculino'], ['obs_f', 'Feminino']] }] };
  const diagnosticos = { id: 'diagnosticos', titulo: 'Principais diagnósticos', nota: 'Diagnóstico e número de casos (até 10).', lista: { item: 'diagnóstico', colunas: [C.diag, C.casos], max: 10 } };
  const bloco = () => [
    { id: 'bloco', titulo: 'Bloco operatório', grupos: [{ campos: [['cir_menores', 'Cirurgias menores (n.º)'], ['cir_maiores', 'Cirurgias maiores (n.º)']] }] },
    lista('cir_maiores_desc', 'Descrição das cirurgias maiores', 'cirurgia', [C.nome, C.idade, C.diag, C.desc]),
  ];
  const obitos = (tBanco, tInt) => [
    lista('obitos_banco', tBanco || 'Óbitos no banco de urgência', 'óbito', OBITO, 'obitos_banco'),
    lista('obitos_internamento', tInt || 'Óbitos no internamento', 'óbito', OBITO, 'obitos_internamento'),
  ];
  const verificacao = (t) => lista('verificacoes', t || 'Verificação', 'verificação', VERIF, 'verificacoes');
  const transfs = (recebidasPrimeiro) => {
    const ef = lista('transf_efetuadas', 'Transferências efectuadas', 'transferência', TRANSF, 'transf_efetuadas');
    const rc = lista('transf_recebidas', 'Transferências recebidas', 'transferência', TRANSF, 'transf_recebidas');
    return recebidasPrimeiro ? [rc, ef] : [ef, rc];
  };
  const ficamBU = lista('ficam_bu', 'Pacientes que ficam no banco de urgência', 'doente', DOENTE, 'ficam_bu');
  const SINISTROS = {
    id: 'sinistros', titulo: 'Dados de sinistralidade', grupos: [{ campos: [
      ['s_agressao', 'Agressão física'], ['s_ac_trabalho', 'Acidente de trabalho'], ['s_ac_domestico', 'Acidente doméstico'],
      ['s_ac_desporto', 'Acidente desportivo'], ['s_ac_escolar', 'Acidente escolar'], ['s_ac_pessoal', 'Acidente pessoal'],
      ['s_queimadura', 'Queimadura'], ['s_violacao', 'Violação'], ['s_fer_branca', 'Ferimentos por arma branca'],
      ['s_fer_fogo', 'Ferimentos por arma de fogo'], ['s_afogamento', 'Afogamento'], ['s_quedas', 'Quedas de altura'], ['s_ac_viacao', 'Acidente de viação'],
    ] }],
  };
  const actos = (maxilo) => ({
    id: 'actos', titulo: 'Actos e procedimentos', grupos: [{ campos: maxilo
      ? [['p_curativos', 'Curativos'], ['p_suturas', 'Suturas'], ['p_drenagem', 'Drenagem de abcessos'], ['p_fer_paf', 'Ferimentos por projéctil de arma de fogo'], ['p_fer_ab', 'Ferimentos por arma branca'], ['p_reducao_fract', 'Redução de fracturas']]
      : [['p_curativos', 'Curativos'], ['p_suturas', 'Suturas'], ['p_gessos', 'Gessos'], ['p_fer_paf', 'Ferimentos por projéctil de arma de fogo'], ['p_fer_ab', 'Ferimentos por arma branca']] }],
  });
  const PROCESSOS = {
    id: 'processos', titulo: 'Processos clínicos', grupos: [{ campos: [
      ['pc_infeccioso', 'Processo infeccioso'], ['pc_tumoral', 'Processo tumoral'], ['pc_degenerativo', 'Processo degenerativo'], ['pc_congenito', 'Processo congénito'],
    ] }],
  };
  // Ortopedia, Cirurgia Geral e Maxilo-Facial: a mesma ficha (Maxilo tem óbitos antes do bloco e outros actos)
  const fichaCirurgica = (maxilo) => [
    equipa(), triagem(), diagnosticos,
    lista('internados', 'Pacientes a internar', 'doente', DOENTE, 'internados'), ficamBU,
  ].concat(maxilo
    ? transfs(false).concat(obitos(), [verificacao()], bloco())
    : transfs(false).concat(bloco(), obitos(), [verificacao()])
  ).concat([SINISTROS, actos(maxilo), PROCESSOS, equipaEntra()]);

  // Resumo do turno (o mesmo que a ficha tem «para uso do Serviço de Estatística»)
  const RESUMO_CIR = [['observados', 'Pacientes observados'], ['internados', 'Pacientes internados'], ['transf_efetuadas', 'Transf. efectuadas'],
    ['transf_recebidas', 'Transf. recebidas'], ['cir_menores', 'Cirurgias menores'], ['cir_maiores', 'Cirurgias maiores'],
    ['obitos_banco', 'Óbitos no banco'], ['obitos_internamento', 'Óbitos no internamento'], ['verificacoes', 'Verificações']];

  // Imagiologia: exames por serviço (ficha «Resumo de Actividades de Banco»)
  const IMAG_LINHAS = [
    ['bu_medicina', 'Medicina', 'BU'], ['bu_cirurgia', 'Cirurgia', 'BU'], ['bu_ortopedia', 'Ortopedia', 'BU'],
    ['bu_neuro', 'Neurocirurgia', 'BU'], ['bu_hemodialise', 'Hemodiálise', 'BU'], ['bu_maxilo', 'Maxilo-facial', 'BU'],
    ['pi_medicina', 'Medicina', 'Pisos'], ['pi_cirurgia', 'Cirurgia', 'Pisos'], ['pi_ortopedia', 'Ortopedia', 'Pisos'], ['pi_nefrologia', 'Nefrologia', 'Pisos'],
    ['pi_neuro', 'Neurocirurgia', 'Pisos'], ['pi_uci', 'UCI', 'Pisos'], ['pi_maxilo', 'Maxilo-facial', 'Pisos'],
    ['autorizados', 'Casos autorizados', 'Outros'],
  ];
  const CE_ESP = [
    ['medicina', 'Medicina'], ['neurologia', 'Neurologia'], ['cardiologia', 'Cardiologia'], ['cirurgia_geral', 'Cirurgia Geral'],
    ['ortopedia', 'Ortopedia'], ['neurocirurgia', 'Neurocirurgia'], ['reumatologia', 'Reumatologia'], ['maxilofacial', 'C. Maxilofacial'],
    ['anestesiologia', 'Anestesiologia'], ['urologia', 'Urologia'], ['coloproctologia', 'Coloproctologia'], ['estomatologia', 'Estomatologia'],
    ['optometria', 'Optometria'], ['oftalmologia', 'Oftalmologia'], ['neuropsicologia', 'Neuropsicologia'], ['otorrino', 'Otorrinolaringologia'],
    ['gastro', 'Gastroenterologia'],
  ];

  // ── Laboratório: ficha «Relatório de Produtividade do Laboratório» ──
  const LAB = [
    ['hem', 'Hematologia', [['hemograma', 'Hemograma'], ['tempo_coagulacao', 'TC (Tempo de coagulação)'], ['tempo_hemorragia', 'TH (Tempo de hemorragia)'], ['vs', 'VS (Velocidade de sedimentação)']]],
    ['bio', 'Bioquímica', [['glicemia', 'Glicemia'], ['ureia', 'Ureia'], ['creatinina', 'Creatinina'], ['tgo', 'TGO (Transaminase glutâmico-oxalacética)'], ['tgp', 'TGP (Transaminase glutâmico-pirúvica)'],
      ['bilirrubina_total', 'Bilirrubina total'], ['bilirrubina_direta', 'Bilirrubina directa'], ['proteinas_totais', 'Proteínas totais'], ['albumina', 'Albumina'],
      ['acido_urico', 'Ácido úrico'], ['colesterol', 'Colesterol total'], ['trigliceridos', 'Triglicerídeos']]],
    ['par', 'Parasitologia', [['pesquisa_plasmodio', 'Pesquisa de Plasmódio'], ['ag_malaria', 'Ag Malária (Antigénio da malária)'], ['urina', 'Urina']]],
    ['ser', 'Serologia', [['ag_hbs', 'Ag HBs (Antigénio da hepatite B)'], ['ac_hcv', 'Ac HCV (Anticorpo do vírus da hepatite C)'], ['hiv', 'HIV (Vírus da imunodeficiência humana)']]],
    ['imu', 'Imunologia', [['pcr', 'PCR (Proteína C reactiva)'], ['fr', 'FR (Factor reumatóide)'], ['aslo', 'ASLO (Antiestreptolisina O)'], ['widal', 'Reacção de Widal'], ['bhcg', 'β-hCG (Teste de gravidez)']]],
  ];
  const LAB_POSITIVOS = [['pesquisa_plasmodio', 'Pesquisa de Plasmódio'], ['hiv', 'HIV (Vírus da imunodeficiência humana)'], ['ag_malaria', 'Ag Malária (Antigénio da malária)'],
    ['ag_hbs', 'Ag HBs (Antigénio da hepatite B)'], ['ac_hcv', 'Ac HCV (Anticorpo do vírus da hepatite C)']];
  const COL_BU_INT = [['bu', 'B. Urgência', 'n'], ['int', 'Internamento', 'n']];
  const LAB_TOT = LAB.map((g) => g[0]).concat(['out']);
  // «+ Outro exame» em cada área: linhas extra guardadas em listas[<id da secção>] e somadas ao subtotal da área
  const LAB_EXTRA = { item: 'outro exame', max: 10, colunas: [['exame', 'Exame', 'texto'], ['bu', 'Banco de Urgência', 'numero'], ['int', 'Internamento', 'numero']] };

  // ── Hemoterapia: ficha «Estatística Diária da Hemoterapia» ──
  const GRUPOS_SANG = [['o_pos', 'ORH+'], ['o_neg', 'ORH-'], ['ab_pos', 'ABRH+'], ['ab_neg', 'ABRH-'], ['a_pos', 'ARH+'], ['a_neg', 'ARH-'], ['b_pos', 'BRH+'], ['b_neg', 'BRH-']];
  const HEMO_SERV = [['bo', 'B.O.', 'n'], ['uci', 'UCI', 'n'], ['hemod', 'Hemod.', 'n'], ['bu', 'B.U.', 'n'], ['mfac', 'M. Fac.', 'n'], ['cirurg', 'Cirurg.', 'n'],
    ['med', 'Med.', 'n'], ['urol', 'Urol.', 'n'], ['ort', 'Ort.', 'n'], ['cext', 'C. Ext.', 'n'], ['neur', 'Neur.', 'n']];
  const TESTES_RAP = [['hiv', 'HIV'], ['hbsag', 'HBsAg'], ['hcv', 'HCV'], ['sifilis', 'Sífilis'], ['ag_malaria', 'Ag Malária']];
  const gruposPor = (pre) => GRUPOS_SANG.map(([c, t]) => [pre + '_' + c, t]);

  // ── Fisioterapia e Psicologia: «Movimento Diário» ──
  const FIS_INT = [['uci', 'UCI'], ['medicina', 'Medicina'], ['cirurgia', 'Cirurgia'], ['nefrologia', 'Nefrologia'], ['ortopedia', 'Ortopedia'], ['neurocirurgia', 'Neurocirurgia'],
    ['urologia', 'Urologia'], ['neurologia', 'Neurologia'], ['maxilo', 'Maxilo-facial'], ['bu', 'Banco de Urgência (B.U.)']];
  const FIS_EXT = [['ambulatorio', 'Ambulatório'], ['consultas', 'Consultas']];
  const PSI_INT = [['bu', 'Banco de Urgência (B.U.)'], ['cirurgia', 'Cirurgia'], ['medicina', 'Medicina'], ['maxilo', 'Maxilo-facial'], ['neurocirurgia', 'Neurocirurgia'],
    ['ortopedia', 'Ortopedia'], ['urologia', 'Urologia'], ['nefrologia', 'Nefrologia'], ['uci', 'UCI']];

  // ── Supervisão: ficha «Relatório da Supervisão das 24 Horas» ──
  const SUP_OBITOS = [['bu', 'Banco de Urgência (B.U.)'], ['c_intensivos', 'Cuidados intensivos'], ['c_intermedios', 'Cuidados intermédios'], ['neurocirurgia', 'Neurocirurgia'],
    ['cirurgia', 'Cirurgia'], ['pequena_cirurgia', 'Pequena cirurgia'], ['maxilo', 'Maxilo-facial'], ['medicina_h', 'Medicina homem'], ['medicina_m', 'Medicina mulher'],
    ['ortotrauma', 'Ortotraumatologia'], ['bo', 'Bloco Operatório (B.O.)'], ['nefrologia', 'Nefrologia'], ['hemodialise', 'Centro de Hemodiálise']].map(([c, t]) => ['ob_' + c, t]);
  const SUP_EXIST = [['bum_so_h', 'SO Homem', 'BU de Medicina'], ['bum_so_m', 'SO Mulher', 'BU de Medicina'],
    ['bu_so_h', 'SO Homem', 'Banco de Urgência (Trauma)'], ['bu_so_m', 'SO Mulher', 'Banco de Urgência (Trauma)'], ['bu_peq_cir', 'Pequena cirurgia', 'Banco de Urgência (Trauma)'],
    ['bu_isolamento', 'Isolamento', 'Banco de Urgência (Trauma)'], ['bo_electiva', 'Electiva', 'Bloco Operatório'], ['bo_emergencia', 'Emergência', 'Bloco Operatório'],
    ['ortopedia', 'Ortopedia', 'Ortopedia'], ['neurocirurgia', 'Neurocirurgia', 'Neurocirurgia'], ['med_h', 'Homem', 'Medicina'], ['med_m', 'Mulher', 'Medicina'],
    ['cirurgia', 'Cirurgia', 'Cirurgia'], ['ci_intermedios', 'Intermédios', 'Cuidados'], ['ci_intensivos', 'Intensivos', 'Cuidados'],
    ['nefrologia', 'Nefrologia', 'Nefrologia'], ['maxilo', 'Maxilo-facial', 'Maxilo-facial']].map(([c, t, g]) => ['ex_' + c, t, g]);

  const SUP_MATERIAL = [['triagem', 'Triagem'], ['hospital_dia', 'Hospital de Dia'], ['so_homem', 'S.O. Homem'], ['so_mulher', 'S.O. Mulher'], ['med_homem', 'Medicina Homem'],
    ['ortopedia', 'Ortopedia'], ['neurocirurgia', 'Neurocirurgia'], ['uc_intermedios', 'Cuidados intermédios'], ['medicina', 'Medicina'], ['maxilo', 'Maxilo-facial'],
    ['uci', 'UCI'], ['b_electiva', 'Bloco electivo'], ['cirurgia', 'Cirurgia'], ['nefrologia', 'Nefrologia']].map(([c, t]) => ['mt_' + c, t]);

  // ── Esterilização e Lavandaria: ficha «Relatório Diário da Esterilização e Lavandaria» ──
  const ESTER_MAQ = [['estufa', 'Estufa digital'], ['autoclave', 'Autoclave digital'], ['lavadora', 'Lavadora'], ['secadora', 'Secadora'], ['seladora', 'Seladora'],
    ['ferro', 'Ferro de engomar'], ['purificador', 'Purificador de água'], ['compressor', 'Compressor de água'], ['costura', 'Máquina de costura'], ['carro', 'Carro de transporte e distribuição de roupa']];
  const ESTER_SERV = [['bum_soh', 'BU de Medicina · SOH'], ['bum_som', 'BU de Medicina · SOM'], ['buc_soh', 'BU de Cirurgia · SOH'], ['buc_som', 'BU de Cirurgia · SOM'],
    ['but_soh', 'BU de Trauma · SOH'], ['but_som', 'BU de Trauma · SOM'], ['med_h', 'Medicina homem'], ['med_m', 'Medicina mulher'], ['bo_urg', 'Bloco operatório · urgência'],
    ['bo_ele', 'Bloco operatório · electiva'], ['cirurgia', 'Cirurgia'], ['peq_cirurgia', 'Pequena cirurgia'], ['ortotrauma', 'Ortotraumatologia'], ['neurocirurgia', 'Neurocirurgia'],
    ['nefrologia', 'Nefrologia'], ['estomatologia', 'Estomatologia'], ['maxilo', 'Maxilo-facial'], ['uci', 'UCI (cuidados intensivos)'], ['intermedios', 'Cuidados intermédios'],
    ['consulta_externa', 'Consulta externa'], ['hospital_dia', 'Hospital de dia']];
  const ESTER_CAIXAS = [['cir_geral', 'Caixa de cirurgia geral'], ['laparotomia', 'Caixa de laparotomia'], ['minicirurgia', 'Caixa de minicirurgia'], ['ortopedia', 'Caixa geral de ortopedia'],
    ['gr_frag', 'Caixa gr. fragmentos'], ['peq_frag', 'Caixa peq. fragmentos'], ['alicate', 'Alicate ortocirúrgico'], ['parafusos', 'Caixa de parafusos'], ['rimer', 'Caixa de Rimer'],
    ['kunger', 'Caixa de Kunger'], ['coluna', 'Caixa de coluna'], ['mandibulas', 'Caixa de mandíbulas'], ['torax', 'Caixa de tórax'], ['terco_medio', 'Caixa de terço médio'],
    ['bucomaxilo', 'Caixa bucomaxilofacial'], ['biopsia', 'Caixa de biópsia'], ['amputacao', 'Caixa de amputação'], ['craniotomia', 'Caixa de craniotomia'], ['dhs', 'Caixa de DHS'],
    ['exodontia', 'Caixa de exodontia'], ['cerclagem', 'Caixa de cerclagem'], ['vesicula', 'Caixa de vesícula'], ['via_biliar', 'Caixa de via biliar'], ['endoenterologia', 'Caixa de endoenterologia'],
    ['histerectomia', 'Caixa de histerectomia'], ['aster', 'Áster'], ['coluna_cervical', 'Caixa de coluna cervical'], ['fixador', 'Fixador externo'], ['clamps', 'Coluna de clamps'], ['placa', 'Placa ortopédica']];

  // ── Diagnósticos CID-10 recomendados por especialidade (intervalos de categorias) ──
  const CID = {
    medicina_interna: ['A00-B99', 'D50-D89', 'E00-E90', 'I00-I99', 'J00-J99', 'K20-K93', 'N00-N39', 'R00-R99'],
    ortopedia: ['M00-M99', 'S00-T14', 'T90-T98', 'Q65-Q79'],
    cirurgia_geral: ['K20-K93', 'S20-S39', 'T14-T14', 'R10-R19', 'C15-C26', 'L00-L08', 'I80-I89', 'K40-K46', 'N13-N23'],
    maxilo_facial: ['K00-K14', 'S00-S09', 'C00-C14', 'Q35-Q38', 'L00-L08', 'T90-T90'],
    neurocirurgia: ['S00-S19', 'G00-G99', 'I60-I69', 'C70-C72', 'D32-D33', 'T90-T91', 'Q00-Q07', 'M40-M54'],
    oftalmologia: ['H00-H59', 'S05-S05', 'T15-T15', 'T26-T26', 'C69-C69'],
    nefrologia: ['N00-N39', 'I10-I15', 'E10-E14', 'D63-D64', 'E87-E87', 'R30-R39'],
    uci: ['A00-B99', 'I00-I99', 'J00-J99', 'R00-R99', 'S00-T98', 'G00-G99', 'E00-E90', 'N17-N19', 'O00-O99', 'K20-K93'],
    bloco_operatorio: ['K00-K93', 'S00-T98', 'C00-D48', 'N00-N99', 'O00-O99', 'M00-M99', 'H00-H95', 'L00-L99', 'Q00-Q99'],
    supervisao: ['A00-T98'],
    psicologia: ['F00-F99', 'G30-G32', 'Z00-Z99'],
  };

  const camas = (de, ate, grupo) => { const o = []; for (let i = de; i <= ate; i++) o.push(['cama_' + i, 'Cama ' + i, grupo]); return o; };

  window.URG_GRUPOS = [
    ['clinico', 'Urgência e internamento'],
    ['apoio', 'Bloco e serviços de apoio'],
    ['ambulatorio', 'Ambulatório'],
    ['gestao', 'Gestão'],
  ];

  window.URG_SERVICOS = [
    // ───────── Urgência e internamento ─────────
    { id: 'medicina_interna', ficha: 'Banco de Urgência de Medicina Interna', cid: CID.medicina_interna, grupo: 'clinico', clinico: true, nome: 'Medicina Interna', desc: 'Banco de urgência', secoes: [
      equipa(), triagem(), diagnosticos,
      lista('so_homem', 'Pacientes que ficam em observação — SO Homem', 'doente', DOENTE, 'obs_so_homem'),
      lista('so_mulher', 'Pacientes que ficam em observação — SO Mulher', 'doente', DOENTE, 'obs_so_mulher'),
      lista('internados', 'Internamento de Medicina', 'doente', DOENTE, 'internados'),
    ].concat(obitos(), [verificacao()], transfs(false), [
      { id: 'hospital_dia', titulo: 'Asseguramento no Hospital de Dia', lista: { item: 'médico', colunas: [['medico', 'Médico', 'texto'], ['doentes', 'Total de doentes atendidos', 'numero']], somar: { doentes: 'hospital_dia' }, max: 10 } },
      equipaEntra(),
    ]), somas: { observados: TRIAGEM },
    resumo: [['observados', 'Observados no banco'], ['obs_so_homem', 'Observação medicina homem'], ['obs_so_mulher', 'Observação medicina mulher'], ['internados', 'Internamentos de medicina'],
      ['obitos_banco', 'Óbitos no banco'], ['obitos_internamento', 'Óbitos no internamento'], ['verificacoes', 'Verificações'],
      ['transf_efetuadas', 'Transf. efectuadas'], ['transf_recebidas', 'Transf. recebidas'], ['hospital_dia', 'Hospital de dia']] },
    { id: 'ortopedia', ficha: 'Banco de Urgência de Ortopedia', cid: CID.ortopedia, grupo: 'clinico', clinico: true, nome: 'Ortopedia', desc: 'Banco de urgência', secoes: fichaCirurgica(false), somas: { observados: TRIAGEM }, resumo: RESUMO_CIR },
    { id: 'cirurgia_geral', ficha: 'Banco de Urgência de Cirurgia Geral', cid: CID.cirurgia_geral, grupo: 'clinico', clinico: true, nome: 'Cirurgia Geral', desc: 'Banco de urgência', secoes: fichaCirurgica(false), somas: { observados: TRIAGEM }, resumo: RESUMO_CIR },
    { id: 'maxilo_facial', ficha: 'Banco de Urgência de Maxilo-Facial', cid: CID.maxilo_facial, grupo: 'clinico', clinico: true, nome: 'Cirurgia Maxilo-Facial', desc: 'Banco de urgência', secoes: fichaCirurgica(true), somas: { observados: TRIAGEM }, resumo: RESUMO_CIR },
    { id: 'neurocirurgia', ficha: 'Banco de Urgência de Neurocirurgia', cid: CID.neurocirurgia, grupo: 'clinico', clinico: true, nome: 'Neurocirurgia', desc: 'Banco de urgência', secoes: [
      equipa(), triagem(), observadosMF, diagnosticos,
      lista('internados', 'Internamento no serviço', 'doente', DOENTE, 'internados'), ficamBU,
    ].concat(transfs(true), bloco(), obitos(null, 'Óbitos no serviço'), [verificacao('Verificações'), equipaEntra('Médicos que entram (turno seguinte)')]),
      somas: { tri_total: TRIAGEM },
      resumo: [['obs_m', 'Obs. masc.'], ['obs_f', 'Obs. fem.'], ['observados', 'Total geral'], ['internados', 'Internam. no serviço'],
        ['cir_menores', 'Cirurg. menores'], ['cir_maiores', 'Cirurg. maiores'], ['transf_recebidas', 'Transf. recebidas'], ['transf_efetuadas', 'Transf. efectuadas'],
        ['obitos_banco', 'Óbitos no banco'], ['obitos_internamento', 'Óbitos no serviço'], ['verificacoes', 'Verificações']] },
    { id: 'oftalmologia', ficha: 'Banco de Urgência de Oftalmologia', cid: CID.oftalmologia, grupo: 'clinico', clinico: true, nome: 'Oftalmologia', desc: 'Banco de urgência', secoes: [
      equipa(), observadosMF, diagnosticos,
    ].concat(transfs(true), [equipaEntra('Médicos que entram (turno seguinte)', true)]),
      resumo: [['obs_m', 'Observados masculino'], ['obs_f', 'Observados feminino'], ['observados', 'Total geral'], ['transf_recebidas', 'Transferências recebidas'], ['transf_efetuadas', 'Transferências efectuadas']] },
    { id: 'nefrologia', ficha: 'Resumo Médico de Banco da Nefrologia', cid: CID.nefrologia, grupo: 'clinico', nome: 'Nefrologia', desc: 'Resumo médico de banco', secoes: [
      { id: 'equipa', titulo: 'Equipe médica', textos: [['med_saida', 'Médico/a de saída'], ['med_entrada', 'Médico/a de entrada']] },
      { id: 'dialise', titulo: 'Tratamentos dialíticos', nota: 'O total geral de sessões é somado automaticamente.', grupos: [{ campos: [['hemodialise', 'Hemodiálise (total)'], ['dialise_peritoneal', 'Diálise peritoneal (total)']] }] },
      lista('entrados', 'Internamento — doentes entrados', 'doente', [C.nome, C.idade, C.genero, C.diag], 'entrados'),
      { id: 'movimento', titulo: 'Movimento e ocupação do serviço', nota: 'Entrados (total) = n.º de doentes registados acima.', total: false, grupos: [{ campos: [['altas', 'Altas'], ['obitos', 'Óbitos'], ['leitos_ocupados', 'Leitos ocupados'], ['leitos_vagos', 'Vagas']] }] },
    ], somas: { total_sessoes: ['hemodialise', 'dialise_peritoneal'] },
    resumo: [['total_sessoes', 'Total de sessões'], ['hemodialise', 'Hemodiálise'], ['dialise_peritoneal', 'Diálise peritoneal'], ['entrados', 'Entrados'], ['altas', 'Altas'], ['obitos', 'Óbitos'], ['leitos_ocupados', 'Leitos ocupados'], ['leitos_vagos', 'Vagas']] },
    { id: 'uci', ficha: 'Resumo de Actividades de Banco da UCI', cid: CID.uci, grupo: 'clinico', nome: 'UCI', desc: 'Resumo de actividades de banco', secoes: [
      { id: 'equipa', titulo: 'Equipe médica', textos: [['med_especialista', 'Médico especialista'], ['med_interno_1', 'Médico interno'], ['medico_1', 'Médico'], ['medico_2', 'Médico'], ['medico_3', 'Médico'], ['medico_4', 'Médico']] },
      { id: 'movimento', titulo: 'Movimento da unidade', total: false, grupos: [{ campos: [
        ['camas_ocupadas', 'Camas ocupadas'], ['ventilados', 'Doentes ventilados'], ['internados', 'Internados'], ['transferidos', 'Transferidos (total)'],
        ['falecidos_menos48', 'Falecidos com menos de 48 h'], ['falecidos_48mais', 'Falecidos com 48 h ou mais'],
        ['pendentes_uci', 'Doentes pendentes de vaga na UCI'], ['pendentes_enfermaria', 'Doentes pendentes de vaga na enfermaria'],
      ] }] },
      { id: 'transf_destino', titulo: 'Transferidos — serviço de destino', lista: { item: 'serviço', colunas: [['unidade', 'Serviço de destino', 'texto'], ['casos', 'N.º de doentes', 'numero']], max: 10 } },
      { id: 'avaliacoes', titulo: 'Avaliações realizadas', nota: 'O total de avaliações aparece no canto da secção.', grupos: [{ campos: [
        ['av_bu', 'Banco de Urgência (B.U.)'], ['av_bo', 'Bloco Operatório (B.O.)'], ['av_medicina', 'Sala de Medicina'], ['av_cirurgia', 'Sala de Cirurgia'], ['av_ortopedia', 'Sala de Ortopedia'],
      ] }] },
      { id: 'camas', titulo: 'Doentes por cama', nota: 'UCI principal (camas 1 a 8) e UCI intermédia (camas 9 a 16).', grade: {
        linhas: camas(1, 8, 'UCI principal').concat(camas(9, 16, 'UCI intermédia')), colunas: [['nome', 'Nome', 't'], ['idade', 'Idade', 'n'], ['diag', 'Diagnóstico (CID-10)', 't']] } },
      { id: 'ocorrencias', titulo: 'Ocorrências', textos: [['ocorrencias', 'Ocorrências do turno', 'Descreva as ocorrências do turno']] },
      { id: 'equipa_entra', titulo: 'Equipe que entra (turno seguinte)', textos: [['entra_especialista', 'Médico especialista'], ['entra_interno_1', 'Médico interno'], ['entra_medico_1', 'Médico'], ['entra_medico_2', 'Médico'], ['entra_medico_3', 'Médico'], ['entra_medico_4', 'Médico']] },
    ], somas: { falecidos: ['falecidos_menos48', 'falecidos_48mais'], avaliacoes: ['av_bu', 'av_bo', 'av_medicina', 'av_cirurgia', 'av_ortopedia'] },
    resumo: [['camas_ocupadas', 'Camas ocupadas'], ['ventilados', 'Ventilados'], ['internados', 'Internados'], ['transferidos', 'Transferidos'],
      ['falecidos_menos48', 'Falecidos < 48 h'], ['falecidos_48mais', 'Falecidos ≥ 48 h'], ['pendentes_uci', 'Pendentes vaga UCI'], ['pendentes_enfermaria', 'Pendentes vaga enfermaria'], ['avaliacoes', 'Avaliações']] },

    // ───────── Bloco e serviços de apoio ─────────
    { id: 'bloco_operatorio', ficha: 'Entrega de Banco do Bloco Operatório', cid: CID.bloco_operatorio, grupo: 'apoio', nome: 'Bloco Operatório', desc: 'Entrega de banco', secoes: [
      { id: 'equipa', titulo: 'Equipe em serviço', textos: [['equipe_n', 'Equipe n.º'], ['med_especialista', 'Médico especialista'], ['medico_2', 'Médico 2'], ['medico_3', 'Médico 3']] },
      { id: 'equipa_entra', titulo: 'Equipe que entra (turno seguinte)', textos: [['entra_especialista', 'Médico especialista'], ['entra_medico_2', 'Médico 2'], ['entra_medico_3', 'Médico 3']] },
      { id: 'casos', titulo: 'Registo de casos operados', nota: 'Um registo por doente operado.', lista: {
        item: 'caso operado', max: 40, conta: 'casos',
        colunas: [C.nome, C.idade, ['genero', 'Sexo', 'genero'], C.diagOp,
          ['carater', 'Carácter', 'escolha', [['urg', 'Urgente'], ['ele', 'Electivo']]],
          ['tecnica', 'Técnica anestésica', 'escolha', [['got', 'GOT · geral orotraqueal'], ['gev', 'GEV · geral endovenosa'], ['reg', 'REG · regional']]],
          ['especialidade', 'Especialidade', 'texto'],
          ['destino', 'Transferência / falecido', 'escolha', [['sala', 'Transf. sala'], ['uci', 'Transf. UCI'], ['falecido', 'Falecido']]]],
        contarEscolha: { carater: { urg: 'cir_urgentes', ele: 'cir_eletivas' }, tecnica: { got: 'an_got', gev: 'an_gev', reg: 'an_reg' }, destino: { sala: 'transf_sala', uci: 'transf_uci', falecido: 'falecidos' } },
      } },
    ], resumo: [['casos', 'Casos operados'], ['cir_urgentes', 'Urgentes'], ['cir_eletivas', 'Electivos'],
      ['an_got', 'GOT'], ['an_gev', 'GEV'], ['an_reg', 'REG'], ['transf_sala', 'Transf. sala'], ['transf_uci', 'Transf. UCI'], ['falecidos', 'Falecidos']] },
    { id: 'imagiologia', ficha: 'Resumo de Actividades de Banco da Imagiologia', grupo: 'apoio', nome: 'Imagiologia', desc: 'Raio X, ecografia e TC', secoes: [
      { id: 'pessoal', titulo: 'Pessoal de serviço', textos: [['med_especialista', 'Médico especialista'], ['med_interno_1', 'Médico interno'], ['tecnico_1', 'Técnico 1'], ['tecnico_2', 'Técnico 2']] },
      { id: 'exames', titulo: 'Exames realizados por serviço', nota: 'Ptes = pacientes. BU = Banco de Urgência. Preencha só o que houve.', grade: {
        linhas: IMAG_LINHAS,
        colunas: [['rx_p', 'Raio X · ptes', 'n'], ['rx_e', 'Raio X · exames', 'n'], ['eco_p', 'Ecografia · ptes', 'n'], ['eco_e', 'Ecografia · exames', 'n'], ['tc_p', 'TC · ptes', 'n'], ['tc_e', 'TC · exames', 'n']],
        // botões no formulário: mostram só as colunas de uma modalidade de cada vez ([prefixo da coluna, texto do botão])
        abas: [['Raio X', 'Raio X'], ['Ecografia', 'Ecografia'], ['TC', 'TAC']],
      } },
      { id: 'outros', titulo: 'Outros exames', grupos: [{ campos: [['ecg', 'Electrocardiograma (n.º de exames)']] }] },
      { id: 'outros_txt', titulo: 'Outros exames (especificar)', textos: [['outros_exames', 'Outros exames', 'Quais e quantos']] },
      { id: 'equipa_entra', titulo: 'Equipa que entra (turno seguinte)', textos: [['entra_medico_1', 'Médico 1'], ['entra_medico_2', 'Médico 2'], ['entra_tecnico', 'Técnico']] },
    ], somas: { total_exames: ['rx_e', 'eco_e', 'tc_e'], total_ptes: ['rx_p', 'eco_p', 'tc_p'] },
    resumo: [['total_exames', 'Total de exames'], ['rx_e', 'Raio X · exames'], ['eco_e', 'Ecografia · exames'], ['tc_e', 'TC · exames'], ['total_ptes', 'Pacientes'], ['ecg', 'Electrocardiogramas']] },
    { id: 'laboratorio', ficha: 'Relatório de Produtividade do Laboratório', grupo: 'apoio', nome: 'Laboratório', desc: 'Relatório de produtividade', secoes: LAB.map(([pre, titulo, exames], i) => ({ id: 'lab_' + pre, titulo: 'Exames realizados — ' + titulo,
      nota: i === 0 ? 'Por exame: Banco de Urgência e Internamento. O subtotal de cada área aparece no fim da tabela.' : undefined,
      grade: { totais: pre, linhas: exames, colunas: COL_BU_INT, extra: LAB_EXTRA } })).concat([
      { id: 'lab_out', titulo: 'Outros exames (especificar)', lista: { item: 'exame', max: 15, colunas: [['exame', 'Exame', 'texto'], ['bu', 'Banco de Urgência', 'numero'], ['int', 'Internamento', 'numero']], somar: { bu: 'out_bu', int: 'out_int' } } },
      { id: 'lab_pos', titulo: 'Exames positivos', grade: { totais: 'pos', linhas: LAB_POSITIVOS.map(([c, t]) => ['p_' + c, t]), colunas: COL_BU_INT } },
      { id: 'equipa', titulo: 'Técnicos em serviço', textos: [['tecnico_1', 'Técnico 1'], ['tecnico_2', 'Técnico 2'], ['tecnico_3', 'Técnico 3'], ['tecnico_4', 'Técnico 4'], ['tecnico_5', 'Técnico 5'], ['tecnico_6', 'Técnico 6'], ['supervisor', 'Supervisor(a)'], ['chefe_equipa', 'Chefe de equipa']] },
    ]), somas: { ex_bu: LAB_TOT.map((p) => p + '_bu'), ex_int: LAB_TOT.map((p) => p + '_int'), ex_total: LAB_TOT.map((p) => p + '_bu').concat(LAB_TOT.map((p) => p + '_int')), pos_total: ['pos_bu', 'pos_int'] },
    resumo: [['ex_total', 'Total geral de exames'], ['ex_bu', 'Banco de Urgência'], ['ex_int', 'Internamento'], ['pos_total', 'Total de positivos'],
      ['hem_bu', 'Hematologia (BU)'], ['bio_bu', 'Bioquímica (BU)'], ['par_bu', 'Parasitologia (BU)'], ['ser_bu', 'Serologia (BU)'], ['imu_bu', 'Imunologia (BU)']] },
    { id: 'hemoterapia', ficha: 'Estatística Diária da Hemoterapia', grupo: 'apoio', nome: 'Hemoterapia', desc: 'Estatística diária', secoes: [
      { id: 'doacoes', titulo: 'Doações', total: false, grupos: [{ campos: [
        ['dadores_inscritos', 'Dadores inscritos'], ['dadores_reprovados', 'Dadores reprovados'], ['dadores_aprovados', 'Dadores aprovados'],
        ['grupos_efetuados', 'Grupos sanguíneos efectuados'], ['bolsas_por_testar', 'Número de bolsas por testar'], ['sangue_colhido_ml', 'Quantidade de sangue colhido (ml)'],
      ] }] },
      { id: 'transfusoes', titulo: 'Transfusões', total: false, grupos: [{ campos: [
        ['pedidos_transf', 'Pedidos de transfusões'], ['transf_efetuadas', 'Transfusões efectuadas'], ['tr_eritrocitos', 'Concentrado de eritrócitos'],
        ['tr_plasma', 'Plasma fresco congelado'], ['tr_plaquetas', 'Concentrado de plaquetas'], ['tr_crio', 'Crioprecipitados'],
        ['provas_compat', 'Provas de compatibilidade'], ['sangue_consumido_ml', 'Quantidade de sangue consumido (ml)'],
      ] }] },
      { id: 'transf_servicos', titulo: 'Transfusões por serviços', nota: 'Por grupo sanguíneo e serviço.', grade: { totais: 'tps', linhas: gruposPor('tps'), colunas: HEMO_SERV } },
      { id: 'materiais', titulo: 'Materiais gastos', total: false, grupos: [{ campos: [['mat_bolsas', 'Bolsas'], ['mat_sistemas', 'Sistemas'], ['mat_tubos', 'Tubos']] }] },
      { id: 'testes_exist', titulo: 'Testes rápidos existentes', total: false, grupos: [{ campos: TESTES_RAP.map(([c, t]) => ['te_' + c, t]) }] },
      { id: 'doacoes_servicos', titulo: 'Doações por serviços', nota: 'Por grupo sanguíneo e serviço.', grade: { totais: 'dps', linhas: gruposPor('dps'), colunas: HEMO_SERV } },
      { id: 'existencia', titulo: 'Existência no banco de sangue (bolsas)', grupos: [{ campos: GRUPOS_SANG.map(([c, t]) => ['eb_' + c, t]) }] },
      { id: 'testes_real', titulo: 'Testes rápidos realizados', grade: { totais: 'trr', linhas: TESTES_RAP.map(([c, t]) => ['tr_' + c, t]), colunas: [['pos', 'Positivos', 'n'], ['neg', 'Negativos', 'n']] } },
      { id: 'ocorrencias', titulo: 'Ocorrências do turno', textos: [['ocorrencias', 'Ocorrências do turno', 'Descreva as ocorrências do turno']] },
      { id: 'tecnicos', titulo: 'Técnicos de serviço', lista: { item: 'técnico', max: 12, conta: 'tecnicos', colunas: [['tecnico', 'Técnico de serviço', 'texto']] } },
    ], somas: { transf_servicos: HEMO_SERV.map((c) => 'tps_' + c[0]), doacoes_servicos: HEMO_SERV.map((c) => 'dps_' + c[0]), existencia_bolsas: GRUPOS_SANG.map(([c]) => 'eb_' + c) },
    resumo: [['transf_efetuadas', 'Transfusões efectuadas'], ['pedidos_transf', 'Pedidos de transfusões'], ['dadores_aprovados', 'Dadores aprovados'], ['dadores_inscritos', 'Dadores inscritos'],
      ['tr_eritrocitos', 'Conc. eritrócitos'], ['tr_plasma', 'Plasma'], ['tr_plaquetas', 'Plaquetas'], ['existencia_bolsas', 'Bolsas em existência']] },
    { id: 'esterilizacao', ficha: 'Relatório Diário da Esterilização e Lavandaria', fichaSub: 'Esterilização e Lavandaria · Ficha de recolha de dados', grupo: 'apoio', nome: 'Esterilização e Lavandaria', desc: 'Material, compressas e roupa', secoes: [
      { id: 'movimentacao', titulo: 'Movimentação', textos: [['movimentacao', 'Movimentação']] },
      { id: 'equipa', titulo: 'Equipa que trabalhou no turno', textos: [['enf_chefe', 'Enfermeiro(a) chefe'], ['enfermeiros', 'Enfermeiros'], ['estagiarios', 'Estagiários'], ['sup_lavandaria', 'Supervisor da lavandaria']] },
      { id: 'equipa_entra', titulo: 'Equipa que entra', textos: [['entra_enf_chefe', 'Enfermeiro(a) chefe'], ['entra_enfermeiros', 'Enfermeiros'], ['entra_estagiarios', 'Estagiários'], ['entra_sup_lavandaria', 'Supervisor da lavandaria']] },
      { id: 'maquinas', titulo: 'Máquinas disponíveis na esterilização e lavandaria', nota: 'Quantidade de cada máquina disponível.', grupos: [{ campos: ESTER_MAQ.map(([c, t]) => ['maq_' + c, t]) }] },
      { id: 'compressas', titulo: 'Compressas: produção e distribuição', total: false, grupos: [
        { campos: [['rolos_gaze', 'Rolos de gaze movimentados']] },
        { rotulo: 'Compressas', campos: [['comp_produzidas', 'Produzidas'], ['comp_distribuidas', 'Distribuídas'], ['comp_remanescentes', 'Remanescentes']] },
        { rotulo: 'Turundas', campos: [['tur_produzidas', 'Produzidas'], ['tur_distribuidas', 'Distribuídas'], ['tur_remanescentes', 'Remanescentes']] },
      ] },
      { id: 'comp_servicos', titulo: 'Compressas distribuídas pelos serviços', grupos: [{ campos: ESTER_SERV.map(([c, t]) => ['cs_' + c, t]) }] },
      { id: 'caixas', titulo: 'Material esterilizado — caixas cirúrgicas', nota: 'Por caixa: Bloco operatório de urgência e electivo. Os totais são somados automaticamente.', grade: { totais: 'cx', linhas: ESTER_CAIXAS.map(([c, t]) => ['cx_' + c, t]), colunas: [['urg', 'Urgência', 'n'], ['ele', 'Electiva', 'n']] } },
      { id: 'kits', titulo: 'Caixas / kits de pinças especializadas', grupos: [{ campos: [['kit_peq_cirurgia', 'Pequena cirurgia'], ['kit_maxilo', 'Maxilo-facial'], ['kit_estomatologia', 'Estomatologia']] }] },
      { id: 'uci', titulo: 'UCI (cuidados intermédios e intensivos)', grupos: [{ campos: [['uci_traqueia', 'Traqueia'], ['uci_tubo', 'Tubo endotraqueal'], ['uci_ambu', 'Ambú'], ['uci_mascara', 'Máscara facial']] }] },
      { id: 'lavandaria', titulo: 'Lavandaria', total: false, grupos: [{ campos: [
        ['lencois', 'Lençóis movimentados'], ['leitos', 'Leitos servidos'], ['campos_cir', 'Campos cirúrgicos'], ['lapis_cir', 'Lápis cirúrgicos'], ['pro_pes', 'Pro-pés'],
        ['calcados', 'Calçados'], ['mantas', 'Mantas'], ['roupa_cir', 'Peças de roupa cirúrgica'], ['roupa_normal', 'Peças de roupa normais'],
        ['roupa_consertada', 'Peças de roupa consertadas'], ['roupa_rejeitada', 'Peças de roupa rejeitadas'], ['roupa_arrecadacao', 'Roupa na arrecadação'], ['cortinas', 'Cortinas']] }] },
      { id: 'intercorrencias', titulo: 'Intercorrências e assinatura', textos: [['intercorrencias', 'Intercorrências do turno', 'Descreva as intercorrências do turno'], ['chefe_servico', 'O(A) chefe do serviço'], ['recebeu', 'Equipa que entra (recebeu)']] },
    ], somas: { cx_total: ['cx_urg', 'cx_ele'], kits_total: ['kit_peq_cirurgia', 'kit_maxilo', 'kit_estomatologia'], uci_total: ['uci_traqueia', 'uci_tubo', 'uci_ambu', 'uci_mascara'],
      comp_servicos: ESTER_SERV.map(([c]) => 'cs_' + c), maq_total: ESTER_MAQ.map(([c]) => 'maq_' + c) },
    resumo: [['cx_total', 'Caixas cirúrgicas'], ['cx_urg', 'B.O. urgência'], ['cx_ele', 'B.O. electiva'], ['kits_total', 'Kits de pinças'], ['uci_total', 'Material UCI'],
      ['comp_produzidas', 'Compressas produzidas'], ['comp_servicos', 'Compressas distribuídas'], ['leitos', 'Leitos servidos']] },

    // ───────── Ambulatório ─────────
    { id: 'consulta_externa', ficha: 'Movimento Diário da Consulta Externa', grupo: 'ambulatorio', nome: 'Consulta Externa', desc: 'Movimento diário das consultas', diario: true, secoes: [
      { id: 'agendadas', titulo: 'Consultas agendadas no dia', total: false, grupos: [{ campos: [['agendadas', 'Consultas agendadas no dia']] }] },
      { id: 'especialidades', titulo: 'Movimento por especialidade', nota: 'Toque em «Adicionar médico», escolha a especialidade e indique os doentes atendidos (M / F).', grade: {
        linhas: CE_ESP, colunas: [['medico', 'Médico', 't'], ['m', 'M', 'n'], ['f', 'F', 'n']],
        // No formulário: «+ Adicionar médico» (especialidade, médico, M, F). Ao guardar, a lista fica em listas.especialidades
        // e os totais por especialidade continuam nas contagens/textos da grelha (<esp>_m, <esp>_f, <esp>_medico).
        comoLista: { item: 'médico', max: 40, colunas: [['esp', 'Especialidade', 'seleccao', CE_ESP], ['medico', 'Nome do médico', 'texto'], ['doentes_m', 'M', 'numero'], ['doentes_f', 'F', 'numero']] },
      } },
      { id: 'resumo_geral', titulo: 'Resumo geral do dia', nota: 'A consulta externa (total) vem da tabela acima; o total geral é somado automaticamente.', grupos: [{ campos: [['rg_fisioterapia', 'Fisioterapia'], ['rg_psicologia', 'Psicologia'], ['rg_nefrologia', 'Nefrologia'], ['rg_hospital_dia', 'Hospital de dia']] }] },
      { id: 'consultorios', titulo: 'Médicos nos consultórios', textos: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ['consultorio_' + n, 'Consultório ' + n]) },
      { id: 'sabado', titulo: 'Fim de semana — Sábado', nota: 'Só ao fim de semana: doutor(a) e número de doentes.', lista: { item: 'doutor(a)', max: 3, colunas: [['medico', 'Doutor(a) · Sábado', 'texto'], ['doentes', 'N.º de doentes', 'numero']], somar: { doentes: 'fds_sabado' } } },
      { id: 'domingo', titulo: 'Fim de semana — Domingo', lista: { item: 'doutor(a)', max: 3, colunas: [['medico', 'Doutor(a) · Domingo', 'texto'], ['doentes', 'N.º de doentes', 'numero']], somar: { doentes: 'fds_domingo' } } },
    ], somas: { total_geral: ['total', 'rg_fisioterapia', 'rg_psicologia', 'rg_nefrologia', 'rg_hospital_dia'] },
    resumo: [['total', 'Consulta externa (total)'], ['total_m', 'Masculino'], ['total_f', 'Feminino'], ['agendadas', 'Agendadas'], ['rg_fisioterapia', 'Fisioterapia'], ['rg_psicologia', 'Psicologia'], ['rg_nefrologia', 'Nefrologia'], ['rg_hospital_dia', 'Hospital de dia'], ['total_geral', 'Total geral']] },
    { id: 'fisioterapia', ficha: 'Movimento Diário da Fisioterapia', grupo: 'ambulatorio', nome: 'Fisioterapia', desc: 'Movimento diário', diario: true, secoes: [
      { id: 'responsavel', titulo: 'Fisioterapeuta responsável', textos: [['responsavel', 'Fisioterapeuta responsável']] },
      { id: 'internos', titulo: 'Doentes atendidos — internos', nota: 'Por serviço de origem.', grupos: [{ campos: FIS_INT.map(([c, t]) => ['int_' + c, t]) }] },
      { id: 'externos', titulo: 'Doentes atendidos — externos', nota: 'Por tipo de atendimento.', grupos: [{ campos: FIS_EXT.map(([c, t]) => ['ext_' + c, t]) }] },
      { id: 'profissionais', titulo: 'Resumo do dia', nota: 'Os totais de internos, externos e geral são somados automaticamente.', total: false, grupos: [{ campos: [['profissionais', 'N.º de profissionais em serviço']] }] },
    ], somas: { total_internos: FIS_INT.map(([c]) => 'int_' + c), total_externos: FIS_EXT.map(([c]) => 'ext_' + c), total_geral: FIS_INT.map(([c]) => 'int_' + c).concat(FIS_EXT.map(([c]) => 'ext_' + c)) },
    resumo: [['total_geral', 'Total geral de doentes'], ['total_internos', 'Internos'], ['total_externos', 'Externos'], ['profissionais', 'Profissionais em serviço']] },
    { id: 'psicologia', ficha: 'Movimento Diário da Psicologia e Neuropsicologia Clínica', cid: CID.psicologia, grupo: 'ambulatorio', nome: 'Psicologia e Neuropsicologia', desc: 'Movimento diário', diario: true, secoes: [
      { id: 'responsavel', titulo: 'Psicólogos', textos: [['responsavel', 'Psicólogo responsável'], ['gabinete', 'Psicólogos em gabinete']] },
      { id: 'internos', titulo: 'Doentes internos atendidos', nota: 'Por serviço de origem.', grupos: [{ campos: PSI_INT.map(([c, t]) => ['int_' + c, t]) }] },
      { id: 'externos', titulo: 'Doentes externos atendidos — por patologia', nota: 'Patologia e número de casos (até 25).', lista: { item: 'patologia', max: 25, colunas: [['patologia', 'Patologia (CID-10)', 'texto'], ['casos', 'N.º de casos', 'numero']], somar: { casos: 'total_externos' } } },
      { id: 'resumo_dia', titulo: 'Resumo do dia', nota: 'Os totais de internos, externos e geral são somados automaticamente.', total: false, grupos: [{ campos: [['psicologos', 'N.º de psicólogos em serviço']] }] },
    ], somas: { total_internos: PSI_INT.map(([c]) => 'int_' + c), total_geral: PSI_INT.map(([c]) => 'int_' + c).concat(['total_externos']) },
    resumo: [['total_geral', 'Total geral de doentes'], ['total_internos', 'Internos'], ['total_externos', 'Externos'], ['psicologos', 'Psicólogos em serviço']] },

    // ───────── Gestão ─────────
    { id: 'supervisao', ficha: 'Relatório da Supervisão das 24 Horas', cid: CID.supervisao, grupo: 'gestao', nome: 'Supervisão', desc: 'Relatório das 24 horas', secoes: [
      { id: 'supervisores', titulo: 'Supervisores em serviço', textos: [['sup_clinico', 'Supervisor clínico'], ['sup_enf_1', 'Supervisor de enfermagem 1'], ['sup_enf_2', 'Supervisor de enfermagem 2'], ['sup_enf_3', 'Supervisor de enfermagem 3']] },
      { id: 'atendidos', titulo: 'Pacientes atendidos', total: false, grupos: [
        { campos: [['total_atendidos', 'Total de atendidos']] },
        { rotulo: 'Por serviço / área', campos: [['obs_bu', 'Observados no Banco de Urgência'], ['at_medicina', 'Medicina'], ['at_cirurgia', 'Cirurgia'], ['at_maxilo', 'Maxilo-facial'],
          ['at_neurocirurgia', 'Neurocirurgia'], ['at_oftalmologia', 'Oftalmologia'], ['at_otorrino', 'Otorrinolaringologia'], ['at_ortotrauma', 'Ortotraumatologia'],
          ['at_consulta_externa', 'Consulta externa'], ['at_gabinete_utente', 'Gabinete do utente']] },
      ] },
      triagem('Observados por triagem de Manchester'),
      { id: 'transf_recebidas', titulo: 'Transferências recebidas', nota: 'O total de pacientes recebidos é a soma das quantidades.', lista: { item: 'transferência', max: 16,
        colunas: [['unidade', 'Unidade de origem', 'texto'], ['quant', 'Quant.', 'numero'], ['especialidade', 'Especialidade', 'texto']], somar: { quant: 'transf_recebidas' } } },
      { id: 'existencia', titulo: 'Existência de pacientes nos serviços', nota: 'Total, entrados e altas por serviço. «+ Vagas…» abre as vagas (camas) e as outras especialidades dessa linha.', grade: {
        totais: 'exi', linhas: SUP_EXIST,
        colunas: [['total', 'Total', 'n'], ['outras', 'Outras especialidades (enf. e cama)', 't'], ['entrados', 'Entrados', 'n'], ['altas', 'Altas', 'n'], ['vagas', 'Vagas (camas)', 't']],
        compacta: true, semTexto: ['BU de Medicina', 'Banco de Urgência (Trauma)'] } },  // no banco não há outras especialidades nem vagas
      lista('transf_efetuadas', 'Transferências efectuadas', 'transferência', [['destino', 'Destino', 'texto'], ['nome', 'Nome do paciente', 'texto'], C.idade, C.diag], 'transf_efetuadas', 'O total de pacientes transferidos é o n.º de linhas.', 10),
      { id: 'obitos', titulo: 'Óbitos — certificados e verificações', grade: { totais: 'ob', linhas: SUP_OBITOS, colunas: [['certif', 'Certif.', 'n'], ['verif', 'Verif.', 'n']] } },
      lista('graves', 'Pacientes graves nos serviços', 'paciente', [['servico', 'Serviço', 'texto'], ['cama', 'Quarto / cama', 'texto'], C.nome, C.idade, ['diag', 'Diagnóstico médico (CID-10)', 'texto']], 'graves', null, 11),
      { id: 'obs_turno', titulo: 'Intercorrências, altas a pedido, dificuldades e problemas', textos: [
        ['intercorrencias', 'Intercorrências', 'Descreva as intercorrências do turno'],
        ['altas_pedido', 'Observações de altas a pedido', 'Descreva as altas a pedido do turno'],
        ['dificuldades', 'Dificuldades', 'Descreva as dificuldades do turno'],
        ['problemas', 'Problemas', 'Descreva os problemas do turno']] },
      { id: 'material', titulo: 'Controlo de material dos serviços', nota: 'Quantidade (Qtd.) e estado de cada aparelho (ex.: bom, avariado, falta).', grade: {
        totais: 'mat', linhas: SUP_MATERIAL,
        colunas: [['esf_q', 'Esfigmomanóm. · Qtd.', 'n'], ['esf_e', 'Esfigmomanóm. · Estado', 't'], ['ter_q', 'Termómetro · Qtd.', 'n'], ['ter_e', 'Termómetro · Estado', 't'],
          ['oxi_q', 'Oxímetro · Qtd.', 'n'], ['oxi_e', 'Oxímetro · Estado', 't'], ['gli_q', 'Glicómetro · Qtd.', 'n'], ['gli_e', 'Glicómetro · Estado', 't']] } },
      { id: 'passagem', titulo: 'Passagem de turno', textos: [['recebe_clinico', 'Supervisor clínico que recebe o turno'], ['recebe_enf_1', 'Supervisor de enfermagem 1 que recebe o turno'],
        ['recebe_enf_2', 'Supervisor de enfermagem 2 que recebe o turno'], ['recebe_enf_3', 'Supervisor de enfermagem 3 que recebe o turno']] },
    ], somas: { tri_total: TRIAGEM, obitos_certif: ['ob_certif'], obitos_verif: ['ob_verif'], internados_total: ['exi_total'] },
    resumo: [['total_atendidos', 'Total de atendidos'], ['obs_bu', 'Observados no BU'], ['tri_total', 'Triagem de Manchester'], ['transf_recebidas', 'Transf. recebidas'],
      ['transf_efetuadas', 'Transf. efectuadas'], ['ob_certif', 'Óbitos certificados'], ['ob_verif', 'Verificações'], ['exi_total', 'Pacientes internados'], ['graves', 'Pacientes graves']] },
  ];

  window.URG_CLASSIF = [['calmo', 'Calmo'], ['moderado', 'Moderado'], ['movimentado', 'Movimentado'], ['agitado', 'Agitado'], ['critico', 'Crítico']];
  window.URG_CATEGORIAS = [
    ['medico_especialista', 'Médico especialista'], ['medico_interno', 'Médico interno'], ['medico_estagiario', 'Médico estagiário'],
    ['enfermeiro', 'Enfermeiro'], ['tecnico', 'Técnico'], ['supervisor', 'Supervisor'], ['outro', 'Outro'],
  ];

  // ── Funções comuns à página pública e à do administrador ──
  // Contadores que o utilizador preenche (secções "grupos"): [[código, rótulo, secção], ...]
  window.urgCampos = function (s) {
    const out = [];
    s.secoes.forEach((sec) => (sec.grupos || []).forEach((g) => g.campos.forEach((c) => out.push([c[0], c[1], sec.titulo]))));
    return out;
  };
  // Todas as contagens guardadas (contadores, grelhas e as calculadas das listas)
  window.urgTodasContagens = function (s) {
    const out = window.urgCampos(s).slice(), tem = (c) => out.some((x) => x[0] === c);
    const add = (c, t, sec) => { if (!tem(c)) out.push([c, t, sec]); };
    s.secoes.forEach((sec) => {
      if (sec.lista) {
        const L = sec.lista;
        if (L.conta) add(L.conta, sec.titulo, sec.titulo);
        Object.values(L.somar || {}).forEach((c) => add(c, sec.titulo, sec.titulo));
        Object.entries(L.contarEscolha || {}).forEach(([col, mapa]) => {
          const def = L.colunas.find((x) => x[0] === col);
          Object.entries(mapa).forEach(([v, c]) => { const o = def && def[3].find((x) => x[0] === v); add(c, (def ? def[1] + ': ' : '') + (o ? o[1] : v), sec.titulo); });
        });
      }
      if (sec.grade) {
        sec.grade.linhas.forEach((l) => sec.grade.colunas.forEach((col) => { if (col[2] === 'n' && col[0] !== 'idade') add(l[0] + '_' + col[0], l[1] + ' · ' + col[1], sec.titulo); }));
        sec.grade.colunas.forEach((col) => { if (col[2] === 'n' && col[0] !== 'idade') add((sec.grade.totais ? sec.grade.totais + '_' : '') + col[0], 'Total · ' + col[1], sec.titulo); });
      }
    });
    (s.resumo || []).forEach(([c, t]) => add(c, t, 'Resumo'));
    return out;
  };
  // Contagens calculadas a partir de listas e grelhas (e totais) — usadas ao enviar
  window.urgDerivadas = function (s, contagens, listas, textos) {
    const d = {};
    s.secoes.forEach((sec) => {
      const L = sec.lista;
      if (L) {
        const rows = (listas && listas[sec.id]) || [];
        if (L.conta) d[L.conta] = rows.length;
        Object.entries(L.somar || {}).forEach(([col, c]) => { d[c] = rows.reduce((a, r) => a + (Number(r[col]) || 0), 0); });
        Object.entries(L.contarEscolha || {}).forEach(([col, mapa]) => Object.entries(mapa).forEach(([v, c]) => { d[c] = rows.filter((r) => r[col] === v).length; }));
      }
      if (sec.grade) {
        const nums = sec.grade.colunas.filter((c) => c[2] === 'n' && c[0] !== 'idade');
        const ext = sec.grade.extra ? (listas && listas[sec.id]) || [] : [];
        nums.forEach((col) => { d[(sec.grade.totais ? sec.grade.totais + '_' : '') + col[0]] = sec.grade.linhas.reduce((a, l) => a + (Number(contagens[l[0] + '_' + col[0]]) || 0), 0) + ext.reduce((a, r) => a + (Number(r[col[0]]) || 0), 0); });
      }
    });
    if ('obs_m' in contagens || 'obs_f' in contagens) {
      if (window.urgCampos(s).some((c) => c[0] === 'obs_m') && !window.urgCampos(s).some((c) => c[0] === 'observados')) d.observados = (Number(contagens.obs_m) || 0) + (Number(contagens.obs_f) || 0);
    }
    if (s.id === 'consulta_externa') { const m = Number(d.m ?? contagens.m) || 0, f = Number(d.f ?? contagens.f) || 0; d.total_m = m; d.total_f = f; d.total = m + f; }
    Object.entries(s.somas || {}).forEach(([k, lista]) => { d[k] = lista.reduce((a, c) => a + (Number(d[c] ?? contagens[c]) || 0), 0); });
    return d;
  };
  // O código CID (ex.: 'S72.0') está nos intervalos recomendados do serviço?
  window.urgCidDoServico = function (s, cod) {
    if (!s || !s.cid) return true;
    const c3 = String(cod || '').slice(0, 3);
    return s.cid.some((r) => { const [a, b] = r.split('-'); return c3 >= a && c3 <= b; });
  };
  // Subtotal de uma secção de contadores (null se não tem)
  window.urgSubtotal = function (sec, val) {
    if (!sec.grupos || sec.total === false) return null;
    const grupos = sec.total === 'g0' ? [sec.grupos[0]] : sec.grupos;
    return grupos.reduce((a, g) => a + g.campos.reduce((b, c) => b + (val(c[0]) || 0), 0), 0);
  };
})();
