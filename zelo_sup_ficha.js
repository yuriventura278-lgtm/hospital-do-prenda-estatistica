// ── ZELO — Supervisão do Hospital: Relatório da Supervisão das 24 Horas ──
// Ficha de recolha de dados (11 secções, como o formulário em papel). O motor comum
// está em zelo_ficha.js. Firebase: registos/supervisao_hospital/<AAAA-MM-DD>
(function () {
  var EST = ['Bom', 'Razoável', 'Avariado', 'Em falta'];
  var MAT = [['triagem', 'Triagem'], ['hdia', 'Hospital de dia'], ['so_h', 'S.O. Homem'], ['so_m', 'S.O. Mulher'], ['med_h', 'Medicina Homem'], ['orto', 'Ortopedia'], ['neuro', 'Neurocirurgia'], ['cuid_int', 'Cuidados intermédios'],
    ['medicina', 'Medicina'], ['maxilo', 'Maxilo-facial'], ['uci', 'UCI'], ['bloco_el', 'Bloco electivo'], ['cirurgia', 'Cirurgia'], ['nefro', 'Nefrologia']];
  var EQ = [['esf', 'Esfigmomanómetro'], ['ter', 'Termómetro'], ['oxi', 'Oxímetro'], ['gli', 'Glicómetro']];
  var matCols = []; EQ.forEach(function (e) { matCols.push({ k: e[0] + '_q', lbl: 'Qtd.', tipo: 'num', grupo: e[1] }, { k: e[0] + '_e', lbl: 'Estado', tipo: 'sel', opcoes: EST, grupo: e[1] }); });
  var SERVICOS = ['Banco de Urgência', 'Medicina', 'Medicina Homem', 'Medicina Mulher', 'Cirurgia', 'Pequena cirurgia', 'Maxilo-facial', 'Neurocirurgia', 'Ortopedia', 'Ortotraumatologia', 'Nefrologia', 'UCI (cuidados intensivos)', 'Cuidados intermédios', 'Bloco Operatório', 'Oftalmologia', 'Otorrinolaringologia', 'Consulta externa', 'Hospital de dia', 'Centro de Hemodiálise'];
  window.ZELO_FICHA = {
    id: 'suph', fb: 'registos/supervisao_hospital', ficheiro: 'Supervisao_Relatorio_24h',
    titulo: 'Supervisão do Hospital — Relatório das 24 horas', tituloPdf: 'Relatório da Supervisão das 24 Horas', subPdf: 'Supervisão do Hospital',
    listas: { serv: SERVICOS },
    herdar: [],
    seccoes: [
      { k: 'sup', tipo: 'pessoas', titulo: 'Supervisores em serviço', campos: [{ k: 'clin', lbl: 'Supervisor clínico' }, { k: 'enf1', lbl: 'Supervisor de enfermagem 1' }, { k: 'enf2', lbl: 'Supervisor de enfermagem 2' }, { k: 'enf3', lbl: 'Supervisor de enfermagem 3' }] },
      { k: 'aten', tipo: 'numeros', titulo: 'Pacientes atendidos', lblItem: 'Serviço / área', total: false, cols: 4, campos: [
        { k: 'total', lbl: 'Total de atendidos' }, { k: 'bu', lbl: 'Observados no Banco de Urgência' }, { k: 'medicina', lbl: 'Medicina' }, { k: 'cirurgia', lbl: 'Cirurgia' }, { k: 'maxilo', lbl: 'Maxilo-facial' }, { k: 'neuro', lbl: 'Neurocirurgia' },
        { k: 'oftalmo', lbl: 'Oftalmologia' }, { k: 'orl', lbl: 'Otorrinolaringologia' }, { k: 'ortotrauma', lbl: 'Ortotraumatologia' }, { k: 'ce', lbl: 'Consulta externa' }, { k: 'gab', lbl: 'Gabinete do utente' }] },
      { k: 'triagem', tipo: 'numeros', titulo: 'Observados por triagem de Manchester', lblItem: 'Cor', semNumero: true, cols: 5, campos: [{ k: 'vermelho', lbl: 'Vermelho' }, { k: 'laranja', lbl: 'Laranja' }, { k: 'amarelo', lbl: 'Amarelo' }, { k: 'verde', lbl: 'Verde' }, { k: 'azul', lbl: 'Azul' }] },
      { k: 'trec', tipo: 'lista', titulo: 'Transferências recebidas', totalLbl: 'Total de pacientes recebidos', totalCol: 'q', agruparPor: 'origem', lblItem: 'Unidade de origem',
        colunas: [{ k: 'origem', lbl: 'Unidade de origem' }, { k: 'q', lbl: 'Quant.', tipo: 'num' }, { k: 'esp', lbl: 'Especialidade', lista: 'serv' }] },
      { k: 'tef', tipo: 'lista', titulo: 'Transferências efectuadas', totalLbl: 'Total de pacientes transferidos', agruparPor: 'destino', lblItem: 'Destino',
        colunas: [{ k: 'destino', lbl: 'Destino' }, { k: 'nome', lbl: 'Nome do paciente' }, { k: 'idade', lbl: 'Idade', tipo: 'num' }, { k: 'diag', lbl: 'Diagnóstico' }] },
      { k: 'obitos', tipo: 'grelha', titulo: 'Óbitos · certificados e verificações', lblLinha: 'Serviço', colunas: [{ k: 'cert', lbl: 'Certif.', tipo: 'num' }, { k: 'verif', lbl: 'Verif.', tipo: 'num' }],
        linhas: [['bu', 'Banco de Urgência (B.U.)'], ['uci', 'Cuidados intensivos'], ['cuid_int', 'Cuidados intermédios'], ['neuro', 'Neurocirurgia'], ['cirurgia', 'Cirurgia'], ['peq_cir', 'Pequena cirurgia'], ['maxilo', 'Maxilo-facial'],
          ['med_h', 'Medicina homem'], ['med_m', 'Medicina mulher'], ['ortotrauma', 'Ortotraumatologia'], ['bo', 'Bloco Operatório (B.O.)'], ['nefro', 'Nefrologia'], ['hemod', 'Centro de Hemodiálise']].map(function (x) { return { k: x[0], lbl: x[1] }; }) },
      { k: 'exist', tipo: 'grelha', estoque: true, titulo: 'Existência de pacientes nos serviços', notaTopo: 'Total de pacientes internados: soma da coluna «Total»', lblLinha: 'Serviço', temGrupo: true, graficoCol: 'total',
        colunas: [{ k: 'total', lbl: 'Total', tipo: 'num' }, { k: 'outras', lbl: 'Pacientes de outras especialidades (enfermaria e cama)', ph: 'Enfermaria e cama' }, { k: 'entr', lbl: 'Entrados', tipo: 'num' }, { k: 'altas', lbl: 'Altas', tipo: 'num' }, { k: 'vagas', lbl: 'Vagas (especificar as camas)', ph: 'Camas' }],
        linhas: [{ k: 'bu_soh', lbl: 'SO Homem', grupo: 'Banco de Urgência' }, { k: 'bu_som', lbl: 'SO Mulher', grupo: 'Banco de Urgência' }, { k: 'bu_peq', lbl: 'Pequena cirurgia', grupo: 'Banco de Urgência' }, { k: 'bu_iso', lbl: 'Isolamento', grupo: 'Banco de Urgência' },
          { k: 'bo_el', lbl: 'Electiva', grupo: 'Bloco Operatório' }, { k: 'bo_em', lbl: 'Emergência', grupo: 'Bloco Operatório' }, { k: 'orto', lbl: 'Ortopedia' }, { k: 'neuro', lbl: 'Neurocirurgia' },
          { k: 'med_h', lbl: 'Homem', grupo: 'Medicina' }, { k: 'med_m', lbl: 'Mulher', grupo: 'Medicina' }, { k: 'cirurgia', lbl: 'Cirurgia' }, { k: 'c_int', lbl: 'Intermédios', grupo: 'Cuidados' }, { k: 'c_ins', lbl: 'Intensivos', grupo: 'Cuidados' },
          { k: 'nefro', lbl: 'Nefrologia' }, { k: 'maxilo', lbl: 'Maxilo-facial' }] },
      { k: 'graves', tipo: 'lista', titulo: 'Pacientes graves nos serviços', totalLbl: 'Total de pacientes graves', agruparPor: 'serv', lblItem: 'Serviço',
        colunas: [{ k: 'serv', lbl: 'Serviço', lista: 'serv' }, { k: 'cama', lbl: 'Quarto / cama' }, { k: 'nome', lbl: 'Nome' }, { k: 'idade', lbl: 'Idade', tipo: 'num' }, { k: 'diag', lbl: 'Diagnóstico médico' }] },
      { k: 'interc', tipo: 'texto', titulo: 'Intercorrências', campos: [{ k: 'txt', lbl: 'Intercorrências', linhas: 5, ph: 'Intercorrências das 24 horas' }] },
      { k: 'altas', tipo: 'texto', titulo: 'Altas a pedido, dificuldades e problemas', campos: [{ k: 'altas', lbl: 'Observações de altas a pedido' }, { k: 'dific', lbl: 'Dificuldades' }, { k: 'probl', lbl: 'Problemas' }] },
      { k: 'material', tipo: 'grelha', estoque: true, titulo: 'Controlo de material dos serviços', lblLinha: 'Serviço', graficoCol: 'esf_q', grupos: EQ.map(function (e) { return { lbl: e[1], n: 2 }; }), colunas: matCols,
        linhas: MAT.map(function (x) { return { k: x[0], lbl: x[1] }; }) },
      { k: 'turno', tipo: 'pessoas', titulo: 'Passagem de turno', campos: [{ k: 'clin', lbl: 'Supervisor clínico que recebe o turno' }, { k: 'enf1', lbl: 'Supervisor de enfermagem 1 que recebe o turno' }, { k: 'enf2', lbl: 'Supervisor de enfermagem 2 que recebe o turno' }, { k: 'enf3', lbl: 'Supervisor de enfermagem 3 que recebe o turno' }] }
    ],
    barra: [
      { lbl: 'Atendidos', fn: function (r, F) { return F.num(F.v(r, 'aten', 'total')); } },
      { lbl: 'Recebidos', fn: function (r, F) { return F.totalCol(r, 'trec', 'q'); } },
      { lbl: 'Transferidos', fn: function (r, F) { return F.linhas(r, 'tef'); } },
      { lbl: 'Óbitos', fn: function (r, F) { return F.totalCol(r, 'obitos', 'cert') + F.totalCol(r, 'obitos', 'verif'); } },
      { lbl: 'Internados', fn: function (r, F) { return F.totalCol(r, 'exist', 'total'); } }
    ],
    kpis: [
      { lbl: 'Pacientes atendidos', fn: function (r, F) { return F.num(F.v(r, 'aten', 'total')); } },
      { lbl: 'Observados no BU', fn: function (r, F) { return F.num(F.v(r, 'aten', 'bu')); } },
      { lbl: 'Transferências recebidas', fn: function (r, F) { return F.totalCol(r, 'trec', 'q'); } },
      { lbl: 'Transferências efectuadas', fn: function (r, F) { return F.linhas(r, 'tef'); } },
      { lbl: 'Óbitos', fn: function (r, F) { return F.totalCol(r, 'obitos', 'cert') + F.totalCol(r, 'obitos', 'verif'); } },
      { lbl: 'Pacientes graves', fn: function (r, F) { return F.linhas(r, 'graves'); } }
    ],
    porDia: { lbl: 'Pacientes atendidos', fn: function (r, F) { return F.num(F.v(r, 'aten', 'total')); } },
    graficos: [
      { sec: 'aten', titulo: 'Pacientes atendidos por serviço / área', dados: function (R, F) { return [['Observados no BU', 'bu'], ['Medicina', 'medicina'], ['Cirurgia', 'cirurgia'], ['Maxilo-facial', 'maxilo'], ['Neurocirurgia', 'neuro'], ['Oftalmologia', 'oftalmo'], ['Otorrinolaringologia', 'orl'], ['Ortotraumatologia', 'ortotrauma'], ['Consulta externa', 'ce'], ['Gabinete do utente', 'gab']].map(function (x) { return [x[0], R.soma(function (r) { return F.num(F.v(r, 'aten', x[1])); })]; }); } },
      { sec: 'triagem', titulo: 'Triagem de Manchester', tipo: 'donut', ordenar: false, cores: ['#D64545', '#F08C2E', '#F2C80F', '#2E9E5B', '#118DFF'] },
      { sec: 'obitos', titulo: 'Óbitos por serviço', dados: function (R, F) { return F.linhasDe('obitos').map(function (l) { return [l.lbl, R.soma(function (r) { var o = (r.obitos || {})[l.k] || {}; return F.num(o.cert) + F.num(o.verif); })]; }); } },
      { sec: 'exist', titulo: 'Existência de pacientes (total do período)' },
      { sec: 'trec', titulo: 'Transferências recebidas por unidade de origem' },
      { sec: 'graves', titulo: 'Pacientes graves por serviço' }
    ],
    avisos: function (r, F) {
      var a = [], t = F.num(F.v(r, 'aten', 'total')), tr = ['vermelho', 'laranja', 'amarelo', 'verde', 'azul'].reduce(function (s, k) { return s + F.num(F.v(r, 'triagem', k)); }, 0), bu = F.num(F.v(r, 'aten', 'bu'));
      if (tr && bu && tr !== bu) a.push('Triagem de Manchester (' + tr + ') ≠ observados no Banco de Urgência (' + bu + '). Confirme os números.');
      return a;
    },
    historico: [
      { lbl: 'Supervisor clínico', fn: function (r, F) { return F.v(r, 'sup', 'clin') || ''; } },
      { lbl: 'Atendidos', fn: function (r, F) { return F.num(F.v(r, 'aten', 'total')); } },
      { lbl: 'Recebidos', fn: function (r, F) { return F.totalCol(r, 'trec', 'q'); } },
      { lbl: 'Transferidos', fn: function (r, F) { return F.linhas(r, 'tef'); } },
      { lbl: 'Óbitos', fn: function (r, F) { return F.totalCol(r, 'obitos', 'cert') + F.totalCol(r, 'obitos', 'verif'); } },
      { lbl: 'Internados', fn: function (r, F) { return F.totalCol(r, 'exist', 'total'); } },
      { lbl: 'Graves', fn: function (r, F) { return F.linhas(r, 'graves'); } }
    ]
  };
})();
