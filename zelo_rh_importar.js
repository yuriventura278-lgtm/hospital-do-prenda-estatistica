// ── ZELO — Relatório do Hospital: importar um relatório Word (.docx) ──
// O administrador escolhe o .docx do relatório mensal; as 17 tabelas (pela ordem do
// documento), as análises que vêm a seguir a cada tabela e a introdução preenchem o
// mês escolhido. Antes de substituir um mês que já tinha dados, guarda uma cópia da
// versão anterior (doc.anteriores) — nada se perde. Os dados ficam no servidor, com
// sessão iniciada (não vão para o código público).
// Lê o .docx sem bibliotecas: é um ZIP; o ficheiro word/document.xml descompacta-se
// com DecompressionStream('deflate-raw') do próprio navegador.
(function () {
  'use strict';
  if (window.ZeloRHImportar) return;

  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  async function lerZip(buf, nome) {
    var b = new Uint8Array(buf), fim = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) if (u32(b, i) === 0x06054b50) { fim = i; break; }
    if (fim < 0) throw new Error('O ficheiro não é um documento Word (.docx) válido.');
    var n = u16(b, fim + 10), p = u32(b, fim + 16), dec = new TextDecoder();
    for (var k = 0; k < n; k++) {
      if (u32(b, p) !== 0x02014b50) break;
      var met = u16(b, p + 10), tamC = u32(b, p + 20), lN = u16(b, p + 28), lE = u16(b, p + 30), lC = u16(b, p + 32), off = u32(b, p + 42);
      var nomeF = dec.decode(b.subarray(p + 46, p + 46 + lN));
      if (nomeF === nome) {
        var ini = off + 30 + u16(b, off + 26) + u16(b, off + 28), dados = b.subarray(ini, ini + tamC);
        if (met === 0) return dec.decode(dados);
        if (typeof DecompressionStream !== 'function') throw new Error('Este navegador não consegue abrir ficheiros .docx — atualize o navegador.');
        var s = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return await new Response(s).text();
      }
      p += 46 + lN + lE + lC;
    }
    throw new Error('Não encontrei o conteúdo do documento (word/document.xml).');
  }
  var W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  function texto(el) {
    var ps = el.getElementsByTagNameNS(W, 'p'), o = [];
    for (var i = 0; i < ps.length; i++) { var ts = ps[i].getElementsByTagNameNS(W, 't'), s = ''; for (var j = 0; j < ts.length; j++) s += ts[j].textContent; if (s.trim()) o.push(s.trim()); }
    if (!ps.length) { var t2 = el.getElementsByTagNameNS(W, 't'), s2 = ''; for (var k = 0; k < t2.length; k++) s2 += t2[k].textContent; return s2.trim(); }
    return o.join(' / ');
  }
  // Sequência do corpo: parágrafos e tabelas (as tabelas dentro de tabelas não contam à parte).
  function corpo(xml) {
    var d = new DOMParser().parseFromString(xml, 'application/xml'), body = d.getElementsByTagNameNS(W, 'body')[0], seq = [];
    if (!body) throw new Error('Documento sem conteúdo.');
    for (var n = body.firstElementChild; n; n = n.nextElementSibling) {
      if (n.localName === 'p') { var t = texto(n); if (t) seq.push({ p: t }); }
      else if (n.localName === 'tbl') {
        var rows = [];
        for (var r = n.firstElementChild; r; r = r.nextElementSibling) {
          if (r.localName !== 'tr') continue;
          var cells = [];
          for (var c = r.firstElementChild; c; c = c.nextElementSibling) {
            if (c.localName !== 'tc') continue;
            var span = 1, gs = c.getElementsByTagNameNS(W, 'gridSpan')[0]; if (gs) span = +gs.getAttributeNS(W, 'val') || +gs.getAttribute('w:val') || 1;
            var tx = texto(c); for (var s = 0; s < span; s++) cells.push(tx);
          }
          rows.push(cells);
        }
        seq.push({ t: rows });
      }
    }
    return seq;
  }
  // Para cada tabela do modelo: como as linhas do documento se transformam nas linhas da tabela.
  function linhasDaTabela(id, rows) {
    var semTot = function (L) { return L.filter(function (x) { return !/^total/i.test(String(x[0]).trim()); }); };
    switch (id) {
      case 't05': return rows.slice(2);                                   // 2.ª linha = numeração das colunas
      case 't07': return rows.slice(2);                                   // cabeçalho em duas linhas
      case 't09': return semTot(rows.slice(1).map(function (x) { return [x[1], x[2]]; }).filter(function (x) { return x[0] && !/^urinologia$/i.test(String(x[0]).trim()); })).concat([['TOTAL', '']]);
      case 't12': case 't13': case 't14': case 't15':
        return semTot(rows.slice(1).map(function (x) { return [x[1], x[2]]; }).filter(function (x) { return String(x[0] || '').trim(); })).concat([['TOTAL', '']]);
      default: return rows.slice(1);
    }
  }
  async function lerDocx(file) {
    var xml = await lerZip(await file.arrayBuffer(), 'word/document.xml');
    var seq = corpo(xml), MOD = window.ZELO_RH_MODELO, tabs = [], analises = {}, intro = [];
    seq.forEach(function (x, i) { if (x.t) tabs.push(i); });
    MOD.tabelas.forEach(function (t, k) {
      var i = tabs[k]; if (i == null) return;
      t.__imp = { rows: linhasDaTabela(t.id, seq[i].t), analise: [] };
      for (var j = i + 1; j < seq.length && !seq[j].t; j++) {
        var p = seq[j].p;
        if (/^Tabela\s*\d+/i.test(p) || /^(Patologias mais|Principais causas|Procedimentos de Enfermagem)/i.test(p)) break;
        if (/^Fonte/i.test(p)) { t.__imp.fonte = p.replace(/^Fonte:\s*/i, '').trim(); continue; }
        if (/^Gr[aá]fico/i.test(p) || /^\d+$/.test(p)) continue;
        t.__imp.analise.push(p);
      }
    });
    seq.forEach(function (x) { if (x.p && (/^O serviço de Estatística/.test(x.p) || /^A estatística é responsável/.test(x.p))) intro.push(x.p); });
    return { nTabelas: tabs.length, intro: intro.join('\n\n') };
  }
  function num(v) { var s = String(v == null ? '' : v).replace(/ /g, ' ').trim().replace(/\s/g, ''); if (!s || s === '-') return ''; if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(',', '.'); var n = parseFloat(s); return isNaN(n) || !/^-?\d*\.?\d+$/.test(s) ? String(v).trim() : n; }
  // Aplica ao mês: substitui as tabelas (guardando antes uma cópia da versão anterior).
  function aplicar(mes, info) {
    var R = window.ZeloRH, MOD = window.ZELO_RH_MODELO, d = R.docMes(mes), agora = Date.now(), n = 0;
    var antes = {}; Object.keys(d.tabelas).forEach(function (k) { if ((d.tabelas[k].ts || 0) > 0) antes[k] = JSON.parse(JSON.stringify(d.tabelas[k])); });
    if (Object.keys(antes).length) { d.anteriores = (d.anteriores || []).concat([{ em: agora, por: (function () { try { return sessionStorage.getItem('zeloNome') || ''; } catch (e) { return ''; } })(), tabelas: antes }]).slice(-5); }
    MOD.tabelas.forEach(function (t) {
      var imp = t.__imp; delete t.__imp; if (!imp || !imp.rows.length) return;
      var linhas = imp.rows.map(function (r) { var l = [String(r[0] == null ? '' : r[0]).trim()]; for (var c = 1; c < t.cols.length; c++) l.push(t.texto ? String(r[c] == null ? '' : r[c]).trim() : num(r[c])); return l; })
        .filter(function (l) { return l[0] || l.slice(1).some(function (v) { return v !== ''; }); });
      if (!linhas.length) return;
      var x = d.tabelas[t.id] || {};
      d.tabelas[t.id] = { linhas: linhas, analise: imp.analise.join('\n\n'), fonte: imp.fonte || x.fonte || t.fonte || '', ts: agora, importado: agora, removidas: x.removidas || [] };
      n++;
    });
    if (info.intro) { d.intro = info.intro; d.introTs = agora; }
    delete d.novo;
    R.docs[mes] = d; R.guardar(mes);
    return n;
  }
  function escolher() {
    var R = window.ZeloRH; if (!R || R.per.tipo !== 'mensal') { alert('Escolha primeiro o relatório Mensal e o mês a preencher.'); return; }
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    inp.onchange = async function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      var mes = R.per.mes, nomeMes = document.getElementById('rh-titulo-per').textContent;
      try {
        var info = await lerDocx(f);
        if (info.nTabelas < 1) { alert('Não encontrei tabelas neste documento.'); return; }
        if (!confirm('Importar «' + f.name + '» para ' + nomeMes + '?\n\nForam encontradas ' + info.nTabelas + ' tabelas (o relatório tem 17).\nOs valores deste mês passam a ser os do documento; se o mês já tinha dados, a versão anterior fica guardada.')) { window.ZELO_RH_MODELO.tabelas.forEach(function (t) { delete t.__imp; }); return; }
        var n = aplicar(mes, info);
        R.render();
        alert(n + ' tabela(s) importada(s) para ' + nomeMes + '. Confira os valores — os totais e os indicadores são recalculados automaticamente.');
      } catch (e) { console.warn('ZELO RH importar', e); alert('Não foi possível importar: ' + (e && e.message ? e.message : e)); }
    };
    inp.click();
  }
  window.ZeloRHImportar = { escolher: escolher, lerDocx: lerDocx, aplicar: aplicar };
  function ligar() { var b = document.getElementById('rh-importar'); if (b) b.addEventListener('click', escolher); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
})();
