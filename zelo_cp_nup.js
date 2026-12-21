// ── ZELO — Controlo de Pacientes: Processo clínico, NUP único e regressos ──
// Partilhado pelas 8 páginas de Controlo de Pacientes.
// • Um NUP = um só doente (um processo). O mesmo doente pode voltar: cada
//   regresso é um novo internamento do MESMO processo (episodio 2, 3, …),
//   guardado à parte (chave nup_<NUP>_e2 …) — nada do anterior é alterado.
// • Não deixa registar: o NUP de outro doente (nome diferente), nem um
//   doente que já está internado — neste serviço ou em QUALQUER outro (um
//   doente só pode estar internado num serviço de cada vez; para mudar de
//   serviço, o serviço onde está regista primeiro a saída/transferência).
// • Cada internamento guarda o serviço onde foi feito. Se o doente sai e
//   volta, pode ser internado noutro serviço, e o processo mostra todos os
//   internamentos anteriores, de todos os serviços.
// • "Anular registo" elimina o registo de vez: sai da lista, do processo
//   clínico e das estatísticas e não se guarda nenhuma cópia (a pedido do
//   Serviço de Estatística). Fica só a marca da anulação (chave e hora do
//   registo, sem dados do doente) para um computador desatualizado não o
//   fazer voltar. Um doente anulado é como se nunca tivesse sido internado:
//   se for registado de novo, é o 1.º internamento.
// • Sem arquivo e sem cópias de anulados (a pedido do Serviço de Estatística):
//   o arquivo antigo de registos anulados (de antes desta mudança) é apagado
//   uma vez — no servidor e em cada computador — e os doentes anulados saem
//   também das cópias diárias do Controlo de Pacientes deste computador.
//   O arquivo das SAÍDAS antigas (zelo_cp_arquivo.js) é outra coisa e fica.
// • Menu "Processo clínico": pesquisa por nome ou NUP, neste serviço ou em
//   todos os serviços, com todos os internamentos de cada doente.
// • Novo Paciente: pesquisa por nome ou NUP para reutilizar o processo de
//   quem volta (preenche nome, NUP, género e idade).
(function () {
  if (window.__zeloCpNup) return;
  window.__zeloCpNup = true;

  var SERVICOS = [['medicina_interna', 'Medicina Interna'], ['cirurgia_geral', 'Cirurgia Geral'], ['ortopedia', 'Ortopedia'], ['neurocirurgia', 'Neurocirurgia'],
    ['maxilo_facial', 'Maxilo-Facial'], ['nefrologia', 'Nefrologia'], ['uci_intensivo', 'UCI — Intensivos'], ['uci_intermedio', 'Cuidados Intermédios'], ['pequena_cirurgia', 'Pequena Cirurgia']];
  var FUNCOES = { admin: 'Administrador', chefe_servico: 'Chefe de Serviço', enfermeiro_chefe: 'Enfermeiro(a) Chefe', enfermeiro: 'Enfermeiro(a)', secretario: 'Secretário(a)', medico: 'Médico(a)' };

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function nupN(v) { return String(v == null ? '' : v).trim(); }
  function mesmoNome(a, b) {
    a = norm(a); b = norm(b); if (!a || !b) return true; if (a === b) return true;
    var x = a.split(' '), y = b.split(' ');
    return x[0] === y[0] && x[x.length - 1] === y[y.length - 1];
  }
  function pacientes() { try { return (typeof data !== 'undefined' && data && Array.isArray(data.patients)) ? data.patients : []; } catch (e) { return []; } }
  function slug() { try { return String(FB_PACIENTES_PATH).split('/').pop(); } catch (e) { return ''; } }
  function nomeServ(s) { var r = SERVICOS.filter(function (x) { return x[0] === s; })[0]; return r ? r[1] : s; }
  function fmt(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : '—'; }
  function hora(iso) { var s = String(iso || ''); return s.length >= 16 ? ' ' + s.slice(11, 16) : ''; }
  function dias(a, b) { var d = Math.floor((new Date(String(b || '').slice(0, 10)) - new Date(String(a || '').slice(0, 10))) / 86400000); return isNaN(d) ? null : Math.max(0, d); }
  function hoje() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function chaveSegura(t) { return String(t).replace(/[.#$\[\]\/]/g, '_'); }

  // ── Arquivo antigo de registos anulados: só para o apagar (ver limpeza abaixo) ──
  var LS_ARQ = function () { return 'cp_arquivo_' + slug(); };
  var P_ARQ_ANUL = 'registos_sistemas_locais/controlo_pacientes_arquivo/';
  function arquivoLocal() { try { return JSON.parse(localStorage.getItem(LS_ARQ()) || '{}') || {}; } catch (e) { return {}; } }
  function quem() {
    var nome = '', role = '';
    try { nome = sessionStorage.getItem('zeloNome') || sessionStorage.getItem('zeloEmail') || ''; role = sessionStorage.getItem('zeloRole') || ''; } catch (e) {}
    return { nome: nome || 'Utilizador', funcao: FUNCOES[role] || role };
  }
  // Anulação (eliminar de vez): esquece este registo nas memórias desta página.
  window.zeloCpAnulado = function (p) {
    if (!p) return; var nup = nupN(p.nup);
    if (nup) delete porNUP[nup];
    if (indice) indice = indice.filter(function (q) { return !(q.servico === slug() && nupN(q.nup) === nup && String(q.n) === String(p.n)); });
  };
  // Já não se guarda cópia de registos anulados (eliminar de vez = sem arquivo).
  window.zeloCpArquivar = function () {};

  // ── Índice do hospital (todos os serviços), lido só quando é preciso ──
  var indice = null, indiceTs = 0, aCarregar = null;
  function lerIndice(forcar) {
    if (!forcar && indice && Date.now() - indiceTs < 10 * 60000) return Promise.resolve(indice);
    if (aCarregar) return aCarregar;
    if (typeof window.__fbGet !== 'function') return Promise.resolve(indice || []);
    aCarregar = Promise.all(SERVICOS.map(function (s) {
      return Promise.all([
        window.__fbGet('registos_sistemas_locais/controlo_pacientes/' + s[0] + '/snapshot/pacientes').catch(function () { return null; })
      ]).then(function (r) {
        var l = [];
        Object.keys(r[0] || {}).forEach(function (k) { var p = r[0][k]; if (p && typeof p === 'object') l.push(Object.assign({}, p, { servico: s[0] })); });
        return l;
      });
    })).then(function (ls) { indice = [].concat.apply([], ls); indiceTs = Date.now(); aCarregar = null; return indice; })
      .catch(function () { aCarregar = null; return indice || []; });
    return aCarregar;
  }
  // Todos os episódios conhecidos: os deste serviço (dados atuais, sempre
  // frescos) + os dos outros serviços (índice).
  function todos(incluirOutros) {
    var s = slug(), l = pacientes().map(function (p) { return Object.assign({}, p, { servico: s, _local: true }); });
    if (incluirOutros && indice) indice.forEach(function (p) { if (p.servico !== s) l.push(p); });
    return l;
  }

  // ── Internamentos deste NUP em todos os serviços (só as chaves desse NUP) ──
  // Lê em cada serviço só os registos nup_<NUP>, nup_<NUP>_e2… (poucos bytes).
  var porNUP = {};
  function internamentosNUP(nup, forcar) {
    nup = nupN(nup); if (!nup) return Promise.resolve([]);
    var c = porNUP[nup];
    if (c && !forcar && (c.p || Date.now() - c.ts < 60000)) return c.p || Promise.resolve(c.eps);
    var k = chaveSegura('nup_' + nup);
    var ler = function (s) {
      var base = 'registos_sistemas_locais/controlo_pacientes/' + s + '/snapshot/pacientes';
      if (typeof window.__fbGetRange === 'function') return window.__fbGetRange(base, k, k + '_e\uf8ff').catch(function () { return null; });
      return window.__fbGet(base + '/' + k).then(function (v) { var o = {}; if (v) o[k] = v; return o; }).catch(function () { return null; });
    };
    if (typeof window.__fbGet !== 'function') return Promise.resolve([]);
    var pr = Promise.all(SERVICOS.map(function (s) {
      return ler(s[0]).then(function (v) {
        return Object.keys(v || {}).filter(function (kk) { var p = v[kk]; return p && typeof p === 'object' && nupN(p.nup) === nup && !p.anulado; })
          .map(function (kk) { return Object.assign({}, v[kk], { servico: s[0], _chave: kk }); });
      });
    }).concat([typeof window.zeloCpArquivoNUP === 'function' ? window.zeloCpArquivoNUP(nup) : Promise.resolve([])])).then(function (ls) {
      // Internamentos arquivados (saídas antigas) juntam-se aos do bloco de cada serviço.
      var arq = ls.pop() || [], eps = [].concat.apply([], ls), tem = {};
      eps.forEach(function (p) { tem[p.servico + '|' + p._chave] = 1; });
      arq.forEach(function (p) { if (!tem[p.servico + '|' + p._chave]) eps.push(p); });
      porNUP[nup] = { ts: Date.now(), eps: eps }; return eps; })
      .catch(function () { porNUP[nup] = { ts: Date.now(), eps: [] }; return []; });
    porNUP[nup] = { ts: Date.now(), eps: (c && c.eps) || [], p: pr };
    pr.then(function () { if (porNUP[nup]) delete porNUP[nup].p; });
    return pr;
  }
  window.zeloCpInternamentosNUP = internamentosNUP;

  // Volta a tentar registar sozinho depois de uma verificação — uma só vez, e só
  // se a janela Novo Paciente continuar aberta com o mesmo NUP (evita repetições).
  var repetirPendente = null;
  function repetirDepois(promessa, nup) {
    if (repetirPendente === nup) return;
    repetirPendente = nup;
    promessa.then(function () {
      repetirPendente = null;
      var m = document.getElementById('novoModal'), f = document.getElementById('fNUP');
      if (!m || !m.classList.contains('active') || !f || nupN(f.value) !== nup) return;
      try { if (typeof addPaciente === 'function') addPaciente(); } catch (e) {}
    });
  }

  // ── Validação do NUP ──
  // Devolve { ok, msg, episodio, processo } — episodio > 1 = regresso.
  window.zeloCpValidarNUP = function (nup, nome, excluirN, soVerificar) {
    // soVerificar: chamada pelo aviso enquanto se escreve — nunca regista sozinha.
    nup = nupN(nup); if (!nup) return { ok: false, msg: 'Indique o NUP do doente.' };
    var mesmos = pacientes().filter(function (p) { return nupN(p.nup) === nup && (excluirN == null || p.n !== excluirN); });
    var outroNome = mesmos.filter(function (p) { return !mesmoNome(p.nome, nome); })[0];
    if (outroNome) return { ok: false, msg: 'O NUP ' + nup + ' pertence a ' + outroNome.nome + '. Cada NUP é de um só doente — verifique o número ou pesquise o doente pelo nome.' };
    // Os outros serviços ainda estão a ser lidos: espera e volta a tentar
    // sozinho (não deixa passar um NUP de outro doente por falta de dados).
    // (Sem espera: antes o registo ficava parado «A verificar o NUP…» até ler os outros
    // serviços. Agora regista logo; a verificação nos outros serviços corre por trás e
    // confirmarUnico() avisa depois se o doente estiver internado noutro serviço.)
    var internado = mesmos.filter(function (p) { return p.status === 'internado'; })[0];
    if (internado) return { ok: false, msg: internado.nome + ' (NUP ' + nup + ') já está internado neste serviço desde ' + fmt(internado.dataEntrada) + '. Registe primeiro a saída.' };
    // Internado noutro serviço? Verifica sempre no servidor (dados frescos) antes de registar.
    if (excluirN == null) {
      var c = porNUP[nup];
      // Usa o que já foi lido dos outros serviços (sem esperar pelo servidor). Se ainda não
      // há leitura recente, pede-a por trás e deixa registar já.
      if (!c || c.p || Date.now() - c.ts > 60000) { if (!(c && c.p)) internamentosNUP(nup, true); c = (c && !c.p && c.eps) ? c : { eps: [] }; }
      var outroDono = c.eps.filter(function (p) { return p.servico !== slug() && !mesmoNome(p.nome, nome); })[0];
      if (outroDono) return { ok: false, msg: 'O NUP ' + nup + ' pertence a ' + outroDono.nome + ' (' + nomeServ(outroDono.servico) + '). Cada NUP é de um só doente.' };
      var noutro = c.eps.filter(function (p) { return p.servico !== slug() && p.status === 'internado'; })[0];
      if (noutro) return { ok: false, msg: noutro.nome + ' (NUP ' + nup + ') está internado em ' + nomeServ(noutro.servico) + ' desde ' + fmt(noutro.dataEntrada) +
        '. Um doente não pode estar internado em dois serviços. Para o internar aqui, ' + nomeServ(noutro.servico) + ' tem de registar primeiro a saída (transferência).' };
    }
    // Ao alterar o NUP de um registo existente: também não pode ser o NUP de outro doente noutro serviço.
    if (excluirN != null) {
      var atual = pacientes().filter(function (p) { return p.n === excluirN; })[0];
      if (!atual || nupN(atual.nup) !== nup) {
        var cx = porNUP[nup];
        if (!cx || cx.p || Date.now() - cx.ts > 60000) { if (!(cx && cx.p)) internamentosNUP(nup, true); cx = (cx && !cx.p && cx.eps) ? cx : { eps: [] }; }
        var od = cx.eps.filter(function (p) { return p.servico !== slug() && !mesmoNome(p.nome, nome); })[0];
        if (od) return { ok: false, msg: 'O NUP ' + nup + ' pertence a ' + od.nome + ' (' + nomeServ(od.servico) + '). Cada NUP é de um só doente.' };
        var oi = cx.eps.filter(function (p) { return p.servico !== slug() && p.status === 'internado'; })[0];
        if (oi && atual && atual.status === 'internado') return { ok: false, msg: oi.nome + ' (NUP ' + nup + ') está internado em ' + nomeServ(oi.servico) + '. Um doente não pode estar internado em dois serviços.' };
      }
    }
    if (indice) {
      var fora = indice.filter(function (p) { return p.servico !== slug() && !p.anulado && nupN(p.nup) === nup && !mesmoNome(p.nome, nome); })[0];
      if (fora) return { ok: false, msg: 'O NUP ' + nup + ' pertence a ' + fora.nome + ' (' + nomeServ(fora.servico) + '). Cada NUP é de um só doente.' };
    }
    var maxEp = 0;
    mesmos.forEach(function (p) { maxEp = Math.max(maxEp, Number(p.episodio) || 1); });
    ((porNUP[nup] && porNUP[nup].eps) || []).forEach(function (p) { maxEp = Math.max(maxEp, Number(p.episodio) || 1); });
    // Registos anulados não contam: um doente anulado nunca foi internado.
    return { ok: true, episodio: maxEp ? maxEp + 1 : 1, processo: mesmos.length > 0 };
  };

  // ── Processos (agrupados por NUP) ──
  function processos(lista) {
    var g = {};
    lista.forEach(function (p) {
      if (p.anulado) return; // eliminados não aparecem
      var k = p.nup ? 'nup:' + nupN(p.nup) : 'n:' + p.servico + ':' + p.n;
      (g[k] = g[k] || { nup: nupN(p.nup), eps: [] }).eps.push(p);
    });
    return Object.keys(g).map(function (k) {
      var x = g[k];
      x.eps.sort(function (a, b) { return String(b.dataEntrada || '').localeCompare(String(a.dataEntrada || '')); });
      var ativo = x.eps.filter(function (p) { return !p.anulado; });
      x.ult = ativo[0] || x.eps[0];
      x.nome = x.ult.nome; x.genero = x.ult.genero; x.idade = x.ult.idade;
      x.internado = ativo.filter(function (p) { return p.status === 'internado'; })[0] || null;
      x.servicos = ativo.map(function (p) { return p.servico; }).filter(function (s, i, a) { return a.indexOf(s) === i; });
      return x;
    });
  }
  function procurar(q, incluirOutros) {
    var qn = norm(q), l = processos(todos(incluirOutros));
    if (qn) l = l.filter(function (x) { return norm(x.nome + ' ' + x.nup).indexOf(qn) >= 0 || x.eps.some(function (p) { return norm(p.nome).indexOf(qn) >= 0; }); });
    return l.sort(function (a, b) { return (b.internado ? 1 : 0) - (a.internado ? 1 : 0) || String(b.ult.dataEntrada || '').localeCompare(String(a.ult.dataEntrada || '')); });
  }
  function estadoTxt(x) {
    if (x.internado) return '<span class="cpn-e int">Internado · ' + esc(nomeServ(x.internado.servico)) + '</span>';
    var u = x.eps.filter(function (p) { return !p.anulado; })[0];
    if (!u) return '<span class="cpn-e anu">Só registos anulados</span>';
    return '<span class="cpn-e sai">Saiu ' + fmt(u.dataSaida) + (u.tipoSaida ? ' · ' + esc(u.tipoSaida) : '') + '</span>';
  }

  var css = document.createElement('style');
  css.textContent = [
    '.cpn-ov{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:2147483600;display:none;align-items:flex-start;justify-content:center;padding:24px 14px;overflow:auto}',
    '.cpn-ov.on{display:flex}',
    '.cpn-card{background:#fff;border-radius:18px;width:min(1100px,100%);box-shadow:0 24px 60px rgba(15,23,42,.35);overflow:hidden;font-family:Inter,"Segoe UI",Arial,sans-serif;color:#0F172A}',
    '.cpn-top{background:linear-gradient(90deg,#1E3A5F,#2B5A8A);color:#fff;padding:16px 20px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
    '.cpn-top h3{margin:0;font-size:1.15rem;font-weight:800}.cpn-top small{display:block;opacity:.8;font-size:.8rem;margin-top:2px}',
    '.cpn-top .x{margin-left:auto;width:36px;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.1);color:#fff;font-size:1.2rem;cursor:pointer}',
    '.cpn-barra{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:14px 20px;border-bottom:1px solid #E3E8F0}',
    '.cpn-q{flex:1;min-width:220px;display:flex;align-items:center;gap:8px;border:1.5px solid #D6E0EC;border-radius:12px;padding:0 12px;height:44px;background:#F8FAFC}',
    '.cpn-q input{border:0;background:transparent;outline:none;font:600 .95rem Inter,Arial,sans-serif;width:100%;color:#0F172A}',
    '.cpn-seg{display:flex;background:#F1F5F9;border-radius:11px;padding:3px}.cpn-seg button{border:0;background:transparent;border-radius:8px;padding:8px 12px;font:700 .8rem Inter,Arial,sans-serif;color:#475569;cursor:pointer}.cpn-seg button.on{background:#1E3A5F;color:#fff}',
    '.cpn-info{font:600 .8rem Inter,Arial,sans-serif;color:#64748B}',
    '.cpn-body{max-height:calc(100vh - 220px);overflow:auto}',
    '.cpn-t{width:100%;border-collapse:collapse;font-size:.88rem}',
    '.cpn-t th{position:sticky;top:0;background:#F8FAFC;text-align:left;font:800 .66rem Inter,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#64748B;padding:10px 12px;border-bottom:1px solid #E3E8F0}',
    '.cpn-t td{padding:10px 12px;border-bottom:1px solid #EEF2F7;vertical-align:middle}',
    '.cpn-t tr:hover td{background:#F4F8FC}',
    '.cpn-nup{font:700 .84rem ui-monospace,Consolas,monospace;color:#1E3A5F;background:#EEF4FB;border-radius:6px;padding:2px 7px}',
    '.cpn-e{display:inline-block;font:800 .72rem Inter,Arial,sans-serif;border-radius:999px;padding:4px 10px;white-space:nowrap}',
    '.cpn-id .cpn-e{white-space:normal;line-height:1.3}',
    '.cpn-e.int{background:#ECFDF5;color:#047857}.cpn-e.sai{background:#F1F5F9;color:#475569}.cpn-e.anu{background:#FEF2F2;color:#B91C1C}',
    '.cpn-bt{border:1px solid #D6E0EC;background:#fff;color:#1E3A5F;border-radius:9px;padding:6px 11px;font:700 .8rem Inter,Arial,sans-serif;cursor:pointer;white-space:nowrap}',
    '.cpn-bt.p{background:#1E3A5F;color:#fff;border-color:#1E3A5F}.cpn-bt.v{color:#047857;border-color:#A7F3D0;background:#ECFDF5}',
    '.cpn-vazio{padding:30px;text-align:center;color:#64748B}',
    '.cpn-det{padding:16px 20px}',
    '.cpn-id{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px}',
    '.cpn-id div{background:#F4F7FB;border-radius:12px;padding:10px 12px}.cpn-id span{display:block;font:800 .64rem Inter,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#64748B}.cpn-id b{font-size:.98rem}',
    '.cpn-ep{border:1px solid #E3E8F0;border-left:4px solid var(--c,#94A3B8);border-radius:12px;padding:10px 14px;margin-bottom:8px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}',
    '.cpn-ep .t{flex:1;min-width:220px}.cpn-ep .t b{font-size:.94rem}.cpn-ep .t div{font-size:.82rem;color:#475569;margin-top:3px}',
    '.cpn-ep.anu{background:#FFF7F7}',
    // Novo Paciente: pesquisa e aviso do NUP
    '.cpn-procura{background:#F4F8FC;border:1px solid #D6E2F0;border-radius:12px;padding:10px 12px;margin-bottom:12px}',
    '.cpn-procura label{display:block;font:800 .7rem Inter,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#1E3A5F;margin-bottom:6px}',
    '.cpn-procura input{width:100%;box-sizing:border-box;border:1.5px solid #D6E0EC;border-radius:10px;padding:9px 12px;font:600 .92rem Inter,Arial,sans-serif}',
    '.cpn-res{margin-top:6px;display:flex;flex-direction:column;gap:4px;max-height:220px;overflow:auto}',
    '.cpn-res button{display:flex;gap:10px;align-items:center;text-align:left;border:1px solid #E3E8F0;background:#fff;border-radius:10px;padding:8px 10px;cursor:pointer;font:500 .86rem Inter,Arial,sans-serif;color:#0F172A}',
    '.cpn-res button:hover{border-color:#2B5A8A;background:#EEF4FB}.cpn-res small{color:#64748B;display:block}',
    '.cpn-nupinfo{font:700 .78rem Inter,Arial,sans-serif;margin-top:5px;border-radius:8px;padding:6px 9px}',
    '.cpn-nupinfo.ok{background:#ECFDF5;color:#047857}.cpn-nupinfo.reg{background:#EEF4FB;color:#1E3A5F}.cpn-nupinfo.er{background:#FEF2F2;color:#B91C1C}',
    '.cpn-regresso{background:#EEF4FB;border:1px solid #BFD3EA;color:#1E3A5F;border-radius:10px;padding:8px 10px;font:700 .82rem Inter,Arial,sans-serif;margin-bottom:10px}',
    '@media(max-width:700px){.cpn-ov{padding:0}.cpn-card{border-radius:0;min-height:100vh}.cpn-body{max-height:none}.cpn-t thead{display:none}.cpn-t tr{display:block;border-bottom:1px solid #E3E8F0;padding:8px 4px}.cpn-t td{display:inline-block;border:0;padding:3px 8px}}'
  ].join('\n');
  document.head.appendChild(css);

  // ── Janela "Processo clínico" ──
  var ov = null, vista = { q: '', todos: false };
  function janela() {
    if (ov) return ov;
    ov = document.createElement('div'); ov.className = 'cpn-ov'; ov.id = 'cpn-processos';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-cpn-fechar]')) { ov.classList.remove('on'); return; }
      var b = e.target.closest('[data-cpn]'); if (!b) return;
      var a = b.dataset.cpn;
      if (a === 'este' || a === 'todos') { vista.todos = a === 'todos'; if (vista.todos) { lista(true); lerIndice().then(function () { lista(); }); } else lista(); }
      else if (a === 'abrir') detalhe(b.dataset.k);
      else if (a === 'abrirArq') {
        b.disabled = true; b.textContent = 'A abrir…';
        internamentosNUP(b.dataset.nup, true).then(function (eps) {
          var x = processos(eps.concat(pacientes().filter(function (p) { return nupN(p.nup) === nupN(b.dataset.nup); }).map(function (p) { return Object.assign({}, p, { servico: slug(), _local: true }); })))[0];
          if (!x) { b.textContent = 'Não encontrado'; return; }
          ultimaLista.push(x); detalhe(ultimaLista.length - 1);
        });
      }
      else if (a === 'voltar') lista();
      else if (a === 'ep') { ov.classList.remove('on'); if (window.ZeloCpProcesso) window.ZeloCpProcesso.abrir(+b.dataset.n); }
      else if (a === 'regresso') { ov.classList.remove('on'); regresso(b.dataset.k); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('on')) ov.classList.remove('on'); });
    return ov;
  }
  function abrirProcessos() {
    janela(); vista.q = ''; lista(); ov.classList.add('on');
    lerIndice().then(function () { if (ov.classList.contains('on') && vista.todos) lista(); });
    setTimeout(function () { var i = ov.querySelector('#cpn-q'); if (i) i.focus(); }, 50);
  }
  function topo(sub) {
    return '<div class="cpn-top"><div><h3>Processo clínico</h3><small>' + sub + '</small></div><button type="button" class="x" data-cpn-fechar aria-label="Fechar">×</button></div>';
  }
  var ultimaLista = [];
  function lista(aCarregarTodos) {
    var l = procurar(vista.q, vista.todos); ultimaLista = l;
    var h = topo('Todos os doentes — os processos nunca se apagam, mesmo depois da saída') +
      '<div class="cpn-barra"><label class="cpn-q"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><input id="cpn-q" type="text" placeholder="Pesquisar por nome ou NUP…" autocomplete="off" value="' + esc(vista.q) + '"></label>' +
      '<div class="cpn-seg"><button type="button" data-cpn="este" class="' + (vista.todos ? '' : 'on') + '">Este serviço</button><button type="button" data-cpn="todos" class="' + (vista.todos ? 'on' : '') + '">Todos os serviços</button></div>' +
      '<span class="cpn-info">' + (aCarregarTodos ? 'A ler os outros serviços…' : l.length + (l.length === 1 ? ' processo' : ' processos')) + '</span></div><div class="cpn-body">';
    if (!l.length) h += '<div class="cpn-vazio">' + (vista.q ? 'Nenhum processo encontrado para «' + esc(vista.q) + '».' : 'Ainda não há processos.') + '</div>';
    else {
      h += '<table class="cpn-t"><thead><tr><th>NUP</th><th>Nome</th><th>Género · Idade</th><th>Internamentos</th><th>Última entrada</th><th>Estado</th><th></th></tr></thead><tbody>';
      l.slice(0, 300).forEach(function (x, i) {
        var n = x.eps.filter(function (p) { return !p.anulado; }).length;
        h += '<tr><td><span class="cpn-nup">' + esc(x.nup || '—') + '</span></td><td><b>' + esc(x.nome) + '</b></td><td>' + esc(x.genero || '—') + (x.idade ? ' · ' + esc(x.idade) + ' anos' : '') + '</td>' +
          '<td>' + n + (x.servicos.length > 1 || (x.servicos[0] && x.servicos[0] !== slug()) ? ' <small style="color:#64748B">(' + x.servicos.map(nomeServ).join(', ') + ')</small>' : '') + '</td>' +
          '<td>' + fmt(x.ult.dataEntrada) + '</td><td>' + estadoTxt(x) + '</td><td><button type="button" class="cpn-bt p" data-cpn="abrir" data-k="' + i + '">Abrir processo</button></td></tr>';
      });
      h += '</tbody></table>';
    }
    h += '<div id="cpn-arq"></div>';
    ov.innerHTML = '<div class="cpn-card" role="dialog" aria-label="Processo clínico">' + h + '</div></div>';
    // Arquivo de saídas antigas: procura pelo início do nome ou do apelido (ou NUP exato).
    if (vista.q.trim().length >= 3 && typeof window.zeloCpArquivoNomes === 'function') {
      var qq = vista.q.trim();
      window.zeloCpArquivoNomes(qq).then(function (lr) {
        var box = ov.querySelector('#cpn-arq'); if (!box || vista.q.trim() !== qq) return;
        var ja = {}; l.forEach(function (x) { if (x.nup) ja[x.nup] = 1; });
        lr = lr.filter(function (x) { return x.nup && !ja[x.nup] && (vista.todos || x.servico === slug()); });
        var porN = {}; lr.forEach(function (x) { if (!porN[x.nup] || String(x.dataSaida) > String(porN[x.nup].dataSaida)) porN[x.nup] = x; });
        lr = Object.keys(porN).map(function (k) { return porN[k]; }); if (!lr.length) return;
        box.innerHTML = '<div style="padding:10px 14px 4px;font:800 .7rem Inter,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#64748B">No arquivo (saídas antigas)</div><table class="cpn-t"><tbody>' + lr.map(function (x) {
          return '<tr><td><span class="cpn-nup">' + esc(x.nup) + '</span></td><td><b>' + esc(x.nome) + '</b></td><td>' + esc(x.genero || '—') + (x.idade ? ' · ' + esc(x.idade) + ' anos' : '') + '</td><td>' + esc(nomeServ(x.servico)) + '</td><td>Saiu ' + fmt(x.dataSaida) + '</td><td><button type="button" class="cpn-bt p" data-cpn="abrirArq" data-nup="' + esc(x.nup) + '">Abrir processo</button></td></tr>';
        }).join('') + '</tbody></table>';
      });
    }
    var q = ov.querySelector('#cpn-q');
    q.addEventListener('input', function () { vista.q = q.value; var pos = q.selectionStart; lista(); var n = ov.querySelector('#cpn-q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} });
  }
  function detalhe(i) {
    var x = ultimaLista[+i]; if (!x) return;
    var eps = x.eps.slice().sort(function (a, b) { return String(a.dataEntrada || '').localeCompare(String(b.dataEntrada || '')); });
    var h = topo('NUP ' + esc(x.nup || '—') + ' · ' + esc(x.nome)) + '<div class="cpn-det">' +
      '<div class="cpn-id"><div><span>Nome</span><b>' + esc(x.nome) + '</b></div><div><span>NUP</span><b>' + esc(x.nup || '—') + '</b></div><div><span>Género</span><b>' + esc(x.genero || '—') + '</b></div>' +
      '<div><span>Idade (último registo)</span><b>' + (x.idade ? esc(x.idade) + ' anos' : '—') + '</b></div><div><span>Internamentos</span><b>' + eps.filter(function (p) { return !p.anulado; }).length + '</b></div><div><span>Estado</span><b>' + estadoTxt(x) + '</b></div></div>' +
      '<h4 style="margin:6px 0 10px;font:800 .8rem Inter,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#1E3A5F">Todos os internamentos</h4>';
    eps.forEach(function (p, k) {
      var cor = p.anulado ? '#DC2626' : p.status === 'internado' ? '#16A34A' : p.tipoSaida === 'Óbito' ? '#475569' : p.tipoSaida === 'Transferência' ? '#7C3AED' : '#0891B2';
      var nd = p.status === 'internado' ? dias(p.dataEntrada, hoje()) : dias(p.dataEntrada, p.dataSaida);
      var dg = window.zeloCpDiagnosticos ? window.zeloCpDiagnosticos(p).map(function (d) { return d.nome + (d.cid ? ' (' + d.cid + ')' : ''); }).join('; ') : (p.diagnostico || '');
      h += '<div class="cpn-ep' + (p.anulado ? ' anu' : '') + '" style="--c:' + cor + '"><div class="t"><b>' + (k + 1) + 'º internamento · ' + esc(nomeServ(p.servico)) + '</b>' +
        '<div>Entrada ' + fmt(p.dataEntrada) + hora(p.dataEntrada) + (p.status === 'internado' ? ' · ainda internado' : ' · Saída ' + fmt(p.dataSaida) + hora(p.dataSaida) + (p.tipoSaida ? ' (' + esc(p.tipoSaida) + (p.subtipo ? ' — ' + esc(p.subtipo) : '') + ')' : '')) + (nd != null ? ' · ' + nd + ' dia(s)' : '') + '</div>' +
        (dg ? '<div>Diagnóstico: ' + esc(dg) + '</div>' : '') +
        (p.registadoPor ? '<div>Registado por ' + esc(p.registadoPor) + (p.saidaRegistadaPor ? ' · saída por ' + esc(p.saidaRegistadaPor) : '') + '</div>' : '') +
        (p.anulado ? '<div style="color:#B91C1C;font-weight:700">Registo anulado</div>' : '') + '</div>' +
        (p._local && !p.anulado ? '<button type="button" class="cpn-bt" data-cpn="ep" data-n="' + p.n + '">Ver ficha</button>' : '') +
        '</div>';
    });
    var aqui = x.eps.filter(function (p) { return p.servico === slug() && !p.anulado && p.status === 'internado'; })[0];
    h += '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;margin-top:12px"><button type="button" class="cpn-bt" data-cpn="voltar">‹ Voltar à lista</button>' +
      (x.nup ? '<button type="button" class="cpn-bt" data-dp-nup="' + esc(x.nup) + '">Editar dados pessoais</button>' : '') +
      (!aqui ? '<button type="button" class="cpn-bt p" data-cpn="regresso" data-k="' + i + '">＋ Novo internamento neste serviço (regresso)</button>' : '') + '</div></div>';
    ov.innerHTML = '<div class="cpn-card" role="dialog" aria-label="Processo clínico">' + h + '</div>';
  }
  function idadeAtual(p) {
    var i = parseInt(p.idade, 10); if (isNaN(i)) return '';
    var ano = parseInt(String(p.dataEntrada || '').slice(0, 4), 10);
    return ano ? i + Math.max(0, new Date().getFullYear() - ano) : i;
  }
  function preencherNovo(p) {
    var set = function (id, v) { var e = document.getElementById(id); if (e && v != null && v !== '') { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } };
    set('fNome', p.nome); set('fNUP', nupN(p.nup)); set('fGenero', p.genero); set('fIdade', idadeAtual(p)); set('fDataNasc', p.dataNascimento);
    // Saiu do último internamento por transferência: a proveniência é esse serviço
    // (confirmado no servidor — o índice pode ser de antes da saída).
    var provDe = function (u) {
      var prov = document.getElementById('fProveniencia');
      if (!prov || prov.value || !u || u.status === 'internado' || !/transfer/i.test(u.tipoSaida || '') || !u.servico || u.servico === slug()) return;
      var alvo = norm(nomeServ(u.servico).replace(/UCI — Intensivos/, 'UCI'));
      var op = [].slice.call(prov.options).filter(function (o) { return /^Transfer/.test(o.value) && norm(o.textContent) === alvo; })[0];
      if (op) set('fProveniencia', op.value);
    };
    if (p.nup) internamentosNUP(p.nup, true).then(function (eps) {
      var f = document.getElementById('fNUP'); if (!f || nupN(f.value) !== nupN(p.nup)) return;
      var u = eps.slice().sort(function (a, b) { return String(b.dataEntrada || '').localeCompare(String(a.dataEntrada || '')); })[0];
      provDe(u || p);
    });
    else provDe(p);
    verificarNUP();
  }
  function regresso(i) {
    var x = ultimaLista[+i]; if (!x) return;
    try { openModal('novoModal'); } catch (e) {}
    setTimeout(function () { preencherNovo(x.ult); }, 60);
  }
  // ── Menu lateral: "Processo clínico" ──
  function menu() {
    var l = document.querySelector('.cpx-side .cpx-lista');
    if (!l) return false;
    if (document.getElementById('cpn-menu')) return true;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'cpx-item'; b.id = 'cpn-menu';
    b.innerHTML = '<svg class="cpx-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><circle cx="11.5" cy="14.5" r="2.5"/><path d="m13.3 16.3 1.7 1.7"/></svg>Processo clínico';
    b.addEventListener('click', function (e) { e.stopPropagation(); abrirProcessos(); var side = document.querySelector('.cpx-side'); if (side) side.classList.remove('aberto'); var f = document.querySelector('.cpx-fundo'); if (f) f.classList.remove('aberto'); });
    var ref = l.children[1]; l.insertBefore(b, ref || null);
    return true;
  }

  // ── Novo Paciente: pesquisa por nome/NUP e verificação do NUP ──
  function novoModal() {
    var m = document.getElementById('novoModal'), corpo = m && m.querySelector('.modal-body');
    if (!corpo || document.getElementById('cpn-procura')) return !!corpo;
    var box = document.createElement('div'); box.className = 'cpn-procura'; box.id = 'cpn-procura';
    box.innerHTML = '<label for="cpn-procura-q">O doente já esteve internado? Procure o processo por nome ou NUP</label><input type="text" id="cpn-procura-q" placeholder="Nome ou NUP do doente…" autocomplete="off"><div class="cpn-res" id="cpn-res"></div>';
    corpo.insertBefore(box, corpo.firstChild);
    var q = box.querySelector('input'), res = box.querySelector('#cpn-res'), achados = [];
    q.addEventListener('input', function () {
      var t = q.value.trim(); if (t.length < 2) { res.innerHTML = ''; return; }
      // Os outros serviços só são lidos quando alguém pesquisa (não ao abrir a janela).
      if (!indice || Date.now() - indiceTs > 10 * 60000) { var qq = q; lerIndice().then(function () { if (indice && qq.value.trim() === t) qq.dispatchEvent(new Event('input')); }); }
      achados = procurar(t, true).slice(0, 8);
      res.innerHTML = achados.length ? achados.map(function (x, i) {
        return '<button type="button" data-i="' + i + '"><span class="cpn-nup">' + esc(x.nup || '—') + '</span><span><b>' + esc(x.nome) + '</b><small>' + esc(x.genero || '') + (x.idade ? ' · ' + esc(x.idade) + ' anos' : '') + ' · ' + x.eps.filter(function (p) { return !p.anulado; }).length + ' internamento(s) · ' + (x.internado ? 'internado em ' + esc(nomeServ(x.internado.servico)) : 'última entrada ' + fmt(x.ult.dataEntrada)) + '</small></span></button>';
      }).join('') : '<div class="cpn-info" style="padding:4px 2px">Sem processo com esse nome ou NUP — é um doente novo.</div>';
      // Doentes com saída antiga (arquivo): procura pelo início do nome ou do apelido.
      if (t.length >= 3 && typeof window.zeloCpArquivoNomes === 'function') {
        clearTimeout(q.__tArq); q.__tArq = setTimeout(function () {
          window.zeloCpArquivoNomes(t).then(function (l) {
            if (q.value.trim() !== t) return;
            var nups = {}; achados.forEach(function (x) { if (x.nup) nups[x.nup] = 1; });
            l = l.filter(function (x) { return !x.nup || !nups[x.nup]; }).slice(0, 8); if (!l.length) return;
            var base = achados.length;
            l.forEach(function (x) { nups[x.nup] = 1; achados.push({ nup: nupN(x.nup), nome: x.nome, genero: x.genero, idade: x.idade, eps: [x], ult: Object.assign({ status: 'saido' }, x), internado: null }); });
            var vazio = res.querySelector('.cpn-info'); if (vazio) vazio.remove();
            res.insertAdjacentHTML('beforeend', l.map(function (x, i) {
              return '<button type="button" data-i="' + (base + i) + '"><span class="cpn-nup">' + esc(x.nup || '—') + '</span><span><b>' + esc(x.nome) + '</b><small>' + esc(x.genero || '') + (x.idade ? ' · ' + esc(x.idade) + ' anos' : '') + ' · ' + esc(nomeServ(x.servico)) + ' · saída ' + fmt(x.dataSaida) + ' (arquivo)</small></span></button>';
            }).join(''));
          });
        }, 400);
      }
    });
    res.addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (!b) return; preencherNovo(achados[+b.dataset.i].ult); res.innerHTML = ''; q.value = ''; });
    var nup = document.getElementById('fNUP'), nome = document.getElementById('fNome');
    if (nup) {
      var info = document.createElement('div'); info.id = 'cpn-nupinfo'; info.className = 'cpn-nupinfo'; info.style.display = 'none';
      nup.parentNode.appendChild(info);
      nup.addEventListener('input', verificarNUP); nup.addEventListener('blur', verificarNUP);
      if (nome) nome.addEventListener('blur', verificarNUP);
    }
    return true;
  }
  // Lista curta dos internamentos anteriores (todos os serviços) para o aviso do Novo Paciente.
  function resumoEps(eps) {
    eps = eps.slice().sort(function (a, b) { return String(a.dataEntrada || '').localeCompare(String(b.dataEntrada || '')); });
    return eps.map(function (p, i) {
      return (i + 1) + 'º ' + nomeServ(p.servico) + ': ' + fmt(p.dataEntrada) + (p.status === 'internado' ? ' — ainda internado' : ' → ' + fmt(p.dataSaida) + (p.tipoSaida ? ' (' + p.tipoSaida + ')' : '')) +
        (p.diagnostico ? ' · ' + p.diagnostico : '');
    });
  }
  var tVerif = null;
  function verificarNUP() {
    var nup = document.getElementById('fNUP'), nome = document.getElementById('fNome'), info = document.getElementById('cpn-nupinfo');
    if (!nup || !info) return;
    var v = nupN(nup.value); if (!v) { info.style.display = 'none'; return; }
    // Consulta os internamentos deste NUP em todos os serviços (dados frescos) e volta a mostrar.
    var c = porNUP[v];
    if (!c || (!c.p && Date.now() - c.ts > 60000)) { clearTimeout(tVerif); tVerif = setTimeout(function () { internamentosNUP(v, true).then(function () { if (nupN(nup.value) === v) verificarNUP(); }); }, 350); }
    var eps = (porNUP[v] && porNUP[v].eps) || [];
    var noutro = eps.filter(function (p) { return p.servico !== slug() && p.status === 'internado'; })[0];
    if (noutro && c && !c.p && Date.now() - c.ts > 5000) { clearTimeout(tVerif); tVerif = setTimeout(function () { internamentosNUP(v, true).then(function () { if (nupN(nup.value) === v) verificarNUP(); }); }, 350); }
    if (noutro) {
      info.style.display = 'block'; info.className = 'cpn-nupinfo er';
      info.innerHTML = esc(noutro.nome) + ' está internado em <b>' + esc(nomeServ(noutro.servico)) + '</b> desde ' + fmt(noutro.dataEntrada) + '. Não pode ser internado em dois serviços — ' + esc(nomeServ(noutro.servico)) + ' tem de registar primeiro a saída (transferência).';
      return;
    }
    var r = window.zeloCpValidarNUP(v, nome ? nome.value : '', null, true);
    var dono = procurar(v, true).filter(function (x) { return x.nup === v; })[0];
    info.style.display = 'block';
    if (!r.ok) { info.className = 'cpn-nupinfo er'; info.textContent = r.msg; }
    else if (dono || eps.length) {
      var todosEps = eps.slice(); pacientes().forEach(function (p) { if (nupN(p.nup) === v && !todosEps.some(function (q) { return q.servico === slug() && q.n === p.n; })) todosEps.push(Object.assign({}, p, { servico: slug() })); });
      var nm = dono ? dono.nome : (todosEps[0] && todosEps[0].nome);
      info.className = 'cpn-nupinfo reg';
      var l = resumoEps(todosEps);
      info.innerHTML = 'Processo existente: <b>' + esc(nm) + '</b> — será registado como novo internamento do mesmo processo clínico. Os dados do doente e os internamentos anteriores de todos os serviços ficam visíveis na ficha (só leitura).' +
        (l.length ? '<div style="margin-top:6px;font-weight:600">Internamentos anteriores (' + l.length + '):<br>' + l.map(esc).join('<br>') + '</div>' : '');
      if (nome && !nome.value.trim() && nm) { nome.value = nm; }
    }
    else { info.className = 'cpn-nupinfo ok'; info.textContent = 'NUP novo — será aberto um processo clínico.'; }
  }

  // Dois serviços a internar o mesmo doente no mesmo instante (antes de um ver o
  // registo do outro): volta a verificar no servidor pouco depois de registar e
  // avisa, para o serviço que registou por último corrigir (nada se apaga).
  function confirmarUnico(p, S) {
    setTimeout(function () {
      internamentosNUP(p.nup, true).then(function (eps) {
        var outro = eps.filter(function (q) { return q.servico !== S && q.status === 'internado'; })[0];
        if (!outro || p.status !== 'internado') return;
        var ta = String(outro.registadoEm || outro.dataEntrada || ''), tb = String(p.registadoEm || p.dataEntrada || ''), primeiroOutro = ta < tb || (ta === tb && outro.servico < S);
        alert('Atenção: ' + (p.nome || 'o doente') + ' (NUP ' + nupN(p.nup) + ') também foi internado em ' + nomeServ(outro.servico) + ' (' + fmt(outro.dataEntrada) + ').\n\n' +
          'Um doente só pode estar internado num serviço de cada vez. ' + (primeiroOutro ? 'O outro serviço registou primeiro: anule este registo (Atualizar dados › Anular registo) ou peça a ' + nomeServ(outro.servico) + ' para registar a saída (transferência).' : 'Este serviço registou primeiro: ' + nomeServ(outro.servico) + ' tem de corrigir o registo dele.'));
      });
    }, 3000);
  }

  // Cada internamento guarda o serviço onde foi feito (fica no próprio registo).
  function ligarServico() {
    var f = window.addPaciente; if (typeof f !== 'function') return false; if (f.__cpnServ) return true;
    var novo = function () {
      var antes = pacientes().length, r = f.apply(this, arguments);
      try {
        var l = pacientes();
        if (l.length > antes) {
          var S = window.CP_UCI ? window.CP_UCI.slug : slug();
          l.slice(antes).forEach(function (p) { if (!p.servico) { p.servico = S; p.servicoNome = nomeServ(S); } });
          if (typeof saveData === 'function') saveData();
          l.slice(antes).forEach(function (p) { if (p.nup) confirmarUnico(p, S); });
        }
      } catch (e) {}
      return r;
    };
    novo.__cpnServ = true; Object.keys(f).forEach(function (k) { if (!(k in novo)) novo[k] = f[k]; });
    window.addPaciente = novo; return true;
  }

  // Ao abrir o Novo Paciente: lê os outros serviços (uma vez a cada 10 min) para validar o NUP.
  function ligarAbrir() {
    var f = window.openModal; if (typeof f !== 'function' || f.__cpn) return !!(f && f.__cpn);
    var novo = function (id) {
      var r = f.apply(this, arguments);
      if (id === 'novoModal') { novoModal(); var i = document.getElementById('cpn-nupinfo'); if (i) i.style.display = 'none'; }
      return r;
    };
    novo.__cpn = true; novo.__cpProc = f.__cpProc; window.openModal = novo; return true;
  }

  // ── Limpeza única: sem arquivo e sem cópias dos registos anulados ──
  // 1) Tira os doentes anulados das cópias diárias deste computador
  //    (zelo_cp_copias_db) — os do arquivo antigo e os marcados como anulados.
  //    Um doente que voltou à lista (restaurado) ou que está na lista atual
  //    nunca é tirado das cópias.
  // 2) Apaga o arquivo de anulados deste serviço no servidor e confirma
  //    (lendo de volta); 3) apaga o arquivo deste computador (localStorage e
  //    a cópia de segurança dele na IndexedDB). Só fica marcada como feita
  //    depois de confirmada no servidor; senão tenta na próxima abertura.
  var K_PURGA = function () { return 'cp_purga_anulados_v1_' + slug(); };
  function idsDoArquivo(arq) {
    var vivos = {};
    pacientes().forEach(function (p) { vivos[String(p.registadoEm || '') + '|' + norm(p.nome)] = 1; });
    return Object.keys(arq || {}).map(function (k) { return arq[k]; }).filter(function (p) {
      return p && typeof p === 'object' && !p.restaurado && !p.restauradoEm && !vivos[String(p.registadoEm || '') + '|' + norm(p.nome)];
    }).map(function (p) { return { r: String(p.registadoEm || ''), nome: norm(p.nome), n: String(p.n), nup: nupN(p.nup), e: String(p.dataEntrada || '') }; });
  }
  function eAnuladoNaCopia(p, ids, anulados) {
    if (!p || typeof p !== 'object') return false;
    try { if (typeof _cpAnulado === 'function' && _cpAnulado(p, anulados)) return true; } catch (e) {}
    var r = String(p.registadoEm || ''), nm = norm(p.nome);
    return ids.some(function (id) {
      if (id.nome !== nm) return false;
      if (id.r) return id.r === r;
      return !r && id.n === String(p.n) && id.nup === nupN(p.nup) && id.e === String(p.dataEntrada || '');
    });
  }
  function limparCopias(ids, anulados) {
    var bd = null; try { bd = (typeof _CP_COPIAS_DB !== 'undefined') ? _CP_COPIAS_DB : null; } catch (e) {}
    if (!bd || (!ids.length && !Object.keys(anulados || {}).length)) return Promise.resolve(0);
    return bd.getAll('copias').then(function (todas) {
      var mudar = [];
      (todas || []).forEach(function (c) {
        var d = c && c.data; if (!d || !d.patients) return;
        var lista = Array.isArray(d.patients) ? d.patients : Object.values(d.patients);
        var fica = lista.filter(function (p) { return !eAnuladoNaCopia(p, ids, anulados); });
        if (fica.length !== lista.length) { d.patients = fica; mudar.push(c); }
      });
      return Promise.all(mudar.map(function (c) { return bd.put('copias', c); })).then(function () { return mudar.length; });
    }).catch(function () { return 0; });
  }
  function apagarArquivoLocal() {
    try { localStorage.removeItem(LS_ARQ()); } catch (e) {}
    // A camada zelo_ls_seguro guarda uma cópia «apagada» na IndexedDB: apaga-a também.
    setTimeout(function () {
      try {
        if (!window.indexedDB || !indexedDB.databases) return apagarEspelho();
        indexedDB.databases().then(function (l) { if ((l || []).some(function (x) { return x.name === 'zelo_ls_seguro'; })) apagarEspelho(); }).catch(function () {});
      } catch (e) {}
    }, 1500);
  }
  function apagarEspelho() {
    try {
      var req = indexedDB.open('zelo_ls_seguro');
      req.onsuccess = function () {
        var d = req.result;
        try { if (d.objectStoreNames.contains('kv')) d.transaction('kv', 'readwrite').objectStore('kv').delete(LS_ARQ()); } catch (e) {}
        setTimeout(function () { try { d.close(); } catch (e) {} }, 500);
      };
    } catch (e) {}
  }
  // Corre só sem cliques/teclas recentes: assim o Histórico de registos (que
  // anota as gravações feitas por uma pessoa) não fica com cópia do arquivo.
  function gesto() { try { return !!(window.ZeloEspera && window.ZeloEspera.gestoRecente && window.ZeloEspera.gestoRecente(32000)); } catch (e) { return true; } }
  var purgaFeita = false;
  function purgarAnulados() {
    if (purgaFeita) return true;
    var s = slug(); if (!s) return false;
    try { if (localStorage.getItem(K_PURGA()) === '1') { purgaFeita = true; return true; } } catch (e) {}
    if (gesto()) return false;
    if (!window.__fbReady || typeof window.__fbGet !== 'function' || typeof window.__fbSet !== 'function' || typeof data === 'undefined' || !data) return false;
    purgaFeita = true;
    var caminho = P_ARQ_ANUL + s;
    window.__fbGet(caminho).catch(function () { return undefined; }).then(function (remoto) {
      if (remoto === undefined) { purgaFeita = false; reiniciar(); return; }
      var arq = Object.assign({}, remoto || {}, arquivoLocal());
      return limparCopias(idsDoArquivo(arq), data.anulados || {}).then(function () {
        if (remoto && gesto()) return 'esperar';
        return (remoto ? window.__fbSet(caminho, null) : Promise.resolve()).then(function () { return window.__fbGet(caminho); });
      }).then(function (depois) {
        if (depois) { purgaFeita = false; reiniciar(); return; }
        apagarArquivoLocal();
        try { localStorage.setItem(K_PURGA(), '1'); } catch (e) {}
      });
    }).catch(function () { purgaFeita = false; reiniciar(); });
    return true;
  }
  // Novas anulações: tiram também o doente das cópias diárias deste computador.
  var anuladoAntes = window.zeloCpAnulado;
  window.zeloCpAnulado = function (p) {
    anuladoAntes(p);
    try { if (p) limparCopias(idsDoArquivo({ x: p }), (typeof data !== 'undefined' && data && data.anulados) || {}); } catch (e) {}
  };
  var nPurga = 0, ivPurga = null;
  function reiniciar() {
    if (ivPurga) return;
    ivPurga = setInterval(function () {
      nPurga++;
      if (purgarAnulados() || nPurga > 900) { clearInterval(ivPurga); ivPurga = null; }
    }, 2000);
  }
  reiniciar();

  var n = 0, iv = setInterval(function () {
    n++;
    var ok = menu() & novoModal() & ligarAbrir() & ligarServico();
    if (ok || n > 80) clearInterval(iv);
  }, 250);
  window.ZeloCpNup = { abrir: abrirProcessos, procurar: procurar, lerIndice: lerIndice };
})();
