// ── ZELO — Consulta Externa: escala mensal de médicos ──
// Cada mês, regista-se que médicos estão na escala de cada especialidade.
// Os nomes ficam guardados (neste computador, na IndexedDB, e no servidor)
// e aparecem no Registo Diário como botões: um toque e o médico fica no
// consultório, sempre escrito da mesma forma — o que evita nomes repetidos
// com grafias diferentes na produtividade por médico.
//
// Servidor (nunca se apaga nada; cada médico é uma entrada própria, por isso
// dois computadores a editar ao mesmo tempo não se sobrepõem):
//   registos_sistemas_locais/consulta_externa_escala/<AAAA-MM>/<especialidade>/
//     especialidade: "Medicina Interna"
//     medicos/<chave>: { nome, em, por, removido? }
// Entre duas versões do mesmo médico fica a alterada mais recentemente (em).
(function () {
  if (window.CEEscala) return;
  var BASE = 'registos_sistemas_locais/consulta_externa_escala';
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  var store = window.ZeloArmazem ? ZeloArmazem.criar('ce_escala', function (k) { return /^ce_escala\|/.test(k); }) : {
    pronto: Promise.resolve(),
    getItem: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    setItem: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    keys: function () { try { return Object.keys(localStorage).filter(function (k) { return /^ce_escala\|/.test(k); }); } catch (e) { return []; } }
  };

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function mesDe(d) { return String(d || '').slice(0, 7); }
  function mesAtual() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function mesAnterior(m) { var y = +m.slice(0, 4), mm = +m.slice(5, 7) - 1; if (!mm) { mm = 12; y--; } return y + '-' + pad(mm); }
  function nomeMes(m) { return MESES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4); }
  function chaveEsp(e) { return String(e || 'sem_especialidade').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.#$\[\]\/]/g, '_').replace(/\s+/g, '_'); }
  function chaveNome(n) {
    var c = (window.CE && CE.chaveNomeMedico) ? CE.chaveNomeMedico(n) : String(n || '').toLowerCase().trim();
    return c.replace(/[.#$\[\]\/]/g, '_').replace(/\s+/g, '_');
  }
  function nomeProprio(n) {
    n = String(n || '').replace(/^\s*(dr|dra|dr\(a\)|doutor|doutora)\.?\s+/i, '').trim();
    return (window.CE && CE.paraNomeProprio) ? CE.paraNomeProprio(n) : n;
  }
  // Só se lembram/sugerem nomes que identificam o médico: pelo menos dois nomes e sem vírgulas.
  function completo(n) {
    if (/[,;]/.test(String(n || ''))) return false;
    if (window.CE && CE.nomeMedicoCompleto) return CE.nomeMedicoCompleto(n);
    return String(n || '').trim().split(/\s+/).length >= 2;
  }
  function separar(v) { return (window.CE && CE.separarNomesMedicos) ? CE.separarNomesMedicos(v) : String(v || '').split(/[,;]+/).map(function (x) { return nomeProprio(x.trim()); }).filter(Boolean); }
  function quem() { try { return sessionStorage.getItem('zeloNome') || ''; } catch (e) { return ''; } }
  function especialidades() { return (window.CE && CE.ESPECIALIDADES) ? CE.ESPECIALIDADES.slice() : []; }

  // ── Dados locais ──
  function kLocal(mes, esp) { return 'ce_escala|' + mes + '|' + chaveEsp(esp); }
  function ler(mes, esp) {
    try { var r = JSON.parse(store.getItem(kLocal(mes, esp)) || 'null'); if (r && r.medicos) return r; } catch (e) {}
    return { especialidade: esp, medicos: {} };
  }
  function escrever(mes, esp, rec) { store.setItem(kLocal(mes, esp), JSON.stringify(rec)); }
  function nomes(mes, esp) {
    var m = ler(mes, esp).medicos;
    return Object.keys(m).filter(function (k) { return m[k] && !m[k].removido; }).map(function (k) { return m[k].nome; })
      .sort(function (a, b) { return a.localeCompare(b, 'pt', { sensitivity: 'base' }); });
  }
  function juntar(a, b) {
    var out = { especialidade: a.especialidade || b.especialidade, medicos: {} };
    [a.medicos || {}, b.medicos || {}].forEach(function (m) {
      Object.keys(m).forEach(function (k) { var v = m[k]; if (!v || !v.nome) return; var x = out.medicos[k]; if (!x || (Number(v.em) || 0) > (Number(x.em) || 0)) out.medicos[k] = v; });
    });
    return out;
  }

  // ── Servidor ──
  function enviar(mes, esp, k, entrada) {
    if (typeof window.zeloQueueWrite !== 'function') return;
    var p = BASE + '/' + mes + '/' + chaveEsp(esp);
    window.zeloQueueWrite(p + '/especialidade', esp);
    window.zeloQueueWrite(p + '/medicos/' + k, entrada);
  }
  var sincronizados = {};
  function sincronizarMes(mes, forcar) {
    if (!forcar && sincronizados[mes] && Date.now() - sincronizados[mes] < 5 * 60000) return Promise.resolve(false);
    if (!(window.__fbReady && typeof window.__fbGet === 'function')) return Promise.resolve(false);
    sincronizados[mes] = Date.now();
    return store.pronto.then(function () { return window.__fbGet(BASE + '/' + mes); }).then(function (rem) {
      rem = rem || {};
      var mudou = false, esps = {};
      Object.keys(rem).forEach(function (ke) { if (rem[ke] && rem[ke].especialidade) esps[rem[ke].especialidade] = rem[ke]; });
      // locais que o servidor ainda não tem
      store.keys().forEach(function (k) { var p = k.split('|'); if (p[1] === mes) { try { var r = JSON.parse(store.getItem(k)); if (r && r.especialidade && !esps[r.especialidade]) esps[r.especialidade] = { especialidade: r.especialidade, medicos: {} }; } catch (e) {} } });
      Object.keys(esps).forEach(function (esp) {
        var local = ler(mes, esp), remoto = { especialidade: esp, medicos: esps[esp].medicos || {} };
        var junto = juntar(local, remoto);
        if (JSON.stringify(junto.medicos) !== JSON.stringify(local.medicos)) { escrever(mes, esp, junto); mudou = true; }
        Object.keys(junto.medicos).forEach(function (k) {
          var r = remoto.medicos[k], v = junto.medicos[k];
          if (!r || (Number(r.em) || 0) < (Number(v.em) || 0)) enviar(mes, esp, k, v);
        });
      });
      return mudou;
    }).catch(function () { sincronizados[mes] = 0; return false; });
  }

  function adicionar(mes, esp, nome) {
    nome = nomeProprio(nome);
    var k = chaveNome(nome);
    if (!k) return false;
    var rec = ler(mes, esp);
    if (rec.medicos[k] && !rec.medicos[k].removido) return false;
    rec.especialidade = esp;
    rec.medicos[k] = { nome: nome, em: Date.now(), por: quem() };
    escrever(mes, esp, rec); enviar(mes, esp, k, rec.medicos[k]);
    return true;
  }
  function renomear(mes, esp, k, novo) {
    novo = nomeProprio(novo); var k2 = chaveNome(novo);
    var rec = ler(mes, esp); var v = rec.medicos[k]; if (!v || !k2) return false;
    if (k2 === k) { rec.medicos[k] = { nome: novo, em: Date.now(), por: quem() }; escrever(mes, esp, rec); enviar(mes, esp, k, rec.medicos[k]); return true; }
    rec.medicos[k] = { nome: v.nome, em: Date.now(), por: quem(), removido: true };
    rec.medicos[k2] = { nome: novo, em: Date.now(), por: quem() };
    escrever(mes, esp, rec); enviar(mes, esp, k, rec.medicos[k]); enviar(mes, esp, k2, rec.medicos[k2]);
    return true;
  }
  function remover(mes, esp, k) {
    var rec = ler(mes, esp); var v = rec.medicos[k]; if (!v) return;
    rec.medicos[k] = { nome: v.nome, em: Date.now(), por: quem(), removido: true };
    escrever(mes, esp, rec); enviar(mes, esp, k, rec.medicos[k]);
  }

  // Todos os nomes já usados (escalas e registos) — sugestões ao escrever.
  var catalogoCache = null;
  function catalogo(esp) {
    var vistos = {}, daEsp = [], outros = [];
    var push0 = function (arr, n) { if (completo(n)) arr.push(n); };
    store.keys().forEach(function (k) {
      try { var r = JSON.parse(store.getItem(k)); Object.keys((r && r.medicos) || {}).forEach(function (c) { var v = r.medicos[c]; if (!v || v.removido || vistos[c]) return; vistos[c] = 1; push0(r.especialidade === esp ? daEsp : outros, v.nome); }); } catch (e) {}
    });
    (catalogoCache || []).forEach(function (x) { var c = chaveNome(x.nome); if (vistos[c]) return; vistos[c] = 1; push0(x.esp === esp ? daEsp : outros, x.nome); });
    var ord = function (a, b) { return a.localeCompare(b, 'pt', { sensitivity: 'base' }); };
    return daEsp.sort(ord).concat(outros.sort(ord));
  }
  function carregarCatalogoSessoes() {
    if (!(window.CE && CE.Store && CE.Store.getAllSessoes)) return Promise.resolve();
    return CE.Store.getAllSessoes().then(function (ss) {
      var l = [];
      (ss || []).forEach(function (s) { (s.medicos || []).forEach(function (m) { String(m.nome || '').split(',').forEach(function (n) { n = n.trim(); if (n && n !== 'Hospital de Dia') l.push({ nome: nomeProprio(n), esp: s.especialidade }); }); }); });
      catalogoCache = l;
    }).catch(function () {});
  }
  function datalist(id, lista) {
    var dl = document.getElementById(id);
    if (!dl) { dl = document.createElement('datalist'); dl.id = id; document.body.appendChild(dl); }
    dl.innerHTML = lista.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('');
  }

  // ── Estilos ──
  var css = document.createElement('style');
  css.textContent = [
    '.esc-top{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-bottom:14px}',
    '.esc-top .field{margin:0}',
    '.esc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}',
    '.esc-card{border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;background:#fff}',
    '.esc-card h4{margin:0 0 8px;font-size:14px;display:flex;justify-content:space-between;gap:8px;align-items:baseline}',
    '.esc-card h4 small{font-weight:600;color:var(--mut);font-size:11.5px}',
    '.esc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;min-height:10px}',
    '.esc-chip{display:inline-flex;align-items:center;gap:6px;background:#EFF6FF;color:#1E3A8A;border:1px solid #BFDBFE;border-radius:999px;padding:4px 6px 4px 11px;font-size:12.5px;font-weight:700}',
    '.esc-chip .esc-ed{background:transparent;width:20px;color:#3B82F6}',
    '.esc-chip .esc-ed-in{font:inherit;font-size:12.5px;padding:1px 6px;border:1px solid #93C5FD;border-radius:6px;min-width:0}',
    '.esc-chip button{border:0;background:#DBEAFE;color:#1E3A8A;width:20px;height:20px;border-radius:50%;cursor:pointer;font-weight:800;line-height:1}',
    '.esc-add{display:flex;gap:6px}.esc-add input{flex:1;min-width:0}',
    '.esc-vazio{color:var(--mut);font-size:12px;margin:0 0 8px}',
    '.ce-esc-sug{margin:6px 0 2px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
    '.ce-esc-sug > span{font-size:11.5px;font-weight:700;color:var(--mut)}',
    '.ce-esc-sug button{border:1px dashed #93C5FD;background:#F8FBFF;color:#1D4ED8;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer}',
    '.ce-esc-sug button:hover{background:#EFF6FF}',
    '.ce-esc-aviso{font-size:11.5px;color:#92400E;background:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;padding:6px 9px;margin-top:6px}'
  ].join('');
  document.head.appendChild(css);

  // ── Ecrã «Escala de Médicos» ──
  var mesEcra = null;
  function render() {
    var root = document.getElementById('escala-root'); if (!root) return;
    mesEcra = mesEcra || mesAtual();
    var filtro = (document.getElementById('esc-filtro') || {}).value || '';
    var fN = filtro.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    var lista = especialidades().filter(function (e) { return !fN || e.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').indexOf(fN) > -1; });
    var total = especialidades().reduce(function (a, e) { return a + nomes(mesEcra, e).length; }, 0);
    root.innerHTML =
      '<div class="esc-top">' +
        '<div class="field"><label for="esc-mes">Mês da escala</label><input type="month" id="esc-mes" value="' + mesEcra + '"></div>' +
        '<div class="field" style="flex:1;min-width:180px"><label for="esc-filtro">Procurar especialidade</label><input type="text" id="esc-filtro" placeholder="Ex.: Pediatria" value="' + esc(filtro) + '"></div>' +
        '<button type="button" class="btn btn-out" id="esc-copiar">Copiar a escala de ' + nomeMes(mesAnterior(mesEcra)) + '</button>' +
      '</div>' +
      '<p class="field-hint" style="margin:-4px 0 12px">Escala de <b>' + nomeMes(mesEcra) + '</b> · ' + total + ' médico(s) registado(s). Os nomes ficam guardados e aparecem no Registo Diário como botões, sempre escritos da mesma forma.</p>' +
      '<div class="esc-grid">' + lista.map(function (e) {
        var ns = nomes(mesEcra, e), rec = ler(mesEcra, e).medicos;
        return '<div class="esc-card" data-esp="' + esc(e) + '"><h4>' + esc(e) + '<small>' + ns.length + ' médico(s)</small></h4>' +
          (ns.length ? '<div class="esc-chips">' + ns.map(function (n) { var k = chaveNome(n); return '<span class="esc-chip"><span class="esc-nm">' + esc(n) + '</span><button type="button" class="esc-ed" data-ed="' + esc(k) + '" data-nome="' + esc(n) + '" title="Editar o nome" aria-label="Editar ' + esc(n) + '"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button><button type="button" data-rem="' + esc(k) + '" title="Tirar da escala" aria-label="Tirar ' + esc(n) + ' da escala">×</button></span>'; }).join('') + '</div>' : '<p class="esc-vazio">Ainda sem médicos nesta escala.</p>') +
          '<div class="esc-add"><input type="text" list="ce-escala-dl-todos" placeholder="Nome e apelido (vários: separe por vírgulas)" aria-label="Adicionar médico a ' + esc(e) + '"><button type="button" class="btn btn-navy small" data-add="1">Adicionar</button></div></div>';
      }).join('') + '</div>';
    datalist('ce-escala-dl-todos', catalogo(''));
    var mesI = document.getElementById('esc-mes');
    mesI.addEventListener('change', function () { if (!mesI.value) return; mesEcra = mesI.value; render(); sincronizarMes(mesEcra).then(function (m) { if (m) render(); }); });
    var fI = document.getElementById('esc-filtro');
    fI.addEventListener('input', function () { var pos = fI.selectionStart; render(); var n = document.getElementById('esc-filtro'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} });
    document.getElementById('esc-copiar').addEventListener('click', function () {
      var ant = mesAnterior(mesEcra), n = 0;
      especialidades().forEach(function (e) { nomes(ant, e).forEach(function (nome) { if (adicionar(mesEcra, e, nome)) n++; }); });
      if (typeof toast === 'function') toast(n ? '✓ ' + n + ' médico(s) copiados de ' + nomeMes(ant) + '.' : 'Nada a copiar de ' + nomeMes(ant) + '.');
      render(); atualizarRegisto();
    });
    root.querySelectorAll('.esc-card').forEach(function (card) {
      var esp = card.dataset.esp, inp = card.querySelector('input');
      function add() {
        var lista = separar(inp.value); if (!lista.length) return;
        var maus = lista.filter(function (n) { return !completo(n); }), novos = [], ja = 0;
        lista.filter(completo).forEach(function (n) { if (adicionar(mesEcra, esp, n)) novos.push(n); else ja++; });
        if (typeof toast === 'function') {
          if (maus.length) toast('«' + maus.join('», «') + '»: escreva pelo menos dois nomes (nome e apelido) para identificar o médico.');
          else if (novos.length) toast('✓ ' + novos.join(', ') + ' na escala de ' + esp + '.');
          else if (ja) toast('Este médico já está na escala.');
        }
        render(); atualizarRegisto();
        var novo0 = document.querySelector('.esc-card[data-esp="' + esp.replace(/"/g, '\\"') + '"] input'); if (novo0 && maus.length) novo0.value = maus.join(', ');
        var novo = document.querySelector('.esc-card[data-esp="' + esp.replace(/"/g, '\\"') + '"] input'); if (novo) novo.focus();
      }
      card.querySelector('[data-add]').addEventListener('click', add);
      inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); add(); } });
      card.querySelectorAll('[data-ed]').forEach(function (b) {
        b.addEventListener('click', function () {
          var chip = b.closest('.esc-chip'); if (!chip || chip.classList.contains('a-editar')) return;
          var nm = chip.querySelector('.esc-nm'), i = document.createElement('input');
          i.type = 'text'; i.className = 'esc-ed-in'; i.value = b.dataset.nome; i.style.width = Math.max(10, b.dataset.nome.length + 2) + 'ch';
          chip.classList.add('a-editar'); nm.replaceWith(i); i.focus(); i.select();
          var feito = false;
          function fim(gravar) {
            if (feito) return; feito = true;
            var lista = gravar ? separar(i.value) : [];
            if (gravar && lista.length && (lista.length > 1 || !completo(lista[0]))) {
              if (typeof toast === 'function') toast(lista.length > 1 ? 'Edite um médico de cada vez (sem vírgulas).' : '«' + lista[0] + '»: escreva pelo menos dois nomes (nome e apelido).');
              lista = [];
            }
            if (lista.length && lista[0] !== b.dataset.nome) { renomear(mesEcra, esp, b.dataset.ed, lista[0]); if (typeof toast === 'function') toast('✓ Nome alterado para ' + lista[0] + '. Os registos já feitos não mudam.'); }
            render(); atualizarRegisto();
          }
          i.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); fim(true); } else if (ev.key === 'Escape') { ev.preventDefault(); fim(false); } });
          i.addEventListener('blur', function () { fim(true); });
        });
      });
      card.querySelectorAll('[data-rem]').forEach(function (b) { b.addEventListener('click', function () { remover(mesEcra, esp, b.dataset.rem); render(); atualizarRegisto(); }); });
    });
  }

  // ── Registo Diário: botões com os médicos da escala ──
  function atualizarRegisto() {
    var espEl = document.getElementById('f-especialidade'), dataEl = document.getElementById('f-data');
    if (!espEl) return;
    var esp = espEl.value, mes = mesDe((dataEl && dataEl.value) || '') || mesAtual();
    var daEscala = esp ? nomes(mes, esp).filter(completo) : [];
    datalist('ce-escala-dl', daEscala.concat(catalogo(esp).filter(function (n) { return daEscala.indexOf(n) < 0; })));
    document.querySelectorAll('#paginas-medicos .pagina-medico').forEach(function (pg) {
      var inp = pg.querySelector('.medico-nome-input'), btn = pg.querySelector('.btn-add-medico-nome');
      if (!inp || !btn) return;
      inp.setAttribute('list', 'ce-escala-dl'); inp.setAttribute('autocomplete', 'off');
      var row = inp.closest('.enf-add-row') || inp.parentNode, box = pg.querySelector('.ce-esc-sug');
      if (!box) { box = document.createElement('div'); box.className = 'ce-esc-sug'; row.parentNode.insertBefore(box, row.nextSibling); }
      var ja = Array.prototype.map.call(pg.querySelectorAll('.medico-nome-chips .enf-chip'), function (c) { return chaveNome(c.dataset.nome || c.textContent); });
      var livres = daEscala.filter(function (n) { return ja.indexOf(chaveNome(n)) < 0; });
      box.innerHTML = !esp ? '' : daEscala.length
        ? (livres.length ? '<span>Escala de ' + esc(nomeMes(mes)) + ':</span>' + livres.map(function (n) { return '<button type="button" data-nome="' + esc(n) + '">+ ' + esc(n) + '</button>'; }).join('') : '')
        : '<span>Sem escala de ' + esc(nomeMes(mes)) + ' para ' + esc(esp) + '. <a href="#" data-ir-escala="1">Registar a escala</a></span>';
      box.querySelectorAll('button[data-nome]').forEach(function (b) { b.addEventListener('click', function () { inp.value = b.dataset.nome; btn.click(); setTimeout(atualizarRegisto, 50); }); });
      var ir = box.querySelector('[data-ir-escala]'); if (ir) ir.addEventListener('click', function (ev) { ev.preventDefault(); mesEcra = mes; if (window.CE && CE.nav) CE.nav('escala'); });
      var aviso = pg.querySelector('.ce-esc-aviso');
      if (ja.length > 1) {
        var chipsEl = pg.querySelector('.medico-nome-chips') || box; if (!aviso) { aviso = document.createElement('div'); aviso.className = 'ce-esc-aviso'; } if (aviso.previousSibling !== chipsEl) chipsEl.parentNode.insertBefore(aviso, chipsEl.nextSibling);
        aviso.textContent = 'Médicos em equipa neste consultório: cada um aparece com o seu nome na produtividade. Pode indicar as consultas de cada médico (opcional).';
      } else if (aviso) aviso.remove();
    });
  }

  var tAtual = null;
  function agendar() { clearTimeout(tAtual); tAtual = setTimeout(atualizarRegisto, 120); }
  function ligar() {
    var cont = document.getElementById('paginas-medicos');
    if (!cont) return false;
    new MutationObserver(function (muts) { if (muts.some(function (m) { return !(m.target.classList && m.target.classList.contains('ce-esc-sug')); })) agendar(); }).observe(cont, { childList: true, subtree: true });
    ['f-especialidade', 'f-data'].forEach(function (id) { var el = document.getElementById(id); if (el) { el.addEventListener('change', function () { agendar(); var d = document.getElementById('f-data'); sincronizarMes(mesDe(d && d.value) || mesAtual()).then(function (m) { if (m) agendar(); }); }); } });
    var nav = document.getElementById('nav-escala');
    if (nav) nav.addEventListener('click', function () { render(); sincronizarMes(mesEcra || mesAtual()).then(function (m) { if (m) render(); }); });
    return true;
  }

  store.pronto.then(function () {
    var n = 0, iv = setInterval(function () { if (ligar() || ++n > 80) clearInterval(iv); }, 250);
    carregarCatalogoSessoes().then(agendar);
    var tentativas = 0, iv2 = setInterval(function () {
      if (window.__fbReady || ++tentativas > 60) {
        clearInterval(iv2);
        var d = document.getElementById('f-data');
        sincronizarMes(mesDe(d && d.value) || mesAtual()).then(function () { agendar(); if (document.getElementById('view-escala') && document.getElementById('view-escala').classList.contains('on')) render(); });
      }
    }, 500);
    render(); agendar();
  });

  window.CEEscala = { nomes: nomes, adicionar: adicionar, remover: remover, sincronizarMes: sincronizarMes, render: render, atualizarRegisto: atualizarRegisto };
})();
