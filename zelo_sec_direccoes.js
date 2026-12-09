// ── ZELO — Secretaria Geral: Direcção Geral como as outras direcções e arquivo digital ──
// • Menu: «Registo de documentos», «Relatório médico» e «Arquivo digital» na Secretaria;
//   a Direcção Geral passa para as Direcções, igual às outras (documentos recebidos —
//   os registados para a Direcção Geral, com o despacho —, internos, estatísticas, arquivo).
// • O registo continua em «Registo de documentos»: é aí que se dá entrada para a Direcção Geral.
// • Arquivo digital: o ficheiro anexado no registo, no despacho ou na edição passa a ser
//   guardado (antes ficava só o nome). Organizado por ano, mês e dia, com pesquisa e por
//   direcção; cada direcção vê o seu. O conteúdo fica neste computador (IndexedDB) e no
//   servidor num nó próprio (registos_sistemas_locais/secretaria_anexos/<id>), só
//   descarregado quando alguém o abre. Nenhum documento é apagado; os registos antigos
//   com só o nome do ficheiro continuam a aparecer.
// • Botões no Estilo A (Claro Clínico reforçado).
(function () {
  'use strict';
  if (window.__zeloSecDireccoes) return;
  window.__zeloSecDireccoes = true;

  var PATH_ANX = 'registos_sistemas_locais/secretaria_anexos/';
  var MAX_BYTES = 6 * 1024 * 1024;
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var MESES_C = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  var DIAS_SEM = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  // Direcções (o valor guardado nos documentos não muda; só o nome mostrado).
  var DIRS = [
    { k: 'dg', nome: 'Direcção Geral', curto: 'Dir. Geral', v: ['Direccao Geral'] },
    { k: 'clinica', nome: 'Direcção Clínica', curto: 'Clínica', v: ['Direccao Clinica'] },
    { k: 'cientifica', nome: 'Dir. Científica e Pedagógica', curto: 'Científica', v: ['Direccao Cientifica e Pedagogica', 'Dir. Cientifica e Pedagogica'] },
    { k: 'enfermagem', nome: 'Dir. de Enfermagem', curto: 'Enfermagem', v: ['Direccao de Enfermagem'] },
    { k: 'administrativa', nome: 'Dir. Administrativa', curto: 'Administrativa', v: ['Direccao Administrativa'] },
    { k: 'rh', nome: 'Recursos Humanos', curto: 'RH', v: ['Recursos Humanos'] },
    { k: 'outro', nome: 'Outro destino', curto: 'Outro destino', v: [] }
  ];
  var DIR_DE = {}; DIRS.forEach(function (x) { x.v.forEach(function (n) { DIR_DE[n] = x.k; }); });
  function nomeDir(k) { var x = DIRS.filter(function (d) { return d.k === k; })[0]; return x ? x.nome : k; }

  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function agora() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function docs() { try { return (typeof window.getDocs === 'function' && window.getDocs()) || []; } catch (e) { return []; } }
  function aviso(m, err) { if (typeof window.toast === 'function') window.toast(m, err ? 'err' : 'ok'); }
  function quem() { return window.currentProfissional || (function () { try { return sessionStorage.getItem('zeloNome') || ''; } catch (e) { return ''; } })(); }
  function numDoc(d) { return typeof window.fmtNum === 'function' ? window.fmtNum(d.numProcesso, d.ano) : (d.ano + '/' + d.numProcesso); }
  function fdata(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : '—'; }
  function tamTxt(n) { n = +n || 0; return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function ehImagem(m) { return /^image\//.test(m || ''); }
  function assuntoTxt(d) { try { return typeof window.fmtAssunto === 'function' ? window.fmtAssunto(d) : (d.assunto || ''); } catch (e) { return d.assunto || ''; } }

  // ── A Direcção Geral como área (documentos internos próprios, sincronizados com os outros) ──
  if (window.AREA_INFO && !window.AREA_INFO.geral) window.AREA_INFO.geral = { label: 'Direccao Geral', sk: 'hp_area_geral', dn: 'Direccao Geral' };
  // Documento registado para a Direcção Geral (os antigos, sem área no registo, passaram todos pela Direcção Geral).
  function eDaDG(d) { return !!d && (d.areaRegisto === 'Direccao Geral' || (!d.areaRegisto && !(d.despacho && d.despacho.direto))); }
  function dirsDoc(d) {
    var s = {};
    if (eDaDG(d)) s.dg = true;
    if (d.areaRegisto && d.areaRegisto !== 'Direccao Geral') s[DIR_DE[d.areaRegisto] || 'outro'] = true;
    if (d.despacho && d.despacho.area) s[DIR_DE[d.despacho.area] || 'outro'] = true;
    (Array.isArray(d.encaminhamentos) ? d.encaminhamentos : []).forEach(function (e) { if (e && e.de) s[DIR_DE[e.de] || 'outro'] = true; if (e && e.para) s[DIR_DE[e.para] || 'outro'] = true; });
    return s;
  }
  function acesso() { try { return (window.zeloSecAcesso && window.zeloSecAcesso()) || { tudo: true, areas: {} }; } catch (e) { return { tudo: true, areas: {} }; } }
  function vejoTudo() { var A = acesso(); return A.tudo || !!A.areas.dg; }
  function docVisivel(d) { if (vejoTudo()) return true; try { return window.zeloSecDocVisivel ? window.zeloSecDocVisivel(d) : true; } catch (e) { return true; } }
  function dirsPermitidas() { if (vejoTudo()) return DIRS.map(function (x) { return x.k; }); var A = acesso(); return DIRS.map(function (x) { return x.k; }).filter(function (k) { return A.areas[k]; }); }

  // ── Conteúdo dos ficheiros ──
  var idb = null, mem = {};
  function base() { if (!idb && window.ZeloDB) { try { idb = new window.ZeloDB('zelo_sec_arquivo', 1, [{ name: 'anexos', keyPath: 'id' }]); } catch (e) { idb = null; } } return idb; }
  function idbPut(r) { var b = base(); return b ? b.put('anexos', r).catch(function () {}) : Promise.resolve(); }
  function idbGet(id) { var b = base(); return b ? b.get('anexos', id).catch(function () { return null; }) : Promise.resolve(null); }
  function lerDataURL(file) { return new Promise(function (ok, falha) { var r = new FileReader(); r.onload = function () { ok(String(r.result)); }; r.onerror = function () { falha(r.error); }; r.readAsDataURL(file); }); }
  function bytesDe(u) { var i = u.indexOf(','); return Math.floor((u.length - i - 1) * 3 / 4); }
  function reduzir(file) {
    return new Promise(function (ok) {
      if (!ehImagem(file.type) || /heic|heif|gif|svg|tif/i.test(file.type)) return ok(null);
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var M = 1800, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, M / Math.max(w, h));
          var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          var u = c.toDataURL('image/jpeg', 0.82); URL.revokeObjectURL(url); ok(bytesDe(u) < file.size ? u : null);
        } catch (e) { URL.revokeObjectURL(url); ok(null); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); ok(null); };
      img.src = url;
    });
  }
  function processar(file) {
    var nome = file.name || 'documento';
    return reduzir(file).then(function (red) {
      if (red) return { nome: nome.replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg', tam: bytesDe(red), dados: red, original: nome };
      if (file.size > MAX_BYTES) throw new Error('O ficheiro «' + nome + '» tem ' + tamTxt(file.size) + ' (máximo ' + tamTxt(MAX_BYTES) + '): ficou registado só o nome.');
      return lerDataURL(file).then(function (u) { return { nome: nome, mime: file.type || 'application/octet-stream', tam: file.size, dados: u, original: nome }; });
    });
  }
  function novoId() { return 'sa' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function metas(d) {
    var a = d && d.anexos && typeof d.anexos === 'object' ? d.anexos : {};
    return Object.keys(a).map(function (k) { var x = a[k]; if (x && typeof x === 'object' && !x.id) x.id = k; return x; }).filter(function (x) { return x && x.nome; });
  }
  // Guarda o conteúdo e acrescenta os dados do ficheiro ao documento (nunca tira nada).
  function guardarFicheiro(docId, file, origem) {
    return processar(file).then(function (it) {
      var aid = novoId(), ts = agora();
      mem[aid] = it.dados;
      var meta = { id: aid, nome: it.nome, original: it.original, mime: it.mime, tam: it.tam, ts: ts, por: quem(), origem: origem, enviado: false };
      return idbPut({ id: aid, docId: docId, dados: it.dados, nome: it.nome, mime: it.mime, ts: ts }).then(function () {
        var l = docs(), d = l.filter(function (x) { return x.id === docId; })[0];
        if (!d) return null;
        d.anexos = d.anexos && typeof d.anexos === 'object' ? d.anexos : {};
        d.anexos[aid] = meta;
        window.saveDocs(l);
        contadores(); if (aberto()) desenhar();
        enviar(docId, aid);
        return meta;
      });
    }).catch(function (e) { aviso(e && e.message ? e.message : 'Não foi possível guardar o ficheiro', true); return null; });
  }
  var aEnviar = {};
  function enviar(docId, aid) {
    if (aEnviar[aid] || typeof window.__fbSet !== 'function') return Promise.resolve(false);
    var d = docs().filter(function (x) { return x.id === docId; })[0], a = d && d.anexos && d.anexos[aid];
    if (!a || a.enviado) return Promise.resolve(false);
    aEnviar[aid] = (mem[aid] ? Promise.resolve({ dados: mem[aid] }) : idbGet(aid)).then(function (r) {
      if (!r || !r.dados) return false;
      return window.__fbSet(PATH_ANX + aid, { id: aid, docId: docId, nome: a.nome, mime: a.mime, ts: a.ts, dados: r.dados }).then(function () {
        var l = docs(), dd = l.filter(function (x) { return x.id === docId; })[0];
        if (dd && dd.anexos && dd.anexos[aid]) { dd.anexos[aid].enviado = true; window.saveDocs(l); }
        if (aberto()) desenhar();
        return true;
      });
    }).catch(function () { return false; }).then(function (r) { delete aEnviar[aid]; return r; });
    return aEnviar[aid];
  }
  function reenviarPendentes() { docs().forEach(function (d) { metas(d).forEach(function (a) { if (!a.enviado) enviar(d.id, a.id); }); }); }
  function obterConteudo(docId, aid) {
    if (mem[aid]) return Promise.resolve(mem[aid]);
    return idbGet(aid).then(function (r) {
      if (r && r.dados) { mem[aid] = r.dados; return r.dados; }
      if (typeof window.__fbGet !== 'function') return null;
      return window.__fbGet(PATH_ANX + aid).then(function (v) {
        if (v && v.dados) { mem[aid] = v.dados; idbPut({ id: aid, docId: docId, dados: v.dados, nome: v.nome, mime: v.mime, ts: v.ts }); return v.dados; }
        return null;
      });
    }).catch(function () { return null; });
  }
  function blobDe(u) { return fetch(u).then(function (r) { return r.blob(); }); }
  function baixar(a, u) { blobDe(u).then(function (b) { var url = URL.createObjectURL(b), l = document.createElement('a'); l.href = url; l.download = a.nome || 'documento'; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(url); l.remove(); }, 1500); }); }
  function ver(a, u) {
    var ov = document.createElement('div'); ov.className = 'sga-ver';
    var corpo = ehImagem(a.mime) ? '<img src="' + u + '" alt="">' : /pdf/.test(a.mime || '') ? '<iframe title="Documento"></iframe>' : '<div style="color:#E2E8F0;padding:30px;text-align:center">Pré-visualização indisponível para este tipo de ficheiro. Use «Descarregar».</div>';
    ov.innerHTML = '<div class="sga-ver-top"><div style="min-width:0"><small>' + esc(a.__doc || '') + '</small><b>' + esc(a.nome) + '</b></div><div style="display:flex;gap:8px"><button type="button" class="sga-b sga-bs" data-x="b">Descarregar</button><button type="button" class="sga-b sga-bp" data-x="f">Fechar</button></div></div><div class="sga-ver-corpo">' + corpo + '</div>';
    document.body.appendChild(ov);
    var url = null, fr = ov.querySelector('iframe');
    if (fr) blobDe(u).then(function (b) { url = URL.createObjectURL(b); fr.src = url; });
    function fechar() { if (url) URL.revokeObjectURL(url); ov.remove(); document.removeEventListener('keydown', tecla); }
    function tecla(e) { if (e.key === 'Escape') fechar(); }
    document.addEventListener('keydown', tecla);
    ov.onclick = function (e) { var x = e.target.closest('[data-x]'); if (x && x.dataset.x === 'f') fechar(); else if (x) baixar(a, u); else if (e.target === ov) fechar(); };
  }

  // ── Entradas do arquivo ──
  var ORIGEM = { registo: 'Documento de entrada', despacho: 'Despacho', edicao: 'Documento de entrada', arquivo: 'Junto no arquivo' };
  function entradas() {
    var out = [];
    docs().forEach(function (d) {
      if (!d || !d.id || !docVisivel(d)) return;
      var m = metas(d), dirs = dirsDoc(d), nomes = {};
      m.forEach(function (a) {
        nomes[a.nome] = 1; if (a.original) nomes[a.original] = 1;
        var dia = a.origem === 'registo' && d.data ? d.data : String(a.ts || d.data || '').slice(0, 10);
        out.push({ d: d, a: a, nome: a.nome, dia: dia, dirs: dirs, origem: ORIGEM[a.origem] || 'Documento' });
      });
      if (d.nomeAnexo && !nomes[d.nomeAnexo]) out.push({ d: d, a: null, legado: 'registo', nome: d.nomeAnexo, dia: d.data || '', dirs: dirs, origem: 'Documento de entrada' });
      if (d.despacho && d.despacho.nomeAnexo && !nomes[d.despacho.nomeAnexo]) out.push({ d: d, a: null, legado: 'despacho', nome: d.despacho.nomeAnexo, dia: d.despacho.data || d.data || '', dirs: dirs, origem: 'Despacho' });
    });
    return out.filter(function (e) { return /^\d{4}-\d{2}-\d{2}$/.test(e.dia); })
      .sort(function (x, y) { return y.dia.localeCompare(x.dia) || String((y.a || {}).ts || '').localeCompare(String((x.a || {}).ts || '')) || (y.d.numProcesso || 0) - (x.d.numProcesso || 0); });
  }

  // ── Secção «Arquivo digital» ──
  var fa = { dir: '', ano: '', mes: '', dia: '', tipo: '', q: '', limite: 200 };
  function aberto() { var s = $('sec-arquivo'); return !!(s && s.classList.contains('active')); }
  function desenhar() {
    var raiz = $('sga-raiz'); if (!raiz) return;
    var foco = document.activeElement && document.activeElement.id === 'sga-q', pos = foco ? document.activeElement.selectionStart : null;
    var perm = dirsPermitidas(); if (fa.dir && perm.indexOf(fa.dir) < 0) fa.dir = '';
    var todas = entradas(), q = norm(fa.q);
    var porDir = todas.filter(function (e) { return !fa.dir || e.dirs[fa.dir]; });
    var cont = {}; todas.forEach(function (e) { Object.keys(e.dirs).forEach(function (k) { cont[k] = (cont[k] || 0) + 1; }); });
    var anos = {}; porDir.forEach(function (e) { var a = e.dia.slice(0, 4); anos[a] = (anos[a] || 0) + 1; });
    if (fa.ano && !anos[fa.ano]) { fa.ano = ''; fa.mes = ''; }
    var noAno = porDir.filter(function (e) { return !fa.ano || e.dia.slice(0, 4) === fa.ano; });
    var meses = {}; noAno.forEach(function (e) { var m = e.dia.slice(5, 7); meses[m] = (meses[m] || 0) + 1; });
    var tipos = {}; porDir.forEach(function (e) { if (e.d.tipoDoc) tipos[e.d.tipoDoc] = 1; });
    var l = noAno.filter(function (e) {
      if (fa.mes && e.dia.slice(5, 7) !== fa.mes) return false;
      if (fa.dia && e.dia !== fa.dia) return false;
      if (fa.tipo && e.d.tipoDoc !== fa.tipo) return false;
      if (q) {
        var alvo = norm([e.nome, numDoc(e.d), e.d.instituicao, e.d.oficio, e.d.tipoDoc, assuntoTxt(e.d), e.d.areaRegisto, e.d.despacho && e.d.despacho.area, e.d.profissional, e.a && e.a.por, e.origem].join(' '));
        if (q.split(/\s+/).some(function (t) { return alvo.indexOf(t) < 0; })) return false;
      }
      return true;
    });
    var comFich = todas.filter(function (e) { return e.a; }).length;
    var h = '<div class="card sga-card"><div class="card-title">Arquivo digital <span class="ct-right">' + l.length + ' de ' + todas.length + ' documento(s) · ' + comFich + ' com ficheiro guardado · nenhum documento é apagado</span></div>';
    h += '<div class="sga-linha">' + (perm.length > 1 ? '<button type="button" class="sga-chip' + (!fa.dir ? ' on' : '') + '" data-dir="">' + (vejoTudo() ? 'Todas as direcções' : 'As minhas direcções') + ' (' + todas.length + ')</button>' : '') +
      DIRS.filter(function (x) { return perm.indexOf(x.k) >= 0 && (cont[x.k] || x.k !== 'outro'); }).map(function (x) { return '<button type="button" class="sga-chip' + (fa.dir === x.k ? ' on' : '') + '" data-dir="' + x.k + '">' + esc(x.curto) + ' (' + (cont[x.k] || 0) + ')</button>'; }).join('') + '</div>';
    h += '<div class="sga-linha"><button type="button" class="sga-chip' + (!fa.ano ? ' on' : '') + '" data-ano="">Todos os anos</button>' +
      Object.keys(anos).sort().reverse().map(function (a) { return '<button type="button" class="sga-chip' + (fa.ano === a ? ' on' : '') + '" data-ano="' + a + '">' + a + ' (' + anos[a] + ')</button>'; }).join('') + '</div>';
    if (fa.ano) h += '<div class="sga-linha"><button type="button" class="sga-chip' + (!fa.mes ? ' on' : '') + '" data-mes="">Todos os meses</button>' +
      Object.keys(meses).sort().map(function (m) { return '<button type="button" class="sga-chip' + (fa.mes === m ? ' on' : '') + '" data-mes="' + m + '">' + MESES_C[+m - 1] + ' (' + meses[m] + ')</button>'; }).join('') + '</div>';
    h += '<div class="sga-linha"><div class="sga-q"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input id="sga-q" type="search" autocomplete="off" placeholder="Pesquisar instituição, nº, assunto, ficheiro, direcção…" value="' + esc(fa.q) + '"></div>' +
      '<select id="sga-tipo"><option value="">Todos os tipos</option>' + Object.keys(tipos).sort().map(function (t) { return '<option' + (fa.tipo === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
      '<label class="sga-dia">Dia <input type="date" id="sga-dia" value="' + esc(fa.dia) + '"></label>' +
      ((fa.dir || fa.ano || fa.dia || fa.tipo || fa.q) ? '<button type="button" class="sga-b sga-bl" id="sga-limpar">Limpar filtros</button>' : '') +
      '<button type="button" class="sga-b sga-bs" id="sga-pdf"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/></svg>Lista (PDF)</button></div>';
    if (!l.length) h += '<div class="no-data">' + (todas.length ? 'Nenhum documento com estes filtros.' : 'Ainda não há documentos anexados. Os ficheiros escolhidos em «Novo registo» ou no despacho ficam aqui.') + '</div>';
    else {
      var dia = '';
      l.slice(0, fa.limite).forEach(function (e, i) {
        if (e.dia !== dia) {
          dia = e.dia; var dt = new Date(dia + 'T12:00'), n = l.filter(function (x) { return x.dia === dia; }).length;
          var t = DIAS_SEM[dt.getDay()] + ', ' + dt.getDate() + ' de ' + MESES[dt.getMonth()] + ' de ' + dt.getFullYear();
          h += '<div class="sga-dia-h">' + esc(t.charAt(0).toUpperCase() + t.slice(1)) + ' · ' + n + ' documento' + (n === 1 ? '' : 's') + '</div>';
        }
        var dirs = Object.keys(e.dirs).filter(function (k) { return e.dirs[k]; });
        h += '<div class="sga-it" data-i="' + i + '"><span class="sga-ic"><svg viewBox="0 0 24 24">' + (e.a && ehImagem(e.a.mime) ? '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>' : '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/>') + '</svg></span>' +
          '<div class="sga-tx"><b><span class="sga-num">' + esc(numDoc(e.d)) + '</span> · ' + esc(e.nome) + '</b>' +
          '<small>' + esc([e.d.instituicao, e.d.tipoDoc, assuntoTxt(e.d)].filter(Boolean).join(' · ')) + '</small>' +
          '<small>' + esc(e.origem) + (e.a ? ' · ' + tamTxt(e.a.tam) + ' · ' + esc(e.a.por || '—') + (e.a.enviado ? '' : ' · <i class="sga-pend">a enviar ao servidor</i>') : ' · <i class="sga-pend">registo antigo — só o nome do ficheiro ficou guardado</i>') + '</small></div>' +
          '<div class="sga-tags">' + (e.d.urgente ? '<span class="sga-tag sga-urg">Urgente</span>' : '') + dirs.map(function (k) { return '<span class="sga-tag">' + esc(nomeDir(k)) + '</span>'; }).join('') + '</div>' +
          '<div class="sga-ac">' + (e.a ? '<button type="button" class="sga-b sga-bs" data-ver="' + i + '">Ver</button><button type="button" class="sga-b sga-bl" data-baixar="' + i + '">Descarregar</button>'
            : '<button type="button" class="sga-b sga-bs" data-juntar="' + i + '">Juntar o ficheiro</button>') + '</div></div>';
      });
      if (l.length > fa.limite) h += '<div style="text-align:center;padding:12px"><button type="button" class="sga-b sga-bs" id="sga-mais">Mostrar mais (' + (l.length - fa.limite) + ')</button></div>';
    }
    h += '</div>';
    raiz.innerHTML = h;
    // «Ver»/«Descarregar» do arquivo não são PDF gerado: o carregador tardio do PDF não os intercepta.
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-ver],[data-baixar],[data-juntar]'), function (b) { b.__zeloPdfRepetir = true; });
    var inp = $('sga-q');
    inp.oninput = function () { fa.q = this.value; fa.limite = 200; desenhar(); };
    if (foco) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (e) {} }
    $('sga-tipo').onchange = function () { fa.tipo = this.value; desenhar(); };
    $('sga-dia').onchange = function () { fa.dia = this.value; if (fa.dia) { fa.ano = fa.dia.slice(0, 4); fa.mes = fa.dia.slice(5, 7); } desenhar(); };
    if ($('sga-limpar')) $('sga-limpar').onclick = function () { fa = { dir: '', ano: '', mes: '', dia: '', tipo: '', q: '', limite: 200 }; desenhar(); };
    if ($('sga-mais')) $('sga-mais').onclick = function () { fa.limite += 200; desenhar(); };
    $('sga-pdf').onclick = function () { pdfLista(l); };
    raiz.onclick = function (ev) {
      var b = ev.target.closest('[data-dir],[data-ano],[data-mes],[data-ver],[data-baixar],[data-juntar]'); if (!b || !raiz.contains(b)) return;
      if (b.hasAttribute('data-dir')) { fa.dir = b.dataset.dir; fa.limite = 200; return desenhar(); }
      if (b.hasAttribute('data-ano')) { fa.ano = b.dataset.ano; fa.mes = ''; fa.dia = ''; return desenhar(); }
      if (b.hasAttribute('data-mes')) { fa.mes = b.dataset.mes; fa.dia = ''; return desenhar(); }
      var e = l[+(b.dataset.ver || b.dataset.baixar || b.dataset.juntar)]; if (!e) return;
      if (b.hasAttribute('data-juntar')) return juntar(e);
      b.disabled = true; var txt = b.textContent; b.textContent = 'A abrir…';
      obterConteudo(e.d.id, e.a.id).then(function (u) {
        b.disabled = false; b.textContent = txt;
        if (!u) return aviso('Ficheiro ainda não disponível (o computador onde foi anexado ainda não o enviou). Tente mais tarde.', true);
        var a = Object.assign({}, e.a, { __doc: numDoc(e.d) + ' · ' + (e.d.instituicao || '') });
        if (b.hasAttribute('data-ver')) ver(a, u); else baixar(a, u);
      });
    };
  }
  function juntar(e) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.pdf,.doc,.docx,image/*';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      guardarFicheiro(e.d.id, f, e.legado === 'despacho' ? 'despacho' : 'arquivo').then(function (m) { if (m) aviso('Ficheiro guardado no arquivo digital'); });
    };
    inp.click();
  }
  function pdfLista(l) {
    var Z = window.ZeloPDF, P = window.ZeloPdfTardio;
    function gerar() {
      try {
        var d = Z.novo({ orientation: 'landscape' });
        var filtros = [fa.dir ? nomeDir(fa.dir) : 'todas as direcções', fa.ano ? (fa.mes ? MESES[+fa.mes - 1] + ' de ' : '') + fa.ano : 'todos os anos', fa.dia ? 'dia ' + fdata(fa.dia) : '', fa.tipo, fa.q ? 'pesquisa «' + fa.q + '»' : ''].filter(Boolean).join(' · ');
        var y = Z.cabecalho(d, 'Secretaria Geral — Arquivo Digital', filtros + ' · ' + l.length + ' documento(s)');
        y = Z.autoTable(d, { startY: y, head: [['Data', 'Nº', 'Ficheiro', 'Instituição / pessoa', 'Tipo', 'Assunto', 'Direcção', 'Origem', 'Tamanho']],
          body: l.map(function (e) { return [fdata(e.dia), numDoc(e.d), e.nome, e.d.instituicao || '—', e.d.tipoDoc || '—', assuntoTxt(e.d) || '—', Object.keys(e.dirs).map(nomeDir).join(', '), e.a ? e.origem : e.origem + ' (só o nome)', e.a ? tamTxt(e.a.tam) : '—']; }),
          styles: { fontSize: 7.5, cellPadding: 1.5 } });
        Z.rodape(d); d.save('Secretaria_Arquivo_Digital.pdf');
      } catch (er) { console.warn(er); aviso('Não foi possível gerar o PDF', true); }
    }
    if (!Z) return aviso('PDF indisponível', true);
    if (window.jspdf && window.jspdf.jsPDF && (!P || P.pronto())) return gerar();
    aviso('A preparar o PDF…');
    if (P && P.carregar) P.carregar().then(function (r) { if (r === false || !(window.jspdf && window.jspdf.jsPDF)) aviso('Sem ligação para gerar o PDF. Tente de novo.', true); else gerar(); });
  }
  window.secAbrirArquivo = function (dir) {
    fa = { dir: dir && dir !== 'geral' ? dir : (dir === 'geral' ? 'dg' : ''), ano: '', mes: '', dia: '', tipo: '', q: '', limite: 200 };
    window.showSection('sec-arquivo');
  };

  // ── Contadores no menu ──
  function alertasRM() {
    try {
      var o = JSON.parse(localStorage.getItem('sec_relatorios_medicos') || 'null'); if (!o || !o.pedidos) return 0;
      var n = 0, hoje = new Date();
      Object.keys(o.pedidos).forEach(function (k) {
        var p = o.pedidos[k]; if (!p || !p.eventos) return;
        var ev = Object.keys(p.eventos).map(function (i) { return p.eventos[i]; }).filter(function (e) { return e && e.tipo && !e.anulado; }).sort(function (a, b) { return String(a.ts).localeCompare(String(b.ts)); });
        var u = ev[ev.length - 1]; if (u && (u.tipo === 'entregue' || u.tipo === 'arquivado')) return;
        var r = ev.filter(function (e) { return e.tipo === 'recebido'; })[0], ini = new Date(String((r && r.ts) || p.criadoEm || '').replace(' ', 'T'));
        if (!isNaN(ini) && (hoje - ini) / 86400000 >= 21) n++;
      });
      return n;
    } catch (e) { return 0; }
  }
  function contadores() {
    var l = docs();
    var dg = $('sga-n-dg'); if (dg) dg.textContent = l.filter(function (d) { return eDaDG(d) && !d.despacho; }).length || '';
    var ar = $('sga-n-arq'); if (ar) ar.textContent = l.filter(docVisivel).reduce(function (n, d) { return n + metas(d).length; }, 0) || '';
    var rm = $('sga-n-rm'); if (rm) { var n = alertasRM(); rm.textContent = n || ''; rm.title = n ? n + ' relatório(s) médico(s) com alerta de prazo (3 semanas ou mais)' : ''; }
  }

  // ── Direcção Geral: documentos recebidos (registados para a Direcção Geral) com o despacho ──
  var limiteDG = 150;
  function eGeral() { return window.currentArea === 'geral'; }
  function areaAtivaGeral() { var s = $('sec-area'); return !!(s && s.classList.contains('active') && eGeral()); }
  function renderGeral() {
    var c = $('area-docs-list'); if (!c) return;
    var bar = $('area-docs-list-orig'); if (bar) bar.innerHTML = '';
    var flt = ($('area-filter-data') || {}).value || '';
    var l = docs().filter(eDaDG); if (flt) l = l.filter(function (d) { return d.data === flt; });
    var pend = l.filter(function (d) { return !d.despacho; }), desp = l.filter(function (d) { return d.despacho; });
    pend = typeof window.urgPrimeiro === 'function' ? window.urgPrimeiro(pend) : pend;
    desp.sort(function (a, b) { return String((b.despacho || {}).ts || b.data || '').localeCompare(String((a.despacho || {}).ts || a.data || '')); });
    var k = $('area-kpis');
    if (k) k.innerHTML = '<div class="kpi-box kpi-accent" style="min-width:75px;padding:7px 10px;"><div class="kpi-label">Total</div><div class="kpi-val">' + l.length + '</div></div>' +
      '<div class="kpi-box kpi-amber" style="min-width:75px;padding:7px 10px;"><div class="kpi-label">Por despachar</div><div class="kpi-val">' + pend.length + '</div></div>' +
      '<div class="kpi-box kpi-green" style="min-width:75px;padding:7px 10px;"><div class="kpi-label">Despachados</div><div class="kpi-val">' + desp.length + '</div></div>';
    if (!l.length) { c.innerHTML = '<div class="no-data">Nenhum documento registado para a Direcção Geral' + (flt ? ' nesta data' : '') + '. O registo faz-se em «Registo de documentos».</div>'; return; }
    var todos = pend.concat(desp), mostra = todos.slice(0, limiteDG);
    var card = window.despachableCard;
    c.innerHTML = (pend.length ? '<div class="sga-grp">Por despachar (' + pend.length + ')</div>' : '') +
      mostra.map(function (d, i) { return (i === pend.length && desp.length ? '<div class="sga-grp">Despachados (' + desp.length + ')</div>' : '') + card(d); }).join('') +
      (todos.length > limiteDG ? '<div style="text-align:center;padding:12px"><button type="button" class="sga-b sga-bs" id="sga-dg-mais">Mostrar mais (' + (todos.length - limiteDG) + ')</button></div>' : '');
    var m = $('sga-dg-mais'); if (m) m.onclick = function () { limiteDG += 150; renderGeral(); };
  }
  function renderGeralStats() {
    var range = window.getDateRange(window.areaStatsPeriod || 'mes');
    var l = docs().filter(function (d) { return eDaDG(d) && d.data >= range.start && d.data <= range.end; });
    var dp = l.filter(function (d) { return d.despacho; }).length;
    var k = $('area-stats-kpis');
    if (k) k.innerHTML = '<div class="kpi-box kpi-accent"><div class="kpi-label">Registados p/ Dir. Geral</div><div class="kpi-val">' + l.length + '</div></div>' +
      '<div class="kpi-box kpi-green"><div class="kpi-label">Despachados</div><div class="kpi-val">' + dp + '</div></div>' +
      '<div class="kpi-box kpi-amber"><div class="kpi-label">Por despachar</div><div class="kpi-val">' + (l.length - dp) + '</div></div>';
    try { window.drawTrendChart('area-chart-trend', l, window.areaStatsPeriod || 'mes', true); } catch (e) {}
  }

  function embrulhar() {
    var sa = window.showArea;
    if (typeof sa === 'function' && !sa.__sga) {
      var g = function (k) {
        if (k === 'geral') limiteDG = 150;
        var r = sa.apply(this, arguments);
        var sec = $('sec-area');
        if (sec) sec.classList.toggle('sga-geral', k === 'geral');
        if (k === 'geral') {
          var t = $('area-page-title'); if (t) t.textContent = 'Direcção Geral';
          var s = $('area-page-sub'); if (s) s.textContent = 'Documentos registados para a Direcção Geral — despacho e registos internos';
          var fd = $('area-filter-data'); if (fd) { fd.value = ''; renderGeral(); }
        }
        var f = sec && sec.querySelector('.sgx-tit'), tt = $('area-page-title'); if (f && tt) f.textContent = tt.textContent;
        return r;
      };
      g.__sga = true; window.showArea = g;
    }
    var ra = window.renderAreaReceived;
    if (typeof ra === 'function' && !ra.__sga) { var g2 = function () { if (eGeral()) return renderGeral(); return ra.apply(this, arguments); }; g2.__sga = true; window.renderAreaReceived = g2; }
    var rs = window.renderAreaStats;
    if (typeof rs === 'function' && !rs.__sga) { var g3 = function () { if (eGeral()) return renderGeralStats(); return rs.apply(this, arguments); }; g3.__sga = true; window.renderAreaStats = g3; }
    var ss = window.showSection;
    if (typeof ss === 'function' && !ss.__sga) {
      var g4 = function (id) { var r = ss.apply(this, arguments); var s = $('sec-area'); if (s && id !== 'sec-area') s.classList.remove('sga-geral'); if (id === 'sec-arquivo') desenhar(); contadores(); return r; };
      g4.__sga = true; window.showSection = g4;
    }
    // Ficheiros: o conteúdo passa a ser guardado (antes só o nome).
    var hr = window.handleRegistar;
    if (typeof hr === 'function' && !hr.__sga) {
      var g5 = function () {
        var i = $('input-anexo'), f = i && i.files && i.files[0], antes = {};
        docs().forEach(function (d) { antes[d.id] = 1; });
        var r = hr.apply(this, arguments);
        var novo = docs().filter(function (d) { return !antes[d.id]; })[0];
        if (f && novo && novo.nomeAnexo === f.name) guardarFicheiro(novo.id, f, 'registo');
        contadores();
        return r;
      };
      g5.__sga = true; window.handleRegistar = g5;
    }
    var dd = window.despacharDoc;
    if (typeof dd === 'function' && !dd.__sga) {
      var g6 = function (id) {
        var i = $('df-' + id), f = i && i.files && i.files[0];
        var r = dd.apply(this, arguments);
        var d = docs().filter(function (x) { return x.id === id; })[0];
        if (f && d && d.despacho && d.despacho.nomeAnexo === f.name) guardarFicheiro(id, f, 'despacho');
        if (areaAtivaGeral()) renderGeral();
        contadores();
        return r;
      };
      g6.__sga = true; window.despacharDoc = g6;
    }
    var ud = window.undoDespacho;
    if (typeof ud === 'function' && !ud.__sga) { var g7 = function () { var r = ud.apply(this, arguments); if (areaAtivaGeral()) renderGeral(); contadores(); return r; }; g7.__sga = true; window.undoDespacho = g7; }
    var se = window.saveEdit;
    if (typeof se === 'function' && !se.__sga) {
      var g8 = function () {
        var id = window.editDocId, i = $('e-anexo'), f = i && i.files && i.files[0];
        var r = se.apply(this, arguments);
        var d = id && docs().filter(function (x) { return x.id === id; })[0];
        if (f && d && d.nomeAnexo === f.name && !metas(d).some(function (a) { return a.original === f.name || a.nome === f.name; })) guardarFicheiro(id, f, 'edicao');
        return r;
      };
      g8.__sga = true; window.saveEdit = g8;
    }
  }

  // ── Botões: Estilo A (Claro Clínico reforçado) e estilos do arquivo ──
  var CSS = [
    '.sga-n{margin-left:auto;font:700 12px Inter,Arial,sans-serif;color:#0B5CAD;padding-left:8px}',
    '.sga-nr{color:#B91C1C}',
    'html.dark .sga-n{color:#8DB8F0}html.dark .sga-nr{color:#FCA5A5}',
    // Estilo A
    '.sgx-on .section .btn,.sgx-on .section .btn-desp{display:inline-flex;align-items:center;justify-content:center;gap:7px;border-radius:10px !important;font:700 14px Inter,"Segoe UI",Arial,sans-serif !important;text-transform:none !important;letter-spacing:0 !important;transition:background .12s,box-shadow .12s,transform .05s}',
    '.sgx-on .section .btn:active,.sgx-on .section .btn-desp:active{transform:translateY(1px)}',
    '.sgx-on .section .btn:focus-visible,.sgx-on .section .btn-desp:focus-visible{outline:none;box-shadow:0 0 0 4px rgba(11,92,173,.25) !important}',
    '.sgx-on .section .btn svg,.sgx-on .section .btn-desp svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;flex:none}',
    '.sgx-on .section .btn-primary{background:#0B5CAD !important;border:1px solid #0B5CAD !important;color:#fff !important;box-shadow:0 4px 12px -4px rgba(11,92,173,.6) !important}',
    '.sgx-on .section .btn-primary:hover{background:#094A8C !important}',
    '.sgx-on .section .btn-outline{background:#fff !important;color:#0B5CAD !important;border:1px solid #BFD3EA !important}',
    '.sgx-on .section .btn-outline:hover{background:#EEF4FB !important}',
    '.sgx-on .section .btn.sga-ghost{background:#EEF4FB !important;color:#0B4F94 !important;border-color:#EEF4FB !important;box-shadow:none !important}',
    '.sgx-on .section .btn-desp{min-height:40px;padding:0 18px !important;border:0;color:#fff;background:#0B5CAD;box-shadow:0 4px 12px -4px rgba(11,92,173,.6);cursor:pointer}',
    '.sgx-on .section .btn-desp[style*="green"]{box-shadow:0 4px 12px -4px rgba(21,128,61,.55)}',
    'html.dark .sgx-on .section .btn-outline,html[data-zelo-theme="dark"] .sgx-on .section .btn-outline{background:transparent !important;color:#8DB8F0 !important;border-color:#2A4466 !important}',
    'html.dark .sgx-on .section .btn.sga-ghost,html[data-zelo-theme="dark"] .sgx-on .section .btn.sga-ghost{background:#14304F !important;border-color:#14304F !important;color:#BFD7F5 !important}',
    '.sgx-on .section .ast-btn{border-radius:10px !important}',
    '.ast-btn.sga-tab-arq{display:inline-flex;align-items:center;gap:6px}',
    // Arquivo
    '.sga-card .sga-linha{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px}',
    '.sga-chip{height:36px;padding:0 14px;border-radius:10px;border:1px solid #D6E2F0;background:#fff;color:#334155;font:600 13.5px Inter,Arial,sans-serif;cursor:pointer}',
    '.sga-chip:hover{background:#F1F6FC}.sga-chip.on{background:#0B5CAD;border-color:#0B5CAD;color:#fff}',
    '.sga-q{flex:1;min-width:220px;height:44px;border:1.5px solid #D5DEEA;border-radius:11px;display:flex;align-items:center;gap:8px;padding:0 12px;background:#F8FAFC}',
    '.sga-q svg{width:17px;height:17px;stroke:#94A3B8;fill:none;stroke-width:2;flex:none}',
    '.sga-q input{flex:1;border:0 !important;outline:0;background:transparent !important;font:500 14.5px Inter,Arial,sans-serif;min-width:0;height:40px;box-shadow:none !important;padding:0 !important;min-height:0 !important}',
    '.sga-q:focus-within{border-color:#0B5CAD;box-shadow:0 0 0 4px rgba(11,92,173,.14);background:#fff}',
    '.sga-card select,.sga-dia input{height:44px;border:1.5px solid #D5DEEA;border-radius:11px;padding:0 12px;font:500 14px Inter,Arial,sans-serif;background:#F8FAFC;color:#0F1B2D}',
    '.sga-card select{width:auto !important;min-width:170px;flex:none}.sga-dia input{width:auto !important}',
    '.sga-dia{display:flex;align-items:center;gap:6px;font:600 13px Inter,Arial,sans-serif;color:#64748B}',
    '.sga-b{display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 16px;border-radius:10px;font:700 13.5px Inter,Arial,sans-serif;cursor:pointer;border:1px solid transparent;white-space:nowrap}',
    '.sga-b svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2.2}',
    '.sga-bp{background:#0B5CAD;color:#fff;box-shadow:0 4px 12px -4px rgba(11,92,173,.6)}.sga-bs{background:#fff;color:#0B5CAD;border-color:#BFD3EA}.sga-bs:hover{background:#EEF4FB}.sga-bl{background:#EEF4FB;color:#0B4F94}.sga-bl:hover{background:#E0ECF8}',
    '.sga-b[disabled]{opacity:.6;cursor:wait}',
    '.sga-dia-h{margin:16px -16px 0;padding:10px 16px;background:#F8FAFC;border-top:1px solid #EEF2F6;border-bottom:1px solid #EEF2F6;font:700 13.5px Inter,Arial,sans-serif;color:#0F1B2D}',
    '.sga-it{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid #EEF2F6}',
    '.sga-ic{width:38px;height:38px;border-radius:10px;background:#E8F1FB;color:#0B5CAD;display:flex;align-items:center;justify-content:center;flex:none}',
    '.sga-ic svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.sga-tx{flex:1;min-width:0}.sga-tx b{display:block;font:700 14px Inter,Arial,sans-serif;color:#0F1B2D;overflow-wrap:anywhere}.sga-tx small{display:block;font:500 12.5px Inter,Arial,sans-serif;color:#64748B;margin-top:2px;overflow-wrap:anywhere}',
    '.sga-num{font-family:"JetBrains Mono",ui-monospace,monospace;color:#0B5CAD}',
    '.sga-pend{color:#B45309;font-style:normal;font-weight:600}',
    '.sga-tags{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;max-width:260px}',
    '.sga-tag{font:700 11px Inter,Arial,sans-serif;padding:3px 9px;border-radius:999px;background:#E0F2FE;color:#0369A1;white-space:nowrap}',
    '.sga-tag.sga-urg{background:#FEE2E2;color:#B91C1C}',
    '.sga-ac{display:flex;gap:6px;flex:none}',
    '.sga-grp{margin:14px 0 8px;font:800 12px Inter,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#64748B}',
    '.sga-ver{position:fixed;inset:0;background:rgba(15,23,42,.86);z-index:400;display:flex;flex-direction:column}',
    '.sga-ver-top{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 16px;background:#0F172A;color:#fff}',
    '.sga-ver-top small{display:block;font-size:11px;color:#94A3B8}.sga-ver-top b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.sga-ver-corpo{flex:1;display:flex;align-items:center;justify-content:center;padding:12px;min-height:0}',
    '.sga-ver-corpo img{max-width:100%;max-height:100%;object-fit:contain;background:#fff}.sga-ver-corpo iframe{width:100%;height:100%;border:0;background:#fff}',
    'html.dark .sga-chip,html[data-zelo-theme="dark"] .sga-chip{background:#111A2B;border-color:#24324A;color:#CBD5E1}',
    'html.dark .sga-chip.on,html[data-zelo-theme="dark"] .sga-chip.on{background:#0B5CAD;border-color:#0B5CAD;color:#fff}',
    'html.dark .sga-q,html.dark .sga-card select,html.dark .sga-dia input,html[data-zelo-theme="dark"] .sga-q,html[data-zelo-theme="dark"] .sga-card select,html[data-zelo-theme="dark"] .sga-dia input{background:#0F1828;border-color:#2A3A52;color:#E5ECF5}',
    'html.dark .sga-q input,html[data-zelo-theme="dark"] .sga-q input{color:#E5ECF5}',
    'html.dark .sga-dia-h,html[data-zelo-theme="dark"] .sga-dia-h{background:#0F1828;border-color:#24324A;color:#E5ECF5}',
    'html.dark .sga-it,html[data-zelo-theme="dark"] .sga-it{border-color:#24324A}',
    'html.dark .sga-tx b,html[data-zelo-theme="dark"] .sga-tx b{color:#E5ECF5}',
    'html.dark .sga-ic,html[data-zelo-theme="dark"] .sga-ic{background:#14304F;color:#8DB8F0}',
    'html.dark .sga-bs,html[data-zelo-theme="dark"] .sga-bs{background:transparent;color:#8DB8F0;border-color:#2A4466}',
    'html.dark .sga-bl,html[data-zelo-theme="dark"] .sga-bl{background:#14304F;color:#BFD7F5}',
    '@media(max-width:700px){.sga-it{flex-wrap:wrap}.sga-tags{justify-content:flex-start;max-width:none;width:100%;padding-left:50px}.sga-ac{padding-left:50px}.sga-q{min-width:100%}}'
  ].join('\n');
  // Ícones nos botões principais (só aspecto; o que cada botão faz não muda).
  var ICONES = {
    handleRegistar: '<path d="M20 6 9 17l-5-5"/>',
    saveEdit: '<path d="M20 6 9 17l-5-5"/>',
    exportarStatsPDF: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/>',
    exportarDados: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    registarInternoArea: '<path d="M20 6 9 17l-5-5"/>', registarJustFalta: '<path d="M20 6 9 17l-5-5"/>', registarMemorando: '<path d="M20 6 9 17l-5-5"/>', registarRHInterno: '<path d="M20 6 9 17l-5-5"/>',
    saveDefinicoes: '<path d="M20 6 9 17l-5-5"/>'
  };
  function enfeitar(raiz) {
    Array.prototype.forEach.call((raiz || document).querySelectorAll('.section .btn[onclick]'), function (b) {
      if (b.__sga) return; b.__sga = true;
      var oc = b.getAttribute('onclick') || '', nome = (oc.match(/^\s*([A-Za-z_]\w*)\s*\(/) || [])[1];
      if (/^clear|^Limpar$|^limpar/i.test(nome || '') || /^\s*Limpar\s*$/.test(b.textContent)) b.classList.add('sga-ghost');
      if (nome && ICONES[nome] && !b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24">' + ICONES[nome] + '</svg>');
    });
  }

  function iniciar() {
    if (!$('sga-estilos')) { var st = document.createElement('style'); st.id = 'sga-estilos'; st.textContent = CSS; document.head.appendChild(st); }
    embrulhar();
    enfeitar(document);
    contadores();
    setInterval(contadores, 30000);
    window.addEventListener('storage', function (e) { if (!e.key || e.key === 'hp_secretaria_docs' || e.key === 'sec_relatorios_medicos') { contadores(); if (aberto()) desenhar(); if (areaAtivaGeral()) renderGeral(); } });
    // Sincronização de outro computador: o arquivo e a Direcção Geral acompanham.
    var sd = window.saveDocs, ultimo = '';
    setInterval(function () { var s = ''; try { s = String((localStorage.getItem('hp_secretaria_docs') || '').length); } catch (e) {} if (s !== ultimo) { ultimo = s; contadores(); if (aberto()) desenhar(); } }, 5000);
    setTimeout(reenviarPendentes, 4000);
    setInterval(reenviarPendentes, 60000);
    window.addEventListener('online', function () { setTimeout(reenviarPendentes, 1500); });
    // Abrir directamente: secretaria_geral.html#arquivo · #direccao-geral
    var hsh = (location.hash || '').replace('#', '');
    if (hsh === 'arquivo') setTimeout(function () { window.secAbrirArquivo(''); }, 0);
    else if (hsh === 'direccao-geral') setTimeout(function () { window.showArea('geral'); }, 0);
    void sd;
  }
  window.ZeloSecArquivo = { entradas: entradas, guardarFicheiro: guardarFicheiro, eDaDG: eDaDG, desenhar: desenhar, filtros: function () { return fa; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
