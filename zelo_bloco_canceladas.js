// ── ZELO — Bloco Operatório: Cirurgias canceladas (registo diário) ──
// Modelo «Registo Diário de Cirurgias Canceladas» do Serviço de Estatística:
//   1. Resumo do dia (programadas, realizadas, canceladas, electivas, urgentes)
//   2. Cirurgias canceladas — um doente por linha (nome, NUPE, idade, sexo,
//      especialidade, cirurgia programada, tipo, motivo 1–9, observações)
//   3. Por motivo   4. Por especialidade   5. Observações
// Substitui o antigo menu «Suspensas»: usa a MESMA lista do dia (suspList),
// por isso as suspensas já registadas continuam todas visíveis (marcadas
// «registo antigo») e entram nos relatórios — nada se perde. O resumo do dia
// fica em cancDia (programadas, responsável, observações), junto ao dia.
// Estudo por período (diário a anual) e PDF só das cirurgias canceladas.
(function () {
  'use strict';
  var MOTIVOS = ['Doente ausente / não compareceu', 'Doente sem condições clínicas', 'Falta de sangue / hemoderivados', 'Falta de material / consumíveis',
    'Falta de cirurgião / anestesista', 'Falta de vaga (UCI / internamento)', 'Avaria de equipamento / energia', 'Bloco ocupado / falta de tempo', 'Outros'];
  var ESP_MODELO = ['Cirurgia geral', 'Maxilo-facial', 'Neurocirurgia', 'Nefrologia', 'Ortopedia', 'Proctologia', 'Angiologia', 'Medicina', 'Urologia', 'Outra'];
  var ESP_OPCOES = ESP_MODELO.slice(0, 9).concat(['Otorrinolaringologia', 'Oftalmologia', 'Anestesiologia', 'Outra']);
  var FAIXAS = [['0–14', 0, 14], ['15–24', 15, 24], ['25–44', 25, 44], ['45–64', 45, 64], ['65+', 65, 200]];
  var PERIODOS = [['diario', 'Diário'], ['semanal', 'Semanal'], ['mensal', 'Mensal'], ['trimestral', 'Trimestral'], ['semestral', 'Semestral'], ['anual', 'Anual']];
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  var editId = null, estudoPer = 'mensal', estudoRef = null, refManual = false;   // sem escolha manual, o estudo segue o dia aberto


  // ── Estilo (paleta da página; tema escuro incluído) ──
  (function () {
    if (document.getElementById('cc-estilo')) return;
    var st = document.createElement('style'); st.id = 'cc-estilo';
    st.textContent = [
      '#cc-raiz{display:block}#cc-raiz .cc-card{padding:0;overflow:hidden;margin-bottom:16px}',
      '.cc-h{display:flex;align-items:center;gap:10px;padding:14px 18px;border-bottom:1px dashed var(--border,#E3E8EF);font:700 .95rem Inter,Arial,sans-serif;color:var(--text,#14213D)}',
      '.cc-h i{font-style:normal;min-width:26px;height:26px;padding:0 6px;border-radius:8px;background:#C2364A;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:.78rem}',
      '.cc-h small{margin-left:auto;font-weight:500;font-size:.75rem;color:var(--muted,#7A889A);text-align:right}.cc-b{padding:16px 18px}',
      '.cc-res{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}',
      '.cc-k{border:1px solid var(--border,#E3E8EF);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:4px;min-width:0}',
      '.cc-k span{font:700 .64rem Inter,Arial,sans-serif;letter-spacing:.07em;text-transform:uppercase;color:var(--muted,#7A889A)}.cc-k b{font:800 1.45rem Inter,Arial,sans-serif;color:var(--text,#14213D)}',
      '.cc-k em{font-style:normal;font-size:.72rem;color:var(--muted,#7A889A)}.cc-k.a{background:#FFF7F0;border-color:#F6D6B8}.cc-k.a b{color:#C2364A}',
      '.cc-k input{height:36px;border:1.5px solid #D5DEEA;border-radius:9px;padding:0 10px;font:800 1.2rem Inter,Arial,sans-serif;width:100%;background:#fff;color:#14213D}',
      '.cc-resp{display:flex;align-items:center;gap:10px;margin-top:12px;font:700 .72rem Inter,Arial,sans-serif;color:var(--muted,#7A889A);text-transform:uppercase;letter-spacing:.06em}',
      '.cc-resp input{flex:1;max-width:420px;height:38px;border:1.5px solid #D5DEEA;border-radius:9px;padding:0 10px;font:500 .9rem Inter,Arial,sans-serif;text-transform:none;letter-spacing:0;background:#fff;color:#14213D}',
      '.cc-ok,.cc-av{margin-top:10px;border-radius:10px;padding:9px 12px;font:600 .8rem Inter,Arial,sans-serif}.cc-ok{background:#ECFDF3;border:1px solid #B7EBCB;color:#166534}.cc-av{background:#FFF7E6;border:1px solid #F5D08A;color:#92400E}',
      '.cc-form{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px;background:var(--surface3,#F1F4F8);border-radius:12px;padding:12px}',
      '.cc-form label{display:flex;flex-direction:column;gap:4px;min-width:0}.cc-form label.w2{grid-column:span 2}.cc-form label.w3{grid-column:span 3}',
      '.cc-form label span{font:700 .62rem Inter,Arial,sans-serif;letter-spacing:.07em;text-transform:uppercase;color:var(--muted,#7A889A)}',
      '.cc-form input,.cc-form select,#cc-raiz textarea{height:40px;border:1.5px solid #D5DEEA;border-radius:9px;padding:0 10px;font:500 .88rem Inter,Arial,sans-serif;background:#fff;color:#14213D;width:100%;min-width:0}',
      '#cc-raiz textarea{height:auto;padding:10px;resize:vertical}',
      '.cc-form input:focus,.cc-form select:focus,#cc-raiz textarea:focus,.cc-k input:focus,.cc-resp input:focus{outline:none;border-color:#C2364A;box-shadow:0 0 0 3px rgba(194,54,74,.12)}',
      '.cc-bts{display:flex;gap:8px;align-items:flex-end;grid-column:span 2}.cc-bts.r{justify-content:flex-end;margin-top:12px}',
      '.cc-btn{height:40px;border-radius:10px;border:1.5px solid #D5DEEA;background:#fff;color:#14213D;font:700 .85rem Inter,Arial,sans-serif;padding:0 14px;cursor:pointer;display:inline-flex;align-items:center;gap:7px;white-space:nowrap}',
      '.cc-btn.p{background:#C2364A;border-color:#C2364A;color:#fff}.cc-btn svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
      '.cc-leg{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}.cc-leg span{font-size:.74rem;background:var(--surface3,#F1F4F8);border-radius:999px;padding:3px 10px;color:var(--text,#4B5B70)}.cc-leg b{color:#C2364A}',
      '.cc-wrap{overflow-x:auto;max-width:100%}.cc-rolar{max-height:340px;overflow:auto}',
      '.cc-t{width:100%;border-collapse:collapse;font:500 .82rem Inter,Arial,sans-serif}.cc-t th{background:#14213D;color:#fff;font-size:.64rem;letter-spacing:.06em;text-transform:uppercase;padding:8px 9px;text-align:left;white-space:nowrap}',
      '.cc-t td{padding:8px 9px;border-bottom:1px solid var(--border,#E3E8EF);color:var(--text,#14213D)}.cc-t tr.ed td{background:#FFF7F0}.cc-t tr.zero td{color:var(--muted,#9AA5B4)}.cc-t tr.tot td{font-weight:800;background:var(--surface3,#F1F4F8)}',
      '.cc-mini th{white-space:normal;font-size:.6rem;text-align:center}.cc-mini td{text-align:center}',
      '.cc-ac{white-space:nowrap}.cc-ac button{width:30px;height:30px;border-radius:8px;border:1px solid var(--border,#E3E8EF);background:#fff;cursor:pointer;margin-left:4px;display:inline-flex;align-items:center;justify-content:center;color:#4B5B70}',
      '.cc-ac button svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.cc-ac button:last-child:hover{color:#C2364A;border-color:#F3B7C1}',
      '.cc-tag{display:inline-block;border-radius:999px;padding:1px 8px;font-size:.68rem;font-weight:700}.cc-tag.elet{background:#E7F0FA;color:#0B5CAD}.cc-tag.urg{background:#FDE8EC;color:#C2364A}.cc-tag.mo{background:#FFF1E6;color:#B45309}.cc-tag.ant{background:#F1F5F9;color:#64748B}',
      '.cc-duas{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}',
      '.cc-nota,.cc-vazio,.cc-per{font-size:.8rem;color:var(--muted,#7A889A);margin:8px 0 0}',
      '.cc-est-cab{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:6px}.cc-pers{display:flex;gap:4px;background:var(--surface3,#F1F4F8);padding:4px;border-radius:10px;flex-wrap:wrap}',
      '.cc-pers button{border:0;background:none;padding:7px 12px;border-radius:8px;font:600 .82rem Inter,Arial,sans-serif;color:#4B5B70;cursor:pointer}.cc-pers button.on{background:#C2364A;color:#fff}',
      '.cc-ref{display:flex;align-items:center;gap:8px;font:600 .78rem Inter,Arial,sans-serif;color:var(--muted,#7A889A)}.cc-ref input{height:38px;border:1.5px solid #D5DEEA;border-radius:9px;padding:0 8px;background:#fff;color:#14213D}',
      '.cc-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:10px 0}.cc-kpis div{border:1px solid var(--border,#E3E8EF);border-radius:12px;padding:10px 12px;min-width:0}',
      '.cc-kpis b{display:block;font:800 1.2rem Inter,Arial,sans-serif;color:var(--text,#14213D);overflow-wrap:anywhere}.cc-kpis span{font-size:.72rem;color:var(--muted,#7A889A)}',
      '#cc-raiz h4{font:800 .7rem Inter,Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;color:var(--muted,#4B5B70);margin:16px 0 8px}.cc-graf{margin:6px 0 4px}',
      'html[data-zelo-theme="dark"] .cc-k input,html[data-zelo-theme="dark"] .cc-form input,html[data-zelo-theme="dark"] .cc-form select,html[data-zelo-theme="dark"] #cc-raiz textarea,html[data-zelo-theme="dark"] .cc-resp input,html[data-zelo-theme="dark"] .cc-ref input,html[data-zelo-theme="dark"] .cc-btn,html[data-zelo-theme="dark"] .cc-ac button{background:#0F1828;color:#E6ECF5;border-color:#2A3A55}',
      'html[data-zelo-theme="dark"] .cc-k.a{background:#2A1C10;border-color:#5C4318}html[data-zelo-theme="dark"] .cc-t td{color:#E6ECF5;border-color:#1F2A3D}html[data-zelo-theme="dark"] .cc-t tr.ed td{background:#2A1C10}',
      'html[data-zelo-theme="dark"] .cc-btn.p{background:#C2364A;color:#fff;border-color:#C2364A}html[data-zelo-theme="dark"] .cc-ok{background:#0F2A1C;border-color:#14532D;color:#86EFAC}html[data-zelo-theme="dark"] .cc-av{background:#2A1C10;border-color:#5C4318;color:#FCD34D}',
      '.cc-passos{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}.cc-bloco{border:1px solid var(--border,#E3E8EF);border-radius:14px;padding:12px 14px;background:var(--surface3,#FAFBFD);min-width:0}.cc-bloco.full{grid-column:1/-1}',
      '.cc-bt{display:flex;align-items:center;gap:8px;font:800 .7rem Inter,Arial,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:var(--muted,#4B5B70);margin-bottom:10px}.cc-bt>span{width:20px;height:20px;border-radius:6px;background:#FDE8EC;color:#C2364A;display:inline-flex;align-items:center;justify-content:center;font-size:.7rem}',
      '.cc-bt u,.cc-g label u{color:#C2364A;text-decoration:none}.cc-bt em{margin-left:auto;font-style:normal;text-transform:none;letter-spacing:0;font-weight:700;color:#16A34A;font-size:.72rem;display:none;align-items:center;gap:4px}.cc-bloco.ok .cc-bt em{display:inline-flex}',
      '.cc-bt em svg{width:13px;height:13px;fill:none;stroke:#16A34A;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}',
      '.cc-g{display:grid;gap:10px}.cc-g4{grid-template-columns:2fr 1.2fr .7fr 1.1fr}.cc-g3{grid-template-columns:1.3fr 2fr 1.4fr}',
      '.cc-g label,.cc-obsl{display:flex;flex-direction:column;gap:5px;min-width:0}.cc-g label>b,.cc-obsl>b{font:700 .64rem Inter,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#7A889A)}.cc-obsl>b i{font-style:normal;text-transform:none;letter-spacing:0;font-weight:500}',
      '.cc-obsl{margin-top:10px}.cc-g input,.cc-g select,.cc-obsl input{height:40px;border:1.5px solid #D5DEEA;border-radius:9px;padding:0 10px;font:500 .88rem Inter,Arial,sans-serif;background:#fff;color:#14213D;width:100%;min-width:0}',
      '.cc-g input:focus,.cc-g select:focus,.cc-obsl input:focus{outline:none;border-color:#C2364A;box-shadow:0 0 0 3px rgba(194,54,74,.12)}.cc-obsl input.cc-obr{border-color:#E8A0AC;background:#FFF8F9}',
      '.cc-seg{display:flex;background:#EEF2F7;border-radius:10px;padding:3px;height:40px;gap:3px}.cc-seg button{flex:1;border:0;background:none;border-radius:8px;font:700 .82rem Inter,Arial,sans-serif;color:#4B5B70;cursor:pointer;min-width:0}',
      '.cc-seg button.on{background:#fff;color:#14213D;box-shadow:0 1px 3px rgba(15,27,45,.15)}.cc-seg button.elet.on{background:#0B5CAD;color:#fff}.cc-seg button.urg.on{background:#C2364A;color:#fff}.cc-seg button:focus-visible,.cc-motb:focus-visible{outline:2px solid #C2364A;outline-offset:2px}',
      '.cc-dica{font-size:.72rem;color:var(--muted,#7A889A);margin:8px 0 0}',
      '.cc-mots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.cc-motb{display:flex;align-items:center;gap:9px;border:1.5px solid var(--border,#E3E8EF);border-radius:11px;padding:9px 10px;background:#fff;font:600 .8rem Inter,Arial,sans-serif;color:#14213D;cursor:pointer;text-align:left;min-width:0}',
      '.cc-motb svg{width:18px;height:18px;flex-shrink:0;fill:none;stroke:#7A889A;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.cc-motb b{width:22px;height:22px;border-radius:6px;background:#F1F4F8;color:#4B5B70;display:inline-flex;align-items:center;justify-content:center;font-size:.74rem;flex-shrink:0}',
      '.cc-motb:hover{border-color:#E8A0AC}.cc-motb.on{border-color:#C2364A;background:#FFF5F7;box-shadow:0 0 0 3px rgba(194,54,74,.10)}.cc-motb.on b{background:#C2364A;color:#fff}.cc-motb.on svg{stroke:#C2364A}',
      '.cc-acoes{display:flex;align-items:center;gap:10px;margin:14px 0 4px;flex-wrap:wrap}.cc-falta{margin-left:auto;font-size:.76rem;color:#B45309}.cc-falta.pronto{color:#16A34A}',
      '.cc-lh{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font:800 .7rem Inter,Arial,sans-serif;letter-spacing:.09em;text-transform:uppercase;color:var(--muted,#4B5B70);margin:16px 0 8px}.cc-lh span{font:600 .75rem Inter,Arial,sans-serif;letter-spacing:0;text-transform:none}',
      '.cc-linha{display:grid;grid-template-columns:28px 1.6fr 1.4fr .8fr 1.8fr 72px;align-items:center;gap:10px;border:1px solid var(--border,#E3E8EF);border-radius:12px;padding:10px 12px;margin-bottom:8px;background:#fff;font-size:.82rem;color:#14213D}',
      '.cc-linha .cc-n{font-weight:800;color:#7A889A}.cc-linha .cc-c{min-width:0;overflow-wrap:anywhere}.cc-linha small{display:block;color:#7A889A;font-size:.72rem;margin-top:2px}.cc-linha small.cc-av2{color:#B45309}',
      '.cc-linha.ant{background:#FFFBF2;border-color:#F6D6B8}.cc-linha.ed{border-color:#C2364A;box-shadow:0 0 0 3px rgba(194,54,74,.10)}.cc-linha .cc-ac{text-align:right}',
      'html[data-zelo-theme="dark"] .cc-bloco{background:#111A28;border-color:#1F2A3D}html[data-zelo-theme="dark"] .cc-g input,html[data-zelo-theme="dark"] .cc-g select,html[data-zelo-theme="dark"] .cc-obsl input{background:#0B1220;color:#E6ECF5;border-color:#2A3A55}',
      'html[data-zelo-theme="dark"] .cc-seg{background:#0B1220}html[data-zelo-theme="dark"] .cc-seg button{color:#AFC0DD}html[data-zelo-theme="dark"] .cc-seg button.on{background:#1F2A3D;color:#fff}html[data-zelo-theme="dark"] .cc-seg button.elet.on{background:#0B5CAD}html[data-zelo-theme="dark"] .cc-seg button.urg.on{background:#C2364A}',
      'html[data-zelo-theme="dark"] .cc-motb,html[data-zelo-theme="dark"] .cc-linha{background:#0F1726;border-color:#1F2A3D;color:#E6ECF5}html[data-zelo-theme="dark"] .cc-motb b{background:#1F2A3D;color:#C9D4E5}html[data-zelo-theme="dark"] .cc-motb.on{background:#2A1520;border-color:#C2364A}',
      'html[data-zelo-theme="dark"] .cc-linha.ant{background:#2A1C10;border-color:#5C4318}html[data-zelo-theme="dark"] .cc-obsl input.cc-obr{background:#2A1520}',
      '.cc-atalhos{display:flex;align-items:center;gap:10px 14px;flex-wrap:wrap;margin-top:14px;padding:10px 12px;border:1px dashed #E8A0AC;border-radius:12px;background:#FFF8F9}',
      '.cc-at-t{display:flex;align-items:center;gap:8px;font:800 .78rem Inter,Arial,sans-serif;color:#C2364A}.cc-at-t small{font-weight:500;color:var(--muted,#7A889A);margin-left:4px}.cc-at-t svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
      '.cc-at-bts{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}.cc-at{height:34px;padding:0 13px;border-radius:9px;border:1.5px solid #E8A0AC;background:#fff;color:#C2364A;font:700 .8rem Inter,Arial,sans-serif;cursor:pointer}',
      '.cc-at:hover{background:#C2364A;color:#fff;border-color:#C2364A}.cc-at:focus-visible{outline:2px solid #C2364A;outline-offset:2px}',
      'html[data-zelo-theme="dark"] .cc-atalhos{background:#2A1520;border-color:#5C2433}html[data-zelo-theme="dark"] .cc-at{background:#0F1726;border-color:#5C2433;color:#F3A3B1}',
      '@media (max-width:700px){.cc-at-bts{margin-left:0;width:100%}.cc-at{flex:1 1 30%}}',
      '@media (max-width:1100px){.cc-passos{grid-template-columns:1fr}.cc-mots{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '@media (max-width:700px){.cc-g4,.cc-g3{grid-template-columns:1fr 1fr}.cc-g4 label:first-child,.cc-g4 label:last-child,.cc-g3 label{grid-column:1/-1}.cc-resp{flex-wrap:wrap}.cc-resp input{min-width:0;width:100%;max-width:none}.cc-mots{grid-template-columns:1fr}.cc-falta{margin-left:0;flex-basis:100%}',
      '  .cc-linha{grid-template-columns:24px 1fr auto;grid-template-areas:"n a ac" "n b b" "n c c" "n d d";row-gap:6px}.cc-linha .cc-n{grid-area:n;align-self:start}.cc-linha .cc-c:nth-child(2){grid-area:a}.cc-linha .cc-c:nth-child(3){grid-area:b}.cc-linha .cc-c:nth-child(4){grid-area:c}.cc-linha .cc-c:nth-child(5){grid-area:d}.cc-linha .cc-ac{grid-area:ac;align-self:start}}',
      '@media (max-width:1100px){.cc-form{grid-template-columns:repeat(4,minmax(0,1fr))}.cc-res,.cc-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      '@media (max-width:700px){.cc-form{grid-template-columns:1fr 1fr}.cc-form label.w2,.cc-form label.w3,.cc-bts{grid-column:1/-1}.cc-res,.cc-kpis{grid-template-columns:1fr 1fr}.cc-duas{grid-template-columns:1fr}.cc-h small{display:none}}'
    ].join('\n');
    document.head.appendChild(st);
  })();
  function $(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtD(s) { return s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : ''; }
  function pct(a, b) { return b ? (a / b * 100).toFixed(1).replace('.', ',') + '%' : '—'; }
  function semAcento(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); }
  function lista() { try { return suspList; } catch (e) { return []; } }
  function dia() { try { return currentLoadedDate; } catch (e) { return null; } }
  function cd() { if (!window.cancDia || typeof window.cancDia !== 'object') window.cancDia = {}; return window.cancDia; }
  function realizadasHoje() { try { return (surgeries.urg || []).length + (surgeries.elet || []).length; } catch (e) { return 0; } }
  function gravar() { try { autoSave(); } catch (e) {} }
  function aviso(m, t) { try { if (typeof toast === 'function') return toast(m, t); } catch (e) {} try { if (typeof showToast === 'function') showToast(m); } catch (e) {} }

  // Especialidade → coluna do modelo (10 colunas). Nomes antigos também.
  function espModelo(e) {
    var s = semAcento(e);
    if (!s || s === '—') return 'Outra';
    if (/^cirurgia ?geral/.test(s)) return 'Cirurgia geral';
    if (/maxilo/.test(s)) return 'Maxilo-facial';
    if (/neurocir/.test(s)) return 'Neurocirurgia';
    if (/nefro/.test(s)) return 'Nefrologia';
    if (/ortop|traumat/.test(s)) return 'Ortopedia';
    if (/procto/.test(s)) return 'Proctologia';
    if (/ang[ie]olog/.test(s)) return 'Angiologia';
    if (/^medicina/.test(s)) return 'Medicina';
    if (/urolog/.test(s)) return 'Urologia';
    return 'Outra';
  }
  function faixaDe(idade) { if (idade === '' || idade == null || isNaN(+idade)) return null; var n = +idade; for (var i = 0; i < FAIXAS.length; i++) if (n >= FAIXAS[i][1] && n <= FAIXAS[i][2]) return FAIXAS[i][0]; return null; }
  function antigo(x) { return !x.motivo; }
  function motivoTxt(x) { return x.motivo ? x.motivo + ' – ' + MOTIVOS[x.motivo - 1] : 'Sem motivo codificado'; }
  function tipoDe(x) { return x.tipo === 'urg' ? 'urg' : x.tipo === 'elet' ? 'elet' : null; }

  // ── Resumo de um dia (dados guardados ou o dia aberto) ──
  function resumoDe(l, c, realizadas) {
    var r = { prog: c && c.programadas !== '' && c.programadas != null ? num(c.programadas) : null, real: realizadas, canc: l.length, elet: 0, urg: 0, semTipo: 0, porMot: {}, porEsp: {}, semMot: 0 };
    l.forEach(function (x) {
      var t = tipoDe(x); if (t === 'elet') r.elet++; else if (t === 'urg') r.urg++; else r.semTipo++;
      if (x.motivo) r.porMot[x.motivo] = (r.porMot[x.motivo] || 0) + 1; else r.semMot++;
      var e = espModelo(x.esp); r.porEsp[e] = (r.porEsp[e] || 0) + 1;
    });
    return r;
  }

  // ── Ecrã do registo diário ──
  function opcoes(l, sel, vazio) { return (vazio ? '<option value="">' + vazio + '</option>' : '') + l.map(function (o) { var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(sel) === String(v) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function htmlResumo() {
    var R = resumoDe(lista(), cd(), realizadasHoje()), c = cd();
    var chk = '';
    if (R.prog != null) chk = R.prog === R.real + R.canc
      ? '<div class="cc-ok">Programadas = realizadas + canceladas (' + R.prog + ' = ' + R.real + ' + ' + R.canc + ')</div>'
      : '<div class="cc-av">Programadas (' + R.prog + ') ≠ realizadas (' + R.real + ') + canceladas (' + R.canc + ') = ' + (R.real + R.canc) + '. Confirme os números.</div>';
    if (R.semMot) chk += '<div class="cc-av">' + R.semMot + ' cirurgia(s) suspensa(s) antiga(s) sem motivo codificado (1 a 9) — pode editar e escolher o motivo.</div>';
    return '<div class="cc-res">' +
      '<label class="cc-k"><span>Cirurgias programadas</span><input type="number" min="0" inputmode="numeric" data-cd="programadas" value="' + esc(c.programadas == null ? '' : c.programadas) + '" placeholder="—"><em>escreva o n.º do dia</em></label>' +
      '<div class="cc-k"><span>Cirurgias realizadas</span><b>' + R.real + '</b><em>vem das Cirurgias do Dia</em></div>' +
      '<div class="cc-k a"><span>Cirurgias canceladas</span><b>' + R.canc + '</b><em>' + (R.prog ? pct(R.canc, R.prog) + ' das programadas' : 'conta a lista abaixo') + '</em></div>' +
      '<div class="cc-k a"><span>Electivas canceladas</span><b>' + R.elet + '</b><em>automático</em></div>' +
      '<div class="cc-k a"><span>Urgentes canceladas</span><b>' + R.urg + '</b><em>automático' + (R.semTipo ? ' · ' + R.semTipo + ' sem tipo' : '') + '</em></div></div>' +
      '<label class="cc-resp"><span>Responsável</span><input type="text" data-cd="responsavel" value="' + esc(c.responsavel || '') + '" placeholder="Nome de quem preenche"></label>' + chk;
  }
  // Ícones dos 9 motivos (SVG, sem emoji)
  var MOT_ICO = ['<circle cx="12" cy="7" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>', '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    '<path d="M12 2.7s6 6.4 6 11.3a6 6 0 0 1-12 0C6 9.1 12 2.7 12 2.7z"/>', '<path d="M21 16V8l-9-5-9 5v8l9 5z"/><path d="M3.3 7 12 12l8.7-5M12 22V12"/>',
    '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M17 11l4 4M21 11l-4 4"/>', '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>',
    '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>', '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>'];
  var SVG_OK = '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
  // Cirurgias já escritas (dia aberto + últimos 60 dias guardados) para sugerir no campo
  var cirCache = null, cirCacheDia = null;
  function cirurgiasConhecidas() {
    if (cirCache && cirCacheDia === dia()) return cirCache;
    var vistos = {}, out = [];
    function junta(l) { (l || []).forEach(function (x) { var c = String(x.cir || '').trim(); if (c && !vistos[c.toLowerCase()]) { vistos[c.toLowerCase()] = 1; out.push(c); } }); }
    junta(lista());
    var d = new Date((dia() || iso(new Date())) + 'T00:00:00');
    for (var k = 1; k <= 60; k++) { d.setDate(d.getDate() - 1); var x = null; try { x = _getStoredDay(iso(d)); } catch (e) {} if (x) junta(x.suspList); }
    out.sort(function (a, b) { return a.localeCompare(b, 'pt'); });
    cirCache = out; cirCacheDia = dia(); return out;
  }
  function seg(id, ops, val) {
    return '<div class="cc-seg" role="radiogroup" data-seg="' + id + '">' + ops.map(function (o) {
      return '<button type="button" role="radio" data-v="' + o[0] + '" class="' + (o[2] || '') + (String(val) === o[0] ? ' on' : '') + '" aria-checked="' + (String(val) === o[0]) + '">' + o[1] + '</button>';
    }).join('') + '</div><input type="hidden" id="' + id + '" value="' + esc(val || '') + '">';
  }
  function htmlForm() {
    var x = editId ? lista().filter(function (s) { return s.id === editId; })[0] || {} : {};
    var espSel = x.esp && ESP_OPCOES.indexOf(x.esp) >= 0 ? x.esp : (x.esp ? espModelo(x.esp) : '');
    var obr = ' <u>*</u>';
    return '<div class="cc-passos">' +
      '<div class="cc-bloco" data-passo="1"><div class="cc-bt"><span>1</span>Doente<em>' + SVG_OK + 'completo</em></div><div class="cc-g cc-g4">' +
        '<label><b>Nome do paciente' + obr + '</b><input type="text" id="cc-nome" value="' + esc(x.nome || '') + '" autocomplete="off"></label>' +
        '<label><b>NUPE</b><input type="text" id="cc-nupe" value="' + esc(x.nupe || '') + '" autocomplete="off"></label>' +
        '<label><b>Idade</b><input type="number" min="0" max="120" id="cc-idade" value="' + esc(x.idade == null ? '' : x.idade) + '" inputmode="numeric"></label>' +
        '<label><b>Sexo</b>' + seg('cc-sexo', [['M', 'M'], ['F', 'F']], x.sexo || '') + '</label></div></div>' +
      '<div class="cc-bloco" data-passo="2"><div class="cc-bt"><span>2</span>Cirurgia<em>' + SVG_OK + 'completo</em></div><div class="cc-g cc-g3">' +
        '<label><b>Especialidade' + obr + '</b><select id="cc-esp">' + opcoes(ESP_OPCOES, espSel, 'Escolher…') + '</select></label>' +
        '<label><b>Cirurgia programada</b><input type="text" id="cc-cir" list="cc-cir-lista" value="' + esc(x.cir || '') + '" autocomplete="off"><datalist id="cc-cir-lista">' + cirurgiasConhecidas().map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></label>' +
        '<label><b>Tipo' + obr + '</b>' + seg('cc-tipo', [['elet', 'Electiva', 'elet'], ['urg', 'Urgente', 'urg']], x.tipo || '') + '</label></div>' +
        '<p class="cc-dica">A cirurgia programada sugere as que já foram escritas antes.</p></div>' +
      '<div class="cc-bloco full" data-passo="3"><div class="cc-bt"><span>3</span>Motivo do cancelamento' + obr + '<em>' + SVG_OK + 'completo</em></div>' +
        '<div class="cc-mots" role="radiogroup">' + MOTIVOS.map(function (m, i) {
          var on = +x.motivo === i + 1;
          return '<button type="button" role="radio" class="cc-motb' + (on ? ' on' : '') + '" data-mot="' + (i + 1) + '" aria-checked="' + on + '"><b>' + (i + 1) + '</b><svg viewBox="0 0 24 24">' + MOT_ICO[i] + '</svg><span>' + esc(i === 8 ? 'Outros (descrever)' : m) + '</span></button>';
        }).join('') + '</div><input type="hidden" id="cc-mot" value="' + esc(x.motivo || '') + '">' +
        '<label class="cc-obsl"><b>Observações / descrição do motivo <i>(obrigatório só no motivo 9)</i></b><input type="text" id="cc-obs" value="' + esc(x.obs != null ? x.obs : (antigo(x) && x.mot && x.mot !== '—' ? x.mot : '')) + '" placeholder="Descreva o motivo, se for preciso"></label></div>' +
      '</div>' +
      '<div class="cc-acoes"><button type="button" class="cc-btn p" data-cc="guardarLinha"><svg viewBox="0 0 24 24">' + (editId ? '<path d="M20 6 9 17l-5-5"/>' : '<path d="M12 5v14M5 12h14"/>') + '</svg>' + (editId ? 'Guardar alterações' : 'Adicionar cirurgia cancelada') + '</button>' +
        (editId ? '<button type="button" class="cc-btn" data-cc="cancelarEd">Cancelar edição</button>' : '<button type="button" class="cc-btn" data-cc="limpar"><svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>Limpar</button>') +
        '<span class="cc-falta" id="cc-falta"></span></div>';
  }
  // «completo» em cada passo e o que ainda falta
  function estadoForm() {
    var raiz = $('cc-raiz'); if (!raiz || !$('cc-nome')) return;
    var v = function (id) { var e = $(id); return e ? String(e.value || '').trim() : ''; };
    var mot = num(v('cc-mot')), falta = [];
    if (!v('cc-nome')) falta.push('nome do paciente');
    if (!v('cc-esp')) falta.push('especialidade');
    if (!v('cc-tipo')) falta.push('tipo');
    if (!mot) falta.push('motivo');
    else if (mot === 9 && !v('cc-obs')) falta.push('descrição do motivo 9');
    var ok = { 1: !!v('cc-nome'), 2: !!(v('cc-esp') && v('cc-tipo')), 3: !!(mot && (mot !== 9 || v('cc-obs'))) };
    Array.prototype.forEach.call(raiz.querySelectorAll('.cc-bloco[data-passo]'), function (b) { b.classList.toggle('ok', !!ok[b.dataset.passo]); });
    var o = $('cc-obs'); if (o) o.classList.toggle('cc-obr', mot === 9 && !v('cc-obs'));
    var f = $('cc-falta'); if (f) { f.textContent = falta.length ? 'Falta: ' + falta.join(', ') : 'Tudo preenchido — pode ' + (editId ? 'guardar' : 'adicionar') + ' (Enter também serve)'; f.classList.toggle('pronto', !falta.length); }
  }
  function limparForm() {
    ['cc-nome', 'cc-nupe', 'cc-idade', 'cc-cir', 'cc-obs', 'cc-sexo', 'cc-tipo', 'cc-mot', 'cc-esp'].forEach(function (id) { var e = $(id); if (e) e.value = ''; });
    var raiz = $('cc-raiz');
    if (raiz) Array.prototype.forEach.call(raiz.querySelectorAll('.cc-seg button.on,.cc-motb.on'), function (b) { b.classList.remove('on'); b.setAttribute('aria-checked', 'false'); });
    estadoForm(); var n = $('cc-nome'); if (n) n.focus();
  }
  function htmlTabela() {
    var l = lista();
    if (!l.length) return '<p class="cc-vazio">Sem cirurgias canceladas neste dia.</p>';
    var R = resumoDe(l, cd(), realizadasHoje()), nAnt = l.filter(antigo).length;
    var lap = '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/></svg>', xis = '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>';
    return '<div class="cc-lh">Canceladas neste dia <span>' + l.length + ' doente(s) · ' + R.elet + ' electiva(s) · ' + R.urg + ' urgente(s)' + (nAnt ? ' · ' + nAnt + ' registo(s) antigo(s)' : '') + '</span></div>' +
      '<div class="cc-linhas">' + l.map(function (x, i) {
        var t = tipoDe(x), ant = antigo(x);
        var doente = [x.nupe ? 'NUPE ' + esc(x.nupe) : '', x.idade == null || x.idade === '' ? '' : esc(x.idade) + ' anos', x.sexo ? esc(x.sexo) : ''].filter(Boolean).join(' · ');
        var obs = x.obs != null ? x.obs : '';
        return '<div class="cc-linha' + (ant ? ' ant' : '') + (x.id === editId ? ' ed' : '') + '">' +
          '<div class="cc-n">' + (i + 1) + '</div>' +
          '<div class="cc-c"><b>' + esc(x.nome || '—') + '</b>' + (ant ? ' <span class="cc-tag ant">registo antigo</span>' : '') + '<small>' + (doente || (ant ? 'sem dados do doente' : '—')) + '</small></div>' +
          '<div class="cc-c">' + esc(x.esp || '—') + '<small>' + esc(x.cir || '—') + '</small></div>' +
          '<div class="cc-c">' + (t ? '<span class="cc-tag ' + t + '">' + (t === 'urg' ? 'urgente' : 'electiva') + '</span>' : '—') + '</div>' +
          '<div class="cc-c">' + (x.motivo ? '<span class="cc-tag mo">' + x.motivo + '</span> ' + esc(MOTIVOS[x.motivo - 1]) + (obs ? '<small>' + esc(obs) + '</small>' : '')
            : '<span class="cc-tag ant">sem código</span>' + '<small class="cc-av2">«' + esc(x.mot || '—') + '» — editar para escolher o motivo</small>') + '</div>' +
          '<div class="cc-ac"><button type="button" data-cc="editar" data-id="' + esc(x.id || '') + '" data-i="' + i + '" title="Editar" aria-label="Editar">' + lap + '</button>' +
          '<button type="button" data-cc="remover" data-i="' + i + '" title="Remover" aria-label="Remover">' + xis + '</button></div></div>';
      }).join('') + '</div>';
  }
  // Atalhos: PDF só das cirurgias canceladas, com um toque, para o período do dia aberto
  function htmlAtalhos() {
    var nomes = { diario: 'Dia', semanal: 'Semana', mensal: 'Mês', trimestral: 'Trimestre', semestral: 'Semestre', anual: 'Ano' };
    var ico = '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/></svg>';
    return '<div class="cc-atalhos"><span class="cc-at-t">' + ico + 'PDF das cirurgias canceladas<small>período do dia ' + esc(fmtD(dia() || iso(new Date()))) + '</small></span><div class="cc-at-bts">' +
      PERIODOS.map(function (p) { var I = intervalo(p[0], dia() || iso(new Date())); return '<button type="button" class="cc-at" data-cc="pdfAtalho" data-per="' + p[0] + '" title="' + esc(I.rot) + '">' + nomes[p[0]] + '</button>'; }).join('') + '</div></div>';
  }
  function htmlMotEsp() {
    var R = resumoDe(lista(), cd(), realizadasHoje());
    var mot = '<table class="cc-t cc-mini"><thead><tr>' + MOTIVOS.map(function (m, i) { return '<th title="' + esc(m) + '">' + (i + 1) + '. ' + esc(m.split(' / ')[0]) + '</th>'; }).join('') + (R.semMot ? '<th>Sem código</th>' : '') + '<th>Total</th></tr></thead><tbody><tr>' +
      MOTIVOS.map(function (m, i) { return '<td>' + (R.porMot[i + 1] || 0) + '</td>'; }).join('') + (R.semMot ? '<td>' + R.semMot + '</td>' : '') + '<td><b>' + R.canc + '</b></td></tr></tbody></table>';
    var esp = '<table class="cc-t cc-mini"><thead><tr>' + ESP_MODELO.map(function (e) { return '<th>' + e + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody><tr>' +
      ESP_MODELO.map(function (e) { return '<td>' + (R.porEsp[e] || 0) + '</td>'; }).join('') + '<td><b>' + R.canc + '</b></td></tr></tbody></table>';
    return { mot: mot, esp: esp };
  }
  function cartao(n, tit, corpo, nota) { return '<div class="card cc-card"><div class="cc-h"><i>' + n + '</i>' + tit + (nota ? '<small>' + nota + '</small>' : '') + '</div><div class="cc-b">' + corpo + '</div></div>'; }
  function render() {
    var raiz = $('cc-raiz'); if (!raiz) return;
    var ativo = document.activeElement, idAt = ativo && ativo.id, cdAt = ativo && ativo.dataset && ativo.dataset.cd, pos = ativo && ativo.selectionStart;
    var M = htmlMotEsp(), c = cd();
    raiz.innerHTML =
      cartao(1, 'Resumo do dia', '<div id="cc-resumo">' + htmlResumo() + '</div>', 'canceladas, electivas e urgentes contam-se sozinhas a partir da lista') +
      cartao(2, 'Cirurgias canceladas', htmlForm() + '<div id="cc-tabela">' + htmlTabela() + '</div>' + htmlAtalhos(), 'preencha os 3 passos e carregue em «Adicionar» · um doente por linha') +
      '<div class="cc-duas">' + cartao(3, 'Cirurgias canceladas por motivo', '<div class="cc-wrap" id="cc-mot-t">' + M.mot + '</div>', 'automático') +
      cartao(4, 'Cirurgias canceladas por especialidade', '<div class="cc-wrap" id="cc-esp-t">' + M.esp + '</div>', 'automático') + '</div>' +
      cartao(5, 'Observações', '<textarea data-cd="obs" rows="3" placeholder="Observações do dia">' + esc(c.obs || '') + '</textarea><p class="cc-nota">O total por motivo e o total por especialidade são sempre iguais ao total de cirurgias canceladas (contam-se da lista).</p>' +
        '<div class="cc-bts r"><button type="button" class="cc-btn" data-cc="pdfDia"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/></svg>Ficha do dia em PDF</button></div>') +
      cartao('Σ', 'Estudo das cirurgias canceladas', htmlEstudoCab() + '<div id="cc-estudo">' + htmlEstudo() + '</div>', 'diário, semanal, mensal, trimestral, semestral e anual');
    if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(raiz); } catch (e) {}
    estadoForm();
    var el = idAt ? $(idAt) : (cdAt ? raiz.querySelector('[data-cd="' + cdAt + '"]') : null);
    if (el && raiz.contains(el)) { el.focus(); try { if (pos != null) el.setSelectionRange(pos, pos); } catch (e) {} }
  }
  function refrescarResumo() { var r = $('cc-resumo'); if (r) { var a = document.activeElement, k = a && a.dataset && a.dataset.cd, p = a && a.selectionStart; r.innerHTML = htmlResumo(); if (k) { var e = r.querySelector('[data-cd="' + k + '"]'); if (e) { e.focus(); try { e.setSelectionRange(p, p); } catch (x) {} } } } }

  function guardarLinha() {
    var v = function (id) { var e = $(id); return e ? String(e.value || '').trim() : ''; };
    var nome = v('cc-nome'), esp = v('cc-esp'), tipo = v('cc-tipo'), mot = num(v('cc-mot')), obs = v('cc-obs');
    if (!nome) { aviso('Escreva o nome do paciente.', 'warn'); $('cc-nome').focus(); return; }
    if (!esp) { aviso('Escolha a especialidade.', 'warn'); $('cc-esp').focus(); return; }
    if (!tipo) { aviso('Escolha o tipo (electiva ou urgente).', 'warn'); var t1 = document.querySelector('[data-seg="cc-tipo"] button'); if (t1) t1.focus(); return; }
    if (!mot) { aviso('Escolha o motivo (1 a 9).', 'warn'); var m1 = document.querySelector('.cc-motb'); if (m1) m1.focus(); return; }
    if (mot === 9 && !obs) { aviso('Motivo 9 (Outros): descreva o motivo nas observações.', 'warn'); $('cc-obs').focus(); return; }
    var idade = v('cc-idade');
    var dados = { nome: nome, nupe: v('cc-nupe'), idade: idade === '' ? null : num(idade), sexo: v('cc-sexo'), esp: esp, cir: v('cc-cir'), tipo: tipo, motivo: mot, obs: obs,
      mot: MOTIVOS[mot - 1] + (obs ? ' — ' + obs : '') };   // «mot»: texto do motivo (relatórios antigos continuam a ler)
    var l = lista();
    if (editId) {
      var x = l.filter(function (s) { return s.id === editId; })[0];
      if (x) { Object.assign(x, dados); x._ts = Date.now(); }
      editId = null; aviso('Alterações guardadas.', 'ok');
    } else {
      var id = typeof _gerarIdRegisto === 'function' ? _gerarIdRegisto() : Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      l.push(Object.assign({ id: id, _ts: Date.now() }, dados));
      cirCache = null;
      aviso('Cirurgia cancelada registada.', 'ok');
    }
    try { if (typeof renderResumo === 'function') renderResumo(); } catch (e) {}
    render(); gravar();
    var n = $('cc-nome'); if (n) n.focus();
  }

  // ── Estudo por período ──
  function intervalo(per, ref) {
    var d = new Date(ref + 'T00:00:00'), y = d.getFullYear(), m = d.getMonth(), ini, fim, rot;
    if (per === 'diario') { ini = fim = new Date(d); rot = 'Dia ' + fmtD(ref); }
    else if (per === 'semanal') { var dw = (d.getDay() + 6) % 7; ini = new Date(y, m, d.getDate() - dw); fim = new Date(y, m, d.getDate() - dw + 6); rot = 'Semana de ' + fmtD(iso(ini)) + ' a ' + fmtD(iso(fim)); }
    else if (per === 'mensal') { ini = new Date(y, m, 1); fim = new Date(y, m + 1, 0); rot = MESES[m] + ' de ' + y; }
    else if (per === 'trimestral') { var q = Math.floor(m / 3); ini = new Date(y, q * 3, 1); fim = new Date(y, q * 3 + 3, 0); rot = (q + 1) + 'º trimestre de ' + y; }
    else if (per === 'semestral') { var s = m < 6 ? 0 : 1; ini = new Date(y, s * 6, 1); fim = new Date(y, s * 6 + 6, 0); rot = (s + 1) + 'º semestre de ' + y; }
    else { ini = new Date(y, 0, 1); fim = new Date(y, 11, 31); rot = 'Ano ' + y; }
    return { per: per, ini: iso(ini), fim: iso(fim), rot: rot };
  }
  function diaDados(ds) {
    if (ds === dia()) return { l: lista(), c: cd(), real: realizadasHoje() };
    var x = null; try { x = _getStoredDay(ds); } catch (e) {}
    if (!x) return null;
    return { l: x.suspList || [], c: x.cancDia || {}, real: ((x.surgeries && x.surgeries.urg) || []).length + ((x.surgeries && x.surgeries.elet) || []).length };
  }
  function agregar(I) {
    var A = { I: I, dias: [], canc: 0, prog: 0, progDias: 0, real: 0, elet: 0, urg: 0, semTipo: 0, semMot: 0, porMot: {}, porEsp: {}, motEsp: {}, sexo: { M: 0, F: 0, N: 0 }, fx: {}, itens: [] };
    for (var d = new Date(I.ini + 'T00:00:00'), f = new Date(I.fim + 'T00:00:00'); d <= f; d.setDate(d.getDate() + 1)) {
      var ds = iso(d), D = diaDados(ds); if (!D) continue;
      var R = resumoDe(D.l, D.c, D.real);
      if (!D.l.length && R.prog == null && !D.real) continue;
      A.dias.push({ d: ds, prog: R.prog, real: R.real, canc: R.canc });
      A.canc += R.canc; A.real += R.real; A.elet += R.elet; A.urg += R.urg; A.semTipo += R.semTipo; A.semMot += R.semMot;
      if (R.prog != null) { A.prog += R.prog; A.progDias++; }
      Object.keys(R.porMot).forEach(function (k) { A.porMot[k] = (A.porMot[k] || 0) + R.porMot[k]; });
      Object.keys(R.porEsp).forEach(function (k) { A.porEsp[k] = (A.porEsp[k] || 0) + R.porEsp[k]; });
      D.l.forEach(function (x) {
        var e = espModelo(x.esp), mk = x.motivo || 0; A.motEsp[e] = A.motEsp[e] || {}; A.motEsp[e][mk] = (A.motEsp[e][mk] || 0) + 1;
        var sx = x.sexo === 'M' || x.sexo === 'F' ? x.sexo : 'N'; A.sexo[sx]++;
        var fx = faixaDe(x.idade) || 's/ idade'; A.fx[fx] = A.fx[fx] || { M: 0, F: 0, N: 0 }; A.fx[fx][sx]++;
        A.itens.push(Object.assign({ _d: ds }, x));
      });
    }
    return A;
  }
  function anterior(I) {
    var d = new Date(I.ini + 'T00:00:00'); d.setDate(d.getDate() - 1);
    return intervalo(I.per, iso(d));
  }
  function variacao(a, b) { if (b == null) return ''; if (!b) return a ? 'novo' : '0%'; var v = (a - b) / b * 100; return (v > 0 ? '▲ +' : v < 0 ? '▼ ' : '') + v.toFixed(1).replace('.', ',') + '%'; }
  function htmlEstudoCab() {
    if (!estudoRef || !refManual) estudoRef = dia() || iso(new Date());
    return '<div class="cc-est-cab"><div class="cc-pers" role="tablist">' + PERIODOS.map(function (p) { return '<button type="button" data-ccper="' + p[0] + '" class="' + (p[0] === estudoPer ? 'on' : '') + '" aria-selected="' + (p[0] === estudoPer) + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<label class="cc-ref">Data de referência <input type="date" id="cc-ref" value="' + esc(estudoRef) + '"></label>' +
      '<button type="button" class="cc-btn p" data-cc="pdfPer"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/></svg>PDF só das cirurgias canceladas</button></div>';
  }
  function linhasMotivo(A) { return MOTIVOS.map(function (m, i) { return { k: i + 1, nome: (i + 1) + ' · ' + m, n: A.porMot[i + 1] || 0 }; }).concat(A.semMot ? [{ k: 0, nome: 'Sem motivo codificado (registos antigos)', n: A.semMot }] : []).sort(function (a, b) { return b.n - a.n || a.k - b.k; }); }
  function linhasEsp(A) {
    return ESP_MODELO.map(function (e) {
      var me = A.motEsp[e] || {}, top = Object.keys(me).filter(function (k) { return +k; }).sort(function (a, b) { return me[b] - me[a]; })[0];
      return { nome: e, n: A.porEsp[e] || 0, top: top ? MOTIVOS[top - 1] : '—' };
    }).sort(function (a, b) { return b.n - a.n || ESP_MODELO.indexOf(a.nome) - ESP_MODELO.indexOf(b.nome); });
  }
  function htmlEstudo() {
    var I = intervalo(estudoPer, estudoRef || dia() || iso(new Date())), A = agregar(I), A0 = agregar(anterior(I));
    if (!A.canc && !A.dias.length) return '<p class="cc-vazio">Sem registos em ' + esc(I.rot) + '.</p>';
    var nd = A.dias.length || 1, nd0 = A0.dias.length, LM = linhasMotivo(A), LE = linhasEsp(A);
    var taxa = A.progDias ? pct(A.canc, A.prog) : '—';
    var h = '<p class="cc-per">' + esc(I.rot) + ' · ' + A.dias.length + ' dia(s) com registo' + (nd0 ? ' · comparado com o período anterior (' + nd0 + ' dia(s))' : '') + '</p>' +
      '<div class="cc-kpis"><div><b>' + A.canc + '</b><span>canceladas · ' + (A.canc / nd).toFixed(1).replace('.', ',') + ' por dia' + (nd0 ? ' · ' + variacao(A.canc / nd, A0.canc / nd0) : '') + '</span></div>' +
      '<div><b>' + taxa + '</b><span>taxa de cancelamento (÷ programadas' + (A.progDias < A.dias.length ? ', ' + A.progDias + ' dia(s) com programadas' : '') + ')</span></div>' +
      '<div><b>' + (LM[0] && LM[0].n ? esc(LM[0].nome.replace(/^\d+ · /, '')) : '—') + '</b><span>motivo mais frequente' + (LM[0] && LM[0].n ? ' · ' + LM[0].n + ' (' + pct(LM[0].n, A.canc) + ')' : '') + '</span></div>' +
      '<div><b>' + (LE[0] && LE[0].n ? esc(LE[0].nome) : '—') + '</b><span>especialidade com mais cancelamentos' + (LE[0] && LE[0].n ? ' · ' + LE[0].n : '') + '</span></div>' +
      '<div><b>' + A.elet + ' / ' + A.urg + '</b><span>electivas / urgentes' + (A.semTipo ? ' · ' + A.semTipo + ' sem tipo' : '') + '</span></div></div>';
    if (A.dias.length > 1 && window.ZeloPBI) h += '<div class="cc-graf">' + window.ZeloPBI.marca({ type: 'bar', data: { labels: A.dias.map(function (x) { return fmtD(x.d).slice(0, 5); }), datasets: [{ label: 'Cirurgias canceladas', data: A.dias.map(function (x) { return x.canc; }) }] } }, 200) + '</div>';
    h += '<div class="cc-duas"><div><h4>Por motivo</h4><div class="cc-wrap"><table class="cc-t"><thead><tr><th>Motivo</th><th>N.º</th><th>%</th></tr></thead><tbody>' + LM.map(function (x) { return '<tr' + (x.n ? '' : ' class="zero"') + '><td>' + esc(x.nome) + '</td><td><b>' + x.n + '</b></td><td>' + pct(x.n, A.canc) + '</td></tr>'; }).join('') + '<tr class="tot"><td>Total</td><td>' + A.canc + '</td><td>100%</td></tr></tbody></table></div></div>' +
      '<div><h4>Por especialidade</h4><div class="cc-wrap"><table class="cc-t"><thead><tr><th>Especialidade</th><th>N.º</th><th>%</th><th>Motivo principal</th></tr></thead><tbody>' + LE.map(function (x) { return '<tr' + (x.n ? '' : ' class="zero"') + '><td>' + esc(x.nome) + '</td><td><b>' + x.n + '</b></td><td>' + pct(x.n, A.canc) + '</td><td>' + esc(x.top) + '</td></tr>'; }).join('') + '<tr class="tot"><td>Total</td><td>' + A.canc + '</td><td>100%</td><td></td></tr></tbody></table></div></div></div>';
    var fxs = FAIXAS.map(function (f) { return f[0]; }).concat(A.fx['s/ idade'] ? ['s/ idade'] : []);
    h += '<h4>Por sexo e faixa etária</h4><div class="cc-wrap"><table class="cc-t"><thead><tr><th></th>' + fxs.map(function (f) { return '<th>' + f + '</th>'; }).join('') + '<th>Total</th></tr></thead><tbody>' +
      [['M', 'Masculino'], ['F', 'Feminino']].concat(A.sexo.N ? [['N', 'Sem sexo (registos antigos)']] : []).map(function (s) { return '<tr><td>' + s[1] + '</td>' + fxs.map(function (f) { return '<td>' + ((A.fx[f] || {})[s[0]] || 0) + '</td>'; }).join('') + '<td><b>' + A.sexo[s[0]] + '</b></td></tr>'; }).join('') + '</tbody></table></div>';
    h += '<h4>Por dia</h4><div class="cc-wrap cc-rolar"><table class="cc-t"><thead><tr><th>Data</th><th>Programadas</th><th>Realizadas</th><th>Canceladas</th><th>% canceladas</th></tr></thead><tbody>' +
      A.dias.map(function (x) { return '<tr><td>' + fmtD(x.d) + '</td><td>' + (x.prog == null ? '—' : x.prog) + '</td><td>' + x.real + '</td><td><b>' + x.canc + '</b></td><td>' + (x.prog ? pct(x.canc, x.prog) : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    return h;
  }

  // ── PDF ──
  function comPDF(fn) {
    var ok = function () { return window.jspdf && window.jspdf.jsPDF && typeof window.jspdf.jsPDF.API.autoTable === 'function'; };
    if (ok()) return fn();
    var t = window.ZeloPdfTardio; (t && t.carregar ? t.carregar() : Promise.resolve(false)).then(function (r) { if (r || ok()) fn(); else aviso('O gerador de PDF não carregou. Verifique a ligação e tente de novo.', 'warn'); });
  }
  function docNovo() { var D = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }); return D; }
  function quem() { try { return sessionStorage.getItem('zeloNome') || ''; } catch (e) { return ''; } }
  function pdfDia() {
    comPDF(function () {
      var Z = window.ZeloPDF, d = docNovo(), l = lista(), c = cd(), R = resumoDe(l, c, realizadasHoje());
      var y = Z.cabecalho(d, 'Registo Diário de Cirurgias Canceladas', 'Bloco Operatório · Data: ' + fmtD(dia()) + (c.responsavel ? ' · Responsável: ' + c.responsavel : ''));
      y = Z.secao(d, y, '1. Resumo do dia');
      y = Z.autoTable(d, { startY: y, head: [['Cirurgias programadas', 'Cirurgias realizadas', 'Cirurgias canceladas', 'Electivas canceladas', 'Urgentes canceladas']], body: [[R.prog == null ? '—' : R.prog, R.real, R.canc, R.elet, R.urg]], styles: { halign: 'center', fontSize: 10 } });
      y = Z.secao(d, y, '2. Cirurgias canceladas');
      y = Z.autoTable(d, { startY: y, head: [['N.º', 'Nome do paciente', 'NUPE', 'Idade', 'Sexo', 'Especialidade', 'Cirurgia programada', 'Tipo', 'Motivo (n.º)', 'Observações / descrição do motivo']],
        body: l.length ? l.map(function (x, i) { return [i + 1, x.nome || '—', x.nupe || '—', x.idade == null || x.idade === '' ? '—' : x.idade, x.sexo || '—', x.esp || '—', x.cir || '—', x.tipo === 'urg' ? 'Urgente' : x.tipo === 'elet' ? 'Electiva' : '—', x.motivo || '—', x.obs != null ? (x.obs || '—') : (x.mot || '—')]; }) : [['', 'Sem cirurgias canceladas neste dia.', '', '', '', '', '', '', '', '']],
        styles: { fontSize: 8 }, columnStyles: { 0: { halign: 'center', cellWidth: 9 }, 3: { halign: 'center' }, 4: { halign: 'center' }, 8: { halign: 'center' } } });
      y = Z.texto(d, y, 'Motivos', MOTIVOS.map(function (m, i) { return (i + 1) + ' – ' + m; }).join(' · '));
      y = Z.secao(d, y + 2, '3. Cirurgias canceladas por motivo');
      y = Z.autoTable(d, { startY: y, head: [MOTIVOS.map(function (m, i) { return (i + 1) + '. ' + m; }).concat(R.semMot ? ['Sem código'] : []).concat(['Total'])], body: [MOTIVOS.map(function (m, i) { return R.porMot[i + 1] || 0; }).concat(R.semMot ? [R.semMot] : []).concat([R.canc])], styles: { halign: 'center', fontSize: 7.5 } });
      y = Z.secao(d, y, '4. Cirurgias canceladas por especialidade');
      y = Z.autoTable(d, { startY: y, head: [ESP_MODELO.concat(['Total'])], body: [ESP_MODELO.map(function (e) { return R.porEsp[e] || 0; }).concat([R.canc])], styles: { halign: 'center', fontSize: 8 } });
      y = Z.secao(d, y, '5. Observações');
      y = Z.texto(d, y, '', c.obs || '—');
      Z.rodape(d, quem() ? 'Exportado por: ' + quem() : '');
      d.save('Cirurgias_Canceladas_' + dia() + '.pdf');
    });
  }
  function pdfPeriodo(perArg, refArg) {
    var per = perArg || estudoPer, ref = refArg || estudoRef || dia() || iso(new Date());
    comPDF(function () {
      var Z = window.ZeloPDF, d = docNovo(), I = intervalo(per, ref), A = agregar(I), A0 = agregar(anterior(I)), nd = A.dias.length || 1;
      var y = Z.cabecalho(d, 'Cirurgias Canceladas — Relatório ' + PERIODOS.filter(function (p) { return p[0] === per; })[0][1], 'Bloco Operatório · ' + I.rot + ' · ' + A.dias.length + ' dia(s) com registo');
      y = Z.secao(d, y, '1. Resumo do período');
      y = Z.indicadores(d, y, [['Programadas', A.progDias ? A.prog : '—'], ['Realizadas', A.real], ['Canceladas', A.canc], ['Taxa de cancelamento', A.progDias ? pct(A.canc, A.prog) : '—'], ['Electivas / urgentes', A.elet + ' / ' + A.urg]]);
      y = Z.texto(d, y + 1, 'Média', (A.canc / nd).toFixed(1).replace('.', ',') + ' cirurgia(s) cancelada(s) por dia' + (A0.dias.length ? ' · período anterior: ' + (A0.canc / A0.dias.length).toFixed(1).replace('.', ',') + ' por dia (' + variacao(A.canc / nd, A0.canc / A0.dias.length) + ')' : ''));
      var LM = linhasMotivo(A), LE = linhasEsp(A);
      y = Z.secao(d, y + 2, '2. Por motivo');
      y = Z.autoTable(d, { startY: y, head: [['Motivo', 'N.º', '%']], body: LM.map(function (x) { return [x.nome, x.n, pct(x.n, A.canc)]; }).concat([['Total', A.canc, '100%']]), columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' } } });
      y = Z.secao(d, y, '3. Por especialidade');
      y = Z.autoTable(d, { startY: y, head: [['Especialidade', 'N.º', '%', 'Motivo principal']], body: LE.map(function (x) { return [x.nome, x.n, pct(x.n, A.canc), x.top]; }).concat([['Total', A.canc, '100%', '']]), columnStyles: { 1: { halign: 'center' }, 2: { halign: 'center' } } });
      var fxs = FAIXAS.map(function (f) { return f[0]; }).concat(A.fx['s/ idade'] ? ['s/ idade'] : []);
      y = Z.secao(d, y, '4. Por sexo e faixa etária');
      y = Z.autoTable(d, { startY: y, head: [['Sexo'].concat(fxs).concat(['Total'])], body: [['M', 'Masculino'], ['F', 'Feminino']].concat(A.sexo.N ? [['N', 'Sem sexo']] : []).map(function (s) { return [s[1]].concat(fxs.map(function (f) { return (A.fx[f] || {})[s[0]] || 0; })).concat([A.sexo[s[0]]]); }), styles: { halign: 'center' } });
      y = Z.secao(d, y, '5. Por dia');
      y = Z.autoTable(d, { startY: y, head: [['Data', 'Programadas', 'Realizadas', 'Canceladas', '% canceladas']], body: A.dias.map(function (x) { return [fmtD(x.d), x.prog == null ? '—' : x.prog, x.real, x.canc, x.prog ? pct(x.canc, x.prog) : '—']; }), styles: { halign: 'center' } });
      y = Z.secao(d, y, '6. Lista das cirurgias canceladas (' + A.itens.length + ')');
      Z.autoTable(d, { startY: y, head: [['Data', 'Nome do paciente', 'NUPE', 'Idade', 'Sexo', 'Especialidade', 'Cirurgia programada', 'Tipo', 'Motivo', 'Observações']],
        body: A.itens.length ? A.itens.map(function (x) { return [fmtD(x._d), x.nome || '—', x.nupe || '—', x.idade == null || x.idade === '' ? '—' : x.idade, x.sexo || '—', x.esp || '—', x.cir || '—', x.tipo === 'urg' ? 'Urgente' : x.tipo === 'elet' ? 'Electiva' : '—', x.motivo ? x.motivo + ' – ' + MOTIVOS[x.motivo - 1] : 'Sem código', x.obs != null ? (x.obs || '—') : (x.mot || '—')]; }) : [['', 'Sem cirurgias canceladas no período.', '', '', '', '', '', '', '', '']], styles: { fontSize: 7.5 } });
      Z.rodape(d, quem() ? 'Exportado por: ' + quem() : '');
      d.save('Cirurgias_Canceladas_' + per + '_' + I.ini + '_a_' + I.fim + '.pdf');
    });
  }

  // ── Eventos ──
  function ligar() {
    var raiz = $('cc-raiz'); if (!raiz || raiz.__ccLigado) return; raiz.__ccLigado = true;
    raiz.addEventListener('input', function (e) {
      var t = e.target;
      if (t.dataset && t.dataset.cd) { var c = cd(); c[t.dataset.cd] = t.type === 'number' ? (t.value === '' ? null : num(t.value)) : t.value; if (t.dataset.cd === 'programadas') refrescarResumo(); gravar(); }
    });
    raiz.addEventListener('change', function (e) { if (e.target.id === 'cc-ref') { estudoRef = e.target.value || estudoRef; refManual = true; var s = $('cc-estudo'); if (s) { s.innerHTML = htmlEstudo(); if (window.ZeloPBI && window.ZeloPBI.montar) try { window.ZeloPBI.montar(s); } catch (x) {} } } });
    raiz.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.closest('.cc-form,.cc-passos') && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON') { e.preventDefault(); guardarLinha(); } });
    raiz.addEventListener('input', function (e) { if (e.target.closest('.cc-passos')) estadoForm(); });
    raiz.addEventListener('change', function (e) { if (e.target.closest('.cc-passos')) estadoForm(); });
    raiz.addEventListener('click', function (e) {
      var p = e.target.closest('[data-ccper]'); if (p) { estudoPer = p.dataset.ccper; render(); return; }
      var sb = e.target.closest('.cc-seg button');
      if (sb) { var g = sb.parentNode, hid = $(g.dataset.seg), ja = sb.classList.contains('on');
        Array.prototype.forEach.call(g.children, function (o) { o.classList.remove('on'); o.setAttribute('aria-checked', 'false'); });
        if (!ja) { sb.classList.add('on'); sb.setAttribute('aria-checked', 'true'); }
        if (hid) hid.value = ja ? '' : sb.dataset.v; estadoForm(); return; }
      var mb = e.target.closest('.cc-motb');
      if (mb) { Array.prototype.forEach.call(raiz.querySelectorAll('.cc-motb'), function (o) { o.classList.remove('on'); o.setAttribute('aria-checked', 'false'); });
        mb.classList.add('on'); mb.setAttribute('aria-checked', 'true'); var hm = $('cc-mot'); if (hm) hm.value = mb.dataset.mot;
        estadoForm(); if (mb.dataset.mot === '9') { var ob = $('cc-obs'); if (ob) ob.focus(); } return; }
      var b = e.target.closest('[data-cc]'); if (!b) return;
      var a = b.dataset.cc;
      if (a === 'guardarLinha') guardarLinha();
      else if (a === 'limpar') limparForm();
      else if (a === 'cancelarEd') { editId = null; render(); }
      else if (a === 'editar') { var l = lista(), i = +b.dataset.i; if (l[i] && !l[i].id && typeof _gerarIdRegisto === 'function') { l[i].id = _gerarIdRegisto(); } editId = l[i] && l[i].id; render(); var n = $('cc-nome'); if (n) { n.focus(); n.scrollIntoView({ block: 'center' }); } }
      else if (a === 'remover') { var x = lista()[+b.dataset.i]; if (x && confirm('Remover a cirurgia cancelada de ' + (x.nome || x.esp || 'este doente') + '?')) { if (editId === x.id) editId = null; try { removeSuspensa(+b.dataset.i); } catch (er) { lista().splice(+b.dataset.i, 1); gravar(); } render(); } }
      else if (a === 'pdfDia') pdfDia();
      else if (a === 'pdfPer') pdfPeriodo();
      else if (a === 'pdfAtalho') pdfPeriodo(b.dataset.per, dia() || iso(new Date()));
    });
  }
  function arrancar() { if ($('cc-raiz')) { ligar(); render(); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else setTimeout(arrancar, 0);
  window.ZeloCanc = { render: function () { ligar(); render(); }, MOTIVOS: MOTIVOS, ESP_MODELO: ESP_MODELO, espModelo: espModelo, agregar: function (per, ref) { return agregar(intervalo(per, ref)); }, pdfDia: pdfDia, pdfPeriodo: pdfPeriodo, motivoTxt: motivoTxt };
})();
