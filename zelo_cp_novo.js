// ── ZELO — Controlo de Pacientes: janela «Novo Paciente» melhorada ──
// Partilhado pelas páginas de Controlo de Pacientes (proposta aprovada).
// • Proposta 2 (aprovada): janela larga com três cartões — Doente, Internamento e
//   Clínico — sem passos, e à direita o «Resumo do doente» e as camas do serviço.
//   No telemóvel fica tudo numa coluna (o resumo no fim).
// • Data de nascimento OPCIONAL: se for preenchida, a idade é calculada sozinha
//   (à data de entrada); se não, escreve-se a idade diretamente, como antes.
// • Género e Proveniência em botões (um clique). As listas originais continuam
//   na página (escondidas) e são elas que guardam o valor: as funções da
//   página e dos outros módulos funcionam como antes.
// • Campos obrigatórios em falta assinalados no próprio campo.
// • Rascunho guardado neste computador enquanto se escreve: se a página fechar
//   ou a rede falhar, ao abrir de novo a janela o que foi escrito volta.
//   É apagado quando a entrada é registada (ou em «Descartar»).
// • Botão «Registar entrada».
// Não muda nenhum campo existente nem apaga dados: só move os campos da janela
// para os blocos e acrescenta p.dataNascimento (texto AAAA-MM-DD) ao registo
// novo quando a data é preenchida.
(function () {
  'use strict';
  if (window.__zeloCpNovo) return; window.__zeloCpNovo = true;
  function $(id) { return document.getElementById(id); }
  function pacientes() { try { return (typeof data !== 'undefined' && data && Array.isArray(data.patients)) ? data.patients : []; } catch (e) { return []; } }
  function aviso(msg, tipo) { try { if (typeof showFeedback === 'function') showFeedback(msg, tipo || 'error'); } catch (e) {} }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hojeISO() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function disparar(el) { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }

  var css = document.createElement('style');
  css.textContent =
    '.cpv-passos{display:flex;gap:6px;padding:10px 22px;background:#F2F5F9;border-bottom:1px solid #E3E6EA}' +
    '.cpv-passos button{flex:1;display:flex;align-items:center;gap:8px;border:0;background:none;padding:4px 0;font:700 13px Inter,Arial,sans-serif;color:#64748B;cursor:pointer;text-align:left}' +
    '.cpv-passos em{font-style:normal;width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;border:2px solid #CBD5E1;font-size:11px;color:#64748B;flex:none}' +
    '.cpv-passos .ok em{background:#15803D;border-color:#15803D;color:#fff}.cpv-passos .at{color:#0B5CAD}.cpv-passos .at em{background:#0B5CAD;border-color:#0B5CAD;color:#fff}' +
    '.cpv-bl{border:1px solid #E3E6EA;border-radius:14px;padding:14px 16px 6px;margin:0 0 14px;background:#fff}' +
    '.cpv-bl>h3{display:flex;align-items:center;gap:8px;margin:0 0 12px;font:800 15px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#0F1B2D}' +
    '.cpv-bl>h3 em{font-style:normal;width:22px;height:22px;border-radius:50%;background:#0B5CAD;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:12px}' +
    '.cpv-g{display:grid;gap:0 12px;align-items:start}.cpv-g>.field{min-width:0}' +
    '.cpv-g2{grid-template-columns:2fr 1fr}.cpv-g4{grid-template-columns:1.1fr .8fr 1.5fr 1.2fr}.cpv-gi{grid-template-columns:1fr 1.4fr}' +
    '.cpv-bl .form-row{margin-bottom:0}' +
    '.cpv-oculto{display:none!important}' +
    '.cpv-chips{display:flex;flex-wrap:wrap;gap:6px}.cpv-chips small{width:100%;font:700 11px Inter,Arial,sans-serif;color:#64748B;margin-top:4px}' +
    '.cpv-chips button{border:1px solid #CBD5E1;background:#fff;color:#0F1B2D;border-radius:999px;padding:8px 13px;font:700 13px Inter,Arial,sans-serif;cursor:pointer}' +
    '.cpv-chips.cpv-gen button{flex:1;border-radius:10px;padding:10px 8px}' +
    '.cpv-chips button:hover{border-color:#0B5CAD;color:#0B5CAD}.cpv-chips button.on{background:#0B5CAD;border-color:#0B5CAD;color:#fff}' +
    '.cpv-dica{font-size:12px;color:#64748B;margin-top:4px;line-height:1.35}' +
    '.cpv-opc{text-transform:none;font-weight:500;color:#94A3B8;letter-spacing:0}' +
    'input.cpv-auto{background:#F2F7FD!important;color:#0B5CAD!important;font-weight:700}' +
    '.field.cpv-erro input,.field.cpv-erro select,.field.cpv-erro .cpv-chips button{border-color:#DC2626!important}.field.cpv-erro input{background:#FEF2F2}' +
    '.cpv-msg{color:#B91C1C;font:700 12px Inter,Arial,sans-serif;margin-top:4px}' +
    '.cpv-rasc{margin-right:auto;font:700 12px Inter,Arial,sans-serif;color:#15803D;display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
    '.cpv-rasc button{border:0;background:none;color:#B91C1C;font:700 12px Inter,Arial,sans-serif;text-decoration:underline;cursor:pointer;padding:0}' +
    '@media(max-width:700px){#novoModal .modal-footer{flex-wrap:wrap}.cpv-rasc{width:100%;margin:0 0 4px}.cpv-rasc:empty{display:none}.cpv-g2,.cpv-g4,.cpv-gi,.cpv-g3,.cpv-g2b{grid-template-columns:1fr}.cpv-passos{padding:8px 12px}.cpv-passos button{font-size:12px}.cpv-bl{padding:12px 12px 4px}}' +
    'html[data-zelo-theme="dark"] .cpv-passos{background:#16213A;border-color:#22304A}html[data-zelo-theme="dark"] .cpv-bl{background:#111A2B;border-color:#22304A}' +
    'html[data-zelo-theme="dark"] .cpv-bl>h3{color:#E6ECF5}html[data-zelo-theme="dark"] .cpv-chips button{background:#16213A;border-color:#2A3A55;color:#E6ECF5}' +
    'html[data-zelo-theme="dark"] .cpv-chips button.on{background:#5B9BE0;border-color:#5B9BE0;color:#0B1220}html[data-zelo-theme="dark"] input.cpv-auto{background:#16263C!important;color:#93C5FD!important}' +
    'html[data-zelo-theme="dark"] .field.cpv-erro input{background:#2A1620}html[data-zelo-theme="dark"] .cpv-passos .at{color:#93C5FD}' +
    // ── Proposta 2 ──
    '#novoModal.cpv2 .modal-card{max-width:min(1180px,calc(100% - 32px))!important;width:min(1180px,calc(100% - 32px))!important}' +
    '#novoModal.cpv2 .modal-header{background:#fff!important;color:#0F1B2D!important;border-bottom:1px solid #E3E8EF!important}#novoModal.cpv2 .modal-header .icon{background:#EAF2FB!important;color:#0B5CAD}' +
    '#novoModal.cpv2 .modal-header h2{color:#0F1B2D;font:800 20px "Plus Jakarta Sans",Inter,Arial,sans-serif!important;margin:0}' +
    '#novoModal.cpv2 .modal-close{background:#fff!important;color:#475569!important;border:1px solid #E3E8EF!important}' +
    '.cpv-g3{grid-template-columns:1fr .7fr 1.3fr}.cpv-g2b{grid-template-columns:1fr 1fr}[data-z="2c"]{margin-top:12px}' +
    '#novoModal.cpv2 .cpn-res:empty{display:none}' +
    '.cpv-sub{display:block;font:500 13px Inter,Arial,sans-serif;color:#64748B;margin-top:2px}' +
    '.cpv-serv{margin-left:auto;margin-right:12px;background:#0B5CAD;color:#fff!important;border-radius:999px;padding:7px 14px;font:700 13px Inter,Arial,sans-serif;white-space:nowrap}' +
    '#novoModal.cpv2 .modal-body{display:grid!important;grid-template-columns:minmax(0,1fr) 290px;gap:16px 22px;align-items:start;align-content:start}' +
    '#novoModal.cpv2 .modal-body>*:not(#cpv-resumo){grid-column:1}' +
    '#cpv-resumo{grid-column:2;grid-row:1/span 40;position:sticky;top:0;align-self:start;display:flex;flex-direction:column;gap:12px}' +
    '.cpv-passos{display:none!important}' +
    '#novoModal.cpv2 .cpn-procura{display:flex;align-items:center;gap:14px;border-style:dashed;border-color:#9CC1E8;background:#F2F7FD}' +
    '#novoModal.cpv2 .cpn-procura>label{margin:0;text-transform:none;letter-spacing:0;font:600 13px Inter,Arial,sans-serif;color:#0B5CAD;flex:0 1 auto}' +
    '#novoModal.cpv2 .cpn-procura>input{flex:1;min-width:0}#novoModal.cpv2 .cpn-procura>.cpn-res{flex-basis:100%}#novoModal.cpv2 .cpn-procura{flex-wrap:wrap}' +
    '#novoModal.cpv2 .cpv-bl{border-radius:16px;padding:18px 20px 8px;box-shadow:0 1px 2px rgba(15,27,45,.04)}' +
    '.cpv-bl>h3 .cpv-ok{margin-left:auto;font:700 12px Inter,Arial,sans-serif;color:#15803D;display:none}.cpv-bl.ok>h3 .cpv-ok{display:inline}' +
    '.cpv-chips.cpv-gen{background:#F1F5F9;border-radius:12px;padding:4px;gap:4px;flex-wrap:nowrap}.cpv-chips.cpv-gen button{border:0;background:transparent;color:#334155}' +
    '.cpv-chips.cpv-gen button.on{background:#0B5CAD;color:#fff;box-shadow:0 2px 6px rgba(11,92,173,.3)}' +
    '.cpv-pc{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}' +
    '.cpv-pc>.c{position:relative;border:1.5px solid #E3E8EF;border-radius:12px;padding:10px 12px;background:#fff;cursor:pointer;text-align:left;font:700 14px Inter,Arial,sans-serif;color:#0F1B2D;min-width:0}' +
    '.cpv-pc>.c small{display:block;font:500 12px Inter,Arial,sans-serif;color:#64748B;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.cpv-pc>.c:hover{border-color:#0B5CAD}.cpv-pc>.c.on{border-color:#0B5CAD;background:#EEF5FD;color:#0B5CAD}' +
    '.cpv-pc>.c select{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%;font-size:16px}' +
    '.cpv-dq{display:flex;flex-wrap:wrap;gap:8px;margin:2px 0 10px}.cpv-dq small{width:100%;font:600 12px Inter,Arial,sans-serif;color:#64748B}' +
    '.cpv-dq button{border:1px solid #CBD5E1;background:#fff;border-radius:999px;padding:6px 12px;font:600 13px Inter,Arial,sans-serif;color:#0F1B2D;cursor:pointer}.cpv-dq button:hover{border-color:#0B5CAD;color:#0B5CAD}' +
    '.cpv-rs{background:#F8FAFC;border:1px solid #E3E8EF;border-radius:16px;padding:16px}' +
    '.cpv-rs h4{margin:0 0 12px;font:800 11px Inter,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#64748B}' +
    '.cpv-pess{text-align:center;background:#fff;border:1px solid #E3E8EF;border-radius:14px;padding:14px 10px}' +
    '.cpv-av{width:56px;height:56px;border-radius:50%;margin:0 auto 8px;background:#0B5CAD;color:#fff;display:flex;align-items:center;justify-content:center;font:800 20px Inter,Arial,sans-serif}' +
    '.cpv-pess b{display:block;font:800 15px Inter,Arial,sans-serif;color:#0F1B2D;word-break:break-word}.cpv-pess span{font:500 12.5px Inter,Arial,sans-serif;color:#64748B}' +
    '.cpv-ln{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #EEF2F6;font:500 13px Inter,Arial,sans-serif;color:#64748B}.cpv-ln:last-child{border-bottom:0}' +
    '.cpv-ln b{color:#0F1B2D;font-weight:700;text-align:right;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:62%}.cpv-ln b.falta{color:#DC2626}' +
    '.cpv-lst{background:#fff;border:1px solid #E3E8EF;border-radius:14px;padding:4px 14px}' +
    '.cpv-cm{display:flex;gap:8px}.cpv-cm div{flex:1;background:#fff;border:1px solid #E3E8EF;border-radius:10px;padding:8px;text-align:center}' +
    '.cpv-cm b{display:block;font:800 20px Inter,Arial,sans-serif;color:#0F1B2D}.cpv-cm span{font:500 12px Inter,Arial,sans-serif;color:#64748B}' +
    '.cpv-cheio{margin-top:8px;font:700 12px Inter,Arial,sans-serif;color:#B91C1C}' +
    '#novoModal.cpv2 #cpf-novo{background:none;border:0;padding:0;margin:0}#novoModal.cpv2 #cpf-novo>label,#novoModal.cpv2 #cpf-lot{display:none}' +
    '@media(max-width:1000px){#novoModal.cpv2 .modal-body{grid-template-columns:minmax(0,1fr)!important}#cpv-resumo{grid-column:1;grid-row:auto;position:static}.cpv-serv{display:none}}' +
    '@media(max-width:700px){#novoModal.cpv2 .cpv-g{grid-template-columns:minmax(0,1fr)!important}#novoModal.cpv2 .modal-header h2{font-size:18px!important}#novoModal.cpv2 .cpn-procura{display:block}#novoModal.cpv2 .cpn-procura>label{margin-bottom:6px}.cpv-pc{grid-template-columns:1fr 1fr}}' +
    'html[data-zelo-theme="dark"] #novoModal.cpv2 .modal-header{background:#111A2B!important;color:#E6ECF5!important;border-color:#22304A!important}html[data-zelo-theme="dark"] #novoModal.cpv2 .modal-header h2{color:#E6ECF5}html[data-zelo-theme="dark"] #novoModal.cpv2 .modal-header .icon{background:#16263C!important;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] #novoModal.cpv2 .modal-close{background:#16213A!important;color:#CBD5E1!important;border-color:#2A3A55!important}' +
    'html[data-zelo-theme="dark"] #novoModal.cpv2 .cpn-procura{background:#13223A;border-color:#2A4A72}html[data-zelo-theme="dark"] #novoModal.cpv2 .cpn-procura>label{color:#93C5FD}' +
    'html[data-zelo-theme="dark"] .cpv-chips.cpv-gen{background:#16213A}html[data-zelo-theme="dark"] .cpv-chips.cpv-gen button{background:transparent;color:#CBD5E1}html[data-zelo-theme="dark"] .cpv-chips.cpv-gen button.on{background:#5B9BE0;color:#0B1220}' +
    'html[data-zelo-theme="dark"] .cpv-pc>.c,html[data-zelo-theme="dark"] .cpv-dq button{background:#16213A;border-color:#2A3A55;color:#E6ECF5}html[data-zelo-theme="dark"] .cpv-pc>.c.on{background:#13284A;border-color:#5B9BE0;color:#93C5FD}' +
    'html[data-zelo-theme="dark"] .cpv-rs{background:#0E1626;border-color:#22304A}html[data-zelo-theme="dark"] .cpv-pess,html[data-zelo-theme="dark"] .cpv-lst,html[data-zelo-theme="dark"] .cpv-cm div{background:#111A2B;border-color:#22304A}' +
    'html[data-zelo-theme="dark"] .cpv-pess b,html[data-zelo-theme="dark"] .cpv-ln b,html[data-zelo-theme="dark"] .cpv-cm b{color:#E6ECF5}html[data-zelo-theme="dark"] .cpv-ln{border-color:#1C2A42}html[data-zelo-theme="dark"] .cpv-ln b.falta{color:#F87171}' +
    // ── Proposta A (aprovada): ficha única em faixas, sem títulos dos blocos, resumo no rodapé ──
    '#novoModal.cpv3 .modal-body{grid-template-columns:minmax(0,1fr)!important;gap:4px!important}' +
    '#novoModal.cpv3 #cpv-resumo{display:none!important}' +
    '#novoModal.cpv3 .cpv-bl{border:0!important;border-bottom:1px dashed #E2E8F0!important;border-radius:0!important;box-shadow:none!important;padding:16px 0 10px!important;margin:0!important;background:transparent!important}' +
    '#novoModal.cpv3 .cpv-bl[data-b="3"]{border-bottom:0!important}' +
    '#novoModal.cpv3 .cpv-bl>h3{display:none!important}' +
    '#novoModal.cpv3 [data-z="1a"]{grid-template-columns:2.2fr 1.1fr .7fr 1.3fr}#novoModal.cpv3 [data-z="1b"]:empty{display:none}' +
    '#novoModal.cpv3 [data-z="2a"]{grid-template-columns:1.3fr .9fr}' +
    '#novoModal.cpv3 .cpv-chips.cpv-gen{height:46px;align-items:stretch}#novoModal.cpv3 .cpv-chips.cpv-gen button{border-radius:9px}' +
    '#novoModal.cpv3 .cpv-chips.cpv-gen button.on{background:#fff;color:#0B5CAD;box-shadow:0 1px 3px rgba(15,23,42,.18)}' +
    '#novoModal.cpv3 .cpv-pc{display:flex;flex-wrap:wrap;gap:8px}' +
    '#novoModal.cpv3 .cpv-pc>.c{display:inline-flex;align-items:center;gap:8px;border-radius:999px;padding:9px 16px;font-size:13.5px;flex:0 1 auto;white-space:nowrap;max-width:100%}' +
    '#novoModal.cpv3 .cpv-pc>.c small{display:inline;margin:0;font-size:12px}#novoModal.cpv3 .cpv-pc>.c>small:empty{display:none}' +
    '#novoModal.cpv3 .cpv-pc>.c svg{flex:none}' +
    '#novoModal.cpv3 .cpv-dq{align-items:center;gap:6px;margin:8px 0 12px}#novoModal.cpv3 .cpv-dq small{width:auto;margin-right:2px}' +
    '#novoModal.cpv3 .cpv-dq button{background:#F1F5F9;border-color:transparent;padding:5px 12px;font-size:12.5px;color:#334155}' +
    '#novoModal.cpv3 .cpv-dq button.on{background:#0B5CAD;color:#fff}' +
    '.cpv-dwrap{position:relative}.cpv-agora{position:absolute;right:42px;top:50%;transform:translateY(-50%);border:1px solid #CBD5E1;background:#fff;color:#334155;border-radius:999px;padding:4px 11px;font:600 12px Inter,Arial,sans-serif;cursor:pointer}' +
    '.cpv-agora:hover{border-color:#0B5CAD;color:#0B5CAD}' +
    '#novoModal.cpv3 .modal-footer{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#F8FAFC}' +
    '.cpv-fs{display:flex;align-items:center;gap:12px;margin-right:auto;min-width:0;flex:1 1 300px}' +
    '.cpv-fav{width:42px;height:42px;border-radius:50%;background:#0B5CAD;color:#fff;display:flex;align-items:center;justify-content:center;font:800 15px "Plus Jakarta Sans",Inter,Arial,sans-serif;flex:none}' +
    '.cpv-fs b{display:block;font:800 14.5px "Plus Jakarta Sans",Inter,Arial,sans-serif;color:#0F1B2D;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.cpv-fd{font:500 12.5px Inter,Arial,sans-serif;color:#475569;margin-top:2px;display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center}' +
    '.cpv-falta{background:#FEF3C7;color:#92400E;border-radius:999px;padding:2px 9px;font-weight:700;font-size:11.5px}.cpv-pronto{background:#DCFCE7;color:#166534;border-radius:999px;padding:2px 9px;font-weight:700;font-size:11.5px}' +
    '#novoModal.cpv3 .cpv-rasc{margin:2px 0 0;font-size:11.5px}#novoModal.cpv3 .cpv-rasc:empty{display:none}' +
    '.cpv-fc{display:flex;align-items:center;gap:8px;font:500 12.5px Inter,Arial,sans-serif;color:#475569;white-space:nowrap}' +
    '.cpv-fc i{display:block;width:90px;height:7px;border-radius:9px;background:#E2E8F0;overflow:hidden}.cpv-fc i b{display:block;height:100%;background:#16A34A}.cpv-fc.cheio i b{background:#DC2626}' +
    '@media(max-width:900px){#novoModal.cpv3 [data-z="1a"]{grid-template-columns:1fr 1fr}}' +
    '@media(max-width:700px){#novoModal.cpv3 [data-z="1a"],#novoModal.cpv3 [data-z="2a"]{grid-template-columns:minmax(0,1fr)!important}.cpv-fs{flex-basis:100%}.cpv-fc{width:100%}}' +
    'html[data-zelo-theme="dark"] #novoModal.cpv3 .cpv-bl{border-color:#22304A!important}html[data-zelo-theme="dark"] #novoModal.cpv3 .modal-footer{background:#0E1626}' +
    'html[data-zelo-theme="dark"] #novoModal.cpv3 .cpv-chips.cpv-gen button.on{background:#5B9BE0;color:#0B1220}' +
    'html[data-zelo-theme="dark"] #novoModal.cpv3 .cpv-dq button{background:#16213A;color:#E6ECF5}html[data-zelo-theme="dark"] #novoModal.cpv3 .cpv-dq button.on{background:#5B9BE0;color:#0B1220}' +
    'html[data-zelo-theme="dark"] .cpv-agora{background:#16213A;border-color:#2A3A55;color:#E6ECF5}html[data-zelo-theme="dark"] .cpv-fs b{color:#E6ECF5}html[data-zelo-theme="dark"] .cpv-fd,html[data-zelo-theme="dark"] .cpv-fc{color:#CBD5E1}' +
    'html[data-zelo-theme="dark"] #novoModal .cp-dx-bloco{background:#0E1626;border-color:#2A3A55}html[data-zelo-theme="dark"] .cpv-fc i{background:#22304A}html[data-zelo-theme="dark"] .cpv-falta{background:#3A2A10;color:#FCD34D}html[data-zelo-theme="dark"] .cpv-pronto{background:#12341F;color:#86EFAC}';
  (document.head || document.documentElement).appendChild(css);

  var OBRIG = [
    ['fNome', 'Falta o nome.', 1]].concat(window.CP_NUP_OPCIONAL ? [] : [['fNUP', 'Falta o NUP.', 1]], [['fIdade', 'Falta a idade.', 1], ['fGenero', 'Escolha o género.', 1],
    ['fDataEntrada', 'Falta a data e hora de entrada.', 2], ['fDiagnostico', 'Falta o diagnóstico de entrada.', 3]]);
  var CAMPOS = ['fNome', 'fNUP', 'fDataNasc', 'fIdade', 'fGenero', 'fCama', 'fDataEntrada', 'fProveniencia', 'fDiagnostico', 'fCid'];
  function campo(id) { var e = $(id); return e && e.closest('.field'); }

  // ── Botões (género / proveniência) ligados à lista original ──
  function chips(sel, classe) {
    var box = document.createElement('div'); box.className = 'cpv-chips ' + (classe || '');
    function desenhar() {
      var h = '';
      [].slice.call(sel.children).forEach(function (c) {
        if (c.tagName === 'OPTGROUP') {
          h += '<small>' + c.label + '</small>';
          [].slice.call(c.children).forEach(function (o) { if (o.tagName === 'OPTION' && o.value) h += '<button type="button" data-v="' + o.value.replace(/"/g, '&quot;') + '">' + o.textContent + '</button>'; });
        } else if (c.tagName === 'OPTION' && c.value) h += '<button type="button" data-v="' + c.value.replace(/"/g, '&quot;') + '">' + c.textContent + '</button>';
      });
      box.innerHTML = h; sincronizar();
    }
    function sincronizar() { [].forEach.call(box.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.v === sel.value); }); }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b) return;
      // Género é obrigatório (fica sempre um); a proveniência pode ficar vazia (clicar de novo tira).
      sel.value = (b.dataset.v === sel.value && !sel.required) ? '' : b.dataset.v;
      disparar(sel); sincronizar();
    });
    sel.addEventListener('change', sincronizar);
    sel.classList.add('cpv-oculto'); sel.parentNode.insertBefore(box, sel.nextSibling);
    desenhar();
    return { sincronizar: sincronizar };
  }

  // ── Proveniência em cartões (proposta 2) ──
  // Cada opção simples da lista é um cartão; cada grupo («Transferência entre
  // serviços») é um cartão com a escolha do serviço; o Bloco Operatório (dentro
  // do grupo) tem cartão próprio. Os valores são os da lista original.
  var ICO = {
    'Banco de Urgência': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V8l9-5 9 5v13M9 21v-6h6v6M12 7v5M9.5 9.5h5"/></svg>',
    'T': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    'Bloco Operatório': '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="12" rx="2"/><path d="M8 7V5h8v2M12 10v6M9 13h6"/></svg>'
  };
  var SUB = { 'Banco de Urgência': 'Entrada pela urgência', 'Bloco Operatório': 'Pós-cirurgia', 'Consulta Externa': 'Vem da consulta', 'Transferência de outro hospital': 'Vem de outro hospital', 'Casa': 'Vem de casa' };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function provCartoes(sel) {
    var box = document.createElement('div'); box.className = 'cpv-chips cpv-prov cpv-pc';
    var grupos = [];
    function desenhar() {
      var h = ''; grupos = [];
      [].slice.call(sel.children).forEach(function (c) {
        if (c.tagName === 'OPTION' && c.value) h += '<button type="button" class="c" data-v="' + esc(c.value) + '">' + (ICO[c.textContent.trim()] || '') + esc(c.textContent) + '<small>' + esc(SUB[c.textContent.trim()] || ' ') + '</small></button>';
        else if (c.tagName === 'OPTGROUP') {
          var ops = [].slice.call(c.children).filter(function (o) { return o.tagName === 'OPTION' && o.value; });
          var bloco = ops.filter(function (o) { return /bloco/i.test(o.textContent); });
          var resto = ops.filter(function (o) { return bloco.indexOf(o) < 0; });
          var gi = grupos.length; grupos.push(resto.map(function (o) { return o.value; }));
          if (resto.length) h += '<div class="c" data-g="' + gi + '">' + ICO.T + 'Transferência<small data-gs>Escolhe o serviço ▾</small><select data-gsel="' + gi + '" aria-label="' + esc(c.label) + '"><option value="">Escolhe o serviço…</option>' +
            resto.map(function (o) { return '<option value="' + esc(o.value) + '">' + esc(o.textContent) + '</option>'; }).join('') + '</select></div>';
          bloco.forEach(function (o) { h += '<button type="button" class="c" data-v="' + esc(o.value) + '">' + (ICO[o.textContent.trim()] || '') + esc(o.textContent) + '<small>' + esc(SUB[o.textContent.trim()] || 'Transferência') + '</small></button>'; });
        }
      });
      box.innerHTML = h; sincronizar();
    }
    function sincronizar() {
      var v = sel.value;
      [].forEach.call(box.querySelectorAll('button[data-v]'), function (b) { b.classList.toggle('on', b.dataset.v === v); });
      [].forEach.call(box.querySelectorAll('[data-g]'), function (c) {
        var l = grupos[+c.dataset.g] || [], dentro = l.indexOf(v) >= 0, s = c.querySelector('select'), sm = c.querySelector('[data-gs]');
        c.classList.toggle('on', dentro);
        if (s && s.value !== (dentro ? v : '')) s.value = dentro ? v : '';
        if (sm) sm.textContent = dentro ? (s.options[s.selectedIndex] || {}).text + ' ▾' : 'Escolhe o serviço ▾';
      });
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b) return;
      sel.value = b.dataset.v === sel.value ? '' : b.dataset.v; // clicar de novo tira (a proveniência pode ficar vazia)
      disparar(sel); sincronizar();
    });
    box.addEventListener('change', function (e) {
      var s = e.target.closest('select[data-gsel]'); if (!s) return;
      sel.value = s.value; disparar(sel); sincronizar();
    });
    sel.addEventListener('change', sincronizar);
    sel.classList.add('cpv-oculto'); sel.parentNode.insertBefore(box, sel.nextSibling);
    desenhar();
    return { sincronizar: sincronizar };
  }

  // ── Data de nascimento → idade ──
  function anos(dn, ref) {
    var a = dn.split('-').map(Number), r = ref.split('-').map(Number);
    var n = r[0] - a[0]; if (r[1] < a[1] || (r[1] === a[1] && r[2] < a[2])) n--; return n;
  }
  function calcIdade() {
    var dn = $('fDataNasc'), id = $('fIdade'), dica = $('cpv-idade-dica'); if (!dn || !id) return;
    var v = dn.value, ref = String(($('fDataEntrada') || {}).value || '').slice(0, 10) || hojeISO();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      if (id.readOnly && id.classList.contains('cpv-auto')) { id.readOnly = false; id.classList.remove('cpv-auto'); }
      if (dica) dica.textContent = 'Ou preencha a data de nascimento.';
      return;
    }
    var n = anos(v, ref);
    if (n < 0 || n > 130) { if (dica) dica.textContent = 'A data de nascimento não está certa (depois da entrada ou demasiado antiga).'; return; }
    if (String(id.value) !== String(n)) { id.value = n; disparar(id); }
    id.readOnly = true; id.classList.add('cpv-auto');
    if (dica) dica.textContent = 'Calculada pela data';
  }

  // ── Montagem (uma vez) e arrumação dos campos (a cada abertura) ──
  var g = null, p = null, bl = {}, montado = false;
  function montar() {
    var m = $('novoModal'), corpo = m && m.querySelector('.modal-body');
    if (!corpo || !$('fNome') || !$('fIdade') || !$('fGenero') || !$('fDiagnostico')) return false;
    if (montado) return true; montado = true;
    m.classList.add('cpv2'); m.classList.add('cpv3');
    // Cabeçalho: «Registar entrada», data de hoje e o serviço
    try {
      var h2 = m.querySelector('.modal-header h2');
      if (h2 && !$('cpv-sub')) {
        [].forEach.call(h2.childNodes, function (n) { if (n.nodeType === 3 && /Novo Paciente/i.test(n.textContent)) n.textContent = n.textContent.replace(/Novo Paciente/i, 'Registar entrada'); });
        var sub = document.createElement('small'); sub.className = 'cpv-sub'; sub.id = 'cpv-sub'; h2.appendChild(sub);
        var serv = String(document.title || '').split(/\s+[—–-]\s+/).pop();
        var hd = m.querySelector('.modal-header'), x = hd && hd.querySelector('.modal-close');
        if (hd && serv && !/controlo/i.test(serv)) { var sv = document.createElement('span'); sv.className = 'cpv-serv'; sv.id = 'cpv-serv'; sv.textContent = serv; hd.insertBefore(sv, x); }
      }
    } catch (e) {}
    // Cartões (sem passos)
    var wrap = document.createElement('div'); wrap.id = 'cpv-wrap';
    var ok = '<span class="cpv-ok">✓ completo</span>';
    wrap.innerHTML =
      '<section class="cpv-bl" data-b="1"><h3>Doente' + ok + '</h3><div class="cpv-g cpv-g2" data-z="1a"></div><div class="cpv-g cpv-g3" data-z="1b"></div></section>' +
      '<section class="cpv-bl" data-b="2"><h3>Internamento' + ok + '</h3><div class="cpv-g cpv-g2b" data-z="2a"></div><div data-z="2c"></div><div data-z="2b"></div></section>' +
      '<section class="cpv-bl" data-b="3"><h3>Clínico' + ok + '</h3><div data-z="3a"></div></section>';
    [1, 2, 3].forEach(function (i) { bl[i] = wrap.querySelector('[data-b="' + i + '"]'); });
    var ref = $('cpn-procura') || corpo.querySelector('.cpu-modal-tag');
    corpo.insertBefore(wrap, ref ? ref.nextSibling : corpo.firstChild);
    // Resumo do doente (à direita; no telemóvel, no fim)
    var rs = document.createElement('aside'); rs.id = 'cpv-resumo';
    rs.innerHTML = '<div class="cpv-rs"><h4>Resumo do doente</h4><div class="cpv-pess"><div class="cpv-av" id="cpv-av">+</div><b id="cpv-rn">Novo doente</b><span id="cpv-rd">—</span></div>' +
      '<div class="cpv-lst" style="margin-top:12px" id="cpv-rl"></div></div>' +
      '<div class="cpv-rs" id="cpv-rcamas" style="display:none"><h4>Camas do serviço</h4><div class="cpv-cm"><div><b id="cpv-rc1">—</b><span>Camas</span></div><div><b id="cpv-rc2">—</b><span>Internados</span></div></div><div class="cpv-cheio" id="cpv-rc3"></div></div>';
    corpo.appendChild(rs);
    // Só o campo Idade (a data de nascimento saiu do formulário a pedido do utilizador;
    // os registos antigos que a têm continuam guardados tal como estão).
    var fi = campo('fIdade');
    var lbl = fi.querySelector('label'); if (lbl && !/anos/i.test(lbl.textContent)) lbl.firstChild.textContent = 'Idade (anos) ';
    // Botões
    try { var sg = $('fGenero'); sg.required = true; g = chips(sg, 'cpv-gen'); } catch (e) { $('fGenero').classList.remove('cpv-oculto'); }
    try { var sp = $('fProveniencia'); if (sp) p = provCartoes(sp); } catch (e) { $('fProveniencia').classList.remove('cpv-oculto'); }
    // Erros no próprio campo: desaparecem ao corrigir
    corpo.addEventListener('input', limparErro, true); corpo.addEventListener('change', limparErro, true);
    // Rascunho + passos
    corpo.addEventListener('input', function () { agendarRascunho(); passosEstado(); resumo(); });
    corpo.addEventListener('change', function () { agendarRascunho(); passosEstado(); resumo(); });
    corpo.addEventListener('click', function () { setTimeout(resumo, 0); });
    // Rodapé
    var pe = m.querySelector('.modal-footer');
    if (pe) {
      // Proposta A: à esquerda o resumo do doente (e o rascunho), depois as camas ocupadas.
      var fs = document.createElement('div'); fs.className = 'cpv-fs'; fs.id = 'cpv-fs';
      fs.innerHTML = '<div class="cpv-fav" id="cpv-fav">+</div><div style="min-width:0"><b id="cpv-fn">Novo doente</b><div class="cpv-fd" id="cpv-fd"></div><div class="cpv-rasc" id="cpv-rasc"></div></div>';
      pe.insertBefore(fs, pe.firstChild);
      var fc = document.createElement('div'); fc.className = 'cpv-fc'; fc.id = 'cpv-fc'; fc.style.display = 'none';
      fs.parentNode.insertBefore(fc, fs.nextSibling);
      var bt = pe.querySelector('.btn-primary');
      if (bt) [].forEach.call(bt.childNodes, function (n) { if (n.nodeType === 3 && /Criar/.test(n.textContent)) n.textContent = ' Registar entrada '; });
    }
    // «Agora» na data de entrada
    try {
      var de = $('fDataEntrada');
      if (de && !$('cpv-agora')) {
        var dw = document.createElement('div'); dw.className = 'cpv-dwrap'; de.parentNode.insertBefore(dw, de); dw.appendChild(de);
        var ag = document.createElement('button'); ag.type = 'button'; ag.className = 'cpv-agora'; ag.id = 'cpv-agora'; ag.textContent = 'Agora'; ag.title = 'Data e hora de agora';
        ag.addEventListener('click', function () { var d = new Date(); de.value = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); disparar(de); });
        dw.appendChild(ag);
      }
    } catch (e) {}
    // Teclado: Enter passa ao campo seguinte; Ctrl+Enter regista.
    m.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); var b = m.querySelector('.modal-footer .btn-primary'); if (b) b.click(); return; }
      if (e.defaultPrevented || e.shiftKey || e.altKey) return;
      var ordem = ['fNome', 'fNUP', 'fIdade', 'fDataEntrada', 'fCama', 'fDiagnostico'], i = ordem.indexOf(e.target && e.target.id);
      if (i < 0 || i === ordem.length - 1) return;
      for (var k = i + 1; k < ordem.length; k++) { var nx = $(ordem[k]); if (nx && nx.offsetParent && !nx.disabled) { e.preventDefault(); try { nx.focus(); } catch (x) {} return; } }
    });
    calcIdade();
    return true;
  }
  function mover(el, zona) { if (el && zona && el.parentNode !== zona) zona.appendChild(el); }
  function arrumar() {
    if (!montar()) return;
    var corpo = $('novoModal').querySelector('.modal-body'), wrap = $('cpv-wrap');
    var z = function (k) { return wrap.querySelector('[data-z="' + k + '"]'); };
    mover(campo('fNome'), z('1a')); mover(campo('fNUP'), z('1a'));
    if ($('fDataNasc')) mover($('fDataNasc').closest('.field'), z('1b')); mover(campo('fIdade'), z('1a')); mover(campo('fGenero'), z('1a'));
    mover(campo('fDataEntrada'), z('2a')); mover(campo('fCama'), z('2a')); mover(campo('fProveniencia'), z('2c')); mover($('cpf-novo'), z('2b'));
    // Clínico: a linha do diagnóstico (com o CID) e TUDO o que vem a seguir na janela
    // (mais diagnósticos, alergias e o que outros módulos acrescentarem) — nada fica escondido.
    var dl = campo('fDiagnostico'), linha = dl && dl.parentNode;
    if (linha && linha.parentNode === corpo) mover(linha, z('3a'));
    else if (dl && !z('3a').contains(dl)) mover(dl, z('3a'));
    var resto = [].slice.call(corpo.children).filter(function (c) {
      return c !== wrap && c.id !== 'cpn-procura' && c.id !== 'cpv-resumo' && !c.classList.contains('cpu-modal-tag') && !(c.classList.contains('form-row') && !c.children.length);
    });
    resto.forEach(function (c) { if (c.compareDocumentPosition(wrap) & Node.DOCUMENT_POSITION_PRECEDING) mover(c, z('3a')); });
    // Linhas originais que ficaram vazias (os campos passaram para os blocos)
    [].forEach.call(corpo.querySelectorAll(':scope > .form-row'), function (r) { if (!r.children.length) r.classList.add('cpv-oculto'); else r.classList.remove('cpv-oculto'); });
    if (g) g.sincronizar(); if (p) p.sincronizar();
    diagRapidos(dl);
    var rs = $('cpv-resumo'); if (rs && corpo.lastElementChild !== rs) corpo.appendChild(rs);
    var sub = $('cpv-sub'); if (sub) { try { sub.textContent = 'Novo doente no serviço · ' + new Date().toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) {} }
    calcIdade(); passosEstado(); resumo();
  }

  // ── Diagnósticos frequentes deste serviço (um clique preenche) ──
  function diagRapidos(dl) {
    var d = $('fDiagnostico'); if (!d || !dl) return;
    var box = $('cpv-dq');
    if (!box) { box = document.createElement('div'); box.className = 'cpv-dq'; box.id = 'cpv-dq'; var lin = dl.parentNode && dl.parentNode.classList.contains('form-row') ? dl.parentNode : dl; lin.parentNode.insertBefore(box, lin.nextSibling);
      box.addEventListener('click', function (e) { var b = e.target.closest('button[data-d]'); if (!b) return; d.value = b.dataset.d; disparar(d); try { d.focus(); } catch (x) {} }); }
    var c = {}, nome = {};
    pacientes().forEach(function (q) { var t = String(q.diagnostico || '').trim(); if (!t || t.length > 60) return; var k = t.toLowerCase(); c[k] = (c[k] || 0) + 1; if (!nome[k]) nome[k] = t; });
    var top = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).slice(0, 5);
    box.innerHTML = top.length ? '<small>Frequentes aqui:</small>' + top.map(function (k) { return '<button type="button" data-d="' + esc(nome[k]) + '">' + esc(nome[k]) + '</button>'; }).join('') : '';
    box.style.display = top.length ? '' : 'none';
  }

  // ── Resumo do doente ──
  function v(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function fmtEntrada(t) { var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(t || ''); return m ? m[3] + '/' + m[2] + (m[4] ? ' · ' + m[4] + ':' + m[5] : '') : '—'; }
  function resumo() {
    if (!$('cpv-rl')) return;
    var nome = v('fNome'), ini = nome.split(/\s+/).filter(Boolean), idade = v('fIdade'), gen = v('fGenero'), nup = v('fNUP');
    $('cpv-av').textContent = ini.length ? (ini[0][0] + (ini.length > 1 ? ini[ini.length - 1][0] : '')).toUpperCase() : '+';
    $('cpv-rn').textContent = nome || 'Novo doente';
    $('cpv-rd').textContent = [gen, idade !== '' ? idade + ' anos' : '', nup ? 'NUP ' + nup : ''].filter(Boolean).join(' · ') || '—';
    var prov = v('fProveniencia').replace(/^Transferência - /, 'Transf. · ');
    var al = document.querySelector('#cpa-novo .cpa-est button.on'), alt = al ? al.textContent.trim().replace(/^Sem alergias conhecidas$/, 'Sem alergias') : '—';
    var dg = v('fDiagnostico');
    try {
      [].forEach.call(document.querySelectorAll('#cpv-dq button[data-d]'), function (b) { b.classList.toggle('on', !!dg && b.dataset.d.toLowerCase() === dg.toLowerCase()); });
      if ($('cpv-fn')) {
        $('cpv-fav').textContent = $('cpv-av').textContent; $('cpv-fn').textContent = nome || 'Novo doente';
        var faltam = OBRIG.filter(function (o) { return !cheio(o[0]); }).map(function (o) { return { fNome: 'o nome', fNUP: 'o NUP', fIdade: 'a idade', fGenero: 'o género', fDataEntrada: 'a entrada', fDiagnostico: 'o diagnóstico' }[o[0]]; });
        var det = [gen, idade !== '' ? idade + ' anos' : '', nup ? 'NUP ' + nup : '', v('fProveniencia').replace(/^Transferência - /, 'Transf. · ')].filter(Boolean).map(esc).join(' · ');
        $('cpv-fd').innerHTML = (det ? '<span>' + det + '</span>' : '') + (faltam.length ? '<span class="cpv-falta">falta ' + esc(faltam.length > 2 ? faltam.slice(0, 2).join(', ') + '…' : faltam.join(' e ')) + '</span>' : '<span class="cpv-pronto">pronto a registar</span>');
      }
    } catch (e) {}
    $('cpv-rl').innerHTML =
      '<div class="cpv-ln">Entrada<b>' + esc(fmtEntrada(v('fDataEntrada'))) + '</b></div>' +
      '<div class="cpv-ln">Proveniência<b>' + esc(prov || '—') + '</b></div>' +
      '<div class="cpv-ln">Cama<b>' + esc(v('fCama') || '—') + '</b></div>' +
      '<div class="cpv-ln">Diagnóstico<b' + (dg ? ' title="' + esc(dg) + '">' + esc(dg) : ' class="falta">Falta') + '</b></div>' +
      '<div class="cpv-ln">Alergias<b>' + esc(alt) + '</b></div>';
    // Camas do serviço: os números do módulo das camas (só camas e internados)
    var lt = ($('cpf-lot') || {}).textContent || '', mm = /(\d+)\s*camas\s*·\s*(\d+)\s*internados/.exec(lt), bx = $('cpv-rcamas');
    var fc = $('cpv-fc');
    if (fc) {
      fc.style.display = mm ? '' : 'none';
      if (mm) { var pc = Math.min(100, Math.round(100 * (+mm[2]) / Math.max(1, +mm[1]))); fc.classList.toggle('cheio', +mm[2] >= +mm[1]); fc.innerHTML = 'Camas <i><b style="width:' + pc + '%"></b></i> ' + mm[2] + ' de ' + mm[1] + ' ocupadas'; }
    }
    if (bx) {
      bx.style.display = mm ? '' : 'none';
      if (mm) { $('cpv-rc1').textContent = mm[1]; $('cpv-rc2').textContent = mm[2]; $('cpv-rc3').textContent = +mm[2] >= +mm[1] ? 'Lotação completa — o sistema pergunta onde fica o doente.' : ''; }
    }
  }

  // ── Passos ──
  function cheio(id) { var e = $(id); return !!(e && String(e.value || '').trim()); }
  function passosEstado() {
    var okc = { 1: true, 2: true, 3: true };
    OBRIG.forEach(function (o) { if (!cheio(o[0])) okc[o[2]] = false; });
    [1, 2, 3].forEach(function (i) { if (bl[i]) bl[i].classList.toggle('ok', okc[i]); });
    var b = document.querySelectorAll('#cpv-passos button'); if (!b.length) return;
    var ok = { 1: true, 2: true, 3: true };
    OBRIG.forEach(function (o) { if (!cheio(o[0])) ok[o[2]] = false; });
    var atual = ok[1] ? (ok[2] ? (ok[3] ? 0 : 3) : 2) : 1;
    [].forEach.call(b, function (x) { var i = +x.dataset.b; x.classList.toggle('ok', ok[i] && i !== atual); x.classList.toggle('at', i === atual); x.querySelector('em').textContent = ok[i] && i !== atual ? '✓' : i; });
  }

  // ── Erros no campo ──
  function limparErro(e) {
    var f = e.target && e.target.closest && e.target.closest('.field'); if (!f || !f.classList.contains('cpv-erro')) return;
    f.classList.remove('cpv-erro'); var m = f.querySelector('.cpv-msg'); if (m) m.remove();
  }
  function marcar(id, msg) {
    var f = campo(id); if (!f) return;
    f.classList.add('cpv-erro'); var m = f.querySelector('.cpv-msg');
    if (!m) { m = document.createElement('div'); m.className = 'cpv-msg'; f.appendChild(m); }
    m.textContent = msg;
  }
  function validar() {
    [].forEach.call(document.querySelectorAll('#novoModal .cpv-msg'), function (m) { m.remove(); });
    [].forEach.call(document.querySelectorAll('#novoModal .cpv-erro'), function (f) { f.classList.remove('cpv-erro'); });
    var falta = [];
    OBRIG.forEach(function (o) { if (!cheio(o[0])) { marcar(o[0], o[1]); falta.push(o[0]); } });
    var id = $('fIdade'), n = id && String(id.value).trim() !== '' ? Number(id.value) : null;
    if (n != null && (isNaN(n) || n < 0 || n > 130)) { marcar('fIdade', 'A idade tem de ser um número de 0 a 130.'); falta.push('fIdade'); }
    var dn = $('fDataNasc'), ent = String(($('fDataEntrada') || {}).value || '').slice(0, 10);
    if (dn && dn.value && ((ent && dn.value > ent) || dn.value > hojeISO())) { marcar('fDataNasc', 'A data de nascimento não pode ser depois da entrada.'); falta.push('fDataNasc'); }
    if (falta.length) { var f = $(falta[0]); try { (campo(falta[0]) || f).scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
    return falta.length;
  }

  // ── Rascunho neste computador ──
  function chaveR() {
    var u = ''; try { if (/uci/.test(location.pathname)) u = localStorage.getItem('zeloCpUciUnidade') || ''; } catch (e) {}
    return 'zelo_cp_rascunho:' + (location.pathname.split('/').pop() || 'cp') + (u ? ':' + u : '');
  }
  function hora(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function rodape(html) { var r = $('cpv-rasc'); if (r) r.innerHTML = html || ''; }
  var tR = null, aRestaurar = false;
  function agendarRascunho() { if (aRestaurar) return; clearTimeout(tR); tR = setTimeout(guardarRascunho, 500); }
  function guardarRascunho() {
    var m = $('novoModal'); if (!m || !m.classList.contains('active')) return;
    var v = {}, algo = false;
    CAMPOS.forEach(function (id) { var e = $(id); if (e) { v[id] = e.value; if (id !== 'fDataEntrada' && String(e.value || '').trim()) algo = true; } });
    try {
      if (!algo) { localStorage.removeItem(chaveR()); rodape(''); return; }
      var t = Date.now(); localStorage.setItem(chaveR(), JSON.stringify({ t: t, v: v }));
      rodape('Rascunho guardado neste computador · ' + hora(t));
    } catch (e) {}
  }
  function apagarRascunho() { clearTimeout(tR); try { localStorage.removeItem(chaveR()); } catch (e) {} rodape(''); }
  function restaurarRascunho() {
    if (cheio('fNome') || cheio('fNUP')) return;
    var r = null; try { r = JSON.parse(localStorage.getItem(chaveR()) || 'null'); } catch (e) {}
    if (!r || !r.v) { rodape(''); return; }
    if (Date.now() - (r.t || 0) > 12 * 3600 * 1000) { apagarRascunho(); return; }
    aRestaurar = true;
    CAMPOS.forEach(function (id) { var e = $(id); if (e && r.v[id] != null && r.v[id] !== '') { e.value = r.v[id]; disparar(e); } });
    aRestaurar = false;
    rodape('Rascunho recuperado (escrito às ' + hora(r.t) + ') <button type="button" id="cpv-descartar">Descartar</button>');
    var b = $('cpv-descartar');
    if (b) b.addEventListener('click', function () {
      CAMPOS.forEach(function (id) { var e = $(id); if (e && id !== 'fDataEntrada') { e.value = ''; disparar(e); } });
      try { if (typeof todayISO === 'function') { $('fDataEntrada').value = todayISO(); disparar($('fDataEntrada')); } } catch (e) {}
      apagarRascunho(); arrumar();
    });
  }

  // ── Ligações às funções da página ──
  function copiar(de, para) { Object.keys(de).forEach(function (k) { if (!(k in para)) para[k] = de[k]; }); }
  function ligarAdd() {
    var f = window.addPaciente; if (typeof f !== 'function') return false; if (f.__cpv) return true;
    var w = function () {
      var m = $('novoModal'), aberta = m && m.classList.contains('active');
      if (aberta && validar()) { aviso('Preencha os campos assinalados a vermelho.', 'error'); passosEstado(); return; }
      var dn = aberta ? String(($('fDataNasc') || {}).value || '') : '', antes = pacientes().length;
      var r = f.apply(this, arguments);
      try {
        var l = pacientes();
        if (l.length > antes) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(dn)) { l.slice(antes).forEach(function (q) { if (!q.dataNascimento) q.dataNascimento = dn; }); if (typeof saveData === 'function') saveData(); }
          apagarRascunho();
          var d = $('fDataNasc'); if (d) d.value = '';
          calcIdade(); if (g) g.sincronizar(); if (p) p.sincronizar(); passosEstado();
        }
      } catch (e) {}
      return r;
    };
    copiar(f, w); w.__cpv = true; window.addPaciente = w; return true;
  }
  function ligarAbrir() {
    var f = window.openModal; if (typeof f !== 'function') return false; if (f.__cpv) return true;
    var w = function (id) {
      var r = f.apply(this, arguments);
      if (id === 'novoModal') { try { arrumar(); restaurarRascunho(); arrumar(); } catch (e) {} setTimeout(function () { try { arrumar(); } catch (e) {} }, 400); }
      return r;
    };
    copiar(f, w); w.__cpv = true; window.openModal = w; return true;
  }
  // Enquanto a janela está aberta, os botões acompanham as listas (outros módulos
  // preenchem-nas, p.ex. o regresso de um doente pelo processo clínico).
  setInterval(function () {
    var m = $('novoModal'); if (!m || !m.classList.contains('active')) return;
    if (g) g.sincronizar(); if (p) p.sincronizar(); resumo();
  }, 500);

  // Os outros módulos também envolvem addPaciente/openModal: verifica-se durante
  // algum tempo que este fica por fora (valida antes de tudo e abre depois de tudo).
  var n = 0, iv = setInterval(function () {
    n++; try { montar(); ligarAdd(); ligarAbrir(); } catch (e) {}
    if (n > 120) clearInterval(iv);
  }, 250);
})();
