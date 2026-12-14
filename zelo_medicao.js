// ── ZELO — Medição do tamanho dos dados guardados e previsão de crescimento ──
// Página «Consumo do Firebase» (só administradores). Só LÊ os dados: percorre
// a base de dados área a área (ex.: registos/oftalmologia,
// registos_sistemas_locais/laboratorio), mede o tamanho de cada uma, quanto é
// anexo (ficheiros guardados como texto «data:…»), quantos registos tem, de
// que data a que data, e quanto cresce por mês. Com isso prevê o tamanho
// daqui a 1, 3 e 5 anos e compara com o limite do plano gratuito (1 GB).
// A única escrita é um resumo pequeno de cada medição em
//   registos_sistemas_locais/medicao_dados/<AAAA-MM-DD>
// para se poder comparar o crescimento real de uma medição para a outra.
// Medir descarrega uma vez todos os dados (≈ o tamanho total medido), por
// isso só corre quando se carrega em «Medir agora» e pode ser parada.
(function () {
  'use strict';
  var LIM_GUARDADO = 1024 * 1024 * 1024;           // plano gratuito: 1 GB guardado
  var BASE_RES = 'registos_sistemas_locais/medicao_dados';
  var FB_V = '10.14.1';
  var parar = false, aCorrer = false;
  var enc = window.TextEncoder ? new TextEncoder() : null;

  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(b) { b = Math.max(0, b || 0); if (b >= 1073741824) return (b / 1073741824).toFixed(2).replace('.', ',') + ' GB'; if (b >= 1048576) return (b / 1048576).toFixed(1).replace('.', ',') + ' MB'; if (b >= 1024) return Math.round(b / 1024) + ' KB'; return b + ' B'; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hoje() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function bytes(s) { return enc ? enc.encode(s).length : s.length; }
  function nomeArea(a) {
    var p = a.split('/'), r = p[p.length - 1].replace(/_/g, ' ');
    return r.charAt(0).toUpperCase() + r.slice(1) + (p.length > 1 ? ' · ' + p[0].replace(/_/g, ' ') : '');
  }
  var MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function mesTxt(m) { return m ? MESES[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4) : '—'; }

  // ── Ligação (REST do Realtime Database, com a sessão de quem está a usar) ──
  async function ligacao() {
    var C = await import('./zelo_firebase_config.js');
    var url = C.firebaseConfig.databaseURL.replace(/\/$/, ''), tok = null;
    try {
      var A = await import('https://www.gstatic.com/firebasejs/' + FB_V + '/firebase-app.js');
      var U = await import('https://www.gstatic.com/firebasejs/' + FB_V + '/firebase-auth.js');
      var au = U.getAuth(A.getApp()), u = au.currentUser;
      if (!u) await new Promise(function (r) { var off = U.onAuthStateChanged(au, function (x) { u = x; r(); }); setTimeout(r, 5000); if (u && off) off(); });
      if (u && u.getIdToken) tok = await u.getIdToken();
    } catch (e) {}
    return { url: url, tok: tok };
  }
  async function ler(L, caminho, raso) {
    var q = [];
    if (raso) q.push('shallow=true');
    if (L.tok) q.push('auth=' + encodeURIComponent(L.tok));
    var p = caminho ? '/' + caminho.split('/').map(encodeURIComponent).join('/') : '';
    var r = await fetch(L.url + p + '/.json' + (q.length ? '?' + q.join('&') : ''), { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'sem permissão (' + r.status + ')' : 'erro ' + r.status);
    var t = await r.text();
    return { b: bytes(t), v: t ? JSON.parse(t) : null };
  }

  // ── Análise de uma área ──
  var RX_DATA = /^(\d{4})-(\d{2})(-\d{2})?$/;
  var RAIZES = ['registos', 'registos_sistemas_locais', 'registos_movimento', 'registos_enf', 'relatorios_mensais', 'auditoria_registos', 'audit_log', 'avisos_integridade_enf', 'inqueritos_satisfacao', 'urgencia_24h', 'urgencia_24h_meta', 'user_activity', 'users', 'login_attempts'];
  var CAMPOS_DATA = ['data', 'date', 'dataEntrada', 'dataRegisto', 'dataDoc', 'dia', 'criadoEm', 'createdAt', '_ts', 'ts', 'registadoEm'];
  function mesDoValor(v) {
    if (!v || typeof v !== 'object') return null;
    for (var i = 0; i < CAMPOS_DATA.length; i++) {
      var x = v[CAMPOS_DATA[i]];
      if (typeof x === 'number' && x > 946684800000 && x < 4102444800000) { var d = new Date(x); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
      if (typeof x === 'string') { var m = /^(\d{4})-(\d{2})/.exec(x) || /^(\d{2})\/(\d{2})\/(\d{4})/.exec(x); if (m) return m[3] ? m[3] + '-' + m[2] : m[1] + '-' + m[2]; }
    }
    return null;
  }
  // Códigos do tipo prefixo + Date.now() em base 36 (ex.: «sa» + «mxh84wpo» + aleatório).
  // O prefixo pode acabar em letras iguais às do tempo, por isso experimenta-se
  // cada tamanho de prefixo e fica o primeiro que dá uma data plausível.
  function mesDaChave(k) {
    k = String(k); var max = Date.now() + 2 * 864e5;
    for (var i = 0; i <= 6 && i + 8 <= k.length; i++) {
      if (i && !/[a-zA-Z_-]/.test(k.charAt(i - 1))) break;
      var c = k.substr(i, 8); if (!/^[0-9a-z]{8}$/.test(c)) continue;
      var t = parseInt(c, 36);
      if (t > 1420070400000 && t < max) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
    }
    return null;
  }
  function anexosDe(v) {
    if (typeof v === 'string') return v.length > 64 && v.slice(0, 5) === 'data:' ? v.length : 0;
    if (!v || typeof v !== 'object') return 0;
    var t = 0; for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) t += anexosDe(v[k]);
    return t;
  }
  // Reparte o tamanho de cada registo pelo mês a que pertence (chave AAAA-MM[-DD],
  // ano → meses, ou um campo de data dentro do registo).
  function repartir(k, v, R, nivel) {
    var s = JSON.stringify(v), b = bytes(s || ''), m = RX_DATA.exec(k);
    if (m) { var mm = m[1] + '-' + m[2]; R.meses[mm] = (R.meses[mm] || 0) + b; R.datados += b; return; }
    if (/^\d{4}$/.test(k) && v && typeof v === 'object' && nivel < 2) { for (var c in v) repartir(c, v[c], R, nivel + 1); return; }
    if (v && typeof v === 'object' && nivel < 1) {
      var ks = Object.keys(v), comData = ks.filter(function (x) { return RX_DATA.test(x); }).length;
      if (ks.length && comData / ks.length > 0.6) { ks.forEach(function (c) { repartir(c, v[c], R, nivel + 1); }); return; }
    }
    var md = mesDoValor(v) || mesDaChave(k);
    if (md) { R.meses[md] = (R.meses[md] || 0) + b; R.datados += b; } else R.semData += b;
  }
  function analisar(area, lido) {
    var v = lido.v, R = { area: area, b: lido.b, anexos: 0, n: 0, meses: {}, datados: 0, semData: 0, maior: { k: '', b: 0 } };
    if (v && typeof v === 'object') {
      Object.keys(v).forEach(function (k) {
        var s = JSON.stringify(v[k]) || '', b = bytes(s);
        R.n++; if (b > R.maior.b) R.maior = { k: k, b: b };
        R.anexos += anexosDe(v[k]);
        repartir(k, v[k], R, 0);
      });
    } else R.semData = lido.b;
    return R;
  }
  // Crescimento por mês: média dos últimos meses completos (até 12) com dados.
  function ritmo(meses) {
    var atual = hoje().slice(0, 7), ks = Object.keys(meses).filter(function (m) { return m < atual && m >= '2000-01'; }).sort();
    if (!ks.length) { var a = meses[atual] || 0, dia = new Date().getDate(); return a && dia > 3 ? a / dia * 30 : 0; }
    var ult = ks.slice(-12), ini = ult[0], fim = ult[ult.length - 1];
    var nMeses = (+fim.slice(0, 4) - +ini.slice(0, 4)) * 12 + (+fim.slice(5, 7) - +ini.slice(5, 7)) + 1;
    var soma = 0; ult.forEach(function (m) { soma += meses[m]; });
    return soma / Math.max(1, nMeses);
  }

  // ── Medição ──
  async function medir() {
    if (aCorrer) return; aCorrer = true; parar = false;
    var prog = $('med-prog'), res = $('med-res');
    $('med-btn').disabled = true; $('med-parar').hidden = false;
    var t0 = Date.now(), areas = [], total = 0, erros = [];
    function p(t) { prog.textContent = t; }
    try {
      var L = await ligacao();
      p('A ler a lista de áreas…');
      // As regras do Firebase não deixam ler a raiz (".read": false). Se for
      // recusada, mede-se cada área principal conhecida, uma a uma.
      var raiz;
      try { raiz = (await ler(L, '', true)).v || {}; }
      catch (e0) { raiz = {}; RAIZES.forEach(function (k) { raiz[k] = true; }); }
      var lista = [];
      for (var r in raiz) {
        if (parar) break;
        if (raiz[r] !== true) { lista.push({ area: r, simples: true }); continue; }
        try {
          var filhos = (await ler(L, r, true)).v || {};
          var ks = Object.keys(filhos);
          if (!/^registos/.test(r) || (ks.length > 60 && ks.filter(function (k) { return RX_DATA.test(k); }).length / ks.length > 0.5)) lista.push({ area: r });
          else ks.forEach(function (k) { lista.push({ area: r + '/' + k, simples: filhos[k] !== true }); });
        } catch (e) { erros.push(r + ': ' + e.message); }
      }
      for (var i = 0; i < lista.length && !parar; i++) {
        var a = lista[i];
        p('A medir ' + (i + 1) + ' de ' + lista.length + ': ' + nomeArea(a.area) + ' · lido até agora ' + fmt(total));
        try { var lido = await ler(L, a.area, false); if (lido.v === null) continue; total += lido.b; areas.push(analisar(a.area, lido)); }
        catch (e) { erros.push(a.area + ': ' + e.message); }
        if (i % 4 === 3) desenhar(montar(areas, total, false), res);
      }
      if (!areas.length && erros.length && !parar) throw new Error('o Firebase recusou a leitura (' + erros[0].replace(/^[^:]*: /, '') + ')' + (L.tok ? '' : ' — termine a sessão e entre de novo como administrador'));
      var M = montar(areas, total, !parar);
      M.erros = erros; M.seg = Math.round((Date.now() - t0) / 1000);
      try { if (navigator.storage && navigator.storage.estimate) { var e = await navigator.storage.estimate(); M.local = { usado: e.usage || 0, quota: e.quota || 0 }; } } catch (e2) {}
      desenhar(M, res);
      p(parar ? 'Medição parada: os números são parciais (' + areas.length + ' área(s)).' : 'Medição concluída em ' + M.seg + ' s · ' + areas.length + ' área(s) · ' + fmt(total) + ' lidos.' + (erros.length ? ' ' + erros.length + ' área(s) sem acesso.' : ''));
      if (!parar && areas.length) guardar(M);
    } catch (e) {
      p('Não foi possível medir: ' + e.message + '. Verifique a ligação e tente de novo.');
    }
    aCorrer = false; $('med-btn').disabled = false; $('med-parar').hidden = true;
  }
  function montar(areas, total, completo) {
    var M = { quando: new Date().toISOString(), completo: completo, total: total, anexos: 0, ritmo: 0, semData: 0, areas: [] , meses: {} };
    areas.forEach(function (R) {
      var rt = ritmo(R.meses), ks = Object.keys(R.meses).sort();
      M.anexos += R.anexos; M.ritmo += rt; M.semData += R.semData;
      ks.forEach(function (m) { M.meses[m] = (M.meses[m] || 0) + R.meses[m]; });
      M.areas.push({ area: R.area, b: R.b, anexos: R.anexos, n: R.n, de: ks[0] || '', ate: ks[ks.length - 1] || '', ritmo: rt, semData: R.semData, maior: R.maior });
    });
    M.areas.sort(function (a, b) { return b.b - a.b; });
    return M;
  }
  function prev(M, anos) { return M.total + M.ritmo * 12 * anos; }
  function anosAteLimite(M) { if (M.ritmo <= 0) return null; var f = (LIM_GUARDADO - M.total) / (M.ritmo * 12); return f; }

  function desenhar(M, el) {
    if (!el) return;
    var K = function (t, v, s, c) { return '<div class="kpi" style="--k:' + c + '"><div class="t">' + t + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div>'; };
    var pct = M.total / LIM_GUARDADO * 100, al = anosAteLimite(M);
    var cls = pct >= 80 ? 'mau' : pct >= 50 || (al != null && al < 2) ? 'av' : 'ok';
    var txt = !M.areas.length ? 'Sem áreas medidas.' :
      'Guardado hoje: ' + fmt(M.total) + ' (' + pct.toFixed(1).replace('.', ',') + '% de 1 GB). Cresce cerca de ' + fmt(M.ritmo) + ' por mês' +
      (al == null ? '.' : al <= 0 ? ' — já passou o limite do plano gratuito.' : ' — ao ritmo atual chega a 1 GB em cerca de ' + (al < 1 ? Math.max(1, Math.round(al * 12)) + ' mês(es)' : (al > 50 ? 'mais de 50 anos' : al.toFixed(1).replace('.', ',') + ' ano(s)')) + '.') +
      (M.anexos ? ' Os anexos ocupam ' + fmt(M.anexos) + ' (' + Math.round(M.anexos / Math.max(1, M.total) * 100) + '%).' : '');
    var h = '<div class="estado ' + cls + '">' + esc(txt) + (M.completo ? '' : ' (parcial)') + '</div>' +
      '<div class="kpis">' + K('Guardado hoje', fmt(M.total), M.areas.length + ' área(s) medidas', '#0B2545') +
      K('Crescimento por mês', fmt(M.ritmo), 'média dos últimos meses completos', '#0891B2') +
      K('Daqui a 1 ano', fmt(prev(M, 1)), (prev(M, 1) / LIM_GUARDADO * 100).toFixed(0) + '% de 1 GB', '#6A4C9C') +
      K('Daqui a 3 / 5 anos', fmt(prev(M, 3)) + ' / ' + fmt(prev(M, 5)), 'se o ritmo se mantiver', prev(M, 5) > LIM_GUARDADO ? '#B3263E' : '#1ca97c') + '</div>';
    // Crescimento por mês (últimos 18 meses)
    var ks = Object.keys(M.meses).filter(function (m) { return m >= '2000-01' && m <= hoje().slice(0, 7); }).sort().slice(-18);
    if (ks.length) {
      var mx = Math.max.apply(null, ks.map(function (k) { return M.meses[k]; }).concat([1]));
      h += '<h3 style="margin-top:4px">Dados novos por mês</h3><div class="dias">' + ks.map(function (k, i) { return '<div title="' + esc(mesTxt(k)) + ': ' + fmt(M.meses[k]) + '"><b style="height:' + Math.max(2, Math.round(M.meses[k] / mx * 110)) + 'px"></b><span' + ((ks.length - 1 - i) % 3 ? ' class="med-sl"' : '') + '>' + esc(mesTxt(k)) + '</span></div>'; }).join('') + '</div>';
    }
    var mx2 = M.areas.length ? M.areas[0].b : 1;
    h += '<h3 style="margin-top:16px">Por área (da maior para a menor)</h3><div style="overflow-x:auto"><table class="med-t"><thead><tr><th>Área</th><th style="text-align:right">Tamanho</th><th style="text-align:right">Anexos</th><th style="text-align:right">Registos</th><th>Dados de … a …</th><th style="text-align:right">Por mês</th><th style="text-align:right">Daqui a 3 anos</th><th style="text-align:right">Maior bloco</th></tr></thead><tbody>' +
      M.areas.map(function (a) {
        var aviso = a.maior.b > 5 * 1048576 ? ' style="color:var(--mau)"' : '';
        return '<tr><td>' + esc(nomeArea(a.area)) + '<div class="mini"><i style="width:' + Math.max(1, Math.round(a.b / mx2 * 100)) + '%"></i></div></td><td class="n">' + fmt(a.b) + '</td><td class="n">' + (a.anexos ? fmt(a.anexos) : '—') + '</td><td class="n">' + a.n + '</td>' +
          '<td>' + (a.de ? esc(mesTxt(a.de)) + ' – ' + esc(mesTxt(a.ate)) : '<span class="vazio">sem datas</span>') + (a.semData > a.b * 0.3 && a.de ? '<div class="vazio" style="padding:0;font-size:.72rem">' + fmt(a.semData) + ' sem data</div>' : '') + '</td>' +
          '<td class="n">' + (a.ritmo ? fmt(a.ritmo) : '—') + '</td><td class="n">' + fmt(a.b + a.ritmo * 36) + '</td><td class="n"' + aviso + ' title="' + esc(a.maior.k) + '">' + fmt(a.maior.b) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    if (M.local) h += '<p class="vazio">Neste computador (cópia local IndexedDB/localStorage): ' + fmt(M.local.usado) + ' usados de ' + fmt(M.local.quota) + ' disponíveis.</p>';
    if (M.erros && M.erros.length) h += '<p class="vazio">Sem acesso a: ' + esc(M.erros.slice(0, 6).join(' · ')) + (M.erros.length > 6 ? ' …' : '') + '</p>';
    h += '<p class="vazio">«Maior bloco» é o maior registo de uma área (um dia, um processo, uma lista). Blocos acima de 5 MB ficam a vermelho: demoram a sincronizar em redes lentas.</p>';
    el.innerHTML = h;
  }
  function guardar(M) {
    if (!window.__fbSet) return;
    var resumo = { quando: M.quando, quem: (function () { try { return sessionStorage.getItem('zeloNome') || ''; } catch (e) { return ''; } })(), total: M.total, anexos: M.anexos, ritmo: Math.round(M.ritmo), areas: {} };
    M.areas.forEach(function (a) { resumo.areas[a.area.replace(/[.#$\[\]\/]/g, '|')] = { b: a.b, anexos: a.anexos, n: a.n, de: a.de, ate: a.ate, ritmo: Math.round(a.ritmo), maior: a.maior.b }; });
    try { window.__fbSet(BASE_RES + '/' + hoje(), resumo); } catch (e) {}
    try { localStorage.setItem('zeloUltimaMedicao', JSON.stringify(M)); } catch (e) {}
  }
  async function anteriores() {
    var el = $('med-hist'); if (!el || !window.__fbGet) return;
    var v = null; try { v = await window.__fbGet(BASE_RES); } catch (e) {}
    var ks = Object.keys(v || {}).sort().reverse();
    el.innerHTML = ks.length ? '<h3 style="margin-top:14px">Medições guardadas</h3><div style="overflow-x:auto"><table><thead><tr><th>Data</th><th>Por</th><th style="text-align:right">Guardado</th><th style="text-align:right">Anexos</th><th style="text-align:right">Por mês</th></tr></thead><tbody>' +
      ks.slice(0, 12).map(function (k) { var r = v[k] || {}; return '<tr><td>' + esc(k.split('-').reverse().join('/')) + '</td><td>' + esc(r.quem || '—') + '</td><td class="n">' + fmt(r.total) + '</td><td class="n">' + fmt(r.anexos) + '</td><td class="n">' + fmt(r.ritmo) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '';
  }

  function montarCartao() {
    var raiz = $('med-raiz'); if (!raiz || raiz.__ok) return; raiz.__ok = true;
    raiz.innerHTML = '<h3>Tamanho dos dados guardados e previsão</h3>' +
      '<p class="sub" style="margin:0 0 12px">Mede quanto ocupa cada área da base de dados, quanto cresce por mês e quanto vai ocupar daqui a 1, 3 e 5 anos. Só lê os dados; nada é alterado ou apagado. ' +
      'Atenção: a medição descarrega uma vez todos os dados (conta para os downloads do mês); faça-a de preferência com boa ligação.</p>' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button type="button" id="med-btn" class="med-b p">Medir agora</button><button type="button" id="med-parar" class="med-b" hidden>Parar</button><span id="med-prog" class="vazio" style="padding:0"></span></div>' +
      '<div id="med-res" style="margin-top:14px"></div><div id="med-hist"></div>';
    $('med-btn').addEventListener('click', medir);
    $('med-parar').addEventListener('click', function () { parar = true; $('med-prog').textContent = 'A parar…'; });
    try { var u = JSON.parse(localStorage.getItem('zeloUltimaMedicao') || 'null'); if (u && u.areas) { desenhar(u, $('med-res')); $('med-prog').textContent = 'Última medição neste computador: ' + new Date(u.quando).toLocaleString('pt-PT'); } } catch (e) {}
    var st = document.createElement('style');
    st.textContent = '.med-b{height:38px;padding:0 16px;border-radius:10px;border:1.5px solid var(--br);background:var(--sf);color:var(--tx);font:700 .86rem var(--f);cursor:pointer}' +
      'main{min-width:0}#med-raiz{min-width:0;max-width:100%}#med-raiz .dias{overflow:hidden}@media(max-width:800px){#med-raiz .dias .med-sl{visibility:hidden}}' +
      '.med-b.p{background:#0B5CAD;border-color:#0B5CAD;color:#fff}.med-b:disabled{opacity:.6;cursor:wait}.med-t td,.med-t th{white-space:nowrap}.med-t td:first-child{white-space:normal;min-width:180px}';
    document.head.appendChild(st);
    setTimeout(anteriores, 1500);
  }
  window.ZeloMedicao = { medir: medir, _analisar: analisar, _ritmo: ritmo };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montarCartao); else montarCartao();
})();
