// ── ZELO — Locais de proveniência (Consulta Externa) ──
// Província de Luanda segundo a Lei n.º 14/24, de 5 de Setembro (Divisão
// Político-Administrativa): 16 municípios e 13 comunas. Os antigos distritos
// urbanos deixaram de existir, mas os nomes continuam a ser usados pelos
// doentes — ficam como «Distrito (antigo)» para se poderem pesquisar.
// Comunas: só as confirmadas nas fontes consultadas (faltam 4 das 13; quem
// precisar de outra escreve-a e ela fica guardada na lista).
// Cada local: { n: nome, t: tipo, m: município (ou província) }.
// Os nomes já usados nos registos antigos (ex.: «Viana», «Icolo e Bengo»)
// continuam iguais, para os relatórios juntarem tudo no mesmo nome.
(function () {
  'use strict';
  window.CE = window.CE || {};
  var L = [];
  function add(t, m, nomes) { nomes.forEach(function (n) { L.push({ n: n, t: t, m: m }); }); }

  // 16 municípios
  add('Município', 'Luanda', ['Belas', 'Cacuaco', 'Camama', 'Cazenga', 'Hoji-ya-Henda', 'Ingombota', 'Kilamba',
    'Kilamba Kiaxi', 'Maianga', 'Mulenvos', 'Mussulo', 'Rangel', 'Samba', 'Sambizanga', 'Talatona', 'Viana']);

  // Comunas confirmadas
  add('Comuna', 'Cacuaco', ['Kikolo']);
  add('Comuna', 'Cazenga', ['Kima Kieza']);
  add('Comuna', 'Talatona', ['Benfica']);
  add('Comuna', 'Belas', ['Cabolombo', 'Ramiros', 'Barra do Kwanza']);

  // Antigos distritos urbanos (Lei n.º 18/16) — nomes ainda usados
  add('Distrito (antigo)', 'Maianga', ['Neves Bendinha']);
  add('Distrito (antigo)', '', ['Ngola Kiluanje']);
  add('Distrito (antigo)', 'Belas', ['Kenguela', 'Vila Verde', 'Morro dos Veados']);
  add('Distrito (antigo)', 'Talatona', ['Futungo de Belas', 'Lar do Patriota', 'Cidade Universitária']);
  add('Distrito (antigo)', 'Kilamba Kiaxi', ['Golfe', 'Palanca', 'Nova Vida', 'Sapú']);
  add('Distrito (antigo)', 'Viana', ['Zango', 'Vila Flor', 'Baía', 'Estalagem', 'Kikuxi', 'Calumbo']);
  add('Distrito (antigo)', 'Cacuaco', ['Sequele', 'Funda']);
  add('Distrito (antigo)', 'Mulenvos', ['Mulenvos de Baixo']);
  add('Distrito (antigo)', 'Cazenga', ['11 de Novembro', 'Tala Hady', 'Kalawenda']);

  // Centralidades e urbanizações
  add('Centralidade', 'Kilamba', ['Centralidade do Kilamba']);
  add('Centralidade', 'Cacuaco', ['Centralidade do Sequele']);
  add('Centralidade', 'Viana', ['Vida Pacífica (Zango 0)', 'KM 44', 'Zango 5 (Zango 8000)', 'Zango 1', 'Zango 2', 'Zango 3', 'Zango 4']);
  add('Centralidade', 'Kilamba Kiaxi', ['KK 5000', 'Urbanização Nova Vida']);
  add('Centralidade', '', ['Centralidade do Kalawenda', 'Centralidade do Marconi', 'Urbanização Jardim de Rosas', 'Projecto Bita']);
  add('Centralidade', 'Bengo', ['Centralidade do Capari']);

  // Bairros muito frequentes
  add('Bairro', 'Maianga', ['Prenda', 'Cassenda', 'Alvalade', 'Rocha Pinto', 'Catambor', 'Mártires do Kifangondo', 'Bairro Azul']);
  add('Bairro', 'Ingombota', ['Mutamba', 'Maculusso', 'Kinaxixi', 'Ilha de Luanda', 'Bairro dos Coqueiros']);
  add('Bairro', 'Samba', ['Corimba', 'Morro Bento', 'Gamek']);
  add('Bairro', 'Rangel', ['Marçal', 'Precol', 'Terra Nova', 'Valódia', 'Bairro Operário']);
  add('Bairro', 'Sambizanga', ['São Paulo', 'Boavista', 'Lixeira']);
  add('Bairro', 'Cazenga', ['Cuca', 'Mabor', 'Petrangol']);
  add('Bairro', 'Kilamba Kiaxi', ['Golfe 1', 'Golfe 2', 'Calemba 2']);
  add('Bairro', 'Talatona', ['Luanda Sul', 'Patriota']);

  // Outras províncias (as 21 da Lei n.º 14/24; nomes antigos mantidos)
  add('Província', 'Angola', ['Bengo', 'Benguela', 'Bié', 'Cabinda', 'Cuando', 'Cubango', 'Cuando Cubango', 'Cuanza Norte',
    'Cuanza Sul', 'Cunene', 'Huambo', 'Huíla', 'Icolo e Bengo', 'Lunda Norte', 'Lunda Sul', 'Malanje', 'Moxico',
    'Moxico Leste', 'Namibe', 'Uíge', 'Zaire']);
  add('Município (antigo)', 'Icolo e Bengo', ['Quiçama']);
  add('Município (antigo)', 'Luanda', ['Luanda']);
  add('Outro', '', ['Estrangeiro']);

  CE.LOCAIS = L;

  /* ---------- pesquisa de locais ---------- */
  var CHAVE = 'ceLocaisLembrados';
  function semAcento(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  CE.escAttr = CE.escAttr || esc;
  function lembrados() { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch (e) { return {}; } }
  // Contagem de uso de cada local: os guardados neste computador + os que já estão nos registos (sincronizados).
  var usoRegistos = {};
  CE.atualizarUsoLocais = function () {
    if (!CE.Store || !CE.Store.getAllSessoes) return;
    CE.Store.getAllSessoes().then(function (ss) {
      var u = {};
      (ss || []).forEach(function (s) {
        (s.medicos || []).forEach(function (m) { Object.keys(m && m.proveniencia || {}).forEach(function (k) { u[k] = (u[k] || 0) + 1; }); });
        if (!(s.medicos || []).length) Object.keys(s.proveniencia || {}).forEach(function (k) { u[k] = (u[k] || 0) + 1; });
      });
      usoRegistos = u;
    }, function () {});
  };
  CE.lembrarLocal = function (nome) {
    if (!nome) return;
    var l = lembrados(); l[nome] = (l[nome] || 0) + 1;
    try { localStorage.setItem(CHAVE, JSON.stringify(l)); } catch (e) {}
  };
  function todos() {
    var mapa = {}, out = [];
    L.forEach(function (x) { mapa[semAcento(x.n)] = 1; out.push({ n: x.n, t: x.t, m: x.m, u: 0 }); });
    var l = lembrados();
    Object.keys(l).concat(Object.keys(usoRegistos)).forEach(function (n) {
      var k = semAcento(n); if (!k || mapa[k]) return; mapa[k] = 1;
      out.push({ n: n, t: 'Guardado', m: '', u: 0 });
    });
    out.forEach(function (x) { x.u = (l[x.n] || 0) + (usoRegistos[x.n] || 0); });
    return out;
  }
  // Nome a gravar: o da lista quando coincide (sem olhar a acentos/maiúsculas); senão o escrito, com maiúsculas.
  CE.nomeLocal = function (texto) {
    var k = semAcento(texto); if (!k) return '';
    var a = todos().filter(function (x) { return semAcento(x.n) === k; })[0];
    if (a) return a.n;
    return CE.paraNomeProprio ? CE.paraNomeProprio(texto) : String(texto).trim();
  };
  CE.procurarLocais = function (texto, max) {
    var q = semAcento(texto), lst = todos();
    if (!q) return lst.filter(function (x) { return x.u > 0; }).sort(function (a, b) { return b.u - a.u; }).slice(0, max || 8);
    return lst.map(function (x) {
      var n = semAcento(x.n), m = semAcento(x.m), p = n.indexOf(q);
      var sc = p === 0 ? 3 : (p > 0 && n.charAt(p - 1) === ' ' ? 2 : (p > -1 ? 1 : (m.indexOf(q) === 0 ? 0.5 : -1)));
      return { x: x, sc: sc };
    }).filter(function (r) { return r.sc >= 0; })
      .sort(function (a, b) { return b.sc - a.sc || b.x.u - a.x.u || a.x.n.localeCompare(b.x.n); })
      .slice(0, max || 8).map(function (r) { return r.x; });
  };
  var COR = { 'Município': 'm', 'Comuna': 'c', 'Centralidade': 'z', 'Bairro': 'b', 'Província': 'p', 'Guardado': 'g' };
  // Liga uma caixa de pesquisa à lista de sugestões (setas, Enter, rato).
  CE.ligarPesquisaLocal = function (input, caixa, aoEscolher) {
    if (!input || !caixa) return;
    var itens = [], sel = -1;
    function desenhar() {
      var q = input.value.trim();
      itens = CE.procurarLocais(q, 8);
      var novo = q && !itens.some(function (x) { return semAcento(x.n) === semAcento(q); });
      var h = (q ? '' : (itens.length ? '<div class="ps-gh">Mais usados</div>' : '')) + itens.map(function (x, i) {
        return '<div class="ps-it' + (i === sel ? ' on' : '') + '" data-i="' + i + '"><span class="ps-ty ps-' + (COR[x.t] || 'o') + '">' + esc(x.t) + '</span>' +
          '<span class="ps-n">' + esc(x.n) + '</span><small>' + esc(x.m ? (x.t === 'Município' ? x.m : 'Município: ' + x.m) : (x.u ? 'usado ' + x.u + '×' : '')) + '</small></div>';
      }).join('') + (novo ? '<div class="ps-it ps-novo' + (sel === itens.length ? ' on' : '') + '" data-i="' + itens.length + '"><span class="ps-ty ps-n0">Novo</span><span class="ps-n">Adicionar «' + esc(CE.nomeLocal(q)) + '»</span><small>fica guardado na lista</small></div>' : '');
      caixa.innerHTML = h;
      caixa.classList.toggle('on', !!h);
    }
    function escolher(i) {
      if (i < itens.length) input.value = itens[i].n; else input.value = CE.nomeLocal(input.value);
      caixa.classList.remove('on'); sel = -1;
      if (aoEscolher) aoEscolher(input.value);
    }
    input.addEventListener('input', function () { sel = input.value.trim() ? 0 : -1; desenhar(); });
    input.addEventListener('focus', function () { CE.atualizarUsoLocais(); desenhar(); });
    input.addEventListener('blur', function () { setTimeout(function () { caixa.classList.remove('on'); }, 180); });
    input.addEventListener('keydown', function (e) {
      var n = caixa.querySelectorAll('.ps-it').length;
      if (e.key === 'ArrowDown' && n) { e.preventDefault(); sel = (sel + 1) % n; desenhar(); }
      else if (e.key === 'ArrowUp' && n) { e.preventDefault(); sel = (sel - 1 + n) % n; desenhar(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (!caixa.classList.contains('on')) { if (aoEscolher && input.value.trim()) aoEscolher(input.value); } else if (sel > -1) escolher(sel); else if (input.value.trim()) escolher(itens.length ? 0 : itens.length); }
      else if (e.key === 'Escape') { caixa.classList.remove('on'); }
    });
    caixa.addEventListener('mousedown', function (e) {
      var it = e.target.closest('.ps-it'); if (!it) return;
      e.preventDefault(); escolher(Number(it.getAttribute('data-i')));
    });
  };
})();
