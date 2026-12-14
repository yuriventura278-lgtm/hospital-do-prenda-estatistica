// ── ZELO — "Última alteração" nas páginas de registo que ainda não a tinham ──
// Movimento Hospitalar, Movimento do Banco de Urgência, Controlo de Pacientes,
// Reprografia, Psicologia, Ficha Operatória, Secretaria Geral e Controlo de
// Faltas passam a mostrar a mesma etiqueta das outras páginas de registo:
// "Última alteração: <nome> às <hora>" (mesmos ids, por isso fica com o mesmo
// aspeto e o mesmo comportamento no telemóvel — ver zelo_menu_flutuante.js).
//
// Quem e quando: cada gravação feita pela pessoa nesta página (envio para o
// servidor, ou gravação local nas páginas que só guardam no aparelho) regista
// { nome, ts } em ultimas_alteracoes/<página>, para todos os computadores
// verem a mesma informação. Gravações automáticas (sincronização ao abrir a
// página) não contam: só as que acontecem logo a seguir a um clique/tecla.
(function () {
  if (window.__zeloUltAlt || window.self !== window.top) return;
  var ficheiro = decodeURIComponent((location.pathname.split('/').pop() || ''));
  var PAGINAS = /^([a-z_]+_movimento|banco_urgencia|controlo_pacientes_[a-z_]+|reprografia|psicologia_atendimento|bloco_operatorio_ficha_operatoria|secretaria_geral|controlo_faltas_gepedema)\.html$/;
  // Páginas que já têm a sua própria etiqueta (por dia): quando ela fica
  // vazia (dia sem autor guardado), mostra a última alteração da página.
  var REUTILIZAR = /^(imagiologia_radiologia_geral|laboratorio_geral|hemoterapia|consulta_externa_geral|farmacia_central|Oftalmologia|Otorrinolaringologia|banco_fisioterapia_v1-1-1|registo_vih_hemoterapia|registo_vih_laboratorio|bloco_operatorio_registo_diario)\.html$/;
  var reutilizar = REUTILIZAR.test(ficheiro);
  // Procedimentos de Enfermagem (cada serviço): a etiqueta passa a mostrar só
  // quem alterou por último ESTA página (este serviço) — antes mostrava o
  // autor guardado na cópia local do dia, que é partilhada pelas páginas de
  // procedimentos no mesmo computador (podia aparecer quem gravou noutro
  // serviço, ex.: Maxilo Facial ao abrir Ortopedia).
  var proc = /^procedimentos_enfermagem_(?!index)[a-z_]+\.html$/.test(ficheiro);
  if (!PAGINAS.test(ficheiro) && !reutilizar && !proc) return;
  // Controlo de Pacientes e Movimento Hospitalar: só conta quando os dados
  // desta página mudam de facto neste aparelho (zelo_sync_objeto.js avisa
  // com 'zelo:alteracao-local'); reenvios da sincronização não contam.
  var sinc = /^([a-z_]+_movimento|controlo_pacientes_[a-z_]+)\.html$/.test(ficheiro);
  window.__zeloUltAlt = true;

  // Páginas que só guardam neste aparelho: conta a gravação destas chaves.
  var LOCAL = {
    'secretaria_geral.html': /^(hp_|sec_|secretaria)/i,
    'controlo_faltas_gepedema.html': /falt|feria/i
  };
  // Caminho já permitido pelas regras do Firebase (registos_sistemas_locais/$modulo/$data).
  // UCI e Cuidados Intermédios (uma só página): cada unidade mantém a sua etiqueta de sempre.
  var pag = window.CP_UCI ? 'controlo_pacientes_' + window.CP_UCI.slug + '.html' : ficheiro;
  var CHAVE = 'registos_sistemas_locais/ultimas_alteracoes/' + pag.replace(/\.html$/, '').replace(/[.#$\[\]\/]/g, '_');
  var LS = (proc ? 'zeloUltAlt2_' : 'zeloUltAlt_') + pag;
  var IGNORAR = /^(registos_sistemas_locais\/ultimas_alteracoes|users|presenca|auditoria|audit|logs|sessoes|avisos)/;

  function doisNomes(n) {
    if (typeof window.zeloDoisNomes === 'function') return window.zeloDoisNomes(n);
    var p = String(n || '').trim().split(/\s+/);
    return p.length > 1 ? p[0] + ' ' + p[p.length - 1] : (p[0] || '');
  }
  // «Última alteração» = a pessoa ALTEROU dados e gravou. Não conta: mudar de
  // dia/mês, pesquisar, filtrar, abrir relatórios, «Editar», nem «Guardar»
  // sem ter mudado nada. Só eventos reais da pessoa (isTrusted) contam.
  var edicaoTs = 0, ultimoRegisto = 0;
  var NAV_CAMPO = /^(regdate|data|data-fim|datafim|bu-data|dnh-data|data-registo|rs-data|rm-mes|hist-mes|dash-mes)$|(^|[-_])(pesq|pesquisa|busca|search|filtro|filter|r-ref|r-tipo|ref|periodo|month|mes|ano|year|spec|semana)([-_]|$)/i;
  var NAV_BOTAO = /guardar|gravar|salvar|anterior|seguinte|pr[oó]xim|hoje|ontem|\bver\b|abrir|pdf|imprim|relat|hist[oó]rico|tema|in[ií]cio|menu|fechar|cancelar|voltar|pesquis|filtr|export|excel|whatsapp|e-?mail|visualiz|descarreg|backup|sair|mostrar|esconder|atualiz|sincron|editar|copiar|ajuda|corrigir|‹|›|←|→|«|»/i;
  var FORA = '.zc-cab,header,nav,#zas-panel,#zas-btn,#zmf-panel,#zmf-btn,[data-vista],[data-per],.bu-lado,.dnh-nav,#last-saved-status';
  function campoDeDados(c) {
    if (!c || !/^(INPUT|SELECT|TEXTAREA)$/.test(c.tagName)) return false;
    if (/^(date|month|week|search|button|submit)$/i.test(c.type || '')) return false;
    if (NAV_CAMPO.test(c.id || '') || NAV_CAMPO.test(c.name || '')) return false;
    return !(c.closest && c.closest(FORA));
  }
  function aoEditar(e) { if (e.isTrusted && campoDeDados(e.target)) edicaoTs = Date.now(); }
  document.addEventListener('input', aoEditar, true);
  document.addEventListener('change', aoEditar, true);
  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !e.target.closest) return;
    var b = e.target.closest('button,[role=button]'); if (!b || b.closest(FORA)) return;
    var txt = (b.textContent || '') + ' ' + (b.title || '') + ' ' + (b.getAttribute('aria-label') || '');
    if (!NAV_BOTAO.test(txt)) edicaoTs = Date.now();   // +/−, eliminar, dar saída, adicionar…
  }, true);
  function gesto() {
    return edicaoTs > ultimoRegisto && Date.now() - edicaoTs < 30 * 60000;
  }

  var el, nomeEl, horaEl, atual = null;
  function hora(ts) {
    var d = new Date(ts), h = new Date();
    var hh = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (d.toDateString() === h.toDateString()) return hh;
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + hh;
  }
  function mostrar(info, forcar) {
    if (!info || !info.ts || !el) return;
    // Procedimentos: só vale o registo novo (v2), feito por uma alteração
    // real NESTA página; registos antigos podiam trazer o autor doutra.
    if (proc && info.v !== 2) return;
    if (!forcar && atual && atual.ts >= info.ts && el.dataset.zeloUlt === '1') return;
    if (!atual || info.ts >= atual.ts) atual = info;
    info = atual;
    el.dataset.zeloUlt = '1';
    nomeEl.textContent = info.nome || '—';
    var dataEl = document.getElementById('last-saved-date');
    if (proc && dataEl) {
      var d = new Date(info.ts);
      dataEl.textContent = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
      horaEl.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      el.title = 'Última alteração feita nesta página (' + servicoNome() + ') por ' + (info.nome || '—') + ', em ' +
        d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'long', year: 'numeric' }) + ' às ' + horaEl.textContent +
        (info.dia ? ' — no registo de ' + info.dia.split('-').reverse().join('/') : '') + ' · clique para ver o histórico';
    } else horaEl.textContent = hora(info.ts);
    el.style.display = 'inline-flex';
    try { localStorage.setItem(LS, JSON.stringify(info)); } catch (e) {}
  }

  function servicoNome() { var t = document.title.split(/[—–-]/); return t[t.length - 1].trim() || 'este serviço'; }
  function criarEtiqueta() {
    var existente = document.getElementById('last-saved-status');
    if (existente && proc) {
      el = existente; nomeEl = document.getElementById('last-saved-name'); horaEl = document.getElementById('last-saved-time');
      if (!nomeEl || !horaEl) { el = null; return false; }
      // A página deixava de mostrar o autor da cópia local do dia: esconde
      // até sabermos quem alterou esta página.
      if (el.dataset.zeloUlt !== '1') el.style.display = 'none';
      window._mostrarHoraGuardado = function (nome, quando) {
        if (!nome && !quando) registar();          // gravação feita agora nesta página
        else if (atual) mostrar(atual);            // autor vindo do dia: ignora, repõe o da página
        else el.style.display = 'none';
      };
      try { mostrar(JSON.parse(localStorage.getItem(LS) || 'null')); } catch (e) {}
      return true;
    }
    if (existente && reutilizar) {
      el = existente; nomeEl = document.getElementById('last-saved-name'); horaEl = document.getElementById('last-saved-time');
      if (!nomeEl || !horaEl) { el = null; return false; }
      // A etiqueta mostra a última alteração feita NESTA página — já não muda
      // para o autor de cada dia quando se navega entre dias.
      if (el.dataset.zeloUlt !== '1') el.style.display = 'none';
      try { window._mostrarHoraGuardado = function () { if (atual) mostrar(atual, true); else el.style.display = 'none'; }; } catch (e) {}
      // Páginas cuja função própria não se pode substituir (ex.: Consulta Externa): repõe a informação certa.
      if (window.MutationObserver) new MutationObserver(function () {
        var n = document.getElementById('last-saved-name'), h = document.getElementById('last-saved-time');
        if (n && n !== nomeEl) nomeEl = n; if (h && h !== horaEl) horaEl = h;
        if (atual) { if (el.style.display === 'none' || nomeEl.textContent !== (atual.nome || '—') || el.dataset.zeloUlt !== '1') mostrar(atual, true); }
        else if (el.style.display !== 'none') el.style.display = 'none';
      }).observe(el, { attributes: true, attributeFilter: ['style'], childList: true, subtree: true, characterData: true });
      try { mostrar(JSON.parse(localStorage.getItem(LS) || 'null')); } catch (e) {}
      return true;
    }
    if (existente) return false;
    var cab = document.querySelector('.zc-cab');
    var id = cab && cab.querySelector('.zc-id');
    if (!cab || !id) return false;
    el = document.createElement('span');
    el.id = 'last-saved-status';
    el.style.display = 'none';
    el.innerHTML = 'Última alteração: <span id="last-saved-name">—</span> às <span id="last-saved-time">—</span>';
    nomeEl = el.querySelector('#last-saved-name'); horaEl = el.querySelector('#last-saved-time');
    // Lado direito do cabeçalho, antes dos botões: o último bloco com botões
    // que não seja o da identificação (logótipo + nome da página).
    var blocos = Array.prototype.filter.call(cab.querySelectorAll('*'), function (e) {
      return !e.contains(id) && !id.contains(e) && e.parentElement && e.parentElement.contains(id) &&
        e.querySelector('button,a') && !e.classList.contains('zc-deco');
    });
    var dir = cab.querySelector('.zc-acoes') || blocos[blocos.length - 1];
    if (dir) dir.insertBefore(el, dir.firstChild);
    else { el.style.marginLeft = 'auto'; id.parentNode.insertBefore(el, id.nextSibling); }
    try { mostrar(JSON.parse(localStorage.getItem(LS) || 'null')); } catch (e) {}
    if (typeof window.zeloColocarEtiqueta === 'function') window.zeloColocarEtiqueta();
    if (typeof window.zeloUltIniciar === 'function') window.zeloUltIniciar();
    return true;
  }

  // Regista uma alteração feita agora pela pessoa.
  var tRegisto = null, escrever = null;
  function registar() {
    if (!gesto()) return;
    ultimoRegisto = Date.now();
    var info = { nome: doisNomes(sessionStorage.getItem('zeloNome') || '') || 'Utilizador', ts: Date.now() };
    if (proc) { info.v = 2; try { if (typeof currentLoadedDate !== 'undefined' && currentLoadedDate) info.dia = currentLoadedDate; } catch (e) {} }
    mostrar(info);
    clearTimeout(tRegisto);
    tRegisto = setTimeout(function () {
      if (escrever) escrever(CHAVE, info).catch(function () {});
    }, 1200);
  }

  // Envolve as funções de gravação da página (servidor e fila offline).
  function envolver(nome) {
    var f = window[nome];
    if (typeof f !== 'function' || f.__zeloUlt) return;
    var novo = function (path) {
      var r = f.apply(this, arguments);
      // Procedimentos: só conta a gravação real da página (persist →
      // _mostrarHoraGuardado()), nunca envios automáticos/sincronização.
      try { if (!proc && !sinc && !IGNORAR.test(String(path || ''))) registar(); } catch (e) {}
      return r;
    };
    novo.__zeloUlt = true;
    window[nome] = novo;
    if (nome === 'zeloQueueWrite' && !escrever) escrever = function (p, v) { return Promise.resolve(f(p, v)); };
    if (nome === '__fbSet' && !escrever) escrever = function (p, v) { return Promise.resolve(f(p, v)); };
  }
  if (sinc) window.addEventListener('zelo:alteracao-local', function () { registar(); });
  var regexLocal = LOCAL[ficheiro];
  if (regexLocal) {
    try {
      var setOrig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        setOrig.apply(this, arguments);
        try { if (this === window.localStorage && regexLocal.test(String(k)) && k !== LS) registar(); } catch (e) {}
      };
    } catch (e) {}
  }

  // Ainda sem registo por página: procura no histórico de alterações DESTE
  // serviço (registos_enf/<serviço>/<dia>/historico — só é escrito pela
  // própria página quando alguém altera dados nela) dos últimos 7 dias.
  // Não usa o autor guardado no dia (criadoPor), que pode vir doutra página.
  var semeado = false;
  function semear() {
    if (semeado || atual || typeof window.__fbGet !== 'function') return; semeado = true;
    var slug; try { slug = FB_SLUG; } catch (e) { return; }
    var dias = []; for (var i = 0; i < 7; i++) { var d = new Date(Date.now() - i * 86400000); dias.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); }
    Promise.all(dias.map(function (d) { return window.__fbGet('registos_enf/' + slug + '/' + d + '/historico').then(function (v) { return v ? { d: d, v: v } : null; }).catch(function () { return null; }); }))
      .then(function (l) {
        var melhor = null;
        l.forEach(function (x) {
          if (!x || typeof x.v !== 'object') return;
          Object.keys(x.v).forEach(function (k) {
            var h = x.v[k]; if (!h || !h.nome) return;
            var ts = Date.parse(h.ts || '') || 0;
            if (ts && (!melhor || ts > melhor.ts)) melhor = { nome: doisNomes(h.nome), ts: ts, dia: x.d, v: 2 };
          });
        });
        if (melhor && !atual) mostrar(melhor);
      });
  }

  var escutando = false;
  function ligar() {
    ['zeloQueueWrite', 'zeloQueueUpdate', '__fbSet', '__fbUpdate'].forEach(envolver);
    if (!escutando && window.__fbReady) {
      escutando = true;
      try {
        if (typeof window.__fbListen === 'function') window.__fbListen(CHAVE, function (v) { v = v && typeof v.val === 'function' ? v.val() : v; if (v && (!proc || v.v === 2)) mostrar(v); else if (proc) semear(); });
        else if (typeof window.__fbGet === 'function') window.__fbGet(CHAVE).then(mostrar).catch(function () {});
      } catch (e) {}
    }
  }

  var n = 0;
  var iv = setInterval(function () {
    if (!el) criarEtiqueta();
    ligar();
    if ((el && escutando) || ++n > 60) clearInterval(iv);
  }, 500);
  // As funções podem ser (re)definidas mais tarde pelo módulo Firebase da página.
  setTimeout(ligar, 8000); setTimeout(ligar, 20000);
})();
