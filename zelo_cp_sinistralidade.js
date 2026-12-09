// ── ZELO — Controlo de Pacientes · Pequena Cirurgia: danos e sinistralidade ──
// Só carregado na página da Pequena Cirurgia.
// • Bloco «Sinistralidade» no registo do doente (a seguir a «Observação») e em
//   «Atualizar dados»: tipo de ocorrência (obrigatório no registo), vítima e
//   veículo (acidente de viação), tipos de lesão / danos (vários), mecanismo,
//   local, data e hora da ocorrência, suspeita de álcool e bairro / município.
// • Guardado no doente em campos simples (sincronizam campo a campo):
//   sinTipo, sinTipoOutro, sinVitima, sinVeiculo, sinLesoes ("a; b"),
//   sinMecanismo, sinLocal, sinData, sinAlcool, sinBairro. Nada é apagado.
// • Relatório (ecrã e PDF): por tipo de ocorrência (género e faixa etária),
//   tipos de lesão, acidentes de viação (vítima × veículo), local, mecanismo e
//   álcool. Doentes antigos contam como «sem dados de sinistralidade».
(function () {
  if (window.__zeloCpSin) return;
  window.__zeloCpSin = true;

  var TIPOS = ['Acidente de viação', 'Agressão física', 'Agressão com arma branca', 'Agressão com arma de fogo', 'Violência doméstica', 'Violência sexual',
    'Queda do mesmo nível', 'Queda de altura', 'Acidente de trabalho', 'Acidente doméstico', 'Acidente escolar', 'Acidente desportivo',
    'Mordedura de animal', 'Mordedura de cobra', 'Picada de insecto / escorpião', 'Queimadura', 'Electrocussão', 'Afogamento / quase afogamento',
    'Intoxicação / envenenamento', 'Lesão auto-infligida', 'Desabamento / soterramento', 'Explosão', 'Corpo estranho', 'Outro', 'Não traumático'];
  var LESOES = ['Ferida incisa', 'Ferida contusa', 'Ferida lacerada', 'Ferida perfurante', 'Escoriação', 'Contusão / hematoma', 'Fractura', 'Entorse',
    'Luxação', 'Queimadura', 'Mordedura', 'Amputação / esfacelo', 'Traumatismo craniano', 'Corpo estranho', 'Abcesso / infecção', 'Outra'];
  var VITIMA = ['Condutor', 'Passageiro', 'Peão'];
  var VEICULO = ['Automóvel', 'Motorizada', 'Bicicleta', 'Táxi (candongueiro)', 'Camião / autocarro', 'Outro'];
  var MECANISMO = ['Objecto cortante', 'Objecto contundente', 'Objecto perfurante', 'Arma de fogo', 'Vidro', 'Fogo / líquido quente', 'Produto químico', 'Electricidade', 'Animal', 'Veículo', 'Outro'];
  var LOCAL = ['Via pública', 'Casa', 'Trabalho', 'Escola', 'Mercado', 'Local de desporto', 'Outro'];
  var ALCOOL = ['Sim', 'Não', 'Desconhecido'];
  var CAMPOS = ['sinTipo', 'sinTipoOutro', 'sinVitima', 'sinVeiculo', 'sinLesoes', 'sinMecanismo', 'sinLocal', 'sinData', 'sinAlcool', 'sinBairro'];
  var VIACAO = 'Acidente de viação', NAO_TRAUM = 'Não traumático';
  var FX = [['0–14', 0, 14], ['15–24', 15, 24], ['25–44', 25, 44], ['45–64', 45, 64], ['65+', 65, 999]];

  var est = { f: vazio(), e: vazio() };
  function vazio() { var o = {}; CAMPOS.forEach(function (k) { o[k] = ''; }); return o; }
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function pacientes() { try { return (typeof data !== 'undefined' && data && Array.isArray(data.patients)) ? data.patients : []; } catch (e) { return []; } }
  function lista(t) { return String(t || '').split(';').map(function (s) { return s.trim(); }).filter(Boolean); }
  function aviso(m, t) { try { if (typeof showFeedback === 'function') showFeedback(m, t || 'error'); } catch (e) {} }

  // ── Bloco no formulário ──
  function chips(k, campo, ops, multi) {
    var v = est[k][campo], sel = multi ? lista(v) : [v];
    return '<div class="cps-chips">' + ops.map(function (o) {
      var on = sel.indexOf(o) >= 0;
      return '<button type="button" class="cps-c' + (on ? ' on' : '') + '" data-sin="' + campo + '" data-v="' + esc(o) + '"' + (multi ? ' data-multi="1"' : '') + ' aria-pressed="' + on + '">' + esc(o) + '</button>';
    }).join('') + '</div>';
  }
  function lbl(t, obrig) { return '<div class="cps-l">' + t + (obrig ? ' <i>*</i>' : '') + '</div>'; }
  function desenhar(k) {
    var box = $(k + 'SinCorpo'); if (!box) return;
    var e = est[k], traum = e.sinTipo !== NAO_TRAUM;
    var h = lbl('Tipo de ocorrência', k === 'f') + chips(k, 'sinTipo', TIPOS) +
      (e.sinTipo === 'Outro' ? '<input type="text" class="cps-in" data-sin-txt="sinTipoOutro" placeholder="Qual? (opcional)" value="' + esc(e.sinTipoOutro) + '">' : '') +
      '<div class="cps-msg" id="' + k + 'SinMsg"></div>';
    if (e.sinTipo === VIACAO) h += '<div class="cps-sub">' + lbl('Acidente de viação — a vítima era') + chips(k, 'sinVitima', VITIMA) + lbl('Veículo') + chips(k, 'sinVeiculo', VEICULO) + '</div>';
    if (traum) {
      h += lbl('Tipo de lesão / danos — pode escolher vários') + chips(k, 'sinLesoes', LESOES, true) +
        lbl('Mecanismo da lesão') + chips(k, 'sinMecanismo', MECANISMO) +
        lbl('Local da ocorrência') + chips(k, 'sinLocal', LOCAL) +
        '<div class="cps-g3"><div>' + lbl('Data e hora da ocorrência') + '<input type="datetime-local" class="cps-in" data-sin-txt="sinData" value="' + esc(e.sinData) + '"></div>' +
        '<div>' + lbl('Suspeita de álcool') + chips(k, 'sinAlcool', ALCOOL) + '</div>' +
        '<div>' + lbl('Bairro / município (opcional)') + '<input type="text" class="cps-in" data-sin-txt="sinBairro" placeholder="Ex.: Prenda, Luanda" value="' + esc(e.sinBairro) + '"></div></div>';
    }
    box.innerHTML = h;
  }
  function ligarBox(k, box) {
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-sin]'); if (!b) return;
      var c = b.getAttribute('data-sin'), v = b.getAttribute('data-v'), e = est[k];
      if (b.hasAttribute('data-multi')) { var l = lista(e[c]), i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v); e[c] = l.join('; '); }
      else e[c] = e[c] === v ? '' : v;
      if (c === 'sinTipo') {
        if (e.sinTipo !== VIACAO) { e.sinVitima = ''; e.sinVeiculo = ''; }
        if (e.sinTipo !== 'Outro') e.sinTipoOutro = '';
        if (e.sinTipo === NAO_TRAUM) { ['sinLesoes', 'sinMecanismo', 'sinLocal', 'sinData', 'sinAlcool', 'sinBairro'].forEach(function (x) { e[x] = ''; }); }
        box.closest('.cps-bloco').classList.remove('erro');
      }
      desenhar(k);
    });
    box.addEventListener('input', function (ev) { var t = ev.target.getAttribute && ev.target.getAttribute('data-sin-txt'); if (t) est[k][t] = ev.target.value; });
    box.addEventListener('change', function (ev) { var t = ev.target.getAttribute && ev.target.getAttribute('data-sin-txt'); if (t) est[k][t] = ev.target.value; });
  }
  function montarNovo() {
    if ($('fSinCorpo')) return true;
    var wrap = $('cpv-wrap'), obs = null;
    if (wrap) obs = [].filter.call(wrap.querySelectorAll('.cpv-bl'), function (s) { return s.getAttribute('data-b') === '2'; })[0];
    if (!obs) { var pv = $('fProveniencia'); obs = pv && (pv.closest('.cpv-bl') || pv.closest('.form-row')); }
    if (!obs) return false;
    var s = document.createElement('section'); s.className = (obs.classList.contains('cpv-bl') ? 'cpv-bl ' : '') + 'cps-bloco'; s.id = 'fSinBloco';
    s.innerHTML = '<h3>Sinistralidade <small>— como aconteceu</small></h3><div id="fSinCorpo"></div>';
    obs.parentNode.insertBefore(s, obs.nextSibling);
    ligarBox('f', $('fSinCorpo')); desenhar('f');
    return true;
  }
  function montarEdit() {
    if ($('eSinCorpo')) return true;
    var pv = $('eProveniencia'), linha = pv && pv.closest('.form-row'); if (!linha) return false;
    var s = document.createElement('div'); s.className = 'cps-bloco cps-edit'; s.id = 'eSinBloco';
    s.innerHTML = '<h3>Sinistralidade <small>— como aconteceu</small></h3><div id="eSinCorpo"></div>';
    linha.parentNode.insertBefore(s, linha.nextSibling);
    ligarBox('e', $('eSinCorpo')); desenhar('e');
    return true;
  }

  // ── Registo: tipo de ocorrência obrigatório; os dados juntam-se ao doente novo ──
  function faltaTipo() {
    if (est.f.sinTipo) return false;
    var b = $('fSinBloco'); if (b) { b.classList.add('erro'); try { b.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
    var m = $('fSinMsg'); if (m) m.textContent = 'Escolha o tipo de ocorrência (ou «Não traumático»).';
    aviso('Falta o tipo de ocorrência (Sinistralidade).');
    return true;
  }
  var pendente = null, ivP = null;
  function prepararAdd() {
    pendente = { d: JSON.parse(JSON.stringify(est.f)), nome: norm(($('fNome') || {}).value), ja: pacientes().slice(), ate: Date.now() + 120000 };
    if (ivP) return;
    ivP = setInterval(function () {
      if (!pendente || Date.now() > pendente.ate) { clearInterval(ivP); ivP = null; pendente = null; return; }
      var ja = pendente.ja, novos = pacientes().filter(function (p) { return p && ja.indexOf(p) < 0 && norm(p.nome) === pendente.nome && !p._arquivo; });
      if (!novos.length) return;
      var d = pendente.d; pendente = null; clearInterval(ivP); ivP = null;
      try {
        novos.forEach(function (q) { CAMPOS.forEach(function (c) { if (d[c] && !q[c]) q[c] = d[c]; }); });
        if (typeof saveData === 'function') saveData();
        est.f = vazio(); desenhar('f');
      } catch (e) { console.warn(e); }
    }, 250);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#novoModal .modal-footer .btn-primary');
    if (!b) return;
    if (faltaTipo()) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    prepararAdd();
  }, true);
  function ligarAdd() {
    var f = window.addPaciente; if (typeof f !== 'function' || f.__cpSin) return typeof f === 'function';
    var w = function () {
      var m = $('novoModal');
      if (m && m.classList.contains('active')) { if (faltaTipo()) return; if (!pendente) prepararAdd(); }
      return f.apply(this, arguments);
    };
    Object.keys(f).forEach(function (k) { if (!(k in w)) w[k] = f[k]; }); w.__cpSin = true; window.addPaciente = w; return true;
  }

  // ── «Atualizar dados» ──
  function ligarEdit() {
    var f = window.editPaciente; if (typeof f !== 'function' || f.__cpSin) return typeof f === 'function';
    var w = function (n) {
      var r = f.apply(this, arguments);
      try {
        montarEdit();
        var p = pacientes().filter(function (q) { return q.n === n; })[0], o = vazio();
        if (p) CAMPOS.forEach(function (c) { o[c] = p[c] || ''; });
        est.e = o; desenhar('e');
      } catch (e) { console.warn(e); }
      return r;
    };
    Object.keys(f).forEach(function (k) { if (!(k in w)) w[k] = f[k]; }); w.__cpSin = true; window.editPaciente = w; return true;
  }
  function prepararUpdate() {
    var m = $('editModal'); if (!m || !m.classList.contains('active')) return;
    var n = typeof editingPacienteN !== 'undefined' ? editingPacienteN : null; if (n == null) return;
    var p = pacientes().filter(function (q) { return q.n === n; })[0]; if (!p) return;
    CAMPOS.forEach(function (c) { var v = est.e[c] || ''; if ((p[c] || '') !== v) p[c] = v; });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#editModal [onclick*="updatePaciente"], #editModal .modal-footer .btn-primary');
    if (b) try { prepararUpdate(); } catch (x) {}
  }, true);
  function ligarUpdate() {
    var f = window.updatePaciente; if (typeof f !== 'function' || f.__cpSin) return typeof f === 'function';
    var w = function () { try { prepararUpdate(); } catch (e) {} return f.apply(this, arguments); };
    Object.keys(f).forEach(function (k) { if (!(k in w)) w[k] = f[k]; }); w.__cpSin = true; window.updatePaciente = w; return true;
  }

  // Cada vez que a janela «Novo paciente» abre, começa limpa (não passa nada do doente anterior).
  function vigiarAbertura() {
    var m = $('novoModal'); if (!m || m.__cpSin) return !!m; m.__cpSin = true;
    var aberta = m.classList.contains('active');
    new MutationObserver(function () {
      var agora = m.classList.contains('active');
      if (agora && !aberta) { if (!pendente) est.f = vazio(); setTimeout(function () { montarNovo(); desenhar('f'); var b = $('fSinBloco'); if (b) b.classList.remove('erro'); }, 0); }
      aberta = agora;
    }).observe(m, { attributes: true, attributeFilter: ['class'] });
    return true;
  }

  // ── Relatório ──
  function genero(p) { var g = norm(p.genero); return g.indexOf('mas') === 0 ? 'M' : (g.indexOf('fem') === 0 ? 'F' : 'N'); }
  function faixa(p) { var i = p.idade; if (i === '' || i == null || isNaN(Number(i))) return null; i = Number(i); var f = FX.filter(function (x) { return i >= x[1] && i <= x[2]; })[0]; return f ? f[0] : null; }
  function nomeTipo(p) { return p.sinTipo === 'Outro' && p.sinTipoOutro ? 'Outro — ' + p.sinTipoOutro : p.sinTipo; }
  function contar(l, fn, multi) {
    var g = {};
    l.forEach(function (p) {
      var vs = multi ? lista(fn(p)) : [fn(p)];
      vs.forEach(function (v) {
        if (!v) return; var k = norm(v);
        var o = g[k] || (g[k] = { nome: v, n: 0, M: 0, F: 0, N: 0, fx: {} });
        o.n++; o[genero(p)]++; var f = faixa(p); if (f) o.fx[f] = (o.fx[f] || 0) + 1;
      });
    });
    var L = Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
    var t = L.reduce(function (s, x) { return s + x.n; }, 0); L.forEach(function (x) { x.pct = x.n / (t || 1) * 100; });
    return { L: L, total: t };
  }
  function pct(v) { return (v || 0).toFixed(1).replace('.', ',') + '%'; }
  function soma(L, k) { return L.reduce(function (s, x) { return s + (x[k] || 0); }, 0); }
  function analise(a) {
    var ent = a.entradas || [], com = ent.filter(function (p) { return p.sinTipo; });
    var viacao = com.filter(function (p) { return p.sinTipo === VIACAO; });
    var cruz = {}; viacao.forEach(function (p) { var v = p.sinVitima || 'Não indicado', c = p.sinVeiculo || 'Não indicado'; (cruz[v] = cruz[v] || {})[c] = (cruz[v][c] || 0) + 1; });
    var vitimas = VITIMA.concat(['Não indicado']).filter(function (v) { return cruz[v]; });
    var veiculos = VEICULO.concat(['Não indicado']).filter(function (c) { return vitimas.some(function (v) { return cruz[v][c]; }); });
    var trauma = com.filter(function (p) { return p.sinTipo !== NAO_TRAUM; });
    return {
      ent: ent, com: com, sem: ent.length - com.length, trauma: trauma,
      tipos: contar(com, nomeTipo), lesoes: contar(trauma, function (p) { return p.sinLesoes; }, true),
      mec: contar(trauma, function (p) { return p.sinMecanismo; }), local: contar(trauma, function (p) { return p.sinLocal; }),
      alcool: contar(trauma, function (p) { return p.sinAlcool; }),
      viacao: viacao, cruz: cruz, vitimas: vitimas, veiculos: veiculos
    };
  }
  window.zeloCpSinAnalise = analise;
  function tabSimples(t, titulo) {
    if (!t.L.length) return '<div class="vazio">Sem registos neste período.</div>';
    var max = t.L[0].n;
    return '<table><thead><tr><th>' + titulo + '</th><th class="num">Nº</th><th class="num">M</th><th class="num">F</th><th class="num">%</th><th></th></tr></thead><tbody>' +
      t.L.map(function (x) { return '<tr><td>' + esc(x.nome) + '</td><td class="num"><b>' + x.n + '</b></td><td class="num">' + x.M + '</td><td class="num">' + x.F + '</td><td class="num">' + pct(x.pct) + '</td><td><div class="barra"><i style="width:' + Math.round(x.n / max * 100) + '%"></i></div></td></tr>'; }).join('') +
      '<tr class="tot"><td>TOTAL</td><td class="num">' + t.total + '</td><td class="num">' + soma(t.L, 'M') + '</td><td class="num">' + soma(t.L, 'F') + '</td><td class="num">100%</td><td></td></tr></tbody></table>';
  }
  function htmlSin(a, sec) {
    var A = analise(a), t = A.tipos;
    var corpoT = !t.L.length ? '<div class="vazio">Sem dados de sinistralidade neste período.</div>' :
      '<table class="cps-tab"><thead><tr><th class="num">#</th><th>Tipo de ocorrência</th><th class="num">Nº</th><th class="num">M</th><th class="num">F</th>' + FX.map(function (f) { return '<th class="num">' + f[0] + '</th>'; }).join('') + '<th class="num">%</th><th></th></tr></thead><tbody>' +
      t.L.map(function (x, i) { return '<tr><td class="num">' + (i + 1) + '</td><td>' + esc(x.nome) + '</td><td class="num"><b>' + x.n + '</b></td><td class="num">' + x.M + '</td><td class="num">' + x.F + '</td>' + FX.map(function (f) { return '<td class="num">' + (x.fx[f[0]] || 0) + '</td>'; }).join('') + '<td class="num">' + pct(x.pct) + '</td><td><div class="barra"><i style="width:' + Math.round(x.n / t.L[0].n * 100) + '%"></i></div></td></tr>'; }).join('') +
      '<tr class="tot"><td></td><td>TOTAL</td><td class="num">' + t.total + '</td><td class="num">' + soma(t.L, 'M') + '</td><td class="num">' + soma(t.L, 'F') + '</td>' + FX.map(function (f) { return '<td class="num">' + t.L.reduce(function (s, x) { return s + (x.fx[f[0]] || 0); }, 0) + '</td>'; }).join('') + '<td class="num">100%</td><td></td></tr></tbody></table>';
    var graf = '';
    try { if (t.L.length && window.ZeloPBI) graf = '<div style="margin-top:12px">' + window.ZeloPBI.marca({ type: 'bar', data: { labels: t.L.map(function (x) { return x.nome; }), datasets: [{ label: 'Doentes', data: t.L.map(function (x) { return x.n; }) }] }, options: { indexAxis: 'y', scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } } }, Math.max(220, Math.min(560, 30 * t.L.length + 60))) + '</div>'; } catch (e) {}
    var cruz = !A.viacao.length ? '<div class="vazio">Sem acidentes de viação neste período.</div>' :
      '<table><thead><tr><th>Vítima</th>' + A.veiculos.map(function (c) { return '<th class="num">' + esc(c) + '</th>'; }).join('') + '<th class="num">Total</th></tr></thead><tbody>' +
      A.vitimas.map(function (v) { var tt = 0; return '<tr><td>' + esc(v) + '</td>' + A.veiculos.map(function (c) { var n = A.cruz[v][c] || 0; tt += n; return '<td class="num">' + n + '</td>'; }).join('') + '<td class="num"><b>' + tt + '</b></td></tr>'; }).join('') +
      '<tr class="tot"><td>TOTAL</td>' + A.veiculos.map(function (c) { return '<td class="num">' + A.vitimas.reduce(function (s, v) { return s + (A.cruz[v][c] || 0); }, 0) + '</td>'; }).join('') + '<td class="num">' + A.viacao.length + '</td></tr></tbody></table>';
    return sec('Σ', 'Sinistralidade — tipo de ocorrência', corpoT + graf, { largo: true, nota: A.ent.length + ' doente(s) · ' + A.com.length + ' com dados · ' + A.trauma.length + ' traumático(s)' + (A.sem ? ' · ' + A.sem + ' sem dados de sinistralidade' : '') }) +
      sec('Σ', 'Tipos de lesão / danos', tabSimples(A.lesoes, 'Lesão / dano'), { nota: 'um doente pode ter várias' }) +
      sec('Σ', 'Acidentes de viação — vítima e veículo', cruz, { nota: A.viacao.length + ' acidente(s)' }) +
      sec('Σ', 'Mecanismo da lesão', tabSimples(A.mec, 'Mecanismo')) +
      sec('Σ', 'Local da ocorrência', tabSimples(A.local, 'Local')) +
      sec('Σ', 'Suspeita de álcool', tabSimples(A.alcool, 'Suspeita de álcool'));
  }
  function pdfSin(pdf, y, a, CW) {
    var A = analise(a), t = A.tipos;
    var tabS = function (y, tt, titulo) {
      if (!tt.L.length) return pdf.txt(y, ' ', 'Sem registos neste período.');
      return pdf.tabela(y, [titulo, 'Nº', 'M', 'F', '%'], [CW - 80, 20, 20, 20, 20],
        tt.L.map(function (x) { return [x.nome, String(x.n), String(x.M), String(x.F), pct(x.pct)]; }).concat([['TOTAL', String(tt.total), String(soma(tt.L, 'M')), String(soma(tt.L, 'F')), '100%']]));
    };
    y = pdf.secT(y, '9.2 Sinistralidade — Tipo de Ocorrência');
    y = pdf.kv(y, [['Doentes no período', A.ent.length], ['Com dados', A.com.length], ['Traumáticos', A.trauma.length], ['Sem dados', A.sem], ['Acidentes de viação', A.viacao.length]]);
    if (!t.L.length) y = pdf.txt(y, ' ', 'Sem dados de sinistralidade neste período.');
    else y = pdf.tabela(y, ['#', 'Tipo de ocorrência', 'Nº', 'M', 'F'].concat(FX.map(function (f) { return f[0]; })).concat(['%']), [8, CW - 127, 13, 11, 11, 13, 13, 13, 13, 12, 20],
      t.L.map(function (x, i) { return [String(i + 1), x.nome, String(x.n), String(x.M), String(x.F)].concat(FX.map(function (f) { return String(x.fx[f[0]] || 0); })).concat([pct(x.pct)]); })
        .concat([['', 'TOTAL', String(t.total), String(soma(t.L, 'M')), String(soma(t.L, 'F'))].concat(FX.map(function (f) { return String(t.L.reduce(function (s, x) { return s + (x.fx[f[0]] || 0); }, 0)); })).concat(['100%'])]));
    y = pdf.secT(y, '9.3 Tipos de Lesão / Danos'); y = tabS(y, A.lesoes, 'Lesão / dano');
    y = pdf.secT(y, '9.4 Acidentes de Viação — Vítima e Veículo');
    if (!A.viacao.length) y = pdf.txt(y, ' ', 'Sem acidentes de viação neste período.');
    else {
      var nc = A.veiculos.length + 2, w0 = 40, wc = (CW - w0) / (nc - 1);
      y = pdf.tabela(y, ['Vítima'].concat(A.veiculos).concat(['Total']), [w0].concat(A.veiculos.map(function () { return wc; })).concat([wc]),
        A.vitimas.map(function (v) { var tt = 0; return [v].concat(A.veiculos.map(function (c) { var n = A.cruz[v][c] || 0; tt += n; return String(n); })).concat([String(tt)]); })
          .concat([['TOTAL'].concat(A.veiculos.map(function (c) { return String(A.vitimas.reduce(function (s, v) { return s + (A.cruz[v][c] || 0); }, 0)); })).concat([String(A.viacao.length)])]));
    }
    y = pdf.secT(y, '9.5 Mecanismo da Lesão'); y = tabS(y, A.mec, 'Mecanismo');
    y = pdf.secT(y, '9.6 Local da Ocorrência'); y = tabS(y, A.local, 'Local');
    y = pdf.secT(y, '9.7 Suspeita de Álcool'); y = tabS(y, A.alcool, 'Suspeita de álcool');
    return y;
  }
  // Junta-se às secções próprias que já existam (procedimentos): estas vêm depois.
  function ligarRelatorio() {
    var h0 = window.zeloCpRelExtra, p0 = window.zeloCpRelExtraPDF;
    if (h0 && h0.__cpSin) return true;
    var h1 = function (a, sec) { var x = ''; try { x = h0 ? (h0(a, sec) || '') : ''; } catch (e) { console.warn(e); } try { x += htmlSin(a, sec); } catch (e) { console.warn(e); } return x; };
    var p1 = function (pdf, y, a, CW) { try { if (p0) y = p0(pdf, y, a, CW) || y; } catch (e) { console.warn(e); } try { y = pdfSin(pdf, y, a, CW) || y; } catch (e) { console.warn(e); } return y; };
    h1.__cpSin = true; window.zeloCpRelExtra = h1; window.zeloCpRelExtraPDF = p1; return true;
  }

  var CSS = '.cps-bloco h3 small{font:600 .76rem Inter,Arial,sans-serif;color:#64748B;margin-left:4px}' +
    '.cps-edit{margin:6px 0 14px;padding:12px 14px;border:1px solid #E2E8F0;border-radius:12px;background:#F8FAFC}.cps-edit h3{margin:0 0 4px;font:800 .95rem Inter,Arial,sans-serif;color:#0F172A}' +
    '.cps-bloco.erro{outline:2px solid #DC2626;outline-offset:2px}.cps-msg{color:#B91C1C;font:700 .8rem Inter,Arial,sans-serif;margin-top:4px}.cps-msg:empty{display:none}' +
    '.cps-l{font:700 .7rem Inter,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#64748B;margin:12px 0 6px}.cps-l i{color:#DC2626;font-style:normal}' +
    '.cps-chips{display:flex;flex-wrap:wrap;gap:6px}.cps-c{border:1.5px solid #D6E0EC;background:#fff;color:#1E293B;border-radius:10px;padding:7px 11px;font:600 .8rem Inter,Arial,sans-serif;cursor:pointer}.cps-c:hover{border-color:#0B5CAD}.cps-c.on{border-color:#0B5CAD;background:#EEF5FD;color:#0B5CAD}' +
    '.cps-sub{margin-top:10px;padding:2px 12px 12px;border:1px dashed #9CC3EE;border-radius:12px;background:#F5F9FE}' +
    '.cps-in{width:100%;height:42px;border:1.5px solid #D5DEEA;border-radius:10px;padding:0 10px;font:500 .88rem Inter,Arial,sans-serif;box-sizing:border-box;background:#fff;color:#0F172A;margin-top:6px}.cps-g3 .cps-in{margin-top:0}' +
    '.cps-g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px}@media(max-width:700px){.cps-g3{grid-template-columns:1fr}}' +
    'html[data-zelo-theme="dark"] .cps-c{background:#111C2E;border-color:#22324A;color:#E2E8F0}html[data-zelo-theme="dark"] .cps-c.on{background:#13243C;border-color:#93C5FD;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] .cps-sub,html[data-zelo-theme="dark"] .cps-edit{background:#0F1828;border-color:#22324A}html[data-zelo-theme="dark"] .cps-in{background:#111C2E;border-color:#22324A;color:#E2E8F0}html[data-zelo-theme="dark"] .cps-edit h3{color:#E2E8F0}';
  function iniciar() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    ligarRelatorio();
    var n = 0, iv = setInterval(function () {
      n++;
      try { montarNovo(); montarEdit(); ligarAdd(); ligarEdit(); ligarUpdate(); vigiarAbertura(); ligarRelatorio(); } catch (e) { console.warn(e); }
      if (n > 120) clearInterval(iv);
    }, 250);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
