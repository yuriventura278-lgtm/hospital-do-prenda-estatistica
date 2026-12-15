// ═══════════════════════════════════════════════════════════════════════
// zelo_sup_enf.js — Supervisão de Enfermagem (todos os serviços)
// Página: Supervisão do Hospital → menu «Supervisão de Enfermagem».
//
// Mostra a mesma Tabela de Supervisão das páginas de Procedimentos de
// Enfermagem (Tabela A por serviço, Tabela B BU/BO) e exporta o mesmo PDF,
// mas juntando os registos das 12 páginas de serviço (registos_enf/<slug>).
// Só lê — nunca grava nem apaga nada dos Procedimentos.
// A página «Procedimentos · Geral» não entra na soma (como no Painel),
// para não contar duas vezes o que foi registado nas páginas de serviço.
//
// As listas oficiais (CATEGORIES, ORDERED_PROCS, SUPERVISAO_*) e a construção
// do PDF são copiadas, sem alterações de desenho, de zelo_proc_modelo.js.
// ═══════════════════════════════════════════════════════════════════════
(function () {
  'use strict';

  // Página de Procedimentos → identificadores de serviço que ela grava.
  var PAGINAS = [
    { slug: 'banco_urgencia', nome: 'Banco Clínico', ids: ['banco_urg'] },
    { slug: 'banco_trauma', nome: 'Banco de Trauma', ids: ['banco_trauma'] },
    { slug: 'bloco_operatorio', nome: 'Bloco Operatório', ids: ['bloco_electiva', 'bloco_urgente'] },
    { slug: 'cirurgia', nome: 'Cirurgia Geral', ids: ['cirurgia'] },
    { slug: 'consulta_externa', nome: 'Consulta Externa', ids: ['consulta_ext'] },
    { slug: 'hospital_dia', nome: 'Hospital de Dia', ids: ['hosp_dia'] },
    { slug: 'maxilo_facial', nome: 'Maxilo-Facial', ids: ['maxilo'] },
    { slug: 'medicina_homem', nome: 'Medicina Homem', ids: ['med_homem'] },
    { slug: 'medicina_mulher', nome: 'Medicina Mulher', ids: ['med_mulher'] },
    { slug: 'nefrologia', nome: 'Nefrologia', ids: ['nefrologia'] },
    { slug: 'neurocirurgia', nome: 'Neurocirurgia', ids: ['neurocirurgia'] },
    { slug: 'ortopedia', nome: 'Ortopedia', ids: ['ortopedia'] },
    { slug: 'uci_intermedio', nome: 'UCI / Cuidados Intermédios', ids: ['cuid_intermedio', 'uci'] }
  ];

  // ── Copiado de zelo_proc_modelo.js (listas oficiais e PDF) ──
  const CATEGORIES = [
    { id:'medicacao',    label:'Medicação e Terapêutica',         color:'green',
      procs:['Medicação Oral','Injecção IM','Injecção IV','Injecção SC','Venoclise (Hidratação EV)','Nebulização','Medicação Rectal','Oxigenoterapia','Hidratação Via Oral / SRO','Hemotransfusão','Insulinoterapia'] },
    { id:'monitorizacao',label:'Monitorização e Avaliação',       color:'blue',
      procs:['Avaliação da TA','Controle da Temperatura','Glicemia Capilar','Electrocardiograma','Controle da Respiração','Controle do Pulso','Controle do Peso','Monitoramento da Dor','Balanço Hídrico'] },
    { id:'invasivos',    label:'Procedimentos Invasivos e Sondas',color:'purple',
      procs:['Canalização Venosa — Veia Periférica','Alimentação / SNG','Algaliação (Sonda Vesical)','Lavagem Gástrica','Aspiração de Secreções','Entubação Naso Gástrica','Lavagem Vesical','Abordagem da Veia Superficial','Cuidados c/ Abordagem Profunda','Abordagem de Veia Profunda','Retirada de Sonda Vesical','Remoção de Sonda Nasogástrica','Troca de Máscara de Oxigénio','Cuidados com Cateter Venoso Periférico','Cuidados com Cateter Venoso Central','Cuidados com Cateter Diálise','Higienização do Monitor de Diálise','Pensos do Cateter Central','Cuidados Orotraqueais','Canalização Fístula Artério Venosa','Remoção de Drenos'] },
    { id:'curativos',    label:'Curativos, Pensos e Cirurgia Menor',color:'warn',
      procs:['Penso e Curativo','Suturas','Aplicação de Gesso','Aplicação de Tala de Gesso','Tricotomia','Outros Actos de Pequena Cirurgia','Retirada de Pontos','Lavagem de Ouvidos','Remoção de Gesso','Remoção de Tala','Lavagem Vaginal','Extracção Dentária','Tratamento Dentário'] },
    { id:'higiene',      label:'Higiene, Conforto e Cuidados Gerais',color:'',
      procs:['Suporte Alimentar / Via Oral','Imobilização de Doentes','Banho na Cama','Mudança de Cúbito','Preparação de Cadáver','Prevenção de Escaras','Auxílio na Alimentação do Doente','Troca de Cardaço','Troca de Saco Colector de Urina'] },
    { id:'avaliacao',    label:'Triagem, Consultas e Análises',   color:'blue',
      procs:['Triagem Adulto','Análises Colhidas','Testagem Voluntária e Aconselhamento','Consulta ORL','Consulta Oftalmologia','Cuidados com os Olhos'] },
    { id:'gestao',       label:'Gestão do Doente',               color:'orange',
      procs:['Orientação do Doente na Admissão','Orientação do Doente na Alta','Arrumação dos Doentes','Transporte dos Doentes'] },
  ];

  const ORDERED_PROCS = [
    {proc:'Medicação Oral',                          catId:'medicacao'},
    {proc:'Injecção IM',                             catId:'medicacao'},
    {proc:'Injecção IV',                             catId:'medicacao'},
    {proc:'Injecção SC',                             catId:'medicacao'},
    {proc:'Avaliação da TA',                         catId:'monitorizacao'},
    {proc:'Canalização Venosa — Veia Periférica',    catId:'invasivos'},
    {proc:'Venoclise (Hidratação EV)',               catId:'medicacao'},
    {proc:'Nebulização',                             catId:'medicacao'},
    {proc:'Suporte Alimentar / Via Oral',            catId:'higiene'},
    {proc:'Medicação Rectal',                        catId:'medicacao'},
    {proc:'Oxigenoterapia',                          catId:'medicacao'},
    {proc:'Hidratação Via Oral / SRO',               catId:'medicacao'},
    {proc:'Alimentação / SNG',                       catId:'invasivos'},
    {proc:'Controle da Temperatura',                 catId:'monitorizacao'},
    {proc:'Glicemia Capilar',                        catId:'monitorizacao'},
    {proc:'Electrocardiograma',                      catId:'monitorizacao'},
    {proc:'Controle da Respiração',                  catId:'monitorizacao'},
    {proc:'Controle do Pulso',                       catId:'monitorizacao'},
    {proc:'Controle do Peso',                        catId:'monitorizacao'},
    {proc:'Imobilização de Doentes',                 catId:'higiene'},
    {proc:'Penso e Curativo',                        catId:'curativos'},
    {proc:'Algaliação (Sonda Vesical)',               catId:'invasivos'},
    {proc:'Lavagem Gástrica',                        catId:'invasivos'},
    {proc:'Hemotransfusão',                          catId:'medicacao'},
    {proc:'Aspiração de Secreções',                  catId:'invasivos'},
    {proc:'Entubação Naso Gástrica',                 catId:'invasivos'},
    {proc:'Suturas',                                 catId:'curativos'},
    {proc:'Lavagem Vesical',                         catId:'invasivos'},
    {proc:'Mudança de Cúbito',                       catId:'higiene'},
    {proc:'Aplicação de Gesso',                      catId:'curativos'},
    {proc:'Aplicação de Tala de Gesso',              catId:'curativos'},
    {proc:'Insulinoterapia',                         catId:'medicacao'},
    {proc:'Tricotomia',                              catId:'curativos'},
    {proc:'Banho na Cama',                           catId:'higiene'},
    {proc:'Outros Actos de Pequena Cirurgia',        catId:'curativos'},
    {proc:'Retirada de Pontos',                      catId:'curativos'},
    {proc:'Análises Colhidas',                       catId:'avaliacao'},
    {proc:'Triagem Adulto',                          catId:'avaliacao'},
    {proc:'Troca de Máscara de Oxigénio',            catId:'invasivos'},
    {proc:'Preparação de Cadáver',                   catId:'higiene'},
    {proc:'Abordagem da Veia Superficial',           catId:'invasivos'},
    {proc:'Cuidados c/ Abordagem Profunda',          catId:'invasivos'},
    {proc:'Abordagem de Veia Profunda',              catId:'invasivos'},
    {proc:'Retirada de Sonda Vesical',               catId:'invasivos'},
    {proc:'Remoção de Gesso',                        catId:'curativos'},
    {proc:'Remoção de Tala',                         catId:'curativos'},
    {proc:'Balanço Hídrico',                         catId:'monitorizacao'},
    {proc:'Prevenção de Escaras',                    catId:'higiene'},
    {proc:'Lavagem de Ouvidos',                      catId:'curativos'},
    {proc:'Remoção de Sonda Nasogástrica',           catId:'invasivos'},
    {proc:'Lavagem Vaginal',                         catId:'curativos'},
    {proc:'Extracção Dentária',                      catId:'curativos'},
    {proc:'Tratamento Dentário',                     catId:'curativos'},
    {proc:'Testagem Voluntária e Aconselhamento',    catId:'avaliacao'},
    {proc:'Consulta ORL',                            catId:'avaliacao'},
    {proc:'Consulta Oftalmologia',                   catId:'avaliacao'},
    {proc:'Cuidados com os Olhos',                   catId:'avaliacao'},
    {proc:'Auxílio na Alimentação do Doente',        catId:'higiene'},
    {proc:'Monitoramento da Dor',                    catId:'monitorizacao'},
    {proc:'Troca de Cardaço',                        catId:'higiene'},
    {proc:'Troca de Saco Colector de Urina',         catId:'higiene'},
    {proc:'Cuidados com Cateter Venoso Periférico',  catId:'invasivos'},
    {proc:'Cuidados com Cateter Venoso Central',     catId:'invasivos'},
    {proc:'Cuidados com Cateter Diálise',            catId:'invasivos'},
    {proc:'Higienização do Monitor de Diálise',      catId:'invasivos'},
    {proc:'Pensos do Cateter Central',               catId:'invasivos'},
    {proc:'Cuidados Orotraqueais',                   catId:'invasivos'},
    {proc:'Canalização Fístula Artério Venosa',      catId:'invasivos'},
    {proc:'Remoção de Drenos',                       catId:'invasivos'},
    {proc:'Orientação do Doente na Admissão',        catId:'gestao'},
    {proc:'Orientação do Doente na Alta',            catId:'gestao'},
    {proc:'Arrumação dos Doentes',                   catId:'gestao'},
    {proc:'Transporte dos Doentes',                  catId:'gestao'},
  ];

  var SUPERVISAO_COLS = [
    {label:'MED',      specId:'medicina'},
    {label:'ORT',      specId:'ortopedia'},
    {label:'MAX-F',    specId:'maxilo'},
    {label:'NEUROC',   specId:'neurocirurgia'},
    {label:'UROLO',    specId:null},
    {label:'CIRURGIA', specId:'cirurgia'},
    {label:'UCI',      specId:'uci'},
    {label:'UCM',      specId:'cuid_intermedio'},
    {label:'NEFROL',   specId:'nefrologia'}
  ];

  var SUPERVISAO_ALPHA_ORDER = [
    {label:'Abordagem da veia superficial',            idx:40},
    {label:'Abordagem de veia profunda',                idx:42},
    {label:'Algaliação (sonda vesical)',                idx:21},
    {label:'Alimentação / SNG',                         idx:12},
    {label:'Análises colhidas',                         idx:36},
    {label:'Aplicação de Gesso',                        idx:29},
    {label:'Aplicação de Tala de gesso',                idx:30},
    {label:'Arrumação do Doente',                       idx:71},
    {label:'Aspiração de Secreções',                    idx:24},
    {label:'Auxilio na alimentação do doente',          idx:57},
    {label:'Avaliação da TA',                           idx:4},
    {label:'Balanço Hídrico',                           idx:46},
    {label:'Banho na cama',                             idx:33},
    {label:'Canalização fistula Artério venosa',        idx:67},
    {label:'Canalização venosa - veia periférica',      idx:5},
    {label:'Consulta Oftalmologia',                     idx:55},
    {label:'Consulta ORL',                              idx:54},
    {label:'Controle da Temperatura',                   idx:13},
    {label:'Controle de Peso',                          idx:18},
    {label:'Controle de Pulso',                         idx:17},
    {label:'Controle de Respiração',                    idx:16},
    {label:'Cuidados c/ abordagem profunda',            idx:41},
    {label:'Cuidados com cateter de diálise',           idx:63},
    {label:'Cuidados com cateter venoso central',       idx:62},
    {label:'Cuidados com cateter venoso periférico',    idx:61},
    {label:'Cuidados com os Olhos',                     idx:56},
    {label:'Cuidados orotraqueais',                     idx:66},
    {label:'Electrocardiograma',                        idx:15},
    {label:'Entubação Naso Gástrica',                   idx:25},
    {label:'Extracção Dentária',                        idx:51},
    {label:'Glicemia Capilar',                          idx:14},
    {label:'Hemo Transfusão',                           idx:23},
    {label:'Hidratação via / SRO',                      idx:11},
    {label:'Higienização do monitor de diálise',        idx:64},
    {label:'Imobilização de Doentes',                   idx:19},
    {label:'Injecção IM',                               idx:1},
    {label:'Injecção IV',                               idx:2},
    {label:'Injecção SC',                               idx:3},
    {label:'Insulinoterapia',                           idx:31},
    {label:'Lavagem gástrica',                          idx:22},
    {label:'Lavagem vesical',                           idx:27},
    {label:'Lavagem de Ouvidos',                        idx:48},
    {label:'Lavagem Vaginal',                           idx:50},
    {label:'Medicação Oral',                            idx:0},
    {label:'Medicação Rectal',                          idx:9},
    {label:'Monitoramento da dor',                      idx:58},
    {label:'Mudança de decúbito',                       idx:28},
    {label:'Nebulização',                               idx:7},
    {label:'Orientação do doente na admissão',          idx:69},
    {label:'Orientação do doente na Alta',              idx:70},
    {label:'Outros Actos de Pequena Cirurgia',          idx:34},
    {label:'Oxigeno terapia',                           idx:10},
    {label:'Penso e curativo',                          idx:20},
    {label:'Pensos do cateter central',                 idx:65},
    {label:'Preparação de cadáver',                     idx:39},
    {label:'Prevenção de escaras',                      idx:47},
    {label:'Remoção de drenos',                         idx:68},
    {label:'Remoção de tala',                           idx:45},
    {label:'Retirada de pontos',                        idx:35},
    {label:'Remoção de Gesso',                          idx:44},
    {label:'Remoção de Sonda Nasogástrica',             idx:49},
    {label:'Retirada de sonda vesical',                 idx:43},
    {label:'Suporte Alimentar / via oral',              idx:8},
    {label:'Suturas',                                   idx:26},
    {label:'Testagem Voluntária e Aconselhamento',      idx:53},
    {label:'Transporte de doentes',                     idx:72},
    {label:'Tratamento Dentário',                       idx:52},
    {label:'Triagem Adulto',                            idx:37},
    {label:'Tricotomia',                                idx:32},
    {label:'Troca de cardaço',                          idx:59},
    {label:'Troca de mascara de oxigénio',              idx:38},
    {label:'Troca de saco colector de urina',           idx:60},
    {label:'Venoclise (Hidratação EV)',                 idx:6}
  ];

  var SRC_MAP = {
    'medicina': ['med_homem','med_mulher'],
    'bloco_op': ['bloco_urgente','bloco_electiva'],
    'banco_auto': ['banco_urg','banco_trauma']
  };

  function pKey(catId, proc) {
    return catId + '_' + proc.toLowerCase().replace(/[^a-z0-9]/g,'_').substring(0,35);
  }

  function exportSupervisaoPDF() {
    const m = document.getElementById('sup-month').value;
    if(!m){ showToast('Seleccione o mês'); return; }
    const { jsPDF } = window.jspdf;
    if(!jsPDF){ showToast('Biblioteca PDF não carregada'); return; }

    const [y, mo] = m.split('-');
    const last = new Date(+y, +mo, 0).getDate();
    const dates = datesInRange(`${m}-01`, `${m}-${String(last).padStart(2,'0')}`);
    const months = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
    const monthLabel = months[+mo-1] + ' ' + y;

    // ── Totais por serviço (colunas da Tabela A) ──
    var colTotals = SUPERVISAO_COLS.map(function(c){ return aggSpecTotalsForSup(c.specId, dates); });
    var hasDataA = colTotals.some(function(arr){ return arr.some(function(v){ return v>0; }); });

    // ── Totais BU / BO (Tabela B) ──
    var buTotals = aggSpecTotalsForSup('banco_auto', dates);
    var boTotals = aggSpecTotalsForSup('bloco_op', dates);
    var hasDataB = buTotals.some(function(v){return v>0;}) || boTotals.some(function(v){return v>0;});

    if(!hasDataA && !hasDataB){ showToast('Sem dados de procedimentos neste mês'); return; }

    // ── Linhas Tabela A (ordem alfabética oficial) ──
    var rowsA = [];
    var colSumsA = new Array(SUPERVISAO_COLS.length).fill(0);
    SUPERVISAO_ALPHA_ORDER.forEach(function(item) {
      var rowVals = colTotals.map(function(ct){ return ct[item.idx]; });
      var rowTotal = rowVals.reduce(function(a,b){return a+b;},0);
      rowVals.forEach(function(v,i){ colSumsA[i]+=v; });
      rowsA.push([item.label].concat(rowVals.map(String), [String(rowTotal)]));
    });
    var grandTotalA = colSumsA.reduce(function(a,b){return a+b;},0);
    rowsA.push(['TOTAL'].concat(colSumsA.map(String), [String(grandTotalA)]));

    // ── Linhas Tabela B (ordem oficial/canónica) ──
    var rowsB = [];
    var sumBU=0, sumBO=0, sumTot=0;
    ORDERED_PROCS.forEach(function(op, i) {
      var bu = buTotals[i], bo = boTotals[i], tot = bu+bo;
      sumBU+=bu; sumBO+=bo; sumTot+=tot;
      rowsB.push([op.proc, String(bu), String(bo), String(tot)]);
    });
    rowsB.push(['TOTAL', String(sumBU), String(sumBO), String(sumTot)]);

    // ── Construção do PDF (retrato compacto — as 74 linhas cabem numa única folha,
    //    tal como no documento Word oficial) ──
    var doc = ZeloPDF.padronizar(new window.jspdf.jsPDF({ orientation:'portrait', unit:'mm', format:'a4' }));
    var PW = doc.internal.pageSize.getWidth();
    var PH = doc.internal.pageSize.getHeight();
    var ML = 10, MR = 10, CW = PW - ML - MR;
    var now2 = new Date();
    var geradoEm = String(now2.getDate()).padStart(2,'0') + '/' + String(now2.getMonth()+1).padStart(2,'0') + '/' + now2.getFullYear()
      + ' ' + String(now2.getHours()).padStart(2,'0') + ':' + String(now2.getMinutes()).padStart(2,'0');

    function drawHeader(subtitle) {
      const __zeloTopo = ZeloPDF.cabecalhoCompacto(doc, ('Supervisão de Enfermagem — Mês: ' + monthLabel), [(subtitle)].filter(Boolean).join(' · ')); // modelo geral de PDF (zelo_pdf.js)
    }

    // Tabela A — por serviço
    drawHeader('TABELA A — SERVIÇOS');
    doc.setFontSize(7.5); doc.setFont('helvetica','bold'); doc.setTextColor(10,25,60);
    doc.text('Cuidados Prestados — por Serviço', ML, 18.5);
    doc.setTextColor(0);

    var colW0A = CW * 0.24;
    var colWRestA = (CW - colW0A) / (SUPERVISAO_COLS.length + 1);
    var colStylesA = { 0:{halign:'left', cellWidth:colW0A} };
    for(var i=1;i<=SUPERVISAO_COLS.length+1;i++){ colStylesA[i] = {halign:'center', cellWidth:colWRestA}; }

    doc.autoTable({
      startY: 20.5,
      head: [
        [{content:'Cuidados Prestados', rowSpan:2, styles:{valign:'middle'}}, {content:'Serviços', colSpan:SUPERVISAO_COLS.length+1, halign:'center'}],
        SUPERVISAO_COLS.map(function(c){return c.label;}).concat(['TOTAL'])
      ],
      body: rowsA,
      margin: {left:ML, right:MR, top:15, bottom:12},
      styles: {fontSize:6, cellPadding:0.5, lineColor:[200,210,230], lineWidth:0.1, overflow:'linebreak'},
      headStyles: {fillColor:[10,25,60], textColor:255, fontStyle:'bold', halign:'center', fontSize:6.3, cellPadding:0.8},
      columnStyles: colStylesA,
      alternateRowStyles: {fillColor:[243,247,255]},
      didParseCell: function(d) {
        if(d.row.section==='body' && d.row.index === rowsA.length - 1) {
          d.cell.styles.fontStyle = 'bold';
          d.cell.styles.fillColor = [10,25,60];
          d.cell.styles.textColor = [255,255,255];
        }
      },
      didDrawPage: function(d) {
        if(d.pageNumber > 1) drawHeader('TABELA A — SERVIÇOS (cont.)');
      }
    });

    // Nota Urologia
    var fyA = doc.lastAutoTable.finalY + 3;
    doc.setFontSize(5.5); doc.setFont('helvetica','italic'); doc.setTextColor(120);
    doc.text('Nota: o serviço de Urologia (UROLO) não existe nesta unidade — valores apresentados como 0.', ML, fyA);
    doc.setTextColor(0);

    // Tabela B — BU / BO
    doc.addPage('a4','portrait');
    drawHeader('TABELA B — BU / BO');
    doc.setFontSize(7.5); doc.setFont('helvetica','bold'); doc.setTextColor(10,25,60);
    doc.text('Cuidados Prestados — Banco de Urgência / Bloco Operatório', ML, 17.2);
    doc.setTextColor(0);
    doc.setFontSize(5.7); doc.setFont('helvetica','normal'); doc.setTextColor(90);
    doc.text('BU = Banco de Urgência   ·   BO = Bloco Operatório', ML, 19.6);
    doc.setTextColor(0);

    var colW0B = CW * 0.55;
    var colWRestB = (CW - colW0B) / 3;

    doc.autoTable({
      startY: 21.5,
      head: [
        [{content:'Cuidados Prestados', rowSpan:2, styles:{valign:'middle'}}, {content:'Serviços', colSpan:3, halign:'center'}],
        ['BU','BO','TOTAL']
      ],
      body: rowsB,
      margin: {left:ML, right:MR, top:15, bottom:12},
      styles: {fontSize:6, cellPadding:0.5, lineColor:[200,210,230], lineWidth:0.1, overflow:'linebreak'},
      headStyles: {fillColor:[10,25,60], textColor:255, fontStyle:'bold', halign:'center', fontSize:6.3, cellPadding:0.8},
      columnStyles: {
        0:{halign:'left', cellWidth:colW0B},
        1:{halign:'center', cellWidth:colWRestB},
        2:{halign:'center', cellWidth:colWRestB},
        3:{halign:'center', cellWidth:colWRestB}
      },
      alternateRowStyles: {fillColor:[243,247,255]},
      didParseCell: function(d) {
        if(d.row.section==='body' && d.row.index === rowsB.length - 1) {
          d.cell.styles.fontStyle = 'bold';
          d.cell.styles.fillColor = [10,25,60];
          d.cell.styles.textColor = [255,255,255];
        }
      },
      didDrawPage: function(d) {
        if(d.pageNumber > 1) drawHeader('TABELA B — BU / BO (cont.)');
      }
    });

    var fyB = doc.lastAutoTable.finalY + 3;
    doc.setFontSize(5.5); doc.setFont('helvetica','normal'); doc.setTextColor(120);
    doc.text('ZELO — ' + geradoEm, ML, fyB);
    doc.text('Total Geral (Tabela A): ' + grandTotalA + '  |  Total Geral (Tabela B): ' + sumTot, PW - MR, fyB, {align:'right'});
    if (sessionStorage.getItem('zeloNome')) doc.text('Documento exportado por: ' + sessionStorage.getItem('zeloNome'), PW/2, fyB, {align:'center'});
    doc.setTextColor(0);

    // Numeração de página em todas as páginas
    ZeloPDF.rodapeCompacto(doc); // modelo geral de PDF (zelo_pdf.js)

    doc.save('Supervisao_Enfermagem_Todos_Servicos_' + m + '.pdf');
    showToast('Tabela de Supervisão exportada — ' + monthLabel);
  }

  // ── Dados do mês (só em memória; lidos de novo ao abrir) ──
  var MES = {};          // 'AAAA-MM' → { porDia: {data: {specs}}, dias: {slug: n}, lidoEm, falhas: [] }
  var mesAtual = null;   // dados em uso pelo PDF

  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function datesInRange(de, ate) {
    var out = [], d = new Date(de + 'T00:00:00'), f = new Date(ate + 'T00:00:00');
    while (d <= f) { out.push(d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())); d.setDate(d.getDate() + 1); }
    return out;
  }
  function showToast(m) {
    var t = $('fs-toast'); if (!t) return;
    t.textContent = m; t.className = 'fs-toast on'; clearTimeout(t._t); t._t = setTimeout(function () { t.className = 'fs-toast'; }, 2800);
  }
  function mesDeHoje() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function num(v) { var n = parseInt(v, 10); return isNaN(n) ? 0 : n; }
  function el(lista, i) { if (!lista) return 0; return num(Array.isArray(lista) ? lista[i] : lista[i] != null ? lista[i] : lista[String(i)]); }

  // Um dia gravado por uma página de Procedimentos → { specs: { id: {dia, noite} } }.
  // Lê o formato completo (snapshot.raw.specs) e, se faltar, o resumo (snapshot.sub).
  function specsDoDia(snap, ids) {
    var out = {};
    if (!snap || typeof snap !== 'object') return out;
    var raw = snap.raw && snap.raw.specs, sub = snap.sub;
    ids.forEach(function (id) {
      if (raw && raw[id] && typeof raw[id] === 'object') { out[id] = { dia: raw[id].dia || {}, noite: raw[id].noite || {} }; return; }
      var esp = sub && sub[id]; if (!esp || typeof esp !== 'object') return;
      var cats = (esp.cats && typeof esp.cats === 'object') ? esp.cats : esp, dia = {}, noite = {};
      CATEGORIES.forEach(function (cat) {
        var c = cats[cat.id]; if (!c || typeof c !== 'object') return;
        cat.procs.forEach(function (proc, i) { var k = pKey(cat.id, proc); dia[k] = el(c.d, i); noite[k] = el(c.n, i); });
      });
      out[id] = { dia: dia, noite: noite };
    });
    return out;
  }
  function temValores(sp) {
    return !!sp && ['dia', 'noite'].some(function (t) { return Object.keys(sp[t] || {}).some(function (k) { return num(sp[t][k]) > 0; }); });
  }

  function esperarFirebase(ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function v() {
        if (window.__fbReady && typeof window.__fbGetRange === 'function') return res(true);
        if (Date.now() - t0 > (ms || 20000)) return res(false);
        setTimeout(v, 200);
      })();
    });
  }
  function comLimite(p, ms) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('tempo')); }, ms); })]); }

  async function carregarMes(m, forcar) {
    if (MES[m] && !forcar) return MES[m];
    var ok = await esperarFirebase();
    if (!ok) throw new Error('sem ligação');
    var ult = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), de = m + '-01', ate = m + '-' + pad(ult);
    var r = { porDia: {}, dias: {}, falhas: [], lidoEm: new Date() };
    var res = await Promise.all(PAGINAS.map(function (p) {
      return comLimite(window.__fbGetRange('registos_enf/' + p.slug, de, ate), 30000).then(function (v) { return { p: p, v: v || {} }; }, function () { return { p: p, erro: true }; });
    }));
    res.forEach(function (x) {
      if (x.erro) { r.falhas.push(x.p.nome); return; }
      var n = 0;
      Object.keys(x.v).forEach(function (d) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < de || d > ate) return;
        var specs = specsDoDia(x.v[d] && x.v[d].snapshot, x.p.ids), algum = false;
        Object.keys(specs).forEach(function (id) {
          var dia = r.porDia[d] = r.porDia[d] || { specs: {} };
          dia.specs[id] = specs[id]; if (temValores(specs[id])) algum = true;
        });
        if (algum) n++;
      });
      r.dias[x.p.slug] = n;
    });
    if (r.falhas.length === PAGINAS.length) throw new Error('sem ligação');
    MES[m] = r;
    return r;
  }

  // Igual à função das páginas de Procedimentos, mas lê os dados juntos do mês.
  function aggSpecTotalsForSup(specId, dates) {
    var totals = new Array(ORDERED_PROCS.length).fill(0);
    if (!specId || !mesAtual) return totals;
    var srcIds = SRC_MAP[specId] || [specId];
    dates.forEach(function (date) {
      var data = mesAtual.porDia[date]; if (!data) return;
      srcIds.forEach(function (srcId) {
        var spData = data.specs[srcId]; if (!spData) return;
        ORDERED_PROCS.forEach(function (op, i) {
          var sk = pKey(op.catId, op.proc);
          totals[i] += num(spData.dia && spData.dia[sk]) + num(spData.noite && spData.noite[sk]);
        });
      });
    });
    return totals;
  }

  // ── Ecrã ──
  function datasDoMes(m) { var ult = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); return datesInRange(m + '-01', m + '-' + pad(ult)); }
  function desenhar(m, r) {
    var out = $('se-corpo'); if (!out) return;
    var dates = datasDoMes(m);
    var colT = SUPERVISAO_COLS.map(function (c) { return aggSpecTotalsForSup(c.specId, dates); });
    var bu = aggSpecTotalsForSup('banco_auto', dates), bo = aggSpecTotalsForSup('bloco_op', dates);
    var somaA = SUPERVISAO_COLS.map(function (_, i) { return colT[i].reduce(function (a, v) { return a + v; }, 0); });
    var totA = somaA.reduce(function (a, v) { return a + v; }, 0);
    var totBU = bu.reduce(function (a, v) { return a + v; }, 0), totBO = bo.reduce(function (a, v) { return a + v; }, 0);
    var h = '';
    // Cobertura: dias com registo por página de serviço
    h += '<section class="fs-sec"><header class="fs-sh"><i>1</i><h3>Dias com registo no mês</h3><small>por página de Procedimentos</small></header><div class="fs-corpo"><div class="se-cob">' +
      PAGINAS.map(function (p) { var n = r.dias[p.slug]; var falhou = r.falhas.indexOf(p.nome) >= 0; return '<span class="se-chip' + (falhou ? ' erro' : !n ? ' vazio' : '') + '"><b>' + esc(p.nome) + '</b> ' + (falhou ? 'não foi possível ler' : n + ' dia(s)') + '</span>'; }).join('') +
      '</div>' + (r.falhas.length ? '<p class="fs-nota">Alguns serviços não foram lidos (rede). Os totais podem estar incompletos — use «Actualizar».</p>' : '') + '</div></section>';
    // Tabela A
    h += '<section class="fs-sec"><header class="fs-sh"><i>A</i><h3>Tabela A — Cuidados prestados por serviço</h3><small>total: ' + totA + '</small></header><div class="fs-corpo"><div class="fs-wrap"><table class="fs-t se-t"><thead><tr><th>Cuidados prestados</th>' +
      SUPERVISAO_COLS.map(function (c) { return '<th class="c">' + esc(c.label) + '</th>'; }).join('') + '<th class="c">TOTAL</th></tr></thead><tbody>' +
      SUPERVISAO_ALPHA_ORDER.map(function (it) {
        var vals = colT.map(function (ct) { return ct[it.idx]; }), t = vals.reduce(function (a, v) { return a + v; }, 0);
        return '<tr' + (t ? '' : ' class="se-zero"') + '><td>' + esc(it.label) + '</td>' + vals.map(function (v) { return '<td class="c">' + v + '</td>'; }).join('') + '<td class="c"><b>' + t + '</b></td></tr>';
      }).join('') + '</tbody><tfoot><tr><td>TOTAL</td>' + somaA.map(function (v) { return '<td class="c">' + v + '</td>'; }).join('') + '<td class="c">' + totA + '</td></tr></tfoot></table></div>' +
      '<p class="fs-nota">MED = Medicina Homem + Medicina Mulher. UCM = Cuidados Intermédios. UROLO não existe nesta unidade (sempre 0).</p></div></section>';
    // Tabela B
    h += '<section class="fs-sec"><header class="fs-sh"><i>B</i><h3>Tabela B — Banco de Urgência / Bloco Operatório</h3><small>total: ' + (totBU + totBO) + '</small></header><div class="fs-corpo"><div class="fs-wrap"><table class="fs-t se-t"><thead><tr><th>Cuidados prestados</th><th class="c">BU</th><th class="c">BO</th><th class="c">TOTAL</th></tr></thead><tbody>' +
      ORDERED_PROCS.map(function (op, i) { var t = bu[i] + bo[i]; return '<tr' + (t ? '' : ' class="se-zero"') + '><td>' + esc(op.proc) + '</td><td class="c">' + bu[i] + '</td><td class="c">' + bo[i] + '</td><td class="c"><b>' + t + '</b></td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>TOTAL</td><td class="c">' + totBU + '</td><td class="c">' + totBO + '</td><td class="c">' + (totBU + totBO) + '</td></tr></tfoot></table></div>' +
      '<p class="fs-nota">BO = Bloco Operatório (urgente + electiva).</p></div></section>';
    out.innerHTML = h;
  }

  var pedido = 0;
  async function mostrar(forcar) {
    var inp = $('sup-month'), m = (inp && inp.value) || mesDeHoje(), meu = ++pedido;
    var est = $('se-estado'), out = $('se-corpo');
    if (est) est.textContent = 'A ler os registos dos Procedimentos…';
    if (out && !MES[m]) out.innerHTML = '<p class="fs-vazio">A carregar…</p>';
    try {
      var r = await carregarMes(m, forcar);
      if (meu !== pedido) return;
      mesAtual = r; desenhar(m, r);
      if (est) est.textContent = 'Lido às ' + pad(r.lidoEm.getHours()) + ':' + pad(r.lidoEm.getMinutes()) + ' · ' + Object.keys(r.porDia).length + ' dia(s) com registos';
    } catch (e) {
      if (meu !== pedido) return;
      if (est) est.textContent = '';
      if (out) out.innerHTML = '<div class="fs-vazio">Não foi possível ler os registos dos Procedimentos (sem ligação). <button type="button" class="fs-btn" data-se="repetir">Tentar de novo</button></div>';
    }
  }
  async function exportar() {
    var inp = $('sup-month'); if (!inp || !inp.value) { showToast('Seleccione o mês'); return; }
    var m = inp.value;
    try { mesAtual = await carregarMes(m); } catch (e) { showToast('Sem ligação — não foi possível ler os Procedimentos'); return; }
    var ok = function () { return window.jspdf && window.jspdf.jsPDF && typeof window.jspdf.jsPDF.API.autoTable === 'function' && window.ZeloPDF; };
    if (!ok() && window.ZeloPdfTardio && window.ZeloPdfTardio.carregar) { try { await window.ZeloPdfTardio.carregar(); } catch (e) {} }
    if (!ok()) { showToast('O gerador de PDF não carregou. Verifique a ligação e tente de novo.'); return; }
    try { exportSupervisaoPDF(); } catch (e) { console.warn('ZELO supervisão de enfermagem', e); showToast('Não foi possível criar o PDF'); }
  }

  function ligar() {
    var sec = $('vista-supenf'); if (!sec) return;
    var inp = $('sup-month'); if (inp && !inp.value) inp.value = mesDeHoje();
    sec.addEventListener('click', function (e) {
      var b = e.target.closest('[data-se]'); if (!b) return;
      var a = b.dataset.se;
      if (a === 'pdf') exportar(); else if (a === 'actualizar' || a === 'repetir') mostrar(true);
    });
    if (inp) inp.addEventListener('change', function () { mostrar(false); });
    // Lê quando a vista aparece (menu ou regresso à última vista aberta).
    var visto = false;
    function verificar() { if (!sec.hidden && !visto) { visto = true; mostrar(false); } if (sec.hidden) visto = false; }
    new MutationObserver(verificar).observe(sec, { attributes: true, attributeFilter: ['hidden'] });
    verificar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();

  window.ZeloSupEnf = { mostrar: mostrar, exportar: exportar, _dados: function () { return MES; } };
})();
