// ── ZELO — gerar documentos Word (.docx) no navegador, sem bibliotecas ──
// ZeloDocx.criar(blocos, opcoes) → Promise<Blob>
// Blocos: { t:'titulo', texto } · { t:'h1', texto } · { t:'h2', texto }
//         { t:'p', texto, tam, neg, it, cor, jc } · { t:'img', url (data:image/png|jpeg), w, h, legenda }
//         { t:'tabela', head:[...], body:[[...]], tot:[índices de linhas], num:[índices de colunas numéricas], pequena }
//         { t:'quebra' }
// opcoes: { rodape: 'texto do rodapé', paisagem: false }
// Um .docx é um ZIP: aqui é escrito sem compressão (método «store»), que o Word abre sem problemas.
(function () {
  'use strict';
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(s) { return new TextEncoder().encode(s); }
  function zip(ficheiros) {
    var partes = [], central = [], pos = 0;
    ficheiros.forEach(function (f) {
      var nome = utf8(f.nome), dados = typeof f.dados === 'string' ? utf8(f.dados) : f.dados, crc = crc32(dados);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, dados.length, true); lh.setUint32(22, dados.length, true);
      lh.setUint16(26, nome.length, true); lh.setUint16(28, 0, true);
      partes.push(new Uint8Array(lh.buffer), nome, dados);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, dados.length, true); ch.setUint32(24, dados.length, true);
      ch.setUint16(28, nome.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, pos, true);
      central.push(new Uint8Array(ch.buffer), nome);
      pos += 30 + nome.length + dados.length;
    });
    var tam = central.reduce(function (s, x) { return s + x.length; }, 0);
    var fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, ficheiros.length, true); fim.setUint16(10, ficheiros.length, true); fim.setUint32(12, tam, true); fim.setUint32(16, pos, true);
    return new Blob(partes.concat(central).concat([new Uint8Array(fim.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function x(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function run(texto, o) {
    o = o || {};
    var rp = '<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>' + (o.neg ? '<w:b/>' : '') + (o.it ? '<w:i/>' : '') + (o.cor ? '<w:color w:val="' + o.cor + '"/>' : '') + '<w:sz w:val="' + Math.round((o.tam || 10.5) * 2) + '"/></w:rPr>';
    return String(texto == null ? '' : texto).split('\n').map(function (ln, i) { return '<w:r>' + rp + (i ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + x(ln) + '</w:t></w:r>'; }).join('');
  }
  function par(texto, o) {
    o = o || {};
    return '<w:p><w:pPr>' + (o.estilo ? '<w:pStyle w:val="' + o.estilo + '"/>' : '') + (o.keep ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.antes || 0) + '" w:after="' + (o.depois == null ? 120 : o.depois) + '"/>' + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '') + '</w:pPr>' + run(texto, o) + '</w:p>';
  }
  var LARG = 9638;                                     // largura útil em twips (A4, margens de 2 cm)
  function tabela(b, larg) {
    var n = Math.max(b.head.length, 1), num = b.num || [], tot = b.tot || [], tam = b.pequena ? 7.5 : 9;
    var w0 = n <= 2 ? Math.round(larg * 0.62) : n <= 4 ? Math.round(larg * 0.46) : Math.round(larg * 0.26), wr = n > 1 ? Math.floor((larg - w0) / (n - 1)) : 0;
    var ws = b.head.map(function (_, i) { return i ? wr : (n > 1 ? w0 : larg); });
    var borda = function (k) { return '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'; };
    var cel = function (v, i, o) {
      return '<w:tc><w:tcPr><w:tcW w:w="' + ws[i] + '" w:type="dxa"/>' + (o.fundo ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fundo + '"/>' : '') + '<w:vAlign w:val="center"/></w:tcPr>' +
        par(v, { tam: tam, neg: o.neg, cor: o.cor, jc: i && num.indexOf(i) >= 0 ? 'right' : 'left', depois: 0, antes: 0 }) + '</w:tc>';
    };
    var h = '<w:tbl><w:tblPr><w:tblW w:w="' + larg + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(borda).join('') + '</w:tblBorders>' +
      '<w:tblCellMar><w:top w:w="30" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="30" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + ws.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>';
    h += '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' + b.head.map(function (v, i) { return cel(v, i, { fundo: '0B5CAD', cor: 'FFFFFF', neg: true }); }).join('') + '</w:tr>';
    b.body.forEach(function (l, r) {
      var eTot = tot.indexOf(r) >= 0;
      h += '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + b.head.map(function (_, i) { return cel(l[i], i, { fundo: eTot ? 'E8F1FB' : (r % 2 ? 'F8FAFC' : null), neg: eTot }); }).join('') + '</w:tr>';
    });
    return h + '</w:tbl>' + par('', { depois: 80 });
  }
  function bytesDeUrl(url) { var b64 = url.slice(url.indexOf(',') + 1), s = atob(b64), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function imagem(b, id, rid, larg) {
    var cx = Math.round(larg * 635), cy = Math.round(cx * (b.h / b.w));   // twips → EMU (1 twip = 635 EMU)
    return '<w:p><w:pPr><w:keepNext/><w:spacing w:before="60" w:after="60"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + id + '" name="Grafico ' + id + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="' + id + '" name="grafico' + id + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  }
  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  var ESTILOS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="21"/><w:lang w:val="pt-PT"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="18" w:space="6" w:color="0B5CAD"/></w:pBdr><w:spacing w:after="200"/></w:pPr><w:rPr><w:b/><w:color w:val="0F172A"/><w:sz w:val="36"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="120"/><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="3" w:color="0B5CAD"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="0B5CAD"/><w:sz w:val="28"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="0F172A"/><w:sz w:val="22"/></w:rPr></w:style>' +
    '</w:styles>';
  function criar(blocos, op) {
    op = op || {};
    var corpo = '', media = [], rels = [], idImg = 0, larg = op.paisagem ? 14570 : LARG;
    blocos.forEach(function (b) {
      if (!b) return;
      if (b.t === 'titulo') corpo += par(b.texto, { estilo: 'Title' });
      else if (b.t === 'h1') corpo += par(b.texto, { estilo: 'Heading1' });
      else if (b.t === 'h2') corpo += par(b.texto, { estilo: 'Heading2', keep: true });
      else if (b.t === 'p') corpo += par(b.texto, { tam: b.tam, neg: b.neg, it: b.it, cor: b.cor, jc: b.jc || 'both', keep: b.keep });
      else if (b.t === 'quebra') corpo += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      else if (b.t === 'tabela') corpo += tabela(b, larg);
      else if (b.t === 'img' && b.url) {
        idImg++; var png = /^data:image\/png/.test(b.url), nome = 'grafico' + idImg + (png ? '.png' : '.jpeg'), rid = 'rIdG' + idImg;
        media.push({ nome: 'word/media/' + nome, dados: bytesDeUrl(b.url) });
        rels.push('<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + nome + '"/>');
        if (b.legenda) corpo += par(b.legenda, { tam: 9, neg: true, cor: '334155', keep: true, depois: 40 });
        corpo += imagem(b, idImg, rid, larg);
      }
    });
    var pg = op.paisagem ? '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>' : '<w:pgSz w:w="11906" w:h="16838"/>';
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + corpo +
      '<w:sectPr><w:footerReference w:type="default" r:id="rIdRodape"/>' + pg + '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>';
    var rodape = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="CBD5E1"/></w:pBdr><w:tabs><w:tab w:val="right" w:pos="' + larg + '"/></w:tabs><w:spacing w:after="0"/></w:pPr>' +
      run(op.rodape || '', { tam: 8, cor: '64748B' }) + '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:tab/><w:t xml:space="preserve">Página </w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="64748B"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>';
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
    var relsRaiz = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
    var relsDoc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdEstilos" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdRodape" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' + rels.join('') + '</Relationships>';
    var agora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + x(op.titulo || '') + '</dc:title><dc:creator>ZELO · Hospital do Prenda</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + agora + '</dcterms:created></cp:coreProperties>';
    return zip([
      { nome: '[Content_Types].xml', dados: ct }, { nome: '_rels/.rels', dados: relsRaiz }, { nome: 'docProps/core.xml', dados: core },
      { nome: 'word/document.xml', dados: doc }, { nome: 'word/styles.xml', dados: ESTILOS }, { nome: 'word/footer1.xml', dados: rodape },
      { nome: 'word/_rels/document.xml.rels', dados: relsDoc }
    ].concat(media));
  }
  window.ZeloDocx = { criar: criar };
})();
