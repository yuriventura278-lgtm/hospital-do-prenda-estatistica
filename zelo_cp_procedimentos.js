// ── ZELO — Controlo de Pacientes · Pequena Cirurgia: procedimentos realizados ──
// Só carregado na página da Pequena Cirurgia.
// • Campo «Procedimentos realizados» no registo do doente e em «Atualizar dados»
//   (pode juntar vários; lista com os procedimentos habituais e os já usados).
// • Guardado no doente como texto: p.procedimentos = "Sutura; Penso" (sincroniza
//   campo a campo como os outros dados). Nada é apagado.
// • Relatório (ecrã e PDF): todos os procedimentos do período por nº de casos,
//   do mais ao menos frequente, com masculino/feminino e percentagem.
(function () {
  if (window.__zeloCpProc) return;
  window.__zeloCpProc = true;

  var BASE = ['Sutura', 'Penso', 'Limpeza e desinfecção de ferida', 'Drenagem de abcesso', 'Desbridamento', 'Remoção de pontos',
    'Imobilização gessada', 'Tala gessada', 'Remoção de gesso', 'Extracção de corpo estranho', 'Excisão de lesão', 'Exérese de unha',
    'Cantoplastia (unha encravada)', 'Algaliação', 'Hemostase', 'Redução de luxação', 'Circuncisão', 'Biópsia',
    'Infiltração / anestesia local', 'Vacina antitetânica (VAT)'];
  var sel = { f: [], e: [] };

  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function pacientes() { try { return (typeof data !== 'undefined' && data && Array.isArray(data.patients)) ? data.patients : []; } catch (e) { return []; } }
  function lerP(p) { return String((p && p.procedimentos) || '').split(';').map(function (s) { return s.trim(); }).filter(Boolean); }
  function texto(l) { return l.join('; '); }
  function copiar(de, para) { Object.keys(de).forEach(function (k) { if (!(k in para)) para[k] = de[k]; }); }

  // Lista de sugestões: os habituais + os já usados neste serviço (sem repetidos).
  function sugestoes() {
    var vistos = {}, out = [];
    BASE.concat([].concat.apply([], pacientes().map(lerP))).forEach(function (s) { var k = norm(s); if (k && !vistos[k]) { vistos[k] = 1; out.push(s); } });
    return out.sort(function (a, b) { return a.localeCompare(b, 'pt'); });
  }
  function preencherLista() {
    var dl = $('cpProcList'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'cpProcList'; document.body.appendChild(dl); }
    dl.innerHTML = sugestoes().map(function (s) { return '<option value="' + esc(s) + '">'; }).join('');
  }

  // ── Campo no formulário ──
  function desenhar(k) {
    var box = $(k + 'ProcLista'); if (!box) return;
    box.innerHTML = sel[k].length ? sel[k].map(function (s, i) { return '<span class="cp-dx">' + esc(s) + '<button type="button" data-proc-i="' + i + '" aria-label="Retirar ' + esc(s) + '">×</button></span>'; }).join('')
      : '<span class="cp-dx-vazio">Nenhum procedimento escolhido.</span>';
  }
  function juntar(k, valor) {
    var inp = $(k + 'ProcNovo'), v = String(valor != null ? valor : (inp && inp.value) || '').replace(/;/g, ',').trim();
    if (!v) return;
    var ex = BASE.concat(sugestoes()).filter(function (s) { return norm(s) === norm(v); })[0];
    if (ex) v = ex;
    if (!sel[k].some(function (s) { return norm(s) === norm(v); })) sel[k].push(v);
    if (inp && valor == null) inp.value = '';
    desenhar(k);
  }
  function bloco(k) {
    if ($(k + 'ProcNovo')) return true;
    var ref = $(k + 'DiagExtra'), ancora = ref && ref.closest('.cp-dx-bloco');
    if (!ancora) { var d = $(k + 'Diagnostico'); ancora = d && (d.closest('.form-row') || d.closest('.field')); }
    if (!ancora) return false;
    var b = document.createElement('div'); b.className = 'cp-dx-bloco cp-proc-bloco'; b.id = k + 'ProcBloco';
    b.innerHTML = '<label>Procedimentos realizados — pode juntar vários</label><div class="cp-dx-lista" id="' + k + 'ProcLista"></div>' +
      '<div class="cp-proc-rap" id="' + k + 'ProcRap"></div>' +
      '<div class="cp-dx-add cp-proc-add"><input type="text" id="' + k + 'ProcNovo" list="cpProcList" placeholder="Escreva ou escolha um procedimento" autocomplete="off">' +
      '<button type="button" class="btn btn-secondary" data-proc-add="' + k + '">+ Adicionar</button></div>';
    ancora.parentNode.insertBefore(b, ancora.nextSibling);
    b.addEventListener('click', function (e) {
      var a = e.target.closest('[data-proc-add]'); if (a) { juntar(k); return; }
      var r = e.target.closest('[data-proc-rap]'); if (r) { juntar(k, r.getAttribute('data-proc-rap')); return; }
      var x = e.target.closest('[data-proc-i]'); if (x) { sel[k].splice(+x.getAttribute('data-proc-i'), 1); desenhar(k); }
    });
    $(k + 'ProcNovo').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); juntar(k); } });
    $(k + 'ProcNovo').addEventListener('change', function () { var v = this.value; if (sugestoes().some(function (s) { return s === v; })) juntar(k); });
    rapidos(k); desenhar(k);
    return true;
  }
  // Botões rápidos: os procedimentos mais usados neste serviço (ou os habituais).
  function rapidos(k) {
    var el = $(k + 'ProcRap'); if (!el) return;
    var c = {}; pacientes().forEach(function (p) { lerP(p).forEach(function (s) { c[s] = (c[s] || 0) + 1; }); });
    var top = Object.keys(c).sort(function (a, b) { return c[b] - c[a] || a.localeCompare(b, 'pt'); });
    BASE.forEach(function (s) { if (top.length < 8 && !top.some(function (t) { return norm(t) === norm(s); })) top.push(s); });
    el.innerHTML = top.slice(0, 8).map(function (s) { return '<button type="button" data-proc-rap="' + esc(s) + '">' + esc(s) + '</button>'; }).join('');
  }

  // ── Ligações às funções da página (sem as alterar) ──
  // Registo: ao carregar em «Registar entrada», a escolha fica pendente e é
  // junta ao doente novo quando ele aparece na lista (o registo pode esperar por
  // verificações, p.ex. o motivo de um registo tardio). Não depende da ordem dos
  // outros módulos que tratam o registo.
  var pendente = null;
  function prepararAdd() {
    var m = $('novoModal'); if (!m || !m.classList.contains('active')) return;
    if ($('fProcNovo') && $('fProcNovo').value.trim()) juntar('f');
    pendente = { escolha: sel.f.slice(), nome: norm(($('fNome') || {}).value), ja: pacientes().slice(), ate: Date.now() + 120000 };
    vigiar();
  }
  var ivP = null;
  function vigiar() {
    if (ivP) return;
    ivP = setInterval(function () {
      if (!pendente || Date.now() > pendente.ate) { clearInterval(ivP); ivP = null; pendente = null; return; }
      var ja = pendente.ja, novos = pacientes().filter(function (p) { return p && ja.indexOf(p) < 0 && norm(p.nome) === pendente.nome && !p._arquivo; });
      if (!novos.length) return;
      var esc2 = pendente.escolha; pendente = null; clearInterval(ivP); ivP = null;
      try {
        if (esc2.length) { novos.forEach(function (q) { if (!q.procedimentos) q.procedimentos = texto(esc2); }); if (typeof saveData === 'function') saveData(); }
        sel.f = []; desenhar('f'); preencherLista(); rapidos('f');
      } catch (e) { console.warn(e); }
    }, 250);
  }
  function ligarAdd() {
    var f = window.addPaciente; if (typeof f !== 'function' || f.__cpProc) return typeof f === 'function';
    var w = function () { try { prepararAdd(); } catch (e) {} return f.apply(this, arguments); };
    copiar(f, w); w.__cpProc = true; window.addPaciente = w; return true;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#novoModal .modal-footer .btn-primary, #novoModal [onclick*="addPaciente"]');
    if (b) try { prepararAdd(); } catch (x) {}
  }, true);
  function ligarEdit() {
    var f = window.editPaciente; if (typeof f !== 'function' || f.__cpProc) return typeof f === 'function';
    var w = function (n) {
      var r = f.apply(this, arguments);
      try { bloco('e'); var p = pacientes().filter(function (q) { return q.n === n; })[0]; sel.e = lerP(p); var i = $('eProcNovo'); if (i) i.value = ''; rapidos('e'); desenhar('e'); } catch (e) { console.warn(e); }
      return r;
    };
    copiar(f, w); w.__cpProc = true; window.editPaciente = w; return true;
  }
  // «Atualizar dados»: ao carregar em Guardar, a escolha passa para o doente
  // antes de a página gravar — a gravação normal (saveData) leva-a junto.
  function prepararUpdate() {
    var m = $('editModal'); if (!m || !m.classList.contains('active')) return;
    var n = typeof editingPacienteN !== 'undefined' ? editingPacienteN : null; if (n == null) return;
    if ($('eProcNovo') && $('eProcNovo').value.trim()) juntar('e');
    var p = pacientes().filter(function (q) { return q.n === n; })[0]; if (!p) return;
    var t = texto(sel.e);
    if (t !== texto(lerP(p))) { if (t) p.procedimentos = t; else p.procedimentos = ''; }
  }
  function ligarUpdate() {
    var f = window.updatePaciente; if (typeof f !== 'function' || f.__cpProc) return typeof f === 'function';
    var w = function () { try { prepararUpdate(); } catch (e) {} var r = f.apply(this, arguments); try { preencherLista(); } catch (e) {} return r; };
    copiar(f, w); w.__cpProc = true; window.updatePaciente = w; return true;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#editModal [onclick*="updatePaciente"], #editModal .modal-footer .btn-primary');
    if (b) try { prepararUpdate(); } catch (x) {}
  }, true);

  // ── Relatório: todos os procedimentos do período por nº de casos ──
  function genero(p) { var g = norm(p.genero); return g.indexOf('mas') === 0 ? 'M' : (g.indexOf('fem') === 0 ? 'F' : 'N'); }
  function contar(lista) {
    var g = {}, com = 0;
    (lista || []).forEach(function (p) {
      var ps = lerP(p); if (ps.length) com++;
      var vistos = {};
      ps.forEach(function (s) {
        var k = norm(s); if (!k || vistos[k]) return; vistos[k] = 1;
        var o = g[k] || (g[k] = { nome: s, n: 0, M: 0, F: 0, N: 0, nomes: {} });
        o.n++; o[genero(p)]++; o.nomes[s] = (o.nomes[s] || 0) + 1;
      });
    });
    var linhas = Object.keys(g).map(function (k) {
      var o = g[k]; o.nome = Object.keys(o.nomes).sort(function (a, b) { return o.nomes[b] - o.nomes[a]; })[0]; return o;
    }).sort(function (a, b) { return b.n - a.n || a.nome.localeCompare(b.nome, 'pt'); });
    var tot = linhas.reduce(function (s, l) { return s + l.n; }, 0);
    linhas.forEach(function (l) { l.pct = l.n / (tot || 1) * 100; });
    return { linhas: linhas, total: tot, com: com, sem: (lista || []).length - com };
  }
  function pct(v) { return (v || 0).toFixed(1).replace('.', ',') + '%'; }
  window.zeloCpProcContar = contar;

  window.zeloCpRelExtra = function (a, sec) {
    var c = contar(a.entradas), max = c.linhas.length ? c.linhas[0].n : 1;
    var corpo = !c.linhas.length ? '<div class="vazio">Sem procedimentos registados neste período.</div>' :
      '<table class="cp-proc-tab"><thead><tr><th class="num">#</th><th>Procedimento</th><th class="num">Nº de casos</th><th class="num">M</th><th class="num">F</th><th class="num">%</th><th></th></tr></thead><tbody>' +
      c.linhas.map(function (l, i) {
        return '<tr><td class="num">' + (i + 1) + '</td><td>' + esc(l.nome) + '</td><td class="num"><b>' + l.n + '</b></td><td class="num">' + l.M + '</td><td class="num">' + l.F + '</td><td class="num">' + pct(l.pct) + '</td><td><div class="barra"><i style="width:' + Math.round(l.n / max * 100) + '%"></i></div></td></tr>';
      }).join('') +
      '<tr class="tot"><td></td><td>TOTAL</td><td class="num">' + c.total + '</td><td class="num">' + c.linhas.reduce(function (s, l) { return s + l.M; }, 0) + '</td><td class="num">' + c.linhas.reduce(function (s, l) { return s + l.F; }, 0) + '</td><td class="num">100%</td><td></td></tr></tbody></table>';
    return sec('Σ', 'Procedimentos realizados — por nº de casos', corpo, { largo: true, nota: c.linhas.length + ' procedimento(s) diferente(s) · ' + c.total + ' realizado(s) · ' + c.com + ' doente(s) com procedimento' + (c.sem ? ' · ' + c.sem + ' sem procedimento registado' : '') });
  };
  window.zeloCpRelExtraPDF = function (pdf, y, a, CW) {
    var c = contar(a.entradas);
    y = pdf.secT(y, '9.1 Procedimentos Realizados — por Nº de Casos');
    if (!c.linhas.length) return pdf.txt(y, ' ', 'Sem procedimentos registados neste período.');
    y = pdf.kv(y, [['Procedimentos diferentes', c.linhas.length], ['Procedimentos realizados', c.total], ['Doentes com procedimento', c.com], ['Sem procedimento registado', c.sem]]);
    return pdf.tabela(y, ['#', 'Procedimento', 'Nº de casos', 'M', 'F', '%'], [10, CW - 90, 26, 17, 17, 20],
      c.linhas.map(function (l, i) { return [String(i + 1), l.nome, String(l.n), String(l.M), String(l.F), pct(l.pct)]; })
        .concat([['', 'TOTAL', String(c.total), String(c.linhas.reduce(function (s, l) { return s + l.M; }, 0)), String(c.linhas.reduce(function (s, l) { return s + l.F; }, 0)), '100%']]));
  };

  var CSS = '.cp-proc-rap{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.cp-proc-rap button{border:1px solid #CFE0F5;background:#EEF5FD;color:#0B5CAD;border-radius:999px;padding:5px 11px;font:600 .78rem Inter,Arial,sans-serif;cursor:pointer}.cp-proc-rap button:hover{background:#0B5CAD;color:#fff}' +
    '.cp-dx-add.cp-proc-add{grid-template-columns:1fr auto}@media(max-width:560px){.cp-dx-add.cp-proc-add{grid-template-columns:1fr}}' +
    'html[data-zelo-theme="dark"] .cp-proc-bloco{background:#0F1828;border-color:#22324A}html[data-zelo-theme="dark"] .cp-proc-rap button{background:#13243C;border-color:#22324A;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] .cp-proc-bloco .cp-dx{background:#111C2E;border-color:#22324A;color:#E2E8F0}';
  function iniciar() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    preencherLista();
    var n = 0, iv = setInterval(function () {
      n++; var ok = true;
      try { ok = bloco('f') & bloco('e') & ligarAdd() & ligarEdit() & ligarUpdate(); } catch (e) { console.warn(e); }
      if (n > 120) clearInterval(iv);
    }, 250);
    // Ao abrir «Novo paciente»: lista atualizada (outros computadores também registam).
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[onclick*="novoModal"]')) { preencherLista(); rapidos('f'); } }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
