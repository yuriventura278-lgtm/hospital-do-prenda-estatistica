// ── ZELO — Esterilização e Lavandaria: Relatório Diário ──
// Ficha de recolha de dados (6 secções, como o formulário em papel). O motor comum
// está em zelo_ficha.js. Firebase: registos/lavandaria_esterilizacao/<AAAA-MM-DD>
(function () {
  function cmp(a) { return a.map(function (x) { return { k: x[0], lbl: x[1] }; }); }
  var BLOCO = cmp([['cir_geral', 'Caixa de cirurgia geral'], ['laparo', 'Caixa de laparotomia'], ['especial', 'Caixa especial (mini-cirurgia)'], ['orto_geral', 'Caixa geral de ortopedia'], ['grandes', 'Caixa de grandes fragmentos'],
    ['pequenos', 'Caixa de pequenos fragmentos'], ['alicate', 'Alicate ortocirúrgico'], ['parafusos', 'Caixa de parafusos'], ['rimer', 'Caixa de Rimer'], ['kunger', 'Caixa de Kunger'], ['coluna', 'Caixa de coluna'], ['mandibulas', 'Caixa de mandíbulas'],
    ['torax', 'Caixa de tórax'], ['terco', 'Caixa de terço médio'], ['bucomax', 'Caixa bucomaxilofacial'], ['biopsia', 'Caixa de biópsia'], ['amputacao', 'Caixa de amputação'], ['cranio', 'Caixa de craniotomia'], ['dhs', 'Caixa de DHS']]);
  function totBloco(r, F) { return F.total(r, 'bloco'); }
  function totKits(r, F) { return F.total(r, 'kits'); }
  function totUci(r, F) { return F.total(r, 'uci'); }
  window.ZELO_FICHA = {
    id: 'lavest', fb: 'registos/lavandaria_esterilizacao', ficheiro: 'Esterilizacao_Lavandaria',
    titulo: 'Esterilização e Lavandaria — Relatório diário', tituloPdf: 'Relatório Diário da Esterilização e Lavandaria', subPdf: 'Esterilização e Lavandaria',
    assinatura: 'O(A) Chefe do serviço',
    herdar: ['maq'],   // as máquinas disponíveis passam do último dia (sempre editáveis)
    seccoes: [
      { k: 'geral', tipo: 'pessoas', titulo: 'Dados gerais do turno', campos: [{ k: 'mov', lbl: 'Movimentação', ph: 'Movimentação do turno' }, { k: 'interc', lbl: 'Intercorrências', ph: 'Intercorrências do turno' }, { k: 'chefe', lbl: 'Chefe do serviço', ph: 'Nome do(a) chefe do serviço' }] },
      { k: 'eq', tipo: 'pessoas', titulo: 'Equipa que trabalhou no turno', colunas: 1, campos: [{ k: 'enf', lbl: 'Enfermeiros', longo: true }, { k: 'corix', lbl: 'Colaboradores da Corix', longo: true }, { k: 'sup', lbl: 'Supervisor da lavandaria' }] },
      { k: 'maq', tipo: 'numeros', estoque: true, titulo: 'Máquinas disponíveis na esterilização e lavandaria', lblItem: 'Máquina', cols: 4, extras: 1, extraPh: 'Outra máquina (escreva)', notaTopo: 'passam do último dia guardado',
        campos: cmp([['estufa', 'Estufa digital'], ['autoclave', 'Autoclave digital'], ['lavadora', 'Lavadora'], ['secadora', 'Secadora'], ['seladora', 'Seladora'], ['ferro', 'Ferro de engomar'], ['purif', 'Purificador de água'], ['compressor', 'Compressor de água'], ['costura', 'Máquina de costura'], ['carro', 'Carro de transporte e distribuição de roupa']]) },
      { k: 'cmp', tipo: 'numeros', titulo: 'Compressas: produção e distribuição', lblItem: 'Indicador', total: false, semNumero: true, cols: 5,
        campos: cmp([['rolos', 'Rolos de gaze movimentados'], ['prod', 'Compressas produzidas'], ['distr', 'Compressas distribuídas'], ['rem', 'Remanescente'], ['turundas', 'Turundas']]) },
      { k: 'dist', tipo: 'numeros', titulo: 'Compressas distribuídas pelos serviços', lblItem: 'Serviço', cols: 4, extras: 1, extraPh: 'Outro serviço (escreva)',
        campos: cmp([['bu', 'Banco de urgência'], ['med_h', 'Medicina homem'], ['med_m', 'Medicina mulher'], ['bo', 'Bloco operatório'], ['cirurgia', 'Cirurgia'], ['peq_cir', 'Pequena cirurgia'], ['ortotrauma', 'Ortotraumatologia'],
          ['neuro', 'Neurocirurgia'], ['nefro', 'Nefrologia'], ['estoma', 'Estomatologia'], ['maxilo', 'Maxilo-facial'], ['uci', 'UCI (cuidados intensivos)'], ['cuid_int', 'Cuidados intermédios'], ['ce', 'Consulta externa']]) },
      { k: 'mat', tipo: 'resumo', titulo: 'Material esterilizado — resumo', nota: 'Calculado sozinho a partir das três tabelas seguintes.', campos: [
        { lbl: 'Total de caixas cirúrgicas', fn: function (r, F) { return totBloco(r, F) + totKits(r, F) + totUci(r, F); } }, { lbl: 'Bloco operatório', fn: totBloco }, { lbl: 'Kits de pinças especializadas', fn: totKits }, { lbl: 'UCI (intermédios e intensivos)', fn: totUci }] },
      { k: 'bloco', tipo: 'numeros', titulo: 'Material esterilizado · Bloco operatório', lblItem: 'Caixa', cols: 4, extras: 1, extraPh: 'Outra caixa (escreva)', campos: BLOCO },
      { k: 'kits', tipo: 'numeros', titulo: 'Material esterilizado · Caixas / kits de pinças especializadas', lblItem: 'Serviço', cols: 4, extras: 1, extraPh: 'Outro serviço (escreva)', campos: cmp([['peq_cir', 'Pequena cirurgia'], ['maxilo', 'Maxilo-facial'], ['estoma', 'Estomatologia']]) },
      { k: 'uci', tipo: 'numeros', titulo: 'Material esterilizado · UCI (cuidados intermédios e intensivos)', lblItem: 'Material', cols: 4, extras: 1, extraPh: 'Outro material (escreva)', campos: cmp([['traqueia', 'Traqueia'], ['tubo', 'Tubo endotraqueal'], ['ambu', 'Ambú']]) },
      { k: 'lav', tipo: 'numeros', titulo: 'Lavandaria', lblItem: 'Indicador', total: false, semNumero: true, cols: 4, extras: 1, extraPh: 'Outro (escreva)',
        campos: cmp([['lencois', 'Lençóis movimentados'], ['leitos', 'Leitos servidos'], ['campos', 'Campos cirúrgicos'], ['lapis', 'Lápis cirúrgicos'], ['propes', 'Pro-pés'], ['roupa_cir', 'Peças de roupa cirúrgica'], ['roupa_pac', 'Peças de roupa dos pacientes na arrecadação']]) },
      { k: 'entra', tipo: 'pessoas', titulo: 'Equipa que entra', colunas: 1, campos: [{ k: 'enf', lbl: 'Enfermeiros', longo: true }, { k: 'corix', lbl: 'Colaboradores da Corix', longo: true }, { k: 'sup', lbl: 'Supervisor da lavandaria' }] }
    ],
    barra: [
      { lbl: 'Compressas produzidas', fn: function (r, F) { return F.num(F.v(r, 'cmp', 'prod')); } },
      { lbl: 'Distribuídas', fn: function (r, F) { return F.total(r, 'dist'); } },
      { lbl: 'Caixas esterilizadas', fn: function (r, F) { return totBloco(r, F) + totKits(r, F) + totUci(r, F); } },
      { lbl: 'Lençóis', fn: function (r, F) { return F.num(F.v(r, 'lav', 'lencois')); } }
    ],
    kpis: [
      { lbl: 'Compressas produzidas', fn: function (r, F) { return F.num(F.v(r, 'cmp', 'prod')); } },
      { lbl: 'Compressas distribuídas', fn: function (r, F) { return F.total(r, 'dist'); } },
      { lbl: 'Caixas esterilizadas', fn: function (r, F) { return totBloco(r, F) + totKits(r, F) + totUci(r, F); } },
      { lbl: 'Lençóis movimentados', fn: function (r, F) { return F.num(F.v(r, 'lav', 'lencois')); } },
      { lbl: 'Leitos servidos', fn: function (r, F) { return F.num(F.v(r, 'lav', 'leitos')); } },
      { lbl: 'Rolos de gaze', fn: function (r, F) { return F.num(F.v(r, 'cmp', 'rolos')); } }
    ],
    porDia: { lbl: 'Compressas produzidas', fn: function (r, F) { return F.num(F.v(r, 'cmp', 'prod')); } },
    graficos: [
      { sec: 'dist', titulo: 'Compressas distribuídas por serviço' },
      { sec: 'bloco', titulo: 'Caixas esterilizadas do bloco operatório' },
      { sec: 'mat', titulo: 'Material esterilizado por área', tipo: 'donut', ordenar: false, dados: function (R, F) { return [['Bloco operatório', R.soma(totBloco)], ['Kits de pinças', R.soma(totKits)], ['UCI', R.soma(totUci)]]; } },
      { sec: 'lav', titulo: 'Lavandaria' }
    ],
    avisos: function (r, F) {
      var a = [], d = F.num(F.v(r, 'cmp', 'distr')), t = F.total(r, 'dist');
      if (t && d && t !== d) a.push('Compressas distribuídas pelos serviços (' + t + ') ≠ compressas distribuídas indicadas (' + d + '). Confirme os números.');
      return a;
    },
    historico: [
      { lbl: 'Supervisor', fn: function (r, F) { return F.v(r, 'eq', 'sup') || ''; } },
      { lbl: 'Compressas produzidas', fn: function (r, F) { return F.num(F.v(r, 'cmp', 'prod')); } },
      { lbl: 'Distribuídas', fn: function (r, F) { return F.total(r, 'dist'); } },
      { lbl: 'Caixas', fn: function (r, F) { return totBloco(r, F) + totKits(r, F) + totUci(r, F); } },
      { lbl: 'Lençóis', fn: function (r, F) { return F.num(F.v(r, 'lav', 'lencois')); } },
      { lbl: 'Leitos', fn: function (r, F) { return F.num(F.v(r, 'lav', 'leitos')); } }
    ]
  };
})();
