// ── ZELO — Pequena Cirurgia (Banco de Urgência): Lista de Controlo de Pacientes ──
// Ficha de recolha de dados igual ao modelo em papel: data, turno de 24 horas,
// enfermeiro(a) responsável e a lista dos pacientes (nome, idade, sexo,
// diagnóstico, procedimento e destino). O motor comum está em zelo_ficha.js.
// Firebase: registos/pequena_cirurgia/<AAAA-MM-DD>
// As linhas retiradas da lista continuam guardadas (ret=true) e podem ser repostas.
(function () {
  var DESTINOS = ['Alta', 'Bloco Operatório (B.O.)', 'Internamento', 'Transferência', 'Outro'];
  var FAIXAS = [['0–4 anos', 0, 4], ['5–14 anos', 5, 14], ['15–24 anos', 15, 24], ['25–44 anos', 25, 44], ['45–64 anos', 45, 64], ['65 ou mais', 65, 999]];
  function L(r, F) { return F.lista(r, 'pac'); }
  function nSexo(r, F, s) { return L(r, F).filter(function (x) { return x.sexo === s; }).length; }
  function nDest(r, F, d) { return L(r, F).filter(function (x) { return x.destino === d; }).length; }
  // Diagnósticos escritos de formas diferentes contam como um só (módulo comum ZeloDiag).
  function nomeDiag(t) { var s = String(t || '').trim(); if (!s) return ''; try { return window.ZeloDiag ? (window.ZeloDiag.normalizar(s) || s) : s; } catch (e) { return s; } }
  function contar(R, F, fn) {
    var g = {};
    R.regs.forEach(function (r) { L(r, F).forEach(function (x) { var k = fn(x); if (k) g[k] = (g[k] || 0) + 1; }); });
    return Object.keys(g).map(function (k) { return [k, g[k]]; });
  }

  window.ZELO_FICHA = {
    id: 'pequena_cirurgia', fb: 'registos/pequena_cirurgia', ficheiro: 'Pequena_Cirurgia_Controlo_Pacientes',
    titulo: 'Pequena Cirurgia — Lista de controlo de pacientes', tituloPdf: 'Lista de Controlo de Pacientes da Pequena Cirurgia',
    subPdf: 'Banco de Urgência · Direcção de Enfermagem · Supervisão',
    assinatura: 'O(A) Enfermeiro(a) responsável',
    listas: { proc: ['Sutura', 'Penso', 'Limpeza e desinfecção de ferida', 'Drenagem de abcesso', 'Desbridamento', 'Remoção de pontos', 'Imobilização gessada', 'Extracção de corpo estranho', 'Excisão de lesão', 'Algaliação'], dest_serv: ['Cirurgia', 'Ortotraumatologia', 'Neurocirurgia', 'Maxilo-facial', 'Medicina homem', 'Medicina mulher', 'Nefrologia', 'Cuidados intensivos', 'Cuidados intermédios', 'SO Homem', 'SO Mulher'] },
    seccoes: [
      { k: 'geral', tipo: 'pessoas', titulo: 'Dados do turno · 24 horas', campos: [{ k: 'enf', lbl: 'Enfermeiro(a) responsável', ph: 'Nome do(a) enfermeiro(a) responsável' }] },
      { k: 'pac', tipo: 'lista', titulo: 'Pacientes atendidos na pequena cirurgia', totalLbl: 'Total de pacientes', agruparPor: 'destino', lblItem: 'Destino',
        colunas: [{ k: 'nome', lbl: 'Nome do paciente' }, { k: 'idade', lbl: 'Idade', tipo: 'num' }, { k: 'sexo', lbl: 'Sexo', tipo: 'sel', opcoes: ['M', 'F'] },
          { k: 'diag', lbl: 'Diagnóstico', ph: 'Diagnóstico (pesquise no CID-10)' }, { k: 'proc', lbl: 'Procedimento', lista: 'proc' },
          { k: 'destino', lbl: 'Destino', tipo: 'sel', opcoes: DESTINOS }, { k: 'dserv', lbl: 'Serviço', ph: 'Se internado / transferido', lista: 'dest_serv' }] },
      { k: 'obs', tipo: 'texto', titulo: 'Observações', campos: [{ k: 'txt', lbl: 'Observações e intercorrências', linhas: 3, ph: 'Observações do turno' }] }
    ],
    barra: [
      { lbl: 'Pacientes', fn: function (r, F) { return L(r, F).length; } },
      { lbl: 'Masculino', fn: function (r, F) { return nSexo(r, F, 'M'); } },
      { lbl: 'Feminino', fn: function (r, F) { return nSexo(r, F, 'F'); } },
      { lbl: 'Altas', fn: function (r, F) { return nDest(r, F, 'Alta'); } }
    ],
    kpis: [
      { lbl: 'Pacientes atendidos', fn: function (r, F) { return L(r, F).length; } },
      { lbl: 'Masculino', fn: function (r, F) { return nSexo(r, F, 'M'); } },
      { lbl: 'Feminino', fn: function (r, F) { return nSexo(r, F, 'F'); } },
      { lbl: 'Altas', fn: function (r, F) { return nDest(r, F, 'Alta'); } },
      { lbl: 'Para o Bloco Operatório', fn: function (r, F) { return nDest(r, F, 'Bloco Operatório (B.O.)'); } },
      { lbl: 'Internamentos', fn: function (r, F) { return nDest(r, F, 'Internamento'); } },
      { lbl: 'Transferências', fn: function (r, F) { return nDest(r, F, 'Transferência'); } }
    ],
    porDia: { lbl: 'Pacientes atendidos', fn: function (r, F) { return L(r, F).length; } },
    graficos: [
      { sec: 'pac', titulo: 'Pacientes por destino', tipo: 'donut' },
      { sec: 'pac', titulo: 'Pacientes por sexo', tipo: 'donut', ordenar: false, dados: function (R, F) { return [['Masculino', R.soma(function (r) { return nSexo(r, F, 'M'); })], ['Feminino', R.soma(function (r) { return nSexo(r, F, 'F'); })]]; } },
      { sec: 'pac', titulo: 'Pacientes por faixa etária', ordenar: false, dados: function (R, F) {
        return FAIXAS.map(function (f) { return [f[0], R.soma(function (r) { return L(r, F).filter(function (x) { var i = x.idade; if (i === '' || i == null) return false; i = Number(i); return i >= f[1] && i <= f[2]; }).length; })]; });
      } },
      { sec: 'pac', titulo: 'Diagnósticos mais frequentes', dados: function (R, F) { return contar(R, F, function (x) { return nomeDiag(x.diag); }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 15); } },
      { sec: 'pac', titulo: 'Procedimentos realizados — todos, por nº de casos', dados: function (R, F) { return contar(R, F, function (x) { return String(x.proc || '').trim(); }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], 'pt'); }); } }
    ],
    avisos: function (r, F) {
      var a = [], l = L(r, F);
      var semSexo = l.filter(function (x) { return !x.sexo; }).length, semDest = l.filter(function (x) { return !x.destino; }).length;
      if (semSexo) a.push(semSexo + ' paciente(s) sem sexo indicado.');
      if (semDest) a.push(semDest + ' paciente(s) sem destino indicado.');
      var semServ = l.filter(function (x) { return (x.destino === 'Internamento' || x.destino === 'Transferência') && !String(x.dserv || '').trim(); }).length;
      if (semServ) a.push(semServ + ' internamento(s)/transferência(s) sem o serviço indicado.');
      return a;
    },
    historico: [
      { lbl: 'Enfermeiro(a) responsável', fn: function (r, F) { return F.v(r, 'geral', 'enf') || ''; } },
      { lbl: 'Pacientes', fn: function (r, F) { return L(r, F).length; } },
      { lbl: 'M', fn: function (r, F) { return nSexo(r, F, 'M'); } },
      { lbl: 'F', fn: function (r, F) { return nSexo(r, F, 'F'); } },
      { lbl: 'Altas', fn: function (r, F) { return nDest(r, F, 'Alta'); } },
      { lbl: 'B.O.', fn: function (r, F) { return nDest(r, F, 'Bloco Operatório (B.O.)'); } },
      { lbl: 'Internamentos', fn: function (r, F) { return nDest(r, F, 'Internamento'); } }
    ]
  };

  // Campo «Diagnóstico»: pesquisa no CID-10 completo (zelo_cid_busca.js), como
  // nas outras páginas. Marca o campo antes de a pesquisa o ler (fase de captura).
  document.addEventListener('focusin', function (e) {
    var t = e.target;
    if (t && t.tagName === 'INPUT' && /^pac\.[^.]+\.diag$/.test(t.getAttribute('data-p') || '') && !t.dataset.cidBusca) t.dataset.cidBusca = 'nome';
  }, true);
})();
